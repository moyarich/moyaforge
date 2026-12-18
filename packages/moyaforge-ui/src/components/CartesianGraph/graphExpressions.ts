import type JXG from "jsxgraph";
import { parse } from "mathjs"; // Display-only LaTeX formatting.
import type { GraphValue, CompiledGraphValue, GraphBounds } from "./graphTypes.js";
import type { GraphBoard, GraphEngine, GraphBoardTheme } from "./CartesianGraphBoard.js";

/** Math.js is used for display only; JessieCode is the numerical source of truth. */
function formatEquation(source: string, predicate?: string) {
  try {
    return "y = " + parse(source).toTex() + (predicate ? " \\quad " + parse(predicate).toTex() : "");
  } catch {
    return "y = " + source + (predicate ? " \\quad " + predicate : "");
  }
}

type NativeEvaluator = ((x: number) => unknown) & { deps?: Record<string, unknown> };
const invalidEvaluation = () => NaN;

function numericEvaluator(evaluate: NativeEvaluator, predicate?: (x: number) => boolean, dependencies?: NativeEvaluator) {
  // Preserve native JessieCode dependencies so JSXGraph can update dependent curves.
  return Object.assign((x: number) => {
    try {
      if (predicate && !predicate(x)) return NaN;
      const result = evaluate(x);
      return typeof result === "number" && Number.isFinite(result) ? result : NaN;
    } catch { return NaN; }
  }, { deps: { ...evaluate.deps, ...dependencies?.deps } });
}

/** Compile against the actual board's JessieCode interpreter, not a second math engine. */
export function compileGraphValue(value: GraphValue, board: Pick<GraphBoard, "jc">): CompiledGraphValue {
  if (value.expression === undefined) {
    return { ...value, equation: value.equation ?? "", evaluate: numericEvaluator(value.evaluate ?? invalidEvaluation) };
  }

  const source = value.expression.trim().replace(/^y\s*=\s*/, "");
  const match = source.match(/^(.*?)\s*\{\s*(.*?)\s*\}$/);
  const term = match ? match[1] : source;
  const predicate = match?.[2];
  const equation = value.equation ?? formatEquation(term, predicate);
  try {
    const evaluate = board.jc.snippet(term, true, "x") as NativeEvaluator;
    const inferred = predicate ? inferGraphDomain(predicate) : {};
    // A simple interval needs no second expression evaluator. For other predicates,
    // JessieCode supplies the condition (including native logical operators).
    const constraint = predicate && !inferred.domain
      ? board.jc.snippet(predicate.replace(/\band\b/g, "&&"), true, "x") as NativeEvaluator
      : undefined;
    const allowed = inferred.domain
      ? (x: number) => inDomain(inferred, x)
      : constraint ? (x: number) => constraint(x) === true : undefined;
    const evaluateEndpoint = numericEvaluator(evaluate);
    return { ...inferred, ...value, equation, evaluateEndpoint, evaluate: allowed ? numericEvaluator(evaluate, allowed, constraint) : evaluateEndpoint };
  } catch {
    return { ...value, equation, evaluate: invalidEvaluation };
  }
}

/** Infer interval endpoints for simple numeric inequalities and conjunctions.
 * Other predicates still work for evaluation, but do not imply a single interval.
 */
export function inferGraphDomain(predicate: string): Pick<GraphValue, "domain" | "openStart" | "openEnd"> {
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  let min = -Infinity, max = Infinity, openStart = false, openEnd = false;
  const clauses = predicate.trim().split(/\s*(?:\band\b|&&)\s*/);
  for (const clause of clauses) {
    const tokens = clause.trim().split(/\s*(<=|>=|<|>)\s*/);
    if (tokens.length !== 3 && tokens.length !== 5) return {};
    for (let i = 0; i < tokens.length - 2; i += 2) {
      let [left, operator, right] = tokens.slice(i,i+3);
      if (right === "x") {
        [left,right] = [right,left];
        operator = operator.replace(/[<>]/, sign => sign === "<" ? ">" : "<");
      }
      if (left !== "x" || !numeric.test(right)) return {};
      const n = Number(right);
      if (!Number.isFinite(n)) return {};
      const open = operator.length === 1;
      if (operator.startsWith(">")) {
        if (n > min) { min = n; openStart = open; }
        else if (n === min) openStart ||= open;
      } else {
        if (n < max) { max = n; openEnd = open; }
        else if (n === max) openEnd ||= open;
      }
    }
  }
  if (min > max || (min === max && (openStart || openEnd))) return {};
  return { domain: [min, Number.isFinite(max) ? max : undefined], openStart, openEnd };
}

