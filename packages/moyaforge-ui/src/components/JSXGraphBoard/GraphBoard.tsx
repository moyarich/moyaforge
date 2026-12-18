import { connectGraphElements } from "./graphElements.js";
import type { GraphSidebarItem } from "./GraphSidebar.js";
import { readGraphBoardTheme, type GraphBoardTheme } from "./graphTheme.js";
import {
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  useCallback,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import JXG from "jsxgraph";
import type {
  GraphBounds,
  GraphInteractionConfig,
  GraphBoardOptions,
} from "./graphTypes.js";
import type { GraphTextField } from "./GraphValueText.js";
import {
  GraphBoardInfobox,
  nearestGraphHit,
  readGraphHit,
  type GraphHit,
  type GraphInfoboxRenderer,
  type NativeInfoboxCandidate,
} from "./GraphBoardInfobox.js";
export const defaultBounds: GraphBounds = [-4, 24, 24, -6];

/** Validate requested viewport bounds before handing them to JSXGraph. */
export function isGraphBounds(bounds: GraphBounds): boolean {
  const [left, top, right, bottom] = bounds;
  const width = right - left,
    height = top - bottom;
  return (
    bounds.every(Number.isFinite) &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width >= 1e-8 &&
    height >= 1e-8 &&
    width <= 1e12 &&
    height <= 1e12
  );
}

/** Native JSXGraph board. All native operations are available. */
export type GraphBoard = JXG.Board;
/** Called when a board is ready. Optionally return a cleanup function for native objects/listeners. */
export type GraphBoardReadyHandler = (board: GraphBoard) => void | (() => void);

type GraphEngine = ReturnType<typeof connectGraphElements>;

function axisAttributes(theme: GraphBoardTheme) {
  return {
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
    label: {
      display: "internal" as const,
      fontSize: theme.tickFontSize,
      strokeColor: theme.tickColor,
      highlight: false,
    },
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
      label: {
        display: "internal" as const,
        fontSize: theme.tickFontSize,
        strokeColor: theme.tickColor,
        highlight: false,
      },
    },
  };
}

function gridAttributes(theme: GraphBoardTheme) {
  return {
    visible: true,
    highlight: false,
    fixed: true,
    majorStep: "auto",
    minorElements: 0,
    major: {
      face: "line",
      strokeColor: theme.gridColor,
      strokeOpacity: theme.gridOpacity,
      strokeWidth: theme.gridWidth,
      drawZero: false,
    },
  };
}

/** Create a single native rendering surface; the React shell owns layout and actions. */
export function createGraphEngine(
  host: HTMLDivElement,
  view: GraphBounds,
  theme: GraphBoardTheme,
  options?: GraphBoardOptions,

  onConstructionsChange?: (values: GraphSidebarItem[]) => void,
): GraphEngine {
  // Educational defaults are initial values only; explicit native options win.
  const {
    boundingBox: _alias,
    boundingbox: _initial,
    ...native
  } = options ?? {};
  const attributes = {
    renderer: "svg",
    axis: true,
    keepAspectRatio: false,
    showNavigation: false,
    showCopyright: false,
    showInfobox: false,
    showFullscreen: false,
    showScreenshot: false,
    boundingbox: [...view] as GraphBounds,
    pan: { enabled: true, needShift: false, needTwoFingers: false },
    zoom: {
      enabled: true,
      wheel: true,
      needShift: false,
      factorX: 1.25,
      factorY: 1.25,
    },
    defaultAxes: { x: axisAttributes(theme), y: axisAttributes(theme) },
    grid: gridAttributes(theme),
    ...native,
    infobox: {
      anchorX: "middle",
      anchorY: "bottom",
      distanceX: 0,
      distanceY: 12,
      ...native.infobox,
    },
    ...(options?.axis !== undefined ||
    options?.defaultAxes !== undefined ||
    options?.theme !== undefined
      ? { defaultAxes: options?.defaultAxes ?? {} }
      : {}),
    ...(options?.theme !== undefined && options.grid === undefined
      ? { grid: true }
      : {}),
    // Without an explicit native resize policy, preserve the viewport during React layout changes.
    resize: options?.resize ?? { enabled: false, throttle: 0 },
  };
  const board = JXG.JSXGraph.initBoard(
    host,
    attributes as Partial<JXG.BoardAttributes>,
  );
  boardCleanups.set(board, new Set());
  return connectGraphElements(board, theme, onConstructionsChange);
}

