import variant from '@jitl/quickjs-wasmfile-release-sync';
import {
  newQuickJSWASMModuleFromVariant,
  newVariant,
  type QuickJSWASMModule,
} from 'quickjs-emscripten-core';

/**
 * The size of all WebAssembly memory of a module, in pages of 64 KiB: 64 MiB. This is what limits
 * memory. The limit that QuickJS keeps itself does not hold in this build: with 32 MiB set, code could
 * hold 800 MB, until the browser refused more, and that point differs between machines. The size is
 * fixed from the start, so a browser that cannot give it fails to load and never changes a verdict.
 */
const MEMORY_PAGES = 1024;

let loading: Promise<QuickJSWASMModule> | undefined;

async function load(): Promise<QuickJSWASMModule> {
  const wasmMemory = new WebAssembly.Memory({ initial: MEMORY_PAGES, maximum: MEMORY_PAGES });
  return newQuickJSWASMModuleFromVariant(newVariant(variant, { wasmMemory }));
}

/** Resolves to the current module. Call it for each request, because a module can be discarded. */
export function loadQuickJS(): Promise<QuickJSWASMModule> {
  loading ??= load().catch((error: unknown) => {
    discardQuickJS();
    throw error;
  });
  return loading;
}

/** Makes the next load start a new module. */
export function discardQuickJS(): void {
  loading = undefined;
}
