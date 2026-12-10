// Tab-Preload: WebAuthn-Regeln (F-1, D-20) und Feldart; keine Brücke für Webseiten.
import { contextBridge, ipcRenderer } from 'electron';
import { webauthnRegelnSetzen } from '../shared/webauthn';
import { feldArtVon, KANAL_FELD_ANTWORT, KANAL_FELD_FRAGE, type FeldAntwort, type FeldKnoten } from '../shared/feldart';

// Passkey nur unter Windows, und dort nur Handy und USB-Schlüssel (D-20); sonst ablehnen (D-1).
contextBridge.executeInMainWorld({ func: webauthnRegelnSetzen, args: [process.platform === 'win32'] });

// Feldart für das Einsetzen von Anmeldedaten: jeder Frame antwortet für sein eigenes Dokument.
// Die Antwort enthält nur id und Art, nie einen Feldwert oder Host; nichts wird der Seite exponiert.
ipcRenderer.on(KANAL_FELD_FRAGE, (_ereignis, frage: { id?: unknown }) => {
  if (typeof frage?.id !== 'string') return;
  const antwort: FeldAntwort = { id: frage.id, art: feldArtVon(document.activeElement as FeldKnoten | null) };
  ipcRenderer.send(KANAL_FELD_ANTWORT, antwort);
});
