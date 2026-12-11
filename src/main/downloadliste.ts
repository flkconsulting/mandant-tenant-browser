import path from 'node:path';
import type { DownloadAnsicht, DownloadStatus } from '../shared/api';

/** Höchstzahl gemerkter Downloads; darüber fallen die ältesten erledigten weg. */
export const MAX_DOWNLOADS = 20;

/** Endungen, die beim Öffnen ein Programm oder Skript starten würden: nur „Im Ordner zeigen“. */
const AUSFUEHRBAR = new Set([
  '.app', '.bat', '.cmd', '.com', '.command', '.cpl', '.dmg', '.exe', '.hta', '.jar', '.js', '.jse', '.lnk', '.msc',
  '.msi', '.msp', '.pkg', '.ps1', '.psm1', '.reg', '.scr', '.sh', '.url', '.vb', '.vbe', '.vbs', '.ws', '.wsf', '.wsh',
]);

export function ausfuehrbar(datei: string): boolean {
  return AUSFUEHRBAR.has(path.extname(datei).toLowerCase());
}

interface Eintrag {
  id: string;
  kundeId: string | null;
  pfad: string;
  status: DownloadStatus;
  empfangen: number;
  gesamt: number;
}

/** Downloads der laufenden Sitzung (nicht gespeichert); der Pfad bleibt im Hauptprozess. */
export class Downloadliste {
  private eintraege: Eintrag[] = [];

  hinzufuegen(id: string, kundeId: string | null, pfad: string, status: DownloadStatus = 'laeuft'): void {
    this.eintraege.push({ id, kundeId, pfad, status, empfangen: 0, gesamt: 0 });
    while (this.eintraege.length > MAX_DOWNLOADS) {
      const alt = this.eintraege.findIndex((e) => e.status !== 'laeuft');
      if (alt < 0) break;
      this.eintraege.splice(alt, 1);
    }
  }

  fortschritt(id: string, empfangen: number, gesamt: number): void {
    const e = this.eintraege.find((x) => x.id === id);
    if (e && e.status === 'laeuft') {
      e.empfangen = Math.max(0, empfangen);
      e.gesamt = Math.max(0, gesamt);
    }
  }

  beenden(id: string, status: Exclude<DownloadStatus, 'laeuft'>): void {
    const e = this.eintraege.find((x) => x.id === id);
    if (e) e.status = status;
  }

  pfad(id: string): string | null {
    return this.eintraege.find((x) => x.id === id)?.pfad ?? null;
  }

  laufendeVon(kundeId: string): string[] {
    return this.eintraege.filter((e) => e.kundeId === kundeId && e.status === 'laeuft').map((e) => e.id);
  }

  /** Entfernt die erledigten Einträge, die beim Kunden sichtbar sind (seine und die ohne Kunden); laufende bleiben. */
  erledigteEntfernen(kundeId: string): void {
    this.eintraege = this.eintraege.filter((e) => e.status === 'laeuft' || (e.kundeId !== kundeId && e.kundeId !== null));
  }

  /** Kunde gelöscht: alle seine Einträge weg. */
  kundeEntfernen(kundeId: string): void {
    this.eintraege = this.eintraege.filter((e) => e.kundeId !== kundeId);
  }

  /** Für die Blase: Downloads des Kunden und solche ohne bekannten Kunden, neueste zuerst. */
  fuerKunde(kundeId: string | null): DownloadAnsicht[] {
    if (kundeId === null) return [];
    return this.ansicht()
      .filter((d) => d.kundeId === kundeId || d.kundeId === null)
      .reverse();
  }

  ansicht(): DownloadAnsicht[] {
    return this.eintraege.map((e) => ({
      id: e.id,
      kundeId: e.kundeId,
      datei: path.basename(e.pfad),
      ordner: path.dirname(e.pfad),
      status: e.status,
      empfangen: e.empfangen,
      gesamt: e.gesamt,
      oeffnenErlaubt: !ausfuehrbar(e.pfad),
    }));
  }
}
