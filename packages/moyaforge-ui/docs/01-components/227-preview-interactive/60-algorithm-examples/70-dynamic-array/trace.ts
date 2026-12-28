export const operationIds = [
  "initialize",
  "get",
  "set",
  "check",
  "push",
  "pop",
  "allocate",
  "copy",
  "replace",
  "size",
  "capacity",
] as const;
type Operation = (typeof operationIds)[number];
export type Command =
  | readonly ["pushback", number]
  | readonly ["get", number]
  | readonly ["set", number, number]
  | readonly ["popback" | "getSize" | "getCapacity" | "resize"];
export interface TestCase {
  name: string;
  capacity: number;
  commands: readonly Command[];
  expected: readonly (number | null)[];
}
export const cases: readonly TestCase[] = [
  {
    name: "Grow from capacity 1",
    capacity: 1,
    commands: [
      ["pushback", 10],
      ["pushback", 20],
      ["getCapacity"],
      ["get", 0],
      ["getSize"],
    ],
    expected: [null, null, 2, 10, 2],
  },
  {
    name: "Set, get and pop",
    capacity: 2,
    commands: [
      ["pushback", 4],
      ["pushback", 8],
      ["set", 0, 9],
      ["get", 0],
      ["popback"],
      ["getSize"],
      ["getCapacity"],
    ],
    expected: [null, null, null, 9, 8, 1, 2],
  },
  {
    name: "Repeated growth",
    capacity: 1,
    commands: [
      ["pushback", 1],
      ["pushback", 2],
      ["pushback", 3],
      ["pushback", 4],
      ["pushback", 5],
      ["getCapacity"],
      ["getSize"],
    ],
    expected: [null, null, null, null, null, 8, 5],
  },
  {
    name: "Explicit resize and reuse",
    capacity: 2,
    commands: [
      ["pushback", 7],
      ["resize"],
      ["popback"],
      ["pushback", 0],
      ["get", 0],
      ["getCapacity"],
    ],
    expected: [null, null, 7, null, 0, 4],
  },
];
export function createTrace(test: TestCase) {
  if (!Number.isSafeInteger(test.capacity) || test.capacity < 1)
    throw new Error("Capacity must be positive");
  let capacity = test.capacity;
  const values: number[] = [];
  const outputs: (number | null)[] = [];
  let commandIndex = -1;
  let pending: (number | null)[] | null = null;
  const steps: {
    operations: readonly Operation[];
    state: {
      values: number[];
      capacity: number;
      pending: (number | null)[] | null;
      outputs: (number | null)[];
      commandIndex: number;
      active: number;
      message: string;
    };
  }[] = [];
  const emit = (operation: Operation, message: string, active = -1) =>
    steps.push({
      operations: [operation],
      state: {
        values: [...values],
        capacity,
        pending: pending ? [...pending] : null,
        outputs: [...outputs],
        commandIndex,
        active,
        message,
      },
    });
  const resize = () => {
    pending = Array<number | null>(capacity * 2).fill(null);
    emit("allocate", "Allocate a new array with twice the capacity.");
    for (const [i, value] of values.entries()) {
      pending[i] = value;
      emit("copy", "Copy element " + i, i);
    }
    capacity *= 2;
    pending = null;
    emit("replace", "Replace the old backing array.");
  };
  emit("initialize", "Allocate the initial backing array.");
  for (const command of test.commands) {
    commandIndex++;
    const [name, a, b] = command;
    let output: number | null = null;
    if (name === "pushback") {
      emit(
        "check",
        values.length === capacity
          ? "Array is full; resize."
          : "Space is available.",
      );
      if (values.length === capacity) resize();
      values.push(a);
      outputs.push(null);
      emit("push", "Append " + a, values.length - 1);
      continue;
    }
    if (name === "resize") {
      resize();
      outputs.push(null);
      emit("replace", "Resize complete.");
      continue;
    }
    if (name === "get" || name === "set") {
      if (!Number.isInteger(a) || a < 0 || a >= values.length)
        throw new Error("Index out of bounds");
      if (name === "get") output = values[a]!;
      else values[a] = b;
    } else if (name === "popback") {
      if (!values.length) throw new Error("Cannot pop an empty array");
      output = values.pop()!;
    } else if (name === "getSize") output = values.length;
    else if (name === "getCapacity") output = capacity;
    outputs.push(output);
    emit(
      name === "getSize"
        ? "size"
        : name === "getCapacity"
          ? "capacity"
          : name === "popback"
            ? "pop"
            : name,
      name + (output === null ? " complete" : " returns " + output),
      name === "get" || name === "set" ? a : -1,
    );
  }
  return steps;
}
