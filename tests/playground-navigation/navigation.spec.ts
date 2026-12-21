import { expect, test } from "@playwright/test";

test("playground navigation follows registered documentation links", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/#/docs");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

  const routes = await page
    .locator('a[href^="#/"]:visible')
    .evaluateAll((links) =>
      [
        ...new Set(
          links
            .map((link) => link.getAttribute("href"))
            .filter((href): href is string =>
              Boolean(href && /^#\/(?:docs|ui|packages)(?:\/|$)/.test(href)),
            ),
        ),
      ].slice(0, 8),
    );
  expect(routes.length).toBeGreaterThan(0);

  for (const href of routes) {
    await page.goto("/#/docs");
    await page.locator(`a[href="${href}"]:visible`).first().click();
    await expect(page).toHaveURL(new RegExp(`${escapeRegExp(href)}$`));
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test("warning documentation supports history and deep links", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/#/docs");
  await page.goto("/#/ui/components/custom-block/warning");
  await expect(
    page.getByRole("heading", { name: "Warning", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/#\/docs$/);
  await page.goForward();
  await expect(page).toHaveURL(/#\/ui\/components\/custom-block\/warning$/);
  await expect(
    page.getByRole("heading", { name: "Warning", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

test("resizing the Big O preview grows the editor workspace and graph", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#/ui/components/jsxgraph-board/big-o-notation");
  const preview = page.getByRole("region", {
    name: "Complexity growth comparison",
  });
  const workspace = preview.locator(".mf-preview-code-editor-live");
  const board = preview.locator(".jsxgraph-board");
  await expect(board).toBeVisible();
  await preview.scrollIntoViewIfNeeded();
  await expect(preview).toHaveCSS("resize", "both");
  const before = (await preview.boundingBox())!;
  const workspaceBefore = (await workspace.boundingBox())!;
  const boardBefore = (await board.boundingBox())!;
  const x = before.x + before.width - 4;
  const y = before.y + before.height - 4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 100, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => (await workspace.boundingBox())!.height)
    .toBeGreaterThan(workspaceBefore.height + 70);
  await expect
    .poll(async () => (await board.boundingBox())!.height)
    .toBeGreaterThan(boardBefore.height + 50);
  const resized = (await preview.boundingBox())!;
  await preview.getByRole("button", { name: "Expand workspace" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Complexity growth comparison",
  });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((node) => node.matches(":modal"))).toBe(true);
  await expect(preview).toHaveCSS("resize", "none");
  const expanded = (await preview.boundingBox())!;
  expect(expanded.height).toBeGreaterThanOrEqual(998);
  expect(expanded.width).toBeGreaterThanOrEqual(1438);
  const expandedWorkspace = (await workspace.boundingBox())!;
  expect(expandedWorkspace.height).toBeGreaterThan(850);
  await page.keyboard.press("Escape");
  await expect(
    page.locator(".mf-preview-code-editor-dialog:modal"),
  ).toHaveCount(0);
  await expect
    .poll(async () =>
      Math.abs((await preview.boundingBox())!.height - resized.height),
    )
    .toBeLessThan(2);
});

test("documentation focus styles do not override embedded input focus", async ({
  page,
}) => {
  await page.goto("/#/docs");
  const search = page.locator(".mf-header .mf-search input");
  await expect(search).toBeVisible();
  await search.focus();
  await expect(search).toHaveCSS("outline-style", "none");
  await expect(page.locator(".mf-header .mf-search label")).toHaveCSS(
    "outline-width",
    "2px",
  );

  // Simulate a component stylesheet loaded before the documentation styles.
  await page.evaluate(() => {
    const style = document.createElement("style");
    style.textContent =
      ".test-focus-probe:focus-visible { outline: 1px dotted rgb(0, 120, 60); outline-offset: 1px; }";
    document.head.prepend(style);
    const input = document.createElement("input");
    input.className = "test-focus-probe";
    document.querySelector(".mf-article")!.append(input);
  });
  const input = page.locator(".test-focus-probe");
  await input.focus();
  await expect(input).toHaveCSS("outline-style", "dotted");
  await expect(input).toHaveCSS("outline-width", "1px");
  await expect(input).toHaveCSS("outline-offset", "1px");

  await page.keyboard.press("Tab");
  const appearance = page.getByRole("button", { name: "Toggle appearance" });
  await appearance.focus();
  await expect(appearance).toHaveCSS("outline-style", "solid");
  await expect(appearance).toHaveCSS("outline-width", "2px");
});

test("console level dropdown stays anchored in inline and expanded workspaces", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#/ui/components/jsxgraph-board/big-o-notation");
  const preview = page.getByRole("region", {
    name: "Complexity growth comparison",
  });
  await preview.getByRole("button", { name: "Show Console" }).click();
  const trigger = preview.locator(".console-filtering-trigger");
  const popup = preview.locator(
    ".console-filtering-method-popover:popover-open",
  );

  async function openAndCheckPosition() {
    await trigger.click();
    await expect(popup).toBeVisible();
    await expect
      .poll(async () => {
        const button = (await trigger.boundingBox())!;
        const menu = (await popup.boundingBox())!;
        const belowGap = Math.abs(menu.y - (button.y + button.height));
        const aboveGap = Math.abs(button.y - (menu.y + menu.height));
        return Math.min(belowGap, aboveGap);
      })
      .toBeLessThan(10);
    const menu = (await popup.boundingBox())!;
    const button = (await trigger.boundingBox())!;
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(menu.y).toBeGreaterThanOrEqual(0);
    expect(menu.x + menu.width).toBeLessThanOrEqual(1440);
    expect(menu.y + menu.height).toBeLessThanOrEqual(1000);
    expect(menu.x).toBeLessThan(button.x + button.width);
    expect(menu.x + menu.width).toBeGreaterThan(button.x);
  }

  await openAndCheckPosition();
  const log = popup.getByRole("checkbox", { name: "log", exact: false });
  await expect(log).toBeChecked();
  await log.uncheck();
  await expect(log).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);

  await preview.getByRole("button", { name: "Expand workspace" }).click();
  await openAndCheckPosition();
  await expect(
    popup.getByRole("checkbox", { name: "log", exact: false }),
  ).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
});

test("docked console header keeps the workspace and Console actions together", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/#/ui/components/jsxgraph-board/big-o-notation");
  const preview = page.getByRole("region", {
    name: "Complexity growth comparison",
  });
  await preview.getByRole("button", { name: "Show Console" }).click();
  const consolePanel = preview.locator(".mf-preview-code-editor-console");
  const toolbar = consolePanel.locator(".mf-preview-code-editor-dock-bar");
  await expect(preview.locator(".mf-preview-code-editor-dock-bar")).toHaveCount(
    1,
  );
  await expect(toolbar.locator(".console-actions-trigger")).toBeVisible();
  await expect(
    toolbar.getByRole("button", { name: "Clear console" }),
  ).toBeVisible();
  const filter = consolePanel.locator(".console-filtering-controls");
  const search = consolePanel.locator(".console-search-controls-row");
  await expect(filter).toBeVisible();
  await expect(search).toBeVisible();

  // Both fields should start at the same height when their groups share a row.
  const filterBox = (await filter.boundingBox())!;
  const searchBox = (await search.boundingBox())!;
  if (searchBox.x > filterBox.x + filterBox.width - 2) {
    expect(Math.abs(filterBox.y - searchBox.y)).toBeLessThan(2);
  }

  await toolbar.getByRole("button", { name: "Dock output right" }).click();
  await expect(
    toolbar.getByRole("button", { name: "Dock output bottom" }),
  ).toBeVisible();
  await expect(
    toolbar.getByRole("button", { name: "Close output" }),
  ).toBeVisible();
  await expect(filter).toBeVisible();
  await expect(search).toBeVisible();
  const panel = (await consolePanel.boundingBox())!;
  for (const control of [toolbar, filter, search]) {
    const box = (await control.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(panel.x - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
  }
});
