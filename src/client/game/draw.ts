import { OBJECTS } from '../../shared/game-engine/objects';
import { buildScene, type Camera, frameOf, type Solid, screenOf } from './scene3d';
import { centerOf, LAMP_Z, LIGHT, projectObject, WALL } from '../../shared/game-engine/projection';
import type { Component, Mask, Placement, Point } from '../../shared/game-engine/types';

export const tracePath = (component: Component): Path2D => {
  const path = new Path2D();
  for (const ring of component) {
    ring.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)));
    path.closePath();
  }
  return path;
};

/** Turns a mask into a tinted bitmap: a soft fill, or only its outline. */
export const maskBitmap = (mask: Mask, rgba: [number, number, number, number], edgeOnly = false, hatch: 'none' | 'diagonal' | 'dots' = 'none') => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = mask.size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const image = ctx.createImageData(mask.size, mask.size);
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < mask.size && y < mask.size ? (mask.data[y * mask.size + x] ?? 0) : 0;
  for (let y = 0; y < mask.size; y++) {
    for (let x = 0; x < mask.size; x++) {
      if (!at(x, y)) continue;
      if (edgeOnly && at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1)) continue;
      // A pattern, not just a colour, so the two overlays differ for colour-blind players too.
      const on = hatch === 'diagonal' ? (x + y) % 6 < 3 : hatch === 'dots' ? x % 3 === 0 && y % 3 === 0 : true;
      image.data.set(on ? rgba : [rgba[0], rgba[1], rgba[2], Math.round(rgba[3] * 0.35)], (y * mask.size + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
};

export type Bounds = { x0: number; y0: number; x1: number; y1: number };

export const boundsOf = (components: Component[]): Bounds => {
  const points: Point[] = components.flatMap((c) => c.flatMap((r) => [...r]));
  return {
    x0: Math.min(...points.map((p) => p.x)), y0: Math.min(...points.map((p) => p.y)),
    x1: Math.max(...points.map((p) => p.x)), y1: Math.max(...points.map((p) => p.y)),
  };
};


/** Small deterministic generator so textures never shimmer between frames. */
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const textures = new Map<string, HTMLCanvasElement>();
const texture = (key: string, size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void) => {
  const id = `${key}:${size}`;
  const known = textures.get(id);
  if (known) return known;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx, size);
  textures.set(id, canvas);
  return canvas;
};

/** Painted plaster with faint pits and trowel marks. */
const plasterTexture = (size: number) => texture('plaster', size, (ctx, n) => {
  const rand = rng(21);
  ctx.fillStyle = '#d9c7a4';
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) {
    const x = rand() * n;
    const y = rand() * n;
    const r = (0.4 + rand() * 1.6) * (n / 300);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(92,66,36,0.07)' : 'rgba(255,248,230,0.10)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = '#5b4426';
  for (let i = 0; i < 28; i++) {
    ctx.lineWidth = (2 + rand() * 6) * (n / 400);
    ctx.beginPath();
    const y = rand() * n;
    ctx.moveTo(rand() * n * 0.3, y);
    ctx.quadraticCurveTo(n * 0.5, y + (rand() - 0.5) * n * 0.2, n * (0.7 + rand() * 0.3), y + (rand() - 0.5) * n * 0.1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
});

export type Misses = { over: Mask; under: Mask };
type WallScene = { placements: readonly Placement[]; selected: number | null; misses?: Misses | null };

const layers = new Map<string, HTMLCanvasElement>();
const layerFor = (key: string, size: number): CanvasRenderingContext2D | null => {
  let el = layers.get(key);
  if (!el) {
    el = document.createElement('canvas');
    layers.set(key, el);
  }
  if (el.width !== size) el.width = el.height = size;
  const ctx = el.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.setTransform(size / WALL, 0, 0, size / WALL, 0, 0);
  return ctx;
};

/** The wall: only shadows. The selected piece's shadow is tinted with its own colour. */
export const drawShadowWall = (canvas: HTMLCanvasElement, scene: WallScene): void => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const size = canvas.width;
  const unit = size / WALL;
  ctx.setTransform(unit, 0, 0, unit, 0, 0);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(plasterTexture(Math.min(size, 512)), 0, 0, size, size);
  ctx.restore();
  ctx.setTransform(unit, 0, 0, unit, 0, 0);
  // Lamp light pools on the wall; the edges fall into darkness.
  const pool = ctx.createRadialGradient(LIGHT.x, LIGHT.y - 18, 4, LIGHT.x, LIGHT.y - 14, 88);
  pool.addColorStop(0, 'rgba(255,244,214,0.95)');
  pool.addColorStop(0.45, 'rgba(255,226,170,0.55)');
  pool.addColorStop(1, 'rgba(40,24,10,0.62)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, WALL, WALL);
  const vignette = ctx.createRadialGradient(50, 50, 40, 50, 50, 78);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(10,6,2,0.4)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WALL, WALL);

  const ink = layerFor('ink', size);
  if (ink) {
    ink.fillStyle = '#0f0c09';
    for (const p of scene.placements) {
      for (const c of projectObject(OBJECTS[p.id], p)) ink.fill(tracePath(c), 'evenodd');
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Real lamp shadows have a soft edge (penumbra) around a dense core.
    ctx.filter = `blur(${(unit * 0.9).toFixed(2)}px)`;
    ctx.globalAlpha = 0.55;
    ctx.drawImage(ink.canvas, 0, 0);
    ctx.filter = 'none';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(ink.canvas, 0, 0);
    ctx.restore();
  }

  if (scene.misses) {
    // Hint overlay: red where the shadow spills outside the shape, blue where the shape is still bare.
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(maskBitmap(scene.misses.under, [70, 150, 255, 170], false, 'dots'), 0, 0, size, size);
    ctx.drawImage(maskBitmap(scene.misses.over, [255, 140, 0, 215], false, 'diagonal'), 0, 0, size, size);
    ctx.restore();
  }

  const current = scene.selected === null ? undefined : scene.placements[scene.selected];
  const tint = current ? layerFor('tint', size) : null;
  if (current && tint) {
    tint.fillStyle = OBJECTS[current.id].color;
    for (const c of projectObject(OBJECTS[current.id], current)) tint.fill(tracePath(c), 'evenodd');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.42;
    ctx.drawImage(tint.canvas, 0, 0);
    ctx.restore();
  }
};

export type Scene3D = {
  solids: Solid[];
  placements: readonly Placement[];
  selected: number | null;
  camera: Camera;
  /** Pieces the player has pinned in place: they show a padlock and no handles. */
  locked?: ReadonlySet<number>;
  /** Show the turn and tip handles (the full 3D set). */
  advanced?: boolean;
  /** A server-issued peek at where one scrap belongs, drawn faintly. */
  ghost?: Placement | null;
};

const faceFill = (ctx: CanvasRenderingContext2D, rings: readonly Point[][], fill: string, stroke: string) => {
  const path = new Path2D();
  for (const ring of rings) {
    ring.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)));
    path.closePath();
  }
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.fill(path, 'evenodd');
  ctx.stroke(path);
};

