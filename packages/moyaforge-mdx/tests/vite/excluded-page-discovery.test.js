import assert from "node:assert/strict";
import { test } from "vitest";
import { createExerciseFixture } from "./exercise-composition-fixture.js";

test("excluded MDX fragments do not appear in registry pages", async () => {
  const { discovery } = createExerciseFixture();
  const { registry } = await discovery.get();
  assert.deepEqual(
    registry.pages.map((page) => page.file),
    ["currency-exchange/page.mdx"],
  );
});
