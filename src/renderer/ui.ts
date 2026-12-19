import type { Aufforderung, Befehl, DownloadAnsicht, KbApi, MenueZiel, OberflaechenStand, AnwenderAnsicht, KundeAnsicht } from '../shared/api';
import { favoritAdresse } from '../shared/adresse';
import { statusText } from '../shared/download';
import type { Anmeldedaten, Tab } from '../shared/model';
import { anwenderDialog, type Reiter, favoritDialog, kundeDialog, loeschenDialog, namensDialog, ordnerAktualisieren } from './dialoge';

declare global {
  interface Window {
    kb: KbApi;
  }
}

const FARBEN = ['#1b64d1', '#c4461a', '#17855a', '#7e3fc6', '#b8860b', '#0e7c86'];

let stand: OberflaechenStand | null = null;
let aenderKundeId: string | null = null;
let ueberlagert = 0;
let hinweisWeg: string | null = null;
/** Anwender-ID, deren Aufklapper (Schlüssel-Knopf) offen ist; überlebt Stand-Aktualisierungen. */
let aufklapperFuer: string | null = null;
let zielText = '';
let letzterBereich = '';
let beobachter: ResizeObserver | null = null;
let seite: HTMLElement | null = null;

const senden = (b: Befehl): void => {
  void window.kb.senden(b);
};

/** Element bauen; Texte nur über textContent, nie über innerHTML. */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  klasse = '',
  text?: string,
  kinder: (HTMLElement | null)[] = [],
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  for (const k of kinder) if (k) e.appendChild(k);
  return e;
}

function knopf(klasse: string, text: string, label: string, aktion: () => void): HTMLButtonElement {
  const b = el('button', klasse, text);
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.onclick = (ev) => {
    ev.stopPropagation();
    aktion();
  };
  return b;
}

/** Versionsangabe ganz unten in der Seitenleiste; eingeklappt nur die Nummer. */
function versionsZeile(text: string, version: string): HTMLElement {
  const v = el('div', 'ver', text);
  v.title = `Mandant-Tenant-Browser ${version}`;
  return v;
}

/** Download-Symbol rechts in der Werkzeugleiste (Q-21 A): Ring zeigt den Fortschritt, Klick öffnet die Blase. */
function downloadSymbol(alle: DownloadAnsicht[], kundeId: string, offen: boolean): HTMLElement | null {
  const liste = alle.filter((d) => d.kundeId === kundeId || d.kundeId === null);
  if (liste.length === 0) return null;
  const laufend = liste.filter((d) => d.status === 'laeuft');
  const fehler = liste.some((d) => d.status === 'fehler');
  let hinweis = laufend.length === 1 ? '1 Download läuft' : laufend.length > 1 ? `${laufend.length} Downloads laufen` : 'Downloads';
  const k = knopf(`dlknopf${laufend.length ? ' laeuft' : ''}${fehler && !laufend.length ? ' fehler' : ''}`, '', 'Downloads', () => senden({ art: 'downloadsUmschalten' }));
  if (laufend.length) {
    const gesamt = laufend.reduce((n, d) => n + d.gesamt, 0);
    const empfangen = laufend.reduce((n, d) => n + d.empfangen, 0);
    const anteil = laufend.every((d) => d.gesamt > 0) && gesamt > 0 ? Math.min(1, empfangen / gesamt) : 0.25;
    k.style.setProperty('--p', `${Math.round(anteil * 360)}deg`);
    if (laufend.length === 1) hinweis = `${laufend[0].datei}: ${statusText(laufend[0])}`;
  }
  k.title = hinweis;
  k.setAttribute('aria-haspopup', 'dialog');
  k.setAttribute('aria-expanded', String(offen));
  k.appendChild(el('span', 'dlpfeil', '⇣'));
  return k;
}

/** Die native Seitenansicht liegt über der Oberfläche: bei offenem Dialog oder Menü Fläche leer melden. */
function ueberlagerung(offen: boolean): void {
  ueberlagert = Math.max(0, ueberlagert + (offen ? 1 : -1));
  bereichMelden();
}

function menueOeffnen(ev: MouseEvent, anwenderId: string, ziel: MenueZiel): void {
  ev.preventDefault();
  ev.stopPropagation();
  senden({ art: 'favoritenMenue', anwenderId, ziel, x: ev.clientX, y: ev.clientY });
}

