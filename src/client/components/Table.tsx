import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react';
import { OBJECTS } from '../../shared/game-engine/objects';
import { anchorFor, centerOf } from '../../shared/game-engine/projection';
import { clamp, LIMITS } from '../../shared/game-engine/transforms';
import type { Placement, Point, Transform } from '../../shared/game-engine/types';
import { drawScene } from '../game/draw';
import {
  buildScene, CAMERA_LIMITS, type Camera, DEFAULT_CAMERA, frameOf, hitSolid, pointOnPlane,
} from '../game/scene3d';
import { useCanvas } from '../hooks/useCanvas';

type Props = {
  placements: Placement[];
  selected: number | null;
  onSelect(index: number | null): void;
  onBegin(): void;
  onChange(index: number, patch: Partial<Transform>): void;
  onKey(event: KeyboardEvent): void;
  locked: ReadonlySet<number>;
  ghost: Placement | null;
  /** Fine mode: drags move a quarter as far, for the last few points. */
  fine: boolean;
  /** Show and allow the turn and tip handles (full 3D). Keyboard turning always works. */
  advanced: boolean;
};

type Gesture =
  | { kind: 'move'; index: number; from: Point; start: Point; height: number; depth: number }
  | { kind: 'resize'; index: number; from: Placement; centre: Point; startDistance: number }
  | { kind: 'roll'; index: number; startAngle: number; start: number }
  | { kind: 'yaw'; index: number; from: Point; start: number }
  | { kind: 'pitch'; index: number; from: Point; start: number }
  | { kind: 'pinch'; index: number; from: Placement; distance: number; angle: number }
  | { kind: 'look'; from: Point; start: Camera };

/** Depth gained per screen unit of drag: a corner (one finger) or a pinch (two fingers). */
const CORNER_GAIN = 2.2;
const PINCH_GAIN = 1.6;
/** Degrees of turn per screen unit when dragging the tip and turn handles. */
const TURN_RATE = 3.2;
const wrap = (d: number) => ((Math.round(d) % 360) + 360) % 360;
const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const near = (a: Point, b: Point, r: number) => Math.hypot(a.x - b.x, a.y - b.y) <= r;

