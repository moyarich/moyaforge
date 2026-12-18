import katex from "katex";
import "katex/dist/katex.min.css";
import type { GraphDisplayMetadata } from "./graphTypes.js";

/** Display fields available to sidebar rows and tooltips, in consumer-defined order. */
export type GraphTextField = "label" | "equation" | "description" | "domain";

function graphTextField(
  metadata: Omit<GraphDisplayMetadata, "id">,
  field: GraphTextField,
) {
  if (field === "label")
    return { className: "jsxgraph-board-label", text: metadata.label };
  if (field === "description")
    return metadata.description
      ? { className: "jsxgraph-board-detail", text: metadata.description }
      : null;
  let latex = metadata.equation ?? "";
  if (field === "domain") {
    if (!metadata.domain) return null;
    const [min, max] = metadata.domain;
    const lower = metadata.openStart ? "<" : String.raw`\le`;
    const upper = metadata.openEnd ? "<" : String.raw`\le`;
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
  metadata,
  fields,
}: {
  metadata: Omit<GraphDisplayMetadata, "id">;
  fields: readonly GraphTextField[];
}) {
  return (
    <>
      {fields.map((field) => {
        const content = graphTextField(metadata, field);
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
