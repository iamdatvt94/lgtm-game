/**
 * The bug museum. Load it after the first screen, with `import('./museum')`. `css` is its style
 * sheet as text: whoever loads the museum adds it to the page.
 */
export { default as css } from './museum.css?inline';
export { Museum, type MuseumProps, type Pictures } from './Museum';
