// WebAuthn-Ablehn-Preload (F-1): nur dieser Aufruf, sonst nichts; keine Brücke für Webseiten.
import { contextBridge, ipcRenderer } from 'electron';
import { feldArtVon, KANAL_FELD_ANTWORT, KANAL_FELD_FRAGE, type FeldAntwort, type FeldKnoten } from '../shared/feldart';

// Passkey-Probe (D-19): Fassung mit KB_PASSKEY_PROBE=1 gebaut, dann keine Ablehnung (nie für Pakete).
if (process.env.KB_PASSKEY_PROBE !== '1') contextBridge.executeInMainWorld({
  func: () => {
    const ablehnen = () => Promise.reject(new DOMException('Nicht erlaubt', 'NotAllowedError'));
    const falsch = () => Promise.resolve(false);
    const setze = (ziel: object | undefined, name: string, wert: () => Promise<unknown>) => {
      if (!ziel) return;
      try {
        Object.defineProperty(ziel, name, { value: wert, configurable: true, writable: true });
      } catch {
        // Eigenschaft nicht überschreibbar: ignorieren.
      }
    };
    const container = (window as unknown as { CredentialsContainer?: { prototype: object } }).CredentialsContainer;
    setze(container?.prototype, 'get', ablehnen);
    setze(container?.prototype, 'create', ablehnen);
    const pkc = (window as unknown as { PublicKeyCredential?: object }).PublicKeyCredential;
    setze(pkc, 'isUserVerifyingPlatformAuthenticatorAvailable', falsch);
    setze(pkc, 'isConditionalMediationAvailable', falsch);
  },
});

// Feldart für das Einsetzen von Anmeldedaten: jeder Frame antwortet für sein eigenes Dokument.
// Die Antwort enthält nur id und Art, nie einen Feldwert oder Host; nichts wird der Seite exponiert.
ipcRenderer.on(KANAL_FELD_FRAGE, (_ereignis, frage: { id?: unknown }) => {
  if (typeof frage?.id !== 'string') return;
  const antwort: FeldAntwort = { id: frage.id, art: feldArtVon(document.activeElement as FeldKnoten | null) };
  ipcRenderer.send(KANAL_FELD_ANTWORT, antwort);
});
