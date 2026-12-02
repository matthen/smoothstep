// GLSL formatting with clang-format's WebAssembly build, in a chunk of its own that loads on first use.
import init, { format } from '@wasm-fmt/clang-format/web';
import wasmUrl from '@wasm-fmt/clang-format/clang-format.wasm?url';

import { formatGlslWith } from './glslFormat';

let ready: Promise<void> | null = null;

// Fetches and starts the WebAssembly, once.
export async function loadClangFormat(): Promise<void> {
  ready ??= init(wasmUrl);
  try {
    await ready;
  } catch (error) {
    ready = null;  // So it's tried again, once the network's back.
    throw error;
  }
}

export function formatGlsl(code: string): string {
  return formatGlslWith(code, format);
}
