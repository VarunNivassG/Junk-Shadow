import type { DailyResponse } from '../../shared/api';
import { Backdrop3D } from '../components/Backdrop3D';
import { Logo } from '../components/Logo';
import { ObjectIcon } from '../components/ObjectArt';
import { Silhouette } from '../components/Silhouette';
import { OBJECTS } from '../../shared/game-engine/objects';
import { longDate } from '../game/format';

export const Intro = ({ daily, onStart, onPractice }: { daily: DailyResponse; onStart(): void; onPractice(): void }) => {
  const { challenge, player, players } = daily;
  return (
    <main className="intro">
      <Backdrop3D ids={challenge.objects} />
      <div className="glass">
      <Logo />
      <p className="eyebrow">No. {challenge.number} · {longDate(challenge.date)} · {challenge.difficulty}</p>
      <div className="poster">
        <Silhouette art={challenge.targetArt} label={`Target silhouette: ${challenge.title}`} />
      </div>
      <h1>Cast a {challenge.title}</h1>
      <p className="lede">{challenge.description}</p>
      <p className="how">Arrange the junk under the lamp so its <b>shadow</b> looks like this shape.</p>
      <ul className="scraps" aria-label="Today’s five scraps">
        {challenge.objects.map((id) => (
          <li key={id}><ObjectIcon id={id} /><span>{OBJECTS[id].name}</span></li>
        ))}
      </ul>
      <button className="btn primary big" onClick={onStart}>Light the lamp</button>
      <button className="btn ghost small" onClick={onPractice}>New here? Try a practice puzzle first</button>
      <p className="fine">
        {challenge.ranked ? 'Experiment freely. One ranked lock-in per day. The clock starts when you light the lamp.' : 'An earlier day: play for practice.'}
        {player.stats.currentStreak > 0 && ` Streak: ${player.stats.currentStreak}.`}
        {players > 0 && ` ${players} locked in so far.`}
      </p>
      </div>
    </main>
  );
};
