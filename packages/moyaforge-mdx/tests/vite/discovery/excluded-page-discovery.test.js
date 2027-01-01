import assert from "node:assert/strict";
import { test } from "vitest";
import { createExerciseFixture } from "../helpers/create-exercise-fixture.js";

test("excluded MDX fragments do not appear in registry pages", async () => {
  const { discovery } = createExerciseFixture();
  const { registry } = await discovery.get();
  console.log("Registry pages:", registry.pages.map(({ file, path, title }) => ({ file, path, title })));
  assert.deepEqual(
    registry.pages.map((page) => page.file),
    ["currency-exchange/page.mdx"],
  );
});
