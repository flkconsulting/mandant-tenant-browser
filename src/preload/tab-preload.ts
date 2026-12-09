// WebAuthn-Ablehn-Preload (F-1): nur dieser Aufruf, sonst nichts; keine Brücke für Webseiten.
import { contextBridge } from 'electron';

contextBridge.executeInMainWorld({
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
