import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { sichern, wiederherstellen, type CookieZugriff } from '../../src/main/sitzungscookies';
import type { Verschluesselung } from '../../src/main/store';

const P1 = 'persist:k-00000000-0000-4000-8000-000000000001-a-00000000-0000-4000-8000-000000000011';
const P2 = 'persist:k-00000000-0000-4000-8000-000000000001-a-00000000-0000-4000-8000-000000000012';
const GELOESCHT = 'persist:k-00000000-0000-4000-8000-000000000002-a-00000000-0000-4000-8000-000000000021';

// Attrappe: "verschlüsselt" durch Umkehren + base64, damit Klartext sicher fehlt.
const fake: Verschluesselung = {
  verfuegbar: async () => true,
  verschluesseln: async (t) => Buffer.from(Buffer.from(t).reverse().toString('base64')),
  entschluesseln: async (b) => ({
    text: Buffer.from(Buffer.from(b.toString(), 'base64').reverse()).toString(),
    neuVerschluesseln: false,
  }),
};

type C = Record<string, unknown>;
function attrappe(vorhanden: Record<string, C[]>) {
  const gesetzt: Record<string, C[]> = {};
  const zugriff = (p: string): CookieZugriff => ({
    get: async () => (vorhanden[p] ?? []) as never,
    set: async (d) => {
      (gesetzt[p] ??= []).push(d as unknown as C);
    },
  });
  return { zugriff, gesetzt };
}

const sitzung = (extra: C = {}): C => ({
  name: 's', value: 'GEHEIMWERT-1', domain: 'login.example.test', hostOnly: true, path: '/', secure: true,
  httpOnly: true, sameSite: 'lax', ...extra,
});

async function tmpDatei() {
  return path.join(await mkdtemp(path.join(os.tmpdir(), 'kb-sc-')), 'sitzungscookies.bin');
}

describe('sitzungscookies', () => {
  it('sichert nur Cookies ohne Ablaufdatum, Datei ohne Klartext-Wert', async () => {
    const datei = await tmpDatei();
    const { zugriff } = attrappe({ [P1]: [sitzung(), sitzung({ name: 'd', value: 'DAUERWERT', expirationDate: 99999 })] });
    await sichern([P1], fake, datei, zugriff);
    const roh = (await readFile(datei)).toString('latin1');
    expect(roh).not.toContain('GEHEIMWERT-1');
    const z2 = attrappe({});
    await wiederherstellen(fake, datei, [P1], z2.zugriff);
    expect(z2.gesetzt[P1]).toHaveLength(1);
    expect(z2.gesetzt[P1]?.[0]).toMatchObject({ name: 's', value: 'GEHEIMWERT-1' });
  });

  it('setzt url aus secure, domain und path zusammen', async () => {
    const datei = await tmpDatei();
    const { zugriff } = attrappe({
      [P1]: [
        sitzung({ secure: true, domain: '.example.test', hostOnly: false, path: '/app' }),
        sitzung({ name: 'h', secure: false, domain: '127.0.0.1', hostOnly: true, path: '/' }),
      ],
    });
    await sichern([P1], fake, datei, zugriff);
    const z2 = attrappe({});
    await wiederherstellen(fake, datei, [P1], z2.zugriff);
    expect(z2.gesetzt[P1]?.[0]).toMatchObject({ url: 'https://example.test/app', domain: '.example.test', path: '/app' });
    expect(z2.gesetzt[P1]?.[1]).toMatchObject({ url: 'http://127.0.0.1/' });
    expect(z2.gesetzt[P1]?.[1]).not.toHaveProperty('domain');
  });

  it('sichern ignoriert Wegwerf- und ungültige Partitionen', async () => {
    const datei = await tmpDatei();
    const { zugriff } = attrappe({ [P1]: [sitzung()], 'wegwerf-x': [sitzung({ value: 'WEGWERFWERT' })] });
    await sichern([P1, 'wegwerf-x'], fake, datei, zugriff);
    const text = (await fake.entschluesseln(await readFile(datei))).text;
    expect(text).not.toContain('wegwerf-x');
    expect(text).not.toContain('WEGWERFWERT');
  });

  it('wiederherstellen setzt nur in die übergebenen Partitionen (nicht in gelöschte)', async () => {
    const datei = await tmpDatei();
    const { zugriff } = attrappe({ [P1]: [sitzung()], [P2]: [sitzung()], [GELOESCHT]: [sitzung()] });
    await sichern([P1, P2, GELOESCHT], fake, datei, zugriff);
    const z2 = attrappe({});
    await wiederherstellen(fake, datei, [P1, 'wegwerf-y'], z2.zugriff);
    expect(Object.keys(z2.gesetzt)).toEqual([P1]);
  });

  it('Fehler blockieren nicht: fehlende, defekte Datei, einzelnes set-Versagen', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const datei = await tmpDatei();
    const z = attrappe({});
    await expect(wiederherstellen(fake, datei, [P1], z.zugriff)).resolves.toBeUndefined();
    await writeFile(datei, 'kaputt');
    await expect(wiederherstellen(fake, datei, [P1], z.zugriff)).resolves.toBeUndefined();

    const { zugriff } = attrappe({ [P1]: [sitzung({ name: 'a' }), sitzung({ name: 'b' })] });
    await sichern([P1], fake, datei, zugriff);
    const gesetzt: string[] = [];
    const halb = (): CookieZugriff => ({
      get: async () => [],
      set: async (d) => {
        if (d.name === 'a') throw new Error('GEHEIMWERT-1');
        gesetzt.push(d.name);
      },
    });
    await wiederherstellen(fake, datei, [P1], halb);
    expect(gesetzt).toEqual(['b']);
    const log = err.mock.calls.flat().join(' ');
    expect(log).not.toContain('GEHEIMWERT');
    expect(log).not.toContain('login.example.test');
    err.mockRestore();
  });
});
