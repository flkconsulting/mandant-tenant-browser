// Brücke der Download-Blase: nur Blasen-Befehle senden und den Download-Stand empfangen; sonst nichts.
import { contextBridge, ipcRenderer } from 'electron';
import { KANAL_BLASE, KANAL_BLASE_STAND, type BlasenApi, type BlasenBefehl, type BlasenStand } from '../shared/api';

const api: BlasenApi = {
  senden: (b: BlasenBefehl) => ipcRenderer.invoke(KANAL_BLASE, b),
  beiStand: (f: (s: BlasenStand) => void) => {
    ipcRenderer.on(KANAL_BLASE_STAND, (_e, s: BlasenStand) => f(s));
  },
};

contextBridge.exposeInMainWorld('kbBlase', api);
