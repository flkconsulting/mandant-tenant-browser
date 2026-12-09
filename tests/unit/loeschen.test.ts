import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ausstehendeEntfernen } from '../../src/main/loeschen';

vi.mock('electron', () => ({ session: {} }));

const K = '00000000-0000-4000-8000-000000000001';
const A = '00000000-0000-4000-8000-000000000011';

describe('ausstehendeEntfernen', () => {
  it('löscht gültige Ordner, zählt fehlende als erledigt und überspringt ungültige Namen', async () => {
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-u-'));
    try {
      const ordner = path.join(ud, 'Partitions', `k-${K}-a-${A}`);
      fs.mkdirSync(ordner, { recursive: true });
      const fremd = path.join(ud, 'zustand.bin');
      fs.writeFileSync(fremd, 'x');
      const gueltig = `persist:k-${K}-a-${A}`;
      const fehlt = `persist:k-${K}-a-00000000-0000-4000-8000-000000000012`;
      const boese = ['persist:../..', 'persist:k-../../..-a-x', `persist:k-${K}-a-${A}/..`, '../zustand.bin', 'persist:'];
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const r = await ausstehendeEntfernen(ud, [gueltig, fehlt, ...boese]);
      expect(r).toEqual([gueltig, fehlt]);
      expect(fs.existsSync(ordner)).toBe(false);
      expect(fs.existsSync(fremd)).toBe(true);
    } finally {
      fs.rmSync(ud, { recursive: true, force: true });
    }
  });
});
