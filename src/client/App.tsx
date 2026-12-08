import { useCallback, useEffect, useState } from 'react';
import type { Challenge, DailyResponse, Result } from '../shared/api';
import { dayNumber } from '../shared/game-engine/puzzle';
import { starsFor } from '../shared/game-engine/scoring';
import { OBJECTS } from '../shared/game-engine/objects';
import { sculptureName } from '../shared/names';
import { formatDuration } from '../shared/duration';
import { Backdrop3D } from './components/Backdrop3D';
import { Logo } from './components/Logo';
import { api, RequestError } from './game/api';
import { Intro } from './screens/Intro';
import { Results } from './screens/Results';
import { Workshop, type LockIn } from './screens/Workshop';

type View =
  | { name: 'intro' }
  | { name: 'play' }
  | { name: 'results'; result: Result; official: boolean; animate: boolean; note?: string | undefined };

const practiceResult = (challenge: Challenge, e: LockIn): Result => ({
  date: challenge.date, hints: e.hints, match: e.match, moves: e.moves, completedAt: Date.now(), durationMs: e.durationMs,
  placements: e.placements, adjective: e.adjective, noun: e.noun, commented: false,
  shareText: [
    `Junk Shadow ${challenge.number > 0 ? `#${dayNumber(challenge.date)} · ` : ''}${challenge.title} (practice)`,
    `${e.match}% match ${'★'.repeat(starsFor(e.match))} in ${e.moves} moves${` · ⏱ ${formatDuration(e.durationMs)}`}${e.hints ? ` · used hints (${e.hints}/3)` : ' · no hints'}`,
    `I call it “${sculptureName(e.adjective, e.noun)}”`,
    `Scraps: ${e.placements.map((p) => OBJECTS[p.id].name.toLowerCase()).join(', ')}`,
  ].join('\n\n'),
});

export const App = () => {
  const [daily, setDaily] = useState<DailyResponse | null>(null);
  const [view, setView] = useState<View>({ name: 'intro' });
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** The always-the-same easy puzzle for learning the controls. Never ranked. */
  const [tutorial, setTutorial] = useState<Challenge | null>(null);
  /** The ranked clock's head start, from the server: non-zero when the player is coming back to a game in progress. */
  const [startElapsed, setStartElapsed] = useState(0);

  const load = useCallback(async () => {
    try {
      const data = await api.daily();
      setDaily(data);
      setFailure(null);
      // A returning player goes straight to their result.
      setView(data.player.result
        ? { name: 'results', result: data.player.result, official: true, animate: false }
        : { name: 'intro' });
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not open the workshop.');
    }
  }, []);

  useEffect(() => {
    // Loading on mount; state is only set after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (failure) {
    return (
      <main className="center-screen">
        <Backdrop3D />
        <Logo />
        <p role="alert">{failure}</p>
        <button className="btn primary" onClick={() => { setFailure(null); void load(); }}>Retry</button>
      </main>
    );
  }
  if (!daily) {
    return (
      <main className="center-screen" aria-busy="true">
        <Backdrop3D />
        <Logo />
        <p className="loading">Warming the lamp…</p>
      </main>
    );
  }

  const { player } = daily;
  const challenge = tutorial ?? daily.challenge;
  const practice = tutorial !== null || !challenge.ranked || !player.username;

  /** Starts (or resumes) the server's clock for a ranked game. If it cannot be reached the game still plays, untimed on the board. */
  const startRanked = async () => {
    setTutorial(null);
    let elapsed = 0;
    if (!practice && daily.challenge.ranked && player.username && !player.result) {
      try {
        elapsed = (await api.start(daily.challenge.challengeId)).elapsedMs;
      } catch {
        elapsed = 0;
      }
    }
    setStartElapsed(elapsed);
    setView({ name: 'play' });
  };

  const startPractice = async () => {
    try {
      setTutorial((await api.practice()).challenge);
      setView({ name: 'play' });
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Could not open the practice bench.');
    }
  };

  const lockIn = async (entry: LockIn) => {
    setSubmitError(null);
    if (practice) {
      setView({ name: 'results', result: practiceResult(challenge, entry), official: false, animate: true });
      return;
    }
    setBusy(true);
    try {
      const response = await api.submit({
        challengeId: challenge.challengeId, placements: entry.placements,
        moves: entry.moves, adjective: entry.adjective, noun: entry.noun, hints: entry.hints,
      });
      const before = player.result?.match ?? null;
      const kept = before !== null && entry.match <= before;
      setDaily({
        ...daily, players: response.players,
        player: { ...player, result: response.result, stats: response.stats, rank: response.rank },
      });
      setView({
        name: 'results', result: response.result, official: true, animate: !kept,
        note: before === null ? undefined
          : kept ? `That try scored ${entry.match}%, so your best of ${before}% stays.`
          : `New best: ${entry.match}% (was ${before}%).`,
      });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not lock in. Your arrangement is saved.');
      if (e instanceof RequestError && e.code === 'challenge_closed') {
        setDaily({ ...daily, challenge: { ...daily.challenge, ranked: false } });
      }
    } finally {
      setBusy(false);
    }
  };

  if (view.name === 'intro') {
    return <Intro daily={daily} onStart={() => void startRanked()} onPractice={() => void startPractice()} />;
  }
  if (view.name === 'play') {
    return (
      <Workshop
        key={challenge.challengeId}
        challenge={challenge} practice={practice} best={practice ? null : player.result?.match ?? null} elapsedMs={practice ? 0 : startElapsed} busy={busy} error={submitError}
        onLockIn={(e) => void lockIn(e)}
        onLeave={() => {
          setTutorial(null);
          setView(player.result
            ? { name: 'results', result: player.result, official: true, animate: false }
            : { name: 'intro' });
        }}
      />
    );
  }
  return (
    <Results
      key={`${view.result.completedAt}`}
      challenge={challenge} result={view.result} official={view.official} loggedIn={player.username !== null}
      stats={player.stats} rank={player.rank} players={daily.players} tomorrow={daily.tomorrow}
      tutorial={tutorial !== null}
      onDone={() => { setTutorial(null); setView(player.result ? { name: 'results', result: player.result, official: true, animate: false } : { name: 'intro' }); }}
      animate={view.animate} note={view.note}
      onExperiment={() => setView({ name: 'play' })}
      onForgotten={() => void load()}
    />
  );
};
