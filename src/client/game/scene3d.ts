/**
 * A tiny software 3D renderer for the workbench: no WebGL, just perspective maths.
 * It turns placements into a painter-ordered list of coloured faces that both the canvas
 * (play screen) and SVG (reveal card) can draw, and it answers hit-tests and drags.
 */
import { pointInComponent } from '../../shared/game-engine/geometry';
import { OBJECTS } from '../../shared/game-engine/objects';
import {
  anchorFor, centerOf, LAMP_Z, LIGHT, orient, worldVertex,
} from '../../shared/game-engine/projection';
import type { Component, Placement, Point, Point3 } from '../../shared/game-engine/types';

export type Camera = { yaw: number; pitch: number };
export const DEFAULT_CAMERA: Camera = { yaw: -16, pitch: 15 };
export const CAMERA_LIMITS = { yaw: 38, minPitch: 0, maxPitch: 42 } as const;

const TARGET: Point3 = { x: 50, y: 52, z: 42 };
const DISTANCE = 300;
const FOCAL = 250;
const CENTER: Point = { x: 50, y: 50 };
const LAMP: Point3 = { x: LIGHT.x, y: LIGHT.y, z: LAMP_Z };

const rad = (d: number) => (d * Math.PI) / 180;

/** World -> camera space. z grows toward the viewer. */
export const toView = (p: Point3, cam: Camera): Point3 => {
  const x0 = p.x - TARGET.x;
  const y0 = p.y - TARGET.y;
  const z0 = p.z - TARGET.z;
  const [cy, sy] = [Math.cos(rad(cam.yaw)), Math.sin(rad(cam.yaw))];
  const x1 = x0 * cy + z0 * sy;
  const z1 = -x0 * sy + z0 * cy;
  const [cp, sp] = [Math.cos(rad(cam.pitch)), Math.sin(rad(cam.pitch))];
  return { x: x1, y: y0 * cp + z1 * sp, z: -y0 * sp + z1 * cp };
};

const fromView = (v: Point3, cam: Camera): Point3 => {
  const [cp, sp] = [Math.cos(rad(cam.pitch)), Math.sin(rad(cam.pitch))];
  const y0 = v.y * cp - v.z * sp;
  const z1 = v.y * sp + v.z * cp;
  const [cy, sy] = [Math.cos(rad(cam.yaw)), Math.sin(rad(cam.yaw))];
  return { x: v.x * cy - z1 * sy + TARGET.x, y: y0 + TARGET.y, z: v.x * sy + z1 * cy + TARGET.z };
};

export const screenOf = (p: Point3, cam: Camera): Point & { w: number; z: number } => {
  const v = toView(p, cam);
  const w = FOCAL / Math.max(20, DISTANCE - v.z);
  return { x: CENTER.x + v.x * w, y: CENTER.y + v.y * w, w, z: v.z };
};

/** Where a screen point looks onto the world plane `z = height`. */
export const pointOnPlane = (s: Point, height: number, cam: Camera): Point | null => {
  const u = (s.x - CENTER.x) / FOCAL;
  const v = (s.y - CENTER.y) / FOCAL;
  const at = (t: number) => fromView({ x: u * t, y: v * t, z: DISTANCE - t }, cam);
  const a = at(DISTANCE - 0);
  const b = at(DISTANCE - 100);
  const dz = b.z - a.z;
  if (Math.abs(dz) < 1e-6) return null;
  const k = (height - a.z) / dz;
  const hit = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  return Number.isFinite(hit.x) && Number.isFinite(hit.y) ? hit : null;
};

export type Face = { rings: Point[][]; fill: string; stroke: string };
export type Drawn = { points: Point[]; width: number; color: string };
export type Solid = {
  index: number;
  id: Placement['id'];
  distance: number;
  faces: Face[];
  details: Drawn[];
  /** Silhouette parts for hit-testing, in screen space. */
  parts: Component[];
  /** The face turned to the viewer, for the selection outline. */
  outline: Component[];
  box: { x0: number; y0: number; x1: number; y1: number };
  center: Point;
};

type Rgb = [number, number, number];
const parse = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const colorCache = new Map<string, Rgb>();
const rgb = (hex: string): Rgb => {
  const known = colorCache.get(hex);
  if (known) return known;
  const made = parse(hex);
  colorCache.set(hex, made);
  return made;
};
const mix = (a: Rgb, b: Rgb, t: number): string =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;

const sub = (a: Point3, b: Point3): Point3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Point3, b: Point3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Point3, b: Point3): Point3 => ({
  x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x,
});
const norm = (a: Point3): Point3 => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** How much the lamp lights a face: its facing, plus fall-off with distance. */
const lit = (centre: Point3, normal: Point3): number => {
  const toLamp = sub(LAMP, centre);
  const dist = Math.hypot(toLamp.x, toLamp.y, toLamp.z);
  const facing = Math.max(0, dot(normal, { x: toLamp.x / dist, y: toLamp.y / dist, z: toLamp.z / dist }));
  return Math.min(1, 0.32 + 0.85 * facing * (1.15 - Math.min(1, dist / 220)));
};

