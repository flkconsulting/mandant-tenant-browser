import { kuerzelVorschlag } from '../shared/kuerzel';

type Ueber = (offen: boolean) => void;

function dlg(id: string): { d: HTMLDialogElement; f: HTMLFormElement } {
  const d = document.getElementById(id) as HTMLDialogElement;
  return { d, f: d.querySelector('form') as HTMLFormElement };
}

/** Öffnet den Dialog modal und liefert das Ergebnis beim Schließen (null bei Abbruch). */
function zeigen<T>(id: string, farbe: string, ueber: Ueber, vorbereiten: (f: HTMLFormElement) => () => T | null): Promise<T | null> {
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
      ergebnis = lesen();
      d.close();
    };
    d.onclose = ende;
    d.showModal();
    (f.querySelector('input') as HTMLInputElement | null)?.focus();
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

export function anwenderDialog(
  ueber: Ueber,
  kunde: { name: string; farbe: string },
  vorbelegung?: { name: string; kuerzel: string; startAdresse: string },
): Promise<{ name: string; kuerzel: string; startAdresse?: string } | null> {
  return zeigen('dlg-anwender', kunde.farbe, ueber, (f) => {
    f.reset();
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
      const name = eingabe(f, 'name').value.trim();
      const kuerzel = eingabe(f, 'kuerzel').value.trim();
      const url = eingabe(f, 'url').value.trim();
      return name && kuerzel ? { name, kuerzel, ...(url || vorbelegung ? { startAdresse: url } : {}) } : null;
    };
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
