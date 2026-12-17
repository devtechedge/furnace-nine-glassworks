import { useEffect, useState } from "react";

/** Reactive media query with a safe fallback for older browsers and tests. */
export function useMediaQuery(query: string, fallback = false): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && window.matchMedia(query).matches;
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      const mql = window.matchMedia(query);
      const onChange = () => setMatches(mql.matches);
      onChange();
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    } catch {
      return undefined;
    }
  }, [query]);
  return matches;
}

/** True on phone-sized viewports where the interface switches to the bottom dock. */
export function useIsMobile(): boolean {
  return useMediaQuery("(max-width: 820px)");
}

export function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
