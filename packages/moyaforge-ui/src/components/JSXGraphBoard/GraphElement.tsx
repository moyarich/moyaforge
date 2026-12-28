import {
  disposeElement,
  elementPresentation,
  type GraphElementMetadata,
} from "./graphTypes.js";
import { useLayoutEffect, useRef, useState } from "react";
import type JXG from "jsxgraph";
import { registerNativeInspection } from "./graphElements.js";
import {
  createElementData,
  sidebarData,
  useGraphContext,
} from "./GraphContext.js";
import {
  registerElementInfobox,
  type GraphInfoboxRenderer,
} from "./GraphBoardInfobox.js";

import { registerGraphBoardCleanup, type GraphBoard } from "./GraphBoard.js";

/** React lifetime for native JSXGraph geometry. Change the React key to reconstruct it. */
export type GraphElementProps<
  T,
  TData = undefined,
  TMetadata extends GraphElementMetadata = GraphElementMetadata,
> = {
  /** Create the native object once per board/key lifetime. */
  create: (board: GraphBoard, data: TData) => T;
  /** Customize native point/glider infobox content; opt in with showInfobox. */
  renderInfobox?: GraphInfoboxRenderer<T, TData, TMetadata>;
  /** Subscribe to native events; return a cleanup function to unsubscribe. */
  onCreate?: (element: T, board: GraphBoard) => void | (() => void);
  /** Synchronize React props or state with the existing native object after each render. */
  update?: (element: T, board: GraphBoard, data: TData) => void;
  /** Application data shared with create, update and this element’s infobox and sidebar renderers. */
  data?: TData;
  /** Inspect native circles, lines and curves with a fixed hover glider. */
  inspect?: boolean;
} & (undefined extends TData ? unknown : { data: TData }) &
  (
    | {
        /** Shared presentation for infoboxes and optional sidebar rows. */
        metadata: TMetadata;
        /** Register a sidebar row using this metadata. @default false */
        sidebar?: boolean;
      }
    | { metadata?: undefined; sidebar?: false }
  );

type VisibilityElement = {
  [elementPresentation]?: (
    metadata?: GraphElementMetadata,
  ) => GraphElementMetadata | undefined;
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
export function GraphElement<
  T,
  TData = undefined,
  TMetadata extends GraphElementMetadata = GraphElementMetadata,
>({
  data: inputData,
  create,
  onCreate,
  update,
  sidebar = false,
  metadata,
  renderInfobox,
  inspect = false,
}: GraphElementProps<T, TData, TMetadata>) {
  // The props require data whenever TData excludes undefined.
  const data = inputData as TData;
  const { board, hiddenIds, registerSidebarElement } = useGraphContext();
  const stableMetadata = useRef(metadata);
  const previous = stableMetadata.current;
  if (
    previous !== metadata &&
    (!previous ||
      !metadata ||
      Object.keys(previous).length !== Object.keys(metadata).length ||
      Object.keys(metadata).some(
        (key) =>
          !Object.prototype.hasOwnProperty.call(previous, key) ||
          (key === "domain"
            ? previous.domain?.length !== metadata.domain?.length ||
              previous.domain?.some(
                (value, index) => !Object.is(value, metadata.domain?.[index]),
              )
            : !Object.is(
                previous[key as keyof TMetadata],
                metadata[key as keyof TMetadata],
              )),
      ))
  ) {
    stableMetadata.current = metadata;
  }
  const entry = stableMetadata.current;
  const id = entry?.id;
  const sidebarVisible =
    !sidebar || id === undefined || !hiddenIds.includes(id);
  const [elementData] = useState(() => createElementData(data));
  const latest = useRef({ create, onCreate, update, renderInfobox, data });
  latest.current = { create, onCreate, update, renderInfobox, data };
  const instance = useRef<{
    element: T;
    board: GraphBoard;
    targets: VisibilityElement[];
    hiddenBySidebar?: boolean;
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
    let dispose: (() => void) | undefined;
    let cleanup: void | (() => void);
    try {
      const element = latest.current.create(board, latest.current.data);
      if (
        element &&
        typeof element === "object" &&
        disposeElement in element &&
        typeof element[disposeElement] === "function"
      ) {
        const release = element[disposeElement];
        dispose = () => release.call(element);
      }
      const releaseInspection = inspect
        ? registerNativeInspection(
            board,
            element,
            () => elementData.getSnapshot().metadata,
          )
        : undefined;
      objects = owned();
      const consumerCleanup = latest.current.onCreate?.(element, board);
      cleanup = () => {
        releaseInspection?.();
        consumerCleanup?.();
      };
      instance.current = {
        element,
        board,
        targets: visibilityTargets(element),
      };
    } catch (error) {
      dispose?.();
      board.removeObject(owned().reverse());
      throw error;
    }
    return registerGraphBoardCleanup(board, () => {
      instance.current = null;
      try {
        cleanup?.();
      } finally {
        dispose?.();
        board.removeObject(
          objects
            .filter((object) => board.objects[object.id] === object)
            .reverse(),
        );
      }
    });
  }, [board, inspect]);

  useLayoutEffect(() => {
    const current = instance.current;
    if (!current) return;
    const release = registerElementInfobox(current.element, {
      source: elementData,
      render: renderInfobox
        ? (context) =>
            latest.current.renderInfobox?.({
              ...context,
              element: current.element,
              metadata: context.metadata as TMetadata | undefined,
              data: latest.current.data,
            })
        : undefined,
    });
    return registerGraphBoardCleanup(current.board, release);
  }, [board, elementData, !!renderInfobox]);
  useLayoutEffect(() => {
    const current = instance.current;
    if (current) latest.current.update?.(current.element, current.board, data);
    elementData.set(data);
  });
  useLayoutEffect(() => {
    if (!board || !instance.current || !entry) return;
    const target = instance.current.targets[0];
    const resolved = target?.[elementPresentation]?.(entry) ?? entry;
    elementData.setMetadata(resolved);
    const row = { ...resolved, [sidebarData]: elementData };
    const unregister =
      sidebar && target ? registerSidebarElement(row) : undefined;
    return () => {
      target?.[elementPresentation]?.();
      elementData.setMetadata();
      unregister?.();
    };
  }, [board, registerSidebarElement, sidebar, elementData, entry]);

  useLayoutEffect(() => {
    if (!instance.current || (!sidebar && !instance.current.hiddenBySidebar))
      return;
    instance.current.hiddenBySidebar = !sidebarVisible;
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
