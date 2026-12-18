import type JXG from "jsxgraph";
import type { GraphHit } from "./GraphBoardInfobox.js";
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

const sources: Connect[] = [connectExpressions];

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
