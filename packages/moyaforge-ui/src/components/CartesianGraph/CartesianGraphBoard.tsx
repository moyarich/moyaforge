import { useEffect, useLayoutEffect, useId, useRef, useState, type PointerEvent, type Dispatch, type RefObject, type SetStateAction } from "react";
import JXG from "jsxgraph";
import { createPortal } from "react-dom";
import type { CompiledGraphValue, GraphBounds, CurveTooltipRenderer, GraphInteractionConfig, GraphBoardOptions } from "./graphTypes.js";
import type { GraphTextField } from "./GraphValueText.js";
import { reconcileNativeExpressions, reconcileNativeMarkers, type NativeMarker } from "./graphExpressions.js";
import { GraphCurveTooltip, GraphInfoboxContent, inspectGraph, nearestGraphHit, type GraphHit } from "./GraphCurveTooltip.js";
import { isGraphBounds } from "./graphViewport.js";

/** Resolved public CSS theme tokens passed to the native JSXGraph elements. */
export type GraphBoardTheme = {
  axisColor: string;
  gridColor: string;
  tickColor: string;
  axisOpacity: number;
  gridOpacity: number;
  tickOpacity: number;
  axisDash: number;
  gridWidth: number;
  tickFontSize: number;
  tickDistance: number;
  curveWidth: number;
  selectedCurveWidth: number;
  dimmedOpacity: number;
  endpointSize: number;
  discreteSize: number;
  endpointRingWidth: number;
  endpointBackground: string;
};

export function readGraphBoardTheme(element: HTMLElement): GraphBoardTheme {
  const style = getComputedStyle(element);
  const token = (key: string, fallback: string) => style.getPropertyValue("--_mf-cartesian-graph-" + key).trim() || fallback;
  const number = (key: string, fallback: number, min = 0, max = 1000) => {
    const value = Number.parseFloat(token(key, String(fallback)));
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  };
  // JSXGraph accepts a dash style index rather than a Canvas dash array.
  const dash = token("axis-dash", "4 3");
  const dashIndex = /^[0-6]$/.test(dash) ? Number(dash) : dash === "none" ? 0 : 2;
  return {
    axisColor: token("axis-color", style.color),
    gridColor: token("grid-color", style.color),
    tickColor: token("tick-color", style.color),
    axisOpacity: number("axis-opacity", .45, 0, 1),
    gridOpacity: number("grid-opacity", .10, 0, 1),
    tickOpacity: number("tick-opacity", .65, 0, 1),
    axisDash: dashIndex,
    gridWidth: number("grid-width", 1, .1),
    tickFontSize: number("tick-font-size", Number.parseFloat(token("tick-font", "11px system-ui")) || 11, 1, 64),
    tickDistance: 65 / number("grid-density", 1.35, .1, 5),
    curveWidth: number("curve-width", 1.8, .1),
    selectedCurveWidth: number("selected-curve-width", 3, .1),
    dimmedOpacity: number("dimmed-opacity", .35, 0, 1),
    endpointSize: number("endpoint-size",8,1),
    discreteSize: number("discrete-size",7,1),
    endpointRingWidth: number("open-ring-width",1.5,.1),
    endpointBackground: token("endpoint-background",token("background","#fff")),
  };
}

/** Native JSXGraph board. All native operations are available. */
export type GraphBoard = JXG.Board;
/** Called when a board is ready. Optionally return a cleanup function for native objects/listeners. */
export type GraphBoardReadyHandler = (board: GraphBoard) => void | (() => void);

type ManagedCurve = { source: CompiledGraphValue; element: JXG.Functiongraph };
export type GraphEngine = {
  board: GraphBoard;
  curves: Map<string, ManagedCurve>;
  markers: Map<string, NativeMarker>;
};

function axisAttributes(theme: GraphBoardTheme) {
  const defaults = {
    name: "",
    withLabel: false,
    visible: true,
    fixed: true,
    highlight: false,
    firstArrow: false,
    lastArrow: false,
    strokeColor: theme.axisColor,
    strokeOpacity: theme.axisOpacity,
    strokeWidth: theme.gridWidth,
    dash: theme.axisDash,
    label: { display: "internal" as const, fontSize: theme.tickFontSize, strokeColor: theme.tickColor, highlight: false },
    ticks: {
      visible: true,
      drawLabels: true,
      drawZero: false,
      insertTicks: true,
      minorTicks: 0,
      minTicksDistance: Math.max(1, Math.round(theme.tickDistance)),
      majorHeight: 4,
      strokeColor: theme.tickColor,
      strokeOpacity: theme.tickOpacity,
      label: { display: "internal" as const, fontSize: theme.tickFontSize, strokeColor: theme.tickColor, highlight: false },
    },
  };
  return defaults;
}

