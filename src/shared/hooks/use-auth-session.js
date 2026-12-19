import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api';

export function useAuthSession() {
  const [user, updateUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pending = useRef(null);
  const signingOut = useRef(false);

  const setUser = useCallback((value) => {
    pending.current?.abort();
    updateUser(value);
    setLoading(false);
  }, []);

  const recheck = useCallback(async () => {
    if (signingOut.current) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setError('');
    try {
      const data = await apiRequest('/auth/me', {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!controller.signal.aborted) updateUser(data.user || null);
    } catch {
      if (!controller.signal.aborted) updateUser(null);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => {
    if (!signingOut.current) setLoading(true);
    return recheck();
  }, [recheck]);

  const logout = useCallback(async () => {
    if (signingOut.current) return false;
    signingOut.current = true;
    pending.current?.abort();
    setError('');
    try {
      const result = await apiRequest('/auth/logout', { method: 'POST', body: '{}', csrf: true, cache: 'no-store' });
      if (result?.ok !== true) throw new Error('Logout failed.');
      setUser(null);
      return true;
    } catch (err) {
      if (err.status === 401 || (err.status === 403 && err.code !== 'csrf_failed')) setUser(null);
      setError(err.message || 'Logout failed.');
      return false;
    } finally {
      signingOut.current = false;
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => {
    refresh();
    return () => pending.current?.abort();
  }, [refresh]);

  return { user, setUser, loading, error, refresh, recheck, logout };
}
