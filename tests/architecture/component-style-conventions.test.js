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

  test("sidebar CSS variables use --mr-* and other existing tokens retain their namespace", () => {
    const violations = stylesheets.flatMap((path) => {
      const css = readFileSync(resolve(root, path), "utf8");
      // Sidebar uses MoyaRich tokens; other existing MoyaForge tokens are migrated separately.
      // Vendor-owned Shiki and Console inputs must remain compatible.
      const consoleExample = path.endsWith("/30-console-output/console.css");
      const names = css.match(/(?<![\w-])--_?[A-Za-z][\w-]*/g) ?? [];
      return names
        .filter(
          (name) =>
            !/^--(?:_?mf-(?!sidebar-)|_?mr-sidebar-|shiki-|tw-)/.test(name) &&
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
});
