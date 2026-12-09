import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { AppZustand } from '../shared/model';
import { leererZustand } from './model';

export interface Verschluesselung {
  verfuegbar(): Promise<boolean>;
  verschluesseln(t: string): Promise<Buffer>;
  entschluesseln(b: Buffer): Promise<{ text: string; neuVerschluesseln: boolean }>;
}

/** Adapter auf safeStorage (nur die asynchrone API). Electron wird erst beim Aufruf geladen. */
export function safeStorageVerschluesselung(): Verschluesselung {
  const ss = () => (require('electron') as typeof import('electron')).safeStorage;
  return {
    verfuegbar: () => ss().isAsyncEncryptionAvailable(),
    verschluesseln: (t) => ss().encryptStringAsync(t),
    async entschluesseln(b) {
      const r = await ss().decryptStringAsync(b);
      if (!r.shouldReEncrypt) return { text: r.result, neuVerschluesseln: false };
      // Laut Doku erneut entschlüsseln, um den Text mit dem neuen Schlüssel zu erhalten.
      const neu = await ss().decryptStringAsync(b);
      return { text: neu.result, neuVerschluesseln: true };
    },
  };
}

const ENTPRELLUNG_MS = 500;

function istZustand(x: unknown): x is AppZustand {
  if (typeof x !== 'object' || x === null) return false;
  const o = x as Record<string, unknown>;
  const e = o.einstellungen as Record<string, unknown> | null | undefined;
  return (
    o.version === 1 &&
    Array.isArray(o.kunden) &&
    Array.isArray(o.tabs) &&
    Array.isArray(o.ausstehendeLoeschungen) &&
    (o.aktiverKundeId === null || typeof o.aktiverKundeId === 'string') &&
    (o.aktiverTabId === null || typeof o.aktiverTabId === 'string') &&
    typeof o.seitenleisteEingeklappt === 'boolean' &&
    typeof e === 'object' &&
    e !== null &&
    typeof e.tabSchlafMinuten === 'number'
  );
}

export class ZustandsSpeicher {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ausstehend: AppZustand | null = null;
  private kette: Promise<void> = Promise.resolve();

  constructor(
    private readonly datei: string,
    private readonly v: Verschluesselung,
  ) {}

  async laden(): Promise<{ zustand: AppZustand; hinweis: string | null }> {
    await rm(`${this.datei}.tmp`, { force: true });
    let daten: Buffer;
    try {
      daten = await readFile(this.datei);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { zustand: leererZustand(), hinweis: null };
      return this.nichtLesbar();
    }
    try {
      const { text, neuVerschluesseln } = await this.v.entschluesseln(daten);
      const parsed: unknown = JSON.parse(text);
      if (!istZustand(parsed)) return this.nichtLesbar();
      if (neuVerschluesseln) await this.speichern(parsed);
      return { zustand: parsed, hinweis: null };
    } catch {
      return this.nichtLesbar();
    }
  }

  private async nichtLesbar(): Promise<{ zustand: AppZustand; hinweis: string }> {
    const stempel = new Date().toISOString().replace(/[:.]/g, '-');
    const ziel = `${this.datei}.defekt-${stempel}`;
    try {
      await rename(this.datei, ziel);
    } catch {
      // Datei nicht verschiebbar: trotzdem mit leerem Zustand weiter.
    }
    return {
      zustand: leererZustand(),
      hinweis: `Der gespeicherte Zustand konnte nicht gelesen werden. Die Datei wurde als „${ziel}“ beiseitegelegt; die App startet mit leerem Zustand.`,
    };
  }

  speichern(z: AppZustand): Promise<void> {
    const lauf = this.kette.then(() => this.schreiben(z));
    this.kette = lauf.catch(() => undefined);
    return lauf;
  }

  private async schreiben(z: AppZustand): Promise<void> {
    if (!(await this.v.verfuegbar())) {
      throw new Error('Verschlüsselung ist auf diesem System nicht verfügbar; der Zustand wird nicht gespeichert.');
    }
    const daten = await this.v.verschluesseln(JSON.stringify(z));
    await mkdir(dirname(this.datei), { recursive: true });
    const tmp = `${this.datei}.tmp`;
    await writeFile(tmp, daten);
    await rename(tmp, this.datei);
  }

  speichernVerzoegert(z: AppZustand): void {
    this.ausstehend = z;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.ausstehendSchreiben().catch(() => {
        console.error('Zustand konnte nicht gespeichert werden.');
      });
    }, ENTPRELLUNG_MS);
  }

  private ausstehendSchreiben(): Promise<void> {
    const z = this.ausstehend;
    this.ausstehend = null;
    return z ? this.speichern(z) : Promise.resolve();
  }

  async leeren(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    await this.ausstehendSchreiben();
    await this.kette;
  }
}
