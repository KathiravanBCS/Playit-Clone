import { useEffect, useState } from 'react';

import { libraryVersion } from './library';
import { useStore } from './store';

/**
 * Runs `fn` and re-runs it whenever the library changes or `deps` change.
 * `loading` is true until the first result for the current deps arrives.
 */
export function useLibraryQuery<T>(fn: () => Promise<T>, deps: unknown[], initial: T) {
  const version = useStore(libraryVersion, (s) => s.version);
  const key = JSON.stringify(deps);
  const [result, setResult] = useState<{ key: string | null; data: T }>({ key: null, data: initial });

  useEffect(() => {
    let alive = true;
    fn()
      .then((data) => alive && setResult({ key, data }))
      .catch(() => alive && setResult((r) => ({ key, data: r.data })));
    return () => {
      alive = false;
    };
    // `fn` is recreated every render; `key` and `version` are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  return { data: result.data, loading: result.key !== key };
}
