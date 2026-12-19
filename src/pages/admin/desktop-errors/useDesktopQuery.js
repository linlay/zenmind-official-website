import { accessDenied } from './desktopErrors';
import { useEffect, useState } from 'react';

export function useDesktopQuery(load, query, onDenied) {
  const [result, setResult] = useState();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    load(query, signal)
      .then((data) => {
        if (!signal.aborted) setResult({ query, data });
      })
      .catch((error) => {
        if (signal.aborted) return;
        if (accessDenied(error)) onDenied(error.status);
        else setResult({ query, error });
      });
    return () => controller.abort();
  }, [load, query, onDenied]);
  // Do not show an old result while the new query's effect is pending.
  return result?.query === query && result ? result : {};
}
