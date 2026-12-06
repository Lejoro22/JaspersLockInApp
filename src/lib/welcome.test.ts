import { beforeEach, describe, expect, it } from 'vitest';
import { cleanName, hasWelcomed, markWelcomed } from './welcome';
import { defaultSettings } from '../store/store';

describe('Begrüßungsbildschirm', () => {
  beforeEach(() => localStorage.clear());

  it('Standard-Name ist leer (kein fest eingebauter Name mehr)', () => {
    expect(defaultSettings().displayName).toBe('');
  });

  it('merkt sich pro Gerät, dass der Bildschirm durchlaufen wurde', () => {
    expect(hasWelcomed()).toBe(false);
    markWelcomed();
    expect(hasWelcomed()).toBe(true);
  });

  it('bereinigt den Namen', () => {
    expect(cleanName('  Levi  ')).toBe('Levi');
    expect(cleanName('Anna   Maria')).toBe('Anna Maria');
    expect(cleanName('   ')).toBe('');
    expect(cleanName('x'.repeat(60))).toHaveLength(40);
  });
});