/** Fenster zum Setzen, Ändern oder Entfernen des Favoriten der aktuellen Seite. */
function favoritFenster(tab: Tab, anw: AnwenderAnsicht, farbe: string): void {
  const href = favoritAdresse(tab.url);
  const vorhanden = href === null ? undefined : anw.favoriten.find((f) => f.url === href);
  void favoritDialog(ueberlagerung, farbe, {
    titel: vorhanden ? vorhanden.titel : tab.titel,
    ordner: vorhanden?.ordner ?? null,
    ordnerListe: anw.favoritenOrdner,
    vorhanden: vorhanden !== undefined,
  }).then((r) => {
    if (r === 'entfernen') {
      if (vorhanden) senden({ art: 'favoritEntfernen', anwenderId: anw.id, url: vorhanden.url });
    } else if (r) {
      senden({ art: 'favoritSetzen', tabId: tab.id, titel: r.titel, ordner: r.ordner });
    }
  });
}

/** Main bittet um einen Namen (Umbenennen, neuer Ordner). */
function aufforderungBehandeln(a: Aufforderung): void {
  const s = stand;
  const farbe = s?.kunden.find((k) => k.anwender.some((x) => x.id === a.anwenderId))?.farbe ?? '#888';
  if (a.art === 'favoritUmbenennen') {
    void namensDialog(ueberlagerung, farbe, 'Favorit umbenennen', a.titel, 200).then((n) => {
      if (n !== null) senden({ art: 'favoritUmbenennen', anwenderId: a.anwenderId, url: a.url, titel: n });
    });
  } else if (a.art === 'ordnerUmbenennen') {
    void namensDialog(ueberlagerung, farbe, 'Ordner umbenennen', a.name).then((n) => {
      if (n !== null) senden({ art: 'ordnerUmbenennen', anwenderId: a.anwenderId, alt: a.name, neu: n });
    });
  } else {
    void namensDialog(ueberlagerung, farbe, 'Neuer Ordner', '').then((n) => {
      if (n !== null) senden({ art: 'ordnerAnlegen', anwenderId: a.anwenderId, name: n });
    });
  }
}

/** Laufendes Ziehen eines Tabs; `aktiv` erst nach ein paar Pixeln, damit ein Klick ein Klick bleibt. */
let ziehen: { tabId: string; startX: number; aktiv: boolean; vorTabId: string | null } | null = null;
const ZIEH_SCHWELLE = 5;

const tabElemente = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.tabbar .tab')];

/** Ziel bestimmen und markieren: vor dem ersten Tab, dessen Mitte rechts vom Zeiger liegt; Wegwerf-Tabs bleiben unter sich. */
function ziehZiel(x: number): void {
  if (!ziehen) return;
  const alle = tabElemente();
  const selbst = alle.find((e) => e.dataset.tabId === ziehen?.tabId);
  if (!selbst) return;
  const gruppe = alle.filter((e) => e.classList.contains('w') === selbst.classList.contains('w'));
  const ziel = gruppe.find((e) => {
    const r = e.getBoundingClientRect();
    return x < r.left + r.width / 2;
  });
  ziehen.vorTabId = ziel?.dataset.tabId ?? null;
  for (const e of alle) {
    e.classList.toggle('zieht', e === selbst);
    e.classList.toggle('einvor', e === ziel);
    e.classList.toggle('einnach', !ziel && e === gruppe[gruppe.length - 1]);
  }
}

function ziehenBeenden(ablegen: boolean): void {
  const z = ziehen;
  ziehen = null;
  if (!z?.aktiv) return;
  for (const e of tabElemente()) e.classList.remove('zieht', 'einvor', 'einnach');
  // Während des Ziehens ruht der Neuaufbau; jetzt den letzten Stand nachholen.
  if (stand) render(stand);
  if (ablegen && z.vorTabId !== z.tabId) senden({ art: 'tabVerschieben', tabId: z.tabId, vorTabId: z.vorTabId });
}

/**
 * Tabs ziehen mit Zeigerereignissen statt HTML5-Drag: Die Kundenseite unter dem Zeiger bekommt so keine Drag-Daten.
 * Die Listener hängen am Dokument, weil ein Neuaufbau die Tab-Elemente ersetzt.
 */
