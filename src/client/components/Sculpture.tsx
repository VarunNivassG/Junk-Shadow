import { OBJECTS } from '../../shared/game-engine/objects';
import { projectObject } from '../../shared/game-engine/projection';
import type { Placement } from '../../shared/game-engine/types';
import { boundsOf } from '../game/draw';
import { buildScene, type Camera } from '../game/scene3d';
import { pathData, points } from './ObjectArt';

const POSE: Camera = { yaw: -14, pitch: 14 };

/** The scraps themselves in 3D, as the reveal shows them, nearer ones on top. */
export const JunkView = ({ placements }: { placements: Placement[] }) => {
  const solids = buildScene(placements, POSE);
  const x0 = Math.min(...solids.map((s) => s.box.x0)) - 3;
  const y0 = Math.min(...solids.map((s) => s.box.y0)) - 3;
  const x1 = Math.max(...solids.map((s) => s.box.x1)) + 3;
  const y1 = Math.max(...solids.map((s) => s.box.y1)) + 5;
  const side = Math.max(x1 - x0, y1 - y0);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return (
    <svg className="junk-view" viewBox={`${cx - side / 2} ${cy - side / 2} ${side} ${side}`} role="img" aria-label={`Your sculpture: ${placements.map((p) => OBJECTS[p.id].name).join(', ')}`}>
      {solids.map((s, i) => (
        <g key={s.id} className="piece" style={{ animationDelay: `${i * 90}ms` }}>
          <ellipse cx={s.center.x} cy={s.box.y1 + 1} rx={(s.box.x1 - s.box.x0) * 0.38} ry={1.1} fill="#1b120a" opacity="0.22" />
          {s.faces.map((f, k) => (
            <path key={k} d={pathData(f.rings)} fillRule="evenodd" fill={f.fill} stroke={f.stroke} strokeWidth={0.25} strokeLinejoin="round" />
          ))}
          {s.details.map((d, k) => (
            <polyline key={`d${k}`} points={points(d.points)} fill="none" stroke={d.color} strokeWidth={Math.max(0.25, d.width * 0.55)} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </g>
      ))}
    </svg>
  );
};

export const ShadowView = ({ placements }: { placements: Placement[] }) => {
  const shapes = placements.map((p) => ({ id: p.id, parts: projectObject(OBJECTS[p.id], p) }));
  const b = boundsOf(shapes.flatMap((s) => s.parts));
  const side = Math.max(b.x1 - b.x0, b.y1 - b.y0, 40) + 8;
  return (
    <svg className="shadow-view" viewBox={`${(b.x0 + b.x1 - side) / 2} ${(b.y0 + b.y1 - side) / 2} ${side} ${side}`} role="img" aria-label="The shadow your sculpture casts">
      {shapes.flatMap((s) => s.parts.map((c, i) => <path key={`${s.id}${i}`} d={pathData(c)} fillRule="evenodd" fill="#171310" />))}
    </svg>
  );
};
