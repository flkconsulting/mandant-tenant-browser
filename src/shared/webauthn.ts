// WebAuthn-Regeln für Tab-Seiten (D-1, D-20). Läuft per contextBridge.executeInMainWorld in der Welt
// der Seite; Electron serialisiert die Funktion, sie darf deshalb nichts von außen verwenden.
// nurExtern = false (Mac, Linux): Passkey-Anfragen sofort ablehnen, sonst hängt die Seite (F-1, F-8).
// nurExtern = true (Windows): Anfragen an den Windows-Dialog durchlassen, bevorzugt für Handy (QR-Code)
// und USB-Sicherheitsschlüssel (D-20). Neue Passkeys nur dort, weil ein Hello-Passkey in Windows statt
// in der Partition des Tabs läge. Bei der Anmeldung kann Windows Hello trotzdem erscheinen; die Seite
// kann es nicht ausschließen, es ist erlaubt (F-10, D-21).
export function webauthnRegelnSetzen(nurExtern: boolean): void {
  const ablehnen = () => Promise.reject(new DOMException('Nicht erlaubt', 'NotAllowedError'));
  const falsch = () => Promise.resolve(false);
  const setze = (ziel: object | undefined, name: string, wert: unknown) => {
    if (!ziel) return;
    try {
      Object.defineProperty(ziel, name, { value: wert, configurable: true, writable: true });
    } catch {
      // Eigenschaft nicht überschreibbar: ignorieren.
    }
  };
  const fenster = globalThis as unknown as {
    CredentialsContainer?: { prototype: Record<string, unknown> };
    PublicKeyCredential?: object;
  };
  const proto = fenster.CredentialsContainer?.prototype;
  // Seiten sollen weder Windows Hello noch die Passkey-Vorschlagsliste im Anmeldefeld anbieten.
  setze(fenster.PublicKeyCredential, 'isUserVerifyingPlatformAuthenticatorAvailable', falsch);
  setze(fenster.PublicKeyCredential, 'isConditionalMediationAvailable', falsch);

  if (!nurExtern) {
    setze(proto, 'get', ablehnen);
    setze(proto, 'create', ablehnen);
    return;
  }

  type Optionen = { mediation?: string; publicKey?: Record<string, unknown> } & Record<string, unknown>;
  type Aufruf = (this: unknown, optionen?: Optionen) => Promise<unknown>;
  const hinweise = ['security-key', 'hybrid'];
  const umschreiben = (original: unknown, anlegen: boolean) =>
    function (this: unknown, optionen?: Optionen) {
      if (typeof original !== 'function') return ablehnen();
      const pk = optionen?.publicKey;
      if (!pk) return (original as Aufruf).call(this, optionen);
      // Vorschlagsliste im Anmeldefeld (conditional) hätte nur Windows Hello zur Auswahl.
      if (optionen?.mediation === 'conditional') return ablehnen();
      const neu: Record<string, unknown> = { ...pk, hints: hinweise };
      if (anlegen) {
        const auswahl = (pk.authenticatorSelection ?? {}) as Record<string, unknown>;
        neu.authenticatorSelection = { ...auswahl, authenticatorAttachment: 'cross-platform' };
      }
      return (original as Aufruf).call(this, { ...optionen, publicKey: neu });
    };
  setze(proto, 'get', umschreiben(proto?.get, false));
  setze(proto, 'create', umschreiben(proto?.create, true));
}
