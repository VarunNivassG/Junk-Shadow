import { useEffect, useState } from 'react';
import type { LeaderboardEntry, LeaderboardResponse } from '../../shared/api';
import { api } from '../game/api';
import { formatDuration } from '../../shared/duration';
import { Dialog } from './Dialog';
import { JunkView, ShadowView } from './Sculpture';

export const Leaderboard = () => {
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [viewing, setViewing] = useState<LeaderboardEntry | null>(null);

  useEffect(() => {
    let live = true;
    api.leaderboard().then(
      (d) => { if (live) { setData(d); setError(null); } },
      (e: Error) => { if (live) setError(e.message); },
    );
    return () => { live = false; };
  }, [attempt]);

  const row = (e: LeaderboardEntry) => (
    <li key={`${e.rank}${e.username}`} data-you={e.isYou}>
      <span className="rank">{e.rank}</span>
      <span className="who">u/{e.username}{e.isYou && ' (you)'}</span>
      <span className="moves">{e.durationMs ? `${formatDuration(e.durationMs)} · ` : ''}{e.moves} moves{e.hints > 0 && <span className="chip" title={`Used hint tier ${e.hints}`}>hinted</span>}</span>
      <strong>{e.match}%</strong>
      {e.sculpture && <button className="btn small ghost" onClick={() => setViewing(e)} aria-label={`See ${e.username}'s sculpture`}>See</button>}
    </li>
  );

  return (
    <section className="board" aria-label="Today’s leaderboard">
      <h2>Gallery wall <small>{data ? `${data.players} in this community` : ''}</small></h2>
      {error && <p className="error" role="alert">{error} <button className="btn small" onClick={() => setAttempt(attempt + 1)}>Retry</button></p>}
      {!data && !error && <p>Hanging the frames…</p>}
      {data && data.entries.length === 0 && <p>No sculptures yet. The first spot is open.</p>}
      {data && (
        <ol>
          {data.entries.map(row)}
          {data.you && !data.entries.some((e) => e.isYou) && row(data.you)}
        </ol>
      )}
      {viewing?.sculpture && (
        <Dialog title={viewing.sculpture.name} onClose={() => setViewing(null)}>
          <p className="fine">by u/{viewing.username} · {viewing.match}%</p>
          <div className="exhibit mini">
            <figure className="junk-panel"><JunkView placements={viewing.sculpture.placements} /></figure>
            <figure className="shadow-panel"><ShadowView placements={viewing.sculpture.placements} /></figure>
          </div>
          <button className="btn primary" onClick={() => setViewing(null)}>Close</button>
        </Dialog>
      )}
    </section>
  );
};
