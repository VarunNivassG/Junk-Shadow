/** The slice of Devvit Redis this app uses. `redis` from @devvit/web/server satisfies it. */
export type StoreTx = {
  multi(): Promise<unknown>;
  set(key: string, value: string, options?: { expiration?: Date }): Promise<unknown>;
  zAdd(key: string, ...members: { member: string; score: number }[]): Promise<unknown>;
  expire(key: string, seconds: number): Promise<unknown>;
  exec(): Promise<unknown>;
  unwatch(): Promise<unknown>;
};

export type Store = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, options?: { expiration?: Date; nx?: boolean }): Promise<unknown>;
  del(...keys: string[]): Promise<unknown>;
  zRange(
    key: string, start: number, stop: number, options?: { by: 'rank'; reverse?: boolean },
  ): Promise<{ member: string; score: number }[]>;
  zRank(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
  zRem(key: string, members: string[]): Promise<unknown>;
  watch(...keys: string[]): Promise<StoreTx>;
};