export type Point = { x: number; y: number };

export function inDomain(value: Pick<GraphValue, "domain" | "openStart" | "openEnd">, x: number) {
  const [min, max] = value.domain ?? [-Infinity, Infinity];
  return (value.openStart ? x > min : x >= min) &&
    (value.openEnd ? x < (max ?? Infinity) : x <= (max ?? Infinity));
}

export function safeEvaluate(value: CompiledGraphValue, x: number) {
  try { return value.evaluate(x); } catch { return NaN; }
}

/** Evaluate a finite endpoint, even when it is excluded by a strict inequality. */
export function graphEndpoints(value: CompiledGraphValue) {
  if (!value.domain || value.integerOnly) return [];
  const [min,max] = value.domain;
  return ([[min,!!value.openStart],[max,!!value.openEnd]] as const).flatMap(([x,open]) => {
    if (x === undefined || !Number.isFinite(x)) return [];
    let y: number;
    try { y = open ? (value.evaluateEndpoint ?? value.evaluate)(x) : value.evaluate(x); } catch { return []; }
    return Number.isFinite(y) ? [{x,y,open}] : [];
  });
}

export type GraphMarker = { x:number; y:number; open:boolean; kind:"endpoint" | "discrete"; value:CompiledGraphValue };

/** Group only mathematically coincident points, never nearby screen pixels. */
export function groupGraphMarkers(markers: readonly GraphMarker[]) {
  const groups = new Map<string, GraphMarker[]>();
  for (const marker of markers) {
    const key = `${marker.x}:${marker.y}`;
    const group = groups.get(key);
    if (group) {
      if (!group.some(item => item.value.id === marker.value.id && item.open === marker.open)) group.push(marker);
    } else groups.set(key, [marker]);
  }
  return [...groups.values()];
}

export function collectGraphMarkers(values: readonly CompiledGraphValue[], [l,t,r,b]: GraphBounds, showEndpoints: boolean) {
  const markers: GraphMarker[] = [];
  for (const value of values) {
    if (value.integerOnly) {
      const start = Math.ceil(Math.max(l,value.domain?.[0] ?? l));
      const end = Math.floor(Math.min(r,value.domain?.[1] ?? r));
      // Anchor downsampling to integer multiples, so panning does not replace every point.
      const step = Math.max(1,Math.ceil((end-start+1)/2000));
      for (let x=Math.ceil(start/step)*step; x<=end; x+=step) {
        if (x+step === x) break;
        if (!inDomain(value,x)) continue;
        const y = safeEvaluate(value,x);
        if (Number.isFinite(y) && y>=b && y<=t) markers.push({x,y,open:false,kind:"discrete",value});
      }
    } else if (showEndpoints) {
      for (const point of graphEndpoints(value)) {
        // Finite endpoints are permanent native points. JSXGraph clips them.
        markers.push({...point,kind:"endpoint",value});
      }
    }
  }
  return groupGraphMarkers(markers);
}

function createFunctionGraph({ board, value }: { board: GraphBoard; value: CompiledGraphValue }): JXG.Functiongraph {
  const [min,max] = value.domain ?? [];
  // JSXGraph owns interval clipping. For strict boundaries, use the unrestricted
  // evaluator at the exact endpoint and let the native point show inclusion.
  const evaluate = Object.assign((x: number) => {
    try {
      const endpoint = (value.openStart && x === min) || (value.openEnd && x === max);
      const result = endpoint ? (value.evaluateEndpoint ?? value.evaluate)(x) : value.evaluate(x);
      return Number.isFinite(result) ? result : NaN;
    } catch { return NaN; }
  }, { deps: (value.evaluate as NativeEvaluator).deps });
  // Undefined limits use the native curve's default visible plotting interval.
  const attributes = {
    name: "", withLabel: false, fixed: true, highlight: false,
    strokeColor: value.color, doAdvancedPlot: true, ...value.attributes, visible: false,
  };
  return board.create("functiongraph", [evaluate, Number.isFinite(min) ? min : undefined, Number.isFinite(max) ? max : undefined], attributes as JXG.FunctiongraphAttributes);
}

