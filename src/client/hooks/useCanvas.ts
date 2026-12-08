import { useEffect, useRef, type DependencyList } from 'react';

/** Keeps a canvas sharp at its on-screen size and repaints when `deps` change. */
export const useCanvas = (draw: (canvas: HTMLCanvasElement) => void, deps: DependencyList) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const paint = () => {
      const size = Math.round(el.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      if (size > 0 && el.width !== size) el.width = el.height = size;
      draw(el);
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    return () => observer.disconnect();
    // `draw` is rebuilt every render; the caller lists what actually matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
};