/** All the faces of every piece, painter-ordered from far to near. */
export const buildScene = (placements: readonly Placement[], cam: Camera): Solid[] => {
  const solids = placements.map((p, index): Solid => {
    const object = OBJECTS[p.id];
    const h = object.thickness / 2;
    const base = rgb(object.color);
    const dark = rgb(object.shade);
    const centre3 = centerOf(p);
    const camera3 = fromView({ x: 0, y: 0, z: DISTANCE }, cam);
    const frontNormal = orient({ x: 0, y: 0, z: 1 }, p);
    const toCamera = sub(camera3, centre3);
    const frontVisible = dot(frontNormal, toCamera) > 0;
    const sign = frontVisible ? 1 : -1;
    const normalOf = (sgn: number): Point3 => ({ x: frontNormal.x * sgn, y: frontNormal.y * sgn, z: frontNormal.z * sgn });

    const place = (x: number, y: number, z: number) => screenOf(worldVertex({ x, y, z }, p), cam);
    const far: Face[] = [];
    const near: Face[] = [];
    const sides: { z: number; face: Face }[] = [];
    const parts: Component[] = [];
    const outline: Component[] = [];
    const all: Point[] = [];

    const nearFill = mix(dark, base, lit(centre3, normalOf(sign)));
    for (const component of object.components) {
      const front = component.map((ring) => ring.map((q) => place(q.x, q.y, h)));
      const back = component.map((ring) => ring.map((q) => place(q.x, q.y, -h)));
      const cap = (rings: Point[][], fill: string): Face => ({ rings, fill, stroke: fill });
      const farRings = frontVisible ? back : front;
      const nearRings = frontVisible ? front : back;
      far.push(cap(farRings, mix(dark, base, lit(centre3, normalOf(-sign)) * 0.9)));
      near.push(cap(nearRings, nearFill));
      parts.push(nearRings, farRings);
      outline.push(nearRings);
      component.forEach((ring, r) => {
        const f = front[r] ?? [];
        const b = back[r] ?? [];
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [pj, pi] = [ring[j], ring[i]];
          const [fa, fb, ba, bb] = [f[j], f[i], b[j], b[i]];
          if (!pj || !pi || !fa || !fb || !ba || !bb) continue;
          const a3 = worldVertex({ x: pj.x, y: pj.y, z: h }, p);
          const b3 = worldVertex({ x: pi.x, y: pi.y, z: h }, p);
          const c3 = worldVertex({ x: pi.x, y: pi.y, z: -h }, p);
          let n = norm(cross(sub(b3, a3), sub(c3, b3)));
          const mid = { x: (a3.x + c3.x) / 2, y: (a3.y + c3.y) / 2, z: (a3.z + c3.z) / 2 };
          // Make the normal point out of the solid, then keep only the faces turned to us.
          if (dot(n, sub(mid, centre3)) < 0) n = { x: -n.x, y: -n.y, z: -n.z };
          if (dot(n, sub(camera3, mid)) <= 0) continue;
          const shade = lit(mid, n);
          const fill = mix(dark, base, shade * 0.85);
          sides.push({ z: toView(mid, cam).z, face: { rings: [[fa, fb, bb, ba]], fill, stroke: fill } });
          parts.push([[fa, fb, bb, ba]]);
        }
      });
      for (const ring of nearRings) all.push(...ring);
      for (const ring of farRings) all.push(...ring);
    }
    sides.sort((a, b) => a.z - b.z);

    const details: Drawn[] = frontVisible
      ? object.details.map((d) => ({ points: d.points.map((q) => place(q.x, q.y, h + 0.05)), width: d.width, color: d.color }))
      : [];

    const box = {
      x0: Math.min(...all.map((q) => q.x)), y0: Math.min(...all.map((q) => q.y)),
      x1: Math.max(...all.map((q) => q.x)), y1: Math.max(...all.map((q) => q.y)),
    };
    const centre = screenOf(centre3, cam);
    return {
      index, id: p.id, distance: centre.z,
      faces: [...far, ...sides.map((s) => s.face), ...near],
      details, parts, outline, box, center: { x: centre.x, y: centre.y },
    };
  });
  return solids.sort((a, b) => a.distance - b.distance);
};

/** The top-most piece under a screen point, with a fingertip-sized margin. */
export const hitSolid = (scene: readonly Solid[], preferred: number | null, at: Point): number | null => {
  const order = [...scene].reverse();
  const first = order.findIndex((s) => s.index === preferred);
  if (first > 0) order.unshift(...order.splice(first, 1));
  for (const reach of [0, 2.2, 4.5]) {
    const probes = reach === 0 ? [at] : Array.from({ length: 8 }, (_, i) => ({
      x: at.x + reach * Math.cos((i * Math.PI) / 4), y: at.y + reach * Math.sin((i * Math.PI) / 4),
    }));
    for (const s of order) {
      if (probes.some((q) => s.parts.some((c) => pointInComponent(q, c)))) return s.index;
    }
  }
  return null;
};

export type Frame = {
  box: Solid['box'];
  center: Point;
  corners: [Point, Point, Point, Point];
  roll: Point;
  yaw: Point;
  pitch: Point;
  flip: Point;
};

const keep = (v: number) => Math.min(96, Math.max(4, v));

/** The PowerPoint-style frame around a piece, in screen units. */
export const frameOf = (s: Solid): Frame => {
  const { x0, y0, x1, y1 } = s.box;
  const pad = 1.5;
  const [l, t, r, b] = [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  const mx = (l + r) / 2;
  const my = (t + b) / 2;
  return {
    box: { x0: l, y0: t, x1: r, y1: b },
    center: s.center,
    corners: [{ x: l, y: t }, { x: r, y: t }, { x: r, y: b }, { x: l, y: b }],
    roll: { x: keep(mx), y: keep(t - 8) },
    yaw: { x: keep(r + 7), y: keep(my) },
    pitch: { x: keep(mx), y: keep(b + 8) },
    flip: { x: keep(l - 7), y: keep(my) },
  };
};

export { anchorFor };
