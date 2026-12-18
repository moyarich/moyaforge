import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { CurveTooltipRenderer, CompiledGraphValue } from "./graphTypes.js";
import type { GraphTextField } from "./GraphValueText.js";
import { GraphValueText } from "./GraphValueText.js";
import JXG from "jsxgraph";
import { inDomain, type Point } from "./graphExpressions.js";
import type { GraphBoard, GraphEngine } from "./CartesianGraphBoard.js";

type Hit = ReturnType<typeof inspectGraph>[number];

export function GraphCurveTooltip({ hit, width, height, fields, showCoordinates, renderTooltip, showPoint = true, coordinatePrecision = 5 }: {
  hit: Hit;
  width: number;
  height: number;
  fields?: readonly GraphTextField[] | false;
  showCoordinates: boolean;
  showPoint?: boolean;
  coordinatePrecision?: number;
  renderTooltip?: CurveTooltipRenderer;
}) {
  const coordinates = formatGraphCoordinates(hit, coordinatePrecision);
  const tooltip = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState({width: 120, height: 28});
  const displayFields = fields === false ? [] : fields ?? ["label"] as const;
  const showDetails = displayFields.length > 0;
  const custom = fields !== false && renderTooltip ? renderTooltip({ value: hit.value, x: hit.x, y: hit.y }) : undefined;
  const enabled = fields !== false && (renderTooltip ? custom !== null && custom !== undefined && custom !== false : showCoordinates || showDetails);
  useLayoutEffect(() => {
    const node = tooltip.current;
    if (!node || !enabled) return;
    const update = () => {
      const rect = node.getBoundingClientRect();
      setMeasured(previous => previous.width === rect.width && previous.height === rect.height ? previous : {width: rect.width, height: rect.height});
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  if (!enabled) return null;
  const below = hit.sy < measured.height + 16 && height - hit.sy > hit.sy;
  const half = Math.min(width / 2, measured.width / 2 + 6);
  const left = Math.max(half, Math.min(width - half, hit.sx));
  const top = below
    ? Math.max(0, Math.min(height - measured.height - 4, hit.sy + 10))
    : Math.min(height, Math.max(measured.height + 4, hit.sy - 10));
  return <>
    {showPoint && <span aria-hidden="true" className="cartesian-graph-coordinate-point" style={{left:hit.sx,top:hit.sy, "--_mf-cartesian-graph-curve-color":hit.value.color} as CSSProperties} />}
    <div ref={tooltip} role="tooltip" className={`cartesian-graph-hit-tooltip${renderTooltip ? " cartesian-graph-hit-tooltip-custom" : ""}${below ? " cartesian-graph-hit-tooltip-below" : ""}`} data-curve-id={hit.value.id} data-custom={!!renderTooltip} data-below={below} style={{
      "--_mf-cartesian-graph-curve-color":hit.value.color,
      left,
      "--_mf-cartesian-graph-arrow-offset": `${hit.sx-left}px`,
      top,
    } as CSSProperties}>
      {renderTooltip ? custom : <>
      {showDetails && <div className="cartesian-graph-hit-details"><GraphValueText value={hit.value} fields={displayFields} /></div>}
      {showCoordinates && <span className="cartesian-graph-hit-coordinates">{coordinates}</span>}
      </>}
    </div>
  </>;
}

function formatGraphCoordinates(hit: Hit, coordinatePrecision = 5) {
  const precision = Number.isFinite(coordinatePrecision) ? Math.max(1, Math.min(15, Math.trunc(coordinatePrecision))) : 5;
  return `(${Number(hit.x.toPrecision(precision))}, ${Number(hit.y.toPrecision(precision))})`;
}

/** React content rendered into the native JSXGraph infobox. */
export function GraphInfoboxContent({ hit, fields = ["label"], showCoordinates = true, coordinatePrecision }: {
  hit: Hit;
  fields?: readonly GraphTextField[];
  showCoordinates?: boolean;
  coordinatePrecision?: number;
}) {
  return <div className="cartesian-graph-hit-tooltip cartesian-graph-native-tooltip">
    {fields.length > 0 && <div className="cartesian-graph-hit-details"><GraphValueText value={hit.value} fields={fields} /></div>}
    {showCoordinates && <span className="cartesian-graph-hit-coordinates">{formatGraphCoordinates(hit, coordinatePrecision)}</span>}
  </div>;
}

// Native geometry utility is available at runtime but absent from the upstream declarations.
const geometry = (JXG as unknown as { Math: { Geometry: {
  projectCoordsToCurve: (x:number,y:number,t:number,curve:JXG.Functiongraph,board:GraphBoard) => [JXG.Coords,number];
}}}).Math.Geometry;

export type GraphHit = { value: CompiledGraphValue; x:number; y:number; sx:number; sy:number; distance:number };

/** Native hit testing; coordinate evaluation is solely for educational presentation. */
export function inspectGraph(board: GraphBoard | null, curves: GraphEngine["curves"] | undefined, markers: GraphEngine["markers"] | undefined, hover: Point | null, hidden: readonly string[]): GraphHit[] {
  if (!board || !hover) return [];
  const mouse = new JXG.Coords(JXG.COORDS_BY_SCREEN,[hover.x,hover.y],board,false);
  const [,x,y] = mouse.usrCoords;
  const hits: GraphHit[] = [];
  const add = (value: CompiledGraphValue, coords: JXG.Coords) => {
    const [,x,y] = coords.usrCoords;
    if (hidden.includes(value.id) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const [,sx,sy] = coords.scrCoords;
    if (!Number.isFinite(sx) || !Number.isFinite(sy) || sx < 0 || sy < 0 || sx > board.canvasWidth || sy > board.canvasHeight) return;
    hits.push({value,x,y,sx,sy,distance:Math.hypot(sx-hover.x,sy-hover.y)});
  };
  for (const {point,markers: members} of markers?.values() ?? []) {
    // The runtime Point method is missing in JSXGraph's declaration.
    if (!(point as unknown as {hasPoint:(x:number,y:number)=>boolean}).hasPoint(hover.x,hover.y)) continue;
    for (const marker of members) add(marker.value,point.coords);
  }
  for (const {source,element} of curves?.values() ?? []) {
    if (hidden.includes(source.id) || !element.hasPoint(hover.x,hover.y)) continue;
    const [coords] = geometry.projectCoordsToCurve(x,y,x,element,board);
    if (inDomain(source,coords.usrCoords[1])) add(source,coords);
  }
  return hits;
}

/** Choose the nearest native hit, preferring the sidebar selection at exact ties. */
export function nearestGraphHit(hits: readonly GraphHit[], focused: string | null) {
  return hits.reduce<GraphHit | undefined>((best, hit) =>
    !best || hit.distance < best.distance || (hit.distance === best.distance && hit.value.id === focused) ? hit : best, undefined);
}

