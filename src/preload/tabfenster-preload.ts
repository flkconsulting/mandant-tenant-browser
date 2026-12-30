// Brücke der Leiste eines eigenen Tab-Fensters: nur deren Befehle senden und den Stand dieses Tabs empfangen; sonst nichts.
import { contextBridge, ipcRenderer } from 'electron';
import { KANAL_TABFENSTER, KANAL_TABFENSTER_STAND, type TabfensterApi, type TabfensterBefehl, type TabfensterStand } from '../shared/api';

const api: TabfensterApi = {
  senden: (b: TabfensterBefehl) => ipcRenderer.invoke(KANAL_TABFENSTER, b),
  beiStand: (f: (s: TabfensterStand) => void) => {
    ipcRenderer.on(KANAL_TABFENSTER_STAND, (_e, s: TabfensterStand) => f(s));
  },
};

contextBridge.exposeInMainWorld('kbTabfenster', api);
