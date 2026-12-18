import {
  useEffect,
  useId,
  useRef,
  useState,
  useMemo,
  useCallback,
  type ReactNode,
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  compileGraphExpression,
  type GraphExpression,
  type GraphExpressionCompiler,
} from "./graphExpressions.js";
import type {
  GraphBounds,
  GraphResetOptions,
  GraphActionContext,
  GraphInteractionConfig,
  GraphBoardOptions,
} from "./graphTypes.js";
import {
  GraphBoardSurface,
  sameGraphBounds,
  defaultBounds,
  isGraphBounds,
  type GraphBoard,
  type GraphBoardReadyHandler,
} from "./GraphBoard.js";
import {
  GraphSidebar,
  type GraphSidebarConfig,
  type GraphSidebarMetadata,
} from "./GraphSidebar.js";
import {
  GraphDivider,
  useGraphSidebarResize,
  clampSidebar,
} from "./GraphDivider.js";
import { GraphToolbar, type GraphToolbarConfig } from "./GraphToolbar.js";
import {
  JSXGraphBoardContext,
  type JSXGraphBoardContextValue,
} from "./GraphContext.js";
import type { GraphInfoboxRenderer } from "./GraphBoardInfobox.js";
import "./JSXGraphBoard.css";

/** Configuration for the interactive JSXGraph board. */
export type JSXGraphBoardProps = {
  /** Custom native elements and React controls rendered inside the graph context. */
  children?: ReactNode;
  /** Configure toolbar actions or disable the toolbar with false. @default true */
  toolbar?: boolean | GraphToolbarConfig;
  /** Root DOM identifier. */
  id?: string;
  /** Additional root classes. */
  className?: string;
  /** Root inline styles and public theme variables. */
  style?: CSSProperties & Record<`--${string}`, string | number>;
  /** Pointer and selection policies. */
  interaction?: GraphInteractionConfig;
  /** Override the default board-aware JessieCode compiler. */
  compileExpression?: GraphExpressionCompiler;
  /** Expressions to plot, in sidebar order. IDs must be unique and stable. @default [] */
  expressions?: readonly GraphExpression[];
  /**
   * Access the native JSXGraph board for additional geometry. Return a cleanup function
   * to remove owned objects and listeners. The callback is invoked once per board lifetime.
   * The component owns the board lifetime and managed expression curves; native operations remain available.
   */
  onBoardReady?: GraphBoardReadyHandler;
  /** Native JSXGraph initialization options. Use the board API for subsequent native configuration changes. */
  options?: GraphBoardOptions;
  /**
   * Receives a new expression array when a custom action removes or restores expressions.
   * Update `expressions` to accept the change. Omit for a read-only expression list.
   * @example
   * onExpressionsChange={setExpressions}
   */
  onExpressionsChange?: (expressions: GraphExpression[]) => void;
  /**
   * Baseline for expression resets. When omitted, the list from the first mount is used.
   * Restoring expressions requires `onExpressionsChange`.
   */
  initialExpressions?: readonly GraphExpression[];
  /**
   * Categories reset by the toolbar button. An empty object resets everything;
   * a nonempty object resets only flags explicitly set to true.
   * @default { view: true }
   * @example
   * resetOptions={{ expressions: true, visibility: true }}
   */
  resetOptions?: GraphResetOptions;
  /** Controlled viewport. Omit to let the graph manage navigation. */
  viewport?: GraphBounds;
  /** Requested viewport changes from native navigation, toolbar, context and reset. */
  onViewportChange?: (viewport: GraphBounds) => void;
  /** Controlled hidden function and native sidebar element IDs. */
  hiddenIds?: string[];
  onHiddenIdsChange?: (ids: string[]) => void;
  /** Controlled selected sidebar item ID; null clears selection. */
  selectedId?: string | null;
  onSelectedIdChange?: (id: string | null) => void;
  /** Sidebar configuration. Pass false to hide the entire sidebar. */
  sidebar?: GraphSidebarConfig | false;
  /** Replace the sidebar contents while retaining its layout and resize divider. */
  renderSidebar?: (graph: JSXGraphBoardContextValue) => ReactNode;
  /** Display numerical coordinates in the default curve tooltip. @default true */
  showCoordinates?: boolean;
  /** Display open and closed endpoints of continuous curves. Discrete points are unaffected. @default true */
  showEndpoints?: boolean;
  /**
   * Fields displayed in the default curve tooltip, in order.
   * Use [] for coordinates only, or false to disable the tooltip entirely.
   * @default ["label"]
   * @example
   * curveTooltipFields={["label", "equation"]}
   */
  curveTooltipFields?:
    readonly import("./GraphValueText.js").GraphTextField[] | false;
  /** Render native and managed point/glider infobox content using the shared board portal. Return null to hide it. */
  renderInfobox?: GraphInfoboxRenderer;
  /** Retain the last hovered tooltip for browser developer tools; Escape clears it. @default false */
  debugKeepTooltips?: boolean;
};

