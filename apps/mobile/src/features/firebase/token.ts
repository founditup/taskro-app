export type FirebaseSessionToken = { token: string; uid: string; projectId: string };
export type FirebaseIdentity = { accessToken: string; userId: string };

export async function exchangeFirebaseToken(
  endpoint: string, identity: FirebaseIdentity, projectId: string,
  fetcher: typeof fetch = fetch,
): Promise<FirebaseSessionToken> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetcher(endpoint, {
      method: 'POST', headers: { Authorization: `Bearer ${identity.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}), credentials: 'omit', cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error('Firebase access is unavailable for this account.');
      throw new Error('Firebase connection is temporarily unavailable. Please retry.');
    }
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object') throw new Error('Invalid Firebase session response.');
    const value = body as Record<string, unknown>;
    if (typeof value.token !== 'string' || !value.token || value.uid !== identity.userId || value.projectId !== projectId) {
      throw new Error('Firebase session did not match the signed-in Taskro account.');
    }
    return { token: value.token, uid: identity.userId, projectId };
  } finally { clearTimeout(timeout); }
}
