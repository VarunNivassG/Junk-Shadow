/**
 * Point-light projection of 3D solids.
 *
 * World: the wall is the plane z = 0, a 100 x 100 square (x right, y down). The lamp stands
 * in front of it at LAMP = (LIGHT.x, LIGHT.y, LAMP_Z). A point at height z above the wall
 * throws its shadow to  LIGHT.xy + k * (p.xy - LIGHT.xy),  k = LAMP_Z / (LAMP_Z - z).
 *
 * Every piece is an extruded outline: a front face, a back face and a ring of side walls.
 * Its shadow is the union of all their projections, so tipping a piece (pitch), turning it
 * (yaw) or spinning it (roll) really changes what lands on the wall.
 *
 * A Transform stores where the piece's centre casts its shadow (x, y) and how far it floats
 * toward the lamp (depth). The centre's own position is the inverse projection, so changing
 * depth slides the piece along its light ray: the shadow grows or shrinks in place.
 */
import type { Component, JunkObject, Point, Point3, Ring, Transform } from './types';

export const WALL = 100;
export const LIGHT: Point = { x: 50, y: 78 };
export const LAMP_Z = 110;
const NEAR_WALL = 1 / 11;
const NEAR_LAMP = 0.5;
/** Size of one local object unit in the world. */
export const OBJECT_SCALE = 1.45;

/** k for depth 0 (near the wall) .. 100 (near the lamp): 1.1 .. 2.0 */
export const magnification = (depth: number): number => {
  const t = Number.isFinite(depth) ? Math.min(100, Math.max(0, depth)) / 100 : 0;
  return 1 / (1 - (NEAR_WALL + (NEAR_LAMP - NEAR_WALL) * t));
};

/** Height of a piece's centre above the wall. */
export const heightOf = (depth: number): number => LAMP_Z * (1 - 1 / magnification(depth));

export const projectFromLight = (objectPoint: Point, k: number): Point => ({
  x: LIGHT.x + k * (objectPoint.x - LIGHT.x),
  y: LIGHT.y + k * (objectPoint.y - LIGHT.y),
});

/** Where the centre of the piece sits in the world, given where its shadow lands. */
export const centerOf = (t: Transform): Point3 => {
  const k = magnification(t.depth);
  return { x: LIGHT.x + (t.x - LIGHT.x) / k, y: LIGHT.y + (t.y - LIGHT.y) / k, z: heightOf(t.depth) };
};

/** The centre's position across the wall plane (z dropped). */
export const objectPosition = (t: Transform): Point => {
  const c = centerOf(t);
  return { x: c.x, y: c.y };
};

/** Where the shadow of a point on the wall plane lands, for a given depth. */
export const anchorFor = (objectPoint: Point, depth: number): Point =>
  projectFromLight(objectPoint, magnification(depth));

const rad = (d: number) => (d * Math.PI) / 180;

/** Roll (about z), then pitch (about x), then yaw (about y). */
export const orient = (v: Point3, t: Pick<Transform, 'rotation' | 'pitch' | 'yaw'>): Point3 => {
  const [cr, sr] = [Math.cos(rad(t.rotation)), Math.sin(rad(t.rotation))];
  const [cp, sp] = [Math.cos(rad(t.pitch)), Math.sin(rad(t.pitch))];
  const [cy, sy] = [Math.cos(rad(t.yaw)), Math.sin(rad(t.yaw))];
  const x1 = v.x * cr - v.y * sr;
  const y1 = v.x * sr + v.y * cr;
  const y2 = y1 * cp - v.z * sp;
  const z2 = y1 * sp + v.z * cp;
  return { x: x1 * cy + z2 * sy, y: y2, z: -x1 * sy + z2 * cy };
};

/** A point of the piece (local units, z measured from its mid-plane) in the world. */
export const worldVertex = (local: Point3, t: Transform, scale = OBJECT_SCALE): Point3 => {
  const o = orient({ x: local.x * scale, y: local.y * scale, z: local.z * scale }, t);
  const c = centerOf(t);
  return { x: o.x + c.x, y: o.y + c.y, z: o.z + c.z };
};

const settle = (v: number): number => Math.round(v * 1024) / 1024;

/** The shadow, on the wall, of a world point. */
export const shadowOf = (w: Point3): Point => {
  const k = LAMP_Z / Math.max(1, LAMP_Z - w.z);
  const p = projectFromLight(w, k);
  return { x: settle(p.x), y: settle(p.y) };
};

export const projectVertex = (local: Point3, t: Transform, scale = OBJECT_SCALE): Point =>
  shadowOf(worldVertex(local, t, scale));

const signedArea = (r: readonly Point[]): number => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const p = r[i];
    const q = r[j];
    if (p && q) a += (q.x + p.x) * (q.y - p.y);
  }
  return a / 2;
};

/**
 * The shadow of one piece as a list of shapes whose union is the shadow: the front face, the
 * back face (both with their holes) and one quad per side wall.
 */
export const projectObject = (object: JunkObject, t: Transform): Component[] => {
  const h = object.thickness / 2;
  const shapes: Component[] = [];
  for (const component of object.components) {
    const front: Ring[] = [];
    const back: Ring[] = [];
    for (const ring of component) {
      const f = ring.map((p) => projectVertex({ x: p.x, y: p.y, z: h }, t));
      const b = ring.map((p) => projectVertex({ x: p.x, y: p.y, z: -h }, t));
      front.push(f);
      back.push(b);
      for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
        const [a, c, d, e] = [f[j], f[i], b[i], b[j]];
        if (!a || !c || !d || !e) continue;
        const quad = [a, c, d, e];
        shapes.push([signedArea(quad) < 0 ? quad.reverse() : quad]);
      }
    }
    shapes.push(front, back);
  }
  return shapes;
};
