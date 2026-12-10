import { hostNormalisieren, MAX_ANMELDENAME, MAX_HOST, MAX_PASSWORT, MAX_SEITEN } from '../shared/anmeldedaten';
import { kuerzelVorschlag } from '../shared/kuerzel';
import type { Anmeldedaten } from '../shared/model';

type Ueber = (offen: boolean) => void;

/** Rückgabe von `lesen`: Eingabe ist ungültig, der Dialog bleibt offen. */
const OFFEN = Symbol('offen');

function dlg(id: string): { d: HTMLDialogElement; f: HTMLFormElement } {
  const d = document.getElementById(id) as HTMLDialogElement;
  return { d, f: d.querySelector('form') as HTMLFormElement };
}

/** Öffnet den Dialog modal und liefert das Ergebnis beim Schließen (null bei Abbruch). */
function zeigen<T>(id: string, farbe: string, ueber: Ueber, vorbereiten: (f: HTMLFormElement) => () => T | null | typeof OFFEN): Promise<T | null> {
  const { d, f } = dlg(id);
  d.style.setProperty('--c', farbe);
  f.style.setProperty('--c', farbe);
  const lesen = vorbereiten(f);
  let ergebnis: T | null = null;
  ueber(true);
  return new Promise((ok) => {
    const abbrechen = f.querySelector('[data-x]') as HTMLButtonElement;
    const ende = (): void => {
      f.onsubmit = null;
      abbrechen.onclick = null;
      d.onclose = null;
      ueber(false);
      ok(ergebnis);
    };
    abbrechen.onclick = () => d.close();
    f.onsubmit = (e) => {
      e.preventDefault();
      const r = lesen();
      if (r === OFFEN) return;
      ergebnis = r;
      d.close();
    };
    d.onclose = ende;
    d.showModal();
    // Erstes bedienbares Feld des sichtbaren Reiters (ein gesperrter Reiter hat nur deaktivierte Felder), sonst des Dialogs.
    const bedienbar = 'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled])';
    (f.querySelector<HTMLElement>(`[data-panel]:not([hidden]) :is(${bedienbar})`) ?? d.querySelector<HTMLElement>(`:is(${bedienbar})`))?.focus();
  });
}

function eingabe(f: HTMLFormElement, name: string): HTMLInputElement {
  return f.elements.namedItem(name) as HTMLInputElement;
}

/** Name tippen schlägt das Kürzel vor, bis es von Hand geändert wird. */
function kuerzelKoppeln(name: HTMLInputElement, kuerzel: HTMLInputElement): void {
  let handisch = false;
  name.oninput = () => {
    if (!handisch) kuerzel.value = kuerzelVorschlag(name.value);
  };
  kuerzel.oninput = () => {
    handisch = true;
    kuerzel.value = kuerzel.value.toUpperCase();
  };
}

function titel(f: HTMLFormElement, text: string, knopf: string): void {
  (f.parentElement?.querySelector('h3') as HTMLElement).textContent = text;
  (f.querySelector('button[type=submit]') as HTMLElement).textContent = knopf;
}

export interface KundeVorbelegung {
  name: string;
  kuerzel: string;
  farbe: string;
  downloadOrdner: string;
}

let ordnerAnzeige: ((ordner: string) => void) | null = null;

/** Meldet dem offenen Änderungsdialog den aktuellen Download-Ordner (nach „Wählen …“ im Hauptprozess). */
export function ordnerAktualisieren(ordner: string): void {
  ordnerAnzeige?.(ordner);
}

