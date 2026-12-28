import type { BindingDefinition } from "./bindings.js";

export interface VisualizerPreset {
  readonly bindings: BindingDefinition;
}

/** Presets describe props only; consumers choose their own rendering components. */
export const visualizerPresets = {
  array: { bindings: { values: { expr: "$variables.arr" } } },
  linkedList: { bindings: { head: { expr: "$variables.this.head" } } },
  graph: {
    bindings: {
      graph: { expr: "$variables.graph" },
      distances: { expr: "$variables.dist" },
      visited: { expr: "$variables.visited" },
      current: { expr: "$variables.current" },
    },
  },
  callStack: { bindings: { calls: { expr: "$frame.stack" } } },
} as const satisfies Record<string, VisualizerPreset>;

export type VisualizerPresetName = keyof typeof visualizerPresets;

/** Overrides are shallow by design: each prop is an independent binding. */
export function createVisualizerBindings(
  preset: VisualizerPresetName | VisualizerPreset,
  overrides: BindingDefinition = {},
): BindingDefinition {
  const definition =
    typeof preset === "string" ? visualizerPresets[preset] : preset;
  if (!definition) throw new Error("Unknown visualizer preset");
  return { ...definition.bindings, ...overrides };
}
