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
