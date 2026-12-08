import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import type { Challenge } from '../../shared/api';
import { decodeMask } from '../../shared/game-engine/masks';
import { OBJECTS } from '../../shared/game-engine/objects';
import { anchorFor, centerOf } from '../../shared/game-engine/projection';
import { scorePlacements, shadowMask } from '../../shared/game-engine/puzzle';
import { SCORE_SIZE } from '../../shared/game-engine/rasterizer';
import { feedbackFor } from '../../shared/game-engine/scoring';
import { clamp, LIMITS } from '../../shared/game-engine/transforms';
import type { Mask, ObjectId, Placement, Transform } from '../../shared/game-engine/types';
import { parsePlacement } from '../../shared/validation';
import { ADJECTIVES, NOUNS, sculptureName } from '../../shared/names';
import { Coach, STEPS } from '../components/Coach';
import { Dialog } from '../components/Dialog';
import { ObjectIcon } from '../components/ObjectArt';
import { ReferenceMark } from '../components/ReferenceMark';
import { Silhouette } from '../components/Silhouette';
import { ShadowWall } from '../components/ShadowWall';
import { Table } from '../components/Table';
import { api } from '../game/api';
import type { Misses } from '../game/draw';
import { setSound, sfx, soundOn } from '../game/sound';
import { recall, remember } from '../game/storage';
import { useArrangement } from '../hooks/useArrangement';
import { useStopwatch } from '../hooks/useStopwatch';
import { formatDuration } from '../../shared/duration';

export type LockIn = {
  placements: Placement[]; moves: number; match: number; adjective: number; noun: number; hints: number;
  /** Elapsed play time as the browser saw it. Only used for practice; ranked time is measured by the server. */
  durationMs: number;
};

type Props = {
  challenge: Challenge;
  practice: boolean;
  /** The player's best match so far today, or null if they have not locked in yet. */
  best: number | null;
  /** How long the clock has already been running (from the server for a ranked day, 0 otherwise). */
  elapsedMs: number;
  busy: boolean;
  error: string | null;
  onLockIn(entry: LockIn): void;
  onLeave(): void;
};

const random = (n: number) => Math.floor(Math.random() * n);
const snapTo = (v: number) => (((Math.round(v / 15) * 15) % 360) + 360) % 360;

/** How much a scrap is helping, judged by what the match would be without it. */
const standing = (delta: number) => (delta >= 2 ? 'helping' : delta <= -1 ? 'in the way' : 'idle');

const Burst = () => {
  useEffect(() => {
    sfx.win();
  }, []);
  return (
    <div className="burst" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => <i key={i} />)}
    </div>
  );
};

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">{children}</svg>
);

