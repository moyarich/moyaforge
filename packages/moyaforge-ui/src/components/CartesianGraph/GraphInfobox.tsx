import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import JXG from "jsxgraph";
import type { GraphBoard, GraphEngine, registerGraphBoardCleanup } from "./GraphBoard.js";
import type { CompiledGraphValue } from "./graphTypes.js";
import type { GraphTextField } from "./GraphValueText.js";
import { inDomain, type Point } from "./graphExpressions.js";
import { GraphInfoboxContent } from "./GraphInfoboxContent.js";

export type GraphHit = { value: CompiledGraphValue; x:number; y:number; sx:number; sy:number; distance:number };

/** Native hit testing; coordinate evaluation is solely for educational presentation. */
export function inspectGraph(board: GraphBoard | null, curves: GraphEngine["curves"] | undefined, markers: GraphEngine["markers"] | undefined, hover: Point | null, hidden: readonly string[]): GraphHit[] {
  if (!board || !hover) return [];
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
  for (const {source,element,inspection} of curves?.values() ?? []) {
    if (hidden.includes(source.id) || !element.hasPoint(hover.x,hover.y)) continue;
    inspection.setPositionDirectly(JXG.COORDS_BY_SCREEN, [hover.x, hover.y]);
    if (inDomain(source,inspection.coords.usrCoords[1])) add(source,inspection.coords);
  }
  return hits;
}

/** Choose the nearest native hit, preferring the sidebar selection at exact ties. */
export function nearestGraphHit(hits: readonly GraphHit[], focused: string | null) {
  return hits.reduce<GraphHit | undefined>((best, hit) =>
    !best || hit.distance < best.distance || (hit.distance === best.distance && hit.value.id === focused) ? hit : best, undefined);
}

/** A single native inspection point follows the coordinates already projected by JSXGraph. */
export function GraphInfobox({ board, hit, showPoint, fields, showCoordinates, precision, custom, isCustom, registerCleanup }: {
  board: GraphBoard;
  hit?: GraphHit;
  showPoint: boolean;
  fields?: readonly GraphTextField[];
  showCoordinates: boolean;
  precision?: number;
  custom?: ReactNode;
  isCustom: boolean;
  registerCleanup: typeof registerGraphBoardCleanup;
}) {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const point = useRef<(JXG.Point & { prepareUpdate(): void; updateRenderer(): void }) | null>(null);
  useLayoutEffect(() => {
    const marker = board.create("point", [0, 0], {
      name: "", withLabel: false, fixed: true, highlight: false, visible: false,
      showInfobox: true, snapToGrid: false, snapToPoints: false, layer: 11,
      tabindex: -1,
    } as JXG.PointAttributes) as NonNullable<typeof point.current>;
    point.current = marker;
    const target = document.createElement("div");
    target.className = "react-infobox-root";
    setPortalHost(target);
    const node = board.infobox.rendNode;
    const highlight = board.highlightInfobox;
    const managedHighlight: typeof highlight = (x, y, element) => {
      if (element === marker) return board;
      node.classList.remove("cartesian-graph-native-infobox");
      node.removeAttribute("role");
      node.removeAttribute("data-curve-id");
      target.remove();
      return highlight.call(board, x, y, element);
    };
    board.highlightInfobox = managedHighlight;
    const cleanup = () => {
      if (point.current !== marker) return;
      point.current = null;
      target.remove();
      if (board.highlightInfobox === managedHighlight) board.highlightInfobox = highlight;
      board.displayInfobox(false);
      node.classList.remove("cartesian-graph-native-infobox");
      node.removeAttribute("role");
      node.removeAttribute("data-curve-id");
      node.style.removeProperty("--_mf-cartesian-graph-curve-color");
      board.removeObject(marker);
    };
    const unregister = registerCleanup(board, cleanup);
    return () => { unregister(); cleanup(); };
  }, [board, registerCleanup]);

  useLayoutEffect(() => {
    const marker = point.current;
    if (!marker || !portalHost) return;
    const node = board.infobox.rendNode;
    if (!hit) {
      marker.setAttribute({ visible: false });
      if (portalHost.parentNode === node) board.displayInfobox(false);
      return;
    }
    node.classList.add("cartesian-graph-native-infobox");
    node.setAttribute("role", "tooltip");
    if (portalHost.parentNode !== node) node.replaceChildren(portalHost);
    const style = getComputedStyle(node);
    const size = Number.parseFloat(style.getPropertyValue("--mf-cartesian-graph-coordinate-size")) || 9;
    const ring = style.getPropertyValue("--mf-cartesian-graph-coordinate-ring").trim()
      || style.getPropertyValue("--_mf-cartesian-graph-background").trim() || "#fff";
    marker.setPositionDirectly(JXG.COORDS_BY_USER, [hit.x, hit.y]);
    marker.setAttribute({ visible: showPoint, size: size / 2, strokeWidth: 2, strokeColor: ring, fillColor: hit.value.color });
    marker.prepareUpdate();
    marker.update();
    marker.updateRenderer();
    node.style.setProperty("--_mf-cartesian-graph-curve-color", hit.value.color);
    node.setAttribute("data-curve-id", hit.value.id);

    board.updateInfobox(marker);
    board.displayInfobox(true);
    (board.infobox as JXG.Text & { updateSize(): void }).updateSize();
  }, [board, hit, showPoint, fields, showCoordinates, precision, custom, isCustom, portalHost]);
  return portalHost ? createPortal(<GraphInfoboxContent hit={hit} fields={fields} showCoordinates={showCoordinates} coordinatePrecision={precision} custom={custom} isCustom={isCustom} />, portalHost) : null;
}
