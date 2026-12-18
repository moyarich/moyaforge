import { useLayoutEffect, useRef } from "react";
import type JXG from "jsxgraph";
import { useGraphContext } from "./GraphContext.js";
import {
  registerElementInfobox,
  type GraphInfoboxRenderer,
} from "./GraphBoardInfobox.js";
import type { GraphSidebarMetadata } from "./GraphSidebar.js";
import { registerGraphBoardCleanup, type GraphBoard } from "./GraphBoard.js";

/** React lifetime for native JSXGraph geometry. Change the React key to reconstruct it. */
export type GraphElementProps<T> = {
  /** Create the native object once per board/key lifetime. */
  create: (board: GraphBoard) => T;
  /** Control one native element or a nested array of elements, such as a chart, from a single sidebar row. */
  sidebar?: GraphSidebarMetadata;
  /** Customize native point/glider infobox content; opt in with showInfobox. */
  renderInfobox?: GraphInfoboxRenderer<T>;
  /** Subscribe to native events; return a cleanup function to unsubscribe. */
  onCreate?: (element: T, board: GraphBoard) => void | (() => void);
  /** Synchronize React props or state with the existing native object after each render. */
  update?: (element: T, board: GraphBoard) => void;
};

type VisibilityElement = {
  setAttribute: (attributes: { visible: boolean }) => unknown;
  visProp?: { visible?: unknown };
  element2D?: VisibilityElement;
  polyhedron?: VisibilityElement | null;
};

// JSXGraph charts return one entry per style, with nested arrays for bars and points.
function visibilityTargets(element: unknown): VisibilityElement[] {
  if (Array.isArray(element)) return element.flatMap(visibilityTargets);
  if (
    !element ||
    typeof element !== "object" ||
    !("setAttribute" in element) ||
    typeof element.setAttribute !== "function"
  )
    return [];
  return [element as VisibilityElement];
}

/**
 * Mount native geometry inside `JSXGraphBoard` and remove it on unmount.
 * Use `update` to change an existing element or change its React key to recreate it.
 * @example
 * <GraphElement
 *   create={(board) => board.create("point", [2, 3], { name: "A", showInfobox: true })}
 * />
 */
export function GraphElement<T>({
  create,
  onCreate,
  update,
  sidebar,
  renderInfobox,
}: GraphElementProps<T>) {
  const { board, hiddenIds, registerSidebarElement } = useGraphContext();
  const { id, label, color, description, equation } = sidebar ?? {};
  const sidebarVisible = id === undefined || !hiddenIds.includes(id);
  const latest = useRef({ create, onCreate, update, renderInfobox });
  latest.current = { create, onCreate, update, renderInfobox };
  const instance = useRef<{
    element: T;
    board: GraphBoard;
    targets: VisibilityElement[];
  } | null>(null);

  useLayoutEffect(() => {
    if (!board) return;
    // Include native auxiliary objects (e.g. circle centers), not existing parents.
    const existing = new Set(board.objectsList);
    const owned = () =>
      (board.objectsList as JXG.GeometryElement[]).filter(
        (object) => !existing.has(object),
      );
    let objects: JXG.GeometryElement[] = [];
    let cleanup: void | (() => void);
    try {
      const element = latest.current.create(board);
      objects = owned();
      cleanup = latest.current.onCreate?.(element, board);
      instance.current = {
        element,
        board,
        targets: visibilityTargets(element),
      };
    } catch (error) {
      board.removeObject(owned().reverse());
      throw error;
    }
    return registerGraphBoardCleanup(board, () => {
      instance.current = null;
      try {
        cleanup?.();
      } finally {
        board.removeObject(
          objects
            .filter((object) => board.objects[object.id] === object)
            .reverse(),
        );
      }
    });
  }, [board]);

  useLayoutEffect(() => {
    const current = instance.current;
    if (!current || !renderInfobox) return;
    const release = registerElementInfobox<T>(current.element, (context) =>
      latest.current.renderInfobox?.(context),
    );
    return registerGraphBoardCleanup(current.board, release);
  }, [board, !!renderInfobox]);
  useLayoutEffect(() => {
    const current = instance.current;
    if (current) latest.current.update?.(current.element, current.board);
  });
  useLayoutEffect(() => {
    if (
      !board ||
      !instance.current?.targets.length ||
      id === undefined ||
      label === undefined ||
      color === undefined
    )
      return;
    return registerSidebarElement({ id, label, color, description, equation });
  }, [board, registerSidebarElement, id, label, color, description, equation]);

  useLayoutEffect(() => {
    if (id === undefined || !instance.current) return;
    for (const element of instance.current.targets) {
      // JSXGraph owns the actual visibility and rendering. A shaded 3D surface
      // uses a polyhedron rather than its intentionally hidden wireframe.
      if (element.visProp?.visible !== sidebarVisible) {
        element.setAttribute({ visible: sidebarVisible });
        if (element.polyhedron) {
          element.element2D?.setAttribute({ visible: false });
          element.polyhedron.setAttribute({ visible: sidebarVisible });
        }
      }
    }
  });
  return null;
}
