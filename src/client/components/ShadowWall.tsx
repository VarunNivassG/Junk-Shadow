import type { Placement } from '../../shared/game-engine/types';
import { drawShadowWall, type Misses } from '../game/draw';
import { useCanvas } from '../hooks/useCanvas';

/** Read-only: the wall the junk casts its shadow on. */
export const ShadowWall = ({ placements, selected, match, misses = null }: {
  placements: Placement[]; selected: number | null; match: number; misses?: Misses | null;
}) => {
  const ref = useCanvas((el) => drawShadowWall(el, { placements, selected, misses }), [placements, selected, misses]);
  return <canvas ref={ref} className="wall" role="img" aria-label={`Shadow wall: ${match} percent match`} />;
};
