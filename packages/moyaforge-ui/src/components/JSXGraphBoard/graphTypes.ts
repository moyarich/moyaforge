import type JXG from "jsxgraph";

/** Shared identity and presentation for native geometry, charts and expressions. */
export type GraphDisplayMetadata = GraphMathMetadata & {
  /** Stable unique identifier for visibility, selection, and actions. */
  id: string;
  /** Human-readable name for the element. */
  label: string;
  /** Sidebar indicator color and default color for expression curves and points. */
  color: string;
  /** Optional explanation. */
  description?: string;
  /** Opt out of the board's removal action for a permanent row. */
  removable?: boolean;
  /** Heading used when all visible sidebar rows belong to this group. */
  groupLabel?: string;
};

/** Shared display fields plus consumer-defined metadata. */
export type GraphElementMetadata = GraphDisplayMetadata & Record<string, unknown>;

/** Optional mathematical notation for any element, including native lines and circles. */
export type GraphMathMetadata = GraphDomain & {
  /** Display-only LaTeX. This does not create geometry or change the evaluator. */
  equation?: string;
};

/** Input interval shared by geometry and its optional display metadata. */
export type GraphDomain = {
  /** Optional [minimum, maximum] interval. Omit the maximum for an unbounded upper end. */
  domain?: readonly [number, number?];
  /** Exclude the lower endpoint. @default false */
  openStart?: boolean;
  /** Exclude the upper endpoint. @default false */
  openEnd?: boolean;
};

/** Cartesian viewport in [left, top, right, bottom] order. */
export type GraphBounds = [
  left: number,
  top: number,
  right: number,
  bottom: number,
];

/**
 * Reset categories. Omitted or empty options reset everything.
 * Otherwise only flags explicitly set to true are applied.
 *
 * @example
 * reset({ view: true })
 * @example
 * reset({ elements: true, visibility: true })
 */
export type GraphResetOptions = {
  /** Restore the viewport to the native boundingbox option. */
  view?: boolean;
  /** Ask the owner to restore its initial constructions via onResetElements. */
  elements?: boolean;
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
  /** True when onResetElements is supplied, enabling element restoration. */
  canResetElements: boolean;
  /**
   * Reset graph state. Call reset() or reset({}) for a full reset.
   * Only true flags are applied when a nonempty options object is supplied.
   * Element restoration is skipped in read-only graphs.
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
        enabled?: boolean;
        pinch?: boolean;
        pinchHorizontal?: boolean;
        pinchVertical?: boolean;
      });
  axis?: JXG.BoardAttributes["axis"] | JXG.AxisAttributes;
  grid?:
    JXG.BoardAttributes["grid"] | JXG.GridAttributes | Record<string, unknown>;
};

/** Optional cleanup for native constructions with resources outside objectsList. */
export const disposeElement = Symbol("disposeElement");

/** Let a native construction supply display defaults and follow its React owner's metadata. */
export const elementPresentation = Symbol("elementPresentation");
