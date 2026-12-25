import { createTreeSitterBindingProvider, createSourceIndex, type TreeSitterBindingTree } from "../../../../../src/components/SourceBindings/index.js";
import { annotatedFiles, operationIds, type Operation } from "./sources.js";

const runtime = "https://cdn.jsdelivr.net/npm/web-tree-sitter@0.25.10/";
const grammars = "https://cdn.jsdelivr.net/npm/tree-sitter-wasms@0.1.13/out/";
type ParserInstance = { setLanguage(language: unknown): void; parse(source: string): TreeSitterBindingTree | null; delete(): void };
type Runtime = { Parser: { new(): ParserInstance; init(options: { locateFile: (file: string) => string }): Promise<void> }; Language: { load(url: string): Promise<unknown> } };
let initialized: Promise<Runtime> | undefined;
function loadRuntime() {
  return initialized ??= (async () => {
    const url = runtime + "tree-sitter.js";
    const api = await import(/* @vite-ignore */ url) as Runtime;
    await api.Parser.init({ locateFile: file => runtime + file });
    return api;
  })().catch(error => { initialized = undefined; throw error; });
}

export async function loadSourceIndex() {
  const api = await loadRuntime();
  const parser = new api.Parser();
  try {
    const languages = await Promise.all(["c_sharp", "typescript", "python"].map(name => api.Language.load(grammars + "tree-sitter-" + name + ".wasm")));
    const provider = createTreeSitterBindingProvider<Operation>({
      parse(file, source) {
        parser.setLanguage(languages[file.endsWith(".cs") ? 0 : file.endsWith(".ts") ? 1 : 2]);
        const tree = parser.parse(source);
        if (!tree) throw new Error("Unable to parse " + file);
        return tree;
      },
    });
    const result = await provider.extract(annotatedFiles, operationIds);
    return createSourceIndex(result.files, result.bindings);
  } finally {
    parser.delete();
  }
}
