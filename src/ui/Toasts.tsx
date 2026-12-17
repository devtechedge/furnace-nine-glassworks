import { useHotshop } from "../state/store";
import { Icon } from "./icons";

/** Stack of short status messages below the top bar. */
export function Toasts() {
  const toasts = useHotshop((s) => s.toasts);
  const dismissToast = useHotshop((s) => s.dismissToast);
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" role="status" aria-live="polite" data-testid="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast is-${t.tone}`} data-testid="toast">
          <span className="toast-dot" aria-hidden="true" />
          <span className="toast-msg">{t.message}</span>
          <button type="button" className="toast-x" aria-label="Dismiss notification" onClick={() => dismissToast(t.id)}>
            <Icon name="close" size={13} />
          </button>
        </div>
      ))}
    </div>
  );
}
