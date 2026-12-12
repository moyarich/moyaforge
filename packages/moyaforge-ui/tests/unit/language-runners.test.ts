import { expect, test } from "vitest";
import { defaultRuntimes } from "../../src/runners/defaultRuntimes.js";
import { resolveRuntime, type CodeRuntime } from "../../src/runners/types.js";

test.each([["example.js", "javascript"], ["example.ts", "typescript"], ["example.py", "python"]])("selects the built-in runtime for %s", (name, language) => {
  expect(resolveRuntime({ name, value: "" }, defaultRuntimes)?.languages).toContain(language);
});

test("explicit language and custom runtimes take precedence", () => {
  const custom: CodeRuntime = { languages: ["python"], async run() {} };
  expect(resolveRuntime({ name: "example.js", language: "python", value: "" }, [custom, ...defaultRuntimes])).toBe(custom);
  expect(resolveRuntime({ name: "example.rs", value: "" }, defaultRuntimes)).toBeUndefined();
});
