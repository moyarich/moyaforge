import type JXG from "jsxgraph";

import type { GraphBounds, GraphDomain } from "./graphTypes.js";
import type { GraphBoard } from "./GraphBoard.js";
import type { GraphBoardTheme } from "./graphTheme.js";
export type ExpressionGeometry = {
  board: GraphBoard;
  curves: Map<CompiledGraphExpression, ExpressionCurve>;
  points: Map<string, ExpressionPointInstance>;
};

/** Curve arrows are supported by JSXGraph but omitted from its functiongraph declarations. */
export type GraphFunctionAttributes = Partial<JXG.FunctiongraphAttributes> &
  Pick<JXG.LineAttributes, "firstArrow" | "lastArrow">;

/**
 * Mathematical input for one construction. Pass display fields to GraphElement.metadata.
 * @example
 * { expression: "x^2", domain: [1, 5] }
 */
type GraphExpressionBase = GraphDomain & {
  /**
   * JessieCode expression in x. Accepts y= prefixes and inline domain predicates.
   * @example "y = x^2 {x >= 1}"
   */
  expression?: string;
  /** Custom numerical evaluator. Return NaN for undefined points. */
  evaluate?: (x: number) => number;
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

/** Geometry with a normalized numerical evaluator. */
export type CompiledGraphExpression = GraphExpression & {
  /** Evaluate the expression, including inline domain constraints. */
  evaluate: (x: number) => number;
  /** Optional unrestricted evaluator used to locate open endpoints. */
  evaluateEndpoint?: (x: number) => number;
};

/** Override the board-aware JessieCode compiler. */
export type GraphExpressionCompiler = (
  value: GraphExpression,
  board: JXG.Board,
) => CompiledGraphExpression;

type GraphEvaluator = ((x: number) => unknown) & {
  deps?: Record<string, unknown>;
};
const invalidEvaluation = () => NaN;

function finiteValue(evaluate: () => unknown): number {
  try {
    const result = evaluate();
    return typeof result === "number" && Number.isFinite(result) ? result : NaN;
  } catch {
    return NaN;
  }
}

function numericEvaluator(
  evaluate: GraphEvaluator,
  predicate?: (x: number) => boolean,
  dependencies?: GraphEvaluator,
) {
  // Preserve native JessieCode dependencies so JSXGraph can update dependent curves.
  return Object.assign(
    (x: number) =>
      finiteValue(() => (predicate && !predicate(x) ? NaN : evaluate(x))),
    {
      deps: { ...evaluate.deps, ...dependencies?.deps },
    },
  );
}

/** Parse a JessieCode term and its optional inline domain restriction. */
export function splitExpression(input: string) {
  const source = input.trim().replace(/^y\s*=\s*/, "");
  const match = source.match(/^(.*?)\s*\{\s*(.*?)\s*\}$/);
  const term = match ? match[1] : source;
  const predicate = match?.[2];

  return { term, predicate };
}

// Structural typing permits extra properties on input variables. Keep only
// construction fields when crossing the native JSXGraph / compiler boundary.
const geometryFields = new Set([
  "expression",
  "evaluate",
  "domain",
  "openStart",
  "openEnd",
  "integerOnly",
  "attributes",
  "endpointAttributes",
  "gliderAttributes",
]);
export function expressionGeometry(input: GraphExpression): GraphExpression {
  return Object.fromEntries(
    Object.entries(input).filter(([key]) => geometryFields.has(key)),
  ) as GraphExpression;
}

/**
 * Compile an expression with the board’s JessieCode interpreter or wrap a custom evaluator.
 * @param definition - Expression, styling and optional domain restrictions.
 * @param board - Board that owns any referenced points or sliders.
 * @returns A compiled expression whose evaluator returns `NaN` on evaluation errors.
 * @example
 * const square = compileGraphExpression(
 *   { expression: "x^2 {x > 0}" },
 *   board,
 * );
 * square.evaluate(3); // 9
 */
export function compileGraphExpression(
  input: GraphExpression,
  board: Pick<GraphBoard, "jc">,
): CompiledGraphExpression {
  const definition = expressionGeometry(input);
  if (definition.expression === undefined) {
    return {
      ...definition,

      evaluate: numericEvaluator(definition.evaluate ?? invalidEvaluation),
    };
  }

  const { term, predicate } = splitExpression(definition.expression);
  try {
    const evaluate = board.jc.snippet(term, true, "x") as GraphEvaluator;
    const inferred = predicate ? inferGraphDomain(predicate) : {};
    // A simple interval needs no second expression evaluator. For other predicates,
    // JessieCode supplies the condition (including native logical operators).
    const constraint =
      predicate && !inferred.domain
        ? (board.jc.snippet(
            predicate.replace(/\band\b/g, "&&"),
            true,
            "x",
          ) as GraphEvaluator)
        : undefined;
    const allowed = inferred.domain
      ? (x: number) => inDomain(inferred, x)
      : constraint
        ? (x: number) => constraint(x) === true
        : undefined;
    const evaluateEndpoint = numericEvaluator(evaluate);
    return {
      ...inferred,
      ...definition,
      evaluateEndpoint,
      evaluate: allowed
        ? numericEvaluator(evaluate, allowed, constraint)
        : evaluateEndpoint,
    };
  } catch {
    return { ...definition, evaluate: invalidEvaluation };
  }
}

/** Infer interval endpoints for simple numeric inequalities and conjunctions.
 * Other predicates still work for evaluation, but do not imply a single interval.
 */
export function inferGraphDomain(
  predicate: string,
): Pick<GraphExpression, "domain" | "openStart" | "openEnd"> {
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  let min = -Infinity,
    max = Infinity,
    openStart = false,
    openEnd = false;
  const clauses = predicate.trim().split(/\s*(?:\band\b|&&)\s*/);
  for (const clause of clauses) {
    const tokens = clause.trim().split(/\s*(<=|>=|<|>)\s*/);
    if (tokens.length !== 3 && tokens.length !== 5) return {};
    for (let i = 0; i < tokens.length - 2; i += 2) {
      let [left, operator, right] = tokens.slice(i, i + 3);
      if (right === "x") {
        [left, right] = [right, left];
        operator = operator.replace(/[<>]/, (sign) =>
          sign === "<" ? ">" : "<",
        );
      }
      if (left !== "x" || !numeric.test(right)) return {};
      const n = Number(right);
      if (!Number.isFinite(n)) return {};
      const open = operator.length === 1;
      if (operator.startsWith(">")) {
        if (n > min) {
          min = n;
          openStart = open;
        } else if (n === min) openStart ||= open;
      } else {
        if (n < max) {
          max = n;
          openEnd = open;
        } else if (n === max) openEnd ||= open;
      }
    }
  }
  if (min > max || (min === max && (openStart || openEnd))) return {};
  return {
    domain: [min, Number.isFinite(max) ? max : undefined],
    openStart,
    openEnd,
  };
}

/** Pointer position in pixels relative to the board’s top-left corner. */
export type Point = { x: number; y: number };

/** Test x against the interval bounds, respecting open endpoints. Predicate evaluation is separate. */
export function inDomain(
  expression: Pick<GraphExpression, "domain" | "openStart" | "openEnd">,
  x: number,
) {
  const [min, max] = expression.domain ?? [-Infinity, Infinity];
  return (
    (expression.openStart ? x > min : x >= min) &&
    (expression.openEnd ? x < (max ?? Infinity) : x <= (max ?? Infinity))
  );
}

/** Finite boundaries are point identities, independent of their current y-coordinate. */
export function getExpressionEndpoints(expression: CompiledGraphExpression) {
  if (!expression.domain || expression.integerOnly) return [];
  const [min, max] = expression.domain;
  return (
    [
      [min, !!expression.openStart],
      [max, !!expression.openEnd],
    ] as const
  ).flatMap(([x, open]) =>
    x === undefined || !Number.isFinite(x) ? [] : [{ x, open }],
  );
}

/** An endpoint or integer sample whose height is evaluated by JSXGraph. */
export type ExpressionPoint = {
  x: number;
  open: boolean;
  kind: "endpoint" | "discrete";
  expression: CompiledGraphExpression;
};

function expressionPointY({ x, open, expression }: ExpressionPoint) {
  return finiteValue(() =>
    (open
      ? (expression.evaluateEndpoint ?? expression.evaluate)
      : expression.evaluate)(x),
  );
}

/**
 * Describe the points needed by {@link syncExpressionPoints} without creating geometry.
 * @param expressions - Visible compiled expressions.
 * @param view - Board bounds in `[left, top, right, bottom]` order. Only integer samples depend on the view.
 * @param showEndpoints - Include finite boundaries of continuous curves.
 * @returns Point descriptions with integer samples thinned for wide views.
 */
export function getExpressionPoints(
  expressions: readonly CompiledGraphExpression[],
  [l, , r]: GraphBounds,
  showEndpoints: boolean,
  includeEndpoints: (expression: CompiledGraphExpression) => boolean = () =>
    true,
) {
  const points: ExpressionPoint[] = [];
  for (const expression of expressions) {
    if (expression.integerOnly) {
      const start = Math.ceil(Math.max(l, expression.domain?.[0] ?? l));
      const end = Math.floor(Math.min(r, expression.domain?.[1] ?? r));
      // Anchor downsampling to integer multiples, so panning does not replace every point.
      const step = Math.max(1, Math.ceil((end - start + 1) / 2000));
      for (let x = Math.ceil(start / step) * step; x <= end; x += step) {
        if (x + step === x) break;
        if (inDomain(expression, x))
          points.push({ x, open: false, kind: "discrete", expression });
      }
    } else if (showEndpoints && includeEndpoints(expression)) {
      for (const point of getExpressionEndpoints(expression))
        points.push({ ...point, kind: "endpoint", expression });
    }
  }
  return points;
}

/** Native function graph with its compiled source and hover glider. */
export type ExpressionCurve = JXG.Functiongraph & {
  expressionSource: CompiledGraphExpression;
  inspectionGlider: JXG.Point;
};

/**
 * Create a function graph and its hidden inspection glider on the same board.
 * Removing the curve also removes the glider through JSXGraph’s dependency tracking.
 */
function createExpressionCurve(
  board: GraphBoard,
  expression: CompiledGraphExpression,
  appearance: GraphFunctionAttributes,
) {
  const [min, max] = expression.domain ?? [];
  // JSXGraph owns interval clipping. For strict boundaries, use the unrestricted
  // evaluator at the exact endpoint and let the native point show inclusion.
  const evaluate = Object.assign(
    (x: number) =>
      finiteValue(() => {
        const endpoint =
          (expression.openStart && x === min) ||
          (expression.openEnd && x === max);
        return endpoint
          ? (expression.evaluateEndpoint ?? expression.evaluate)(x)
          : expression.evaluate(x);
      }),
    {
      deps: {
        ...(expression.evaluate as GraphEvaluator).deps,
        ...(expression.evaluateEndpoint as GraphEvaluator | undefined)?.deps,
      },
    },
  );
  // Undefined limits use the native curve's default visible plotting interval.
  const attributes = {
    name: "",
    withLabel: false,
    fixed: true,
    highlight: false,
    doAdvancedPlot: true,
    ...expression.attributes,
    ...appearance,
  };
  const element = board.create(
    "functiongraph",
    [
      evaluate,
      Number.isFinite(min) ? min : undefined,
      Number.isFinite(max) ? max : undefined,
    ],
    attributes as JXG.FunctiongraphAttributes,
  );
  // A glider is a native child of its slide object. Removing the curve removes both.
  const inspectionGlider = board.create("glider", [0, 0, element], {
    name: "",
    visible: false,
    fixed: true,
    withLabel: false,
    highlight: false,
    showInfobox: false,
    snapToGrid: false,
    snapToPoints: false,
    layer: 13,
    tabindex: -1,
  } as JXG.PointAttributes) as JXG.Point;
  return Object.assign(element, {
    expressionSource: expression,
    inspectionGlider,
  });
}

/**
 * Synchronize continuous curves in place. Stable compiled objects retain their curve and glider.
 * Use {@link syncExpressionPoints} for endpoints and integer samples.
 * @param engine - Owns the native board and the mutable curve map.
 * @param expressions - Complete compiled list, including hidden expressions. Omitted curves are removed.
 * @param hidden - Expressions to hide without deleting their curves.
 * @param focused - Expression to emphasize, or `null` to clear focus.
 * @param theme - Default stroke widths and opacity for unfocused curves.
 */
export function syncExpressionCurves(
  engine: ExpressionGeometry,
  expressions: readonly CompiledGraphExpression[],
  hidden: readonly CompiledGraphExpression[],
  focused: CompiledGraphExpression | null,
  theme: Pick<
    GraphBoardTheme,
    "selectedCurveWidth" | "curveWidth" | "dimmedOpacity"
  >,
  colorFor: (expression: CompiledGraphExpression) => string = () =>
    defaultExpressionColor,
) {
  const { board, curves } = engine;
  const hiddenSet = new Set(hidden);
  const desired = new Set(expressions);
  const activeFocus =
    focused !== null && desired.has(focused) && !hiddenSet.has(focused);
  const removed = [...curves.values()].filter(
    (curve) => !desired.has(curve.expressionSource),
  );
  // Only focus, theme and visibility can change while the compiled source is stable.
  const changes = [];
  for (const expression of expressions) {
    if (expression.integerOnly) continue;
    const selected = expression === focused;
    const appearance = {
      strokeColor: expression.attributes?.strokeColor ?? colorFor(expression),
      strokeWidth:
        expression.attributes?.strokeWidth ??
        (selected ? theme.selectedCurveWidth : theme.curveWidth),
      strokeOpacity:
        expression.attributes?.strokeOpacity ??
        (activeFocus && !selected ? theme.dimmedOpacity : 1),
      layer: expression.attributes?.layer ?? (selected ? 8 : 5),
      visible: !hiddenSet.has(expression),
    };
    const curve = curves.get(expression);
    if (
      curve?.expressionSource === expression &&
      Object.entries(appearance).every(
        ([key, next]) => curve.getAttribute(key) === next,
      )
    )
      continue;
    changes.push({ expression, appearance });
  }
  // JSXGraph performs a full redraw when updates resume, even for an empty batch.
  if (!removed.length && !changes.length) return;
  const suspended = "isSuspendedUpdate" in board && board.isSuspendedUpdate;
  if (!suspended) board.suspendUpdate();
  try {
    for (const curve of removed) {
      curves.delete(curve.expressionSource);
      board.removeObject(curve);
    }
    for (const { expression, appearance } of changes) {
      const curve = curves.get(expression);
      if (curve) curve.setAttribute(appearance);
      else
        curves.set(
          expression,
          createExpressionCurve(board, expression, appearance),
        );
    }
  } finally {
    if (!suspended) board.unsuspendUpdate();
  }
}

export type ExpressionPointInstance = {
  point: JXG.Point;
  definition: ExpressionPoint;
  appearance: string;
};

// Sample keys stay stable across pans and independent of sidebar IDs.
const pointOwners = new WeakMap<CompiledGraphExpression, number>();
let nextOwner = 0;
function pointOwner(expression: CompiledGraphExpression) {
  let key = pointOwners.get(expression);
  if (key === undefined) {
    key = ++nextOwner;
    pointOwners.set(expression, key);
  }
  return key;
}
export const defaultExpressionColor = "#2563eb";

/**
 * Create, update or remove native points for {@link getExpressionPoints}.
 * Call inside a board update batch. JSXGraph recalculates heights as dependencies change.
 * @param board - Native board that owns the points.
 * @param owned - Persistent point map updated in place.
 * @param expressions - Complete compiled list, including integer-only expressions.
 * @param hidden - Expressions whose points should be removed.
 * @param focused - Expression to emphasize, or `null` for normal styling.
 * @param view - Current bounds in `[left, top, right, bottom]` order.
 * @param showEndpoints - Show finite curve boundaries independently of integer samples.
 * @param theme - Point sizes, open-ring styling and dimmed opacity.
 */
export function syncExpressionPoints(
  board: GraphBoard,
  owned: Map<string, ExpressionPointInstance>,
  expressions: readonly CompiledGraphExpression[],
  hidden: readonly CompiledGraphExpression[],
  focused: CompiledGraphExpression | null,
  view: GraphBounds,
  showEndpoints: boolean,
  theme: Pick<
    GraphBoardTheme,
    | "dimmedOpacity"
    | "endpointSize"
    | "discreteSize"
    | "endpointRingWidth"
    | "endpointBackground"
  >,
  includeEndpoints?: (expression: CompiledGraphExpression) => boolean,
  colorFor: (expression: CompiledGraphExpression) => string = () =>
    defaultExpressionColor,
) {
  const active = expressions.filter(
    (expression) => !hidden.includes(expression),
  );
  const points = getExpressionPoints(
    active,
    view,
    showEndpoints,
    includeEndpoints,
  );
  const desired = new Map(
    points.map((definition) => [
      JSON.stringify([
        pointOwner(definition.expression),
        definition.x,
        definition.open,
      ]),
      definition,
    ]),
  );
  const focusVisible = active.some((expression) => expression === focused);
  // Independent points can coincide now and separate later. Only the open ring
  // needs to know whether a closed point occupies the same mathematical position.
  const closedAtX = new Map<number, ExpressionPoint[]>();
  for (const definition of desired.values()) {
    if (!definition.open) {
      const closed = closedAtX.get(definition.x);
      if (closed) closed.push(definition);
      else closedAtX.set(definition.x, [definition]);
    }
  }
  for (const [key, instance] of owned) {
    if (desired.get(key)?.expression !== instance.definition.expression) {
      board.removeObject(instance.point);
      owned.delete(key);
    }
  }
  for (const [key, definition] of desired) {
    const { x, open, expression, kind } = definition;
    const selected = expression === focused;
    const opacity = focusVisible && !selected ? theme.dimmedOpacity : 1;
    const size =
      (kind === "endpoint" ? theme.endpointSize : theme.discreteSize) / 2;
    const color = colorFor(expression);
    const attributes = {
      name: "",
      withLabel: false,
      fixed: true,
      highlight: false,
      face: "o",
      size,
      strokeColor: color,
      fillColor: open ? theme.endpointBackground : color,
      strokeWidth: open ? theme.endpointRingWidth : 0,
      strokeOpacity: opacity,
      fillOpacity: opacity,
      layer: (open ? 9 : 11) + Number(selected),
    };
    // Only theme defaults need a comparison. Native attributes may contain functions or geometry references.
    const appearance = JSON.stringify(attributes);
    const style = {
      ...attributes,
      ...(expression.integerOnly
        ? expression.attributes
        : expression.endpointAttributes),
      fixed: true,
      visible: true,
      showInfobox: false,
      ...(open
        ? {
            size: () => {
              const y = expressionPointY(definition);
              return closedAtX
                .get(x)
                ?.some((closed) => expressionPointY(closed) === y)
                ? size + theme.endpointRingWidth
                : size;
            },
          }
        : {}),
    } as JXG.PointAttributes;
    const instance = owned.get(key);
    if (!instance) {
      // The constrained y-coordinate is evaluated by JSXGraph on board updates,
      // including updates caused by sliders and dependent native geometry.
      const evaluate = open
        ? (expression.evaluateEndpoint ?? expression.evaluate)
        : expression.evaluate;
      const y = Object.assign(() => expressionPointY(definition), {
        deps: (evaluate as GraphEvaluator).deps,
      });
      owned.set(key, {
        point: board.create("point", [x, y], style),
        definition,
        appearance,
      });
    } else if (instance.appearance !== appearance || open) {
      // Open rings may need a fresh closed-point membership set.
      instance.point.setAttribute(style);
      instance.appearance = appearance;
    }
  }
}
