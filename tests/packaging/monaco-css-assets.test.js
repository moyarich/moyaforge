import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const root = resolve(import.meta.dirname, "../../packages/moyaforge-monaco");

test.each([
  "components/MonacoFileSession/MonacoFileSession.css",
  "styles/MonacoLoading.css",
])(
  "Monaco publishes CSS imports and resolvable asset declarations: %s",
  async (path) => {
    const css = resolve(root, "dist", path);
    expect((await stat(css)).isFile()).toBe(true);
    expect((await readFile(css, "utf8")).length).toBeGreaterThan(0);
    const declaration = css.replace(/\.css$/, ".d.css.ts");
    expect(await readFile(declaration, "utf8")).toContain("export {}");
  },
);

test("the public Monaco CSS aggregate is published", async () => {
  const path = resolve(root, "dist/styles.css");
  expect((await stat(path)).isFile()).toBe(true);
});

test.each(["MonacoEditorReact", "MonacoEditorTypeFox"])(
  "%s loads Monaco styles in browser builds",
  async (component) => {
    const manifest = JSON.parse(
      await readFile(resolve(root, "package.json"), "utf8"),
    );
    const entry = manifest.exports[`./components/${component}`];
    const browser = await readFile(resolve(root, entry.browser), "utf8");
    expect(browser).toContain('import "../../styles.css"');
    expect(browser).toContain('export * from "./index.js"');
    expect(await readFile(resolve(root, entry.import), "utf8")).not.toContain(
      ".css",
    );
  },
);