function ziehenEinrichten(): void {
  document.addEventListener('pointermove', (ev) => {
    if (!ziehen) return;
    // Taste schon los (z. B. über einem Menü losgelassen): nicht weiterziehen.
    if ((ev.buttons & 1) === 0) return ziehenBeenden(false);
    if (!ziehen.aktiv && Math.abs(ev.clientX - ziehen.startX) < ZIEH_SCHWELLE) return;
    ziehen.aktiv = true;
    ziehZiel(ev.clientX);
  });
  document.addEventListener('pointerup', () => ziehenBeenden(true));
  document.addEventListener('pointercancel', () => ziehenBeenden(false));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') ziehenBeenden(false);
  });
}

function bereichMelden(): void {
  let r = { x: 0, y: 0, width: 0, height: 0 };
  if (seite && !ueberlagert) {
    const b = seite.getBoundingClientRect();
    r = { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) };
  }
  const schluessel = `${r.x},${r.y},${r.width},${r.height}`;
  if (schluessel === letzterBereich) return;
  letzterBereich = schluessel;
  senden({ art: 'seitenBereich', ...r });
}

const tabsVon = (s: OberflaechenStand, k: KundeAnsicht): Tab[] => s.tabs.filter((t) => k.anwender.some((a) => a.id === t.anwenderId));
const wegwerfVon = (s: OberflaechenStand, k: KundeAnsicht) => s.wegwerfTabs.filter((t) => t.kundeId === k.id);

function neuesFarbe(s: OberflaechenStand): string {
  return FARBEN[s.kunden.length % FARBEN.length];
}

function menuZeigen(anker: HTMLElement, eintraege: ({ ab: string; label: string; fn: () => void } | '-')[]): void {
  document.querySelectorAll('.menu').forEach((m) => m.remove());
  const m = el('div', 'menu');
  for (const e of eintraege) {
    if (e === '-') {
      m.appendChild(el('hr'));
      continue;
    }
    const b = el('button', '', undefined, [el('span', 'ab2', e.ab), el('span', '', e.label)]);
    b.type = 'button';
    b.onclick = () => {
      schliessen();
      e.fn();
    };
    m.appendChild(b);
  }
  const schliessen = (): void => {
    m.remove();
    document.removeEventListener('click', aussen, true);
    ueberlagerung(false);
  };
  const aussen = (ev: MouseEvent): void => {
    if (!m.contains(ev.target as Node)) schliessen();
  };
  document.body.appendChild(m);
  const r = anker.getBoundingClientRect();
  m.style.top = `${r.bottom + 4}px`;
  m.style.left = `${Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8))}px`;
  ueberlagerung(true);
  setTimeout(() => document.addEventListener('click', aussen, true), 0);
}

function loeschen(name: string, tabs: number, farbe: string, befehl: Befehl): void {
  void loeschenDialog(ueberlagerung, name, tabs, farbe).then((ja) => {
    if (ja) senden(befehl);
  });
}

function kundenDialog(s: OberflaechenStand): void {
  void kundeDialog(ueberlagerung, neuesFarbe(s)).then((r) => {
    if (r) senden({ art: 'kundeAnlegen', name: r.name, farbe: r.farbe, kuerzel: r.kuerzel });
  });
}

function anwenderAnlegen(k: KundeAnsicht): void {
  void anwenderDialog(ueberlagerung, k).then((r) => {
    if (r) senden({ art: 'anwenderAnlegen', kundeId: k.id, ...r });
  });
}

function kundeAendernDialog(k: KundeAnsicht): void {
  void kundeDialog(
    ueberlagerung,
    k.farbe,
    { name: k.name, kuerzel: k.kuerzel, farbe: k.farbe, downloadOrdner: k.downloadOrdner },
    () => senden({ art: 'downloadOrdnerWaehlen', kundeId: k.id }),
  ).then((r) => {
    aenderKundeId = null;
    if (r) {
      senden({ art: 'kundeAendern', kundeId: k.id, name: r.name, kuerzel: r.kuerzel, farbe: r.farbe, ...(r.ordnerStandard ? { downloadOrdner: '' as const } : {}) });
    }
  });
  aenderKundeId = k.id;
}

