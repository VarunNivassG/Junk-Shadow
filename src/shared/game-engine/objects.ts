import { annulus, arcPoints, capsule, ellipse, poly, pt, rect } from './geometry';
import type { Component, Detail, JunkObject, ObjectId, Ring } from './types';

const line = (color: string, width: number, ...xy: [number, number][]): Detail => ({
  color, width, points: xy.map(([x, y]) => pt(x, y)),
});
const curve = (color: string, width: number, points: Ring): Detail => ({ color, width, points });

const LIGHT_INK = 'rgba(255,248,232,0.65)';
const DARK_INK = 'rgba(30,24,18,0.45)';

/** Solids, not cut-outs: how thick each piece is, in local units (a piece is about 20 across). */
const THICKNESS: Record<ObjectId, number> = {
  fork: 1.6, boot: 7, teapot: 10, comb: 1.8, wrench: 2.2, key: 1.6,
  spoon: 2.4, whisk: 4, mug: 8, umbrella: 3, scissors: 1.6, hammer: 4.5,
};

const make = (
  id: ObjectId, name: string, color: string, shade: string,
  components: Component[], details: Detail[],
): JunkObject => ({ id, name, color, shade, thickness: THICKNESS[id], components, details });

export const OBJECTS: Record<ObjectId, JunkObject> = {
  fork: make('fork', 'Fork', '#c9ccc4', '#7f857d', [
    capsule(0, 9, 0, 1, 2.4),
    poly([-1.1, 2], [-3.4, -2], [-3.4, -3.4], [3.4, -3.4], [3.4, -2], [1.1, 2]),
    rect(-3.4, -10, -2.3, -3), rect(-1.5, -10, -0.4, -3), rect(0.4, -10, 1.5, -3), rect(2.3, -10, 3.4, -3),
  ], [line(LIGHT_INK, 0.5, [-0.4, 3], [-0.4, 8.5]), line(DARK_INK, 0.35, [-2.4, -2.6], [2.4, -2.6])]),

  boot: make('boot', 'Boot', '#9a5b38', '#5e3520', [
    poly([-6, -10], [1.5, -10], [1, -3], [2.5, 0.5], [7, 2], [9.6, 4], [10, 7], [-6.5, 7], [-5.6, 0]),
    rect(-6.8, 7, -2, 9.6), rect(-2, 7, 10.2, 8.4),
  ], [
    line('#3b2214', 0.9, [-6.5, 7], [10, 7]), line(LIGHT_INK, 0.45, [-1, -7], [1, -6]),
    line(LIGHT_INK, 0.45, [-1.2, -4.6], [0.8, -3.6]), line(LIGHT_INK, 0.45, [-0.8, -2.2], [1.6, -1.2]),
    line(DARK_INK, 0.5, [-6, -8.4], [1.4, -8.4]),
  ]),

  teapot: make('teapot', 'Teapot', '#5f8c8a', '#33575a', [
    ellipse(0, 2, 7, 6),
    poly([-5.5, 0.5], [-8.5, -2.5], [-9.5, -6], [-11.5, -6.2], [-11, -2], [-8.5, 3], [-5.5, 5]),
    annulus(7.4, 1.4, 4.2, 4.4, 2.4, 2.6),
    ellipse(0, -4, 3.8, 1.4), ellipse(0, -6, 1.3, 1.2), rect(-4, 6.5, 4, 8.6),
  ], [
    curve(LIGHT_INK, 0.7, arcPoints(0, 2, 5, 4.2, 190, 250, 8)),
    line(DARK_INK, 0.4, [-3.6, -3.4], [3.6, -3.4]), line('#e8c27a', 0.6, [-6.6, 3.6], [6.6, 3.6]),
  ]),

  comb: make('comb', 'Comb', '#d9783f', '#94461f', [
    poly([-10, -3.2], [-8.5, -4], [8.5, -4], [10, -3.2], [10, 0], [-10, 0]),
    ...Array.from({ length: 10 }, (_, i) => rect(-10 + i * 2.1, -0.2, -8.9 + i * 2.1, 4.4)),
  ], [line(LIGHT_INK, 0.5, [-8, -2.8], [8, -2.8])]),

  wrench: make('wrench', 'Wrench', '#8d99a6', '#4d5864', [
    capsule(-6.5, 0, 5, 0, 2.8),
    [[...arcPoints(7, 0, 4.2, 4.2, 35, 325, 24), pt(7, -1.6), pt(6, 0), pt(7, 1.6)]],
    annulus(-8, 0, 3, 3, 1.3, 1.3),
  ], [line(LIGHT_INK, 0.5, [-5, -0.5], [3.5, -0.5])]),

  key: make('key', 'Key', '#d3a63f', '#8a6620', [
    annulus(-6, 0, 4.6, 4.6, 2.2, 2.2),
    rect(-2, -1.1, 10, 1.1), rect(4.6, 1, 6.4, 4.2), rect(8, 1, 10, 3.4), ellipse(-1.4, 0, 0.9, 2),
  ], [
    curve(LIGHT_INK, 0.5, arcPoints(-6, 0, 3.4, 3.4, 180, 270, 8)),
    line(LIGHT_INK, 0.4, [0, -0.4], [9, -0.4]),
  ]),

  spoon: make('spoon', 'Spoon', '#bfc4c9', '#737b84', [
    ellipse(0, -5.6, 3.7, 4.6), capsule(0, -2, 0, 9, 1.9), ellipse(0, 8.6, 1.7, 2),
  ], [
    curve(DARK_INK, 0.35, arcPoints(0, -5.6, 2.5, 3.4, 0, 360, 24)),
    curve(LIGHT_INK, 0.6, arcPoints(0, -5.6, 2.4, 3.2, 180, 260, 8)),
  ]),

  whisk: make('whisk', 'Whisk', '#aeb6b3', '#5f6966', [
    annulus(0, -4, 4.8, 6.4, 3.9, 5.5), annulus(0, -4, 2.4, 6.4, 1.6, 5.6),
    rect(-0.4, -10.2, 0.4, 1.5), capsule(0, 3.4, 0, 9, 2.8), rect(-1.9, 1.4, 1.9, 3.4),
  ], [
    line('#b8553b', 2, [0, 4.4], [0, 8.8]), line(LIGHT_INK, 0.4, [-0.5, 4.6], [-0.5, 8.4]),
    line(DARK_INK, 0.35, [-1.9, 2.4], [1.9, 2.4]),
  ]),

  mug: make('mug', 'Mug', '#c8584a', '#7f2f28', [
    poly([-6.5, -6.5], [4.5, -6.5], [4.5, 4.8], [3, 6.8], [-5, 6.8], [-6.5, 4.8]),
    annulus(5, -0.4, 4.4, 4.6, 2.3, 2.5),
  ], [
    line(DARK_INK, 0.8, [-6, -5.4], [4, -5.4]), line('#f2d9a8', 1.4, [-6.3, 0.6], [4.3, 0.6]),
    line(LIGHT_INK, 0.6, [-4.8, -3.8], [-4.8, 4]),
  ]),

  umbrella: make('umbrella', 'Umbrella', '#6f5a8c', '#41305a', [
    [[
      ...arcPoints(0, 0, 10, 8.4, 180, 360, 28),
      ...arcPoints(6.67, 0, 3.33, 1.7, 0, -180, 8),
      ...arcPoints(0, 0, 3.34, 1.7, 0, -180, 8),
      ...arcPoints(-6.67, 0, 3.33, 1.7, 0, -180, 8),
    ]],
    rect(-0.55, -9.8, 0.55, 8),
    [[...arcPoints(2, 8, 2.55, 2.55, 0, 180, 12), ...arcPoints(2, 8, 1.45, 1.45, 180, 0, 12)]],
  ], [
    curve(LIGHT_INK, 0.35, arcPoints(0, 0, 6.5, 8.2, 190, 268, 10)),
    curve(DARK_INK, 0.35, arcPoints(0, 0, 3.3, 8.2, 270, 360, 10)),
    line('#c99b62', 1, [0, 1], [0, 8]),
  ]),

  scissors: make('scissors', 'Scissors', '#7c8f6a', '#475638', [
    poly([-0.8, 1.5], [-1.2, -1], [4.4, -11], [5.2, -10.6], [1.6, 0.4], [0.6, 2]),
    poly([0.8, 1.5], [1.2, -1], [-4.4, -11], [-5.2, -10.6], [-1.6, 0.4], [-0.6, 2]),
    capsule(-0.4, 0.6, -3.2, 4.8, 1.7), capsule(0.4, 0.6, 3.2, 4.8, 1.7),
    annulus(-4.3, 7, 3.3, 3.2, 1.7, 1.6), annulus(4.3, 7, 3.3, 3.2, 1.7, 1.6),
  ], [
    line(LIGHT_INK, 0.35, [-3.8, -9], [-0.4, -1.4]), line(LIGHT_INK, 0.35, [3.8, -9], [0.4, -1.4]),
    curve('#3a2f22', 0.9, arcPoints(0, 0.2, 0.25, 0.25, 0, 360, 10)),
  ]),

  hammer: make('hammer', 'Hammer', '#a8763e', '#684520', [
    capsule(0, -5, 0, 10, 2.5),
    rect(-6.4, -9.6, -3.8, -4.4),
    poly([-4, -9], [1.8, -9.2], [5, -8.4], [7.2, -6.4], [7.8, -3.6], [5.4, -5.4], [2, -5], [-4, -5]),
  ], [
    line('#66717c', 3.8, [-5.6, -7], [1.4, -7]), line(LIGHT_INK, 0.45, [-5, -8], [1.4, -8]),
    line('#3b2a1c', 2.3, [0, 4.5], [0, 9.6]),
  ]),
};

export const OBJECT_IDS: readonly ObjectId[] = [
  'fork', 'boot', 'teapot', 'comb', 'wrench', 'key',
  'spoon', 'whisk', 'mug', 'umbrella', 'scissors', 'hammer',
];
