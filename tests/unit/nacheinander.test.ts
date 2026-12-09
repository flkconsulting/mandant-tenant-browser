import { describe, expect, it } from 'vitest';
import { nacheinander } from '../../src/main/nacheinander';

describe('nacheinander', () => {
  it('führt Aufgaben nie gleichzeitig aus, in Reihenfolge des Einreihens', async () => {
    const einreihen = nacheinander();
    const ablauf: string[] = [];
    let laufend = 0;
    const aufgabe = (name: string, ms: number) => async () => {
      laufend++;
      expect(laufend).toBe(1);
      ablauf.push(`${name}+`);
      await new Promise((r) => setTimeout(r, ms));
      ablauf.push(`${name}-`);
      laufend--;
    };
    await Promise.all([einreihen(aufgabe('a', 20)), einreihen(aufgabe('b', 1)), einreihen(aufgabe('c', 5))]);
    expect(ablauf).toEqual(['a+', 'a-', 'b+', 'b-', 'c+', 'c-']);
  });

  it('gibt den Fehler einer Aufgabe an deren Aufrufer weiter, die Kette läuft weiter', async () => {
    const einreihen = nacheinander();
    const fehler = einreihen(async () => {
      throw new Error('kaputt');
    });
    const danach = einreihen(async () => 'ok');
    await expect(fehler).rejects.toThrow('kaputt');
    await expect(danach).resolves.toBe('ok');
  });
});
