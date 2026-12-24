export const operationIds = ["guard","initialize","iterate","add","duplicate","unique"] as const;
export type Operation = (typeof operationIds)[number];

interface TraceStep<T> {
  state: T;
  operations: readonly Operation[];
}

export const nums = [1, 2, 3, 3] as const;
export const annotatedFiles = {
  "Solution.cs": `public class Solution {
    public bool HasDuplicate(int[] nums) {
        if (nums.Length < 2) return false; /* @step:guard */
        HashSet<int> seen = new(); /* @step:initialize */
        foreach (int num in nums) /* @step:iterate */
        {
            if (!seen.Add(num)) /* @step:add */
            {
                return true; /* @step:duplicate */
            }
        }
        return false; /* @step:unique */
    }
}`,
};

export interface DuplicateState {
  index: number;
  seen: number[];
  result: boolean | null;
  operation: string;
}

export function createTrace(values: readonly number[]): TraceStep<DuplicateState>[] {
  const frame = (state: DuplicateState, operations: Operation[]): TraceStep<DuplicateState> => ({
    state,
    operations,
  });
  if (values.length < 2) return [frame({ index: -1, seen: [], result: false, operation: "Fewer than two values. Return false." }, ["guard"])];
  const seen = new Set<number>();
  const steps = [frame({ index: -1, seen: [], result: null, operation: "Initialize an empty HashSet." }, ["initialize"])];
  for (const [index, num] of values.entries()) {
    const duplicate = seen.has(num);
    seen.add(num);
    steps.push(frame({
      index,
      seen: [...seen],
      result: duplicate ? true : null,
      operation: duplicate ? `num = ${num} is already in seen. Add returns false; return true.` : `num = ${num} is new. Add returns true; continue.`,
    }, duplicate ? ["add", "duplicate"] : ["iterate", "add"]));
    if (duplicate) return steps;
  }
  steps.push(frame({ index: -1, seen: [...seen], result: false, operation: "All values are unique. Return false." }, ["unique"]));
  return steps;
}
