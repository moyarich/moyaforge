import { createContext, useContext } from "react";
import type { GraphBoard } from "./GraphBoard.js";
import type { GraphActionContext, GraphBounds, GraphExpression, CompiledGraphExpression, GraphSidebarMetadata, GraphSidebarItem } from "./graphTypes.js";

/** Shared state and operations for components inside a CartesianGraph. */
export type CartesianGraphContextValue = GraphActionContext & {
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

export const CartesianGraphContext = createContext<CartesianGraphContextValue | null>(null);

/** Access the nearest graph's shared controller. */
export function useCartesianGraph(): CartesianGraphContextValue {
  const context = useContext(CartesianGraphContext);
  if (!context) throw new Error("useCartesianGraph must be used inside CartesianGraph");
  return context;
}

/** Access the native JSXGraph board; null until initialized. */
export function useJSXGraphBoard(): GraphBoard | null {
  return useCartesianGraph().board;
}
