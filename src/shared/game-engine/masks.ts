import { emptyMask } from './rasterizer';
import type { Mask } from './types';

export const countPixels = (mask: Mask): number => {
  let n = 0;
  for (const v of mask.data) n += v;
  return n;
};

/** Bit-packed, base64. */
export const encodeMask = (mask: Mask): string => {
  const bytes = new Uint8Array(Math.ceil(mask.data.length / 8));
  mask.data.forEach((v, i) => {
    if (v) bytes[i >> 3] = (bytes[i >> 3] ?? 0) | (1 << (i & 7));
  });
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
};

export const decodeMask = (encoded: string, size: number): Mask => {
  const binary = atob(encoded);
  if (binary.length !== Math.ceil((size * size) / 8)) throw new Error('Mask has the wrong size');
  const mask = emptyMask(size);
  for (let i = 0; i < size * size; i++) {
    mask.data[i] = (binary.charCodeAt(i >> 3) >> (i & 7)) & 1;
  }
  return mask;
};
