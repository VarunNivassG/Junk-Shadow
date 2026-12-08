import { OBJECTS } from '../../shared/game-engine/objects';
import type { Component, ObjectId, Point } from '../../shared/game-engine/types';

export const pathData = (component: Component): string =>
  component
    .map((ring) => `M${ring.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}Z`)
    .join('');

export const points = (list: readonly Point[]) => list.map((p) => `${p.x},${p.y}`).join(' ');

/** The painted object in its own local coordinates, for use inside any SVG. */
export const ObjectShapes = ({ id }: { id: ObjectId }) => {
  const o = OBJECTS[id];
  return (
    <>
      {o.components.map((c, i) => (
        <path key={i} d={pathData(c)} fillRule="evenodd" fill={o.color} stroke={o.shade} strokeWidth={0.55} paintOrder="stroke" />
      ))}
      {o.components.map((c, i) => (
        <path key={`s${i}`} d={pathData(c)} fillRule="evenodd" fill="url(#js-sheen)" />
      ))}
      {o.details.map((d, i) => (
        <polyline key={`d${i}`} points={points(d.points)} fill="none" stroke={d.color} strokeWidth={d.width} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </>
  );
};

export const Sheen = () => (
  <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
    <linearGradient id="js-sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#fff6df" stopOpacity="0.28" />
      <stop offset="0.5" stopColor="#fff6df" stopOpacity="0" />
      <stop offset="1" stopColor="#1b120a" stopOpacity="0.28" />
    </linearGradient>
  </svg>
);

export const ObjectIcon = ({ id }: { id: ObjectId }) => (
  <svg viewBox="-13 -12 26 24" className="object-icon" aria-hidden="true">
    <ObjectShapes id={id} />
  </svg>
);
