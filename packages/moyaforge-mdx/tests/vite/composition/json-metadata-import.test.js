import assert from "node:assert/strict";
import { test } from "vitest";
import { bundleExerciseFixture } from "../helpers/bundle-exercise-fixture.js";

test("excluded JSON metadata remains importable from an MDX page", async () => {
  const bundled = await bundleExerciseFixture();
  const metadata = "Currency exchange metadata sentinel";
  const included = bundled.includes(metadata);
  console.log("JSON metadata:", metadata, "| included in bundle:", included);
  assert.ok(included);
});
