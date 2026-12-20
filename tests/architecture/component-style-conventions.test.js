import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const root = resolve(import.meta.dirname, "../..");

describe("component style conventions", () => {
  const stylesheets = globSync("**/*.css", {
    cwd: root,
    exclude: ["**/node_modules/**", "**/dist/**", "**/coverage/**"],
  });

  test("all repository stylesheets use classes rather than data attributes", () => {
    expect(stylesheets.length).toBeGreaterThan(0);
    const violations = stylesheets.flatMap((path) => {
      const css = readFileSync(resolve(root, path), "utf8");
      const selectors =
        css.match(/\[[^\]\r\n]*\bdata-[\w-]+[^\]\r\n]*\]/g) ?? [];
      return selectors.map((selector) => path + ": " + selector);
    });
    expect(violations).toEqual([]);
  });

  test("public/shared CSS variables use --mf-* and private variables use --_mf-*", () => {
    const violations = stylesheets.flatMap((path) => {
      const css = readFileSync(resolve(root, path), "utf8");
      // Vendor-owned Shiki and Console inputs must remain compatible.
      const consoleExample = path.endsWith("/30-console-output/console.css");
      const names = css.match(/(?<![\w-])--_?[A-Za-z][\w-]*/g) ?? [];
      return names
        .filter(
          (name) =>
            !/^--(?:_?mf-|shiki-|tw-)/.test(name) &&
            !(
              consoleExample &&
              ["--console-min-height", "--console-mobile-min-height"].includes(
                name,
              )
            ),
        )
        .map((name) => path + ": " + name);
    });
    expect(violations).toEqual([]);
  });

  test("sidebar styles resolve public tokens through private aliases", () => {
    const sidebarStyles = stylesheets.filter((path) =>
      /\/components\/(?:SidebarV[12]\/|JSXGraphBoard\/GraphSidebar\.css$)/.test(
        path,
      ),
    );
    expect(sidebarStyles.length).toBeGreaterThan(0);
    const violations = sidebarStyles.flatMap((path) => {
      const css = readFileSync(resolve(root, path), "utf8");
      const declarations = css.match(/(?:--[\w-]+|[a-z-]+):[^;{}]+;/g) ?? [];
      return declarations
        .filter(
          (declaration) =>
            !declaration.startsWith("--_mf-") &&
            /var\(\s*--mf-(?:sidebar|jsxgraph-board)-/.test(declaration),
        )
        .map((declaration) => path + ": " + declaration);
    });
    expect(violations).toEqual([]);
  });

  test("both Sidebar V2 variants share the private sizing contract", () => {
    const css = readFileSync(
      resolve(root, "packages/moyaforge-ui/src/components/SidebarV2/Sidebar.css"),
      "utf8",
    );
    for (const dimension of [
      "width",
      "min-width",
      "max-width",
      "height",
      "min-height",
      "max-height",
    ]) {
      expect(css).toContain(
        `--_mf-sidebar-${dimension}: var(--mf-sidebar-${dimension},`,
      );
      expect(css).toContain(`${dimension}: var(--_mf-sidebar-${dimension});`);
    }
  });
});