function gridAttributes(theme: GraphBoardTheme) {
  const defaults = { visible: true, highlight: false, fixed: true, majorStep: "auto", minorElements: 0,
    major: { face: "line", strokeColor: theme.gridColor, strokeOpacity: theme.gridOpacity, strokeWidth: theme.gridWidth, drawZero: false } };
  return defaults;
}

/** Create a single native rendering surface; the React shell owns layout and actions. */
export function createGraphEngine(host: HTMLDivElement, view: GraphBounds, theme: GraphBoardTheme, options?: GraphBoardOptions, controlledViewport = false): GraphEngine {
  // Educational defaults are initial values only; explicit native options win.
  const { boundingBox: _alias, boundingbox: _initial, ...native } = options ?? {};
  const attributes = {
    renderer: "svg", axis: true, keepAspectRatio: false,
    showNavigation: false, showCopyright: false, showInfobox: false,
    showFullscreen: false, showScreenshot: false,
    boundingbox: [...view] as GraphBounds,
    pan: { enabled: true, needShift: false, needTwoFingers: false },
    zoom: { enabled: true, wheel: true, needShift: false, factorX: 1.25, factorY: 1.25 },
    defaultAxes: { x: axisAttributes(theme), y: axisAttributes(theme) },
    grid: gridAttributes(theme),
    ...native,
    infobox: { anchorX: "middle", anchorY: "bottom", distanceX: 0, distanceY: 12, ...native.infobox },
    ...(options?.axis !== undefined || options?.defaultAxes !== undefined || options?.theme !== undefined
      ? { defaultAxes: options?.defaultAxes ?? {} } : {}),
    ...(options?.theme !== undefined && options.grid === undefined ? {grid: true} : {}),
    // Without an explicit native resize policy, preserve the viewport during React layout changes.
    resize: options?.resize ?? { enabled: false, throttle: 0 },
    ...(controlledViewport ? { boundingbox: [...view] as GraphBounds } : {}),
  };
  const board = JXG.JSXGraph.initBoard(host, attributes as Partial<JXG.BoardAttributes>);
  return { board, curves: new Map(), markers: new Map() };
}

/** Avoid feeding native floating-point roundoff back into the board on every update. */
export function sameGraphBounds(a: GraphBounds, b: GraphBounds) {
  return a.every((value, i) => Math.abs(value - b[i]) <= 1e-10 * Math.max(1, Math.abs(value), Math.abs(b[i])));
}

const boardCleanups = new WeakMap<GraphBoard, Set<() => void>>();
const disposedBoards = new WeakSet<GraphBoard>();

/** Release child-owned geometry before JSXGraph destroys its renderer. */
export function registerGraphBoardCleanup(board: GraphBoard, cleanup: () => void): () => void {
  if (disposedBoards.has(board)) { cleanup(); return () => {}; }
  let cleanups = boardCleanups.get(board);
  if (!cleanups) { cleanups = new Set(); boardCleanups.set(board, cleanups); }
  cleanups.add(cleanup);
  return () => { cleanups.delete(cleanup); };
}

export function disposeGraphEngine(engine: GraphEngine) {
  const board = engine.board;
  if (disposedBoards.has(board)) return;
  disposedBoards.add(board);
  const cleanups = boardCleanups.get(board);
  boardCleanups.delete(board);
  try {
    for (const cleanup of [...(cleanups ?? [])].reverse()) cleanup();
  } finally {
    JXG.JSXGraph.freeBoard(board);
  }
}

type EngineOptions = {
  view: GraphBounds;
  setView: Dispatch<SetStateAction<GraphBounds>>;
  values: readonly CompiledGraphValue[];
  hidden: readonly string[];
  focused: string | null;
  onBoardReady?: GraphBoardReadyHandler;
  boardOptions?: GraphBoardOptions;
  controlledViewport?: boolean;
  showEndpoints: boolean;
};

