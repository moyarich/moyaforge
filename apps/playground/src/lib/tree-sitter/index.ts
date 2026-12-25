import { Parser } from "web-tree-sitter";
import { initializeTreeSitter } from "./runtime.js";
export { loadLanguage, type TreeSitterLanguage } from "./languages.js";

export async function createParser() {
  await initializeTreeSitter();
  return new Parser();
}
