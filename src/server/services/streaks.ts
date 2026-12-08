import { addDays } from '../../shared/game-engine/puzzle';
import type { Stats } from '../../shared/api';
import type { ProfileRecord } from '../storage/records';

export const advanceProfile = (
  previous: ProfileRecord | null, date: string, match: number,
): ProfileRecord => {
  // A better replay on the same day raises the best match without counting the day twice.
  if (previous?.dates.includes(date)) return { ...previous, bestMatch: Math.max(previous.bestMatch, match) };
  const continued = previous?.lastPlayed === addDays(date, -1);
  const streak = continued ? previous.currentStreak + 1 : 1;
  const cutoff = addDays(date, -31);
  return {
    v: 1,
    firstPlayed: previous?.firstPlayed ?? date,
    lastPlayed: date,
    currentStreak: streak,
    longestStreak: Math.max(previous?.longestStreak ?? 0, streak),
    gamesCompleted: (previous?.gamesCompleted ?? 0) + 1,
    bestMatch: Math.max(previous?.bestMatch ?? 0, match),
    dates: [...(previous?.dates ?? []).filter((d) => d > cutoff), date],
  };
};

/** A streak is only "current" if the last play was today or yesterday. */
export const statsFor = (profile: ProfileRecord | null, today: string): Stats => ({
  currentStreak: profile && profile.lastPlayed >= addDays(today, -1) ? profile.currentStreak : 0,
  longestStreak: profile?.longestStreak ?? 0,
  gamesCompleted: profile?.gamesCompleted ?? 0,
  bestMatch: profile?.bestMatch ?? 0,
});
