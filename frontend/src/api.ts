const SESSION_KEY = 'borsaarena_session_v1';
const AUTH_TOKEN_KEY = 'borsaarena_auth_token';

export function getSessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'browser-session';
  }
}

export function setSessionId(id: string) {
  try {
    localStorage.setItem(SESSION_KEY, id);
  } catch { }
}

export function clearSessionId() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch { }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string) {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } catch { }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch { }
}

export function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has('X-Session-Id')) {
    headers.set('X-Session-Id', getSessionId());
  }
  const token = getAuthToken();
  if (token && !headers.has('X-Auth-Token')) {
    headers.set('X-Auth-Token', token);
  }
  return fetch(input, { ...init, headers });
}
