export const apiBase = import.meta.env.VITE_API_BASE || '/api';

function requestError(response, data) {
  const error = new Error(data?.error?.message || data?.message || 'Request failed.');
  error.code = data?.error?.code;
  error.status = response.status;
  return error;
}

export async function apiRequest(path, options = {}) {
  const { csrf, headers: extraHeaders, ...requestOptions } = options;
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (csrf) {
    const { signal, mode, cache, redirect } = requestOptions;
    const response = await fetch(`${apiBase}/auth/csrf`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal,
      mode,
      cache: cache || 'no-store',
      redirect,
    });
    const data = await response.json().catch(() => ({}));
    signal?.throwIfAborted();
    if (!response.ok) throw requestError(response, data);
    if (typeof data?.csrfToken !== 'string' || !data.csrfToken.trim()) {
      throw Object.assign(new Error('Unable to verify the current session.'), { code: 'csrf_failed' });
    }
    headers['X-CSRF-Token'] = data.csrfToken;
  }

  const response = await fetch(`${apiBase}${path}`, {
    credentials: 'include',
    ...requestOptions,
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw requestError(response, data);
  return data;
}
