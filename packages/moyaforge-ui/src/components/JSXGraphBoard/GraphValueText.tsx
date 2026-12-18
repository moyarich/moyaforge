import katex from "katex";
import "katex/dist/katex.min.css";
import type { GraphSidebarItem } from "./GraphSidebar.js";

/** Display fields available to sidebar rows and tooltips, in consumer-defined order. */
export type GraphTextField = "label" | "equation" | "description" | "domain";

function graphTextField(value: GraphSidebarItem, field: GraphTextField) {
  if (field === "label")
    return { className: "jsxgraph-board-label", text: value.label };
  if (field === "description")
    return value.description
      ? { className: "jsxgraph-board-detail", text: value.description }
      : null;
  let latex = value.equation ?? value.expression ?? "";
  if (field === "domain") {
    if (!value.domain) return null;
    const [min, max] = value.domain;
    const lower = value.openStart ? "<" : String.raw`\le`;
    const upper = value.openEnd ? "<" : String.raw`\le`;
    latex =
      max === undefined
        ? `${min} ${lower} x`
        : `${min} ${lower} x ${upper} ${max}`;
  }
  return latex
    ? {
        className:
          field === "equation"
            ? "jsxgraph-board-equation"
            : "jsxgraph-board-detail",
        html: katex.renderToString(latex, {
          throwOnError: false,
          trust: false,
          output: "htmlAndMathml",
        }),
      }
    : null;
}

export function GraphValueText({
  value,
  fields,
}: {
  value: GraphSidebarItem;
  fields: readonly GraphTextField[];
}) {
  return (
    <>
      {fields.map((field) => {
        const content = graphTextField(value, field);
        if (!content) return null;
        return content.html !== undefined ? (
          <span
            key={field}
            className={content.className}
            dangerouslySetInnerHTML={{ __html: content.html }}
          />
        ) : (
          <span key={field} className={content.className}>
            {content.text}
          </span>
        );
      })}
    </>
  );
}