/** Reconcile only owned elements. Native objects added by consumers are left intact. */
export function reconcileNativeExpressions(engine: GraphEngine, values: readonly CompiledGraphValue[], hidden: readonly string[], focused: string | null, theme: Pick<GraphBoardTheme, "selectedCurveWidth" | "curveWidth" | "dimmedOpacity">) {
  const { board, curves } = engine;
  const continuous = values.filter(value => !value.integerOnly);
  const desired = new Map(continuous.map(value => [value.id, value]));
  board.suspendUpdate();
  try {
    for (const [id, managed] of curves) {
      if (desired.get(id) !== managed.source) {
        board.removeObject(managed.inspection);
        board.removeObject(managed.element);
        curves.delete(id);
      }
    }
    const activeFocus = focused !== null && values.some(value => value.id === focused && !hidden.includes(value.id));
    for (const value of continuous) {
      let managed = curves.get(value.id);
      if (!managed) {
        const element = createFunctionGraph({ board, value });
        const inspection = board.create("glider", [0, 0, element], {
          name: "", visible: false, fixed: true, withLabel: false, highlight: false,
          showInfobox: false, tabindex: -1,
        } as JXG.PointAttributes) as JXG.Point;
        managed = { source: value, element, inspection };
        curves.set(value.id, managed);
      }
      managed.element.setAttribute({
        strokeColor: value.color,
        strokeWidth: value.id === focused ? theme.selectedCurveWidth : theme.curveWidth,
        strokeOpacity: activeFocus && value.id !== focused ? theme.dimmedOpacity : 1,
        layer: value.id === focused ? 8 : 5,
        ...value.attributes,
        visible: !hidden.includes(value.id),
      });
    }
  } finally {
    board.unsuspendUpdate();
  }
}

export type NativeMarker = { point: JXG.Point; markers: readonly GraphMarker[]; appearance: string };

/** Own only expression markers. JSXGraph renders, clips and hit-tests each point. */
export function reconcileNativeMarkers(board: GraphBoard, owned: Map<string, NativeMarker>, values: readonly CompiledGraphValue[], hidden: readonly string[], focused: string | null, view: GraphBounds, showEndpoints: boolean, theme: GraphBoardTheme) {
  const active = values.filter(value => !hidden.includes(value.id));
  const groups = collectGraphMarkers(active,view,showEndpoints);
  const desired = new Set<string>();
  const focusVisible = active.some(value => value.id === focused);
  for (const group of groups) {
    // Keep coincident points at their mathematical location. A closed marker is
    // drawn over an open marker at the same coordinates, with an outer open ring.
    for (const open of [true,false]) {
      const members = group.filter(marker => marker.open === open);
      if (!members.length) continue;
      const {x,y,value} = members.find(marker => marker.value.id === focused) ?? members[0];
      const key = `${x}:${y}:${open}`;
      desired.add(key);
      const opacity = focusVisible && !members.some(marker => marker.value.id === focused) ? theme.dimmedOpacity : 1;
      const size = (members.some(marker => marker.kind === "endpoint") ? theme.endpointSize : theme.discreteSize) / 2;
      const attributes = {
        name: "", withLabel: false, fixed: true, highlight: false, face: "o",
        size: open && group.some(marker => !marker.open) ? size + theme.endpointRingWidth : size,
        strokeColor: value.color, fillColor: open ? theme.endpointBackground : value.color,
        strokeWidth: open ? theme.endpointRingWidth : 0,
        strokeOpacity: opacity, fillOpacity: opacity, layer: open ? 9 : 10,
      } as JXG.PointAttributes;
      const appearance = JSON.stringify(attributes);
      let native = owned.get(key);
      if (!native) {
        native = {point:board.create("point",[x,y],attributes),markers:members,appearance};
        owned.set(key,native);
      } else {
        if (native.appearance !== appearance) {
          native.point.setAttribute(attributes);
          native.appearance = appearance;
        }
        native.markers = members;
      }

    }
  }
  for (const [key,native] of owned) if (!desired.has(key)) { board.removeObject(native.point); owned.delete(key); }
}
