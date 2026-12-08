import { useEffect, useState } from 'react';

/**
 * A running clock that starts `initialMs` in. The ranked start comes from the server, so reloading or leaving and
 * coming back resumes the same clock; practice starts at zero. Updates a few times a second, and only when visible.
 */
export const useStopwatch = (initialMs: number) => {
  const [origin] = useState(() => Date.now() - initialMs);
  const [elapsed, setElapsed] = useState(initialMs);
  useEffect(() => {
    const tick = () => setElapsed(Date.now() - origin);
    const id = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [origin]);
  return { elapsed, now: () => Date.now() - origin };
};