export const Workshop = ({ challenge, practice, best, elapsedMs, busy, error, onLockIn, onLeave }: Props) => {
  const clock = useStopwatch(elapsedMs);
  const [timerOn, setTimerOn] = useState(() => recall('timer') !== false);
  const { placements, history, moves, begin, change, undo, resetAll, resetOne } = useArrangement(challenge);
  const [selected, setSelected] = useState<number | null>(null);
  const [dialog, setDialog] = useState<'confirm' | 'target' | 'reset' | 'hints' | null>(null);
  const [locked, setLocked] = useState<ReadonlySet<number>>(new Set());
  const [snap, setSnap] = useState(false);
  const [fine, setFine] = useState(false);
  const [menu, setMenu] = useState(false);
  // Turn and tip are on by default; players can switch them off in Options.
  const [advanced, setAdvanced] = useState(() => recall('advanced') !== false);
  const [sound, setSoundOn] = useState(soundOn);
  const [level, setLevel] = useState(() => {
    const saved = recall(`hints:${challenge.challengeId}`);
    return typeof saved === 'number' && saved >= 0 && saved <= 3 ? saved : 0;
  });
  const [misses, setMisses] = useState(false);
  const [ghost, setGhost] = useState<Placement | null>(() => parsePlacement(recall(`ghost:${challenge.challengeId}`)));
  const [peekId, setPeekId] = useState<ObjectId>(() => challenge.objects[0] ?? 'teapot');
  const [guide, setGuide] = useState(() => {
    const saved = recall(`guide:${challenge.challengeId}`);
    // On by default for everyone; switch it off for a harder game.
    return typeof saved === 'boolean' ? saved : true;
  });
  const [targets, setTargets] = useState<Partial<Record<ObjectId, Placement>>>({});
  const [guideError, setGuideError] = useState<string | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [peekError, setPeekError] = useState<string | null>(null);
  const [coach, setCoach] = useState(() => (recall('coached') ? STEPS.length : 0));
  const [name, setName] = useState(() => ({ adjective: random(ADJECTIVES.length), noun: random(NOUNS.length) }));

  const target = useMemo(() => decodeMask(challenge.target, SCORE_SIZE), [challenge.target]);
  const match = useMemo(() => scorePlacements(placements, target), [placements, target]);
  const raise = (to: number) => {
    setLevel((l) => {
      const next = Math.max(l, to);
      remember(`hints:${challenge.challengeId}`, next);
      return next;
    });
  };
  const standings = useMemo(
    () => (level < 1 ? null : placements.map((_, i) => standing(match - scorePlacements(placements.filter((__, j) => j !== i), target)))),
    [level, placements, target, match],
  );
  const missMasks = useMemo<Misses | null>(() => {
    if (level < 2 || !misses) return null;
    const mine = shadowMask(placements, SCORE_SIZE);
    const over: Mask = { size: SCORE_SIZE, data: new Uint8Array(SCORE_SIZE * SCORE_SIZE) };
    const under: Mask = { size: SCORE_SIZE, data: new Uint8Array(SCORE_SIZE * SCORE_SIZE) };
    for (let i = 0; i < mine.data.length; i++) {
      const a = mine.data[i] ?? 0;
      const b = target.data[i] ?? 0;
      over.data[i] = a && !b ? 1 : 0;
      under.data[i] = b && !a ? 1 : 0;
    }
    return { over, under };
  }, [level, misses, placements, target]);
  const message = match < 20 ? 'Warming up. Try the biggest scrap first.' : feedbackFor(match);
  const tier = match >= 95 ? 'perfect' : match >= 80 ? 'high' : match >= 60 ? 'mid' : 'low';
  const lastTier = useRef(tier);
  useEffect(() => {
    // A short buzz when the shadow gets close (phones only; silently ignored elsewhere).
    if (lastTier.current !== tier && (tier === 'high' || tier === 'perfect')) {
      if (tier === 'high') sfx.close();
      try { navigator.vibrate?.(tier === 'perfect' ? [30, 40, 30] : 25); } catch { /* unsupported */ }
    }
    lastTier.current = tier;
  }, [tier]);
  const current = selected === null ? undefined : placements[selected];

  const advance = (to: number) => {
    setCoach(to);
    if (to >= STEPS.length) remember('coached', true);
  };

  const choose = (index: number | null) => {
    if (index !== null && index !== selected) sfx.pick();
    setSelected(index);
  };

  const apply = (index: number, requested: Partial<Transform>) => {
    if (locked.has(index)) return;
    let patch = requested;
    if (snap) {
      // Angles land on 15° notches, with a tick each time one is crossed.
      patch = { ...requested };
      const before = placements[index];
      for (const key of ['rotation', 'yaw', 'pitch'] as const) {
        const wanted = requested[key];
        if (wanted === undefined) continue;
        const notch = snapTo(wanted);
        patch[key] = notch;
        if (before && before[key] !== notch) sfx.tick();
      }
    }
    change(index, patch);
    // The coach moves on when the player does the thing it asked for.
    if (coach === 0 && (patch.x !== undefined || patch.y !== undefined)) advance(1);
    else if (coach === 1 && patch.depth !== undefined) advance(2);
    else if (coach === 2 && (patch.rotation !== undefined || patch.yaw !== undefined || patch.pitch !== undefined)) advance(3);
  };

  const latest = useRef({ placements, selected });
  useEffect(() => {
    latest.current = { placements, selected };
  });
  const hold = useRef(0);
  useEffect(() => () => cancelAnimationFrame(hold.current), []);

  /** Press and hold to zoom the chosen piece toward (+) or away from (-) the lamp, smoothly. */
  const startZoom = (e: PointerEvent<HTMLButtonElement>) => {
    const direction = e.currentTarget.dataset.dir === 'out' ? -1 : 1;
    const { placements: list, selected: at } = latest.current;
    const piece = at === null ? undefined : list[at];
    if (at === null || !piece) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    begin();
    let position = piece.depth;
    let last = performance.now();
    cancelAnimationFrame(hold.current);
    const tick = (now: number) => {
      const target = latest.current.placements[at];
      if (!target) return;
      position = clamp(position + direction * ((now - last) / 1000) * 38, LIMITS.minDepth, LIMITS.maxDepth);
      last = now;
      const depth = Math.round(position * 10) / 10;
      if (depth !== target.depth) apply(at, { depth, ...anchorFor(centerOf(target), depth) });
      hold.current = requestAnimationFrame(tick);
    };
    hold.current = requestAnimationFrame(tick);
  };
  const stopZoom = () => cancelAnimationFrame(hold.current);

  const toggleLock = () => {
    if (selected === null) return;
    const next = new Set(locked);
    if (next.has(selected)) next.delete(selected);
    else next.add(selected);
    setLocked(next);
    if (next.has(selected)) sfx.lock();
    else sfx.unlock();
  };

  const resetPiece = () => {
    if (selected === null || locked.has(selected)) return;
    resetOne(selected);
    sfx.unlock();
  };

  const peek = async () => {
    setPeeking(true);
    setPeekError(null);
    try {
      const { placement } = await api.ghost({ challengeId: challenge.challengeId, piece: peekId });
      const safe = parsePlacement(placement);
      if (safe) {
        setGhost(safe);
        remember(`ghost:${challenge.challengeId}`, safe);
        raise(3);
        setDialog(null);
      } else setPeekError('The peek came back garbled. Try again.');
    } catch (e) {
      setPeekError(e instanceof Error ? e.message : 'Could not peek right now.');
    } finally {
      setPeeking(false);
    }
  };

  const toggleGuide = () => {
    setGuide(!guide);
    remember(`guide:${challenge.challengeId}`, !guide);
    sfx.pick();
  };
  const guideFor = current?.id;
  useEffect(() => {
    if (!guide || !guideFor || targets[guideFor]) return undefined;
    let live = true;
    api.guide({ challengeId: challenge.challengeId, piece: guideFor })
      .then(({ placement }) => {
        const safe = parsePlacement(placement);
        if (live && safe) {
          setTargets((t) => ({ ...t, [guideFor]: safe }));
          setGuideError(null);
        }
      })
      .catch((e: unknown) => {
        if (live) setGuideError(e instanceof Error ? e.message : 'Could not load the guide.');
      });
    return () => { live = false; };
  }, [guide, guideFor, targets, challenge.challengeId]);

  const nudge = (patch: Partial<Transform>) => {
    if (selected === null) return;
    begin();
    apply(selected, patch);
  };

  /** Moves the object itself (not its shadow) by a step on the workbench. */
  const moveObject = (dx: number, dy: number) => {
    if (!current) return;
    const at = centerOf(current);
    nudge({ ...anchorFor({ x: at.x + dx, y: at.y + dy }, current.depth) });
  };

  /** Resizes (moves toward the lamp) while the object stays where it is on the bench. */
  const setDepth = (value: number) => {
    if (selected === null || !current) return;
    const depth = clamp(value, LIMITS.minDepth, LIMITS.maxDepth);
    apply(selected, { depth, ...anchorFor(centerOf(current), depth) });
  };

  const onKey = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    const index = Number(key) - 1;
    const step = e.shiftKey ? 5 : 1;
    if (index >= 0 && index < placements.length) choose(index);
    else if (key === 'z') undo();
    else if (key === 'escape') { if (menu) setMenu(false); else setSelected(null); }
    else if (key === 'l' && current) toggleLock();
    else if (key === 'x' && current) resetPiece();
    else if (current) {
      if (key === 'arrowleft') moveObject(-step, 0);
      else if (key === 'arrowright') moveObject(step, 0);
      else if (key === 'arrowup') moveObject(0, -step);
      else if (key === 'arrowdown') moveObject(0, step);
      else if (key === 'q') nudge({ rotation: current.rotation - step * 3 });
      else if (key === 'e') nudge({ rotation: current.rotation + step * 3 });
      else if (key === 'w') { begin(); setDepth(current.depth + step * 3); }
      else if (key === 's') { begin(); setDepth(current.depth - step * 3); }
      else if (key === 'a') nudge({ yaw: current.yaw - step * 5 });
      else if (key === 'd') nudge({ yaw: current.yaw + step * 5 });
      else if (key === 'r') nudge({ pitch: current.pitch - step * 5 });
      else if (key === 't') nudge({ pitch: current.pitch + step * 5 });
      else if (key === 'f') nudge({ yaw: current.yaw + 180 });
      else return;
    } else return;
    e.preventDefault();
  };

  return (
    <main className="workshop" data-tier={tier}>
      <section className="compare" aria-label="Your shadow and the reference">
        <div className="pane">
          <div className="frame fill">
            <ShadowWall placements={placements} selected={selected} match={match} misses={missMasks} />
          </div>
          <span className="panel-tag">Shadow wall</span>
        </div>
        <button className="pane ref" onClick={() => setDialog('target')} aria-label={`Enlarge the reference: ${challenge.title}`}>
          <div className="frame fill poster-bg">
            <Silhouette art={challenge.targetArt} label="" />
            <ReferenceMark placement={current ?? null} target={guide && guideFor ? targets[guideFor] ?? null : null} />
          </div>
          <span className="panel-tag">Reference</span>
        </button>
      </section>

      <div className="meter" data-tier={tier}>
        <output aria-label="Match percentage" data-testid="match">{match}<i>%</i></output>
        <span aria-live="polite">{message}</span>
        {timerOn && <time className="timer" aria-label={`Time ${formatDuration(clock.elapsed)}`}>{formatDuration(clock.elapsed)}</time>}
        <div className="track"><div style={{ width: `${match}%` }} /></div>
      </div>

      <div className="stage">
        <div className="frame fit">
          <Table placements={placements} selected={selected} onSelect={choose} onBegin={begin} onChange={apply} onKey={onKey} locked={locked} ghost={ghost} fine={fine} advanced={advanced} />
          <span className="panel-tag">Workbench</span>
          <div className="zoom" aria-label="Zoom the selected piece">
            <button
              aria-label="Zoom in" data-dir="in" disabled={selected === null}
              onPointerDown={startZoom} onPointerUp={stopZoom} onPointerCancel={stopZoom} onLostPointerCapture={stopZoom}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDepth((current?.depth ?? 0) + 3); } }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" /></svg>
            </button>
            <button
              aria-label="Zoom out" data-dir="out" disabled={selected === null}
              onPointerDown={startZoom} onPointerUp={stopZoom} onPointerCancel={stopZoom} onLostPointerCapture={stopZoom}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDepth((current?.depth ?? 0) - 3); } }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M7.5 10.5h6" /></svg>
            </button>
          </div>
          <div className="options">
            <button className="options-toggle" aria-expanded={menu} aria-controls="options-panel" onClick={() => setMenu(!menu)}>
              <Icon><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></Icon>
              <span>Options</span>
            </button>
            {menu && (
              <div id="options-panel" className="options-panel" role="group" aria-label="Piece and play options">
                <button aria-pressed={guide} onClick={toggleGuide}>
                  <Icon><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3" /></Icon>
                  <span>Guide<small>show where it belongs</small></span><i>{guide ? 'On' : 'Off'}</i>
                </button>
                <button aria-pressed={advanced} onClick={() => { setAdvanced(!advanced); remember('advanced', !advanced); sfx.pick(); }}>
                  <Icon><path d="M4 12h16M12 4v16M7 7l10 10" /></Icon>
                  <span>Turn/tip<small>3D handles</small></span><i>{advanced ? 'On' : 'Off'}</i>
                </button>
                <button aria-pressed={snap} onClick={() => { setSnap(!snap); sfx.pick(); }}>
                  <Icon><path d="M12 4v4M12 16v4M4 12h4M16 12h4" /><circle cx="12" cy="12" r="2" /></Icon>
                  <span>Snap 15°<small>angle steps</small></span><i>{snap ? 'On' : 'Off'}</i>
                </button>
                <button aria-pressed={fine} onClick={() => { setFine(!fine); sfx.pick(); }}>
                  <Icon><circle cx="12" cy="12" r="3" /><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /></Icon>
                  <span>Fine<small>slower drags</small></span><i>{fine ? 'On' : 'Off'}</i>
                </button>
                <button aria-pressed={timerOn} onClick={() => { setTimerOn(!timerOn); remember('timer', !timerOn); sfx.pick(); }}>
                  <Icon><circle cx="12" cy="13" r="7" /><path d="M12 9v4l2.5 2M9.5 3h5" /></Icon>
                  <span>Timer<small>show the clock</small></span><i>{timerOn ? 'On' : 'Off'}</i>
                </button>
                <button aria-pressed={sound} onClick={() => { setSound(!sound); setSoundOn(!sound); }}>
                  <Icon>{sound
                    ? <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16 9a4 4 0 0 1 0 6" /></>
                    : <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" /></>}</Icon>
                  <span>Sound</span><i>{sound ? 'On' : 'Off'}</i>
                </button>
                <hr />
                <button aria-pressed={selected !== null && locked.has(selected)} disabled={selected === null} onClick={toggleLock} title="Lock piece (L)">
                  <Icon><rect x="5" y="11" width="14" height="9" rx="2" /><path d={selected !== null && locked.has(selected) ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V8a4 4 0 0 1 7.6-1.7'} /></Icon>
                  <span>{selected !== null && locked.has(selected) ? 'Unlock' : 'Lock'}<small>pin piece in place</small></span>
                </button>
                <button disabled={selected === null || (selected !== null && locked.has(selected))} onClick={resetPiece} title="Reset piece (X)">
                  <Icon><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5" /></Icon>
                  <span>Reset<small>piece to start</small></span>
                </button>
              </div>
            )}
          </div>
          {current && selected !== null && (
            <p className="readout" aria-live="off">
              <b>{OBJECTS[current.id].name} · </b>
              {locked.has(selected)
                ? 'Locked in place'
                : `Spin ${Math.round(current.rotation)}°${advanced ? ` · Turn ${Math.round(current.yaw)}° · Tip ${Math.round(current.pitch)}°` : ''}`}
            </p>
          )}
          {guideError && guide && <p className="readout error" role="alert">{guideError}</p>}
          {tier === 'perfect' && <Burst />}
        </div>
      </div>

      <section className="bench" aria-label="Controls">
        {coach < STEPS.length && <Coach step={coach} onNext={() => advance(coach + 1)} onSkip={() => advance(STEPS.length)} />}
        <div className="tray" role="group" aria-label="Scraps">
          {placements.map((p, i) => (
            <button key={p.id} className="scrap" aria-label={OBJECTS[p.id].name} aria-pressed={selected === i} data-help={standings?.[i]} onClick={() => choose(selected === i ? null : i)}>
              <ObjectIcon id={p.id} />
              <span>{OBJECTS[p.id].name}</span>
              {standings && <em>{standings[i] === 'helping' ? '✓ ' : standings[i] === 'in the way' ? '✕ ' : ''}{standings[i]}</em>}
            </button>
          ))}
        </div>

        <div className="row tools">
          <button className="btn ghost" onClick={undo} disabled={history.length === 0}>Undo</button>
          <button className="btn ghost" onClick={() => setDialog('reset')}>Reset</button>
          <button className="btn ghost" onClick={() => setDialog('hints')}>Hint{level > 0 ? ` ${level}` : ''}</button>
          <button className="btn primary lock" onClick={() => setDialog('confirm')}>Lock it in</button>
        </div>
        <button className="link" onClick={onLeave}>Back</button>
      </section>

      {dialog === 'target' && (
        <Dialog title={`Target: ${challenge.title}`} onClose={() => setDialog(null)}>
          <div className="poster"><Silhouette art={challenge.targetArt} label={challenge.title} /></div>
          <button className="btn primary" onClick={() => setDialog(null)}>Back to the wall</button>
        </Dialog>
      )}
      {dialog === 'hints' && (
        <Dialog title="Hints" onClose={() => setDialog(null)}>
          <p><strong>Free clue:</strong> {challenge.hint}</p>
          <p className="fine">The three helps below are marked on your result{practice ? '' : ' and the leaderboard'}. Pick only what you need.</p>
          <div className="hints">
            <section>
              <h3>1 · Which scrap is off?</h3>
              {level >= 1 ? <p className="fine">Each scrap now says helping, idle or in the way. Check the tray.</p>
                : <button className="btn small" onClick={() => { raise(1); setDialog(null); }}>Show me</button>}
            </section>
            <section>
              <h3>2 · Show the misses</h3>
              <p className="fine">Orange stripes: shadow outside the shape. Blue dots: shape not covered yet.</p>
              <button className="btn small" aria-pressed={misses && level >= 2} onClick={() => { raise(2); setMisses(!misses); setDialog(null); }}>
                {misses && level >= 2 ? 'Hide overlay' : 'Show overlay'}
              </button>
            </section>
            <section>
              <h3>3 · Ghost one scrap</h3>
              <p className="fine">Faintly shows where one scrap belongs.{practice ? '' : ' One peek per ranked day.'}</p>
              <div className="row">
                <select aria-label="Scrap to peek at" value={peekId} onChange={(e) => setPeekId(challenge.objects.find((id) => id === e.target.value) ?? peekId)}>
                  {challenge.objects.map((id) => <option key={id} value={id}>{OBJECTS[id].name}</option>)}
                </select>
                <button className="btn small" disabled={peeking} onClick={() => void peek()}>{peeking ? 'Peeking…' : ghost ? 'Peek again' : 'Peek'}</button>
              </div>
              {ghost && <button className="link" onClick={() => { setGhost(null); remember(`ghost:${challenge.challengeId}`, null); setDialog(null); }}>Hide the ghost</button>}
              {peekError && <p className="error" role="alert">{peekError}</p>}
            </section>
          </div>
          <button className="btn primary" onClick={() => setDialog(null)}>Back to the workbench</button>
        </Dialog>
      )}
      {dialog === 'reset' && (
        <Dialog title="Scatter the scraps?" onClose={() => setDialog(null)}>
          <p>All five return to their starting spots. Undo brings your arrangement back.</p>
          <div className="row">
            <button className="btn ghost" onClick={() => setDialog(null)}>Keep working</button>
            <button className="btn primary" onClick={() => { resetAll(); setDialog(null); }}>Reset all</button>
          </div>
        </Dialog>
      )}
      {dialog === 'confirm' && (
        <Dialog title={`Lock in ${match}%?`} onClose={() => !busy && setDialog(null)}>
          <p>{practice ? 'This is a practice run, so it will not be ranked.' : best === null ? 'This is your first ranked result for today.' : `Your best today is ${best}%. This try replaces it only if it scores higher.`} Time so far: {formatDuration(clock.elapsed)}.</p>
          <p className="fine">Name your sculpture:</p>
          <div className="row names">
            <select aria-label="First word" value={name.adjective} onChange={(e) => setName({ ...name, adjective: Number(e.target.value) })}>
              {ADJECTIVES.map((w, i) => <option key={w} value={i}>{w}</option>)}
            </select>
            <select aria-label="Second word" value={name.noun} onChange={(e) => setName({ ...name, noun: Number(e.target.value) })}>
              {NOUNS.map((w, i) => <option key={w} value={i}>{w}</option>)}
            </select>
          </div>
          <p className="name-preview">{sculptureName(name.adjective, name.noun)}</p>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn ghost" disabled={busy} onClick={() => setDialog(null)}>Keep tweaking</button>
            <button className="btn primary" disabled={busy} onClick={() => onLockIn({ placements, moves, match, hints: level, durationMs: clock.now(), ...name })}>
              {busy ? 'Locking in…' : error ? 'Try again' : 'Reveal it'}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
};
