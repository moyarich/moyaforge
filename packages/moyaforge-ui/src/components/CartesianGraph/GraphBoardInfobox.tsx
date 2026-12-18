import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import JXG from "jsxgraph";
import type { GraphBoard, GraphEngine, registerGraphBoardCleanup } from "./GraphBoard.js";
import type { CompiledGraphExpression } from "./graphTypes.js";
import type { GraphTextField } from "./GraphValueText.js";
import { inDomain, type Point } from "./graphExpressions.js";
import { GraphInfobox } from "./GraphInfobox.js";
import { GraphInfoboxContent } from "./GraphInfoboxContent.js";

export type GraphHit = {
  value: CompiledGraphExpression;
  point: JXG.Point;
  kind: "curve" | "marker";
  x:number; y:number; sx:number; sy:number; distance:number;
};

/** Read the live JSXGraph point, without projecting or copying coordinates. */
export function readGraphHit(board: GraphBoard, value: CompiledGraphExpression, point: JXG.Point, kind: GraphHit["kind"], hover?: Point): GraphHit | undefined {
  if (board.objects[point.id] !== point) return undefined;
  const [,x,y] = point.coords.usrCoords;
  const [,sx,sy] = point.coords.scrCoords;
  if (![x,y,sx,sy].every(Number.isFinite) || sx < 0 || sy < 0 || sx > board.canvasWidth || sy > board.canvasHeight) return undefined;
  if (kind === "curve" && !inDomain(value,x)) return undefined;
  return {value,point,kind,x,y,sx,sy,distance:hover ? Math.hypot(sx-hover.x,sy-hover.y) : 0};
}

/** Native hit testing; coordinate evaluation is solely for educational presentation. */
export function inspectGraph(board: GraphBoard | null, curves: GraphEngine["curves"] | undefined, markers: GraphEngine["markers"] | undefined, hover: Point | null, hidden: readonly string[], underMouse?: ReadonlySet<unknown>): GraphHit[] {
  if (!board || !hover) return [];
  const hits: GraphHit[] = [];
  const add = (value: CompiledGraphExpression, point: JXG.Point, kind: GraphHit["kind"]) => {
    if (hidden.includes(value.id)) return;
    const hit = readGraphHit(board,value,point,kind,hover);
    if (hit) hits.push(hit);
  };
  for (const {point,marker} of markers?.values() ?? []) {
    // The runtime Point method is missing in JSXGraph's declaration.
    if (!(underMouse ? underMouse.has(point) : (point as unknown as {hasPoint:(x:number,y:number)=>boolean}).hasPoint(hover.x,hover.y))) continue;
    add(marker.value,point,"marker");
  }
  for (const {source,element,inspection} of curves?.values() ?? []) {
    if (hidden.includes(source.id) || !(underMouse ? underMouse.has(element) : element.hasPoint(hover.x,hover.y))) continue;
    inspection.setPositionDirectly(JXG.COORDS_BY_SCREEN, [hover.x, hover.y]);
    add(source,inspection,"curve");
  }
  return hits;
}

/** Choose the nearest native hit, preferring the sidebar selection at exact ties. */
export function nearestGraphHit(hits: readonly GraphHit[], focused: string | null) {
  return hits.reduce<GraphHit | undefined>((best, hit) =>
    !best || hit.distance < best.distance || (hit.distance === best.distance && hit.value.id === focused && best.value.id !== focused) ? hit : best, undefined);
}

/** Native point/glider context, also used by managed expression infoboxes. */
export type GraphInfoboxContext<T = JXG.Point> = {
  board: GraphBoard;
  element: T;
  x: number;
  y: number;
  value?: CompiledGraphExpression;
  /** Native infoboxText, when provided. */
  text?: string;
};
export type GraphInfoboxRenderer<T = JXG.Point> = (context: GraphInfoboxContext<T>) => ReactNode;

const elementRenderers = new WeakMap<GraphBoard, WeakMap<object, GraphInfoboxRenderer>>();
export function registerElementInfobox<T>(board: GraphBoard, element: T, render: GraphInfoboxRenderer<T>) {
  if (!element || typeof element !== "object") return () => {};
  let entries = elementRenderers.get(board);
  if (!entries) { entries = new WeakMap(); elementRenderers.set(board, entries); }
  const renderer = render as unknown as GraphInfoboxRenderer;
  entries.set(element, renderer);
  return () => { if (entries.get(element) === renderer) entries.delete(element); };
}

type NativeInfobox = GraphInfoboxContext & { coordinates?: string };

