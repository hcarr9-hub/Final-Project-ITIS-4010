// Same-origin transport. Authentication secrets stay in the cookie and memory.
let session = { user: null, csrf_token: null };
export const getSession = () => session;
export const setSession = (value) => {
  session = { user: value?.user || null, csrf_token: value?.csrf_token || null };
};
export class ApiError extends Error {
  constructor(message, status = 0, code = 'NETWORK_ERROR', fields = {}, retryAfter = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields || {};
    this.retryAfter = retryAfter;
  }
}
export async function request(path, { method = 'GET', data, signal, preAuth = false } = {}) {
  if (!path.startsWith('/api/') || path.startsWith('//')) throw new Error('Only same-origin API paths are allowed.');
  // Associate response handling with the identity that issued this request.
  const requestSession = session;
  const headers = { Accept: 'application/json' };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    if (preAuth) headers['X-DirtDrop-Request'] = '1';
    else if (requestSession.csrf_token) headers['X-CSRF-Token'] = requestSession.csrf_token;
  }
  let response;
  try {
    response = await fetch(path, {
      method, headers, credentials: 'same-origin', cache: 'no-store', signal,
      ...(method !== 'GET' ? { body: JSON.stringify(data ?? {}) } : {})
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(method === 'GET'
      ? 'Could not reach DirtDrop. Check that the local server is running, then try again.'
      : 'The connection was interrupted. Your change may have been saved. Check your dashboard before trying again.');
  }
  if (response.status === 204) return null;
  let result;
  try { result = await response.json(); }
  catch { throw new ApiError('The server returned an unreadable response. Please reload and try again.', response.status, 'BAD_RESPONSE'); }
  if (!response.ok) {
    if (response.status === 401 && !preAuth && requestSession.user && session === requestSession) {
      setSession(null);
      window.dispatchEvent(new CustomEvent('dirtdrop-session-expired'));
    }
    const error = result?.error;
    throw new ApiError(error?.message || 'This action could not be completed.', response.status,
      error?.code, error?.fields, response.headers.get('Retry-After'));
  }
  return result;
}