/** Own the native board lifetime, synchronize its viewport and reconcile managed graph objects. */
export function useJSXGraphEngine(host: RefObject<HTMLDivElement | null>, options: EngineOptions) {
  const current = useRef(options);
  current.current = options;
  const [engine, setEngine] = useState<GraphEngine | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [theme, setTheme] = useState<GraphBoardTheme | null>(null);
  const syncing = useRef(false);
  const releaseConsumer = useRef<(() => void) | undefined>(undefined);
  const appliedView = useRef<{board:GraphBoard; view:GraphBounds} | null>(null);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    let owned: GraphEngine | undefined;
    let pendingFrame = 0;
    const refreshTheme = () => {
      const next = readGraphBoardTheme(element);
      setTheme(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
      return next;
    };
    const measure = () => {
      const w = element.clientWidth, h = element.clientHeight;
      if (w <= 0 || h <= 0) return;
      setSize(previous => previous.w === w && previous.h === h ? previous : { w, h });
      if (owned) {
        const board = owned.board;
        // Native resizeContainer preserves the existing bounding box.
        if (current.current.boardOptions?.resize === undefined && (board.canvasWidth !== w || board.canvasHeight !== h)) {
          board.resizeContainer(w,h,true);
        }
      } else {
        const initial = current.current;
        owned = createGraphEngine(element, initial.view, refreshTheme(), initial.boardOptions, initial.controlledViewport);
        const board = owned.board;
        // Adopt the actual native viewport (including unit/origin, aspect ratio and limits).
        appliedView.current = {board,view:initial.view};
        if (!initial.controlledViewport) initial.setView(board.getBoundingBox());
        board.on("boundingbox", () => {
          if (syncing.current) return;
          const next = board.getBoundingBox();
          if (!isGraphBounds(next)) {
            syncing.current = true;
            try { board.setBoundingBox(current.current.view, board.keepaspectratio); }
            finally { syncing.current = false; }
            return;
          }
          current.current.setView(previous => sameGraphBounds(previous, next) ? previous : [...next]);
          if (current.current.controlledViewport) {
            // Native navigation is optimistic. Reconcile with the latest accepted React prop before painting.
            cancelAnimationFrame(pendingFrame);
            pendingFrame = requestAnimationFrame(() => {
              if (!owned) return;
              syncing.current = true;
              try { if (!sameGraphBounds(board.getBoundingBox(), current.current.view)) board.setBoundingBox(current.current.view, board.keepaspectratio, "update"); }
              finally { syncing.current = false; }
            });
          }
        });
        setEngine(owned);
      }
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    // Watch only ancestors, not the constantly changing native SVG subtree.
    const mutation = new MutationObserver(refreshTheme);
    for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
      mutation.observe(ancestor, { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-mode", "data-color-scheme"] });
    }
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    preference.addEventListener("change", refreshTheme);
    return () => {
      cancelAnimationFrame(pendingFrame);
      resize.disconnect();
      mutation.disconnect();
      preference.removeEventListener("change", refreshTheme);
      try { releaseConsumer.current?.(); }
      finally {
        releaseConsumer.current = undefined;
        if (owned) disposeGraphEngine(owned);
        setEngine(null);
      }
    };
  }, [host]);

  const { view, values, hidden, focused, onBoardReady, showEndpoints } = options;

  useLayoutEffect(() => {
    if (!engine) return;
    syncing.current = true;
    try {
      const board = engine.board;
      const previous = appliedView.current;
      appliedView.current = {board,view};
      if (previous?.board === board && previous.view === view && !options.controlledViewport) return;
      if (isGraphBounds(view) && !sameGraphBounds(board.getBoundingBox(),view)) board.setBoundingBox(view,board.keepaspectratio,"update");
    }
    finally { syncing.current = false; }
  }, [engine, view, options.controlledViewport]);


  useLayoutEffect(() => {
    if (!engine || !theme) return;
    reconcileNativeExpressions(engine,values,hidden,focused,theme);
  }, [engine,values,hidden,focused,theme]);

  // Only integer samples require viewport-dependent membership. Native endpoints move with the board.
  const markerView = values.some(value => value.integerOnly && !hidden.includes(value.id)) ? view : null;
  useLayoutEffect(() => {
    if (!engine || !theme) return;
    const {board,markers} = engine;
    if (!markers.size && !values.some(value => value.integerOnly || (showEndpoints && value.domain))) return;
    board.suspendUpdate();
    try {
      reconcileNativeMarkers(board,markers,values,hidden,focused,board.getBoundingBox(),showEndpoints,theme);
    } finally {
      board.unsuspendUpdate();
    }
  }, [engine,values,hidden,focused,markerView,theme,showEndpoints]);

  useLayoutEffect(() => {
    if (!engine || !onBoardReady) return;
    const cleanup = onBoardReady(engine.board);
    let active = true;
    const release = () => {
      if (!active) return;
      active = false;
      if (typeof cleanup === "function") cleanup();
    };
    releaseConsumer.current = release;
    return () => {
      release();
      if (releaseConsumer.current === release) releaseConsumer.current = undefined;
    };
  }, [engine, onBoardReady]);

  return { size, board: engine?.board ?? null, curves: engine?.curves, markers: engine?.markers };
}

/** A single native inspection point follows the coordinates already projected by JSXGraph. */
function NativeCurveInfobox({ board, hit, showPoint, fields, showCoordinates, precision, autoPlacement }: {
  board: GraphBoard;
  hit: GraphHit;
  showPoint: boolean;
  fields?: readonly GraphTextField[];
  showCoordinates: boolean;
  precision?: number;
  autoPlacement: boolean;
}) {
  const [portalHost, setPortalHost] = useState<HTMLSpanElement | null>(null);
  const point = useRef<(JXG.Point & { prepareUpdate(): void; updateRenderer(): void }) | null>(null);
  useLayoutEffect(() => {
    const marker = board.create("point", [0, 0], {
      name: "", withLabel: false, fixed: true, highlight: false, visible: false,
      showInfobox: true, snapToGrid: false, snapToPoints: false, layer: 11,
      tabindex: -1,
    } as JXG.PointAttributes) as NonNullable<typeof point.current>;
    point.current = marker;
    const target = document.createElement("span");
    setPortalHost(target);
    const node = board.infobox.rendNode;
    node.classList.add("cartesian-graph-native-infobox");
    node.setAttribute("role", "tooltip");
    const cleanup = () => {
      if (point.current !== marker) return;
      point.current = null;
      target.remove();
      board.displayInfobox(false);
      node.classList.remove("cartesian-graph-native-infobox");
      node.removeAttribute("role");
      node.removeAttribute("data-curve-id");
      node.removeAttribute("data-anchor-x");
      node.removeAttribute("data-anchor-y");
      if (autoPlacement) board.infobox.setAttribute({ anchorX: "middle", anchorY: "bottom", distanceY: 12 } as JXG.TextAttributes);
      node.style.removeProperty("--_mf-cartesian-graph-curve-color");
      board.removeObject(marker);
    };
    const unregister = registerGraphBoardCleanup(board, cleanup);
    return () => { unregister(); cleanup(); };
  }, [board, autoPlacement]);

  useLayoutEffect(() => {
    const marker = point.current;
    if (!marker || !portalHost) return;
    const node = board.infobox.rendNode;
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

    // Only customize the managed update; consumer-native point infobox handlers stay intact.
    const highlight = board.highlightInfobox;
    board.highlightInfobox = (x, y, element) => element === marker
      ? board.highlightCustomInfobox("", marker)
      : highlight.call(board, x, y, element);
    try {
      board.updateInfobox(marker);
      // JSXGraph may replace its text children; React owns only this stable host.
      node.appendChild(portalHost);
      if (autoPlacement) {
        // Select native text anchors near board edges instead of positioning an overlay.
        const half = node.offsetWidth / 2;
        const anchorX = hit.sx < half ? "left" : hit.sx > board.canvasWidth - half ? "right" : "middle";
        const anchorY = hit.sy < node.offsetHeight + 12 && hit.sy < board.canvasHeight / 2 ? "top" : "bottom";
        if (node.dataset.anchorX !== anchorX || node.dataset.anchorY !== anchorY) {
          node.dataset.anchorX = anchorX;
          node.dataset.anchorY = anchorY;
          board.infobox.setAttribute({ anchorX, anchorY, distanceY: anchorY === "top" ? -12 : 12 } as JXG.TextAttributes);
          board.updateInfobox(marker);
          node.appendChild(portalHost);
        }
      }
      // JSXGraph skips infobox size measurement by default; centered rich text needs it.
      (board.infobox as JXG.Text & { updateSize(): void }).updateSize();
    }
    finally { board.highlightInfobox = highlight; }
  }, [board, hit, showPoint, fields, showCoordinates, precision, autoPlacement, portalHost]);
  return portalHost ? createPortal(<GraphInfoboxContent hit={hit} fields={fields} showCoordinates={showCoordinates} coordinatePrecision={precision} />, portalHost) : null;
}

/** Native JSXGraph surface with an optional React tooltip renderer. */
export function CartesianGraphBoard({ values, hidden, focused, view, setView, showCoordinates, showEndpoints, tooltipFields, renderTooltip, debugKeepTooltips, interaction, onBoardReady, boardOptions, inspectionReset, controlledViewport }: {
  values: readonly CompiledGraphValue[];
  hidden: readonly string[];
  focused: string | null;
  view: GraphBounds;
  setView: React.Dispatch<React.SetStateAction<GraphBounds>>;
  showCoordinates: boolean;
  showEndpoints: boolean;
  tooltipFields?: readonly GraphTextField[] | false;
  renderTooltip?: CurveTooltipRenderer;
  debugKeepTooltips?: boolean;
  interaction?: GraphInteractionConfig;
  onBoardReady?: GraphBoardReadyHandler;
  boardOptions?: GraphBoardOptions;
  inspectionReset: number;
  controlledViewport?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const host = useRef<HTMLDivElement>(null);
  const { size, board, curves, markers } = useJSXGraphEngine(host, { values, hidden, focused, view, setView, onBoardReady, boardOptions, controlledViewport, showEndpoints });
  const { w, h } = size;
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const pointers = useRef(new Set<number>());
  const inspectPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.buttons !== 0 || pointers.current.size || interaction?.hover === false) return;
    if (!board) return;
    const [x,y] = board.getMousePosition(event.nativeEvent);
    setHover(x >= 0 && x <= board.canvasWidth && y >= 0 && y <= board.canvasHeight ? { x,y } : null);
  };
  useEffect(() => {
    const end = (event: globalThis.PointerEvent) => {
      pointers.current.delete(event.pointerId);
      if (!pointers.current.size) setDragging(false);
    };
    const blur = () => { pointers.current.clear(); setDragging(false); setHover(null); };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", blur);
    };
  }, []);
  const inspected = inspectGraph(board, curves, markers, interaction?.hover === false ? null : hover, hidden);
  const nearest = dragging ? undefined : nearestGraphHit(inspected, focused);
  const [retained, setRetained] = useState<typeof nearest>();
  useEffect(() => {
    if (debugKeepTooltips && nearest) setRetained(previous => previous?.value === nearest.value && previous.x === nearest.x && previous.y === nearest.y ? previous : nearest);
  }, [debugKeepTooltips, nearest]);
  useEffect(() => { if (!debugKeepTooltips) setRetained(undefined); }, [debugKeepTooltips]);
  useEffect(() => { setHover(null); setRetained(undefined); }, [inspectionReset]);
  const savedCoords = board && debugKeepTooltips && retained && !hidden.includes(retained.value.id) && values.includes(retained.value)
    ? new JXG.Coords(JXG.COORDS_BY_USER,[retained.x,retained.y],board,false).scrCoords : undefined;
  const saved = savedCoords && retained ? { ...retained,sx:savedCoords[1],sy:savedCoords[2] } : undefined;
  const hit = dragging || interaction?.hover === false ? undefined : nearest ?? (saved && saved.sx >= 0 && saved.sx <= w && saved.sy >= 0 && saved.sy <= h ? saved : undefined);
  const hasMarker = !!hit && !!markers && [...markers.values()].some(native => native.markers.some(marker => marker.value.id === hit.value.id && marker.x === hit.x && marker.y === hit.y));
  const nativeTooltip = !!board && !renderTooltip && board.infobox.rendNode instanceof HTMLElement;
  const tooltipEnabled = tooltipFields !== false && (showCoordinates || (tooltipFields ?? ["label"]).length > 0);
  const cursor = dragging ? "grabbing" : nearest && tooltipFields !== false && (showCoordinates || renderTooltip || tooltipFields === undefined || tooltipFields?.length) ? "none" : boardOptions?.pan?.enabled === false ? "default" : "grab";
  return <div className="cartesian-graph-board-wrap"
    onPointerDownCapture={event => {
      if (event.button !== 0) return;
      pointers.current.add(event.pointerId); setHover(null); setDragging(true);
    }}
    onPointerMoveCapture={inspectPointer}
    onPointerUpCapture={event => { pointers.current.delete(event.pointerId); if (!pointers.current.size) { setDragging(false); inspectPointer(event); } }}
    onPointerLeave={() => setHover(null)}>
    <div id={`cartesian-graph-board-${id}`} ref={host} className={`cartesian-graph-board cartesian-graph-cursor-${cursor}`} data-engine="jsxgraph" data-cursor={cursor} />
    {hit && nativeTooltip && tooltipEnabled && board && <NativeCurveInfobox board={board} hit={hit} showPoint={!hasMarker} fields={tooltipFields} showCoordinates={showCoordinates} precision={interaction?.coordinatePrecision} autoPlacement={boardOptions?.infobox === undefined} />}
    {hit && !nativeTooltip && <GraphCurveTooltip hit={hit} coordinatePrecision={interaction?.coordinatePrecision} showPoint={!hasMarker} width={w} height={h} fields={tooltipFields} renderTooltip={renderTooltip} showCoordinates={showCoordinates} />}
  </div>;
}

