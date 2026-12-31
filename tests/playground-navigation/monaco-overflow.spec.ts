import { expect, test } from "@playwright/test";

test("Monaco overflow hosts survive documentation navigation without cycles", async ({
  page,
}) => {
  const example =
    "/#/ui/components/preview-code-editor/editable-source-with-monaco";
  const graph = "/#/ui/components/jsxgraph-board/big-o-notation";
  for (const route of [example, graph, example]) {
    const previous = await page.$(".mf-preview-code-editor-overlay-host");
    await page.goto(route);
    if (previous)
      await page.waitForFunction((node) => !node.isConnected, previous);
    const dialog = page.locator(".mf-preview-code-editor-dialog").first();
    await expect(dialog.locator(".monaco-editor").first()).toBeVisible({
      timeout: 15000,
    });
    const host = dialog.locator(".mf-preview-code-editor-overlay-host");
    await expect(host).toHaveCount(1);
    // Like Monaco's option clone, serialization traverses enumerable properties
    // and fails if the DOM node carries circular React references.
    await host.evaluate((overflowWidgetsDomNode) => {
      JSON.stringify({ overflowWidgetsDomNode });
    });
  }
});

test("Monaco menus stay themed and interactive across workspace expansion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#/ui/components/jsxgraph-board/big-o-notation");
  const preview = page.getByRole("region", {
    name: "Complexity growth comparison",
  });
  await preview.scrollIntoViewIfNeeded();
  const dialog = page
    .locator(".mf-preview-code-editor-dialog")
    .filter({ has: preview });
  const editor = dialog
    .locator(".mf-preview-code-editor-source .monaco-editor")
    .first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  const menu = host.locator(".monaco-menu-container").first();
  await expect(editor).toBeVisible({ timeout: 30000 });
  for (const expanded of [false, true, false]) {
    if ((await dialog.evaluate((el) => el.matches(":modal"))) !== expanded) {
      await dialog
        .getByRole("button", {
          name: expanded ? "Expand workspace" : "Restore workspace",
        })
        .click();
    }
    await editor.click({ button: "right", position: { x: 80, y: 40 } });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveCSS("font-size", "12px");
    await expect
      .poll(() =>
        menu.evaluate((el) =>
          getComputedStyle(el)
            .getPropertyValue("--vscode-menu-background")
            .trim(),
        ),
      )
      .not.toBe("");
    // The public override should win at the shadow boundary, then reveal
    // the original native theme again when removed.
    const menuBackground = () =>
      menu.evaluate((el) =>
        getComputedStyle(el)
          .getPropertyValue("--vscode-menu-background")
          .trim(),
      );
    const nativeBackground = await menuBackground();
    await host.evaluate((el) =>
      el.style.setProperty("--mr-monaco-menu-background", "rgb(21, 37, 53)"),
    );
    await expect.poll(menuBackground).toBe("rgb(21, 37, 53)");
    await host.evaluate((el) =>
      el.style.removeProperty("--mr-monaco-menu-background"),
    );
    await expect.poll(menuBackground).toBe(nativeBackground);
    // Monaco paints the scrollable surface inside the menu container.
    await expect(
      menu.locator(".monaco-scrollable-element").first(),
    ).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await menu.hover();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(expanded);
  }
});

