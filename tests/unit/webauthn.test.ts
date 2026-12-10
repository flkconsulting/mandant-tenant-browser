import { describe, expect, it } from 'vitest';
import { webauthnRegelnSetzen } from '../../src/shared/webauthn';

type Aufruf = (optionen?: unknown) => Promise<unknown>;

// Führt die Funktion wie contextBridge.executeInMainWorld aus: serialisiert, mit eigener globaler Welt.
function welt(nurExtern: boolean) {
  const aufrufe: { art: string; optionen: unknown }[] = [];
  class CredentialsContainer {}
  Object.assign(CredentialsContainer.prototype, {
    get: (optionen: unknown) => (aufrufe.push({ art: 'get', optionen }), Promise.resolve('ok')),
    create: (optionen: unknown) => (aufrufe.push({ art: 'create', optionen }), Promise.resolve('ok')),
  });
  const PublicKeyCredential = {
    isUserVerifyingPlatformAuthenticatorAvailable: () => Promise.resolve(true),
    isConditionalMediationAvailable: () => Promise.resolve(true),
  };
  const globals = { CredentialsContainer, PublicKeyCredential, DOMException };
  const quelltext = `(${webauthnRegelnSetzen.toString()})(nurExtern)`;
  new Function('globalThis', 'nurExtern', quelltext)(globals, nurExtern);
  const c = CredentialsContainer.prototype as unknown as { get: Aufruf; create: Aufruf };
  return { c, pkc: PublicKeyCredential, aufrufe };
}

const fehlername = (p: Promise<unknown>) => p.then(() => 'ok', (e: Error) => e.name);

describe('webauthnRegelnSetzen', () => {
  it('lehnt ohne Windows get und create sofort ab (D-1)', async () => {
    const { c, pkc, aufrufe } = welt(false);
    expect(await fehlername(c.get({ publicKey: { challenge: new Uint8Array(32) } }))).toBe('NotAllowedError');
    expect(await fehlername(c.create({ publicKey: {} }))).toBe('NotAllowedError');
    expect(await pkc.isUserVerifyingPlatformAuthenticatorAvailable()).toBe(false);
    expect(await pkc.isConditionalMediationAvailable()).toBe(false);
    expect(aufrufe).toHaveLength(0);
  });

  it('lässt unter Windows get mit Hinweisen auf Handy und USB-Schlüssel durch (D-20)', async () => {
    const { c, aufrufe } = welt(true);
    const challenge = new Uint8Array(32);
    expect(await c.get({ publicKey: { challenge, rpId: 'login.example', hints: ['client-device'] } })).toBe('ok');
    expect(aufrufe).toEqual([
      { art: 'get', optionen: { publicKey: { challenge, rpId: 'login.example', hints: ['security-key', 'hybrid'] } } },
    ]);
  });

  it('erzwingt unter Windows beim Anlegen cross-platform, übrige Auswahl bleibt', async () => {
    const { c, aufrufe } = welt(true);
    await c.create({
      signal: 's',
      publicKey: { rp: { id: 'login.example' }, authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required' } },
    });
    expect(aufrufe[0].optionen).toEqual({
      signal: 's',
      publicKey: {
        rp: { id: 'login.example' },
        authenticatorSelection: { authenticatorAttachment: 'cross-platform', residentKey: 'required' },
        hints: ['security-key', 'hybrid'],
      },
    });
  });

  it('meldet unter Windows kein Windows Hello und lehnt die Vorschlagsliste ab', async () => {
    const { c, pkc, aufrufe } = welt(true);
    expect(await pkc.isUserVerifyingPlatformAuthenticatorAvailable()).toBe(false);
    expect(await pkc.isConditionalMediationAvailable()).toBe(false);
    expect(await fehlername(c.get({ mediation: 'conditional', publicKey: {} }))).toBe('NotAllowedError');
    expect(aufrufe).toHaveLength(0);
  });

  it('reicht Anfragen ohne publicKey unverändert durch', async () => {
    const { c, aufrufe } = welt(true);
    await c.get({ password: true });
    expect(aufrufe).toEqual([{ art: 'get', optionen: { password: true } }]);
  });
});
