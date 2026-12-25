import {
  defaultActions,
  builtin,
  readToolbarSize,
  boundedWidth,
  clamp,
  type ResizeRange,
  type GraphToolbarConfig,
} from "./graphToolbarUtils.js";
export type {
  GraphToolbarAction,
  GraphToolbarBuiltin,
  GraphToolbarActionEntry,
  GraphToolbarPosition,
  GraphToolbarConfig,
} from "./graphToolbarUtils.js";
import { Grip, ChevronsDown, Ellipsis } from "lucide-react";
import {
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
  type ReactNode,
  type CSSProperties,
} from "react";
import { useGraphContext, resolveActionOption } from "./GraphContext.js";
import type { GraphResetOptions } from "./graphTypes.js";

/** Reusable navigation toolbar. Render as a child of JSXGraphBoard with toolbar={false} for custom placement. */
export function GraphToolbar({
  actions = defaultActions,
  label = "Graph navigation",
  className,
  resetOptions,
  position = "bottom-right",
  movable = true,
  collapsible = true,
  defaultCollapsed = false,
  resizable = true,
  defaultWidth,
}: GraphToolbarConfig & { resetOptions?: GraphResetOptions }) {
  const graph = useGraphContext();
  const anchor =
    typeof position === "string"
      ? {
          x: position.endsWith("right") ? 1 : 0,
          y: position.startsWith("bottom") ? 1 : 0,
        }
      : { x: clamp(position.x), y: clamp(position.y) };
  const [moved, setMoved] = useState<{ x: number; y: number } | null>(null);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const pill = useRef<HTMLDivElement>(null);
  const collapseToggle = useRef<HTMLButtonElement>(null);
  const focusAfterToggle = useRef(false);
  const [width, setWidth] = useState(defaultWidth);
  const resizing = useRef<{
    x: number;
    width: number;
    factor: number;
    limit: number;
    minimum: number;
  } | null>(null);
  const [resizeRange, setResizeRange] = useState<ResizeRange | null>(null);
  const suppressMoveClick = useRef(false);
  const [actionsWrapped, setActionsWrapped] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    travelX: number;
    travelY: number;
    moved: boolean;
  } | null>(null);
  const at = moved ?? anchor;
  const minimized = collapsible && collapsed;
  const resizeFromLeft = at.x > 0.5;
  const showResize = resizable && !minimized;
  const seen = new Set<string>();
  const entries = actions.flatMap((action) =>
    action === "default" ? defaultActions : [action],
  );
  const buttons: { id: string; button: ReactNode }[] = [];
  let fullscreen: ReactNode;
  for (const [index, entry] of entries.entries()) {
    if (entry === "separator") {
      if (buttons.length && buttons.at(-1)?.id !== "separator")
        buttons.push({
          id: "separator",
          button: (
            <span
              key={`separator-${index}`}
              className="jsxgraph-board-control-separator"
              aria-hidden
            />
          ),
        });
      continue;
    }
    if (entry === "default") continue;
    const action =
      typeof entry === "string" ? builtin(entry, resetOptions) : entry;
    if (
      seen.has(action.id) ||
      !resolveActionOption(action.visible, graph, true)
    )
      continue;
    seen.add(action.id);
    const separate = entry === "fullscreen";
    const Icon = action.icon;
    const name = resolveActionOption(action.label, graph, "");
    const button = (
      <button
        key={action.id}
        type="button"
        className={[
          "jsxgraph-board-button",
          separate ? "jsxgraph-board-expand" : "",
          resolveActionOption(action.className, graph, ""),
        ]
          .filter(Boolean)
          .join(" ")}
        data-action-id={action.id}
        aria-label={name}
        title={name}
        aria-pressed={
          action.active === undefined
            ? undefined
            : resolveActionOption(action.active, graph, false)
        }
        disabled={resolveActionOption(action.disabled, graph, false)}
        onClick={(event) => action.onClick(graph, event)}
      >
        {action.render ? (
          action.render(graph)
        ) : Icon ? (
          <Icon size={16} strokeWidth={1.75} aria-hidden />
        ) : (
          name
        )}
      </button>
    );
    if (separate) fullscreen = button;
    else buttons.push({ id: action.id, button });
  }
  if (buttons.at(-1)?.id === "separator") buttons.pop();
  const actionCount = buttons.filter((item) => item.id !== "separator").length;
  const separatorCount = buttons.length - actionCount;
  const actionColumns = minimized ? 0 : Math.min(2, actionCount);
  const controlColumns = Number(minimized || movable || collapsible);
  const flexItems = controlColumns + Number(!minimized);
  // Reserve space for controls and at least two actions (when available).
  // Keep the minimum responsive to the graph's available width.
  const extraWidth =
    6 + Math.max(0, flexItems - 1) + Math.max(0, actionColumns - 1);
  const minimumWidth = `min(calc(var(--_mf-jsxgraph-board-controls-button-size) * ${controlColumns + actionColumns} + ${extraWidth}px), calc(100% - 20px))`;

  const movementHandlers = {
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button !== 0 || !event.isPrimary) return;
      suppressMoveClick.current = false;
      const node = pill.current;
      const parent = node?.offsetParent;
      if (!node || !(parent instanceof HTMLElement)) return;
      const travelX = Math.max(0, parent.clientWidth - node.offsetWidth - 20);
      const travelY = Math.max(0, parent.clientHeight - node.offsetHeight - 20);
      drag.current = {
        x: event.clientX,
        y: event.clientY,
        left: at.x * travelX,
        top: at.y * travelY,
        travelX,
        travelY,
        moved: false,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const start = drag.current;
      if (!start || !event.isPrimary) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      // A short press on the collapsed button is still a normal click.
      if (!start.moved && Math.hypot(dx, dy) < 4) return;
      start.moved = true;
      suppressMoveClick.current = true;
      setMoved({
        x: start.travelX ? clamp((start.left + dx) / start.travelX) : at.x,
        y: start.travelY ? clamp((start.top + dy) / start.travelY) : at.y,
      });
    },
    onPointerUp() {
      drag.current = null;
    },
    onPointerCancel() {
      drag.current = null;
    },
    onLostPointerCapture() {
      drag.current = null;
    },
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      const dx =
        event.key === "ArrowLeft" ? -0.1 : event.key === "ArrowRight" ? 0.1 : 0;
      const dy =
        event.key === "ArrowUp" ? -0.1 : event.key === "ArrowDown" ? 0.1 : 0;
      if (dx || dy) {
        event.preventDefault();
        setMoved({ x: clamp(at.x + dx), y: clamp(at.y + dy) });
      } else if (event.key === "Home") {
        event.preventDefault();
        setMoved(null);
      }
    },
  };

  function toggleCollapsed() {
    focusAfterToggle.current = true;
    setCollapsed((current) => !current);
  }

  useLayoutEffect(() => {
    if (!focusAfterToggle.current) return;
    focusAfterToggle.current = false;
    collapseToggle.current?.focus();
  }, [minimized]);

  useLayoutEffect(() => {
    const node = pill.current;
    const parent = node?.offsetParent;
    if (minimized || !node || !(parent instanceof HTMLElement)) return;
    const actionRow = node.querySelector<HTMLElement>(
      ".jsxgraph-board-controls-actions",
    );
    const update = () => {
      if (actionRow) {
        const styles = getComputedStyle(actionRow);
        const buttonWidth = actionRow.querySelector("button")?.offsetWidth ?? 0;
        const separatorWidth = Number.parseFloat(
          styles.getPropertyValue(
            "--_mf-jsxgraph-board-controls-separator-size",
          ),
        );
        const gap = Number.parseFloat(styles.columnGap);
        const naturalWidth =
          actionCount * buttonWidth +
          separatorCount * separatorWidth +
          Math.max(0, actionCount + separatorCount - 1) * gap;
        setActionsWrapped(actionRow.clientWidth + 1 < naturalWidth);
      }
      if (showResize) {
        const next = readToolbarSize(node);
        if (!next) return;
        setResizeRange((previous) =>
          previous?.width === next.width &&
          previous.minimum === next.minimum &&
          previous.limit === next.limit
            ? previous
            : next,
        );
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    observer.observe(parent);
    if (actionRow) observer.observe(actionRow);
    return () => observer.disconnect();
  }, [
    minimized,
    showResize,
    actionCount,
    separatorCount,
    movable,
    collapsible,
    resizeFromLeft,
  ]);

  const resizeEdge = showResize && (
    <div
      className="jsxgraph-board-controls-resize mf-resizable-handle"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Resize toolbar"
      aria-valuemin={resizeRange?.minimum}
      aria-valuemax={resizeRange?.limit}
      aria-valuenow={resizeRange?.width}
      aria-valuetext={resizeRange ? `${resizeRange.width} pixels` : undefined}
      title="Drag edge to resize; double-click to fit content"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        const limits = readToolbarSize(pill.current);
        if (!limits) return;
        // The normalized anchor stays fixed. Scale the drag so the free edge
        // follows the pointer even when the toolbar floats between the corners.
        const factor = resizeFromLeft ? -at.x : 1 - at.x;
        resizing.current = {
          x: event.clientX,
          width: limits.width,
          factor,
          limit: limits.limit,
          minimum: limits.minimum,
        };
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const start = resizing.current;
        if (start)
          setWidth(
            boundedWidth(
              start.width + (event.clientX - start.x) / start.factor,
              start.minimum,
              start.limit,
            ),
          );
      }}
      onPointerUp={() => {
        resizing.current = null;
      }}
      onPointerCancel={() => {
        resizing.current = null;
      }}
      onLostPointerCapture={() => {
        resizing.current = null;
      }}
      onDoubleClick={() => setWidth(undefined)}
      onKeyDown={(event) => {
        const limits = readToolbarSize(pill.current);
        if (!limits) return;
        if (event.key === "Home") {
          event.preventDefault();
          setWidth(undefined);
        } else if (
          event.key === "ArrowLeft" ||
          event.key === "ArrowRight" ||
          event.key === "End"
        ) {
          event.preventDefault();
          const direction = resizeFromLeft ? -1 : 1;
          const delta = (event.key === "ArrowRight" ? 24 : -24) * direction;
          setWidth(
            event.key === "End"
              ? limits.limit
              : boundedWidth(
                  limits.width + delta,
                  limits.minimum,
                  limits.limit,
                ),
          );
        }
      }}
    />
  );
  return (
    <>
      {fullscreen}
      {buttons.length > 0 && (
        <div
          ref={pill}
          className={[
            "jsxgraph-board-controls",
            showResize
              ? resizeFromLeft
                ? "jsxgraph-board-controls-resize-left"
                : "jsxgraph-board-controls-resize-right"
              : "",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          style={
            {
              "--_mf-jsxgraph-board-controls-x": at.x,
              "--_mf-jsxgraph-board-controls-y": at.y,
              width:
                !minimized && width !== undefined && Number.isFinite(width)
                  ? Math.max(0, width)
                  : undefined,
              minWidth: minimumWidth,
            } as CSSProperties
          }
          data-collapsed={minimized}
          role="group"
          aria-label={label}
        >
          {resizeFromLeft && resizeEdge}
          {minimized && (
            <button
              ref={collapseToggle}
              type="button"
              className={
                movable
                  ? "jsxgraph-board-button jsxgraph-board-controls-show jsxgraph-board-controls-grip"
                  : "jsxgraph-board-button jsxgraph-board-controls-show"
              }
              aria-label="Show toolbar"
              title={
                movable
                  ? "Show toolbar; drag or use arrow keys to move"
                  : "Show toolbar"
              }
              aria-expanded={false}
              {...(movable ? movementHandlers : {})}
              onClick={(event) => {
                if (
                  movable &&
                  suppressMoveClick.current &&
                  event.detail !== 0
                ) {
                  suppressMoveClick.current = false;
                  return;
                }
                suppressMoveClick.current = false;
                toggleCollapsed();
              }}
            >
              <Ellipsis size={16} aria-hidden />
            </button>
          )}
          {!minimized && (movable || collapsible) && (
            <div className="jsxgraph-board-controls-column">
              {movable && (
                <button
                  type="button"
                  className="jsxgraph-board-button jsxgraph-board-controls-grip"
                  aria-label="Move toolbar"
                  title="Drag or use arrow keys to move toolbar"
                  {...movementHandlers}
                >
                  <Grip size={16} aria-hidden />
                </button>
              )}
              {collapsible && (
                <button
                  ref={collapseToggle}
                  type="button"
                  className="jsxgraph-board-button jsxgraph-board-controls-minimize"
                  aria-label="Minimize toolbar"
                  title="Minimize toolbar"
                  aria-expanded={true}
                  onClick={toggleCollapsed}
                >
                  <ChevronsDown size={16} aria-hidden />
                </button>
              )}
            </div>
          )}
          {!minimized && (
            <div
              className={
                actionsWrapped
                  ? "jsxgraph-board-controls-actions jsxgraph-board-controls-actions-wrapped"
                  : "jsxgraph-board-controls-actions"
              }
              style={{
                inlineSize: `calc(var(--_mf-jsxgraph-board-controls-button-size) * ${actionCount} + var(--_mf-jsxgraph-board-controls-separator-size) * ${separatorCount} + var(--_mf-jsxgraph-board-controls-gap) * ${Math.max(0, buttons.length - 1)})`,
              }}
            >
              {buttons.map((item) => item.button)}
            </div>
          )}
          {!resizeFromLeft && resizeEdge}
        </div>
      )}
    </>
  );
}