const quad = (ctx: CanvasRenderingContext2D, pts: Point[]) => {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
};

/** The room: back wall, bench top, lamp. Everything is perspective-correct for any camera. */
const drawRoom = (ctx: CanvasRenderingContext2D, cam: Camera) => {
  const at = (x: number, y: number, z: number) => screenOf({ x, y, z }, cam);
  const bg = ctx.createRadialGradient(50, 55, 8, 50, 55, 80);
  bg.addColorStop(0, '#3d2f25');
  bg.addColorStop(1, '#1d1611');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WALL, WALL);

  // Bench top, running from the wall to past the lamp.
  const floor = [at(-30, 100, 0), at(130, 100, 0), at(130, 100, 130), at(-30, 100, 130)];
  ctx.save();
  quad(ctx, floor);
  ctx.clip();
  const f0 = at(50, 100, 0);
  const f1 = at(50, 100, 130);
  const wood = ctx.createLinearGradient(f0.x, f0.y, f1.x, f1.y);
  wood.addColorStop(0, '#5c412b');
  wood.addColorStop(0.6, '#80583a');
  wood.addColorStop(1, '#966b46');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, WALL, WALL);
  ctx.strokeStyle = 'rgba(20,10,4,0.45)';
  ctx.lineWidth = 0.35;
  for (let x = -30; x <= 130; x += 20) {
    const a = at(x, 100, 0);
    const b = at(x, 100, 130);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,220,170,0.05)';
  for (let z = 10; z < 130; z += 14) {
    const a = at(-30, 100, z);
    const b = at(130, 100, z);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const lampFloor = at(LIGHT.x, 100, LAMP_Z);
  const pool = ctx.createRadialGradient(lampFloor.x, lampFloor.y, 1, lampFloor.x, lampFloor.y, 46);
  pool.addColorStop(0, 'rgba(255,220,150,0.6)');
  pool.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, WALL, WALL);
  ctx.restore();

  // Back wall.
  const wall = [at(0, 0, 0), at(100, 0, 0), at(100, 100, 0), at(0, 100, 0)];
  ctx.save();
  quad(ctx, wall);
  ctx.clip();
  const w0 = wall[0];
  const w2 = wall[2];
  if (w0 && w2) {
    ctx.drawImage(plasterTexture(256), Math.min(w0.x, w2.x), Math.min(w0.y, w2.y), Math.abs(w2.x - w0.x), Math.abs(w2.y - w0.y));
  }
  const glow = at(LIGHT.x, LIGHT.y - 16, 0);
  const wg = ctx.createRadialGradient(glow.x, glow.y, 4, glow.x, glow.y, 64);
  wg.addColorStop(0, 'rgba(255,238,200,0.7)');
  wg.addColorStop(1, 'rgba(30,18,8,0.7)');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, WALL, WALL);
  ctx.restore();
  ctx.strokeStyle = '#3b2a1c';
  ctx.lineWidth = 0.9;
  quad(ctx, wall);
  ctx.stroke();

  // The lamp: stand, shade and glow.
  const foot = at(LIGHT.x, 100, LAMP_Z);
  const head = at(LIGHT.x, LIGHT.y, LAMP_Z);
  const glowLamp = ctx.createRadialGradient(head.x, head.y, 1, head.x, head.y, 30 * head.w);
  glowLamp.addColorStop(0, 'rgba(255,236,180,0.85)');
  glowLamp.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glowLamp;
  ctx.fillRect(0, 0, WALL, WALL);
  ctx.strokeStyle = '#2a2018';
  ctx.lineWidth = 1.1 * head.w;
  ctx.beginPath();
  ctx.moveTo(foot.x, foot.y);
  ctx.lineTo(head.x, head.y + 3 * head.w);
  ctx.stroke();
  ctx.fillStyle = '#3a2d22';
  ctx.beginPath();
  ctx.ellipse(foot.x, foot.y, 7 * head.w, 1.8 * head.w, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a34e';
  ctx.beginPath();
  ctx.moveTo(head.x - 4.5 * head.w, head.y - 3 * head.w);
  ctx.lineTo(head.x + 4.5 * head.w, head.y - 3 * head.w);
  ctx.lineTo(head.x + 7 * head.w, head.y + 3 * head.w);
  ctx.lineTo(head.x - 7 * head.w, head.y + 3 * head.w);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.ellipse(head.x, head.y + 3 * head.w, 7 * head.w, 1.6 * head.w, 0, 0, Math.PI * 2);
  ctx.fill();
};

