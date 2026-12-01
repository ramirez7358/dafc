export type Session = { token: string; expires: number };
export const secretaryInboxId = 'solicitudes-de-ingreso';
export const secretaryInbox = `/socios#${secretaryInboxId}`;

export function admissionSessionKey(instance: string | undefined, account: string | undefined, review: boolean) {
  return JSON.stringify(['dafc-admissions', instance, account?.toLowerCase(), review]);
}

export class AdmissionError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export async function requestAdmission<T>(action: string, body: object, token?: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/admissions/${action}`, {
    method: 'POST', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body), signal,
  });
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw Error('El servicio privado de solicitudes no está disponible.');
  }
  const result = await response.json();
  if (!response.ok) throw new AdmissionError(response.status, result.error);
  return result;
}

export function storeSession(key: string, session?: Session) {
  try {
    if (session) sessionStorage.setItem(key, JSON.stringify(session));
    else sessionStorage.removeItem(key);
  } catch {
    // The session still works in memory when the browser blocks storage.
  }
}

export function readSession(key: string): Session | undefined {
  try {
    const session = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Session | null;
    if (session && typeof session.token === 'string' && /^[0-9a-f]{64}$/.test(session.token)
      && Number.isSafeInteger(session.expires) && session.expires > Date.now()) return session;
  } catch {
    // Treat unavailable storage or malformed entries as signed out.
  }
  return undefined;
}

