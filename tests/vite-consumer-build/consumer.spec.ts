import { expect, test } from "@playwright/test";

test("standalone consumer renders DocsLayout and distinct canonical TOC links", async ({
  page,
}) => {
  await page.goto("/app/");
  await expect(page.getByRole("heading", { name: "Overview" })).toHaveCount(2);
  await expect(page.getByText("Consumer build fixture")).toBeVisible();
  const links = page.getByRole("link", { name: "Overview" });
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute("href", "#overview");
  await expect(links.nth(1)).toHaveAttribute("href", "#overview-1");
});

test("TOC anchors are keyboard-accessible and preserve deep links", async ({
  page,
}) => {
  await page.goto("/app/");
  const secondLink = page.getByRole("link", { name: "Overview" }).nth(1);
  await secondLink.focus();
  await expect(secondLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#overview-1$/);
  await expect(page.locator("#overview-1")).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/#overview-1$/);
  await expect(page.locator("#overview-1")).toBeVisible();
});

test("TOC marks the active heading as current after hash navigation", async ({
  page,
}) => {
  await page.goto("/app/");
  const links = page.getByRole("link", { name: "Overview" });
  await links.nth(1).click();
  await expect(page).toHaveURL(/#overview-1$/);
  await expect(links.nth(1)).toHaveAttribute("aria-current", "location");
  await expect(links.nth(0)).not.toHaveAttribute("aria-current", "location");

  await links.nth(0).click();
  await expect(page).toHaveURL(/#overview$/);
  await expect(links.nth(0)).toHaveAttribute("aria-current", "location");
  await expect(links.nth(1)).not.toHaveAttribute("aria-current", "location");
});

test("TOC navigation remains accessible at a narrow mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/app/");
  const outline = page.locator("[data-moyaforge-doc-outline]");
  await expect(outline).toHaveCount(1);
  const links = outline.getByRole("link", { name: "Overview" });
  await expect(links).toHaveCount(2);
  await links.nth(1).focus();
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#overview-1$/);
  await expect(links.nth(1)).toHaveAttribute("aria-current", "location");
});

test("embedded DocsRoutes coexists with host React Router navigation", async ({
  page,
}) => {
  await page.goto("/app/host");
  await expect(
    page.getByRole("heading", { name: "Host dashboard" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open docs" }).click();
  await expect(page).toHaveURL(/\/app\/docs\/guide$/);
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();
  await page.goto("/app/docs/missing");
  await expect(page.getByText("Embedded docs not found")).toBeVisible();
  await page.goto("/app/host");
  await expect(
    page.getByRole("heading", { name: "Host dashboard" }),
  ).toBeVisible();
});

test("embedded docs preserve browser history and host routing", async ({
  page,
}) => {
  await page.goto("/app/host");
  await page.getByRole("link", { name: "Open docs" }).click();
  await expect(page).toHaveURL(/\/app\/docs\/guide$/);
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/app\/host$/);
  await expect(
    page.getByRole("heading", { name: "Host dashboard" }),
  ).toBeVisible();

  await page.goForward();
  await expect(page).toHaveURL(/\/app\/docs\/guide$/);
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();
});

test("embedded BrowserRouter preserves nested navigation, deep links, and history", async ({
  page,
}) => {
  await page.goto("/app/host");
  await page.getByRole("link", { name: "Open docs" }).click();
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open reference" }).click();
  await expect(page).toHaveURL(/\/app\/docs\/reference$/);
  await expect(
    page.getByRole("heading", { name: "Embedded reference" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/app\/docs\/guide$/);
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Embedded reference" }),
  ).toBeVisible();
  await page.goto("/app/docs/guide#installation");
  await expect(page.locator("#installation")).toBeVisible();
  await expect(page).toHaveURL(/\/app\/docs\/guide#installation$/);
});

test("embedded HashRouter preserves host routes, deep links, and history", async ({
  page,
}) => {
  await page.goto("/app/?hash-router#/app/host");
  await expect(
    page.getByRole("heading", { name: "Host dashboard" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open docs" }).click();
  await expect(page).toHaveURL(/#\/app\/docs\/guide$/);
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Open reference" }).click();
  await expect(page).toHaveURL(/#\/app\/docs\/reference$/);
  await expect(
    page.getByRole("heading", { name: "Embedded reference" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/app\/docs\/guide$/);
  await expect(
    page.getByRole("heading", { name: "Embedded guide" }),
  ).toBeVisible();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Embedded reference" }),
  ).toBeVisible();
  await page.goto("/app/?hash-router#/app/docs/guide#installation");
  await expect(page.locator("#installation")).toBeVisible();
  await page.getByRole("link", { name: "Return to host" }).click();
  await expect(
    page.getByRole("heading", { name: "Host dashboard" }),
  ).toBeVisible();
});

test("Code tab applies real CSS token colors inside Markdown style blocks", async ({
  page,
}) => {
  await page.goto("/app/syntax");
  const preview = page.getByTestId("embedded-css-preview");
  await expect(preview).toContainText("--mf-custom-block-bg: #e9f9f1;");
  const colors = await preview.locator("code").evaluate((element) => {
    const source = element.textContent ?? "";
    const firstCSS = source.indexOf("\n") + 1;
    const lastCSS = source.indexOf("</style>");
    const treeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const colors = new Set<string>();
    let offset = 0;
    while (treeWalker.nextNode()) {
      const node = treeWalker.currentNode;
      const start = offset;
      const end = start + (node.textContent?.length ?? 0);
      offset = end;
      if (
        start < lastCSS &&
        end > firstCSS &&
        node.textContent?.trim() &&
        node.parentElement instanceof HTMLElement &&
        node.parentElement.tagName === "SPAN"
      )
        colors.add(getComputedStyle(node.parentElement).color);
    }
    return [...colors];
  });
  expect(colors.length).toBeGreaterThan(1);
});

test("the shared preview frame resizes without clipping its content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto("/app/preview-resize");
  const preview = page.getByRole("region", { name: "Resizable preview" });
  const fixed = page.getByRole("region", { name: "Fixed preview" });
  await expect(preview).toHaveCSS("resize", "both");
  await expect(fixed).toHaveCSS("resize", "none");
  const original = (await preview.boundingBox())!;
  const x = original.x + original.width - 4;
  const y = original.y + original.height - 4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 100, y + 80, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => (await preview.boundingBox())!.width)
    .toBeLessThan(original.width - 70);
  await expect
    .poll(async () => (await preview.boundingBox())!.height)
    .toBeGreaterThan(original.height + 60);
  await expect(
    preview.getByRole("button", { name: "Example action" }),
  ).toBeVisible();
});
