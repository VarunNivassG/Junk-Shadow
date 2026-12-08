/** Sculpture names come from fixed word lists, so there is no free text to moderate. */
export const ADJECTIVES = [
  'Reluctant', 'Majestic', 'Lopsided', 'Midnight', 'Suspicious', 'Noble',
  'Rusty', 'Dramatic', 'Sleepy', 'Magnificent', 'Haunted', 'Optimistic',
] as const;

export const NOUNS = [
  'Contraption', 'Masterpiece', 'Heap', 'Apparition', 'Experiment', 'Monument',
  'Gizmo', 'Creature', 'Accident', 'Relic', 'Understudy', 'Triumph',
] as const;

export const sculptureName = (adjective: number, noun: number): string =>
  `The ${ADJECTIVES[adjective] ?? ADJECTIVES[0]} ${NOUNS[noun] ?? NOUNS[0]}`;
