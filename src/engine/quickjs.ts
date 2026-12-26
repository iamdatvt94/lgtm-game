import variant from '@jitl/quickjs-wasmfile-release-sync';
import { newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from 'quickjs-emscripten-core';

let loading: Promise<QuickJSWASMModule> | undefined;

/** Resolves to the current module. Call it for each request, because a module can be discarded. */
export function loadQuickJS(): Promise<QuickJSWASMModule> {
  loading ??= newQuickJSWASMModuleFromVariant(variant).catch((error: unknown) => {
    discardQuickJS();
    throw error;
  });
  return loading;
}

/** Makes the next load start a new module. */
export function discardQuickJS(): void {
  loading = undefined;
}
