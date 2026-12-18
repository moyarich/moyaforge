import type JXG from "jsxgraph";
import type { GraphHit } from "./GraphBoardInfobox.js";
import type { GraphBoardTheme } from "./graphTheme.js";
import type { GraphSidebarItem } from "./GraphSidebar.js";
import { connectExpressions } from "./mfexpression.js";

/** A native element family owns its geometry and supplies optional pointer targets. */
export type GraphElementSource = {
  update(
    theme: GraphBoardTheme,
    hidden: readonly string[],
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
  publish: (items: GraphSidebarItem[]) => void,
) => GraphElementSource;

const sources: Connect[] = [connectExpressions];

export function connectGraphElements(
  board: JXG.Board,
  theme: GraphBoardTheme,
  notify?: (items: GraphSidebarItem[]) => void,
) {
  const rows: GraphSidebarItem[][] = [];
  const connections = sources.map((connect, index) =>
    connect(board, theme, (items) => {
      rows[index] = items;
      notify?.(rows.flat());
    }),
  );
  return {
    board,
    update(
      next: GraphBoardTheme,
      hidden: readonly string[],
      focused: string | null,
    ) {
      for (const source of connections) source.update(next, hidden, focused);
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