async function anwenderAendernDialog(k: KundeAnsicht, a: AnwenderAnsicht, startReiter: Reiter = 'anwender'): Promise<void> {
  let daten: Anmeldedaten | 'fehler';
  try {
    daten = (await window.kb.anmeldedatenLesen(a.id)) ?? 'fehler';
  } catch {
    daten = 'fehler';
  }
  const r = await anwenderDialog(ueberlagerung, k, { name: a.name, kuerzel: a.kuerzel, startAdresse: a.startAdressen[0] ?? '' }, daten, startReiter);
  daten = 'fehler';
  if (!r) return;
  senden({ art: 'anwenderAendern', anwenderId: a.id, name: r.name, kuerzel: r.kuerzel, startAdresse: r.startAdresse ?? '' });
  if (r.anmeldedaten) senden({ art: 'anmeldedatenSetzen', anwenderId: a.id, anmeldedaten: r.anmeldedaten });
}

/** Zielzeile neu abfragen; sie enthält nie einen Wert. */
function zielAbfragen(anwenderId: string): void {
  window.kb
    .anmeldungZiel(anwenderId)
    .then((z) => {
      if (aufklapperFuer !== anwenderId) return;
      zielText = z;
      const e = document.querySelector('.aufkl .ziel');
      if (e) e.textContent = z;
    })
    .catch(() => undefined);
}

function aufklapperBauen(k: KundeAnsicht, a: AnwenderAnsicht): HTMLElement {
  const hinterlegt = a.anmeldung.name || a.anmeldung.passwort || a.anmeldung.seiten > 0;
  const kinder: HTMLElement[] = [];
  if (hinterlegt) {
    const einsetzen = (aktion: 'name' | 'passwort'): void => {
      void window.kb.senden({ art: 'anmeldungEinsetzen', anwenderId: a.id, aktion }).finally(() => zielAbfragen(a.id));
    };
    kinder.push(
      knopf('aitem', 'Anmeldename einsetzen', 'Anmeldename einsetzen', () => einsetzen('name')),
      knopf('aitem', 'Passwort einsetzen', 'Passwort einsetzen', () => einsetzen('passwort')),
      el('div', 'ziel', zielText),
    );
  } else {
    kinder.push(knopf('aitem', 'Anmeldedaten hinterlegen …', 'Anmeldedaten hinterlegen …', () => {
      aufklapperFuer = null;
      void anwenderAendernDialog(k, a, 'anmeldedaten');
    }));
  }
  const auf = el('div', 'aufkl', undefined, kinder);
  auf.onmouseenter = () => zielAbfragen(a.id);
  return auf;
}

