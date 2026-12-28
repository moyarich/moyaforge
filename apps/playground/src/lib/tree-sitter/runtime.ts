import { Parser } from "web-tree-sitter";
import wasmUrl from "web-tree-sitter/tree-sitter.wasm?url";

let initialization: Promise<void> | undefined;
export function initializeTreeSitter() {
  return (initialization ??= Parser.init({ locateFile: () => wasmUrl }).catch(
    (error) => {
      initialization = undefined;
      throw error;
    },
  ));
}
