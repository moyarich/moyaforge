import assert from "node:assert/strict";
import { test } from "vitest";
import { bundleExerciseFixture } from "./exercise-composition-fixture.js";

test("excluded JSON metadata remains importable from an MDX page", async () => {
  const bundled = await bundleExerciseFixture();
  assert.ok(bundled.includes("Currency exchange metadata sentinel"));
});
