/** Minimal shape of a keyboard event the shortcut layer cares about. */
export interface ShortcutEventLike {
  defaultPrevented: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
}

/** True when a key event originated inside a text field or editable region. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== "string") return false;
  const tag = el.tagName.toUpperCase();
  if (tag === "INPUT") {
    // Checkbox and button styled inputs are not typing surfaces; text-like
    // inputs are. When the type is unknown, err on the side of ignoring keys.
    const type = (el as HTMLInputElement).type?.toLowerCase();
    if (type === "checkbox" || type === "radio" || type === "button" || type === "submit" || type === "range") {
      return false;
    }
    return true;
  }
  return tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true;
}

/** True when modifiers, an earlier handler or a typing target blocks shortcuts. */
export function isShortcutBlocked(e: ShortcutEventLike): boolean {
  return e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target);
}

/**
 * Map a Digit key code ("Digit1".."Digit5") to a one-based tool index.
 * Returns 0 for anything outside the available tool range.
 */
export function toolIndexFromCode(code: string, toolCount: number): number {
  if (!code.startsWith("Digit")) return 0;
  const n = Number(code.slice(5));
  if (!Number.isInteger(n) || n < 1 || n > toolCount) return 0;
  return n;
}
