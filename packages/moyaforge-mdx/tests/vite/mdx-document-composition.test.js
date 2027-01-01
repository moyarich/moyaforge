import assert from "node:assert/strict";
import { test } from "vitest";
import { bundleExerciseFixture } from "./exercise-composition-fixture.js";

test("excluded MDX fragments compose a single exercise page", async () => {
  const bundled = await bundleExerciseFixture();
  for (const body of [
    "Introduction fragment sentinel",
    "Instructions fragment sentinel",
    "Hints fragment sentinel",
  ]) {
    assert.ok(bundled.includes(body), "Missing composed content: " + body);
  }
});
