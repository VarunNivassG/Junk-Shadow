import { canRunAsUser, showLoginPrompt, showToast } from '@devvit/web/client';
import { useCallback, useState, type MouseEvent } from 'react';
import type { Challenge, Result, Stats } from '../../shared/api';
import { OBJECTS } from '../../shared/game-engine/objects';
import type { ObjectId } from '../../shared/game-engine/types';
import { Dialog } from '../components/Dialog';
import { Leaderboard } from '../components/Leaderboard';
import { ObjectIcon } from '../components/ObjectArt';
import { api } from '../game/api';
import { ordinal } from '../game/format';
import { Backdrop3D } from '../components/Backdrop3D';
import { RevealCard } from './Reveal';

type Props = {
  challenge: Challenge;
  result: Result;
  /** False for logged-out or earlier-day runs, which are never saved. */
  official: boolean;
  loggedIn: boolean;
  stats: Stats;
  rank: number | null;
  players: number;
  tomorrow: ObjectId[];
  animate: boolean;
  onExperiment(): void;
  /** After a replay: whether it beat the day's best. */
  note?: string | undefined;
  onForgotten(): void;
  /** True after the practice puzzle: nothing is ranked or saved, and today's puzzle is one tap away. */
  tutorial: boolean;
  onDone(): void;
};

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

export const Results = (props: Props) => {
  const { challenge, result, official, stats, rank, players, tomorrow } = props;
  const [revealed, setRevealed] = useState(!props.animate);
  const [dialog, setDialog] = useState<'comment' | 'copy' | 'forget' | null>(null);
  const [commented, setCommented] = useState(result.commented);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = useCallback(() => setRevealed(true), []);
  const plain = result.shareText.replaceAll('**', '');

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (await copyText(plain)) showToast('Result copied');
    else setDialog('copy');
  };

  const comment = (event: MouseEvent) => {
    const native = event.nativeEvent;
    void run(async () => {
      if (!(await canRunAsUser(native))) throw new Error('Permission was not granted. Nothing was posted.');
      await api.shareComment();
      setCommented(true);
      setDialog(null);
      showToast('Your comment is in the scores thread');
    });
  };

  return (
    <main className="results">
      <Backdrop3D ids={challenge.objects} />
      <RevealCard
        challenge={challenge} placements={result.placements} match={result.match} moves={result.moves} durationMs={result.durationMs}
        adjective={result.adjective} noun={result.noun} animate={props.animate} onDone={done}
      />
      {revealed && (
        <div className="after">
          {props.note && <p className="notice" role="status" data-testid="replay-note">{props.note}</p>}
          {official ? (
            <dl className="stats">
              <div><dt>Streak</dt><dd>{stats.currentStreak}</dd></div>
              <div><dt>Longest</dt><dd>{stats.longestStreak}</dd></div>
              <div><dt>Days played</dt><dd>{stats.gamesCompleted}</dd></div>
              <div><dt>Best</dt><dd>{stats.bestMatch}%</dd></div>
              <div><dt>Rank today</dt><dd>{rank ? `${ordinal(rank)} of ${players}` : '–'}</dd></div>
            </dl>
          ) : (
            <p className="notice">
              {props.tutorial ? 'Practice puzzle, not ranked or saved.' : 'Practice result, not ranked.'}
              {!props.loggedIn && <button className="btn small" onClick={() => showLoginPrompt()}>Log in to keep streaks</button>}
            </p>
          )}
          {result.hints > 0 && (
            <p className="fine" data-testid="hints-note">Hints used: tier {result.hints} of 3, marked on your result.</p>
          )}
          <div className="row actions">
            {props.tutorial && <button className="btn primary" onClick={props.onDone}>Play today’s puzzle</button>}
            <button className={props.tutorial ? 'btn' : 'btn primary'} onClick={() => void copy()}>Copy result</button>
            {official && (
              <button className="btn" disabled={commented} onClick={() => { setError(null); setDialog('comment'); }}>
                {commented ? 'Shared ✓' : 'Comment as me…'}
              </button>
            )}
            <button className="btn ghost" onClick={props.onExperiment}>{official ? 'Try again for a better score' : 'Keep experimenting'}</button>
          </div>
          {official && stats.currentStreak > 0 && (
            <button className="link" disabled={busy} onClick={() => void run(async () => showToast(`Flair set: ${(await api.flair()).text}`))}>
              Wear my streak as my user flair here
            </button>
          )}
          {error && !dialog && <p className="error" role="alert">{error}</p>}
          {!props.tutorial && <Leaderboard />}
          <section className="tomorrow">
            <h2>Tomorrow’s scraps</h2>
            <ul className="scraps">
              {tomorrow.map((id) => <li key={id}><ObjectIcon id={id} /><span>{OBJECTS[id].name}</span></li>)}
            </ul>
            <p className="fine">New shadow at 00:00 UTC.</p>
          </section>
          {props.loggedIn && <button className="link subtle" onClick={() => setDialog('forget')}>Delete my game data</button>}
        </div>
      )}
      {dialog === 'comment' && (
        <Dialog title="Post as you?" onClose={() => !busy && setDialog(null)}>
          <p>This posts a public comment <strong>under your username</strong>, as a reply in the pinned scores thread:</p>
          <pre className="preview">{plain}</pre>
          <p className="fine">You can delete it on Reddit at any time. While this app is awaiting Reddit’s approval, the comment may appear under the app’s account instead.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn ghost" disabled={busy} onClick={() => setDialog(null)}>Cancel</button>
            <button className="btn primary" disabled={busy} onClick={comment}>{busy ? 'Posting…' : 'Post my comment'}</button>
          </div>
        </Dialog>
      )}
      {dialog === 'copy' && (
        <Dialog title="Copy your result" onClose={() => setDialog(null)}>
          <p className="fine">Automatic copy is blocked here. Select the text below.</p>
          <textarea readOnly rows={8} value={plain} onFocus={(e) => e.target.select()} />
          <button className="btn primary" onClick={() => setDialog(null)}>Done</button>
        </Dialog>
      )}
      {dialog === 'forget' && (
        <Dialog title="Delete your game data?" onClose={() => !busy && setDialog(null)}>
          <p>Removes your results, streaks and leaderboard places in this community. Comments you posted stay on Reddit until you delete them there.</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn ghost" disabled={busy} onClick={() => setDialog(null)}>Cancel</button>
            <button className="btn primary" disabled={busy} onClick={() => void run(async () => { await api.forgetMe(); setDialog(null); showToast('Your game data was deleted'); props.onForgotten(); })}>Delete</button>
          </div>
        </Dialog>
      )}
    </main>
  );
};