/** Bridge a single JSXGraph board's native infobox to a persistent React portal. */
export function GraphBoardInfobox({ board, hit, fields, showCoordinates, precision, custom, isCustom, renderInfobox, managedRenderer, registerCleanup }: {
  board: GraphBoard;
  hit?: GraphHit;
  fields?: readonly GraphTextField[];
  showCoordinates: boolean;
  precision?: number;
  custom?: ReactNode;
  isCustom: boolean;
  renderInfobox?: GraphInfoboxRenderer;
  managedRenderer?: boolean;
  registerCleanup: typeof registerGraphBoardCleanup;
}) {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const [native, setNative] = useState<NativeInfobox>();
  const active = useRef<GraphHit | undefined>(undefined);
  const owner = useRef<"managed" | "native" | undefined>(undefined);

  const deactivate = () => {
    const previous = active.current;
    active.current = undefined;
    if (previous && board.objects[previous.point.id] === previous.point) {
      previous.point.setAttribute({ showInfobox: false, ...(previous.kind === "curve" ? { visible: false } : {}) });
    }
  };
  const attach = (target: HTMLDivElement, kind: "managed" | "native", managed?: GraphHit) => {
    const node = board.infobox.rendNode;
    owner.current = kind;
    node.classList.add("cartesian-graph-native-infobox");
    node.setAttribute("role", "tooltip");
    if (managed) {
      node.style.setProperty("--_mf-cartesian-graph-curve-color", managed.value.color);
      node.setAttribute("data-curve-id", managed.value.id);
    } else {
      node.style.removeProperty("--_mf-cartesian-graph-curve-color");
      node.removeAttribute("data-curve-id");
    }
    if (target.parentNode !== node) node.replaceChildren(target);
  };
  const detach = (target: HTMLDivElement) => {
    const node = board.infobox.rendNode;
    owner.current = undefined;
    if (target.parentNode !== node) return;
    target.remove();
    node.classList.remove("cartesian-graph-native-infobox");
    node.removeAttribute("role");
    node.removeAttribute("data-curve-id");
    node.style.removeProperty("--_mf-cartesian-graph-curve-color");
  };

  useLayoutEffect(() => {
    const target = document.createElement("div");
    target.className = "react-infobox-root";
    setPortalHost(target);
    const highlight = board.highlightInfobox;
    const highlightCustom = board.highlightCustomInfobox;
    const showNative = (element: unknown, content: { coordinates?: string; text?: string }) => {
      if (!(element instanceof JXG.Point)) return false;
      if (active.current?.point === element && owner.current === "managed") return true;
      const [, x, y] = element.coords.usrCoords;
      attach(target, "native");
      setNative({ board, element, x, y, ...content });
      return true;
    };
    const reactHighlight: typeof highlight = (x, y, element) => {
      if (showNative(element, { coordinates: `(${x}, ${y})` })) return board;
      detach(target);
      setNative(undefined);
      return highlight.call(board, x, y, element);
    };
    const reactCustom: typeof highlightCustom = (text, element) => {
      if (showNative(element, { text })) return board;
      detach(target);
      setNative(undefined);
      return highlightCustom.call(board, text, element);
    };
    board.highlightInfobox = reactHighlight;
    board.highlightCustomInfobox = reactCustom;
    let released = false;
    const cleanup = () => {
      if (released) return;
      released = true;
      const ownedInfobox = target.parentNode === board.infobox.rendNode;
      deactivate();
      if (ownedInfobox) board.displayInfobox(false);
      detach(target);
      if (board.highlightInfobox === reactHighlight) board.highlightInfobox = highlight;
      if (board.highlightCustomInfobox === reactCustom) board.highlightCustomInfobox = highlightCustom;
    };
    const unregister = registerCleanup(board, cleanup);
    return () => { unregister(); cleanup(); };
  }, [board, registerCleanup]);

  useLayoutEffect(() => {
    if (!portalHost) return;
    const node = board.infobox.rendNode;
    if (!hit || board.objects[hit.point.id] !== hit.point) {
      const managed = owner.current === "managed";
      deactivate();
      if (managed) {
        board.displayInfobox(false);
        detach(portalHost);
      }
      return;
    }
    const changedPoint = active.current?.point !== hit.point;
    if (changedPoint) deactivate();
    active.current = hit;
    attach(portalHost, "managed", hit);
    setNative(undefined);
    if (hit.kind === "curve") {
      const style = getComputedStyle(node);
      const size = Number.parseFloat(style.getPropertyValue("--mf-cartesian-graph-coordinate-size")) || 9;
      const ring = style.getPropertyValue("--mf-cartesian-graph-coordinate-ring").trim()
        || style.getPropertyValue("--_mf-cartesian-graph-background").trim() || "#fff";
      hit.point.setAttribute({ showInfobox: true, visible: true, size: size / 2, strokeWidth: 2, strokeColor: ring, fillColor: hit.value.color });
    } else if (changedPoint || hit.point.getAttribute("showInfobox") !== true) {
      hit.point.setAttribute({ showInfobox: true });
    }
    board.updateInfobox(hit.point);
  }, [board, hit, portalHost]);

  const nativeContext = native && board.objects[native.element.id] === native.element ? native : undefined;
  const renderer = nativeContext && (elementRenderers.get(board)?.get(nativeContext.element) ?? renderInfobox);
  const content = hit && owner.current !== "native"
    ? managedRenderer ? custom : <GraphInfoboxContent hit={hit} fields={fields} showCoordinates={showCoordinates} coordinatePrecision={precision} custom={custom} isCustom={isCustom} />
    : nativeContext
      ? renderer
        ? renderer(nativeContext)
        : <GraphInfobox custom>{nativeContext.text !== undefined
          ? <span dangerouslySetInnerHTML={{ __html: nativeContext.text }} />
          : <span className="cartesian-graph-hit-coordinates">{nativeContext.coordinates}</span>}</GraphInfobox>
      : null;
  useLayoutEffect(() => {
    if (portalHost?.parentNode === board.infobox.rendNode) {
      if (content === null || content === undefined || content === false) board.infobox.rendNode.removeAttribute("role");
      else board.infobox.rendNode.setAttribute("role", "tooltip");
      (board.infobox as JXG.Text & { updateSize(): void }).updateSize();
    }
  });
  return portalHost ? createPortal(content, portalHost) : null;
}
