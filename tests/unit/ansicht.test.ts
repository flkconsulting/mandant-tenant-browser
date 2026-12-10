import { describe, expect, it } from 'vitest';
import { kundenAnsicht } from '../../src/main/ansicht';
import { anwenderAnlegen, kundeAnlegen, leererZustand } from '../../src/main/model';
import { anmeldedatenSetzen } from '../../src/main/anmeldedaten';

function zustand() {
  let z = leererZustand();
  const k = kundeAnlegen(z, { name: 'Alpha GmbH', kuerzel: 'AG', farbe: '#336699', downloadOrdner: '' });
  z = k.z;
  const a = anwenderAnlegen(z, k.kunde.id, { name: 'Anna', kuerzel: 'AN', startAdressen: [] });
  z = a.z;
  const b = anwenderAnlegen(z, k.kunde.id, { name: 'Bob', kuerzel: 'BO', startAdressen: [] });
  z = b.z;
  const anna = z.kunden[0].anwender[0];
  z = anmeldedatenSetzen(z, anna.id, {
    anmeldename: 'frank.beispiel',
    passwort: 'Testwert-1',
    seiten: [{ host: 'portal.example.test', passwort: 'Testwert-2' }],
  }).z;
  return z;
}

describe('kundenAnsicht', () => {
  it('liefert nur Kennzahlen, keine Werte', () => {
    const z = zustand();
    const r = kundenAnsicht(z.kunden);
    expect(r[0].anwender[0].anmeldung).toEqual({ name: true, passwort: true, seiten: 1 });
    const s = JSON.stringify(r);
    for (const w of ['frank.beispiel', 'Testwert-1', 'Testwert-2', 'anmeldedaten']) expect(s).not.toContain(w);
  });

  it('Anwender ohne Daten: alles leer', () => {
    const r = kundenAnsicht(zustand().kunden);
    expect(r[0].anwender[1].anmeldung).toEqual({ name: false, passwort: false, seiten: 0 });
  });

  it('verändert die Eingabe nicht', () => {
    const z = zustand();
    const vorher = JSON.stringify(z.kunden);
    kundenAnsicht(z.kunden);
    expect(JSON.stringify(z.kunden)).toBe(vorher);
    expect(z.kunden[0].anwender[0].anmeldedaten?.passwort).toBe('Testwert-1');
  });
});
