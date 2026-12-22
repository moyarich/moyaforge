import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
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

  test("sidebar CSS variables use --mr-* and vendor tokens match their public contracts", () => {
    // Resolve Console from the workspace that consumes it, even when npm nests dependencies.
    const require = createRequire(
      resolve(root, "packages/moyaforge-ui/package.json"),
    );
    const consoleCss = [
      "@moyarich/console",
      "@moyarich/console-addon-filtering",
      "@moyarich/console-addon-search",
    ]
      .map((pkg) => readFileSync(require.resolve(`${pkg}/styles.css`), "utf8"))
      .join("\n");
    // Public theme inputs are referenced through var(); internal --_mr-console-* aliases
    // and obsolete --console-* names must not be accepted.
    const consoleThemeTokens = new Set(
      Array.from(
        consoleCss.matchAll(/var\(\s*(--mr-console-[\w-]+)\s*[,)]/g),
        ([, name]) => name,
      ),
    );
    expect(consoleThemeTokens.size).toBeGreaterThan(0);
    // Only Monaco-owned menu theme inputs used by the overflow host are allowed.
    // Keep this explicit so arbitrary --vscode-* names cannot pass the check.
    const monacoMenuTokens = new Set([
      "--vscode-menu-background",
      "--vscode-menu-foreground",
      "--vscode-menu-border",
      "--vscode-menu-selectionBackground",
      "--vscode-menu-selectionForeground",
      "--vscode-menu-separatorBackground",
      "--vscode-widget-shadow",
    ]);

    const violations = stylesheets.flatMap((path) => {
      const css = readFileSync(resolve(root, path), "utf8");
      // Sidebar and Monaco use MoyaRich tokens; other existing MoyaForge tokens
      // are migrated separately. Vendor-owned inputs retain explicit contracts.
      const names = css.match(/(?<![\w-])--_?[A-Za-z][\w-]*/g) ?? [];
      return names
        .filter(
          (name) =>
            !/^--(?:_?mf-(?!sidebar-)|_?mr-(?:sidebar|monaco)-|shiki-|tw-)/.test(name) &&
            !consoleThemeTokens.has(name) &&
            !(
              path.endsWith("/PreviewCodeEditor/PreviewCodeEditor.css") &&
              monacoMenuTokens.has(name)
            ),
        )
        .map((name) => path + ": " + name);
    });
    expect(violations).toEqual([]);
  });

  test("sidebar styles resolve public tokens through private aliases", () => {
    const sidebarStyles = stylesheets.filter((path) =>
      /\/components\/(?:Sidebar\/|JSXGraphBoard\/GraphSidebar\.css$)/.test(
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
            !/^--_(?:mf|mr)-/.test(declaration) &&
            /var\(\s*--(?:mr-sidebar|mf-jsxgraph-board)-/.test(declaration),
        )
        .map((declaration) => path + ": " + declaration);
    });
    expect(violations).toEqual([]);
  });

  test("all Sidebar variants share the private sizing contract", () => {
    const css = readFileSync(
      resolve(root, "packages/moyaforge-ui/src/components/Sidebar/Sidebar.css"),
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
        `--_mr-sidebar-${dimension}: var(--mr-sidebar-${dimension},`,
      );
      expect(css).toContain(`${dimension}: var(--_mr-sidebar-${dimension});`);
    }
  });
});

test("documentation focus rings are opt-in, not applied to all descendants", () => {
  const css = readFileSync(
    resolve(
      root,
      "packages/moyaforge-ui/src/components/Layout/DocumentationSite/DocumentationSite.css",
    ),
    "utf8",
  );
  expect(css).not.toMatch(/\.mf-docs\s+:focus-visible\b/);
  expect(css).toContain(".mf-docs-focus-ring:focus-visible");
});
