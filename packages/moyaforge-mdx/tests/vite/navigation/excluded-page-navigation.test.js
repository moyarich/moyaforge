import assert from "node:assert/strict";
import { test } from "vitest";
import { createExerciseFixture } from "../helpers/create-exercise-fixture.js";

test("excluded MDX fragments do not appear in registry navigation", async () => {
  const { discovery } = createExerciseFixture();
  const { registry } = await discovery.get();
  console.log("Registry navigation:", registry.navigation.map(({ file, path, title }) => ({ file, path, title })));
  assert.deepEqual(
    registry.navigation.map((page) => page.file),
    ["currency-exchange/page.mdx"],
  );
});
