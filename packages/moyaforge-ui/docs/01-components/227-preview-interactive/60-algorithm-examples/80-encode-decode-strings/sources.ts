import source0 from "./sources/Solution.cs?raw";
import source1 from "./sources/Solution.ts?raw";
import source2 from "./sources/Solution.py?raw";

export const operationIds = [
  "initialize",
  "encode",
  "encoded",
  "start",
  "cursor",
  "delimiter",
  "length",
  "advance",
  "extract",
  "next",
  "done",
] as const;
export type Operation = (typeof operationIds)[number];

export const annotatedFiles = {
  "Solution.cs": source0,
  "Solution.ts": source1,
  "Solution.py": source2,
};
