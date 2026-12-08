import { useEffect, useRef } from 'react';
import { OBJECTS } from '../../shared/game-engine/objects';
import type { ObjectId, Placement } from '../../shared/game-engine/types';
import { drawScene } from '../game/draw';
import { buildScene, type Camera, screenOf } from '../game/scene3d';

const FALLBACK: ObjectId[] = ['teapot', 'boot', 'wrench', 'fork', 'comb'];
const SLOTS = [
  { x: 24, y: 34 }, { x: 76, y: 30 }, { x: 50, y: 52 }, { x: 25, y: 70 }, { x: 77, y: 68 },
] as const;

/** Where each floating piece is at time `t` (seconds): a slow, lazy tumble. */
const arrange = (ids: readonly ObjectId[], t: number): Placement[] =>
  ids.slice(0, SLOTS.length).map((id, i) => {
    const slot = SLOTS[i] ?? SLOTS[0];
    const w = t * (0.32 + i * 0.05) + i * 1.7;
    return {
      id,
      x: slot.x + 3 * Math.sin(w * 0.8), y: slot.y + 3.5 * Math.cos(w * 0.7),
      rotation: (((i * 53 + 20 * Math.sin(w * 0.6)) % 360) + 360) % 360,
      pitch: (((22 * Math.sin(w * 0.9)) % 360) + 360) % 360,
      yaw: (((i * 70 + t * (9 + i * 3)) % 360) + 360) % 360,
      depth: 32 + 14 * Math.sin(w * 0.5),
    };
  });

type Mote = { x: number; y: number; speed: number; size: number; phase: number };
const motes = (): Mote[] => Array.from({ length: 46 }, (_, i) => ({
  x: (i * 37.7) % 100, y: (i * 61.3) % 100, speed: 0.6 + ((i * 7) % 10) / 12, size: 0.25 + ((i * 13) % 10) / 22, phase: i,
}));

/**
 * A slowly turning 3D room (the same solids, lamp and wall as the game) behind the menus.
 * Drawn small and stretched, so it stays cheap, and it pauses when hidden or when motion is reduced.
 */
export const Backdrop3D = ({ ids }: { ids?: readonly ObjectId[] | undefined }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const list = ids && ids.length > 0 ? ids : FALLBACK;
  const key = list.join(',');

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const pieces = key.split(',').filter((id): id is ObjectId => id.length > 0 && id in OBJECTS);
    const dust = motes();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = 0;

    const paint = (seconds: number) => {
      const size = 560;
      if (el.width !== size) el.width = el.height = size;
      const camera: Camera = { yaw: -18 + 13 * Math.sin(seconds * 0.11), pitch: 16 + 4 * Math.sin(seconds * 0.08) };
      const placements = arrange(pieces, seconds);
      drawScene(el, { solids: buildScene(placements, camera), placements, selected: null, camera });
      const ctx = el.getContext('2d');
      if (!ctx) return;
      const lamp = screenOf({ x: 50, y: 78, z: 110 }, camera);
      const unit = size / 100;
      ctx.setTransform(unit, 0, 0, unit, 0, 0);
      // Dust drifting through the lamplight; brighter the nearer it is to the lamp.
      for (const m of dust) {
        const y = (((m.y - seconds * m.speed * 1.4) % 100) + 100) % 100;
        const x = m.x + 4 * Math.sin(seconds * 0.4 + m.phase);
        const near = Math.max(0, 1 - Math.hypot(x - lamp.x, (y - lamp.y) * 0.8) / 70);
        ctx.fillStyle = `rgba(255,236,190,${(0.08 + near * 0.5).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      // The lamp breathes very slightly, like a real bulb.
      const flicker = 0.9 + 0.1 * Math.sin(seconds * 2.3) * Math.sin(seconds * 0.7);
      const glow = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, 42);
      glow.addColorStop(0, `rgba(255,226,160,${(0.28 * flicker).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255,226,160,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 100, 100);
    };

    if (still) {
      paint(4);
      return undefined;
    }
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || now - last < 40) return;
      last = now;
      paint(now / 1000);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return (
    <>
      <canvas ref={ref} className="backdrop" aria-hidden="true" />
      <div className="backdrop-shade" aria-hidden="true" />
    </>
  );
};
