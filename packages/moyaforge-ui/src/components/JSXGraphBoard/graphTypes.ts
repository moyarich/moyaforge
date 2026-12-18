import type { ReactNode } from "react";
import type JXG from "jsxgraph";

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

/**
 * A single mathematical expression and its display metadata.
 *
 * @example
 * { id: "square", label: "Quadratic", expression: "x^2", color: "#2563eb", domain: [1, 5] }
 */
type GraphExpressionBase = GraphSidebarMetadata & {
  /**
   * JessieCode expression in x. Accepts y= prefixes and inline domain predicates.
   * @example "y = x^2 {x >= 1}"
   */
  expression?: string;
  /** Custom numerical evaluator. Return NaN for undefined points. */
  evaluate?: (x: number) => number;
  /**
   * Domain as [minimum, maximum]. Omit the maximum for an unbounded upper end.
   * Finite endpoints are closed unless openStart or openEnd is true.
   * @example [1, 10]
   * @example [1]
   */
  domain?: readonly [number, number?];
  /** Exclude the lower domain endpoint and render it as an open point. @default false */
  openStart?: boolean;
  /** Exclude the upper domain endpoint and render it as an open point. @default false */
  openEnd?: boolean;
};

type PointStyle = Pick<
  JXG.PointAttributes,
  "strokeColor" | "fillColor" | "strokeWidth" | "strokeOpacity" | "fillOpacity"
>;

/** A continuous function graph or a collection of integer samples. */
export type GraphExpression = GraphExpressionBase &
  (
    | {
        /** Plot only integer inputs as JSXGraph points. */
        integerOnly: true;
        /** Native point attributes applied after theme defaults. Coordinates, fixed state, visibility and managed infobox remain controlled by JSXGraphBoard. */
        attributes?: Partial<JXG.PointAttributes>;
      }
    | {
        /** Plot a continuous JSXGraph function graph. @default false */
        integerOnly?: false;
        /** Native functiongraph attributes applied after theme defaults. Visibility and domain remain managed by JSXGraphBoard. */
        attributes?: GraphFunctionAttributes;
        /**
         * Native point styling for both finite endpoints, independent of curve attributes.
         * Omit `fillColor` to keep open endpoints hollow and closed endpoints solid.
         * @example { strokeColor: "#1e3a8a", strokeWidth: 2 }
         */
        endpointAttributes?: Partial<PointStyle>;
        /**
         * Style the native glider that follows the pointer along this curve.
         * Position, visibility and infobox behavior are managed by JSXGraphBoard.
         * @example { fillColor: "#f97316", size: 5 }
         */
        gliderAttributes?: Partial<
          PointStyle & Pick<JXG.PointAttributes, "size" | "face">
        >;
      }
  );

/** Display fields for a sidebar row, whether it represents an expression or native geometry. */
export type GraphSidebarItem = GraphSidebarMetadata &
  Pick<GraphExpression, "expression" | "domain" | "openStart" | "openEnd">;

/** Normalized expression with a numerical evaluator and display equation. */
export type CompiledGraphExpression = GraphExpression & {
  /** Resolved LaTeX display equation. */
  equation: string;
  /** Evaluate the expression, including inline domain constraints. */
  evaluate: (x: number) => number;
  /** Optional unrestricted evaluator used to locate open endpoints. */
  evaluateEndpoint?: (x: number) => number;
};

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

/** Override the board-aware JessieCode compiler. */
export type GraphExpressionCompiler = (
  value: GraphExpression,
  board: JXG.Board,
) => CompiledGraphExpression;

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
/** Curve arrows are supported by JSXGraph but omitted from its functiongraph declarations. */
export type GraphFunctionAttributes = Partial<JXG.FunctiongraphAttributes> &
  Pick<JXG.LineAttributes, "firstArrow" | "lastArrow">;
