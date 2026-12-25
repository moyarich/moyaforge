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
    await expect(menu).toHaveCSS("font-size", "12px");
    await expect.poll(() => menu.evaluate(el =>
      getComputedStyle(el).getPropertyValue("--vscode-menu-background").trim(),
    )).not.toBe("");
    // The public override should win at the shadow boundary, then reveal
    // the original native theme again when removed.
    const menuBackground = () => menu.evaluate(el =>
      getComputedStyle(el).getPropertyValue("--vscode-menu-background").trim(),
    );
    const nativeBackground = await menuBackground();
    await host.evaluate(el => el.style.setProperty("--mr-monaco-menu-background", "rgb(21, 37, 53)"));
    await expect.poll(menuBackground).toBe("rgb(21, 37, 53)");
    await host.evaluate(el => el.style.removeProperty("--mr-monaco-menu-background"));
    await expect.poll(menuBackground).toBe(nativeBackground);
    // Monaco paints the scrollable surface inside the menu container.
    await expect(menu.locator(".monaco-scrollable-element").first()).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await menu.hover();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    expect(await dialog.evaluate(el => el.matches(":modal"))).toBe(expanded);
  }
});

test("CSS hover and color picker remain usable after changing files", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/#/ui/components/preview-code-editor/editable-source-with-monaco");
  const dialog = page.locator(".mf-preview-code-editor-dialog").first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  await dialog.getByText("counterExample.css", { exact: true }).first().click();
  const lines = dialog.locator(".mf-preview-code-editor-source .view-lines").first();
  await expect(lines).toContainText("padding");
  await lines.click({ position: { x: 8, y: 10 } });
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.insertText("a { color: #ff0000; }\n");
  await expect(lines.locator(".colorpicker-color-decoration").first()).toBeVisible();
  await lines.getByText("color:", { exact: true }).first().hover();
  await expect(host.getByRole("tooltip")).toContainText("Syntax:");
  await page.keyboard.press("Escape");
  await lines.locator(".colorpicker-color-decoration").first().hover();
  const picker = host.locator(".colorpicker-widget");
  await expect(picker).toBeInViewport();
  await picker.locator(".saturation-wrap").click();
  await expect(lines).not.toContainText("#ff0000");
  expect(errors).toEqual([]);
});

test("console documentation has an opaque Monaco hover surface", async ({ page }) => {
  await page.goto("/#/ui/components/preview-code-editor/console-output");
  const dialog = page.locator(".mf-preview-code-editor-dialog").first();
  const warn = dialog.locator(".view-lines").getByText("console.warn", { exact: true });
  await warn.hover({ position: { x: 76, y: 8 } });
  const tooltip = dialog.locator(".mf-preview-code-editor-overlay-host .monaco-resizable-hover > .monaco-hover");
  await expect(tooltip).toContainText("Console.warn");
  await expect(tooltip).toHaveCSS("font-size", "13px");
  await expect(tooltip).toHaveCSS("line-height", "19.5px");
  await expect(tooltip).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(tooltip.locator("..")).toHaveCSS("border-top-style", "solid");
});

test("editor and overlay follow system appearance until manually toggled", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/ui/components/preview-code-editor/console-output");
  const dialog = page.locator(".mf-preview-code-editor-dialog").first();
  const editor = dialog.locator(".mf-preview-code-editor-source .monaco-editor").first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  const palette = () => host.evaluate(node =>
    getComputedStyle(node).getPropertyValue("--_mr-monaco-menu-background").trim(),
  );
  await expect(editor).toHaveClass(/vs-dark/);
  await expect.poll(palette).not.toBe("");
  const dark = await palette();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(editor).not.toHaveClass(/vs-dark/);
  await expect.poll(palette).not.toBe(dark);
  await page.getByRole("button", { name: "Toggle appearance" }).click();
  await expect(editor).toHaveClass(/vs-dark/);
  await expect.poll(palette).toBe(dark);
  await expect(host.locator(".monaco-editor")).toHaveCount(0);
});