test("CSS hover and color picker remain usable after changing files", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(
    "/#/ui/components/preview-code-editor/editable-source-with-monaco",
  );
  const dialog = page.locator(".mf-preview-code-editor-dialog").first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  await dialog.getByText("counterExample.css", { exact: true }).first().click();
  const lines = dialog
    .locator(".mf-preview-code-editor-source .view-lines")
    .first();
  await expect(lines).toContainText("padding");
  await lines.click({ position: { x: 8, y: 10 } });
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.insertText("a { color: #ff0000; }\n");
  await expect(
    lines.locator(".colorpicker-color-decoration").first(),
  ).toBeVisible();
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

test("console documentation has an opaque Monaco hover surface", async ({
  page,
}) => {
  await page.goto("/#/ui/components/preview-code-editor/console-output");
  const dialog = page.locator(".mf-preview-code-editor-dialog").first();
  const warn = dialog
    .locator(".view-lines")
    .getByText("console.warn", { exact: true });
  await warn.hover({ position: { x: 76, y: 8 } });
  const tooltip = dialog.locator(
    ".mf-preview-code-editor-overlay-host .monaco-resizable-hover > .monaco-hover",
  );
  await expect(tooltip).toContainText("Console.warn");
  await expect(tooltip).toHaveCSS("font-size", "13px");
  await expect(tooltip).toHaveCSS("line-height", "19.5px");
  await expect(tooltip).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(tooltip.locator("..")).toHaveCSS("border-top-style", "solid");
});

test("editor and overlay follow system appearance until manually toggled", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#/ui/components/preview-code-editor/console-output");
  const dialog = page.locator(".mf-preview-code-editor-dialog").first();
  const editor = dialog
    .locator(".mf-preview-code-editor-source .monaco-editor")
    .first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  const palette = () =>
    host.evaluate((node) =>
      getComputedStyle(node)
        .getPropertyValue("--_mr-monaco-menu-background")
        .trim(),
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

test("Big O color picker stays open while moving the mouse from the swatch into it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#/ui/components/jsxgraph-board/big-o-notation");
  const preview = page.getByRole("region", {
    name: "Complexity growth comparison",
  });
  await preview.scrollIntoViewIfNeeded();
  const dialog = page
    .locator(".mf-preview-code-editor-dialog")
    .filter({ has: preview });
  const editor = dialog
    .locator(".mf-preview-code-editor-source .monaco-editor")
    .first();
  const host = dialog.locator(".mf-preview-code-editor-overlay-host");
  // Use the CSS model and the reported color, independent of TSX color
  // provider registration and virtualized line positioning.
  await dialog.getByText("Example.css", { exact: true }).first().click();
  await expect(editor.locator(".view-lines")).toContainText("block-size");
  await editor.locator(".view-lines").click({ position: { x: 8, y: 10 } });
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.insertText(".big-o-board { color: #0089ef; }\n");
  const swatch = editor
    .locator(".view-line")
    .filter({ hasText: "#0089ef" })
    .locator(".colorpicker-color-decoration")
    .first();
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
      start.x + ((end.x - start.x) * step) / 12,
      start.y + ((end.y - start.y) * step) / 12,
    );
    await page.waitForTimeout(35);
  }
  // Remaining over the picker must keep it open beyond the hiding delay.
  await page.waitForTimeout(1100);
  await expect(picker).toBeVisible();
  expect(
    await saturation.evaluate(
      (element, point) =>
        element.contains(
          element.ownerDocument.elementFromPoint(point.x, point.y),
        ),
      end,
    ),
  ).toBe(true);

  await page.mouse.click(end.x, end.y);
  await expect(editor.locator(".view-lines")).not.toContainText("#0089ef");
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
});

for (const layout of ["vertical", "horizontal"]) {
  test(`Command over a Dynamic Array import preserves Monaco source in ${layout} layout`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(
      "/#/ui/components/preview-interactive/algorithm-examples/dynamic-array",
    );
    const dialog = page.locator(".mf-preview-code-editor-dialog").first();
    const lines = dialog
      .locator(".mf-preview-code-editor-source .view-lines")
      .first();
    await expect(lines).toBeVisible({ timeout: 30000 });
    const toolbar = dialog.locator(
      ".mf-preview-code-editor > .mf-preview-toolbar",
    );
    const vertical = toolbar.getByRole("button", {
      name: "Vertical split",
      exact: true,
    });
    const horizontal = toolbar.getByRole("button", {
      name: "Horizontal split",
      exact: true,
    });
    await expect(vertical).toHaveAttribute("aria-pressed", "true");
    if (layout === "horizontal") {
      await horizontal.click();
      await expect(horizontal).toHaveAttribute("aria-pressed", "true");
    }
    await lines.click({ position: { x: 8, y: 10 } });
    await page.keyboard.press("ControlOrMeta+Home");
    const identifier = lines
      .getByText("ControllerPlaybackControls", { exact: true })
      .first();
    // Monaco virtualizes lines. In a short split, Home alone leaves later
    // imports unmounted. Walk the import block so the cursor scrolls it in.
    for (let step = 0; step < 30; step++) {
      if (await identifier.isVisible()) break;
      await page.keyboard.press("ArrowDown");
    }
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
    await toolbar
      .getByRole("button", { name: "Reset workspace layout" })
      .click();
    await expect(vertical).toHaveAttribute("aria-pressed", "true");
    expect(errors).toEqual([]);
  });
}