export function kundeDialog(
  ueber: Ueber,
  farbeVorschlag: string,
  vorbelegung?: KundeVorbelegung,
  ordnerWaehlen?: () => void,
): Promise<{ name: string; farbe: string; kuerzel: string; ordnerStandard: boolean } | null> {
  return zeigen('dlg-kunde', vorbelegung?.farbe ?? farbeVorschlag, ueber, (f) => {
    f.reset();
    const zeile = f.querySelector('.ordner') as HTMLElement;
    const pfad = f.querySelector('[data-pfad]') as HTMLElement;
    let standard = false;
    let ordner = vorbelegung?.downloadOrdner ?? '';
    const anzeigen = (): void => {
      pfad.textContent = standard || !ordner ? 'Standard' : ordner;
      pfad.title = pfad.textContent;
    };
    zeile.hidden = !vorbelegung;
    ordnerAnzeige = null;
    if (vorbelegung) {
      titel(f, 'Kunde ändern', 'Speichern');
      eingabe(f, 'name').value = vorbelegung.name;
      eingabe(f, 'kuerzel').value = vorbelegung.kuerzel;
      eingabe(f, 'farbe').value = vorbelegung.farbe;
      eingabe(f, 'name').oninput = null;
      eingabe(f, 'kuerzel').oninput = () => {
        eingabe(f, 'kuerzel').value = eingabe(f, 'kuerzel').value.toUpperCase();
      };
      anzeigen();
      ordnerAnzeige = (o) => {
        if (o === ordner) return;
        ordner = o;
        standard = false;
        anzeigen();
      };
      (f.querySelector('[data-waehlen]') as HTMLButtonElement).onclick = () => ordnerWaehlen?.();
      (f.querySelector('[data-standard]') as HTMLButtonElement).onclick = () => {
        standard = true;
        anzeigen();
      };
    } else {
      titel(f, 'Kunde anlegen', 'Kunde anlegen');
      eingabe(f, 'farbe').value = farbeVorschlag;
      kuerzelKoppeln(eingabe(f, 'name'), eingabe(f, 'kuerzel'));
    }
    return () => {
      const name = eingabe(f, 'name').value.trim();
      const kuerzel = eingabe(f, 'kuerzel').value.trim();
      ordnerAnzeige = null;
      return name && kuerzel ? { name, farbe: eingabe(f, 'farbe').value, kuerzel, ordnerStandard: standard } : null;
    };
  }).finally(() => {
    ordnerAnzeige = null;
  });
}

let reiterBeiUngueltig: (() => void) | null = null;
let ungueltigRegistriert = false;

export type Reiter = 'anwender' | 'anmeldedaten';

export interface AnwenderErgebnis {
  name: string;
  kuerzel: string;
  startAdresse?: string;
  /** Nur gesetzt, wenn der Reiter „Anmeldedaten“ geändert wurde. */
  anmeldedaten?: Anmeldedaten;
}

function augeSchalten(knopf: HTMLButtonElement, feld: HTMLInputElement, name: string): void {
  const setzen = (): void => {
    const offen = feld.type === 'text';
    knopf.setAttribute('aria-label', `${name} ${offen ? 'verbergen' : 'anzeigen'}`);
    knopf.title = offen ? 'Verbergen' : 'Anzeigen';
  };
  knopf.onclick = () => {
    feld.type = feld.type === 'password' ? 'text' : 'password';
    setzen();
  };
  setzen();
}

