import type { NestedDirectiveOptions } from "../code-group/nested-directive-options.js";

/**
 * Resolve a nested directive to its parent mapping's child component.
 * @param type - Nested directive name, if present.
 * @param parent - Optional parent mapping for nested content.
 * @returns Child component name when directive types match; otherwise undefined.
 */
export function resolveNestedDirective(
  type: string | undefined,
  parent?: NestedDirectiveOptions,
): string | undefined {
  if (type && type === parent?.childType) return parent.childComponent;
}
