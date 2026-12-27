import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { createJudge } from '../../engine/client';
import type { Exhibit } from './exhibits';
import { createLab, type Proof } from './lab';

/**
 * The proofs so far, by exhibit, and a way to ask for one now. Each exhibit is checked in the
 * background, because a bug that nothing shows any more must not hang. A proof stays in memory: the
 * page gets it only after a press.
 */
export function useProofs(exhibits: readonly Exhibit[]) {
  const [proofs, setProofs] = useState<Readonly<Record<string, Proof | null>>>({});
  const lab = useRef<ReturnType<typeof createLab>>(null);

  useEffect(() => {
    const judge = createJudge();
    lab.current = createLab(judge);
    return () => judge.dispose();
  }, []);

  const prove = useCallback(async (exhibit: Exhibit) => {
    const proof = await lab.current!(exhibit);
    setProofs((known) => ({ ...known, [exhibit.key]: proof }));
    return proof;
  }, []);

  useEffect(() => {
    let isOver = false;
    const checkAll = async () => {
      for (const exhibit of exhibits) {
        if (isOver) return;
        await prove(exhibit);
      }
    };
    // Without a sandbox everything hangs, and a press on an exhibit tries again.
    checkAll().catch(() => {});
    return () => {
      isOver = true;
    };
  }, [exhibits, prove]);

  return { proofs, prove };
}
