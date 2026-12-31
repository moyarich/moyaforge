import { Parser } from "web-tree-sitter";
import wasmUrl from "web-tree-sitter/tree-sitter.wasm?url";

let initialization: Promise<void> | undefined;
export function initializeTreeSitter() {
  // Emscripten fills in the rest of the module during initialization.
  const options = { locateFile: () => wasmUrl };
  return (initialization ??= Parser.init(
    options as Parameters<typeof Parser.init>[0],
  ).catch((error) => {
    initialization = undefined;
    throw error;
  }));
}
