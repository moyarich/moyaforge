import { describe, expect, it } from "vitest";
import { bundleExerciseFixture } from "../helpers/bundle-exercise-fixture.js";

describe("json metadata import", () => {
  it("excluded JSON metadata remains importable from an MDX page", async () => {
    const bundled = await bundleExerciseFixture();
    const metadata = "Currency exchange metadata sentinel";
    const included = bundled.includes(metadata);
    console.log("JSON metadata:", metadata, "| included in bundle:", included);
    expect(included).toBeTruthy();
  });
});
