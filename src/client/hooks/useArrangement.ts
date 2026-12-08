import { useCallback, useEffect, useRef, useState } from 'react';
import type { Challenge } from '../../shared/api';
import { normalizeTransform } from '../../shared/game-engine/transforms';
import type { Placement, Transform } from '../../shared/game-engine/types';
import { parsePlacement } from '../../shared/validation';
import { recall, remember } from '../game/storage';

type State = { placements: Placement[]; history: Placement[][]; moves: number };

const fresh = (challenge: Challenge): State => ({
  placements: challenge.start.map((p) => ({ ...p })), history: [], moves: 0,
});

const restore = (challenge: Challenge): State => {
  const saved = recall(challenge.challengeId);
  if (typeof saved === 'object' && saved && 'placements' in saved && 'moves' in saved) {
    const { placements, moves } = saved;
    if (Array.isArray(placements) && typeof moves === 'number') {
      const parsed = placements.map(parsePlacement).filter((p): p is Placement => p !== null);
      if (parsed.length === 5 && challenge.objects.every((id) => parsed.some((p) => p.id === id))) {
        return { placements: parsed, history: [], moves };
      }
    }
  }
  return fresh(challenge);
};

const HISTORY = 60;

export const useArrangement = (challenge: Challenge) => {
  const [state, setState] = useState<State>(() => restore(challenge));
  /** Set at the start of a gesture; the first real change then records one undo step. */
  const armed = useRef(true);

  useEffect(() => {
    const timer = setTimeout(
      () => remember(challenge.challengeId, { placements: state.placements, moves: state.moves }), 250,
    );
    return () => clearTimeout(timer);
  }, [challenge.challengeId, state.placements, state.moves]);

  const begin = useCallback(() => {
    armed.current = true;
  }, []);

  const change = useCallback((index: number, patch: Partial<Transform>) => {
    const record = armed.current;
    armed.current = false;
    setState((s) => {
      const before = s.placements[index];
      if (!before) return s;
      const after = normalizeTransform({ ...before, ...patch });
      const same = after.x === before.x && after.y === before.y && after.depth === before.depth &&
        after.rotation === before.rotation && after.pitch === before.pitch && after.yaw === before.yaw;
      if (same) {
        if (record) armed.current = true;
        return s;
      }
      return {
        placements: s.placements.map((p, i) => (i === index ? after : p)),
        history: record ? [...s.history, s.placements].slice(-HISTORY) : s.history,
        moves: record ? Math.min(9999, s.moves + 1) : s.moves,
      };
    });
  }, []);

  const undo = useCallback(() => {
    armed.current = true;
    setState((s) => {
      const previous = s.history.at(-1);
      return previous ? { ...s, placements: previous, history: s.history.slice(0, -1) } : s;
    });
  }, []);

  const resetAll = useCallback(() => {
    armed.current = true;
    setState((s) => ({
      placements: fresh(challenge).placements,
      history: [...s.history, s.placements].slice(-HISTORY),
      moves: s.moves,
    }));
  }, [challenge]);

  const resetOne = useCallback((index: number) => {
    armed.current = true;
    setState((s) => {
      const start = challenge.start.find((p) => p.id === s.placements[index]?.id);
      if (!start) return s;
      return {
        placements: s.placements.map((p, i) => (i === index ? { ...start } : p)),
        history: [...s.history, s.placements].slice(-HISTORY),
        moves: s.moves,
      };
    });
  }, [challenge]);

  return { ...state, begin, change, undo, resetAll, resetOne };
};
