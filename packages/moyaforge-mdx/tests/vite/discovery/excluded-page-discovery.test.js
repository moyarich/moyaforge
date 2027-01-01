import { describe, expect, it } from "vitest";
import { createExerciseFixture } from "../helpers/create-exercise-fixture.js";

describe("excluded page discovery", () => {
  it("excluded MDX fragments do not appear in registry pages", async () => {
    const { discovery } = createExerciseFixture();
    const { registry } = await discovery.get();
    console.log("Page discovery lists independent registered pages, not every document that can be imported into a page.");
    console.log("Registry pages:", registry.pages.map(({ file, path, title }) => ({ file, path, title })));
    expect(registry.pages.map((page) => page.file)).toEqual(["currency-exchange/page.mdx"]);
  });
});
