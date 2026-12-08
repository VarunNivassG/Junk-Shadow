// In-memory Store with optimistic locking. Used by tests and the local preview, never in Reddit.
import type { Store, StoreTx } from './store';

export const createMemoryStore = (): Store => {
  const strings = new Map<string, string>();
  const sets = new Map<string, Map<string, number>>();
  const versions = new Map<string, number>();
  const touch = (key: string) => versions.set(key, (versions.get(key) ?? 0) + 1);

  const write = (key: string, value: string) => {
    strings.set(key, value);
    touch(key);
  };
  const add = (key: string, members: { member: string; score: number }[]) => {
    const set = sets.get(key) ?? new Map<string, number>();
    for (const m of members) set.set(m.member, m.score);
    sets.set(key, set);
    touch(key);
  };
  const sorted = (key: string) =>
    [...(sets.get(key) ?? [])]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => a.score - b.score || a.member.localeCompare(b.member));

  return {
    get: async (key) => strings.get(key),
    set: async (key, value, options) => {
      if (options?.nx && strings.has(key)) return '';
      write(key, value);
      return 'OK';
    },
    del: async (...keys) => {
      for (const key of keys) {
        strings.delete(key);
        sets.delete(key);
        touch(key);
      }
    },
    zRange: async (key, start, stop, options) => {
      const all = sorted(key);
      if (options?.reverse) all.reverse();
      return all.slice(start, stop < 0 ? undefined : stop + 1);
    },
    zRank: async (key, member) => {
      const i = sorted(key).findIndex((m) => m.member === member);
      return i < 0 ? undefined : i;
    },
    zCard: async (key) => sets.get(key)?.size ?? 0,
    zRem: async (key, members) => {
      for (const m of members) sets.get(key)?.delete(m);
      touch(key);
    },
    watch: async (...keys) => {
      const seen = keys.map((k) => [k, versions.get(k) ?? 0] as const);
      const queue: (() => void)[] = [];
      const tx: StoreTx = {
        multi: async () => undefined,
        set: async (key, value) => queue.push(() => write(key, value)),
        zAdd: async (key, ...members) => queue.push(() => add(key, members)),
        expire: async () => undefined,
        exec: async () => {
          if (seen.some(([k, v]) => (versions.get(k) ?? 0) !== v)) return null;
          for (const op of queue) op();
          return queue.map(() => 'OK');
        },
        unwatch: async () => undefined,
      };
      return tx;
    },
  };
};
