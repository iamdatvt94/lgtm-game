/**
 * The drawing of the input and the two lanes. Load it with `import('./lanes')` after the first
 * screen. The styles are a part of this file, so the pictures never appear without them.
 */
import css from './lanes.css?inline';

const styles = new CSSStyleSheet();
styles.replaceSync(css);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, styles];

export { drawingOf } from './drawingOf';
export { InputDrawing } from './InputDrawing';
export { Lanes, type LanesProps } from './Lanes';
export { describeResult, type LanesResult } from './model';
export { Shield } from './Shield';
export { Sketch, type SketchProps } from './Sketch';
