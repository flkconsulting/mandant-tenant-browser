import { flipFuses, getCurrentFuseWire, FuseVersion, FuseV1Options, FuseState } from '@electron/fuses';
import path from 'node:path';

// afterPack-Hook von electron-builder: läuft vor der Signatur. Schlägt das Setzen
// oder die Kontrolle fehl, bricht der Build ab (nie ohne Cookie-Verschlüsselung ausliefern).
export const SOLL = {
  [FuseV1Options.EnableCookieEncryption]: true,
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
  [FuseV1Options.OnlyLoadAppFromAsar]: true,
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
};

export function programmPfad(context) {
  const { appOutDir, electronPlatformName, packager } = context;
  const name = packager.appInfo.productFilename;
  if (electronPlatformName === 'darwin' || electronPlatformName === 'mas') {
    return path.join(appOutDir, `${name}.app`);
  }
  if (electronPlatformName === 'win32') return path.join(appOutDir, `${name}.exe`);
  throw new Error(`Fuses: Plattform ${electronPlatformName} wird nicht unterstützt`);
}

export default async function afterPack(context) {
  const pfad = programmPfad(context);
  await flipFuses(pfad, {
    version: FuseVersion.V1,
    // Auf macOS arm64 ungültig gewordene Ad-hoc-Signatur ersetzen; die echte Signatur folgt danach.
    resetAdHocDarwinSignature: context.electronPlatformName === 'darwin' && context.arch === 3 /* arm64 */,
    ...SOLL,
  });
  const ist = await getCurrentFuseWire(pfad);
  for (const [schluessel, soll] of Object.entries(SOLL)) {
    const zustand = ist[FuseV1Options[schluessel]] ?? ist[schluessel];
    const erwartet = soll ? FuseState.ENABLE : FuseState.DISABLE;
    if (zustand !== erwartet) {
      throw new Error(`Fuses: ${FuseV1Options[schluessel]} nicht wie vorgesehen gesetzt`);
    }
  }
}
