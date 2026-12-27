import { useEffect, useState } from 'react';

const PATIENCE_MS = 1_500;
/** A file that has not come by now may never come. */
const GIVE_UP_MS = 10_000;

/**
 * A part of the interface that loads after the first screen, and brings its own styles. `load`
 * starts it early. `use` gives `undefined` for a moment, and then `null` when it does not come or is
 * slow: the game goes on without it, and takes it when it arrives.
 */
export function later<Part extends { css: string }>(load: () => Promise<Part>) {
  let loading: Promise<Part> | undefined;
  const start = () =>
    (loading ??= load().then(
      (part) => {
        const styles = new CSSStyleSheet();
        styles.replaceSync(part.css);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];
        return part;
      },
      (error) => {
        // The next screen that needs it tries again.
        loading = undefined;
        throw error;
      },
    ));
  return {
    /** Rejects when the part does not come in time. A part that comes later is there for the next call. */
    get: () =>
      Promise.race([
        start(),
        new Promise<never>((_, reject) => setTimeout(reject, GIVE_UP_MS, new Error('Too slow.'))),
      ]),
    use() {
      const [part, setPart] = useState<Part | null>();
      useEffect(() => {
        const giveUp = () => setPart((known) => known ?? null);
        const timer = setTimeout(giveUp, PATIENCE_MS);
        start().then(setPart, giveUp);
        return () => clearTimeout(timer);
      }, []);
      return [part, () => setPart(null)] as const;
    },
  };
}

/** The drawing of the input and the two lanes. Without them, results show as text. */
export const pictures = later(() => import('./lanes'));
/** The sandbox, and what the bench shows after a run. */
export const kit = later(() => import('./bench/kit'));
/** The slip with the result and the report. Without them, `Plain` says the most important part. */
export const outcomes = later(() => import('./outcomes'));