const emptyExpressions: readonly GraphExpression[] = [];

/**
 * Interactive JSXGraph board with mathematical expressions, domain restrictions,
 * pan/zoom, optional sidebar, and customizable actions and tooltips.
 *
 * @example
 * <JSXGraphBoard expressions={[
 *   { id: "linear", label: "Linear", expression: "x", color: "#2563eb", domain: [1] },
 * ]} />
 *
 * @example
 * <JSXGraphBoard
 *   expressions={expressions}
 *   onExpressionsChange={setExpressions}
 *   resetOptions={{}}
 *   sidebar={{
 *     actions: ["visibility", {
 *       id: "delete",
 *       label: "Delete expression",
 *       disabled: ({ canRemove }) => !canRemove,
 *       onClick: ({ remove }) => { remove(); },
 *     }],
 *   }}
 * />
 */
export function JSXGraphBoard({
  children,
  toolbar = true,
  id: rootId,
  className,
  style,
  interaction,
  compileExpression = compileGraphExpression,
  expressions: inputExpressions = emptyExpressions,
  onBoardReady,
  options,
  initialExpressions,
  onExpressionsChange,
  resetOptions,
  viewport,
  onViewportChange,
  hiddenIds,
  onHiddenIdsChange,
  selectedId,
  onSelectedIdChange,
  sidebar,
  renderSidebar,
  showCoordinates = true,
  showEndpoints = true,
  curveTooltipFields,
  renderInfobox,
  debugKeepTooltips = false,
}: JSXGraphBoardProps) {
  const bounds = options?.boundingbox ?? options?.boundingBox ?? defaultBounds;
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const container = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState<GraphBoard | null>(null);
  const initialBounds = useRef<GraphBounds | null>(null);
  const boardCallback = useRef(onBoardReady);
  boardCallback.current = onBoardReady;
  const handleBoardReady = useCallback<GraphBoardReadyHandler>((native) => {
    initialBounds.current = [...native.getBoundingBox()];
    setBoard(native);
    const cleanup = boardCallback.current?.(native);
    return () => {
      try {
        if (typeof cleanup === "function") cleanup();
      } finally {
        setBoard(null);
      }
    };
  }, []);
  const originalExpressions = useRef(inputExpressions.slice());
  const compiledExpressions = useMemo(
    () =>
      board
        ? inputExpressions.map((value) => compileExpression(value, board))
        : [],
    [inputExpressions, compileExpression, board],
  );
  const [elementSidebarValues, setElementSidebarValues] = useState<
    GraphSidebarMetadata[]
  >([]);
  const registerSidebarElement = useCallback((value: GraphSidebarMetadata) => {
    setElementSidebarValues((previous) => [...previous, value]);
    return () =>
      setElementSidebarValues((previous) =>
        previous.filter((item) => item !== value),
      );
  }, []);
  const allSidebarValues = useMemo(() => {
    const rows = board ? compiledExpressions : inputExpressions;
    const seen = new Set(rows.map((value) => value.id));
    return [
      ...rows,
      ...elementSidebarValues.filter((value) => {
        if (seen.has(value.id)) return false;
        seen.add(value.id);
        return true;
      }),
    ];
  }, [board, inputExpressions, compiledExpressions, elementSidebarValues]);
  const [view, setView] = useControllableGraphState<GraphBounds>(
    viewport === undefined
      ? undefined
      : isGraphBounds(viewport)
        ? viewport
        : defaultBounds,
    () => [...(isGraphBounds(bounds) ? bounds : defaultBounds)],
    onViewportChange,
    sameGraphBounds,
  );
  const [hidden, setHidden] = useControllableGraphState<string[]>(
    hiddenIds,
    () => [],
    onHiddenIdsChange,
    (a, b) => a.length === b.length && a.every((id) => b.includes(id)),
  );
  const [selected, setSelected] = useControllableGraphState<string | null>(
    selectedId,
    () => null,
    onSelectedIdChange,
  );
  const [hovered, setHovered] = useState<string | null>(null);
  const focused =
    [hovered, selected].find(
      (id) =>
        id !== null &&
        !hidden.includes(id) &&
        compiledExpressions.some((value) => value.id === id),
    ) ?? null;
  // Initial controlled IDs may belong to native children that have not mounted yet.
  // Prune only IDs that were previously registered and have since disappeared.
  const knownIds = useRef(new Set<string>());
  useEffect(() => {
    const next = new Set(allSidebarValues.map((value) => value.id));
    const removed = new Set(
      [...knownIds.current].filter((id) => !next.has(id)),
    );
    knownIds.current = next;
    if (!removed.size) return;
    setHidden((previous) => previous.filter((id) => !removed.has(id)));
    setSelected((previous) =>
      previous !== null && removed.has(previous) ? null : previous,
    );
    setHovered((previous) =>
      previous !== null && removed.has(previous) ? null : previous,
    );
  }, [allSidebarValues, setHidden, setSelected]);
  const removeExpression = (id: string) => {
    if (
      !onExpressionsChange ||
      !inputExpressions.some((value) => value.id === id)
    )
      return false;
    onExpressionsChange(inputExpressions.filter((value) => value.id !== id));
    return true;
  };
  const [expanded, setExpanded] = useState(false);
  const { sidebarSize, setSidebarSize, stacked, resizeDrag } =
    useGraphSidebarResize(
      container,
      sidebar ? sidebar.initialWidth : undefined,
    );
  const [inspectionReset, setInspectionReset] = useState(0);
  const clearSelection = useCallback(() => {
    setSelected(null);
    setHovered(null);
    setInspectionReset((previous) => previous + 1);
  }, [setSelected]);
  const reset = (options: GraphResetOptions = {}) => {
    const all = Object.keys(options).length === 0;
    const enabled = (key: keyof GraphResetOptions) =>
      all || options[key] === true;
    if (enabled("view"))
      setView([
        ...(initialBounds.current
          ? initialBounds.current
          : isGraphBounds(bounds)
            ? bounds
            : defaultBounds),
      ]);
    if (enabled("expressions") && onExpressionsChange)
      onExpressionsChange([
        ...(initialExpressions ?? originalExpressions.current),
      ]);
    if (enabled("visibility")) setHidden([]);
    if (enabled("selection")) clearSelection();
    if (enabled("sidebar")) {
      resizeDrag.current = null;
      setSidebarSize(clampSidebar(sidebar ? (sidebar.initialWidth ?? 30) : 30));
    }
    if (enabled("fullscreen")) setExpanded(false);
  };
  const graphActions: GraphActionContext = {
    reset,
    canResetExpressions: !!onExpressionsChange,
  };
  const setVisible = (id: string, visible: boolean) => {
    if (!allSidebarValues.some((value) => value.id === id)) return;
    setHidden((previous) =>
      visible
        ? previous.filter((value) => value !== id)
        : previous.includes(id)
          ? previous
          : [...previous, id],
    );
    if (!visible)
      setSelected((previous) => (previous === id ? null : previous));
  };
  const selectValue = (id: string, active: boolean) => {
    if (
      interaction?.selection === false ||
      !allSidebarValues.some((value) => value.id === id)
    )
      return;
    setSelected((previous) =>
      active && !hidden.includes(id) ? id : previous === id ? null : previous,
    );
  };
  const context: JSXGraphBoardContextValue = {
    ...graphActions,
    board,
    viewport: view,
    expressions: inputExpressions,
    compiledExpressions,
    sidebarValues: allSidebarValues,
    registerSidebarElement,
    inspectionReset,
    debugKeepTooltips,
    setHovered,
    hiddenIds: hidden,
    selectedId: selected,
    expanded,
    setViewport: (next) => {
      if (isGraphBounds(next)) setView([...next]);
    },
    setExpanded,
    setVisible,
    setSelected: selectValue,
    remove: removeExpression,
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        container.current?.contains(document.activeElement)
      ) {
        setExpanded(false);
        clearSelection();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clearSelection]);

  const sidebarConfig = sidebar === false ? {} : (sidebar ?? {});
  const sidebarValues = allSidebarValues.filter(
    (value) => !sidebarConfig.ids || sidebarConfig.ids.includes(value.id),
  );
  const hasSidebar =
    sidebar !== false && (sidebarValues.length > 0 || !!renderSidebar);
  const resizable = hasSidebar && sidebarConfig.resizable !== false;

  return (
    <JSXGraphBoardContext.Provider value={context}>
      <div
        id={rootId}
        ref={container}
        tabIndex={-1}
        onPointerDownCapture={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest(".jsxgraph-board-surface")
          )
            container.current?.focus({ preventScroll: true });
        }}
        style={
          {
            ...style,
            "--_mf-jsxgraph-board-sidebar-size": `${sidebarSize}%`,
          } as CSSProperties
        }
        className={`jsxgraph-board${className ? ` ${className}` : ""}${expanded ? " jsxgraph-board-expanded" : ""}${hasSidebar ? "" : " jsxgraph-board-no-sidebar"}${stacked ? " jsxgraph-board-stacked" : ""}${resizable ? " jsxgraph-board-resizable" : ""}`}
      >
        {hasSidebar && (
          <GraphSidebar
            id={`jsxgraph-board-sidebar-${id}`}
            config={sidebarConfig}
          >
            {renderSidebar?.(context)}
          </GraphSidebar>
        )}
        {resizable && (
          <GraphDivider
            id={id}
            container={container}
            sidebarSize={sidebarSize}
            setSidebarSize={setSidebarSize}
            stacked={stacked}
            resizeDrag={resizeDrag}
            initialWidth={sidebarConfig.initialWidth ?? 30}
          />
        )}
        <div className="jsxgraph-board-main">
          <div
            role="img"
            aria-label="Interactive JSXGraph board"
            className="jsxgraph-board-viewport"
          >
            <GraphBoardSurface
              inspectionReset={inspectionReset}
              controlledViewport={viewport !== undefined}
              onBoardReady={handleBoardReady}
              boardOptions={options}
              interaction={interaction}
              expressions={compiledExpressions}
              hidden={hidden}
              focused={focused}
              view={view}
              setView={setView}
              showCoordinates={showCoordinates}
              showEndpoints={showEndpoints}
              tooltipFields={curveTooltipFields}
              renderInfobox={renderInfobox}
              debugKeepTooltips={debugKeepTooltips}
            />
          </div>
          {toolbar !== false && (
            <GraphToolbar
              {...(typeof toolbar === "object" ? toolbar : {})}
              resetOptions={resetOptions}
            />
          )}
          {children}
        </div>
      </div>
    </JSXGraphBoardContext.Provider>
  );
}

/** React controlled/uncontrolled state. Controlled values stay authoritative; callbacks run outside state updaters. */
function useControllableGraphState<T>(
  controlled: T | undefined,
  initial: () => T,
  onChange?: (value: T) => void,
  equal: (a: T, b: T) => boolean = Object.is,
): [T, Dispatch<SetStateAction<T>>] {
  const [internal, setInternal] = useState(initial);
  const value = controlled === undefined ? internal : controlled;
  const current = useRef({ value, controlled, onChange, equal });
  current.current = { value, controlled, onChange, equal };
  const setValue = useCallback<Dispatch<SetStateAction<T>>>((update) => {
    const state = current.current;
    const next =
      typeof update === "function"
        ? (update as (previous: T) => T)(state.value)
        : update;
    if (state.equal(state.value, next)) return;
    if (state.controlled === undefined) {
      state.value = next;
      setInternal(next);
    }
    state.onChange?.(next);
  }, []);
  return [value, setValue];
}
