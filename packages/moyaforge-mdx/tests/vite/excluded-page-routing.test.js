import assert from "node:assert/strict";
import { test } from "vitest";
import { createExerciseFixture } from "./exercise-composition-fixture.js";

test("excluded MDX fragments do not appear in registry routes", async () => {
  const { discovery } = createExerciseFixture();
  const { registry } = await discovery.get();
  assert.deepEqual(
    registry.routes.map((page) => page.file),
    ["currency-exchange/page.mdx"],
  );
});
