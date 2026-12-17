import { useLayoutEffect, useRef } from "react";
import type JXG from "jsxgraph";
import { useJSXGraphBoard } from "./CartesianGraphContext.js";
import { registerGraphBoardCleanup, type GraphBoard } from "./CartesianGraphBoard.js";

/** React lifetime for native JSXGraph geometry. Change the React key to reconstruct it. */
export type GraphElementProps<T> = {
  create: (board: GraphBoard) => T;
  onCreate?: (element: T, board: GraphBoard) => void | (() => void);
  update?: (element: T, board: GraphBoard) => void;
};

export function GraphElement<T>({create,onCreate,update}: GraphElementProps<T>) {
  const board = useJSXGraphBoard();
  const latest = useRef({create,onCreate,update});
  latest.current = {create,onCreate,update};
  const instance = useRef<{element:T; board:GraphBoard} | null>(null);

  useLayoutEffect(() => {
    if (!board) return;
    // Include native auxiliary objects (e.g. circle centers), not existing parents.
    const existing = new Set(board.objectsList);
    const owned = () => (board.objectsList as JXG.GeometryElement[]).filter(object => !existing.has(object));
    let objects: JXG.GeometryElement[] = [];
    let cleanup: void | (() => void);
    try {
      const element = latest.current.create(board);
      objects = owned();
      cleanup = latest.current.onCreate?.(element,board);
      instance.current = {element,board};
    } catch (error) {
      board.removeObject(owned().reverse());
      throw error;
    }
    let active = true;
    let unregister = () => {};
    const release = () => {
      if (!active) return;
      active = false;
      unregister();
      instance.current = null;
      try { cleanup?.(); }
      finally {
        board.removeObject(objects.filter(object => board.objects[object.id] === object).reverse());
      }
    };
    unregister = registerGraphBoardCleanup(board,release);
    return release;
  }, [board]);

  useLayoutEffect(() => {
    const current = instance.current;
    if (current) latest.current.update?.(current.element,current.board);
  });
  return null;
}
