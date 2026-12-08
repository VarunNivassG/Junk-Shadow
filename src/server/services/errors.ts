export class GameError extends Error {
  readonly status: 400 | 401 | 403 | 404 | 409 | 502 | 503;
  readonly code: string;
  constructor(status: GameError['status'], code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