export function anwenderDialog(
  ueber: Ueber,
  kunde: { name: string; farbe: string },
  vorbelegung?: { name: string; kuerzel: string; startAdresse: string },
  anmeldedaten?: Anmeldedaten | 'fehler',
  startReiter: Reiter = 'anwender',
): Promise<AnwenderErgebnis | null> {
  return zeigen<AnwenderErgebnis>('dlg-anwender', kunde.farbe, ueber, (f) => {
    f.reset();
    if (!ungueltigRegistriert) {
      ungueltigRegistriert = true;
      f.addEventListener('invalid', () => reiterBeiUngueltig?.(), true);
    }
    const knoepfe = Array.from(f.querySelectorAll<HTMLButtonElement>('[data-reiter]'));
    const flaechen = Array.from(f.querySelectorAll<HTMLElement>('[data-panel]'));
    const reiterWaehlen = (r: Reiter): void => {
      for (const k of knoepfe) k.setAttribute('aria-selected', String(k.dataset.reiter === r));
      for (const p of flaechen) p.hidden = p.dataset.panel !== r;
    };
    for (const k of knoepfe) k.onclick = () => reiterWaehlen(k.dataset.reiter as Reiter);
    reiterWaehlen(startReiter);
    // Pflichtfeld im verborgenen Reiter: dorthin wechseln, sonst bliebe „Speichern“ wirkungslos.
    reiterBeiUngueltig = () => reiterWaehlen('anwender');

    const gesperrt = anmeldedaten === 'fehler';
    const name = eingabe(f, 'anmeldename');
    const standard = eingabe(f, 'passwort');
    const zeilen = f.querySelector('[data-seiten]') as HTMLElement;
    const hinzu = f.querySelector('[data-hinzu]') as HTMLButtonElement;
    const kopf = knoepfe.find((k) => k.dataset.reiter === 'anmeldedaten') as HTMLButtonElement;
    let geaendert = false;
    name.maxLength = MAX_ANMELDENAME;
    standard.maxLength = MAX_PASSWORT;
    standard.type = 'password';
    name.value = '';
    standard.value = '';
    zeilen.replaceChildren();
    (f.querySelector('[data-fehler]') as HTMLElement).hidden = !gesperrt;
    augeSchalten(f.querySelector('[data-auge]') as HTMLButtonElement, standard, 'Standard-Passwort');

    const zaehlen = (): void => {
      const n = zeilen.children.length + (name.value !== '' || standard.value !== '' ? 1 : 0);
      kopf.textContent = `Anmeldedaten (${n})`;
      hinzu.disabled = gesperrt || zeilen.children.length >= MAX_SEITEN;
    };
    const aenderung = (): void => {
      geaendert = true;
      zaehlen();
    };
    const nummerieren = (): void => {
      Array.from(zeilen.children).forEach((z, i) => {
        const [h, p, auge, weg] = Array.from(z.children) as [HTMLInputElement, HTMLInputElement, HTMLButtonElement, HTMLButtonElement];
        h.setAttribute('aria-label', `Seite ${i + 1}`);
        p.setAttribute('aria-label', `Passwort für Seite ${i + 1}`);
        augeSchalten(auge, p, `Passwort für Seite ${i + 1}`);
        weg.setAttribute('aria-label', `Seite ${i + 1} entfernen`);
      });
    };
    const zeileAnlegen = (host: string, passwort: string): void => {
      const z = document.createElement('div');
      z.className = 'seite';
      const h = document.createElement('input');
      h.name = 'host';
      h.autocomplete = 'off';
      h.placeholder = 'portal.example.test';
      h.maxLength = MAX_HOST;
      h.value = host;
      const p = document.createElement('input');
      p.name = 'seitenpasswort';
      p.type = 'password';
      p.autocomplete = 'off';
      p.maxLength = MAX_PASSWORT;
      p.value = passwort;
      const auge = document.createElement('button');
      auge.type = 'button';
      auge.className = 'auge';
      auge.textContent = '\u{1F441}';
      const weg = document.createElement('button');
      weg.type = 'button';
      weg.textContent = 'Entfernen';
      weg.onclick = () => {
        z.remove();
        nummerieren();
        aenderung();
      };
      h.oninput = () => {
        h.removeAttribute('aria-invalid');
        aenderung();
      };
      p.oninput = aenderung;
      z.append(h, p, auge, weg);
      zeilen.append(z);
      nummerieren();
    };
    if (anmeldedaten && anmeldedaten !== 'fehler') {
      name.value = anmeldedaten.anmeldename;
      standard.value = anmeldedaten.passwort;
      for (const s of anmeldedaten.seiten) zeileAnlegen(s.host, s.passwort);
    }
    name.disabled = gesperrt;
    standard.disabled = gesperrt;
    name.oninput = aenderung;
    standard.oninput = aenderung;
    hinzu.onclick = () => {
      if (zeilen.children.length >= MAX_SEITEN) return;
      zeileAnlegen('', '');
      aenderung();
      (zeilen.lastElementChild?.firstElementChild as HTMLInputElement).focus();
    };
    zaehlen();

    if (vorbelegung) {
      titel(f, 'Anwender ändern', 'Speichern');
      eingabe(f, 'name').value = vorbelegung.name;
      eingabe(f, 'kuerzel').value = vorbelegung.kuerzel;
      eingabe(f, 'url').value = vorbelegung.startAdresse;
      eingabe(f, 'name').oninput = null;
      eingabe(f, 'kuerzel').oninput = () => {
        eingabe(f, 'kuerzel').value = eingabe(f, 'kuerzel').value.toUpperCase();
      };
    } else {
      titel(f, `Anwender für ${kunde.name} anlegen`, 'Anwender anlegen');
      kuerzelKoppeln(eingabe(f, 'name'), eingabe(f, 'kuerzel'));
    }
    return () => {
      const n = eingabe(f, 'name').value.trim();
      const kuerzel = eingabe(f, 'kuerzel').value.trim();
      const url = eingabe(f, 'url').value.trim();
      if (!n || !kuerzel) return null;
      let daten: Anmeldedaten | undefined;
      if (geaendert && !gesperrt) {
        const gesehen = new Set<string>();
        const seiten: Anmeldedaten['seiten'] = [];
        let ungueltig: HTMLInputElement | null = null;
        for (const z of Array.from(zeilen.children)) {
          const h = z.children[0] as HTMLInputElement;
          const host = h.value.length > MAX_HOST ? null : hostNormalisieren(h.value);
          if (host === null || gesehen.has(host)) {
            h.setAttribute('aria-invalid', 'true');
            ungueltig ??= h;
            continue;
          }
          gesehen.add(host);
          seiten.push({ host, passwort: (z.children[1] as HTMLInputElement).value });
        }
        if (ungueltig) {
          reiterWaehlen('anmeldedaten');
          ungueltig.focus();
          return OFFEN;
        }
        daten = { anmeldename: name.value, passwort: standard.value, seiten };
        // Beim Anlegen ohne Eintrag nichts mitsenden.
        if (!vorbelegung && daten.anmeldename === '' && daten.passwort === '' && seiten.length === 0) daten = undefined;
      }
      return { name: n, kuerzel, ...(url || vorbelegung ? { startAdresse: url } : {}), ...(daten ? { anmeldedaten: daten } : {}) };
    };
  }).finally(() => {
    // Keine Passwörter im Dialog zurücklassen.
    const { f } = dlg('dlg-anwender');
    f.querySelector('[data-seiten]')?.replaceChildren();
    for (const feld of ['anmeldename', 'passwort']) {
      const i = eingabe(f, feld);
      i.value = '';
      i.type = feld === 'passwort' ? 'password' : 'text';
    }
  });
}

