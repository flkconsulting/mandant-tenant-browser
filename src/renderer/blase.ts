import type { BlasenApi, BlasenBefehl, BlasenStand, DownloadAnsicht } from '../shared/api';
import { statusText } from '../shared/download';

declare global {
  interface Window {
    kbBlase: BlasenApi;
  }
}

const senden = (b: BlasenBefehl): void => {
  void window.kbBlase.senden(b);
};

/** Element bauen; Texte nur über textContent, nie über innerHTML. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, klasse = '', text?: string, kinder: HTMLElement[] = []): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  for (const k of kinder) e.appendChild(k);
  return e;
}

function knopf(klasse: string, text: string, label: string, b: BlasenBefehl): HTMLButtonElement {
  const k = el('button', klasse, text);
  k.type = 'button';
  k.title = label;
  k.setAttribute('aria-label', label);
  k.onclick = () => senden(b);
  return k;
}

function zeile(d: DownloadAnsicht): HTMLElement {
  const name = el('div', 'dlname', d.datei);
  name.title = d.datei;
  const ort = el('div', 'dlort', d.status === 'fertig' ? `in ${d.ordner}` : '');
  ort.title = d.ordner;
  const knoepfe = el('div', 'dlknoepfe');
  if (d.status === 'laeuft') knoepfe.appendChild(knopf('dlk', 'Abbrechen', `Download ${d.datei} abbrechen`, { art: 'downloadAbbrechen', downloadId: d.id }));
  if (d.status === 'fertig') {
    if (d.oeffnenErlaubt) knoepfe.appendChild(knopf('dlk', 'Öffnen', `${d.datei} öffnen`, { art: 'downloadOeffnen', downloadId: d.id }));
    knoepfe.appendChild(knopf('dlk', 'Im Ordner zeigen', `${d.datei} im Ordner zeigen`, { art: 'downloadZeigen', downloadId: d.id }));
  }
  const sym = el('span', 'dlsym', d.status === 'laeuft' ? '⇣' : d.status === 'fertig' ? '✓' : '!');
  const z = el('div', 'dl', undefined, [sym, name, el('div', `dlstatus ${d.status}`, statusText(d)), ort, knoepfe]);
  z.setAttribute('role', 'status');
  return z;
}

function render(s: BlasenStand): void {
  const wurzel = document.getElementById('blase');
  if (!wurzel) return;
  const kopf = el('div', 'kopf', undefined, [el('span', '', 'Downloads'), knopf('zu', '×', 'Schließen', { art: 'blaseSchliessen' })]);
  const zeilen = el('div', 'zeilen', undefined, s.downloads.map(zeile));
  const fuss = el('div', 'fuss');
  if (s.downloads.some((d) => d.status !== 'laeuft')) fuss.appendChild(knopf('dlk', 'Erledigte ausblenden', 'Erledigte Downloads ausblenden', { art: 'downloadsAufraeumen' }));
  wurzel.replaceChildren(kopf, zeilen, fuss);
}

export function starten(): void {
  window.kbBlase.beiStand(render);
  const wurzel = document.getElementById('blase');
  if (wurzel) {
    let letzte = -1;
    new ResizeObserver(() => {
      const h = Math.ceil(wurzel.getBoundingClientRect().height);
      if (h !== letzte) {
        letzte = h;
        senden({ art: 'blaseHoehe', hoehe: h });
      }
    }).observe(wurzel);
  }
  document.addEventListener('mouseenter', () => senden({ art: 'blaseZeiger', drin: true }));
  document.addEventListener('mouseleave', () => senden({ art: 'blaseZeiger', drin: false }));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') senden({ art: 'blaseSchliessen' });
  });
}

starten();
