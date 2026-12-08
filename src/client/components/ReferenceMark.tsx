import { OBJECTS } from '../../shared/game-engine/objects';
import { projectObject, WALL } from '../../shared/game-engine/projection';
import type { Placement } from '../../shared/game-engine/types';
import { tracePath } from '../game/draw';
import { useCanvas } from '../hooks/useCanvas';

/**
 * Lights up, on top of the reference, the patch of wall the selected scrap's shadow covers right now,
 * so the player can see which part of the shape that scrap is working on. It uses only the player's own
 * arrangement, never the hidden solution.
 */
export const ReferenceMark = ({ placement, target }: { placement: Placement | null; target: Placement | null }) => {
  const ref = useCanvas((el) => {
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, el.width, el.height);
    const unit = el.width / WALL;
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    ctx.lineJoin = 'round';
    const paint = (p: Placement, fill: string, line: string, dash: number[]) => {
      const parts = projectObject(OBJECTS[p.id], p);
      ctx.fillStyle = fill;
      for (const c of parts) ctx.fill(tracePath(c), 'evenodd');
      ctx.strokeStyle = line;
      ctx.lineWidth = 0.9;
      ctx.setLineDash(dash);
      for (const c of parts) ctx.stroke(tracePath(c));
    };
    // Where it should go (green), then where it is now (amber).
    if (target) paint(target, 'rgba(96,214,128,0.5)', '#d8ffe0', []);
    if (placement) paint(placement, 'rgba(255,176,64,0.5)', '#fff3d0', [2.2, 1.4]);
  }, [placement, target]);
  return <canvas ref={ref} className="silhouette mark" aria-hidden="true" />;
};
