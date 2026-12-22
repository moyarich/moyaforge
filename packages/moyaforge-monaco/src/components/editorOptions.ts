/** Monaco consumes the overflow host at creation. Its updateOptions deep
 * clone would recurse through circular React references on the DOM node. */
export function editorOptions<const T extends object>(
  options: T,
  mounted: boolean,
): T {
  if (!mounted || !("overflowWidgetsDomNode" in options)) return options;
  const result = { ...options };
  Reflect.deleteProperty(result, "overflowWidgetsDomNode");
  return result;
}
