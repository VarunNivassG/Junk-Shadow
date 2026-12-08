import type {
  ApiError, DailyResponse, GhostRequest, GhostResponse, LeaderboardResponse, PracticeResponse, StartResponse, SubmitRequest, SubmitResponse,
} from '../../shared/api';

export class RequestError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const isApiError = (v: unknown): v is ApiError =>
  typeof v === 'object' && v !== null && 'error' in v && 'message' in v;

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(path, { ...init, signal: AbortSignal.timeout(12_000) });
  } catch {
    throw new RequestError('network', 'No connection to the workshop. Check your signal and retry.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    if (isApiError(body)) throw new RequestError(body.error, body.message);
    throw new RequestError('server', 'The workshop lights flickered. Please try again.');
  }
  return body;
};

const post = <T>(path: string, body: unknown = {}) =>
  request<T>(path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });

export const api = {
  daily: () => request<DailyResponse>('/api/daily'),
  start: (challengeId: string) => post<StartResponse>('/api/start', { challengeId }),
  submit: (body: SubmitRequest) => post<SubmitResponse>('/api/submit', body),
  practice: () => request<PracticeResponse>('/api/practice'),
  guide: (body: GhostRequest) => post<GhostResponse>('/api/guide', body),
  ghost: (body: GhostRequest) => post<GhostResponse>('/api/ghost', body),
  leaderboard: () => request<LeaderboardResponse>('/api/leaderboard'),
  shareComment: () => post<{ ok: true }>('/api/share-comment'),
  flair: () => post<{ text: string }>('/api/flair'),
  forgetMe: () => post<{ ok: true }>('/api/forget-me'),
};
