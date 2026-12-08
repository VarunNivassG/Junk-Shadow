// Per-viewer conveniences only. The server is the record of truth.
export const remember = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(`junk-shadow:${key}`, JSON.stringify(value));
  } catch {
    /* storage may be unavailable */
  }
};

export const recall = (key: string): unknown => {
  try {
    const raw = localStorage.getItem(`junk-shadow:${key}`);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
};
