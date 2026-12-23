import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import type { AppZustand } from '../shared/model';
import { anmeldedatenBereinigen } from './anmeldedaten';
import { favoritenBereinigen, leererZustand, ordnerBereinigen } from './model';
import { zoomBereinigen } from './zoom';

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

/** Reine Normalisierung (Altformat ohne Favoriten, ungültige Einträge); verwirft nie den Zustand. */
function favoritenNormalisieren(z: AppZustand): void {
  if (typeof (z as { favoritenleisteAusgeblendet?: unknown }).favoritenleisteAusgeblendet !== 'boolean') z.favoritenleisteAusgeblendet = false;
  for (const t of z.tabs) {
    if (typeof t !== 'object' || t === null || t.zoom === undefined) continue;
    const zoom = zoomBereinigen(t.zoom);
    if (zoom === 1) delete t.zoom;
    else t.zoom = zoom;
  }
  for (const k of z.kunden) {
    if (!Array.isArray((k as { anwender: unknown }).anwender)) continue;
    for (const a of k.anwender) {
      if (typeof a !== 'object' || a === null) continue;
      a.favoritenOrdner = ordnerBereinigen((a as { favoritenOrdner?: unknown }).favoritenOrdner);
      a.favoriten = favoritenBereinigen((a as { favoriten?: unknown }).favoriten, a.favoritenOrdner);
      const ad = anmeldedatenBereinigen((a as { anmeldedaten?: unknown }).anmeldedaten);
      if (ad) a.anmeldedaten = ad;
      else delete a.anmeldedaten;
    }
  }
}

const WIEDERHOLUNGEN = 3;
const PAUSE_MS = 1000;
const warte = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function istVorlaeufig(e: unknown): boolean {
  return e instanceof Error && e.message.includes('temporarily unavailable');
}

export class ZustandsSpeicher {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ausstehend: AppZustand | null = null;
  private kette: Promise<void> = Promise.resolve();
  /** Schreibsperre: die vorhandene Datei bleibt unverändert (vorläufig nicht lesbar oder nicht beiseitegelegt). */
  private gesperrt = false;
  private sperreProtokolliert = false;

  constructor(
    private readonly datei: string,
    private readonly v: Verschluesselung,
    private readonly pause: (ms: number) => Promise<void> = warte,
  ) {}

  async laden(): Promise<{ zustand: AppZustand; hinweis: string | null }> {
    await rm(`${this.datei}.tmp`, { force: true });
    for (let versuch = 1; ; versuch++) {
      let daten: Buffer;
      try {
        daten = await readFile(this.datei);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { zustand: leererZustand(), hinweis: null };
        if (versuch < WIEDERHOLUNGEN) {
          await this.pause(PAUSE_MS);
          continue;
        }
        return this.vorlaeufigNichtLesbar();
      }
      try {
        const { text, neuVerschluesseln } = await this.v.entschluesseln(daten);
        const parsed: unknown = JSON.parse(text);
        if (!istZustand(parsed)) return this.nichtLesbar();
        favoritenNormalisieren(parsed);
        if (neuVerschluesseln) await this.speichern(parsed);
        return { zustand: parsed, hinweis: null };
      } catch (e) {
        if (!istVorlaeufig(e)) return this.nichtLesbar();
        if (versuch < WIEDERHOLUNGEN) {
          await this.pause(PAUSE_MS);
          continue;
        }
        return this.vorlaeufigNichtLesbar();
      }
    }
  }

  private vorlaeufigNichtLesbar(): { zustand: AppZustand; hinweis: string } {
    this.gesperrt = true;
    return {
      zustand: leererZustand(),
      hinweis:
        'Der gespeicherte Zustand ist vorübergehend nicht lesbar (z. B. gesperrter Schlüsselbund). Änderungen werden in dieser Sitzung nicht gespeichert; die vorhandene Datei bleibt unverändert.',
    };
  }

  private async nichtLesbar(): Promise<{ zustand: AppZustand; hinweis: string }> {
    const stempel = new Date().toISOString().replace(/[:.]/g, '-');
    const ziel = `${this.datei}.defekt-${stempel}`;
    try {
      await rename(this.datei, ziel);
    } catch {
      // Original bleibt liegen: nicht überschreiben.
      this.gesperrt = true;
      return {
        zustand: leererZustand(),
        hinweis:
          'Der gespeicherte Zustand konnte nicht gelesen werden und die Datei konnte nicht beiseitegelegt werden. Änderungen werden in dieser Sitzung nicht gespeichert; die vorhandene Datei bleibt unverändert.',
      };
    }
    return {
      zustand: leererZustand(),
      hinweis: `Der gespeicherte Zustand konnte nicht gelesen werden. Die Datei wurde als „${basename(ziel)}“ beiseitegelegt; die App startet mit leerem Zustand.`,
    };
  }

  private sperreMelden(): void {
    if (this.sperreProtokolliert) return;
    this.sperreProtokolliert = true;
    console.error('Speichern übersprungen: Schreibsperre, vorhandene Datei bleibt unverändert.');
  }

  private timerLoeschen(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  speichern(z: AppZustand): Promise<void> {
    // Ein direktes Speichern ersetzt jede ausstehende, ältere Speicherung.
    this.timerLoeschen();
    this.ausstehend = null;
    return this.einreihen(z);
  }

  private einreihen(z: AppZustand): Promise<void> {
    if (this.gesperrt) {
      this.sperreMelden();
      return Promise.resolve();
    }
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
    if (this.gesperrt) {
      this.sperreMelden();
      return;
    }
    this.ausstehend = z;
    this.timerLoeschen();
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
    return z ? this.einreihen(z) : Promise.resolve();
  }

  async leeren(): Promise<void> {
    this.timerLoeschen();
    if (this.gesperrt) {
      this.sperreMelden();
      return;
    }
    await this.ausstehendSchreiben();
    await this.kette;
  }
}
