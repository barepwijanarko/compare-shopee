export interface ApiResponseError {
  ok: false;
  error: string;
  status: number;
}

export async function safeFetchJson<T>(
  input: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, init);
  const contentType = response.headers.get('content-type') || '';
  const rawText = await response.text();

  if (!contentType.includes('application/json')) {
    const snippet = rawText.slice(0, 120).replace(/\s+/g, ' ').trim();
    throw new Error(
      `Server mengembalikan respons non-JSON (HTTP ${response.status})${
        snippet ? `: ${snippet}` : ''
      }`
    );
  }

  let parsed: unknown;
  try {
    parsed = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new Error(`Format respons JSON dari server tidak dapat dibaca (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const message =
      typeof parsed === 'object' &&
      parsed !== null &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : `Permintaan gagal (HTTP ${response.status}).`;
    throw new Error(message);
  }

  return parsed as T;
}

export interface HealthResponse {
  ok: boolean;
  status: string;
  service: string;
  firebase: {
    projectId: string;
    databaseId: string;
    mode: string;
  };
  runtime: string;
  timestamp: string;
}

export interface SessionVerifyResponse {
  ok: boolean;
  user: {
    uid: string;
    email: string | null;
    emailVerified: boolean;
    name: string | null;
    picture: string | null;
    authTime: number;
  };
  projectId: string;
}

export async function checkServerHealth(): Promise<HealthResponse> {
  return safeFetchJson<HealthResponse>('/api/health', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
}

export async function verifyServerSession(idToken: string): Promise<SessionVerifyResponse> {
  return safeFetchJson<SessionVerifyResponse>('/api/session', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
}
