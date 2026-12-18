import type JXG from "jsxgraph";
import { parse } from "mathjs"; // Display-only LaTeX formatting.
import type {
  GraphExpression,
  CompiledGraphExpression,
  GraphBounds,
  GraphFunctionAttributes,
} from "./graphTypes.js";
import type { GraphBoard, GraphEngine, GraphBoardTheme } from "./GraphBoard.js";

/** Math.js is used for display only; JessieCode is the numerical source of truth. */
function formatEquation(source: string, predicate?: string) {
  try {
    return (
      "y = " +
      parse(source).toTex() +
      (predicate ? " \\quad " + parse(predicate).toTex() : "")
    );
  } catch {
    return "y = " + source + (predicate ? " \\quad " + predicate : "");
  }
}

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

/** Compile against the actual board's JessieCode interpreter, not a second math engine. */
export function compileGraphExpression(
  value: GraphExpression,
  board: Pick<GraphBoard, "jc">,
): CompiledGraphExpression {
  if (value.expression === undefined) {
    return {
      ...value,
      equation: value.equation ?? "",
      evaluate: numericEvaluator(value.evaluate ?? invalidEvaluation),
    };
  }

  const source = value.expression.trim().replace(/^y\s*=\s*/, "");
  const match = source.match(/^(.*?)\s*\{\s*(.*?)\s*\}$/);
  const term = match ? match[1] : source;
  const predicate = match?.[2];
  const equation = value.equation ?? formatEquation(term, predicate);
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
      ...value,
      equation,
      evaluateEndpoint,
      evaluate: allowed
        ? numericEvaluator(evaluate, allowed, constraint)
        : evaluateEndpoint,
    };
  } catch {
    return { ...value, equation, evaluate: invalidEvaluation };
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

export type Point = { x: number; y: number };

export function inDomain(
  value: Pick<GraphExpression, "domain" | "openStart" | "openEnd">,
  x: number,
) {
  const [min, max] = value.domain ?? [-Infinity, Infinity];
  return (
    (value.openStart ? x > min : x >= min) &&
    (value.openEnd ? x < (max ?? Infinity) : x <= (max ?? Infinity))
  );
}

/** Finite boundaries are point identities, independent of their current y-coordinate. */
export function graphEndpoints(value: CompiledGraphExpression) {
  if (!value.domain || value.integerOnly) return [];
  const [min, max] = value.domain;
  return (
    [
      [min, !!value.openStart],
      [max, !!value.openEnd],
    ] as const
  ).flatMap(([x, open]) =>
    x === undefined || !Number.isFinite(x) ? [] : [{ x, open }],
  );
}

export type GraphMarker = {
  x: number;
  open: boolean;
  kind: "endpoint" | "discrete";
  value: CompiledGraphExpression;
};

function markerY({ x, open, value }: GraphMarker) {
  return finiteValue(() =>
    (open ? (value.evaluateEndpoint ?? value.evaluate) : value.evaluate)(x),
  );
}

/** Select finite endpoints and visible integer inputs; JSXGraph evaluates and clips the points. */
export function getExpressionMarkers(
  expressions: readonly CompiledGraphExpression[],
  [l, , r]: GraphBounds,
  showEndpoints: boolean,
) {
  const markers: GraphMarker[] = [];
  for (const value of expressions) {
    if (value.integerOnly) {
      const start = Math.ceil(Math.max(l, value.domain?.[0] ?? l));
      const end = Math.floor(Math.min(r, value.domain?.[1] ?? r));
      // Anchor downsampling to integer multiples, so panning does not replace every point.
      const step = Math.max(1, Math.ceil((end - start + 1) / 2000));
      for (let x = Math.ceil(start / step) * step; x <= end; x += step) {
        if (x + step === x) break;
        if (inDomain(value, x))
          markers.push({ x, open: false, kind: "discrete", value });
      }
    } else if (showEndpoints) {
      for (const point of graphEndpoints(value))
        markers.push({ ...point, kind: "endpoint", value });
    }
  }
  return markers;
}

export type ExpressionCurve = JXG.Functiongraph & {
  expressionSource: CompiledGraphExpression;
  inspection: JXG.Point;
};

function createExpressionCurve(
  board: GraphBoard,
  value: CompiledGraphExpression,
  appearance: GraphFunctionAttributes,
) {
  const [min, max] = value.domain ?? [];
  // JSXGraph owns interval clipping. For strict boundaries, use the unrestricted
  // evaluator at the exact endpoint and let the native point show inclusion.
  const evaluate = Object.assign(
    (x: number) =>
      finiteValue(() => {
        const endpoint =
          (value.openStart && x === min) || (value.openEnd && x === max);
        return endpoint
          ? (value.evaluateEndpoint ?? value.evaluate)(x)
          : value.evaluate(x);
      }),
    {
      deps: {
        ...(value.evaluate as GraphEvaluator).deps,
        ...(value.evaluateEndpoint as GraphEvaluator | undefined)?.deps,
      },
    },
  );
  // Undefined limits use the native curve's default visible plotting interval.
  const attributes = {
    name: "",
    withLabel: false,
    fixed: true,
    highlight: false,
    strokeColor: value.color,
    doAdvancedPlot: true,
    ...value.attributes,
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
  const inspection = board.create("glider", [0, 0, element], {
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
  return Object.assign(element, { expressionSource: value, inspection });
}

/** Reconcile only owned elements. Native objects added by consumers are left intact. */
export function syncExpressionCurves(
  engine: GraphEngine,
  expressions: readonly CompiledGraphExpression[],
  hidden: readonly string[],
  focused: string | null,
  theme: Pick<
    GraphBoardTheme,
    "selectedCurveWidth" | "curveWidth" | "dimmedOpacity"
  >,
) {
  const { board, curves } = engine;
  const hiddenIds = new Set(hidden);
  const desired = new Map(expressions.map((value) => [value.id, value]));
  const activeFocus =
    focused !== null && desired.has(focused) && !hiddenIds.has(focused);
  const removed = [...curves.values()].filter(
    ({ expressionSource }) =>
      desired.get(expressionSource.id) !== expressionSource,
  );
  // Only focus, theme and visibility can change while the compiled source is stable.
  const changes = [];
  for (const value of expressions) {
    if (value.integerOnly) continue;
    const selected = value.id === focused;
    const appearance = {
      strokeWidth:
        value.attributes?.strokeWidth ??
        (selected ? theme.selectedCurveWidth : theme.curveWidth),
      strokeOpacity:
        value.attributes?.strokeOpacity ??
        (activeFocus && !selected ? theme.dimmedOpacity : 1),
      layer: value.attributes?.layer ?? (selected ? 8 : 5),
      visible: !hiddenIds.has(value.id),
    };
    const curve = curves.get(value.id);
    if (
      curve?.expressionSource === value &&
      Object.entries(appearance).every(
        ([key, next]) => curve.getAttribute(key) === next,
      )
    )
      continue;
    changes.push({ value, appearance });
  }
  // JSXGraph performs a full redraw when updates resume, even for an empty batch.
  if (!removed.length && !changes.length) return;
  board.suspendUpdate();
  try {
    for (const curve of removed) {
      curves.delete(curve.expressionSource.id);
      board.removeObject(curve);
    }
    for (const { value, appearance } of changes) {
      const curve = curves.get(value.id);
      if (curve) curve.setAttribute(appearance);
      else
        curves.set(value.id, createExpressionCurve(board, value, appearance));
    }
  } finally {
    board.unsuspendUpdate();
  }
}

export type GraphMarkerInstance = {
  point: JXG.Point;
  marker: GraphMarker;
  appearance: string;
};

/** Reconcile point identities and styling; JSXGraph owns coordinates, clipping and hit testing. */
export function syncExpressionMarkers(
  board: GraphBoard,
  owned: Map<string, GraphMarkerInstance>,
  expressions: readonly CompiledGraphExpression[],
  hidden: readonly string[],
  focused: string | null,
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
) {
  const active = expressions.filter((value) => !hidden.includes(value.id));
  const markers = getExpressionMarkers(active, view, showEndpoints);
  const desired = new Map(
    markers.map((marker) => [
      JSON.stringify([marker.value.id, marker.x, marker.open]),
      marker,
    ]),
  );
  const focusVisible = active.some((value) => value.id === focused);
  // Independent points can coincide now and separate later. Only the open ring
  // needs to know whether a closed point occupies the same mathematical position.
  const closedAtX = new Map<number, GraphMarker[]>();
  for (const marker of desired.values()) {
    if (!marker.open) {
      const closed = closedAtX.get(marker.x);
      if (closed) closed.push(marker);
      else closedAtX.set(marker.x, [marker]);
    }
  }
  for (const [key, instance] of owned) {
    if (desired.get(key)?.value !== instance.marker.value) {
      board.removeObject(instance.point);
      owned.delete(key);
    }
  }
  for (const [key, marker] of desired) {
    const { x, open, value, kind } = marker;
    const selected = value.id === focused;
    const opacity = focusVisible && !selected ? theme.dimmedOpacity : 1;
    const size =
      (kind === "endpoint" ? theme.endpointSize : theme.discreteSize) / 2;
    const attributes = {
      name: "",
      withLabel: false,
      fixed: true,
      highlight: false,
      face: "o",
      size,
      strokeColor: value.color,
      fillColor: open ? theme.endpointBackground : value.color,
      strokeWidth: open ? theme.endpointRingWidth : 0,
      strokeOpacity: opacity,
      fillOpacity: opacity,
      layer: (open ? 9 : 11) + Number(selected),
    };
    // Only theme defaults need a comparison. Native attributes may contain functions or geometry references.
    const appearance = JSON.stringify(attributes);
    const style = {
      ...attributes,
      ...(value.integerOnly ? value.attributes : undefined),
      fixed: true,
      visible: true,
      showInfobox: false,
      ...(open
        ? {
            size: () => {
              const y = markerY(marker);
              return closedAtX.get(x)?.some((closed) => markerY(closed) === y)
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
        ? (value.evaluateEndpoint ?? value.evaluate)
        : value.evaluate;
      const y = Object.assign(() => markerY(marker), {
        deps: (evaluate as GraphEvaluator).deps,
      });
      owned.set(key, {
        point: board.create("point", [x, y], style),
        marker,
        appearance,
      });
    } else if (instance.appearance !== appearance || open) {
      // Open rings may need a fresh closed-point membership set.
      instance.point.setAttribute(style);
      instance.appearance = appearance;
    }
  }
}
