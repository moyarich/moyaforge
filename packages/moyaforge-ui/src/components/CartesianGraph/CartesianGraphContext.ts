import { createContext, useContext } from "react";
import type { GraphBoard } from "./CartesianGraphBoard.js";
import type { GraphActionContext, GraphBounds, GraphValue, CompiledGraphValue } from "./graphTypes.js";

/** Shared state and operations for components inside a CartesianGraph. */
export type CartesianGraphContextValue = GraphActionContext & {
  /** Native board, null until the rendering surface is initialized. */
  board: GraphBoard | null;
  viewport: GraphBounds;
  values: readonly GraphValue[];
  compiledValues: readonly CompiledGraphValue[];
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
