import { createJudge, type Judge } from '../../src/engine/client';

declare global {
  interface Window {
    engine: Judge;
  }
}

window.engine = createJudge();
