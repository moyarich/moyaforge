import { fileURLToPath } from "node:url";
import { createContentDiscovery } from "../../../dist/index.js";

export function createExerciseFixture() {
  const root = fileURLToPath(
    new URL("../../fixtures/exercise-composition/", import.meta.url),
  );
  const registry = {
    sources: {
      docs: {
        base: "docs",
        include: ["**/*.{md,mdx}", "**/.docs/**/*.mdx"],
        exclude: ["**/.docs/**", "**/.meta/**"],
        pageFiles: "all",
      },
    },
  };
  return { root, registry, discovery: createContentDiscovery(registry, root) };
}
