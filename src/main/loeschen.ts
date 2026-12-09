import { rm } from 'node:fs/promises';
import path from 'node:path';
import { istAnwenderPartition } from './partition';
import { sitzungFuer } from './sitzung';

/** Leert Cookies, Speicher und Cache der Sitzung sofort (Tabs der Partition sind vorher geschlossen). Wirft nie. */
export async function sofortLeeren(partition: string): Promise<void> {
  try {
    const s = sitzungFuer(partition);
    await s.clearStorageData();
    await s.clearCache();
    await s.clearAuthCache();
  } catch {
    console.error('Sitzungsdaten konnten nicht sofort geleert werden; Löschung bleibt für den Neustart vorgemerkt.');
  }
}

/**
 * Löscht beim Start (vor jeder Sitzung) die Ordner `Partitions/<name ohne persist:>`.
 * Gibt die erledigten Namen zurück (fehlender Ordner zählt als erledigt); Fehlschläge bleiben ausstehend.
 */
export async function ausstehendeEntfernen(userData: string, partitionen: string[]): Promise<string[]> {
  const basis = path.resolve(userData, 'Partitions');
  const erledigt: string[] = [];
  for (const name of partitionen) {
    if (!istAnwenderPartition(name)) {
      console.error('Ungültiger Partitionsname in den ausstehenden Löschungen übersprungen.');
      continue;
    }
    const ziel = path.resolve(basis, name.slice('persist:'.length));
    if (path.dirname(ziel) !== basis) {
      console.error('Partitionsordner liegt außerhalb des erwarteten Ordners; übersprungen.');
      continue;
    }
    try {
      await rm(ziel, { recursive: true, force: true });
      erledigt.push(name);
    } catch {
      console.error('Ein Partitionsordner konnte nicht gelöscht werden; neuer Versuch beim nächsten Start.');
    }
  }
  return erledigt;
}
