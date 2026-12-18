import JXG from "jsxgraph";
import type { GraphBoardTheme } from "./graphTheme.js";
import type { GraphElementSource } from "./graphElements.js";
import { readGraphHit, type GraphHit } from "./GraphBoardInfobox.js";
import { disposeElement } from "./graphTypes.js";
import {
  inDomain,
  type Point,
  type ExpressionGeometry,
} from "./graphExpressions.js";
import {
  compileGraphExpression,
  syncExpressionCurves,
  syncExpressionPoints,
  type CompiledGraphExpression,
  type ExpressionCurve,
  type GraphExpression,
  type GraphExpressionCompiler,
} from "./graphExpressions.js";

export type MFExpressionAttributes = {
  /** Hide finite endpoints without changing the domain. */
  showEndpoints?: boolean;
  /** Initial visibility of the construction. */
  visible?: boolean;
  /** Optional board-aware compiler for this construction. */
  compileExpression?: GraphExpressionCompiler;
};

/** A native composition. Its inspection glider is a child of the curve, never a visible group member. */
export type MFExpression = JXG.Composition & {
  readonly expression: CompiledGraphExpression;
  readonly curve?: ExpressionCurve;
  readonly inspectionGlider?: JXG.Point;
  readonly points: readonly JXG.Point[];
  setAttribute(attributes: { visible?: boolean; [key: string]: unknown }): void;
  /** Release the construction and its viewport-dependent samples. Safe to call repeatedly. */
  dispose(): void;
  [disposeElement](): void;
};

declare module "jsxgraph" {
  interface Board {
    removeObject(object: MFExpression): this;
    create(
      elementType: "mfexpression",
      parents: [GraphExpression],
      attributes?: MFExpressionAttributes,
    ): MFExpression;
  }
}

type Theme = Pick<
  GraphBoardTheme,
  | "curveWidth"
  | "selectedCurveWidth"
  | "dimmedOpacity"
  | "endpointSize"
  | "discreteSize"
  | "endpointRingWidth"
  | "endpointBackground"
>;
const defaults: Theme = {
  curveWidth: 1.8,
  selectedCurveWidth: 3,
  dimmedOpacity: 0.35,
  endpointSize: 8,
  discreteSize: 7,
  endpointRingWidth: 1.5,
  endpointBackground: "#fff",
};

type Entry = {
  group: MFExpression;
  showEndpoints: boolean;
  visible: boolean;
  points: Set<JXG.Point>;
};
type State = {
  engine: ExpressionGeometry;
  entries: Map<string, Entry>;
  theme: Theme;
  hidden: readonly string[];
  focused: string | null;
  notify?: (values: CompiledGraphExpression[]) => void;
  viewport?: () => void;
};
const states = new WeakMap<JXG.Board, State>();

function stateFor(board: JXG.Board): State {
  let state = states.get(board);
  if (!state) {
    state = {
      engine: { board, curves: new Map(), points: new Map() },
      entries: new Map(),
      theme: defaults,
      hidden: [],
      focused: null,
    };
    states.set(board, state);
  }
  return state;
}

function refresh(state: State, membershipChanged = false) {
  const { engine, entries, theme, focused } = state;
  const { board, curves, points } = engine;
  const values = Array.from(entries.values(), ({ group }) => group.expression);
  const hidden = [...state.hidden];
  for (const [id, entry] of entries) if (!entry.visible) hidden.push(id);
  syncExpressionCurves(engine, values, hidden, focused, theme);
  if (points.size || values.some((v) => v.integerOnly || v.domain)) {
    const suspended = "isSuspendedUpdate" in board && board.isSuspendedUpdate;
    if (!suspended) board.suspendUpdate();
    try {
      syncExpressionPoints(
        board,
        points,
        values,
        hidden,
        focused,
        board.getBoundingBox(),
        true,
        theme,
        (id) => entries.get(id)?.showEndpoints !== false,
      );
    } finally {
      if (!suspended) board.unsuspendUpdate();
    }
  }
  // Composition.remove only detaches a member. JSXGraph owns geometry deletion above.
  for (const [id, entry] of entries) {
    const curve = curves.get(id);
    if (curve && !entry.group.curve) entry.group.add("curve", curve);
    for (const point of entry.points) {
      if (board.objects[point.id] !== point) {
        entry.group.remove("point_" + point.id);
        entry.points.delete(point);
      }
    }
  }
  for (const { point, definition } of points.values()) {
    const entry = entries.get(definition.expression.id)!;
    if (!entry.points.has(point)) {
      entry.group.add("point_" + point.id, point);
      entry.points.add(point);
    }
  }
  if (membershipChanged) state.notify?.(values);
}

export function connectExpressions(
  board: JXG.Board,
  theme: Theme,
  notify: NonNullable<State["notify"]>,
): GraphElementSource {
  registerMFExpression();
  const state = stateFor(board);
  state.theme = theme;
  state.notify = notify;
  return {
    update(theme, hidden, focused) {
      Object.assign(state, { theme, hidden, focused });
      if (state.entries.size) refresh(state);
    },
    inspect(hover, underMouse) {
      return inspectGraph(
        board,
        state.engine.curves,
        state.engine.points,
        hover,
        state.hidden,
        underMouse,
      );
    },
    dispose() {
      if (state.viewport) board.off("boundingbox", state.viewport);
      state.notify = undefined;
      state.entries.clear();
      states.delete(board);
    },
  };
}

