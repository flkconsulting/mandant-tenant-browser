// Brücke der Oberfläche: nur senden, Stand und Aufforderungen empfangen und die Anmeldedaten eines Anwenders gezielt abfragen; sonst nichts.
import { contextBridge, ipcRenderer } from 'electron';
import { KANAL_ANMELDEDATEN, KANAL_ANMELDUNG_ZIEL, KANAL_AUFFORDERUNG, KANAL_BEFEHL, KANAL_STAND, type Aufforderung, type Befehl, type KbApi, type OberflaechenStand } from '../shared/api';

const api: KbApi = {
  senden: (b: Befehl) => ipcRenderer.invoke(KANAL_BEFEHL, b),
  beiStand: (f: (s: OberflaechenStand) => void) => {
    ipcRenderer.on(KANAL_STAND, (_e, s: OberflaechenStand) => f(s));
  },
  anmeldedatenLesen: (anwenderId: string) => ipcRenderer.invoke(KANAL_ANMELDEDATEN, anwenderId),
  anmeldungZiel: (anwenderId: string) => ipcRenderer.invoke(KANAL_ANMELDUNG_ZIEL, anwenderId),
  beiAufforderung: (f: (a: Aufforderung) => void) => {
    ipcRenderer.on(KANAL_AUFFORDERUNG, (_e, a: Aufforderung) => f(a));
  },
};

contextBridge.exposeInMainWorld('kb', api);
