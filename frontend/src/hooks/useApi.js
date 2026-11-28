import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../services/api.js';

/**
 * Runs an async fetcher and tracks { data, loading, error, canRetry }.
 * Re-runs whenever `deps` change; call reload() to fetch again manually.
 * `canRetry` is false for errors a retry cannot fix (403 forbidden, 404 not found, 400 bad request).
 */
export function useApi(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null, canRetry: true });
  const requestId = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fetcher, deps);

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await load();
      if (id === requestId.current) setState({ data, loading: false, error: null, canRetry: true });
    } catch (error) {
      if (id !== requestId.current) return;
      const status = error?.response?.status;
      setState({
        data: null,
        loading: false,
        error: getErrorMessage(error),
        canRetry: !status || status >= 500,
      });
    }
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
