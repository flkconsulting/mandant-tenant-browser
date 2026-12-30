import type { MenuItemConstructorOptions } from 'electron';
import { menueText } from './favoritenmenue';

/** Rechtsklickmenü eines Tabs (reine Daten, ohne Electron); `anwender` ist der Name, null beim Wegwerf-Tab. */
export function tabMenueVorlage(anwender: string | null, h: { duplizieren(): void; neuerTab(): void; eigenesFenster(): void }): MenuItemConstructorOptions[] {
  return [
    { label: 'Tab duplizieren', click: () => h.duplizieren() },
    { label: anwender === null ? 'Neuer Wegwerf-Tab' : `Neuer Tab für ${menueText(anwender)}`, click: () => h.neuerTab() },
    { type: 'separator' },
    { label: 'In eigenem Fenster öffnen', click: () => h.eigenesFenster() },
  ];
}
