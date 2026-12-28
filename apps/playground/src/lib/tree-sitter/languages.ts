import { Language } from "web-tree-sitter";
import csharp from "tree-sitter-wasms/out/tree-sitter-c_sharp.wasm?url";
import typescript from "tree-sitter-wasms/out/tree-sitter-typescript.wasm?url";
import python from "tree-sitter-wasms/out/tree-sitter-python.wasm?url";
import { initializeTreeSitter } from "./runtime.js";

const urls = { csharp, typescript, python };
export type TreeSitterLanguage = keyof typeof urls;
const cache = new Map<TreeSitterLanguage, Promise<Language>>();
export function loadLanguage(name: TreeSitterLanguage): Promise<Language> {
  let pending = cache.get(name);
  if (!pending) {
    pending = initializeTreeSitter()
      .then(() => Language.load(urls[name]))
      .catch((error) => {
        cache.delete(name);
        throw error;
      });
    cache.set(name, pending);
  }
  return pending;
}
