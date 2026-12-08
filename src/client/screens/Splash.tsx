import { requestExpandedMode } from '@devvit/web/client';
import { useEffect, useState } from 'react';
import type { DailyResponse } from '../../shared/api';
import { Backdrop3D } from '../components/Backdrop3D';
import { Logo } from '../components/Logo';
import { ObjectIcon } from '../components/ObjectArt';
import { Silhouette } from '../components/Silhouette';
import { api } from '../game/api';
import { longDate } from '../game/format';

/** The in-feed card. The button works even if today's details fail to load. */
export const Splash = () => {
  const [daily, setDaily] = useState<DailyResponse | null>(null);
  useEffect(() => {
    api.daily().then(setDaily, (e: unknown) => console.warn('Preview unavailable', e));
  }, []);
  const result = daily?.player.result;
  return (
    <main className="splash">
      <Backdrop3D ids={daily?.challenge.objects} />
      <div className="glass">
      <Logo />
      <p className="tagline">Five scraps. One impossible shadow.</p>
      <div className="poster">
        {daily
          ? <Silhouette art={daily.challenge.targetArt} label={`Today’s target: ${daily.challenge.title}`} />
          : <span className="loading">Warming the lamp…</span>}
      </div>
      <h1>{daily ? `Today’s shadow: ${daily.challenge.title}` : 'A new shadow every day'}</h1>
      <ul className="scraps">
        {daily?.challenge.objects.map((id) => <li key={id}><ObjectIcon id={id} /></li>)}
      </ul>
      <button className="btn primary big" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
        {result ? `See your ${result.match}%` : 'Play today’s puzzle'}
      </button>
      <p className="fine">
        {daily ? `No. ${daily.challenge.number} · ${longDate(daily.challenge.date)} · ${daily.players} locked in` : 'Arrange junk under a lamp.'}
      </p>
      </div>
    </main>
  );
};
