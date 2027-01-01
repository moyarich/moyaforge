import { beforeAll, describe, expect, it } from "vitest";
import { bundleExerciseFixture } from "../helpers/bundle-exercise-fixture.js";

describe("MDX document composition", () => {
  let bundled;

  beforeAll(async () => {
    bundled = await bundleExerciseFixture();
  });

  it.each(["Introduction", "Instructions", "Hints"])(
    "includes the %s fragment",
    (name) => {
      const body = name + " fragment sentinel";
      console.log("An excluded MDX fragment can contribute content to a registered page through an ordinary import. The bundle check verifies that its content is present.");
      console.log("MDX fragment:", body, "| included:", bundled.includes(body));
      expect(bundled).toContain(body);
    },
  );
});