function kundenZeile(s: OberflaechenStand, k: KundeAnsicht, aktiv: KundeAnsicht | null, tab: { anwenderId: string | 'wegwerf' } | null): HTMLElement {
  const zeile = el('div', `crow${k.id === aktiv?.id ? ' on' : ''}${k.ruhend ? ' rest' : ''}`, undefined, [
    el('span', 'sw'),
    el('span', 'cn', k.name),
    knopf('rb', k.ruhend ? 'Fortsetzen' : 'Ruhen', k.ruhend ? 'Fortsetzen' : 'Ruhen', () => senden({ art: 'ruhenUmschalten', kundeId: k.id })),
    knopf('mini', '✎', `${k.name} ändern`, () => kundeAendernDialog(k)),
    knopf('mini', '×', `${k.name} löschen`, () =>
      loeschen(k.name, tabsVon(s, k).length + wegwerfVon(s, k).length, k.farbe, { art: 'kundeLoeschen', kundeId: k.id }),
    ),
  ]);
  zeile.style.setProperty('--c', k.farbe);
  zeile.onclick = () => senden({ art: 'kundeWaehlen', kundeId: k.id });
  if (k.ruhend) {
    const n = tabsVon(s, k).length;
    return el('div', '', undefined, [zeile, el('div', 'restnote', `${n} Tabs entladen`)]);
  }
  const liste = el('div', 'ulist');
  liste.style.setProperty('--c', k.farbe);
  for (const a of k.anwender) {
    const meine = s.tabs.filter((t) => t.anwenderId === a.id);
    const ist = k.id === aktiv?.id && tab?.anwenderId === a.id;
    const u = el('div', `urow${ist ? ' on' : ''}`, undefined, [
      el('span', 'ab', a.kuerzel),
      el('span', 'un', a.name),
      el('span', 'cnt', String(meine.length)),
      knopf('mini', '+', `Neuer Tab für ${a.name}`, () => senden({ art: 'tabOeffnen', anwenderId: a.id, kundeId: k.id })),
      knopf(`mini key${a.anmeldung.name || a.anmeldung.passwort || a.anmeldung.seiten > 0 ? ' hat' : ''}${aufklapperFuer === a.id ? ' open' : ''}`, '🔑', `Anmeldedaten von ${a.name}`, () => {
        aufklapperFuer = aufklapperFuer === a.id ? null : a.id;
        zielText = '';
        if (stand) render(stand);
        if (aufklapperFuer) zielAbfragen(a.id);
      }),
      knopf('mini', '✎', `${a.name} ändern`, () => void anwenderAendernDialog(k, a)),
      knopf('mini', '×', `${a.name} löschen`, () => loeschen(a.name, meine.length, k.farbe, { art: 'anwenderLoeschen', anwenderId: a.id })),
    ]);
    u.onclick = () => {
      const letzter = [...meine].sort((x, y) => y.zuletztAngesehen - x.zuletztAngesehen)[0];
      senden(letzter ? { art: 'tabWaehlen', tabId: letzter.id } : { art: 'tabOeffnen', anwenderId: a.id, kundeId: k.id });
    };
    liste.appendChild(u);
    if (aufklapperFuer === a.id) liste.appendChild(aufklapperBauen(k, a));
  }
  if (k.id === aktiv?.id) {
    const w = wegwerfVon(s, k);
    const wz = el('div', `urow w${tab?.anwenderId === 'wegwerf' ? ' on' : ''}`, undefined, [
      el('span', 'ab', 'W'),
      el('span', 'un', 'Wegwerf-Tab öffnen'),
      el('span', 'cnt', w.length ? String(w.length) : ''),
    ]);
    wz.onclick = () => senden({ art: 'tabOeffnen', anwenderId: 'wegwerf', kundeId: k.id });
    const plus = el('span', 'ab', '+');
    plus.style.background = '#fff';
    plus.style.color = '#444';
    plus.style.border = '1px solid #bbb';
    const neu = el('div', 'urow add', undefined, [plus, el('span', 'un', 'Anwender anlegen')]);
    neu.onclick = () => anwenderAnlegen(k);
    liste.append(wz, neu);
  }
  return el('div', '', undefined, [zeile, liste]);
}

function kachel(k: KundeAnsicht, aktiv: KundeAnsicht | null): HTMLElement {
  const b = el('button', `ctile${k.id === aktiv?.id ? ' on' : ''}${k.ruhend ? ' rest' : ''}`, k.kuerzel);
  b.type = 'button';
  const name = `${k.name}${k.ruhend ? ' (ruht)' : ''}`;
  b.title = name;
  b.setAttribute('aria-label', name);
  b.style.setProperty('--c', k.farbe);
  b.onclick = () => senden({ art: 'kundeWaehlen', kundeId: k.id });
  return b;
}

