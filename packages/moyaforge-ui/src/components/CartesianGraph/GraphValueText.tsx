import katex from "katex";
import "katex/dist/katex.min.css";
import type { GraphValue } from "./graphTypes.js";

/** Display fields available to sidebar rows and tooltips, in consumer-defined order. */
export type GraphTextField = "label" | "equation" | "description" | "domain";

export function GraphValueText({ value, fields }: {
  value: GraphValue;
  fields: readonly GraphTextField[];
}) {
  return <>{fields.map(field => {
    if (field === "label") return <span key={field} className="cartesian-graph-label">{value.label}</span>;
    if (field === "description") return value.description ? <span key={field} className="cartesian-graph-detail">{value.description}</span> : null;
    let latex = value.equation ?? value.expression ?? "";
    if (field === "domain") {
      if (!value.domain) return null;
      const [min, max] = value.domain;
      const lower = value.openStart ? "<" : String.raw`\le`;
      const upper = value.openEnd ? "<" : String.raw`\le`;
      latex = max === undefined ? `${min} ${lower} x` : `${min} ${lower} x ${upper} ${max}`;
    }
    if (!latex) return null;
    return <span key={field} className={field === "equation" ? "cartesian-graph-equation" : "cartesian-graph-detail"} dangerouslySetInnerHTML={{ __html: katex.renderToString(latex, { throwOnError: false, trust: false, output: "htmlAndMathml" }) }} />;
  })}</>;
}
