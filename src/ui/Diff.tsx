import { useEffect, useRef, useState } from 'react';

/** CodeMirror is most of the JavaScript in the game, so it stays out of the first download. */
export const loadDiffEditor = () => import('./diffEditor');

export function Diff({ before, after }: { before: string; after: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let destroy: (() => void) | undefined;
    let cancelled = false;
    loadDiffEditor().then(
      ({ mountDiff }) => {
        if (cancelled) return;
        destroy = mountDiff(host.current!, before, after);
        setStatus('ready');
      },
      () => {
        if (!cancelled) setStatus('failed');
      },
    );
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [before, after]);

  return (
    <div className="diff">
      {status === 'loading' && <p>Fetching the paperwork…</p>}
      {status === 'failed' && (
        <>
          <h3>Before</h3>
          <pre>{before}</pre>
          <h3>After</h3>
          <pre>{after}</pre>
        </>
      )}
      <div ref={host} />
    </div>
  );
}
