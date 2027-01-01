import { useEffect, useRef } from "react";

/** A short fade when another page opens. It changes nothing else: the page is not built again. */
export function usePageFade(path: string) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) ref.current?.animate([{ opacity: 0.2 }, { opacity: 1 }], 160);
  }, [path]);
  return ref;
}
