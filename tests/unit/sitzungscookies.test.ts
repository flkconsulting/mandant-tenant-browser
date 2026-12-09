import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { partitionenEntfernen, schonungNachStart, sichern, wiederherstellen, type CookieZugriff } from '../../src/main/sitzungscookies';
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
    await expect(wiederherstellen(fake, datei, [P1], z.zugriff)).resolves.toEqual({ alles: false, partitionen: [] });
    await writeFile(datei, 'kaputt');
    await expect(wiederherstellen(fake, datei, [P1], z.zugriff)).resolves.toMatchObject({ alles: true });

    await rm(datei);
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

  it('Schonung: Partition mit Wiederherstellungsfehlern behält ihren bisherigen Eintrag', async () => {
    const datei = await tmpDatei();
    await sichern([P1, P2], fake, datei, attrappe({ [P1]: [sitzung({ name: 'a' })], [P2]: [sitzung({ name: 'b' })] }).zugriff);
    // Beim Beenden sind beide Sitzungen leer; P1 hatte Fehler beim Wiederherstellen.
    await sichern([P1, P2], fake, datei, attrappe({}).zugriff, { alles: false, partitionen: [P1] });
    const z = attrappe({});
    await wiederherstellen(fake, datei, [P1, P2], z.zugriff);
    expect(z.gesetzt[P1]?.[0]).toMatchObject({ name: 'a' });
    expect(z.gesetzt[P2]).toBeUndefined();
  });

  it('Schonung: schlägt get einer Partition fehl, bleibt ihr bisheriger Eintrag', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const datei = await tmpDatei();
    await sichern([P1], fake, datei, attrappe({ [P1]: [sitzung({ name: 'a' })] }).zugriff);
    await sichern([P1], fake, datei, () => ({ get: async () => { throw new Error('x'); }, set: async () => undefined }));
    const z = attrappe({});
    await wiederherstellen(fake, datei, [P1], z.zugriff);
    expect(z.gesetzt[P1]?.[0]).toMatchObject({ name: 'a' });
    err.mockRestore();
  });

  it('wiederherstellen meldet Fehler-Partitionen und unlesbare Datei als Schonung; sichern überschreibt dann nicht', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const datei = await tmpDatei();
    await sichern([P1, P2], fake, datei, attrappe({ [P1]: [sitzung({ name: 'a' })], [P2]: [sitzung({ name: 'b' })] }).zugriff);
    const kaputt = (): CookieZugriff => ({ get: async () => [], set: async () => { throw new Error('x'); } });
    const s1 = await wiederherstellen(fake, datei, [P1], kaputt);
    expect(s1).toEqual({ alles: false, partitionen: [P1] });

    const vorher = await readFile(datei);
    const schlecht: Verschluesselung = { ...fake, entschluesseln: async () => { throw new Error('Schluesselbund'); } };
    const s2 = await wiederherstellen(schlecht, datei, [P1], attrappe({}).zugriff);
    expect(s2.alles).toBe(true);
    await sichern([P1], fake, datei, attrappe({}).zugriff, s2);
    expect((await readFile(datei)).equals(vorher)).toBe(true);
    err.mockRestore();
  });

  it('partitionenEntfernen löscht den Eintrag gelöschter Partitionen aus der Datei', async () => {
    const datei = await tmpDatei();
    await sichern([P1, P2], fake, datei, attrappe({ [P1]: [sitzung({ name: 'a' })], [P2]: [sitzung({ name: 'b', value: 'ZWEI' })] }).zugriff);
    await partitionenEntfernen(fake, datei, [P1]);
    const text = (await fake.entschluesseln(await readFile(datei))).text;
    expect(text).not.toContain(P1);
    expect(text).toContain(P2);
    await expect(partitionenEntfernen(fake, datei, [P2])).resolves.toBeUndefined();
    expect((await fake.entschluesseln(await readFile(datei))).text).not.toContain(P2);
  });

  it('Schonung: frische Live-Cookies gewinnen gegen den alten Eintrag', async () => {
    const datei = await tmpDatei();
    await sichern([P1], fake, datei, attrappe({ [P1]: [sitzung({ name: 'alt' })] }).zugriff);
    await sichern([P1], fake, datei, attrappe({ [P1]: [sitzung({ name: 'neu' })] }).zugriff, { alles: false, partitionen: [P1] });
    const z = attrappe({});
    await wiederherstellen(fake, datei, [P1], z.zugriff);
    expect(z.gesetzt[P1]?.map((c) => c.name)).toEqual(['neu']);
  });

  it('Schonung: leerer Live-Stand lässt den alten Eintrag stehen (auch bei get-Fehler)', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const datei = await tmpDatei();
    await sichern([P1], fake, datei, attrappe({ [P1]: [sitzung({ name: 'alt' })] }).zugriff);
    await sichern([P1], fake, datei, attrappe({ [P1]: [] }).zugriff, { alles: false, partitionen: [P1] });
    const z = attrappe({});
    await wiederherstellen(fake, datei, [P1], z.zugriff);
    expect(z.gesetzt[P1]?.map((c) => c.name)).toEqual(['alt']);
    err.mockRestore();
  });

  it('Cookie mit ungültiger Form wird verworfen und löst keine Schonung aus', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const datei = await tmpDatei();
    await sichern([P1], fake, datei, attrappe({ [P1]: [sitzung({ name: 'gut' }), sitzung({ name: 'schlecht', domain: '' })] }).zugriff);
    const z = attrappe({});
    const r = await wiederherstellen(fake, datei, [P1], z.zugriff);
    expect(r).toEqual({ alles: false, partitionen: [] });
    expect(z.gesetzt[P1]?.map((c) => c.name)).toEqual(['gut']);
    err.mockRestore();
  });

  it('sichern überschreibt eine beim Beenden unlesbare Datei nicht', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const datei = await tmpDatei();
    await sichern([P1], fake, datei, attrappe({ [P1]: [sitzung()] }).zugriff);
    const vorher = await readFile(datei);
    const schlecht: Verschluesselung = { ...fake, entschluesseln: async () => { throw new Error('x'); } };
    await sichern([P1], schlecht, datei, attrappe({ [P1]: [sitzung({ name: 'neu' })] }).zugriff);
    expect((await readFile(datei)).equals(vorher)).toBe(true);
    err.mockRestore();
  });
});

describe('schonungNachStart', () => {
  it('übernimmt das Ergebnis des Wiederherstellens, wenn der Zustand normal geladen wurde', () => {
    expect(schonungNachStart({ alles: false, partitionen: [P1] }, true)).toEqual({ alles: false, partitionen: [P1] });
  });
  it('schont alles, wenn der Zustand nicht normal geladen wurde (leerer Zustand darf die Sicherung nicht leeren)', () => {
    expect(schonungNachStart({ alles: false, partitionen: [] }, false)).toEqual({ alles: true, partitionen: [] });
  });
  it('bleibt bei bereits vollständiger Schonung dabei', () => {
    expect(schonungNachStart({ alles: true, partitionen: [] }, true).alles).toBe(true);
  });
});
