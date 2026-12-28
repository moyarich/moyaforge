export const operationIds = ["value", "next"] as const;
export type Operation = (typeof operationIds)[number];

export const steps = [0, 1].map((state) => ({
  state,
  operations: [state === 0 ? "value" : "next"] as Operation[],
}));
