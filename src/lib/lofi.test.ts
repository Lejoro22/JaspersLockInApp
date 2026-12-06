import { describe, expect, it } from 'vitest';
import { BPM, MELODY_NOTES, PROGRESSIONS, STEP_SEC, midiToHz } from './lofi';

describe('lofi (Musik-Daten)', () => {
  it('rechnet MIDI-Noten in Frequenzen um', () => {
    expect(midiToHz(69)).toBeCloseTo(440);
    expect(midiToHz(57)).toBeCloseTo(220);
    expect(midiToHz(60)).toBeCloseTo(261.63, 1);
  });

  it('16tel-Länge passt zum Tempo', () => {
    expect(STEP_SEC * 16).toBeCloseTo((60 / BPM) * 4); // 16 Schritte = 1 Takt = 4 Schläge
  });

  it('jede Akkordfolge hat 4 Takte mit je 4 Tönen, Bass tiefer als der Akkord', () => {
    for (const prog of PROGRESSIONS) {
      expect(prog).toHaveLength(4);
      for (const chord of prog) {
        expect(chord.notes).toHaveLength(4);
        expect(chord.bass).toBeLessThan(Math.min(...chord.notes));
      }
    }
  });

  it('Melodietöne liegen über den Akkorden', () => {
    const top = Math.max(...PROGRESSIONS.flat().flatMap((c) => c.notes));
    expect(Math.min(...MELODY_NOTES)).toBeGreaterThan(top);
  });
});