/** Avoid feeding native floating-point roundoff back into the board on every update. */
export function sameGraphBounds(a: GraphBounds, b: GraphBounds) {
  return a.every(
    (value, i) =>
      Math.abs(value - b[i]) <=
      1e-10 * Math.max(1, Math.abs(value), Math.abs(b[i])),
  );
}

const boardCleanups = new WeakMap<GraphBoard, Set<() => void>>();

/**
 * Schedule cleanup before JSXGraph frees the renderer.
 * @returns An idempotent release function suitable for a React effect cleanup.
 * Calling it early runs the cleanup immediately and removes it from the board queue.
 */
export function registerGraphBoardCleanup(
  board: GraphBoard,
  cleanup: () => void,
): () => void {
  const cleanups = boardCleanups.get(board);
  if (!cleanups) {
    cleanup();
    return () => {};
  }
  // Both React unmount and board disposal can release the same resource.
  const release = () => {
    if (cleanups.delete(release)) cleanup();
  };
  cleanups.add(release);
  return release;
}

/** Release registered resources in reverse order, then free the native board. Safe to call twice. */
export function disposeGraphEngine(engine: GraphEngine) {
  const board = engine.board;
  const cleanups = boardCleanups.get(board);
  if (!cleanups) return;
  boardCleanups.delete(board);
  engine.dispose();
  try {
    for (const cleanup of [...cleanups].reverse()) cleanup();
  } finally {
    JXG.JSXGraph.freeBoard(board);
  }
}

type EngineOptions = {
  view: GraphBounds;
  setView: Dispatch<SetStateAction<GraphBounds>>;

  onConstructionsChange: (values: GraphSidebarItem[]) => void;
  hidden: readonly string[];
  focused: string | null;
  onBoardReady?: GraphBoardReadyHandler;
  boardOptions?: GraphBoardOptions;
  controlledViewport?: boolean;
};

