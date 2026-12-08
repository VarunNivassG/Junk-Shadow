import type { Component, Point, Ring } from './types';

export const pt = (x: number, y: number): Point => ({ x, y });

export const poly = (...xy: [number, number][]): Component => [xy.map(([x, y]) => pt(x, y))];

export const rect = (x0: number, y0: number, x1: number, y1: number): Component =>
  poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);

export const arcPoints = (
  cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps: number,
): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return pt(cx + rx * Math.cos(a), cy + ry * Math.sin(a));
  });

export const ellipseRing = (cx: number, cy: number, rx: number, ry: number, steps = 28): Ring =>
  arcPoints(cx, cy, rx, ry, 0, 360, steps).slice(0, steps);

export const ellipse = (cx: number, cy: number, rx: number, ry: number): Component => [
  ellipseRing(cx, cy, rx, ry),
];

export const annulus = (
  cx: number, cy: number, rx: number, ry: number, irx: number, iry: number,
): Component => [ellipseRing(cx, cy, rx, ry), ellipseRing(cx, cy, irx, iry)];

/** A thick line with rounded ends. */
export const capsule = (x0: number, y0: number, x1: number, y1: number, width: number): Component => {
  const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  const r = width / 2;
  return [[
    ...arcPoints(x1, y1, r, r, angle - 90, angle + 90, 8),
    ...arcPoints(x0, y0, r, r, angle + 90, angle + 270, 8),
  ]];
};

/** Even-odd test across all rings of a component. */
export const pointInComponent = (p: Point, component: Component): boolean => {
  let inside = false;
  for (const ring of component) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i];
      const b = ring[j];
      if (!a || !b) continue;
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
        inside = !inside;
      }
    }
  }
  return inside;
};
