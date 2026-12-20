import { useCallback, useEffect, useState } from 'react';
import { ApiError, fetchEspn } from '../lib/api';

const INITIAL_STATE = { data: null, loading: true, error: null };

function toApiError(error) {
  if (error instanceof ApiError) return error;
  return new ApiError(
    "We couldn't load this data right now. Please try again in a moment.",
    0,
  );
}

/**
 * Load an allowlisted ESPN resource with loading/error state and a refresh
 * callback. In-flight requests are aborted on unmount or when the resource or
 * refresh key changes.
 */
export function useEspnResource(resource) {
  const [state, setState] = useState(INITIAL_STATE);
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setState((previous) => ({ ...previous, loading: true, error: null }));

    Promise.resolve()
      .then(() => fetchEspn(resource, { signal: controller.signal }))
      .then((data) => {
        if (!active) return;
        setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (!active || error?.name === 'AbortError') return;
        setState({ data: null, loading: false, error: toApiError(error) });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [resource, requestKey]);

  const refresh = useCallback(() => {
    setRequestKey((key) => key + 1);
  }, []);

  return { ...state, refresh };
}
