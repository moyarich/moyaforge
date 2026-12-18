import katex from "katex";
import "katex/dist/katex.min.css";
import type { GraphValue } from "./graphTypes.js";

/** Display fields available to sidebar rows and tooltips, in consumer-defined order. */
export type GraphTextField = "label" | "equation" | "description" | "domain";

function graphTextField(value: GraphValue, field: GraphTextField) {
  if (field === "label") return { className: "cartesian-graph-label", text: value.label };
  if (field === "description") return value.description ? { className: "cartesian-graph-detail", text: value.description } : null;
  let latex = value.equation ?? value.expression ?? "";
  if (field === "domain") {
    if (!value.domain) return null;
    const [min, max] = value.domain;
    const lower = value.openStart ? "<" : String.raw`\le`;
    const upper = value.openEnd ? "<" : String.raw`\le`;
    latex = max === undefined ? `${min} ${lower} x` : `${min} ${lower} x ${upper} ${max}`;
  }
  return latex ? {
    className: field === "equation" ? "cartesian-graph-equation" : "cartesian-graph-detail",
    html: katex.renderToString(latex, { throwOnError: false, trust: false, output: "htmlAndMathml" }),
  } : null;
}

export function GraphValueText({ value, fields }: {
  value: GraphValue;
  fields: readonly GraphTextField[];
}) {
  return <>{fields.map(field => {
    const content = graphTextField(value, field);
    if (!content) return null;
    return content.html !== undefined
      ? <span key={field} className={content.className} dangerouslySetInnerHTML={{ __html: content.html }} />
      : <span key={field} className={content.className}>{content.text}</span>;
  })}</>;
}

/** JSXGraph accepts HTML for its infobox; escape plain consumer text, not KaTeX output. */
export function graphValueTextHtml(value: GraphValue, fields: readonly GraphTextField[]) {
  return fields.map(field => {
    const content = graphTextField(value, field);
    if (!content) return "";
    const html = content.html ?? (content.text ?? "").replace(/[&<>"']/g, character =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
    return `<span class="${content.className}">${html}</span>`;
  }).join("");
}
