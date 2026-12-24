import type { CodeHighlight } from "../../../../../src/components/PreviewInteractive/index.js";

interface TraceStep<T> {
  state: T;
  highlights: readonly CodeHighlight[];
}

export const nums = [1, 2, 3, 3] as const;
export const files = {
  "Solution.cs": `public class Solution {
    public bool HasDuplicate(int[] nums) {
        if (nums.Length < 2) return false;
        HashSet<int> seen = new();
        foreach (int num in nums)
        {
            if (!seen.Add(num))
            {
                return true;
            }
        }
        return false;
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
  const frame = (state: DuplicateState, lines: number[]): TraceStep<DuplicateState> => ({
    state,
    highlights: lines.map((line) => ({ file: "Solution.cs", startLine: line, endLine: line })),
  });
  if (values.length < 2) return [frame({ index: -1, seen: [], result: false, operation: "Fewer than two values. Return false." }, [3])];
  const seen = new Set<number>();
  const steps = [frame({ index: -1, seen: [], result: null, operation: "Initialize an empty HashSet." }, [4])];
  for (const [index, num] of values.entries()) {
    const duplicate = seen.has(num);
    seen.add(num);
    steps.push(frame({
      index,
      seen: [...seen],
      result: duplicate ? true : null,
      operation: duplicate ? `num = ${num} is already in seen. Add returns false; return true.` : `num = ${num} is new. Add returns true; continue.`,
    }, duplicate ? [7, 9] : [5, 7]));
    if (duplicate) return steps;
  }
  steps.push(frame({ index: -1, seen: [...seen], result: false, operation: "All values are unique. Return false." }, [12]));
  return steps;
}
