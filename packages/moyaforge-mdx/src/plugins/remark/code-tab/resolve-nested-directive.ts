import type { NestedDirectiveOptions } from "../code-group/nested-directive-options.js";

/** Resolve a nested directive to its parent mapping's child component only when the directive types match. */
export function resolveNestedDirective(
  type: string | undefined,
  parent?: NestedDirectiveOptions,
): string | undefined {
  if (type && type === parent?.childType) return parent.childComponent;
}
