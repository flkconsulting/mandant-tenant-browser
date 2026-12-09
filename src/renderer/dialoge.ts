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

export function kundeDialog(ueber: Ueber, farbeVorschlag: string): Promise<{ name: string; farbe: string; kuerzel: string } | null> {
  return zeigen('dlg-kunde', farbeVorschlag, ueber, (f) => {
    f.reset();
    eingabe(f, 'farbe').value = farbeVorschlag;
    kuerzelKoppeln(eingabe(f, 'name'), eingabe(f, 'kuerzel'));
    return () => {
      const name = eingabe(f, 'name').value.trim();
      const kuerzel = eingabe(f, 'kuerzel').value.trim();
      return name && kuerzel ? { name, farbe: eingabe(f, 'farbe').value, kuerzel } : null;
    };
  });
}

export function anwenderDialog(
  ueber: Ueber,
  kunde: { name: string; farbe: string },
): Promise<{ name: string; kuerzel: string; startAdresse?: string } | null> {
  return zeigen('dlg-anwender', kunde.farbe, ueber, (f) => {
    f.reset();
    (f.parentElement?.querySelector('h3') as HTMLElement).textContent = `Anwender für ${kunde.name} anlegen`;
    kuerzelKoppeln(eingabe(f, 'name'), eingabe(f, 'kuerzel'));
    return () => {
      const name = eingabe(f, 'name').value.trim();
      const kuerzel = eingabe(f, 'kuerzel').value.trim();
      const url = eingabe(f, 'url').value.trim();
      return name && kuerzel ? { name, kuerzel, ...(url ? { startAdresse: url } : {}) } : null;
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
