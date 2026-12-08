import { useEffect, useRef } from 'react';
import { decodeMask } from '../../shared/game-engine/masks';
import { SCORE_SIZE } from '../../shared/game-engine/rasterizer';
import { maskBitmap } from '../game/draw';

const ART_SIZE = SCORE_SIZE * 2;

/** The target shape, drawn from the server's mask (never from the solution). */
export const Silhouette = ({ art, label }: { art: string; label: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, ART_SIZE, ART_SIZE);
    ctx.drawImage(maskBitmap(decodeMask(art, ART_SIZE), [23, 19, 16, 255]), 0, 0);
  }, [art]);
  return <canvas ref={ref} width={ART_SIZE} height={ART_SIZE} className="silhouette" role="img" aria-label={label} />;
};