test("Dynamic Array header resizes independently and stacks on narrow screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    "/#/ui/components/preview-interactive/algorithm-examples/dynamic-array",
  );
  const handle = page.getByRole("separator", {
    name: "Resize interactive header",
  });
  await page.getByRole("button", { name: "Header position" }).click();
  await page.getByRole("button", { name: "Left of the panels" }).click();
  const header = page.locator(".preview-interactive-workspace-header").first();
  await expect(handle).toBeVisible();
  const width = () => header.evaluate((node) => node.clientWidth);
  const original = await width();
  await handle.press("ArrowRight");
  await expect.poll(width).toBeGreaterThan(original);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(handle).toBeHidden();
  await expect(header).toBeVisible();
  await expect(
    header.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  const source = page.locator(".preview-interactive-source-scroll").first();
  await expect
    .poll(() => source.evaluate((node) => node.clientHeight))
    .toBeGreaterThan(0);
  await expect(
    page.locator(".preview-interactive-split-result").first(),
  ).toBeVisible();
});

test("workspace and graph dividers use the sidebar grip in both orientations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const [route, names] of [
    [
      "preview-interactive/algorithm-examples/dynamic-array",
      ["Resize interactive header", "Resize source and preview"],
    ],
    [
      "jsxgraph-board/big-o-notation",
      ["Resize graph sidebar", "Resize toolbar"],
    ],
  ] as const) {
    await page.goto("/#/ui/components/" + route);
    const separator = (name: string) =>
      page.getByRole("separator", { name, exact: true }).first();
    await expect(separator(names[0])).toBeVisible();
    for (let pass = 0; pass < 2; pass++) {
      const sidebar = separator("Resize documentation sidebar");
      const colors = await sidebar.evaluate((node) =>
        ["::before", "::after"].map(
          (part) => getComputedStyle(node, part).backgroundColor,
        ),
      );
      for (const name of ["Resize editor and preview", ...names]) {
        const handle = separator(name);
        await expect(handle).toBeVisible();
        const horizontal =
          (await handle.getAttribute("aria-orientation")) === "horizontal";
        expect(
          await handle.evaluate((node) => {
            const grip = getComputedStyle(node, "::before");
            const line = getComputedStyle(node, "::after");
            return [
              grip.width,
              grip.height,
              grip.backgroundColor,
              line.backgroundColor,
            ];
          }),
        ).toEqual([
          ...(horizontal ? ["24px", "3px"] : ["3px", "24px"]),
          ...colors,
        ]);
      }
      await page.getByRole("button", { name: "Toggle appearance" }).click();
    }
  }
});

test("Dynamic Array header placement preserves playback and separate axis sizes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    "/#/ui/components/preview-interactive/algorithm-examples/dynamic-array",
  );
  const trigger = page.getByRole("button", { name: "Header position" });
  const menu = page.getByRole("group", { name: "Header position" });
  const move = async (name: string) => {
    await trigger.click();
    await menu.getByRole("button", { name }).click();
    await expect(menu).toBeHidden();
  };
  const handle = page.getByRole("separator", {
    name: "Resize interactive header",
  });
  const header = page.locator(".preview-interactive-header-pane").first();
  const width = () => header.evaluate((node) => node.clientWidth);
  const height = () => header.evaluate((node) => node.clientHeight);
  await trigger.click();
  await expect(menu.getByRole("button", { pressed: true })).toHaveText(
    "Above the panels",
  );
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await header.getByRole("button", { name: "Next step", exact: true }).click();
  const position = header.locator(".mf-playback-position");
  await expect(position).toContainText("2 /");
  await move("Left of the panels");
  await handle.press("ArrowRight");
  const resizedWidth = await width();
  await move("Right of the panels");
  await expect(header).toHaveCount(1);
  expect(await header.evaluate((node) => node.nextElementSibling)).toBeNull();
  await expect.poll(width).toBe(resizedWidth);
  await move("Above the panels");
  await expect(handle).toHaveAttribute("aria-orientation", "horizontal");
  const initialHeight = await height();
  expect(initialHeight).toBe(
    await header
      .locator(".preview-interactive-workspace-header")
      .evaluate((node) => node.offsetHeight),
  );
  await handle.press("ArrowDown");
  await expect.poll(height).toBeGreaterThan(initialHeight);
  const resizedHeight = await height();
  await move("Below the panels");
  await expect.poll(height).toBe(resizedHeight);
  await move("Left of the panels");
  await expect.poll(width).toBe(resizedWidth);
  await expect(position).toContainText("2 /");
});