/** Own the native board lifetime, synchronize its viewport and reconcile managed graph objects. */
export function useJSXGraphEngine(
  host: RefObject<HTMLDivElement | null>,
  options: EngineOptions,
) {
  const current = useRef(options);
  current.current = options;
  const [engine, setEngine] = useState<GraphEngine | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [theme, setTheme] = useState<GraphBoardTheme | null>(null);
  const syncing = useRef(false);
  const releaseConsumer = useRef<(() => void) | undefined>(undefined);
  const appliedView = useRef<{ board: GraphBoard; view: GraphBounds } | null>(
    null,
  );

  const applyView = useCallback((board: GraphBoard, view: GraphBounds) => {
    if (!isGraphBounds(view) || sameGraphBounds(board.getBoundingBox(), view))
      return;
    syncing.current = true;
    try {
      board.setBoundingBox(view, board.keepaspectratio, "update");
    } finally {
      syncing.current = false;
    }
  }, []);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    let owned: GraphEngine | undefined;
    let pendingFrame = 0;
    const refreshTheme = () => {
      const next = readGraphBoardTheme(element);
      setTheme((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
      return next;
    };
    const measure = () => {
      const w = element.clientWidth,
        h = element.clientHeight;
      if (w <= 0 || h <= 0) return;
      setSize((previous) =>
        previous.w === w && previous.h === h ? previous : { w, h },
      );
      if (owned) {
        const board = owned.board;
        // Native resizeContainer preserves the existing bounding box.
        if (
          current.current.boardOptions?.resize === undefined &&
          (board.canvasWidth !== w || board.canvasHeight !== h)
        ) {
          board.resizeContainer(w, h, true);
        }
      } else {
        const initial = current.current;
        owned = createGraphEngine(
          element,
          initial.view,
          refreshTheme(),
          initial.boardOptions,
          initial.onConstructionsChange,
        );
        const board = owned.board;
        // Adopt the actual native viewport (including unit/origin, aspect ratio and limits).
        appliedView.current = { board, view: initial.view };
        if (!initial.controlledViewport)
          initial.setView(board.getBoundingBox());
        board.on("boundingbox", () => {
          if (syncing.current) return;
          const next = board.getBoundingBox();
          if (!isGraphBounds(next)) {
            syncing.current = true;
            try {
              board.setBoundingBox(current.current.view, board.keepaspectratio);
            } finally {
              syncing.current = false;
            }
            return;
          }
          current.current.setView(next);
          if (current.current.controlledViewport) {
            // Native navigation is optimistic. Reconcile with the latest accepted React prop before painting.
            cancelAnimationFrame(pendingFrame);
            pendingFrame = requestAnimationFrame(() => {
              if (owned) applyView(board, current.current.view);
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
    for (
      let ancestor = element.parentElement;
      ancestor;
      ancestor = ancestor.parentElement
    ) {
      mutation.observe(ancestor, {
        attributes: true,
        attributeFilter: [
          "class",
          "style",
          "data-theme",
          "data-mode",
          "data-color-scheme",
        ],
      });
    }
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    preference.addEventListener("change", refreshTheme);
    return () => {
      cancelAnimationFrame(pendingFrame);
      resize.disconnect();
      mutation.disconnect();
      preference.removeEventListener("change", refreshTheme);
      try {
        releaseConsumer.current?.();
      } finally {
        releaseConsumer.current = undefined;
        if (owned) disposeGraphEngine(owned);
        setEngine(null);
      }
    };
  }, [host, applyView]);

  const {
    view,

    hidden,
    focused,
    onBoardReady,
  } = options;

  useLayoutEffect(() => {
    if (!engine) return;
    const { board } = engine;
    const previous = appliedView.current;
    appliedView.current = { board, view };
    if (
      options.controlledViewport ||
      previous?.board !== board ||
      previous.view !== view
    )
      applyView(board, view);
  }, [engine, view, options.controlledViewport, applyView]);

  useLayoutEffect(() => {
    if (engine && theme) engine.update(theme, hidden, focused);
  }, [engine, theme, hidden, focused]);

  useLayoutEffect(() => {
    if (!engine || !onBoardReady) return;
    const cleanup = onBoardReady(engine.board);
    if (typeof cleanup !== "function") return;
    const release = registerGraphBoardCleanup(engine.board, cleanup);
    releaseConsumer.current = release;
    return release;
  }, [engine, onBoardReady]);

  return {
    size,
    board: engine?.board ?? null,
    engine,
  };
}

/** Native JSXGraph surface with an optional React tooltip renderer. */
export function GraphBoardSurface({
  onConstructionsChange,
  constructions,
  hidden,
  focused,
  view,
  setView,
  showCoordinates,
  tooltipFields,
  renderInfobox,
  debugKeepTooltips,
  interaction,
  onBoardReady,
  boardOptions,
  inspectionReset,
  controlledViewport,
}: {
  constructions: readonly GraphSidebarItem[];
  onConstructionsChange: (values: GraphSidebarItem[]) => void;
  hidden: readonly string[];
  focused: string | null;
  view: GraphBounds;
  setView: React.Dispatch<React.SetStateAction<GraphBounds>>;
  showCoordinates: boolean;
  tooltipFields?: readonly GraphTextField[] | false;
  renderInfobox?: GraphInfoboxRenderer;
  debugKeepTooltips?: boolean;
  interaction?: GraphInteractionConfig;
  onBoardReady?: GraphBoardReadyHandler;
  boardOptions?: GraphBoardOptions;
  inspectionReset: number;
  controlledViewport?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const host = useRef<HTMLDivElement>(null);
  const { size, board, engine } = useJSXGraphEngine(host, {
    onConstructionsChange,

    hidden,
    focused,
    view,
    setView,
    onBoardReady,
    boardOptions,
    controlledViewport,
  });
  const { w, h } = size;
  const hover = useRef<{ x: number; y: number } | null>(null);
  const nativePoint = useRef<NativeInfoboxCandidate | undefined>(undefined);
  const [nearest, setNearest] = useState<GraphHit | undefined>(undefined);
  const [retained, setRetained] = useState<GraphHit | undefined>(undefined);
  const [dragging, setDragging] = useState(false);
  const hoverPolicy = {
    hidden,
    focused,
    hasTargets: constructions.length > 0,
    hoverEnabled: interaction?.hover !== false,
    debugKeepTooltips,
  };
  const policy = useRef(hoverPolicy);
  policy.current = hoverPolicy;
  const inspect = useCallback(
    (underMouse?: ReadonlySet<unknown>) => {
      const current = policy.current;
      const hit = nearestGraphHit(
        engine && current.hoverEnabled && hover.current
          ? engine.inspect(hover.current, underMouse)
          : [],
        current.focused,
      );
      setNearest(hit);
      if (current.debugKeepTooltips && hit) setRetained(hit);
    },
    [board, engine],
  );

  useEffect(() => {
    if (!board) return;
    const element = host.current;
    const clearHover = () => {
      hover.current = null;
      setNearest(undefined);
    };
    const clear = () => {
      clearHover();
      setDragging(false);
    };
    const move = (
      event: MouseEvent | PointerEvent,
      mode = board.BOARD_MODE_NONE,
    ) => {
      const busy = mode !== board.BOARD_MODE_NONE || event.buttons !== 0;
      setDragging(busy);
      if (
        busy ||
        !policy.current.hoverEnabled ||
        ("pointerType" in event && event.pointerType !== "mouse")
      ) {
        clearHover();
        return;
      }
      if (typeof event.clientX !== "number") return;
      if (!policy.current.hasTargets) {
        clearHover();
        return;
      }
      // The native callback identifies the consumer point. Only verify that it
      // belongs to this move's native hit list (programmatic infoboxes may be stale).
      const underMouse = new Set(board.getAllObjectsUnderMouse(event));
      const native = nativePoint.current;
      if (native && underMouse.has(native.point)) {
        clearHover();
        setRetained(undefined);
        // Only repeat a native update if a managed anchor replaced its infobox in the same event.
        if (native.displaced) board.updateInfobox(native.point);
        return;
      }
      nativePoint.current = undefined;
      const [x, y] = board.getMousePosition(event);
      hover.current =
        x >= 0 && x <= board.canvasWidth && y >= 0 && y <= board.canvasHeight
          ? { x, y }
          : null;
      inspect(underMouse);
    };
    const down = () => {
      clearHover();
      setDragging(true);
    };
    board.on("move", move);
    board.on("down", down);
    board.on("up", clear);
    element?.addEventListener("pointerleave", clear);
    const cleanup = () => {
      board.off("move", move);
      board.off("down", down);
      board.off("up", clear);
      element?.removeEventListener("pointerleave", clear);
    };
    return registerGraphBoardCleanup(board, cleanup);
  }, [board, engine, inspect]);

  // Re-evaluate the pointer after reconciliation or viewport changes, outside React render.
  useLayoutEffect(() => {
    if (hover.current) inspect();
  }, [inspect, constructions, hidden, focused, view, w, h, interaction?.hover]);
  useLayoutEffect(() => {
    hover.current = null;
    setNearest(undefined);
    setRetained(undefined);
  }, [board, inspectionReset]);
  useEffect(() => {
    if (!debugKeepTooltips) setRetained(undefined);
  }, [debugKeepTooltips]);

  // Retention follows the existing native point; disposed or hidden geometry cannot be inspected.
  const liveHit = (candidate: GraphHit | undefined) =>
    board &&
    candidate &&
    !hidden.includes(candidate.value.id) &&
    constructions.includes(candidate.value)
      ? readGraphHit(board, candidate)
      : undefined;
  const current = liveHit(nearest);
  const hit =
    dragging || interaction?.hover === false
      ? undefined
      : (current ?? (debugKeepTooltips ? liveHit(retained) : undefined));
  const tooltipEnabled =
    tooltipFields !== false &&
    (!!renderInfobox ||
      showCoordinates ||
      (tooltipFields ?? ["label"]).length > 0);
  const cursor = dragging
    ? "grabbing"
    : current && tooltipEnabled && !renderInfobox
      ? "none"
      : boardOptions?.pan?.enabled === false
        ? "default"
        : "grab";
  return (
    <div className="jsxgraph-board-surface-wrap">
      <div
        id={`jsxgraph-board-surface-${id}`}
        ref={host}
        className={`jsxgraph-board-surface jsxgraph-board-cursor-${cursor}`}
        data-engine="jsxgraph"
        data-cursor={cursor}
      />
      {board && board.infobox.rendNode instanceof HTMLElement && (
        <GraphBoardInfobox
          board={board}
          registerCleanup={registerGraphBoardCleanup}
          hit={tooltipEnabled ? hit : undefined}
          fields={tooltipFields === false ? undefined : tooltipFields}
          showCoordinates={showCoordinates}
          precision={interaction?.coordinatePrecision}
          renderInfobox={renderInfobox}
          nativePoint={nativePoint}
        />
      )}
    </div>
  );
}
