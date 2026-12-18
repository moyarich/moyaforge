import type {
  GraphExpression,
  CompiledGraphExpression,
} from "./graphExpressions.js";
import { createContext, useContext } from "react";
import type { GraphBoard } from "./GraphBoard.js";
import type { GraphActionContext, GraphBounds } from "./graphTypes.js";
import type { GraphSidebarMetadata, GraphSidebarItem } from "./GraphSidebar.js";

/** Shared state and operations for components inside a JSXGraphBoard. */
export type JSXGraphBoardContextValue = GraphActionContext & {
  /** Native board, null until the rendering surface is initialized. */
  board: GraphBoard | null;
  viewport: GraphBounds;
  expressions: readonly GraphExpression[];
  compiledExpressions: readonly CompiledGraphExpression[];
  /** Compiled expressions followed by registered native sidebar metadata. */
  sidebarValues: readonly GraphSidebarItem[];
  /** Register an opt-in native element for the lifetime of its React owner. */
  registerSidebarElement: (value: GraphSidebarMetadata) => () => void;
  inspectionReset: number;
  debugKeepTooltips: boolean;
  setHovered: (id: string | null) => void;
  hiddenIds: readonly string[];
  selectedId: string | null;
  expanded: boolean;
  setViewport: (bounds: GraphBounds) => void;
  setExpanded: (expanded: boolean) => void;
  setVisible: (id: string, visible: boolean) => void;
  setSelected: (id: string, selected: boolean) => void;
  remove: (id: string) => boolean;
};

export const JSXGraphBoardContext =
  createContext<JSXGraphBoardContextValue | null>(null);

/** Access the nearest graph's shared controller. */
export function useGraphContext(): JSXGraphBoardContextValue {
  const context = useContext(JSXGraphBoardContext);
  if (!context)
    throw new Error("useGraphContext must be used inside JSXGraphBoard");
  return context;
}

/** Access the native JSXGraph board; null until initialized. */
export function useJSXGraphBoard(): GraphBoard | null {
  return useGraphContext().board;
}

/** Resolve static and context-dependent toolbar and sidebar options. */
export function resolveActionOption<C, T extends boolean | string>(
  option: T | ((context: C) => T) | undefined,
  context: C,
  fallback: T,
): T {
  return typeof option === "function" ? option(context) : (option ?? fallback);
}

// Notify only the mounted row. Updating data must not re-register or reorder
// sidebar entries, or re-render the board when a child supplies inline data.
export const sidebarData = Symbol("GraphElement.data");

export function createSidebarData(initial: unknown) {
  let data = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => data,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next: unknown) {
      if (Object.is(data, next)) return;
      data = next;
      listeners.forEach((listener) => listener());
    },
  };
}
