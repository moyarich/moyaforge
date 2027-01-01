import { describe, expect, it } from "vitest";
import { createExerciseFixture } from "../helpers/create-exercise-fixture.js";

describe("excluded page routing", () => {
  it("excluded MDX fragments do not appear in registry routes", async () => {
    const { discovery } = createExerciseFixture();
    const { registry } = await discovery.get();
    console.log("Routes identify independently accessible pages. Imported MDX fragments do not require their own routes.");
    console.log("Registry routes:", registry.routes.map(({ file, path, title }) => ({ file, path, title })));
    expect(registry.routes.map((page) => page.file)).toEqual(["currency-exchange/page.mdx"]);
  });
});
