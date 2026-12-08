import { useEffect, useState } from 'react';
import type { Challenge } from '../../shared/api';
import { feedbackFor, starsFor } from '../../shared/game-engine/scoring';
import type { Placement } from '../../shared/game-engine/types';
import { sculptureName } from '../../shared/names';
import { JunkView, ShadowView } from '../components/Sculpture';
import { Silhouette } from '../components/Silhouette';
import { longDate } from '../game/format';
import { formatDuration } from '../../shared/duration';

type Props = {
  challenge: Challenge;
  placements: Placement[];
  match: number;
  moves: number;
  durationMs: number | null;
  adjective: number;
  noun: number;
  animate: boolean;
  onDone(): void;
};

/** 0 dark, 1 shadow, 2 target, 3 lights up on the junk, 4 score. */
const TIMES = [500, 1100, 1000, 900];

export const RevealCard = (props: Props) => {
  const { challenge, placements, match, animate, onDone } = props;
  const [still] = useState(() => !animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [stage, setStage] = useState(still ? 4 : 0);
  const [shown, setShown] = useState(still ? match : 0);

  useEffect(() => {
    if (stage >= 4) {
      onDone();
      return;
    }
    const timer = setTimeout(() => setStage(stage + 1), TIMES[stage]);
    return () => clearTimeout(timer);
  }, [stage, onDone]);

  useEffect(() => {
    if (stage < 4 || shown >= match) return;
    const timer = setTimeout(() => setShown(Math.min(match, shown + Math.max(1, Math.ceil((match - shown) / 6)))), 35);
    return () => clearTimeout(timer);
  }, [stage, shown, match]);

  const stars = starsFor(match);
  return (
    <article className="card" data-stage={stage} data-testid="reveal">
      <header>
        <span className="card-brand">JUNK SHADOW</span>
        <span>No. {challenge.number} · {longDate(challenge.date)}</span>
      </header>
      <div className="exhibit">
        <figure className="junk-panel">
          <JunkView key={stage >= 3 ? 'lit' : 'dark'} placements={placements} />
          <figcaption>The junk</figcaption>
        </figure>
        <figure className="shadow-panel">
          <ShadowView placements={placements} />
          <figcaption>Its shadow</figcaption>
          <div className="target-inset">
            <Silhouette art={challenge.targetArt} label={`Target: ${challenge.title}`} />
            <small>target</small>
          </div>
        </figure>
      </div>
      <div className="verdict">
        <output data-testid="final-match">{shown}<i>%</i></output>
        <div>
          <h1>{sculptureName(props.adjective, props.noun)}</h1>
          <p>
            <span className="stars" aria-label={`${stars} of 3 stars`}>{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</span>
            {' '}{feedbackFor(match)} {props.moves} moves{props.durationMs ? ` · ${formatDuration(props.durationMs)}` : ''}.
          </p>
        </div>
      </div>
      {stage < 4 && <button className="skip" onClick={() => setStage(4)}>Skip reveal</button>}
    </article>
  );
};
