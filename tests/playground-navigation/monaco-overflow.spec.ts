import { expect, test } from "@playwright/test";

test("Monaco menus stay themed and interactive across workspace expansion", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#/ui/components/jsxgraph-board/big-o-notation");
  const preview = page.getByRole("region", { name: "Complexity growth comparison" });
  await preview.scrollIntoViewIfNeeded();
  const dialog = page.locator(".mf-preview-code-editor-dialog").filter({ has: preview });
  const editor = dialog.locator(".mf-preview-code-editor-source .monaco-editor").first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  const menu = host.locator(".monaco-menu-container").first();
  await expect(editor).toBeVisible({ timeout: 30000 });
  for (const expanded of [false, true, false]) {
    if (await dialog.evaluate(el => el.matches(":modal")) !== expanded) {
      await dialog.getByRole("button", {
        name: expanded ? "Expand workspace" : "Restore workspace",
      }).click();
    }
    await editor.click({ button: "right", position: { x: 80, y: 40 } });
    await expect(menu).toBeVisible();
    await expect.poll(() => menu.evaluate(el =>
      getComputedStyle(el).getPropertyValue("--vscode-menu-background").trim(),
    )).not.toBe("");
    // Monaco paints the scrollable surface inside the menu container.
    await expect(menu.locator(".monaco-scrollable-element").first()).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await menu.hover();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    expect(await dialog.evaluate(el => el.matches(":modal"))).toBe(expanded);
  }
});