/** The 3D workbench. Everything here moves the junk itself; the wall only reports the shadow. */
export const Table = (props: Props) => {
  const { placements, selected } = props;
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const frame = useRef(0);
  const wheelDepth = useRef<number | null>(null);
  const pending = useRef<(() => void) | null>(null);

  const solids = useMemo(() => buildScene(placements, camera), [placements, camera]);
  const { locked, ghost, fine, advanced } = props;
  const ref = useCanvas((el) => drawScene(el, { solids, placements, selected, camera, locked, ghost, advanced }), [solids, selected, locked, ghost, advanced]);
  /** Fingers are less precise than a mouse, so handles get a larger target on touch screens. */
  const [reach] = useState(() => (coarse() ? 2.5 : 0));
  const k = fine ? 0.25 : 1;

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const flush = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    pending.current?.();
    pending.current = null;
  };
  /** At most one state update per animation frame while a finger moves. */
  const schedule = (update: () => void) => {
    pending.current = update;
    frame.current ||= requestAnimationFrame(flush);
  };

  const locate = (e: PointerEvent): Point => {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 };
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    const p = locate(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    pointers.current.set(e.pointerId, p);
    flush();
    if (pointers.current.size > 1) {
      // Two fingers on the chosen piece: pinch to zoom it toward or away from the lamp, twist to spin it.
      const held = selected === null ? undefined : placements[selected];
      const [a, b] = [...pointers.current.values()];
      if (held && selected !== null && a && b) {
        props.onBegin();
        gesture.current = {
          kind: 'pinch', index: selected, from: held,
          distance: Math.max(4, Math.hypot(b.x - a.x, b.y - a.y)), angle: Math.atan2(b.y - a.y, b.x - a.x),
        };
      } else gesture.current = null;
      return;
    }
    const current = selected === null ? undefined : placements[selected];
    const chosen = selected === null ? undefined : solids.find((s) => s.index === selected);
    if (current && chosen && selected !== null && !locked.has(selected)) {
      const f = frameOf(chosen);
      if (near(p, f.flip, 7 + reach)) {
        props.onBegin();
        props.onChange(selected, { yaw: wrap(current.yaw + 180) });
        return;
      }
      if (near(p, f.roll, 7 + reach)) {
        props.onBegin();
        gesture.current = { kind: 'roll', index: selected, startAngle: Math.atan2(p.y - f.center.y, p.x - f.center.x), start: current.rotation };
        return;
      }
      if (advanced && near(p, f.yaw, 7 + reach)) {
        props.onBegin();
        gesture.current = { kind: 'yaw', index: selected, from: p, start: current.yaw };
        return;
      }
      if (advanced && near(p, f.pitch, 7 + reach)) {
        props.onBegin();
        gesture.current = { kind: 'pitch', index: selected, from: p, start: current.pitch };
        return;
      }
      if (f.corners.some((c) => near(p, c, 6.5 + reach))) {
        props.onBegin();
        gesture.current = {
          kind: 'resize', index: selected, from: current, centre: f.center,
          startDistance: Math.max(4, Math.hypot(p.x - f.center.x, p.y - f.center.y)),
        };
        return;
      }
    }
    const index = hitSolid(solids, selected, p);
    props.onSelect(index);
    const picked = index === null ? undefined : placements[index];
    if (index !== null && picked && !locked.has(index)) {
      const height = centerOf(picked).z;
      const start = pointOnPlane(p, height, camera);
      if (start) {
        props.onBegin();
        gesture.current = { kind: 'move', index, from: p, start, height, depth: picked.depth };
      }
    } else {
      gesture.current = { kind: 'look', from: p, start: camera };
    }
  };

  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = locate(e);
    pointers.current.set(e.pointerId, p);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const depth = clamp(g.from.depth + (Math.hypot(b.x - a.x, b.y - a.y) - g.distance) * PINCH_GAIN * k, LIMITS.minDepth, LIMITS.maxDepth);
      const c = centerOf(g.from);
      const rotation = wrap(g.from.rotation + ((Math.atan2(b.y - a.y, b.x - a.x) - g.angle) * 180 * k) / Math.PI);
      schedule(() => props.onChange(g.index, { depth, rotation, ...anchorFor(c, depth) }));
      return;
    }
    if (g.kind === 'look') {
      const yaw = clamp(g.start.yaw - (p.x - g.from.x) * 0.5, -CAMERA_LIMITS.yaw, CAMERA_LIMITS.yaw);
      const pitch = clamp(g.start.pitch + (p.y - g.from.y) * 0.4, CAMERA_LIMITS.minPitch, CAMERA_LIMITS.maxPitch);
      schedule(() => setCamera({ yaw, pitch }));
      return;
    }
    const placement = placements[g.index];
    if (!placement) return;
    if (g.kind === 'move') {
      if (Math.hypot(p.x - g.from.x, p.y - g.from.y) < 0.6) return;
      const hit = pointOnPlane(p, g.height, camera);
      if (!hit) return;
      const c = centerOf(placement);
      const world = { x: c.x + (hit.x - g.start.x) * k, y: c.y + (hit.y - g.start.y) * k };
      g.start = hit;
      const next = anchorFor(world, placement.depth);
      schedule(() => props.onChange(g.index, next));
    } else if (g.kind === 'resize') {
      // Linear in how far the pointer has travelled since the drag began, so it glides and never feeds back on itself.
      const reach_ = Math.hypot(p.x - g.centre.x, p.y - g.centre.y) - g.startDistance;
      const depth = clamp(g.from.depth + reach_ * CORNER_GAIN * k, LIMITS.minDepth, LIMITS.maxDepth);
      const c = centerOf(g.from);
      schedule(() => props.onChange(g.index, { depth, ...anchorFor(c, depth) }));
    } else if (g.kind === 'roll') {
      const centre = solids.find((s) => s.index === g.index)?.center;
      if (!centre) return;
      const angle = Math.atan2(p.y - centre.y, p.x - centre.x);
      const rotation = wrap(g.start + ((angle - g.startAngle) * 180 * k) / Math.PI);
      schedule(() => props.onChange(g.index, { rotation }));
    } else if (g.kind === 'yaw') {
      const yaw = wrap(g.start + (p.x - g.from.x) * TURN_RATE * k);
      schedule(() => props.onChange(g.index, { yaw }));
    } else {
      const pitch = wrap(g.start + (p.y - g.from.y) * TURN_RATE * k);
      schedule(() => props.onChange(g.index, { pitch }));
    }
  };

  const up = (e: PointerEvent) => {
    flush();
    pointers.current.delete(e.pointerId);
    gesture.current = null;
  };

  const wheel = (e: WheelEvent) => {
    const current = selected === null ? undefined : placements[selected];
    if (!current || selected === null) return;
    if (wheelDepth.current !== null && Math.abs(wheelDepth.current - current.depth) > 1.5) wheelDepth.current = null;
    props.onBegin();
    if (e.shiftKey) props.onChange(selected, { rotation: wrap(current.rotation - Math.sign(e.deltaY) * 5) });
    else {
      // Proportional to the wheel, so a trackpad glides and a notched wheel steps gently.
      wheelDepth.current = clamp((wheelDepth.current ?? current.depth) - e.deltaY * 0.06, LIMITS.minDepth, LIMITS.maxDepth);
      const depth = wheelDepth.current;
      props.onChange(selected, { depth, ...anchorFor(centerOf(current), depth) });
    }
  };

  const name = selected === null ? null : placements[selected]?.id;
  return (
    <canvas
      ref={ref}
      className="table"
      tabIndex={0}
      aria-label={`3D workbench. ${name ? `${OBJECTS[name].name} selected. Drag it to move. Drag a corner, pinch, or use the zoom buttons to push it toward or away from the lamp, the round handle to spin it, the swap handle to flip it. Turn and tip handles appear when enabled in Options. Keyboard: arrow keys move, Q and E spin, W and S toward or away from the lamp, A and D turn, R and T tip, F flips.` : 'Press 1 to 5 to pick a piece, or tap one. Drag empty space to look around.'}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={wheel}
      onKeyDown={props.onKey}
    />
  );
};