function createMFExpression(
  board: JXG.Board,
  parents: unknown[],
  attributes: MFExpressionAttributes,
) {
  const definition = parents[0] as GraphExpression;
  if (
    parents.length !== 1 ||
    !definition ||
    typeof definition.id !== "string" ||
    (typeof definition.expression !== "string" &&
      typeof definition.evaluate !== "function")
  )
    throw new TypeError(
      "mfexpression expects one definition with an id and expression or evaluate",
    );
  const state = stateFor(board);
  const expression = {
    groupLabel: "Expressions",
    ...(attributes.compileExpression ?? compileGraphExpression)(
      definition,
      board,
    ),
  };
  const { id } = expression;
  if (state.entries.has(id))
    throw new Error("Duplicate mfexpression id: " + id);
  const group = new JXG.Composition({}) as MFExpression;
  const entry: Entry = {
    group,
    visible: attributes.visible !== false,
    showEndpoints: attributes.showEndpoints !== false,
    points: new Set(),
  };
  Object.defineProperties(group, {
    expression: { value: expression },
    inspectionGlider: { get: () => group.curve?.inspectionGlider },
    points: { get: () => [...entry.points] },
  });
  const set = group.setAttribute.bind(group);
  group.setAttribute = (options?: { visible?: boolean }) => {
    if (!options || state.entries.get(id) !== entry) return;
    const { visible, ...style } = options;
    if (visible !== undefined && entry.visible !== visible) {
      entry.visible = visible;
      refresh(state);
    }
    if (Object.keys(style).length) set(style);
  };
  group.dispose = () => {
    if (state.entries.get(id) !== entry) return;
    state.entries.delete(id);
    if (
      state.viewport &&
      ![...state.entries.values()].some(
        (item) => item.group.expression.integerOnly,
      )
    ) {
      board.off("boundingbox", state.viewport);
      state.viewport = undefined;
    }
    refresh(state, true);
    for (const point of entry.points) detach("point_" + point.id);
    if (group.curve) detach("curve");
    entry.points.clear();
  };
  const detach = group.remove.bind(group);
  group.remove = (name?: string) => {
    if (name !== undefined) return detach(name);
    group.dispose();
    return true;
  };
  group[disposeElement] = group.dispose;
  state.entries.set(id, entry);
  if (expression.integerOnly && !state.viewport) {
    state.viewport = () => refresh(state);
    board.on("boundingbox", state.viewport);
  }
  try {
    refresh(state, true);
  } catch (error) {
    group.dispose();
    throw error;
  }
  return group;
}

/** Register once for standalone JSXGraph boards. JSXGraphBoard calls this before onBoardReady. */
export function registerMFExpression() {
  if (JXG.elements.mfexpression === createMFExpression) return;
  if (JXG.elements.mfexpression)
    throw new Error("JSXGraph already has an mfexpression factory");
  JXG.registerElement("mfexpression", createMFExpression);
}

function showInspectionGlider(
  board: JXG.Board,
  point: JXG.Point,
  value: CompiledGraphExpression,
) {
  const style = getComputedStyle(board.infobox.rendNode);
  const size =
    Number.parseFloat(
      style.getPropertyValue("--mf-jsxgraph-board-coordinate-size"),
    ) || 9;
  const ring =
    style.getPropertyValue("--mf-jsxgraph-board-coordinate-ring").trim() ||
    style.getPropertyValue("--_mf-jsxgraph-board-background").trim() ||
    "#fff";
  point.setAttribute({
    showInfobox: true,
    visible: true,
    size: size / 2,
    strokeWidth: 2,
    strokeColor: ring,
    fillColor: value.color,
    ...(!value.integerOnly && value.gliderAttributes),
  });
}

/**
 * Find managed geometry under a pointer and move matching gliders to the projected position.
 * @param hover - Board-relative screen pixels, or `null` when the pointer leaves.
 * @param underMouse - Native hits for this event. Omit to repeat hit testing after a viewport change.
 * @returns Candidates for {@link nearestGraphHit}, with distances in pixels.
 */
export function inspectGraph(
  board: JXG.Board | null,
  curves: ExpressionGeometry["curves"] | undefined,
  points: ExpressionGeometry["points"] | undefined,
  hover: Point | null,
  hidden: readonly string[],
  underMouse?: ReadonlySet<unknown>,
): GraphHit[] {
  if (!board || !hover) return [];
  const hits: GraphHit[] = [];
  const add = (
    value: CompiledGraphExpression,
    point: JXG.Point,
    kind: GraphHit["kind"],
  ) => {
    if (hidden.includes(value.id)) return;
    const target = { value, point, kind };
    const hit = readGraphHit(
      board,
      kind === "curve"
        ? {
            ...target,
            valid: () =>
              inDomain(value, point.X()) &&
              curves?.get(value.id)?.getAttribute("visible") !== false,
            activate: () => {
              showInspectionGlider(board, point, value);
            },
            deactivate: () =>
              point.setAttribute({ showInfobox: false, visible: false }),
          }
        : target,
      hover,
    );
    if (hit) hits.push(hit);
  };
  for (const { point, definition } of points?.values() ?? []) {
    // The runtime Point method is missing in JSXGraph's declaration.
    if (
      !(underMouse
        ? underMouse.has(point)
        : (
            point as unknown as { hasPoint: (x: number, y: number) => boolean }
          ).hasPoint(hover.x, hover.y))
    )
      continue;
    add(definition.expression, point, "point");
  }
  for (const element of curves?.values() ?? []) {
    const { expressionSource: source, inspectionGlider } = element;
    if (
      hidden.includes(source.id) ||
      !(underMouse
        ? underMouse.has(element)
        : element.hasPoint(hover.x, hover.y))
    )
      continue;
    inspectionGlider.setPositionDirectly(JXG.COORDS_BY_SCREEN, [
      hover.x,
      hover.y,
    ]);
    add(source, inspectionGlider, "curve");
  }
  return hits;
}