test("Dynamic Array header playback reveals highlights without scrolling the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    "/#/ui/components/preview-interactive/algorithm-examples/dynamic-array",
  );
  const frame = page.locator(".preview-interactive").first();
  const source = frame.locator(".preview-interactive-source-scroll");
  await expect(source.locator(".mf-code-highlight-line").first()).toBeVisible();
  const pageTop = await page.evaluate(() => window.scrollY);
  const centered = () =>
    source.evaluate((node) => {
      const target = node
        .querySelector(".mf-code-highlight-line")!
        .getBoundingClientRect();
      const pane = node.getBoundingClientRect();
      return Math.abs(
        target.top + target.height / 2 - pane.top - pane.height / 2,
      );
    });
  await expect.poll(centered).toBeLessThan(2);
  const initial = await source.evaluate((node) => node.scrollTop);
  for (const name of ["Last step", "First step"]) {
    // Avoid Playwright scrolling the button into view before activation.
    await frame
      .getByRole("button", { name, exact: true })
      .evaluate((button) => (button as HTMLButtonElement).click());
    await expect.poll(centered).toBeLessThan(2);
    const offset = await source.evaluate((node) => node.scrollTop);
    if (name === "Last step") expect(offset).toBeGreaterThan(initial);
    // Centering fractional line heights can round to adjacent CSS pixels.
    else expect(Math.abs(offset - initial)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageTop);
  }
});

test("Dynamic Array playback speed changes while playing", async ({ page }) => {
  await page.goto(
    "/#/ui/components/preview-interactive/algorithm-examples/dynamic-array",
  );
  const frame = page.locator(".preview-interactive").first();
  const slider = frame.getByRole("slider", { name: "Playback speed" });
  const rate = frame.getByRole("spinbutton", { name: "Exact playback speed" });
  const trigger = frame.getByRole("button", { name: /Playback speed/ });
  await expect(slider).toBeHidden();
  await trigger.click();
  await expect(slider).toHaveAttribute("aria-valuetext", "1×");
  await slider.press("Home");
  await expect(rate).toHaveValue("0.1");
  await frame.getByRole("button", { name: "Play", exact: true }).click();
  await trigger.click();
  await rate.fill("0.7");
  await rate.press("ArrowUp");
  await expect(slider).toHaveAttribute("aria-valuetext", "0.75×");
  await rate.fill("4");
  await rate.press("Enter");
  await expect(rate).toHaveValue("0.75");
  await slider.press("End");
  await expect(rate).toHaveValue("3");
  await expect(frame.locator(".mf-playback-position")).toHaveText("11 / 11", {
    timeout: 5000,
  });
});

test("Dynamic Array playback controls fit narrow side and top headers", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto(
    "/#/ui/components/preview-interactive/algorithm-examples/dynamic-array",
  );
  const frame = page.locator(".preview-interactive").first();
  const pane = frame.locator(".preview-interactive-header-pane");
  const speed = pane.getByRole("slider", { name: "Playback speed" });
  const trigger = pane.getByRole("button", { name: /Playback speed/ });
  await expect(trigger).toBeVisible();
  for (const width of [1100, 320, 390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    if (width === 1100 || width === 320) {
      await frame.getByRole("button", { name: "Header position" }).click();
      await frame
        .getByRole("button", {
          name: width === 1100 ? "Left of the panels" : "Above the panels",
        })
        .click();
    }
    await trigger.click();
    await expect
      .poll(() => speed.evaluate((node) => node.clientWidth))
      .toBeGreaterThan(120);
    await page.keyboard.press("Escape");
    await expect(speed).toBeHidden();
    await expect
      .poll(() =>
        pane.evaluate((node) =>
          Math.max(
            node.scrollWidth - node.clientWidth,
            node.scrollHeight - node.clientHeight,
          ),
        ),
      )
      .toBeLessThanOrEqual(1);
  }
});

test("Dynamic Array workspace follows content, manual resizing and reset", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    "/#/ui/components/preview-interactive/algorithm-examples/dynamic-array",
  );
  const frame = page.locator(".mf-preview-code-editor").first();
  const workspace = frame.locator(".mf-preview-code-editor-workspace");
  await expect(frame.locator(".mf-dynamic-array")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const height = () => workspace.evaluate((node) => node.clientHeight);
  const initial = await height();
  await frame.locator(".mf-dynamic-array").evaluate((node) => {
    node.style.paddingBottom = "180px";
  });
  await expect.poll(height).toBeGreaterThan(initial + 100);
  const grown = await height();
  await frame.evaluate((node) => {
    node.style.height = "750px";
  });
  await expect.poll(height).toBeLessThan(750);
  await frame.getByRole("button", { name: "Reset workspace layout" }).click();
  await expect.poll(height).toBe(grown);
});
