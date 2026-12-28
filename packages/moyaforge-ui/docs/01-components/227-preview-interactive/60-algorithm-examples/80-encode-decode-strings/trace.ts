import type { Operation } from "./sources.js";

export function createTrace(values: readonly string[]) {
  let encoded = "",
    i = 0,
    result: string[] = [];
  const frames: {
    operations: Operation[];
    state: {
      encoded: string;
      cursor: number;
      result: string[];
      message: string;
      phase: "encode" | "decode";
      active: [number, number];
    };
  }[] = [];
  let phase: "encode" | "decode" = "encode";
  const emit = (operation: Operation, message: string, start = i, end = i) =>
    frames.push({
      operations: [operation],
      state: {
        encoded,
        cursor: i,
        result: [...result],
        message,
        phase,
        active: [start, end],
      },
    });
  emit("initialize", "Start with an empty encoded string.");
  for (const value of values) {
    const start = encoded.length;
    encoded += value.length + "#" + value;
    emit(
      "encode",
      "Append length, delimiter and value: " + JSON.stringify(value),
      start,
      encoded.length,
    );
  }
  emit("encoded", "Return the encoded string.");
  phase = "decode";
  emit("start", "Initialize the decoded list.");
  emit("cursor", "Initialize the decoding cursor to zero.");
  while (i < encoded.length) {
    const delimiter = encoded.indexOf("#", i);
    emit(
      "delimiter",
      "Find the next delimiter at " + delimiter,
      i,
      delimiter + 1,
    );
    const length = Number(encoded.slice(i, delimiter));
    emit("length", "Read length " + length, i, delimiter);
    i = delimiter + 1;
    emit("advance", "Move past the delimiter.");
    result.push(encoded.slice(i, i + length));
    emit(
      "extract",
      "Extract " + JSON.stringify(result[result.length - 1]),
      i,
      i + length,
    );
    i += length;
    emit("next", "Advance cursor to " + i);
  }
  emit("done", "Return the decoded list.");
  return frames;
}
