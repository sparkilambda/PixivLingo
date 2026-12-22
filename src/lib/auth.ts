import { apiBaseUrl, apiFetch } from './api';
import {
  authSessionCheckedAtItem,
  getAuthSessionCheckedAt,
  getSession,
  sessionItem,
  type Session,
} from './storage';

export const SESSION_REFRESH_DEBOUNCE_MS = 300;
export const SESSION_REFRESH_MIN_INTERVAL_MS = 30_000;
import { ROLES, type Role } from './types';

export type AuthErrorCode =
  | 'invalid_username'
  | 'invalid_email'
  | 'invalid_password'
  | 'username_taken'
  | 'email_taken'
  | 'invalid_credentials'
  | 'locked'
  | 'unauthorized'
  | 'unavailable';

export type AuthResult<T> =
  { ok: true; value: T } | { ok: false; error: AuthErrorCode };

type FetchImpl = typeof fetch;

const AUTH_ERROR_CODES: readonly AuthErrorCode[] = [
  'invalid_username',
  'invalid_email',
  'invalid_password',
  'username_taken',
  'email_taken',
  'invalid_credentials',
  'locked',
  'unauthorized',
  'unavailable',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAuthErrorCode(value: unknown): value is AuthErrorCode {
  return (
    typeof value === 'string' && AUTH_ERROR_CODES.some((code) => code === value)
  );
}

function errorFromStatus(status: number, body: unknown): AuthErrorCode {
  if (isRecord(body) && isAuthErrorCode(body.error)) {
    return body.error;
  }

  if (status === 429) {
    return 'locked';
  }
  if (status === 401) {
    return 'unauthorized';
  }
  return 'unavailable';
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function parseRole(value: unknown): Role {
  return ROLES.includes(value as Role) ? (value as Role) : 'user';
}

function parseSessionPayload(value: unknown): Session | null {
  if (!isRecord(value) || !isRecord(value.user)) {
    return null;
  }
  if (
    typeof value.token !== 'string' ||
    typeof value.expiresAt !== 'string' ||
    typeof value.user.id !== 'string' ||
    typeof value.user.username !== 'string' ||
    typeof value.user.email !== 'string'
  ) {
    return null;
  }

  return {
    token: value.token,
    userId: value.user.id,
    username: value.user.username,
    email: value.user.email,
    expiresAt: value.expiresAt,
    role: parseRole(value.user.role),
  };
}

function parseUser(
  value: unknown,
): { id: string; username: string; email: string; role: Role } | null {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.username !== 'string' ||
    typeof value.email !== 'string'
  ) {
    return null;
  }
  return {
    id: value.id,
    username: value.username,
    email: value.email,
    role: parseRole(value.role),
  };
}

type PendingRefresh = {
  promise: Promise<Session | null>;
  resolve: (session: Session | null) => void;
  timer: ReturnType<typeof setTimeout>;
};

export class AuthClient {
  private pendingRefresh: PendingRefresh | null = null;
  private refreshInFlight: Promise<Session | null> | null = null;

  constructor(
    private readonly baseUrl: string | undefined = apiBaseUrl(),
    private readonly fetchImpl: FetchImpl = apiFetch,
  ) {}

  async signIn(
    username: string,
    password: string,
  ): Promise<AuthResult<Session>> {
    return this.startSession('/v1/auth/sign-in', { username, password });
  }

  async signUp(
    username: string,
    email: string,
    password: string,
  ): Promise<AuthResult<Session>> {
    return this.startSession('/v1/auth/sign-up', { username, email, password });
  }

  private async startSession(
    path: string,
    body: unknown,
  ): Promise<AuthResult<Session>> {
    if (!this.baseUrl) {
      return { ok: false, error: 'unavailable' };
    }

    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = await readBody(response);
      if (!response.ok) {
        return { ok: false, error: errorFromStatus(response.status, payload) };
      }

      const session = parseSessionPayload(payload);
      if (!session) {
        return { ok: false, error: 'unavailable' };
      }

      await sessionItem.setValue(session);
      await authSessionCheckedAtItem.setValue(Date.now());
      return { ok: true, value: session };
    } catch {
      return { ok: false, error: 'unavailable' };
    }
  }

  async getSession(): Promise<Session | null> {
    const stored = await getSession();
    if (!stored) {
      return null;
    }
    if (!this.baseUrl) {
      return stored;
    }

    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    const checkedAt = await getAuthSessionCheckedAt();
    if (
      checkedAt !== null &&
      Date.now() - checkedAt < SESSION_REFRESH_MIN_INTERVAL_MS
    ) {
      return stored;
    }

    return this.scheduleRefresh();
  }

  private scheduleRefresh(): Promise<Session | null> {
    if (this.pendingRefresh) {
      clearTimeout(this.pendingRefresh.timer);
      this.pendingRefresh.timer = setTimeout(() => {
        void this.runRefresh();
      }, SESSION_REFRESH_DEBOUNCE_MS);
      return this.pendingRefresh.promise;
    }

    let resolveRefresh: (session: Session | null) => void = () => undefined;
    const promise = new Promise<Session | null>((resolve) => {
      resolveRefresh = resolve;
    });
    this.pendingRefresh = {
      promise,
      resolve: resolveRefresh,
      timer: setTimeout(() => {
        void this.runRefresh();
      }, SESSION_REFRESH_DEBOUNCE_MS),
    };
    return promise;
  }

  private async runRefresh(): Promise<void> {
    const pending = this.pendingRefresh;
    this.pendingRefresh = null;
    this.refreshInFlight = this.fetchSession();
    try {
      const session = await this.refreshInFlight;
      pending?.resolve(session);
    } finally {
      this.refreshInFlight = null;
    }
  }

  private async fetchSession(): Promise<Session | null> {
    const stored = await getSession();
    if (!stored) {
      return null;
    }
    if (!this.baseUrl) {
      return stored;
    }

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/v1/auth/session`, {
        headers: { Authorization: `Bearer ${stored.token}` },
      });
      if (response.status === 401) {
        await sessionItem.setValue(null);
        await authSessionCheckedAtItem.setValue(null);
        return null;
      }
      if (!response.ok) {
        await authSessionCheckedAtItem.setValue(Date.now());
        return stored;
      }

      const user = parseUser(await readBody(response));
      if (!user) {
        await authSessionCheckedAtItem.setValue(Date.now());
        return stored;
      }

      const next = {
        ...stored,
        userId: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      };
      await sessionItem.setValue(next);
      await authSessionCheckedAtItem.setValue(Date.now());
      return next;
    } catch {
      return stored;
    }
  }

  async signOut(): Promise<void> {
    const stored = await getSession();
    await sessionItem.setValue(null);
    await authSessionCheckedAtItem.setValue(null);
    if (!stored || !this.baseUrl) {
      return;
    }

    try {
      await this.fetchImpl(`${this.baseUrl}/v1/auth/sign-out`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${stored.token}` },
      });
    } catch {
      // Local session is already cleared.
    }
  }
}
