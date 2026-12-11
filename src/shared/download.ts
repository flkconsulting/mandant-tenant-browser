import type { DownloadAnsicht } from './api';

/** Kurzer Zustandstext für die Leiste. */
export function statusText(d: Pick<DownloadAnsicht, 'status' | 'empfangen' | 'gesamt'>): string {
  switch (d.status) {
    case 'laeuft':
      return d.gesamt > 0 ? `lädt … ${Math.min(100, Math.floor((d.empfangen / d.gesamt) * 100))} %` : `lädt … ${groesse(d.empfangen)}`;
    case 'fertig':
      return 'fertig';
    case 'abgebrochen':
      return 'abgebrochen';
    case 'fehler':
      return 'fehlgeschlagen';
  }
}

export function groesse(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
