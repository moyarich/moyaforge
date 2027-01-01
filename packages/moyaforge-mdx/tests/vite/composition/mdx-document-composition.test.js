import assert from "node:assert/strict";
import { test } from "vitest";
import { bundleExerciseFixture } from "../helpers/bundle-exercise-fixture.js";

test("excluded MDX fragments compose a single exercise page", async () => {
  const bundled = await bundleExerciseFixture();
  for (const body of [
    "Introduction fragment sentinel",
    "Instructions fragment sentinel",
    "Hints fragment sentinel",
  ]) {
    const included = bundled.includes(body);
    console.log("MDX fragment:", body, "| included in bundle:", included);
    assert.ok(included, "Missing composed content: " + body);
  }
});
