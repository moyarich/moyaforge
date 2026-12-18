import { useLayoutEffect, useRef } from "react";
import type JXG from "jsxgraph";
import { useCartesianGraph } from "./GraphContext.js";
import type { GraphSidebarMetadata } from "./graphTypes.js";
import { registerGraphBoardCleanup, type GraphBoard } from "./GraphBoard.js";

/** React lifetime for native JSXGraph geometry. Change the React key to reconstruct it. */
export type GraphElementProps<T> = {
  /** Create the native object once per board/key lifetime. */
  create: (board: GraphBoard) => T;
  /** Opt into sidebar visibility and selection. The returned element must support native setAttribute. */
  sidebar?: GraphSidebarMetadata;
  /** Subscribe to native events; return a cleanup function to unsubscribe. */
  onCreate?: (element: T, board: GraphBoard) => void | (() => void);
  /** Synchronize React props or state with the existing native object after each render. */
  update?: (element: T, board: GraphBoard) => void;
};

type NativeVisibilityElement = {
  setAttribute: (attributes: { visible: boolean }) => unknown;
  visProp?: { visible?: unknown };
  element2D?: NativeVisibilityElement;
  polyhedron?: NativeVisibilityElement | null;
};

export function GraphElement<T>({create,onCreate,update,sidebar}: GraphElementProps<T>) {
  const { board, hiddenIds, registerSidebarElement } = useCartesianGraph();
  const { id, label, color, description, equation } = sidebar ?? {};
  const sidebarVisible = id === undefined || !hiddenIds.includes(id);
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
  useLayoutEffect(() => {
    if (!board || !instance.current || id === undefined || label === undefined || color === undefined) return;
    const element = instance.current.element as NativeVisibilityElement;
    if (typeof element?.setAttribute !== "function") return;
    return registerSidebarElement({ id, label, color, description, equation });
  }, [board, registerSidebarElement, id, label, color, description, equation]);

  useLayoutEffect(() => {
    if (id === undefined || !instance.current) return;
    const element = instance.current.element as NativeVisibilityElement;
    if (typeof element?.setAttribute !== "function") return;
    // JSXGraph owns the actual visibility and rendering. A shaded 3D surface
    // uses a polyhedron rather than its intentionally hidden wireframe.
    if (element.visProp?.visible !== sidebarVisible) {
      element.setAttribute({ visible: sidebarVisible });
      if (element.polyhedron) {
        element.element2D?.setAttribute({ visible: false });
        element.polyhedron.setAttribute({ visible: sidebarVisible });
      }
    }
  });
  return null;
}
