import type { TabfensterApi, TabfensterBefehl, TabfensterStand } from '../shared/api';

declare global {
  interface Window {
    kbTabfenster: TabfensterApi;
  }
}

const senden = (b: TabfensterBefehl): void => {
  void window.kbTabfenster.senden(b);
};
const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const url = el<HTMLInputElement>('url');
const laden = el<HTMLButtonElement>('laden');
let stand: TabfensterStand | null = null;

const adresseZeigen = (): void => {
  url.value = !stand || stand.url === 'about:blank' ? '' : stand.url;
};

/** Texte nur über textContent, nie über innerHTML. */
function zeigen(s: TabfensterStand): void {
  stand = s;
  document.body.style.setProperty('--c', s.farbe);
  document.body.classList.toggle('wegwerf', s.wegwerf);
  el('kunde').textContent = s.kunde;
  el('kuerzel').textContent = s.wegwerf ? 'W' : s.kuerzel;
  el('anwender').textContent = s.anwender;
  laden.textContent = s.laedt ? '×' : '↻';
  laden.title = s.laedt ? 'Laden abbrechen' : 'Neu laden';
  laden.setAttribute('aria-label', laden.title);
  el('zoom').hidden = s.zoom === 1;
  el('zoom').textContent = `${Math.round(s.zoom * 100)} %`;
  el('hinweis').hidden = !s.hinweis;
  el('hinweis').textContent = s.hinweis ?? '';
  // Eine laufende Eingabe nie überschreiben.
  if (document.activeElement !== url) adresseZeigen();
}

el('zurueck').onclick = () => senden({ art: 'zurueck' });
el('vor').onclick = () => senden({ art: 'vor' });
laden.onclick = () => senden({ art: stand?.laedt ? 'ladenAbbrechen' : 'neuLaden' });
el('zoom').onclick = () => senden({ art: 'zoomZuruecksetzen' });
el('heim').onclick = () => senden({ art: 'zurueckholen' });
url.onkeydown = (ev) => {
  if (ev.key === 'Enter') {
    senden({ art: 'navigieren', eingabe: url.value });
    url.blur();
  } else if (ev.key === 'Escape') url.blur();
};
url.onblur = adresseZeigen;
window.kbTabfenster.beiStand(zeigen);
