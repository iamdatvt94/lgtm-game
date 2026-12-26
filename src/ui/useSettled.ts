import { useEffect, useState } from 'react';

const SETTLE_MS = 500;

/**
 * False for a moment after `screen` changes. Buttons ignore clicks until then, so the second half of
 * a double click cannot press whatever appeared under the pointer.
 */
export function useSettled(screen: string | number): boolean {
  const [settled, setSettled] = useState<string | number>();
  useEffect(() => {
    const timer = setTimeout(() => setSettled(screen), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [screen]);
  return settled === screen;
}
