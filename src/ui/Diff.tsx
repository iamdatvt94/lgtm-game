import { useEffect, useRef, useState } from 'react';

/** CodeMirror is most of the JavaScript in the game, so it stays out of the first download. */
export const loadDiffEditor = () => import('./diffEditor');

/** Shows both versions as plain text until the diff viewer is there, or for good if it fails. */
export function Diff({ before, after }: { before: string; after: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let destroy: (() => void) | undefined;
    let cancelled = false;
    loadDiffEditor()
      .then(({ mountDiff }) => {
        if (cancelled) return;
        destroy = mountDiff(host.current!, before, after);
        setReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [before, after]);

  return (
    <div className="diff">
      {!ready && (
        <>
          <h3>Before</h3>
          <pre>{before.trim()}</pre>
          <h3>After</h3>
          <pre>{after.trim()}</pre>
        </>
      )}
      <div ref={host} />
    </div>
  );
}
