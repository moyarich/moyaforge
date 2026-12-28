import {
  createTreeSitterBindingProvider,
  createSourceIndex,
} from "../../../../../src/components/SourceBindings/index.js";
import {
  createParser,
  loadLanguage,
  type TreeSitterLanguage,
} from "../../../../../../../apps/playground/src/lib/tree-sitter/index.js";
import { annotatedFiles, operationIds, type Operation } from "./sources.js";

export async function loadSourceIndex() {
  const parser = await createParser();
  try {
    const provider = createTreeSitterBindingProvider<Operation>({
      async parse(file, source) {
        const language: TreeSitterLanguage = file.endsWith(".cs")
          ? "csharp"
          : file.endsWith(".ts")
            ? "typescript"
            : "python";
        parser.setLanguage(await loadLanguage(language));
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
