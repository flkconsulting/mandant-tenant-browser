// Brücke der Oberfläche: nur senden und Stand empfangen; sonst nichts.
import { contextBridge, ipcRenderer } from 'electron';
import { KANAL_BEFEHL, KANAL_STAND, type Befehl, type KbApi, type OberflaechenStand } from '../shared/api';

const api: KbApi = {
  senden: (b: Befehl) => ipcRenderer.invoke(KANAL_BEFEHL, b),
  beiStand: (f: (s: OberflaechenStand) => void) => {
    ipcRenderer.on(KANAL_STAND, (_e, s: OberflaechenStand) => f(s));
  },
};

contextBridge.exposeInMainWorld('kb', api);
