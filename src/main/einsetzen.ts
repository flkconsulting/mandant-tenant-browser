import { ipcMain, type WebFrameMain } from 'electron';
import { KANAL_FELD_ANTWORT, KANAL_FELD_FRAGE, type FeldAntwort, type FeldArt, type FeldFrage } from '../shared/feldart';
import type { Anmeldedaten } from '../shared/model';
import { passwortWaehlen } from './anmeldedaten';

export type Aktion = 'name' | 'passwort';

const ARTEN: readonly FeldArt[] = ['password', 'text', 'email', 'sonstiges', 'keins'];

export const MELDUNG_OHNE_HERKUNFT = 'Passwort hier nicht möglich: Herkunft des Bereichs nicht erkennbar.';

/** Reine Entscheidung (D-12, D-14, D-16); Meldungen enthalten nie einen Wert. */
export function einsetzenEntscheiden(p: {
  aktion: Aktion;
  art: FeldArt;
  host: string | null;
  daten: Anmeldedaten | undefined;
}): { ok: true; text: string; meldung: string } | { ok: false; meldung: string } {
  if (p.art === 'keins') return { ok: false, meldung: 'Kein Feld ausgewählt.' };
  if (p.aktion === 'passwort') {
    if (p.art !== 'password') {
      return { ok: false, meldung: 'Passwort nur in ein Passwortfeld. Ist das Passwort auf der Seite sichtbar geschaltet, dort zuerst verbergen.' };
    }
    // D-16: ohne erkennbaren Host kein Passwort, auch nicht das Standard-Passwort.
    if (p.host === null) return { ok: false, meldung: MELDUNG_OHNE_HERKUNFT };
    const w = passwortWaehlen(p.daten, p.host);
    if (!w) return { ok: false, meldung: 'Nichts hinterlegt.' };
    return {
      ok: true,
      text: w.passwort,
      meldung: w.quelle === 'seite' ? `Passwort eingesetzt (Seiten-Passwort für ${p.host}).` : 'Passwort eingesetzt (Standard-Passwort).',
    };
  }
  if (p.art === 'password') return { ok: false, meldung: 'Anmeldename nicht in ein Passwortfeld.' };
  if (p.art === 'sonstiges') return { ok: false, meldung: 'Hier lässt sich kein Anmeldename einsetzen.' };
  const name = p.daten?.anmeldename ?? '';
  if (name === '') return { ok: false, meldung: 'Nichts hinterlegt.' };
  return { ok: true, text: name, meldung: 'Anmeldename eingesetzt.' };
}

/** Zielzeile für die Oberfläche; ohne Werte. */
export function zielzeile(p: { art: FeldArt; host: string | null; daten: Anmeldedaten | undefined }): string {
  if (p.art === 'keins') return 'Ziel: kein Feld ausgewählt';
  const auf = p.host ? ` auf ${p.host}` : '';
  if (p.art === 'password') {
    if (p.host === null) return 'Ziel: Passwortfeld · Herkunft unbekannt, kein Passwort';
    const w = passwortWaehlen(p.daten, p.host);
    const quelle = w === null ? 'nichts hinterlegt' : w.quelle === 'seite' ? 'Seiten-Passwort' : 'Standard-Passwort';
    return `Ziel: Passwortfeld${auf} · ${quelle}`;
  }
  if (p.art === 'sonstiges') return `Ziel: anderes Feld${auf}`;
  return `Ziel: Textfeld${auf}`;
}

/**
 * Wahl des Ziel-Tabs (D-13, Spec 7.4.1): das zuletzt benutzte Pop-up, wenn sein Tab dem Anwender gehört,
 * sonst der aktive Tab (dort greifen die Besitz- und Wegwerf-Prüfungen).
 */
export function einsetzTabWaehlen(p: {
  popupTabId: string | null;
  /** Zuletzt benutzter Tab in einem eigenen Fenster. */
  eigenerTabId?: string | null;
  aktivTabId: string | null;
  gehoertDazu: (tabId: string) => boolean;
}): { tabId: string; popup: boolean } | null {
  if (p.popupTabId && p.gehoertDazu(p.popupTabId)) return { tabId: p.popupTabId, popup: true };
  if (p.eigenerTabId && p.gehoertDazu(p.eigenerTabId)) return { tabId: p.eigenerTabId, popup: false };
  return p.aktivTabId ? { tabId: p.aktivTabId, popup: false } : null;
}

/**
 * Host eines Rahmens, nur für http und https (D-16): aus seiner Adresse, bei Rahmen ohne eigene Adresse
 * (about:blank, srcdoc, blob) aus seiner Herkunft; undurchsichtige Herkunft (`"null"`) ergibt keinen Host.
 */
export function hostVon(frame: WebFrameMain): string | null {
  return httpHost(frame.url) ?? httpHost(frame.origin);
}

function httpHost(adresse: unknown): string | null {
  if (typeof adresse !== 'string') return null;
  try {
    const u = new URL(adresse);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname : null;
  } catch {
    return null;
  }
}

/** Fragt den Rahmen nach der Feldart; angenommen wird nur die Antwort genau dieses Rahmens mit passender id. */
export function feldAbfragen(frame: WebFrameMain, wartezeitMs = 1000): Promise<FeldArt | null> {
  return new Promise((fertig) => {
    const id = crypto.randomUUID();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const beenden = (r: FeldArt | null): void => {
      if (timer) clearTimeout(timer);
      ipcMain.removeListener(KANAL_FELD_ANTWORT, hoeren);
      fertig(r);
    };
    const hoeren = (event: { senderFrame?: unknown }, antwort: Partial<FeldAntwort> | undefined): void => {
      if (event.senderFrame !== frame || antwort?.id !== id) return;
      if (!ARTEN.includes(antwort.art as FeldArt)) return;
      beenden(antwort.art as FeldArt);
    };
    ipcMain.on(KANAL_FELD_ANTWORT, hoeren);
    timer = setTimeout(() => beenden(null), wartezeitMs);
    try {
      const frage: FeldFrage = { id };
      frame.send(KANAL_FELD_FRAGE, frage);
    } catch {
      beenden(null);
    }
  });
}

export const MELDUNG_EIGENER_PROZESS = 'In diesem eingebetteten Bereich nicht möglich.';

/** `insertText` erreicht Rahmen in einem anderen Prozess als dem Hauptrahmen nicht (F-7): dort nichts einsetzen. */
export function rahmenEigenerProzess(frame: WebFrameMain, hauptrahmen: WebFrameMain): boolean {
  return frame !== hauptrahmen && frame.processId !== hauptrahmen.processId;
}

/** Vor dem Einsetzen: Rahmen lebt, Adresse und Feldart sind unverändert gegenüber der ersten Abfrage. */
export async function feldBestaetigen(
  frame: WebFrameMain,
  art: FeldArt,
  url: string,
  abfragen: (f: WebFrameMain) => Promise<FeldArt | null> = feldAbfragen,
): Promise<boolean> {
  if (frame.isDestroyed() || frame.url !== url) return false;
  const jetzt = await abfragen(frame);
  return jetzt === art && !frame.isDestroyed() && frame.url === url;
}

/** Wartet höchstens `ms`; bei Ablauf wird abgelehnt (der Aufruf selbst läuft weiter). */
export function mitZeitlimit<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((ok, nein) => {
    const t = setTimeout(() => nein(new Error('Zeitlimit')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        ok(v);
      },
      (e) => {
        clearTimeout(t);
        nein(e);
      },
    );
  });
}
