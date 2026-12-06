// Kleiner Musik-Schalter für die Fokus-Ansicht: Lo-Fi an/aus + Lautstärke
import { Icon } from '../../components/Icon';
import { lofi, useLofi } from '../../lib/lofi';

export function LofiControl() {
  const { playing, volume } = useLofi();
  return (
    <div className={`focus-music${playing ? ' on' : ''}`}>
      <button
        type="button"
        className="focus-music-btn"
        onClick={() => lofi.toggle()}
        aria-pressed={playing}
        title={playing ? 'Lo-Fi-Musik ausschalten (M)' : 'Lo-Fi-Musik einschalten (M)'}
      >
        <Icon name="music" size={14} /> Lo-Fi {playing ? 'an' : 'aus'}
      </button>
      {playing && (
        <input
          type="range"
          className="focus-music-vol"
          min={0}
          max={1}
          step={0.02}
          value={volume}
          onChange={(e) => lofi.setVolume(Number(e.target.value))}
          aria-label="Lautstärke"
        />
      )}
    </div>
  );
}
