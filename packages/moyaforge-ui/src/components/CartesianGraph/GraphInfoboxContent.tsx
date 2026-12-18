import type { ReactNode } from "react";
import type { GraphTextField } from "./GraphValueText.js";
import { GraphValueText } from "./GraphValueText.js";
import type { GraphHit } from "./GraphInfobox.js";

type InfoboxHit = Pick<GraphHit, "value" | "x" | "y">;

function formatGraphCoordinates(hit: InfoboxHit, coordinatePrecision = 5) {
  const precision = Number.isFinite(coordinatePrecision) ? Math.max(1, Math.min(15, Math.trunc(coordinatePrecision))) : 5;
  return `(${Number(hit.x.toPrecision(precision))}, ${Number(hit.y.toPrecision(precision))})`;
}

/** React content for the native JSXGraph infobox. */
export function GraphInfoboxContent({ hit, fields = ["label"], showCoordinates = true, coordinatePrecision, custom, isCustom = false }: {
  hit?: InfoboxHit;
  fields?: readonly GraphTextField[];
  showCoordinates?: boolean;
  coordinatePrecision?: number;
  custom?: ReactNode;
  isCustom?: boolean;
}) {
  if (!hit) return null;
  const content = <>
    {fields.length > 0 && <div className="cartesian-graph-hit-details"><GraphValueText value={hit.value} fields={fields} /></div>}
    {showCoordinates && <span className="cartesian-graph-hit-coordinates">{formatGraphCoordinates(hit, coordinatePrecision)}</span>}
  </>;
  return <div className={`cartesian-graph-hit-tooltip cartesian-graph-native-tooltip${isCustom ? " cartesian-graph-hit-tooltip-custom" : ""}`} data-custom={isCustom}>{isCustom ? custom : content}</div>;
}
