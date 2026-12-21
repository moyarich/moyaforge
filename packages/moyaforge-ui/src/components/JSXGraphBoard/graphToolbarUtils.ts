import {
  Maximize,
  Minimize,
  Plus,
  Minus,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Scan,
  Focus,
  Eraser,
  Camera,
} from "lucide-react";
import {
  createElement,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
} from "react";
import type { JSXGraphBoardContextValue } from "./GraphContext.js";
import type { GraphResetOptions } from "./graphTypes.js";
type ActionOption<T> = T | ((graph: JSXGraphBoardContextValue) => T);

/** Custom toolbar button. All callbacks receive the nearest graph controller. */
export type GraphToolbarAction = {
  id: string;
  label: ActionOption<string>;
  icon?: ComponentType<{
    size?: number;
    strokeWidth?: number;
    "aria-hidden"?: boolean;
  }>;
  render?: (graph: JSXGraphBoardContextValue) => ReactNode;
  onClick: (
    graph: JSXGraphBoardContextValue,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
  visible?: ActionOption<boolean>;
  disabled?: ActionOption<boolean>;
  active?: ActionOption<boolean>;
  className?: ActionOption<string>;
};

export type GraphToolbarBuiltin =
  "fullscreen" | "reset" | keyof typeof nativeActions | "screenshot";
export type GraphToolbarActionEntry =
  "default" | "separator" | GraphToolbarBuiltin | GraphToolbarAction;

/** Anchor within the available graph area, with normalized coordinates for custom positions. */
export type GraphToolbarPosition =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | { x: number; y: number };

export type GraphToolbarConfig = {
  /** Initial pill position. Custom coordinates are normalized from 0 to 1. @default "bottom-right" */
  position?: GraphToolbarPosition;
  /** Allow pointer and keyboard movement. @default true */
  movable?: boolean;
  /** Allow collapsing to a single restore button. @default true */
  collapsible?: boolean;
  /** Allow resizing the toolbar width. @default true */
  resizable?: boolean;
  /** Initial toolbar width in CSS pixels; omit for automatic sizing. */
  defaultWidth?: number;
  /** Start with the action pill collapsed. @default false */
  defaultCollapsed?: boolean;
  /** Ordered built-in and custom buttons. "default" expands the standard navigation controls. */
  actions?: readonly GraphToolbarActionEntry[];
  /** Accessible name for the navigation group. */
  label?: string;
  /** Additional class on the navigation group. */
  className?: string;
};

export const defaultActions: readonly GraphToolbarActionEntry[] = [
  "fullscreen",
  "pan-left",
  "pan-right",
  "pan-up",
  "pan-down",
  "separator",
  "zoom-in",
  "zoom-out",
  "zoom-100",
  "fit-points",
  "separator",
  "clear-traces",
  "screenshot",
  "reset",
];

const nativeActions = {
  "zoom-in": { label: "Zoom in", icon: Plus, method: "zoomIn" },
  "zoom-out": { label: "Zoom out", icon: Minus, method: "zoomOut" },
  "pan-left": { label: "Pan left", icon: ArrowLeft, method: "clickLeftArrow" },
  "pan-right": {
    label: "Pan right",
    icon: ArrowRight,
    method: "clickRightArrow",
  },
  "pan-up": { label: "Pan up", icon: ArrowUp, method: "clickDownArrow" },
  "pan-down": { label: "Pan down", icon: ArrowDown, method: "clickUpArrow" },
  "zoom-100": { label: "Zoom to 100%", icon: Scan, method: "zoom100" },
  "fit-points": {
    label: "Fit visible points",
    icon: Focus,
    method: "zoomAllPoints",
  },
  "clear-traces": {
    label: "Clear traces",
    icon: Eraser,
    method: "clearTraces",
  },
} as const;

export function builtin(
  id: GraphToolbarBuiltin,
  resetOptions?: GraphResetOptions,
): GraphToolbarAction {
  switch (id) {
    case "fullscreen":
      return {
        id,
        label: (graph) => (graph.expanded ? "Exit fullscreen" : "Fullscreen"),
        render: (graph) =>
          graph.expanded
            ? createElement(Minimize, {
                size: 16,
                strokeWidth: 1.75,
                "aria-hidden": true,
              })
            : createElement(Maximize, {
                size: 16,
                strokeWidth: 1.75,
                "aria-hidden": true,
              }),
        onClick: (graph) => graph.setExpanded(!graph.expanded),
      };
    case "screenshot":
      return {
        id,
        label: "Screenshot",
        icon: Camera,
        disabled: ({ board }) =>
          !board ||
          (board.renderer as typeof board.renderer & { type?: string }).type !==
            "svg",
        onClick: ({ board }) => {
          if (!board) return;
          // Export the native SVG board rather than opening a renderer-owned overlay
          // inside the clipped React graph surface.
          const link = board.containerObj.ownerDocument.createElement("a");
          link.href = board.renderer.dumpToDataURI();
          link.download = "jsxgraph-board.svg";
          link.ownerDocument.body.appendChild(link);
          try {
            link.click();
          } finally {
            link.remove();
          }
        },
      };
    case "reset":
      return {
        id,
        label: resetOptions === undefined ? "Reset view" : "Reset graph",
        icon: RotateCcw,
        onClick: (graph) => graph.reset(resetOptions ?? { view: true }),
      };
    default: {
      const { label, icon, method } = nativeActions[id];
      return {
        id,
        label,
        icon,
        disabled: ({ board }) => !board,
        onClick: ({ board }) => {
          board?.[method]();
        },
      };
    }
  }
}

export type ResizeRange = { minimum: number; limit: number; width: number };

export function readToolbarSize(
  node: HTMLDivElement | null,
): ResizeRange | null {
  const parent = node?.offsetParent;
  if (!node || !(parent instanceof HTMLElement)) return null;
  const actionRow = node.querySelector<HTMLElement>(
    ".jsxgraph-board-controls-actions",
  );
  const actions = actionRow?.querySelectorAll("button");
  const columns = Math.min(2, actions?.length ?? 0);
  const buttonWidth = actions?.[0]?.offsetWidth ?? 30;
  const limit = Math.max(0, parent.clientWidth - 20);
  const overhead = node.offsetWidth - (actionRow?.clientWidth ?? 0);
  const minimum = Math.min(
    limit,
    overhead + columns * buttonWidth + Math.max(0, columns - 1),
  );
  return { minimum, limit, width: node.offsetWidth };
}

export function boundedWidth(value: number, minimum: number, limit: number) {
  return Math.max(minimum, Math.min(limit, value));
}

export function clamp(n: number) {
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
}
