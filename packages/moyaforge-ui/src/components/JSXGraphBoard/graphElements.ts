import JXG from "jsxgraph";
import { readGraphHit, type GraphHit } from "./GraphBoardInfobox.js";
import type { GraphBoardTheme } from "./graphTheme.js";

import { connectExpressions } from "./mfexpression.js";

/** A native element family owns its geometry and supplies optional pointer targets. */
export type GraphElementSource = {
  hasTargets(): boolean;
  update(
    theme: GraphBoardTheme,

    focused: string | null,
  ): void;
  inspect(
    hover: { x: number; y: number },
    underMouse?: ReadonlySet<unknown>,
  ): GraphHit[];
  dispose(): void;
};
type Connect = (
  board: JXG.Board,
  theme: GraphBoardTheme,
  invalidate?: () => void,
) => GraphElementSource;

type NativeInspection = {
  element: JXG.Circle | JXG.Line | JXG.Curve;
  point: JXG.Point;
  metadata: () => GraphHit["metadata"] | undefined;
};
const nativeTargets = new WeakMap<JXG.Board, Set<NativeInspection>>();

/** Opt-in inspection of native slide objects; JSXGraph owns projection. */
export function registerNativeInspection(
  board: JXG.Board,
  element: unknown,
  metadata: NativeInspection["metadata"],
) {
  if (!(
    element instanceof JXG.Circle ||
    element instanceof JXG.Line ||
    element instanceof JXG.Curve
  ))
    return () => {};
  const targets = nativeTargets.get(board);
  if (!targets) return () => {};
  const point = board.create("glider", [0, 0, element], {
    name: "",
    fixed: true,
    visible: false,
    showInfobox: false,
    withLabel: false,
    highlight: false,
    snapToGrid: false,
    snapToPoints: false,
  } as JXG.PointAttributes) as JXG.Point;
  const target = { element, point, metadata };
  targets.add(target);
  return () => {
    targets.delete(target);
  };
}

const connectNativeInspection: Connect = (board) => {
  const targets = new Set<NativeInspection>();
  nativeTargets.set(board, targets);
  return {
    hasTargets: () => targets.size > 0,
    update() {},
    inspect(hover, underMouse) {
      const hits: GraphHit[] = [];
      for (const { element, point, metadata } of targets) {
        if (
          board.objects[element.id] !== element ||
          element.getAttribute("visible") === false ||
          !(underMouse
            ? underMouse.has(element)
            : "hasPoint" in element &&
              typeof element.hasPoint === "function" &&
              element.hasPoint(hover.x, hover.y))
        )
          continue;
        point.setPositionDirectly(JXG.COORDS_BY_SCREEN, [hover.x, hover.y]);
        const presentation = metadata() ?? {
          label: element.name || "Geometry",
          color: String(element.getAttribute("strokeColor")),
        };
        const hit = readGraphHit(
          board,
          {
            owner: element,
            point,
            metadata: presentation,
            kind: "curve",
            valid: () =>
              board.objects[element.id] === element &&
              element.getAttribute("visible") !== false,
            activate: () =>
              point.setAttribute({
                visible: true,
                showInfobox: true,
                fillColor: presentation.color,
              }),
            deactivate: () =>
              point.setAttribute({ visible: false, showInfobox: false }),
          },
          hover,
        );
        if (hit) hits.push(hit);
      }
      return hits;
    },
    dispose() {
      targets.clear();
      nativeTargets.delete(board);
    },
  };
};

const sources: Connect[] = [connectExpressions, connectNativeInspection];

export function connectGraphElements(
  board: JXG.Board,
  theme: GraphBoardTheme,
  invalidate?: () => void,
) {
  const connections = sources.map((connect) =>
    connect(board, theme, invalidate),
  );
  return {
    board,
    hasTargets: () => connections.some((source) => source.hasTargets()),
    update(
      next: GraphBoardTheme,

      focused: string | null,
    ) {
      for (const source of connections) source.update(next, focused);
    },
    inspect(
      hover: { x: number; y: number },
      underMouse?: ReadonlySet<unknown>,
    ) {
      return connections.flatMap((source) => source.inspect(hover, underMouse));
    },
    dispose() {
      for (const source of connections) source.dispose();
    },
  };
}