function render(s: OberflaechenStand): void {
  const root = document.getElementById('root') as HTMLElement;
  // Eine laufende Eingabe in der Adresszeile überlebt den Neuaufbau.
  const alt = document.activeElement;
  const eingabeBehalten =
    alt instanceof HTMLInputElement && alt.classList.contains('url') ? { wert: alt.value, von: alt.selectionStart, bis: alt.selectionEnd } : null;

  const aktiv = s.kunden.find((k) => k.id === s.aktiverKundeId) ?? null;
  const normal = s.tabs.find((t) => t.id === s.aktiverTabId);
  const weg = s.wegwerfTabs.find((t) => t.id === s.aktiverTabId);
  const anw = aktiv?.anwender.find((a) => a.id === normal?.anwenderId);
  const tab = aktiv ? (normal && anw ? { anwenderId: anw.id } : weg && weg.kundeId === aktiv.id ? { anwenderId: 'wegwerf' } : null) : null;
  const aktuell = tab ? (normal && anw ? normal : weg) : null;

  const ruhende = s.kunden.filter((k) => k.ruhend);
  const laufende = s.kunden.filter((k) => !k.ruhend);
  const faltet = s.seitenleisteEingeklappt;

  let seitenleiste: HTMLElement;
  if (faltet) {
    seitenleiste = el('aside', 'side slim');
    seitenleiste.appendChild(knopf('fold', '»', 'Seitenleiste ausklappen', () => senden({ art: 'seitenleisteUmschalten' })));
    seitenleiste.querySelector('.fold')?.setAttribute('aria-expanded', 'false');
    laufende.forEach((k) => seitenleiste.appendChild(kachel(k, aktiv)));
    if (ruhende.length) {
      seitenleiste.appendChild(el('div', 'mdiv'));
      ruhende.forEach((k) => seitenleiste.appendChild(kachel(k, aktiv)));
    }
    seitenleiste.appendChild(knopf('kadd', '+', 'Kunde anlegen', () => kundenDialog(s)));
    seitenleiste.appendChild(versionsZeile(s.version, s.version));
  } else {
    const falten = knopf('fold', '«', 'Seitenleiste einklappen', () => senden({ art: 'seitenleisteUmschalten' }));
    falten.setAttribute('aria-expanded', 'true');
    seitenleiste = el('aside', 'side', undefined, [el('div', 'sh', undefined, [el('h4', '', 'Kunden und Anwender'), falten])]);
    laufende.forEach((k) => seitenleiste.appendChild(kundenZeile(s, k, aktiv, tab)));
    if (ruhende.length) {
      const sec = el('div', 'restsec', undefined, [el('h4', '', 'Ruhende Kunden')]);
      ruhende.forEach((k) => sec.appendChild(kundenZeile(s, k, aktiv, tab)));
      seitenleiste.appendChild(sec);
    }
    const neu = el('button', 'addk');
    neu.type = 'button';
    neu.append(el('span', 'ab', '+'), el('span', '', 'Kunde anlegen'));
    neu.setAttribute('aria-label', 'Kunde anlegen');
    neu.onclick = () => kundenDialog(s);
    seitenleiste.appendChild(neu);
    seitenleiste.appendChild(
      el('div', 'listek', undefined, [
        knopf('liste', 'Kundenliste exportieren …', 'Kundenliste exportieren', () => senden({ art: 'exportieren' })),
        knopf('liste', 'Kundenliste importieren …', 'Kundenliste importieren', () => senden({ art: 'importieren' })),
      ]),
    );
    seitenleiste.appendChild(versionsZeile(`Version ${s.version}`, s.version));
  }

  const main = el('div', 'main');
  if (aktiv) {
    // Tab-Leiste
    const leiste = el('div', 'tabbar');
    const eintraege = [
      ...tabsVon(s, aktiv).map((t) => ({ id: t.id, titel: t.titel, url: t.url, kuerzel: aktiv.anwender.find((a) => a.id === t.anwenderId)?.kuerzel ?? '?', name: aktiv.anwender.find((a) => a.id === t.anwenderId)?.name ?? '', w: false })),
      ...wegwerfVon(s, aktiv).map((t) => ({ id: t.id, titel: t.titel, url: t.url, kuerzel: 'W', name: 'Wegwerf', w: true })),
    ];
    for (const t of eintraege) {
      const x = knopf('x', '×', 'Tab schließen', () => senden({ art: 'tabSchliessen', tabId: t.id }));
      const e = el('div', `tab${t.id === s.aktiverTabId ? ' on' : ''}${t.w ? ' w' : ''}${aktiv.ruhend ? ' off' : ''}`, undefined, [
        el('span', 'ab', t.kuerzel),
        el('span', 'tt', t.titel),
        aktiv.ruhend ? null : x,
      ]);
      e.style.setProperty('--c', aktiv.farbe);
      e.title = `${t.titel} (${t.name})`;
      e.dataset.tabId = t.id;
      if (!aktiv.ruhend) {
        e.onpointerdown = (ev) => {
          // Strg+Klick ist am Mac ein Rechtsklick; „×“ schließt nur.
          if (ev.button !== 0 || ev.ctrlKey || x.contains(ev.target as Node)) return;
          ziehen = { tabId: t.id, startX: ev.clientX, aktiv: false, vorTabId: t.id };
        };
        e.oncontextmenu = (ev) => {
          ev.preventDefault();
          ziehenBeenden(false);
          senden({ art: 'tabMenue', tabId: t.id, x: ev.clientX, y: ev.clientY });
        };
      }
      e.onclick = () => {
        if (!aktiv.ruhend) senden({ art: 'tabWaehlen', tabId: t.id });
      };
      leiste.appendChild(e);
    }
    if (!aktiv.ruhend) {
      const plus = knopf('plus', '+', 'Neuer Tab', () =>
        menuZeigen(plus, [
          ...aktiv.anwender.map((a) => ({ ab: a.kuerzel, label: `Neuer Tab für ${a.name}`, fn: () => senden({ art: 'tabOeffnen', anwenderId: a.id, kundeId: aktiv.id }) })),
          '-',
          { ab: 'W', label: 'Wegwerf-Tab öffnen', fn: () => senden({ art: 'tabOeffnen', anwenderId: 'wegwerf', kundeId: aktiv.id }) },
        ] as Parameters<typeof menuZeigen>[1]),
      );
      leiste.appendChild(plus);
    }

    // Werkzeugleiste
    const tid = aktuell?.id ?? '';
    const nav = el('span', 'nav', undefined, [
      knopf('', '‹', 'Zurück', () => tid && senden({ art: 'zurueck', tabId: tid })),
      knopf('', '›', 'Vor', () => tid && senden({ art: 'vor', tabId: tid })),
      knopf('', '↻', 'Neu laden', () => tid && senden({ art: 'neuLaden', tabId: tid })),
    ]);
    const omni = el('div', `omni${aktiv.ruhend || !aktuell ? ' off' : ''}`, undefined, [el('span', 'chip k', aktiv.name)]);
    if (!aktiv.ruhend && aktuell) {
      const ich = weg ? 'Wegwerf' : (anw?.name ?? '');
      const b = el('b', '', weg ? 'W' : (anw?.kuerzel ?? ''));
      omni.appendChild(el('span', `chip u${weg ? ' w' : ''}`, undefined, [b, document.createTextNode(ich) as unknown as HTMLElement]));
      const url = el('input', 'url');
      url.type = 'text';
      url.value = aktuell.url === 'about:blank' ? '' : aktuell.url;
      url.placeholder = 'Adresse eingeben';
      url.setAttribute('aria-label', 'Adresse');
      url.spellcheck = false;
      url.onkeydown = (ev) => {
        if (ev.key === 'Enter') senden({ art: 'navigieren', tabId: tid, eingabe: url.value });
      };
      omni.appendChild(url);
    } else {
      omni.appendChild(el('span', 'url', aktiv.ruhend ? 'Kunde ruht. Zum Laden fortsetzen.' : 'Kein Tab geöffnet'));
    }
    if (!aktiv.ruhend && normal && anw) {
      const href = favoritAdresse(normal.url);
      const ist = href !== null && anw.favoriten.some((f) => f.url === href);
      const label = ist ? 'Favorit entfernen' : 'Favorit setzen';
      omni.appendChild(knopf(`star${ist ? ' on' : ''}`, ist ? '★' : '☆', label, () => favoritFenster(normal, anw, aktiv.farbe)));
    }
    const leisteMoeglich = !aktiv.ruhend && !!anw && (anw.favoriten.length > 0 || anw.favoritenOrdner.length > 0) && !weg;
    if (leisteMoeglich) {
      const sichtbar = !s.favoritenleisteAusgeblendet;
      const sym = knopf('star lsym', '▤', sichtbar ? 'Favoritenleiste ausblenden' : 'Favoritenleiste einblenden', () => senden({ art: 'favoritenleisteUmschalten' }));
      sym.setAttribute('aria-pressed', String(sichtbar));
      omni.appendChild(sym);
    }
    const werkzeug = el('div', 'toolbar', undefined, [nav, omni, downloadSymbol(s.downloads, aktiv.id, s.downloadBlaseOffen)]);
    main.append(leiste, werkzeug);

    if (leisteMoeglich && !s.favoritenleisteAusgeblendet && anw) {
      const fl = el('div', 'favleiste');
      fl.setAttribute('aria-label', 'Favoriten');
      fl.oncontextmenu = (ev) => menueOeffnen(ev, anw.id, { art: 'leiste' });
      for (const name of anw.favoritenOrdner) {
        const chip = knopf('ordner', `${name} ▾`, `Ordner ${name}`, () => {
          const r = chip.getBoundingClientRect();
          senden({ art: 'favoritenMenue', anwenderId: anw.id, ziel: { art: 'ordnerOeffnen', name }, x: r.left, y: r.bottom });
        });
        chip.oncontextmenu = (ev) => menueOeffnen(ev, anw.id, { art: 'ordner', name });
        fl.appendChild(chip);
      }
      for (const f of anw.favoriten.filter((x) => x.ordner === undefined)) {
        const fav = knopf('fav', f.titel || f.url, f.url, () => normal && senden({ art: 'navigieren', tabId: normal.id, eingabe: f.url }));
        fav.setAttribute('aria-label', f.titel || f.url);
        fav.oncontextmenu = (ev) => menueOeffnen(ev, anw.id, { art: 'favorit', url: f.url });
        fl.appendChild(el('span', 'favz', undefined, [fav]));
      }
      main.appendChild(fl);
    }

    const text = s.hinweis && s.hinweis !== hinweisWeg ? s.hinweis : null;
    if (text) {
      const h = el('div', 'hinweis', undefined, [el('span', '', text), knopf('', '×', 'Hinweis schließen', () => {
        hinweisWeg = text;
        render(s);
      })]);
      h.setAttribute('role', 'status');
      main.appendChild(h);
    }

    if (aktiv.ruhend) {
      const rp = el('div', 'restpanel', undefined, [
        el('h2', '', `${aktiv.name} ruht`),
        el('p', '', `${tabsVon(s, aktiv).length} Tabs sind entladen und belegen keinen Speicher. Anmeldungen und Tab-Liste bleiben erhalten.`),
        knopf('go', 'Fortsetzen', 'Fortsetzen', () => senden({ art: 'ruhenUmschalten', kundeId: aktiv.id })),
      ]);
      rp.style.setProperty('--c', aktiv.farbe);
      main.appendChild(rp);
      seite = null;
    } else {
      seite = el('div', 'page', aktuell ? undefined : 'Kein Tab geöffnet. Mit + einen neuen Tab für einen Anwender öffnen.');
      main.appendChild(seite);
    }
    main.style.setProperty('--c', aktiv.farbe);
  } else {
    seite = null;
    main.appendChild(el('div', 'restpanel', undefined, [el('h2', '', 'Noch kein Kunde'), el('p', '', 'Mit „Kunde anlegen“ in der Seitenleiste beginnen.')]));
    if (s.hinweis) main.appendChild(el('div', 'hinweis', s.hinweis));
  }

  const wurzel = el('div', `A${faltet ? ' folded' : ''}`, undefined, [seitenleiste, main]);
  wurzel.style.setProperty('--c', aktiv?.farbe ?? '#888');
  root.replaceChildren(wurzel);

  if (eingabeBehalten) {
    const neu = root.querySelector('input.url') as HTMLInputElement | null;
    if (neu) {
      neu.value = eingabeBehalten.wert;
      neu.focus();
      neu.setSelectionRange(eingabeBehalten.von, eingabeBehalten.bis);
    }
  }

  beobachter?.disconnect();
  if (seite) beobachter?.observe(seite);
  bereichMelden();
}

export function starten(): void {
  beobachter = new ResizeObserver(() => bereichMelden());
  window.kb.beiStand((s) => {
    stand = s;
    const ak = aenderKundeId ? s.kunden.find((k) => k.id === aenderKundeId) : null;
    if (ak) ordnerAktualisieren(ak.downloadOrdner);
    if (!s.hinweis) hinweisWeg = null;
    if (!ziehen?.aktiv) render(s);
  });
  window.kb.beiAufforderung(aufforderungBehandeln);
  ziehenEinrichten();
  // Der Aufklapper bleibt offen, bis außerhalb von Aufklapper und Schlüssel geklickt wird (ohne Neuaufbau, damit der Fokus bleibt).
  document.addEventListener('mousedown', (ev) => {
    if (!aufklapperFuer) return;
    const t = ev.target as Element | null;
    if (t?.closest('.aufkl, .key')) return;
    aufklapperFuer = null;
    document.querySelector('.aufkl')?.remove();
    document.querySelectorAll('.key.open').forEach((e) => e.classList.remove('open'));
  });
  window.addEventListener('resize', () => bereichMelden());
  void stand;
}
