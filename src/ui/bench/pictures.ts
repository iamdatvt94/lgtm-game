import { useEffect, useState } from 'react';

type Pictures = typeof import('../lanes');

let loading: Promise<Pictures> | undefined;

/** Starts to load the drawing of the input and the lanes. A load that failed is tried again. */
export const loadPictures = (): Promise<Pictures> =>
  (loading ??= import('../lanes').catch((error) => {
    loading = undefined;
    throw error;
  }));

/** `undefined` while they are on their way, `null` when they will not come. The game needs neither. */
export function usePictures() {
  const [pictures, setPictures] = useState<Pictures | null>();
  useEffect(() => {
    loadPictures().then(setPictures, () => setPictures(null));
  }, []);
  return [pictures, () => setPictures(null)] as const;
}
