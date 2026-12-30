import { chmod, mkdtemp, readdir, readFile, rm, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { anwenderAnlegen, favoritSetzen, kundeAnlegen, leererZustand } from '../../src/main/model';
import { ZustandsSpeicher, type Verschluesselung } from '../../src/main/store';

const PRAEFIX = 'FAKE:';
function fake(opts: { verfuegbar?: boolean; neu?: boolean } = {}): Verschluesselung {
  return {
    verfuegbar: async () => opts.verfuegbar ?? true,
    verschluesseln: async (t) => Buffer.from(PRAEFIX + Buffer.from(t).toString('base64')),
    entschluesseln: async (b) => {
      const s = b.toString();
      if (!s.startsWith(PRAEFIX)) throw new Error('kaputt');
      return {
        text: Buffer.from(s.slice(PRAEFIX.length), 'base64').toString(),
        neuVerschluesseln: opts.neu ?? false,
      };
    },
  };
}

let ordner: string;
let datei: string;
beforeEach(async () => {
  ordner = await mkdtemp(join(tmpdir(), 'store-'));
  datei = join(ordner, 'zustand.bin');
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(ordner, { recursive: true, force: true });
});

function beispiel() {
  const z = leererZustand();
  z.seitenleisteEingeklappt = true;
  z.einstellungen.tabSchlafMinuten = 12;
  return z;
}

describe('ZustandsSpeicher', () => {
  it('speichern, dann laden ergibt denselben Zustand ohne Hinweis', async () => {
    const s = new ZustandsSpeicher(datei, fake());
    await s.speichern(beispiel());
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand).toEqual(beispiel());
    expect(r.hinweis).toBeNull();
  });

  it('fehlende Datei ergibt leeren Zustand ohne Hinweis', async () => {
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand).toEqual(leererZustand());
    expect(r.hinweis).toBeNull();
  });

  it('beschädigte Datei wird beiseitegelegt', async () => {
    await writeFile(datei, 'müll');
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand).toEqual(leererZustand());
    expect(r.hinweis).toContain('konnte nicht gelesen werden');
    const namen = await readdir(ordner);
    expect(namen).not.toContain('zustand.bin');
    const defekt = namen.filter((n) => n.startsWith('zustand.bin.defekt-'));
    expect(defekt).toHaveLength(1);
    expect(defekt[0]).not.toContain(':');
  });

  it('entschluesseln wirft: wie beschädigt', async () => {
    await new ZustandsSpeicher(datei, fake()).speichern(beispiel());
    const v = fake();
    v.entschluesseln = async () => {
      throw new Error('geheim-inhalt');
    };
    const r = await new ZustandsSpeicher(datei, v).laden();
    expect(r.hinweis).toContain('konnte nicht gelesen werden');
    expect(r.hinweis).not.toContain('geheim-inhalt');
    expect((await readdir(ordner)).some((n) => n.startsWith('zustand.bin.defekt-'))).toBe(true);
  });

  it('gültiges JSON, aber kein AppZustand, zählt als nicht lesbar', async () => {
    const v = fake();
    await writeFile(datei, await v.verschluesseln(JSON.stringify({ version: 2, kunden: [] })));
    const r = await new ZustandsSpeicher(datei, v).laden();
    expect(r.zustand).toEqual(leererZustand());
    expect(r.hinweis).toContain('konnte nicht gelesen werden');
  });

  it('Verschlüsselung nicht verfügbar: speichern wirft ohne Inhalt', async () => {
    const z = beispiel();
    z.kunden.push({ id: 'k', name: 'GEHEIMER-KUNDE' } as never);
    const s = new ZustandsSpeicher(datei, fake({ verfuegbar: false }));
    const err = await s.speichern(z).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).not.toContain('GEHEIMER-KUNDE');
    await expect(stat(datei)).rejects.toThrow();
  });

  it('neuVerschluesseln schreibt die Datei neu', async () => {
    await new ZustandsSpeicher(datei, fake()).speichern(beispiel());
    const vorher = await readFile(datei);
    let aufrufe = 0;
    const v = fake({ neu: true });
    const orig = v.verschluesseln;
    v.verschluesseln = async (t) => {
      aufrufe++;
      return Buffer.concat([await orig(t), Buffer.from('')]);
    };
    const r = await new ZustandsSpeicher(datei, v).laden();
    expect(r.zustand).toEqual(beispiel());
    expect(aufrufe).toBe(1);
    expect((await readFile(datei)).equals(vorher)).toBe(true); // fake ist deterministisch, Datei intakt
  });

  it('liegengebliebene .tmp wird beim Laden gelöscht', async () => {
    await new ZustandsSpeicher(datei, fake()).speichern(beispiel());
    await writeFile(datei + '.tmp', 'halb');
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand).toEqual(beispiel());
    expect(await readdir(ordner)).not.toContain('zustand.bin.tmp');
  });

  it('speichernVerzoegert entprellt auf 500 ms, nur der letzte Stand wird geschrieben', async () => {
    vi.useFakeTimers();
    const s = new ZustandsSpeicher(datei, fake());
    const a = beispiel();
    s.speichernVerzoegert(a);
    await vi.advanceTimersByTimeAsync(300);
    const b = beispiel();
    b.einstellungen.tabSchlafMinuten = 99;
    s.speichernVerzoegert(b);
    await vi.advanceTimersByTimeAsync(300);
    await expect(stat(datei)).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(300);
    await vi.waitFor(async () => {
      await stat(datei);
    });
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand.einstellungen.tabSchlafMinuten).toBe(99);
  });

  it('leeren schließt eine ausstehende verzögerte Speicherung ab', async () => {
    vi.useFakeTimers();
    const s = new ZustandsSpeicher(datei, fake());
    s.speichernVerzoegert(beispiel());
    await s.leeren();
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand).toEqual(beispiel());
  });

  it('direktes speichern verwirft eine ältere verzögerte Speicherung (Timer)', async () => {
    vi.useFakeTimers();
    const s = new ZustandsSpeicher(datei, fake());
    const alt = beispiel();
    alt.einstellungen.tabSchlafMinuten = 1;
    const neu = beispiel();
    neu.einstellungen.tabSchlafMinuten = 2;
    s.speichernVerzoegert(alt);
    await s.speichern(neu);
    await vi.advanceTimersByTimeAsync(1000);
    await s.leeren();
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand.einstellungen.tabSchlafMinuten).toBe(2);
  });

  it('leeren nach direktem speichern schreibt nicht den älteren Stand', async () => {
    const s = new ZustandsSpeicher(datei, fake());
    const alt = beispiel();
    alt.einstellungen.tabSchlafMinuten = 1;
    const neu = beispiel();
    neu.einstellungen.tabSchlafMinuten = 2;
    s.speichernVerzoegert(alt);
    await s.speichern(neu);
    await s.leeren();
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.zustand.einstellungen.tabSchlafMinuten).toBe(2);
  });

  it('gesperrter Schlüsselbund: Wiederholungen, Datei unangetastet, Schreibsperre', async () => {
    const orig = fake();
    await new ZustandsSpeicher(datei, orig).speichern(beispiel());
    const vorher = await readFile(datei);
    const v = fake();
    let n = 0;
    v.entschluesseln = async () => {
      n++;
      throw new Error('Decryption failed: temporarily unavailable. Please try again.');
    };
    const pausen: number[] = [];
    const s = new ZustandsSpeicher(datei, v, async (ms) => void pausen.push(ms));
    const r = await s.laden();
    expect(n).toBe(3);
    expect(pausen).toEqual([1000, 1000]);
    expect(r.zustand).toEqual(leererZustand());
    expect(r.hinweis).toContain('vorübergehend nicht lesbar');
    await s.speichern(beispiel());
    s.speichernVerzoegert(beispiel());
    await s.leeren();
    expect((await readFile(datei)).equals(vorher)).toBe(true);
    expect(await readdir(ordner)).toEqual(['zustand.bin']);
  });

  it('vorübergehender Fehler, der sich löst, lädt normal', async () => {
    await new ZustandsSpeicher(datei, fake()).speichern(beispiel());
    const v = fake();
    const echt = v.entschluesseln;
    let n = 0;
    v.entschluesseln = async (b) => {
      if (n++ === 0) throw new Error('temporarily unavailable');
      return echt(b);
    };
    const r = await new ZustandsSpeicher(datei, v, async () => undefined).laden();
    expect(r.zustand).toEqual(beispiel());
    expect(r.hinweis).toBeNull();
  });

  it('Rename nach .defekt scheitert: Schreibsperre, Original unverändert', async () => {
    await writeFile(datei, 'müll');
    await chmod(ordner, 0o500);
    try {
      const s = new ZustandsSpeicher(datei, fake());
      const r = await s.laden();
      expect(r.zustand).toEqual(leererZustand());
      expect(r.hinweis).toContain('nicht beiseitegelegt');
      await s.speichern(beispiel());
      await s.leeren();
      expect((await readFile(datei)).toString()).toBe('müll');
    } finally {
      await chmod(ordner, 0o700);
    }
    expect(await readdir(ordner)).toEqual(['zustand.bin']);
  });

  it('Hinweis nennt nur den Dateinamen der .defekt-Datei', async () => {
    await writeFile(datei, 'müll');
    const r = await new ZustandsSpeicher(datei, fake()).laden();
    expect(r.hinweis).not.toContain(ordner);
    expect(r.hinweis).toContain('zustand.bin.defekt-');
  });

  describe('Anmeldedaten (T-1)', () => {
    const mitAnmeldedaten = (ad: unknown) => {
      const k = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
      const a = anwenderAnlegen(k.z, k.kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
      const z = JSON.parse(JSON.stringify(a.z));
      if (ad !== undefined) z.kunden[0].anwender[0].anmeldedaten = ad;
      return z;
    };
    const ablegen = (z: unknown) => writeFile(datei, Buffer.from(PRAEFIX + Buffer.from(JSON.stringify(z)).toString('base64')));

    it('alte Datei ohne anmeldedaten: Feld bleibt fehlend', async () => {
      await ablegen(mitAnmeldedaten(undefined));
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.hinweis).toBeNull();
      expect('anmeldedaten' in r.zustand.kunden[0].anwender[0]).toBe(false);
    });

    it('gültige Anmeldedaten: Rundreise identisch', async () => {
      const ad = { anmeldename: 'admin@example.test', passwort: ' Testwert-1 ', seiten: [{ host: 'a.example.test', passwort: 'Testwert-2' }] };
      await ablegen(mitAnmeldedaten(ad));
      const s = new ZustandsSpeicher(datei, fake());
      const r = await s.laden();
      expect(r.zustand.kunden[0].anwender[0].anmeldedaten).toEqual(ad);
      await s.speichern(r.zustand);
      const r2 = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r2.zustand).toEqual(r.zustand);
    });

    it('ungültig: bereinigt, Name und Favoriten bleiben', async () => {
      const n = 60;
      const viele = Array.from({ length: n }, (_, i) => ({ host: `s${i}.example.test`, passwort: 'Testwert-1' }));
      const f = [{ titel: 'a', url: 'https://beispiel.test/1' }];
      for (const ad of ['x', { anmeldename: 'a', passwort: '', seiten: viele }, { anmeldename: 'a', passwort: '', seiten: [{ host: 'A.example.test', passwort: 'q' }, { host: 'a.example.test', passwort: 'r' }] }]) {
        const z = mitAnmeldedaten(ad);
        z.kunden[0].anwender[0].favoriten = f;
        await ablegen(z);
        const r = await new ZustandsSpeicher(datei, fake()).laden();
        const a = r.zustand.kunden[0].anwender[0];
        expect(a.name).toBe('Admin');
        expect(a.favoriten).toEqual(f);
        if (typeof ad === 'string') expect('anmeldedaten' in a).toBe(false);
        else expect(a.anmeldedaten?.seiten.length).toBe(Array.isArray(ad.seiten) && ad.seiten.length === 2 ? 1 : 50);
      }
    });
  });

  describe('Favoriten (D-6)', () => {
    const mitAnwender = (favoriten: unknown) => {
      const k = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
      const a = anwenderAnlegen(k.z, k.kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
      const z = JSON.parse(JSON.stringify(a.z));
      if (favoriten === undefined) delete z.kunden[0].anwender[0].favoriten;
      else z.kunden[0].anwender[0].favoriten = favoriten;
      return z;
    };
    const ablegen = (z: unknown) => writeFile(datei, Buffer.from(PRAEFIX + Buffer.from(JSON.stringify(z)).toString('base64')));

    it('altes Format ohne favoritenleisteAusgeblendet: lädt mit false, kein Hinweis', async () => {
      const alt = mitAnwender([]);
      delete (alt as Partial<typeof alt>).favoritenleisteAusgeblendet;
      await ablegen(alt);
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.hinweis).toBeNull();
      expect(r.zustand.favoritenleisteAusgeblendet).toBe(false);
      expect(r.zustand.kunden).toHaveLength(1);
    });

    it('Zoom je Tab: gültige Stufe bleibt, ungültige gilt als 100 %', async () => {
      const z = beispiel();
      const tab = { anwenderId: 'a', url: 'about:blank', titel: '', zuletztAngesehen: 1, geschlafen: false };
      z.tabs = [{ ...tab, id: 't1', zoom: 1.5 }, { ...tab, id: 't2', zoom: 'gross' as never }, { ...tab, id: 't3' }];
      await new ZustandsSpeicher(datei, fake()).speichern(z);
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.zustand.tabs.map((t) => t.zoom)).toEqual([1.5, undefined, undefined]);
    });

    it('favoritenleisteAusgeblendet bleibt beim Speichern und Laden erhalten', async () => {
      const z = leererZustand();
      z.favoritenleisteAusgeblendet = true;
      await new ZustandsSpeicher(datei, fake()).speichern(z);
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.zustand.favoritenleisteAusgeblendet).toBe(true);
    });

    it('altes Format ohne favoriten: wird zu [], kein Hinweis, Datei bleibt', async () => {
      await ablegen(mitAnwender(undefined));
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.hinweis).toBeNull();
      expect(r.zustand.kunden[0].anwender[0].favoriten).toEqual([]);
      expect(await readdir(ordner)).toEqual(['zustand.bin']);
    });

    it('Ordner: fehlendes Feld wird [], ungültige/doppelte entfallen, unbekannter Ordner am Favorit entfällt', async () => {
      const alt = mitAnwender([{ titel: 'a', url: 'https://beispiel.test/1' }]);
      delete alt.kunden[0].anwender[0].favoritenOrdner;
      await ablegen(alt);
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.zustand.kunden[0].anwender[0].favoritenOrdner).toEqual([]);
      expect(r.zustand.kunden[0].anwender[0].favoriten).toEqual([{ titel: 'a', url: 'https://beispiel.test/1' }]);
      const z = mitAnwender([{ titel: 'a', url: 'https://beispiel.test/1', ordner: 'Weg' }]);
      z.kunden[0].anwender[0].favoritenOrdner = ['Test', 'test', 5];
      await ablegen(z);
      const r2 = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r2.zustand.kunden[0].anwender[0].favoritenOrdner).toEqual(['Test']);
      expect(r2.zustand.kunden[0].anwender[0].favoriten).toEqual([{ titel: 'a', url: 'https://beispiel.test/1' }]);
    });

    it('bereinigt Nicht-Array, Einträge ohne gültige URL und kappt auf 50', async () => {
      await ablegen(mitAnwender('x'));
      expect((await new ZustandsSpeicher(datei, fake()).laden()).zustand.kunden[0].anwender[0].favoriten).toEqual([]);
      const viele = Array.from({ length: 60 }, (_, i) => ({ titel: 't', url: `https://beispiel.test/${i}` }));
      await ablegen(mitAnwender([{ titel: 'ohne' }, null, 5, { titel: 'b', url: 'javascript:alert(1)' }, { titel: 'g', url: 'https://beispiel.test/ok' }, ...viele]));
      const f = (await new ZustandsSpeicher(datei, fake()).laden()).zustand.kunden[0].anwender[0].favoriten;
      expect(f).toHaveLength(50);
      expect(f[0]).toEqual({ titel: 'g', url: 'https://beispiel.test/ok' });
    });

    it('entfernt Favoriten mit Token-Parameter beim Laden, ohne Hinweis (D-8)', async () => {
      await ablegen(mitAnwender([{ titel: 'a', url: 'https://beispiel.test/p?access_token=fake' }, { titel: 'b', url: 'https://beispiel.test/p#/x?code=fake' }, { titel: 'g', url: 'https://beispiel.test/ok' }]));
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.hinweis).toBeNull();
      expect(r.zustand.kunden[0].anwender[0].favoriten).toEqual([{ titel: 'g', url: 'https://beispiel.test/ok' }]);
      expect(await readdir(ordner)).toEqual(['zustand.bin']);
    });

    it('speichern, dann laden ergibt dieselben Favoriten', async () => {
      const k = kundeAnlegen(leererZustand(), { name: 'Contoso', farbe: '#123456', downloadOrdner: '' });
      const a = anwenderAnlegen(k.z, k.kunde.id, { name: 'Admin', kuerzel: 'AD', startAdressen: [] });
      const z = favoritSetzen(a.z, a.anwender.id, { titel: 'Start', url: 'https://beispiel.test/a', ordner: null }).z;
      await new ZustandsSpeicher(datei, fake()).speichern(z);
      const r = await new ZustandsSpeicher(datei, fake()).laden();
      expect(r.zustand).toEqual(z);
      expect(r.zustand.kunden[0].anwender[0].favoriten).toHaveLength(1);
    });
  });
});
