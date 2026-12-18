import type { ReactNode } from "react";
import type JXG from "jsxgraph";
import type { GraphExpression } from "./graphExpressions.js";

/** Display metadata shared by expressions and native sidebar elements. IDs must be unique across the graph. */
export type GraphSidebarMetadata = {
  /** Stable unique identifier for visibility, selection, and actions. */
  id: string;
  /** Human-readable sidebar label. */
  label: string;
  /** Sidebar indicator color and default color for expression curves and points. */
  color: string;
  /** Optional explanation. */
  description?: string;
  /** Optional display-only LaTeX equation. */
  equation?: string;
};

/** Display fields for a sidebar row, whether it represents an expression or native geometry. */
export type GraphSidebarItem = GraphSidebarMetadata &
  Pick<GraphExpression, "expression" | "domain" | "openStart" | "openEnd">;

/** Cartesian viewport in [left, top, right, bottom] order. */
export type GraphBounds = [
  left: number,
  top: number,
  right: number,
  bottom: number,
];

/** Sidebar item and current visibility passed to a sidebar tooltip. */
export type SidebarTooltipContext = {
  /** Item represented by the sidebar row. */
  value: GraphSidebarItem;
  /** Whether the item is visible. */
  visible: boolean;
};
/** Render custom sidebar tooltip content. */
export type SidebarTooltipRenderer = (
  context: SidebarTooltipContext,
) => ReactNode;

/**
 * Reset categories. Omitted or empty options reset everything.
 * Otherwise only flags explicitly set to true are applied.
 *
 * @example
 * reset({ view: true })
 * @example
 * reset({ expressions: true, visibility: true })
 */
export type GraphResetOptions = {
  /** Restore the viewport to the native boundingbox option. */
  view?: boolean;
  /** Restore initialExpressions or the first mounted list. Requires onExpressionsChange. */
  expressions?: boolean;
  /** Show all managed graph elements. */
  visibility?: boolean;
  /** Clear persistent selection, hover and inspection tooltips. */
  selection?: boolean;
  /** Restore the configured initial sidebar size. */
  sidebar?: boolean;
  /** Exit expanded fullscreen layout. */
  fullscreen?: boolean;
};

/** Graph-wide operations shared by custom actions. */
export type GraphActionContext = {
  /** True when onExpressionsChange is supplied, enabling expression restoration. */
  canResetExpressions: boolean;
  /**
   * Reset graph state. Call reset() or reset({}) for a full reset.
   * Only true flags are applied when a nonempty options object is supplied.
   * Expression restoration is skipped in read-only graphs.
   * @example reset()
   * @example reset({ view: true, selection: true })
   */
  reset: (options?: GraphResetOptions) => void;
};

/** React-specific inspection and selection policies. */
export type GraphInteractionConfig = {
  /** Inspect curves under the pointer. @default true */
  hover?: boolean;
  /** Allow persistent sidebar selection. @default true */
  selection?: boolean;
  /** Significant digits in coordinate labels (1–15). @default 5 */
  coordinatePrecision?: number;
};

/** Direct native board options, with documented runtime forms missing from upstream types. */
export type GraphBoardOptions = Omit<
  Partial<JXG.BoardAttributes>,
  "axis" | "grid" | "zoom"
> & {
  /** Native infobox text options (omitted by BoardAttributes in JSXGraph). */
  infobox?: Partial<JXG.InfoboxOptions> & {
    distanceX?: number;
    distanceY?: number;
  };
  /** Registered native JSXGraph theme name (missing from upstream declarations). */
  theme?: string;
  /** Native pinch controls supported by JSXGraph but missing from its declarations. */
  zoom?:
    | boolean
    | (JXG.ZoomOptions & {
        pinch?: boolean;
        pinchHorizontal?: boolean;
        pinchVertical?: boolean;
      });
  axis?: JXG.BoardAttributes["axis"] | JXG.AxisAttributes;
  grid?:
    JXG.BoardAttributes["grid"] | JXG.GridAttributes | Record<string, unknown>;
};
