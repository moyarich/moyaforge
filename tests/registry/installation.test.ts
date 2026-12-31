import { test, expect } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, relative } from "node:path";
import {
  planComponentInstallation,
  applyPlan,
} from "../../packages/moyaforge-cli/src/index.ts";

test("each registry item installs independently at its declared targets", async () => {
  const repository = resolve(import.meta.dirname, "../..");
  const registry = JSON.parse(
    await readFile(resolve(repository, "registry.json"), "utf8"),
  );
  const root = await mkdtemp(resolve(tmpdir(), "moyaforge-registry-contract-"));
  try {
    for (const item of registry.items) {
      const plan = await planComponentInstallation({
        root,
        names: [item.name],
        registry: repository,
      });
      expect(plan.items.at(-1), item.name).toBe(item.name);
      expect(plan.files.length, item.name).toBeGreaterThan(0);
      for (const file of plan.files) {
        const target = relative(root, file.path).replaceAll("\\", "/");
        expect(target, item.name).toMatch(
          /^src\/(?:components\/(?:ui|utils|hooks|styles|runners)|routing)\//,
        );
        expect(target, item.name).not.toContain("/ui/components/");
      }
      await applyPlan(plan, { root });
      for (const file of plan.files)
        expect(await readFile(file.path, "utf8"), item.name).toBe(file.content);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("runner installation follows a custom UI directory and rebases imports", async () => {
  const repository = resolve(import.meta.dirname, "../..");
  const root = await mkdtemp(resolve(tmpdir(), "moyaforge-runner-contract-"));
  try {
    const plan = await planComponentInstallation({
      root,
      names: ["preview-code-editor", "runner-typescript"],
      registry: repository,
      aliases: {
        components: "src/custom",
        ui: "src/custom/widgets",
        utils: "src/helpers",
        hooks: "src/hooks",
        styles: "src/styles",
      },
    });
    const runner = plan.files.find(
      (file) =>
        file.path ===
        resolve(root, "src/custom/runners/typescript/TypeScriptRunner.ts"),
    );
    expect(runner?.content).toContain("../javascript/index.js");
    const editor = plan.files.find(
      (file) =>
        file.path ===
        resolve(
          root,
          "src/custom/widgets/PreviewCodeEditor/PreviewCodeEditor.tsx",
        ),
    );
    expect(editor?.content).toContain("../../runners/");
    expect(plan.dependencies).toContain("sucrase@^3.35.1");
    await applyPlan(plan, { root });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
