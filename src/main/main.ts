import { app, BrowserWindow } from 'electron';
import path from 'node:path';

function fensterOeffnen(): void {
  const fenster = new BrowserWindow({
    width: 1440,
    height: 900,
    title: 'Kunden-Browser',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  void fenster.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  fensterOeffnen();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) fensterOeffnen();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