export async function loeschenDialog(ueber: Ueber, name: string, tabs: number, farbe: string): Promise<boolean> {
  const r = await zeigen('dlg-loeschen', farbe, ueber, (f) => {
    (f.querySelector('.txt') as HTMLElement).textContent =
      `${name} löschen? Anmeldung, Cookies und ${tabs} Tabs gehen verloren. Das lässt sich nicht rückgängig machen. Der Download-Ordner bleibt erhalten.`;
    return () => true;
  });
  return r === true;
}

export interface FavoritVorgabe {
  titel: string;
  ordner: string | null;
  ordnerListe: string[];
  vorhanden: boolean;
}

export function favoritDialog(
  ueber: Ueber,
  farbe: string,
  v: FavoritVorgabe,
): Promise<{ titel: string; ordner: string | null } | 'entfernen' | null> {
  return zeigen<{ titel: string; ordner: string | null } | 'entfernen'>('dlg-favorit', farbe, ueber, (f) => {
    f.reset();
    const auswahl = f.elements.namedItem('ordner') as HTMLSelectElement;
    const neu = eingabe(f, 'neu');
    const zeile = f.querySelector('[data-neu]') as HTMLElement;
    const entf = f.querySelector('[data-entf]') as HTMLButtonElement;
    // Nur „Leiste“ und „Neuer Ordner …“ bleiben stehen; die Ordner dazwischen neu aufbauen.
    while (auswahl.options.length > 2) auswahl.remove(1);
    for (const o of v.ordnerListe) {
      const opt = document.createElement('option');
      opt.value = o;
      opt.textContent = o;
      auswahl.add(opt, auswahl.options.length - 1);
    }
    auswahl.value = v.ordner ?? '';
    eingabe(f, 'name').value = v.titel;
    neu.value = '';
    const umschalten = (): void => {
      const istNeu = auswahl.value === '*neu';
      zeile.hidden = !istNeu;
      neu.required = istNeu;
      neu.pattern = istNeu ? '.*\\S.*' : '.*';
    };
    auswahl.onchange = umschalten;
    umschalten();
    (f.parentElement?.querySelector('h3') as HTMLElement).textContent = v.vorhanden ? 'Favorit ändern' : 'Favorit setzen';
    entf.hidden = !v.vorhanden;
    // Entfernen ist kein Submit-Knopf, damit Enter im Namensfeld speichert; es sendet das Formular selbst, ohne Pflichtfeldprüfung.
    let entfernt = false;
    entf.onclick = () => {
      entfernt = true;
      neu.required = false;
      neu.pattern = '.*';
      f.requestSubmit();
    };
    return () => {
      if (entfernt) {
        entfernt = false;
        return 'entfernen';
      }
      const wahl = auswahl.value;
      const ordner = wahl === '*neu' ? neu.value.trim() : wahl || null;
      if (wahl === '*neu' && !ordner) return null;
      return { titel: eingabe(f, 'name').value.trim(), ordner };
    };
  });
}

export function namensDialog(ueber: Ueber, farbe: string, ueberschrift: string, wert: string, maxLaenge = 40): Promise<string | null> {
  return zeigen('dlg-name', farbe, ueber, (f) => {
    f.reset();
    titel(f, ueberschrift, 'Speichern');
    const feld = eingabe(f, 'name');
    feld.maxLength = maxLaenge;
    feld.value = wert;
    return () => feld.value.trim() || null;
  });
}
