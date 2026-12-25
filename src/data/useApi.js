import { useEffect, useState } from 'react';

const useApi = (url, refreshMs = 0) => {
  const [state, setState] = useState({ data: [], loading: true, error: '' });

  useEffect(() => {
    const controller = new AbortController();
    let timer;

    const load = async () => {
      try {
        const response = await fetch(url, {
          credentials: 'include',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Could not load data (${response.status}).`);
        const data = await response.json();
        setState({ data, loading: false, error: '' });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState((previous) => ({ ...previous, loading: false, error: error.message }));
      }
      if (refreshMs && !controller.signal.aborted) timer = window.setTimeout(load, refreshMs);
    };

    load();

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [url, refreshMs]);

  return state;
};

export default useApi;
