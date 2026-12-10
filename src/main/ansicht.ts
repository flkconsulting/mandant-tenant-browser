import type { AnwenderAnsicht, KundeAnsicht } from '../shared/api';
import type { Kunde } from '../shared/model';

/** Oberflächen-Ansicht: nur Kennzahlen zu Anmeldedaten, nie die Werte. */
export function kundenAnsicht(kunden: Kunde[]): KundeAnsicht[] {
  return kunden.map((k) => ({
    ...k,
    anwender: k.anwender.map((a): AnwenderAnsicht => {
      const { anmeldedaten, ...rest } = a;
      return {
        ...rest,
        anmeldung: {
          name: (anmeldedaten?.anmeldename ?? '') !== '',
          passwort: (anmeldedaten?.passwort ?? '') !== '',
          seiten: anmeldedaten?.seiten.length ?? 0,
        },
      };
    }),
  }));
}
