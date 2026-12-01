import { useUI } from '../store/ui';
import { useStore } from '../store/store';
import { Kbd } from '../components/ui';
import { modKey } from '../lib/hooks';

/** Toasts unten mittig, optional mit "Rückgängig" */
export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismissToast);
  const undo = useStore((s) => s.undo);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.message}</span>
          {t.undo && (
            <>
              <span className="toast-sep" />
              <button
                type="button"
                className="toast-undo"
                onClick={() => {
                  undo();
                  dismiss(t.id);
                }}
              >
                Rückgängig
              </button>
              <Kbd>{modKey}+Z</Kbd>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
