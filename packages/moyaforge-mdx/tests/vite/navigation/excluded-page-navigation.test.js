import { describe, expect, it } from "vitest";
import { createExerciseFixture } from "../helpers/create-exercise-fixture.js";

describe("excluded page navigation", () => {
  it("excluded MDX fragments do not appear in registry navigation", async () => {
    const { discovery } = createExerciseFixture();
    const { registry } = await discovery.get();
    console.log("Navigation lists registered menu entries. Excluded MDX fragments can still be imported into a page without becoming menu entries.");
    console.log("Registry navigation:", registry.navigation.map(({ file, path, title }) => ({ file, path, title })));
    expect(registry.navigation.map((page) => page.file)).toEqual(["currency-exchange/page.mdx"]);
  });
});
