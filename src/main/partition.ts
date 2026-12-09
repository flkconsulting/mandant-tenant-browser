import { randomUUID } from 'node:crypto';
import type { Id } from '../shared/model';

const ERLAUBT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function pruefen(id: Id): void {
  if (typeof id !== 'string' || !ERLAUBT.test(id)) {
    throw new Error('Ungültige ID für Partitionsnamen');
  }
}

/** Partitionsname je Anwender, nur aus unveränderlichen IDs (nie aus Anzeigenamen). */
export function partitionFuer(kundeId: Id, anwenderId: Id): string {
  pruefen(kundeId);
  pruefen(anwenderId);
  return `persist:k-${kundeId}-a-${anwenderId}`;
}

/** Neue, nicht dauerhafte Partition (ohne `persist:`) für Wegwerf-Tabs. */
export function wegwerfPartition(): string {
  return `wegwerf-${randomUUID()}`;
}

const PERSISTENT = /^persist:k-[0-9a-f-]{36}-a-[0-9a-f-]{36}$/;

/** Strenge Prüfung eines Anwender-Partitionsnamens (Schutz vor Pfadtricks beim Löschen auf der Platte). */
export function istAnwenderPartition(name: unknown): name is string {
  if (typeof name !== 'string' || !PERSISTENT.test(name)) return false;
  const [, k, a] = /^persist:k-(.{36})-a-(.{36})$/.exec(name) ?? [];
  return ERLAUBT.test(k ?? '') && ERLAUBT.test(a ?? '');
}
