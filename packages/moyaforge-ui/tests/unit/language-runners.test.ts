import { expect, test } from "vitest";
import { defaultRuntimes } from "../../src/runners/defaultRuntimes.js";
import { resolveRuntime, type CodeRuntime } from "../../src/runners/types.js";

test.each([
  ["example.js", "javascript"],
  ["example.ts", "typescript"],
  ["example.py", "python"],
])("selects the built-in runtime for %s", (name, language) => {
  expect(
    resolveRuntime({ name, value: "" }, defaultRuntimes)?.languages,
  ).toContain(language);
});

test("explicit language and custom runtimes take precedence", () => {
  const custom: CodeRuntime = { languages: ["python"], async run() {} };
  expect(
    resolveRuntime({ name: "example.js", language: "python", value: "" }, [
      custom,
      ...defaultRuntimes,
    ]),
  ).toBe(custom);
  expect(
    resolveRuntime({ name: "example.rs", value: "" }, defaultRuntimes),
  ).toBeUndefined();
});

test("executes TypeScript annotations and enums and captures logs", async () => {
  const file = {
    name: "example.ts",
    value:
      "enum Size { Small = 2 }; const size: Size = Size.Small; console.log(size + 3);",
  };
  const runtime = resolveRuntime(file, defaultRuntimes)!;
  const events: unknown[] = [];
  await runtime.run({
    file,
    signal: new AbortController().signal,
    emit: (event) => events.push(event),
  });
  expect(events).toEqual([{ method: "log", data: [5] }]);
});

test("rejects invalid TypeScript syntax", async () => {
  const file = { name: "example.ts", value: "const broken: = 1;" };
  const runtime = resolveRuntime(file, defaultRuntimes)!;
  await expect(
    runtime.run({ file, signal: new AbortController().signal, emit() {} }),
  ).rejects.toThrow();
});
