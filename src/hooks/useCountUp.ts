import { useEffect, useRef, useState } from "react";

/**
 * Плавный счётчик: число «докручивается» до нового значения за ~0,5 с.
 * Уважает prefers-reduced-motion — тогда значение меняется сразу.
 */
export function useCountUp(value: number, duration = 520): number {
  const [display, setDisplay] = useState(value);
  const from = useRef(value);
  const frame = useRef(0);

  useEffect(() => {
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from.current === value || reduced) {
      from.current = value;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const initial = from.current;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const next = Math.round(initial + (value - initial) * eased);
      setDisplay(next);
      if (progress < 1) {
        frame.current = window.requestAnimationFrame(step);
      } else {
        from.current = value;
      }
    };
    frame.current = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame.current);
  }, [value, duration]);

  return display;
}