test("Big O color picker stays open while moving the mouse from the swatch into it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#/ui/components/jsxgraph-board/big-o-notation");
  const preview = page.getByRole("region", { name: "Complexity growth comparison" });
  await preview.scrollIntoViewIfNeeded();
  const dialog = page.locator(".mf-preview-code-editor-dialog").filter({ has: preview });
  const editor = dialog.locator(".mf-preview-code-editor-source .monaco-editor").first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  // Use the CSS model and the reported color, independent of TSX color
  // provider registration and virtualized line positioning.
  await dialog.getByText("Example.css", { exact: true }).first().click();
  await expect(editor.locator(".view-lines")).toContainText("block-size");
  await editor.locator(".view-lines").click({ position: { x: 8, y: 10 } });
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.insertText(".big-o-board { color: #0089ef; }\n");
  const swatch = editor.locator(".view-line").filter({ hasText: "#0089ef" })
    .locator(".colorpicker-color-decoration").first();
  await expect(swatch).toBeVisible();
  await swatch.hover();
  const picker = host.locator(".colorpicker-widget");
  await expect(picker).toBeInViewport();
  const saturation = picker.locator(".saturation-wrap");
  const from = await swatch.boundingBox();
  const to = await saturation.boundingBox();
  if (!from || !to) throw new Error("Color swatch or picker is not rendered");

  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const end = { x: to.x + to.width / 3, y: to.y + to.height / 3 };
  // A single locator.click would jump over the gap and miss the regression.
  for (let step = 1; step <= 12; step++) {
    await page.mouse.move(
      start.x + (end.x - start.x) * step / 12,
      start.y + (end.y - start.y) * step / 12,
    );
    await page.waitForTimeout(35);
  }
  // Remaining over the picker must keep it open beyond the hiding delay.
  await page.waitForTimeout(1100);
  await expect(picker).toBeVisible();
  expect(await saturation.evaluate((element, point) =>
    element.contains(element.ownerDocument.elementFromPoint(point.x, point.y)),
  end)).toBe(true);

  await page.mouse.click(end.x, end.y);
  await expect(editor.locator(".view-lines")).not.toContainText("#0089ef");
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
});


test("modifier keys do not blank the source editor in vertical split", async ({ page }) => {
  await page.goto("/#/ui/components/preview-code-editor/editable-source-with-monaco");
  const dialog = page.locator(".mf-preview-code-editor-dialog").first();
  const lines = dialog.locator(".mf-preview-code-editor-source .view-lines").first();
  await expect(lines).toBeVisible({ timeout: 30000 });
  const toolbar = dialog.locator(".mf-preview-code-editor > .mf-preview-toolbar");
  await toolbar.getByRole("button", { name: /vertical/i }).click();
  await lines.click({ position: { x: 8, y: 10 } });
  const before = await lines.innerText();
  expect(before.trim()).not.toBe("");
  for (const modifier of ["Meta", "Control"]) {
    await page.keyboard.down(modifier);
    try {
      await expect.poll(() => lines.innerText()).toBe(before);
      await expect(lines).toBeVisible();
    } finally {
      await page.keyboard.up(modifier);
    }
    await expect.poll(() => lines.innerText()).toBe(before);
    await expect(lines).toBeVisible();
  }
});


for (const layout of ["default", "vertical"]) {
  test(`Command over a Dynamic Array import preserves Monaco source in ${layout} layout`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/#/ui/components/preview-interactive/algorithm-examples/dynamic-array");
    const dialog = page.locator(".mf-preview-code-editor-dialog").first();
    const lines = dialog.locator(".mf-preview-code-editor-source .view-lines").first();
    await expect(lines).toBeVisible({ timeout: 30000 });
    if (layout === "vertical") {
      await dialog.locator(".mf-preview-code-editor > .mf-preview-toolbar").getByRole("button", { name: "Vertical split", exact: true }).click();
    }
    const identifier = lines.getByText("ControllerPlaybackControls", { exact: true }).first();
    await expect(identifier).toBeVisible();
    await identifier.click();
    const before = await lines.innerText();
    for (const modifier of ["Meta", "Control"]) {
      await page.keyboard.down(modifier);
      try {
        // Allow the asynchronous definition-link provider to resolve while the
        // pointer remains on the identifier, as in the reported reproduction.
        await page.waitForTimeout(1000);
        await expect(identifier).toBeVisible();
        await expect.poll(() => lines.innerText()).toBe(before);
      } finally {
        await page.keyboard.up(modifier);
      }
      await expect.poll(() => lines.innerText()).toBe(before);
      await expect(identifier).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}