/** The shadows themselves, on the 3D wall, so cause and effect are in one picture. */
const drawWallShadows = (ctx: CanvasRenderingContext2D, scene: Scene3D, size: number): void => {
  const layer = layerFor('wall3d', size);
  if (!layer) return;
  layer.fillStyle = '#0f0c09';
  for (const p of scene.placements) {
    for (const component of projectObject(OBJECTS[p.id], p)) {
      const path = new Path2D();
      for (const ring of component) {
        ring.forEach((q, i) => {
          const v = screenOf({ x: q.x, y: q.y, z: 0 }, scene.camera);
          if (i === 0) path.moveTo(v.x, v.y);
          else path.lineTo(v.x, v.y);
        });
        path.closePath();
      }
      layer.fill(path, 'evenodd');
    }
  }
  const at = (x: number, y: number) => screenOf({ x, y, z: 0 }, scene.camera);
  ctx.save();
  const wall = new Path2D();
  [at(0, 0), at(100, 0), at(100, 100), at(0, 100)].forEach((q, i) => (i === 0 ? wall.moveTo(q.x, q.y) : wall.lineTo(q.x, q.y)));
  wall.closePath();
  ctx.clip(wall);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${(size / WALL) * 0.45}px)`;
  ctx.globalAlpha = 0.88;
  ctx.drawImage(layer.canvas, 0, 0);
  ctx.restore();
};

/** The workbench in 3D: the real junk, floating between the lamp and the wall. */
export const drawScene = (canvas: HTMLCanvasElement, scene: Scene3D): void => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const unit = canvas.width / WALL;
  ctx.setTransform(unit, 0, 0, unit, 0, 0);
  ctx.lineJoin = 'round';
  drawRoom(ctx, scene.camera);
  drawWallShadows(ctx, scene, canvas.width);

  // A spot on the bench under each piece shows where it floats, front to back; a plumb line marks the chosen one.
  for (const p of scene.placements) {
    const c = centerOf(p);
    const spot = screenOf({ x: c.x, y: 100, z: c.z }, scene.camera);
    const radius = 8 * spot.w;
    ctx.fillStyle = 'rgba(10,6,2,0.2)';
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, radius * 0.8, radius * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const picked = scene.selected === null ? undefined : scene.placements[scene.selected];
  if (picked) {
    const c = centerOf(picked);
    const top = screenOf(c, scene.camera);
    const foot = screenOf({ x: c.x, y: 100, z: c.z }, scene.camera);
    ctx.setLineDash([0.8, 1.2]);
    ctx.strokeStyle = 'rgba(255,240,205,0.55)';
    ctx.lineWidth = 0.35;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(foot.x, foot.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (scene.ghost) {
    ctx.save();
    ctx.globalAlpha = 0.38;
    for (const s of buildScene([scene.ghost], scene.camera)) {
      for (const f of s.faces) faceFill(ctx, f.rings, '#fff1c9', 'rgba(255,241,201,0.9)');
      ctx.setLineDash([1.4, 1]);
      ctx.strokeStyle = '#fff1c9';
      ctx.lineWidth = 0.6;
      for (const c of s.outline) ctx.stroke(tracePath(c));
    }
    ctx.restore();
  }

  for (const s of scene.solids) {
    const p = scene.placements[s.index];
    if (!p) continue;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = unit * 1.4;
    ctx.shadowOffsetY = unit * 0.8;
    ctx.lineWidth = 0.3;
    // The first face carries the drop shadow for the whole piece.
    for (const [i, f] of s.faces.entries()) {
      if (i === 1) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
      faceFill(ctx, f.rings, f.fill, f.stroke);
    }
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.lineCap = 'round';
    for (const d of s.details) {
      ctx.beginPath();
      d.points.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
      ctx.strokeStyle = d.color;
      ctx.lineWidth = Math.max(0.25, d.width * 0.55);
      ctx.stroke();
    }
    if (s.index === scene.selected) {
      ctx.strokeStyle = '#ffd08a';
      ctx.lineWidth = 0.9;
      for (const c of s.outline) {
        const path = tracePath(c);
        ctx.stroke(path);
      }
    }
  }

  for (const s of scene.solids) if (scene.locked?.has(s.index)) drawPadlock(ctx, s.center);

  const chosen = scene.selected === null ? undefined : scene.solids.find((s) => s.index === scene.selected);
  if (chosen && !scene.locked?.has(chosen.index)) drawFrame(ctx, frameOf(chosen), scene.advanced ?? false);
};

/** Dashed frame, square corner handles (resize = toward the lamp), and turn / tip / flip handles. */
const drawPadlock = (ctx: CanvasRenderingContext2D, at: Point): void => {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.fillStyle = 'rgba(30,22,14,0.78)';
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(0, -0.7, 1.15, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.fillRect(-1.5, -0.6, 3, 2.1);
  ctx.restore();
};

const drawFrame = (ctx: CanvasRenderingContext2D, f: ReturnType<typeof frameOf>, advanced: boolean): void => {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.setLineDash([1.6, 1.2]);
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 0.5;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 3;
  ctx.strokeRect(f.box.x0, f.box.y0, f.box.x1 - f.box.x0, f.box.y1 - f.box.y0);
  const mx = (f.box.x0 + f.box.x1) / 2;
  const stems = [
    [{ x: mx, y: f.box.y0 }, f.roll], [{ x: f.box.x0, y: (f.box.y0 + f.box.y1) / 2 }, f.flip],
    ...(advanced ? [[{ x: f.box.x1, y: (f.box.y0 + f.box.y1) / 2 }, f.yaw], [{ x: mx, y: f.box.y1 }, f.pitch]] : []),
  ] as const;
  for (const [a, b] of stems) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.shadowColor = 'transparent';
  for (const c of f.corners) {
    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = '#c9822d';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.rect(c.x - 2.2, c.y - 2.2, 4.4, 4.4);
    ctx.fill();
    ctx.stroke();
  }
  const disc = (h: Point) => {
    ctx.fillStyle = '#e8a34e';
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const ink = () => {
    ctx.strokeStyle = '#2a1d10';
    ctx.lineWidth = 0.75;
  };
  const arrow = (x: number, y: number, dx: number, dy: number) => {
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
  };
  // Roll: a circular arrow.
  disc(f.roll);
  ink();
  ctx.beginPath();
  ctx.arc(f.roll.x, f.roll.y, 1.7, -0.4, Math.PI * 1.45);
  ctx.moveTo(f.roll.x + 1.1, f.roll.y - 2.4);
  ctx.lineTo(f.roll.x + 1.9, f.roll.y - 0.8);
  ctx.lineTo(f.roll.x + 0.1, f.roll.y - 0.8);
  ctx.stroke();
  // Turn (yaw): a left-right arrow. Turn and tip are the 3D handles, shown on request.
  if (advanced) {
  disc(f.yaw);
  ink();
  ctx.beginPath();
  arrow(f.yaw.x - 2.1, f.yaw.y, 4.2, 0);
  arrow(f.yaw.x - 2.1, f.yaw.y, 1, -1);
  arrow(f.yaw.x - 2.1, f.yaw.y, 1, 1);
  arrow(f.yaw.x + 2.1, f.yaw.y, -1, -1);
  arrow(f.yaw.x + 2.1, f.yaw.y, -1, 1);
  ctx.stroke();
  // Tip (pitch): an up-down arrow.
  disc(f.pitch);
  ink();
  ctx.beginPath();
  arrow(f.pitch.x, f.pitch.y - 2.1, 0, 4.2);
  arrow(f.pitch.x, f.pitch.y - 2.1, -1, 1);
  arrow(f.pitch.x, f.pitch.y - 2.1, 1, 1);
  arrow(f.pitch.x, f.pitch.y + 2.1, -1, -1);
  arrow(f.pitch.x, f.pitch.y + 2.1, 1, -1);
  ctx.stroke();
  }
  // Flip: two opposed arrows.
  disc(f.flip);
  ink();
  const { x, y } = f.flip;
  ctx.beginPath();
  ctx.moveTo(x - 2, y - 0.9); ctx.lineTo(x + 2, y - 0.9); ctx.lineTo(x + 1, y - 1.9);
  ctx.moveTo(x + 2, y + 0.9); ctx.lineTo(x - 2, y + 0.9); ctx.lineTo(x - 1, y + 1.9);
  ctx.stroke();
  ctx.restore();
};
