import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("packaged JSXGraphBoard renders native geometry and zoom controls", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board");
  await expect(page.locator('[data-engine="jsxgraph"] svg')).toBeVisible();
  const viewport = page.locator('output[aria-label="Viewport"]');
  await expect(viewport).toHaveText("[-5,5,5,-5]");
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(viewport).not.toHaveText("[-5,5,5,-5]");
  await page.getByRole("button", { name: "Reset view", exact: true }).click();
  await expect(viewport).toHaveText("[-5,5,5,-5]");
});

for (const sidebar of [true, false]) {
  test(`JSXGraphBoard fills a centered flex container (sidebar: ${sidebar})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.goto(`/app/jsxgraph-board${sidebar ? "" : "?no-sidebar"}`);

    const stage = page.getByTestId("graph-stage");
    const graph = stage.locator(".jsxgraph-board");
    const board = graph.locator('[data-engine="jsxgraph"]');
    const svg = board.locator(":scope > svg");
    await expect(svg).toBeVisible();

    const expectBoardWidth = async () => {
      await expect
        .poll(async () => {
          const boardWidth = await board.evaluate((node) => node.clientWidth);
          const svgBox = await svg.boundingBox();
          return Math.abs(boardWidth - svgBox!.width);
        })
        .toBeLessThan(2);
    };

    const expectLayout = async () => {
      await expect
        .poll(async () => {
          const stageBox = await stage.boundingBox();
          const graphBox = await graph.boundingBox();
          return Math.abs(stageBox!.width - graphBox!.width);
        })
        .toBeLessThan(1);
      await expectBoardWidth();
    };

    await expectLayout();
    await page.setViewportSize({ width: 400, height: 800 });
    await expectLayout();
    if (sidebar) {
      await expect(
        graph.getByRole("separator", { name: "Resize graph sidebar" }),
      ).toHaveAttribute("aria-orientation", "horizontal");
    }
    await page.setViewportSize({ width: 1000, height: 800 });
    await expectLayout();
    if (sidebar) {
      await expect(
        graph.getByRole("separator", { name: "Resize graph sidebar" }),
      ).toHaveAttribute("aria-orientation", "vertical");
    }

    await graph
      .getByRole("button", { name: "Fullscreen", exact: true })
      .click();
    await expect
      .poll(async () => {
        const box = await graph.boundingBox();
        return Math.abs(box!.width - 976);
      })
      .toBeLessThan(1);
    await expectBoardWidth();
    await graph
      .getByRole("button", { name: "Exit fullscreen", exact: true })
      .click();
    await expectLayout();
    await expect(page.locator('output[aria-label="Viewport"]')).toHaveText(
      "[-5,5,5,-5]",
    );
  });
}

test("JSXGraphBoard downloads the rendered JSXGraph screenshot", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board");
  await expect(page.locator('[data-engine="jsxgraph"] > svg')).toBeVisible();
  const screenshot = page.getByRole("button", {
    name: "Screenshot",
    exact: true,
  });
  await expect(screenshot).toBeEnabled();
  const downloadPromise = page.waitForEvent("download");
  await screenshot.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("jsxgraph-board.svg");
  const svg = await readFile(await download.path(), "utf8");
  expect(svg).toContain("<svg");
  await expect(page.locator('[data-engine="jsxgraph"] > svg')).toBeVisible();
});

test("JSXGraphBoard renders and updates a native 3D surface", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?3d");
  const projections = page.getByTestId("surface-projection");
  const projection = projections.filter({ visible: true }).first();
  await expect(projection).toBeVisible();
  const original = await projection.getAttribute("d");
  await page.getByRole("button", { name: "Change radius" }).click();
  await expect(projection).not.toHaveAttribute("d", original!);
  await expect(projection).toBeVisible();
  const toggle = page.getByRole("button", { name: "Hyperboloid", exact: true });
  await toggle.click();
  await expect(projections.filter({ visible: true })).toHaveCount(0);
  await toggle.click();
  await expect(projection).toBeVisible();
});

test("one sidebar row toggles all bars and the line of a native chart", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?native-sidebar");
  const toggle = page.getByRole("checkbox", { name: "Show monthly totals" });
  const row = page.getByRole("button", { name: "Select Monthly totals" });
  await row.focus();
  await expect(page.getByRole("tooltip").locator("strong")).toHaveText(
    "Monthly totals · Shown",
  );
  await row.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(toggle).toBeChecked();
  const parts = page.getByTestId(/^(bar-[0-2]|series-line)$/);
  await expect(parts).toHaveCount(4);
  for (const part of await parts.all()) await expect(part).toBeVisible();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  for (const part of await parts.all()) await expect(part).toBeHidden();
  await expect(page.getByTestId("native-circle")).toBeVisible();
  await toggle.click();
  for (const part of await parts.all()) await expect(part).toBeVisible();
});

test("native geometry opts into sidebar visibility and unregisters on unmount", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?native-sidebar");
  const sidebar = page.getByRole("complementary", { name: "Graph elements" });
  const point = page.getByTestId("native-point");
  const circle = page.getByTestId("native-circle");
  const pointToggle = sidebar.getByRole("button", {
    name: "Point P",
    exact: true,
  });
  const circleToggle = sidebar.getByRole("button", {
    name: "Circle",
    exact: true,
  });
  await expect(pointToggle).toHaveAttribute("aria-pressed", "false");
  await expect(point).toBeHidden();
  await pointToggle.click();
  await expect(point).toBeVisible();
  await expect(circle).toBeVisible();
  await circleToggle.click();
  await expect(circle).toBeHidden();
  await expect(page.getByLabel("Hidden IDs")).toHaveText('["circle"]');
  await page.getByRole("button", { name: "Toggle circle mount" }).click();
  await expect(circleToggle).toHaveCount(0);
  await expect(circle).toHaveCount(0);
  await expect(page.getByLabel("Hidden IDs")).toHaveText("[]");
  await page.getByRole("button", { name: "Toggle circle mount" }).click();
  await expect(circleToggle).toBeVisible();
  await expect(circle).toBeVisible();

  const segment = page.getByTestId("native-segment");
  const segmentToggle = sidebar.getByRole("button", {
    name: "Segment",
    exact: true,
  });
  await expect(segment).toBeVisible();
  await segmentToggle.click();
  await expect(segment).toBeHidden();
  await expect(page.getByLabel("Hidden IDs")).toHaveText('["segment"]');
  await segmentToggle.click();
  await expect(segment).toBeVisible();
  await expect(page.getByLabel("Hidden IDs")).toHaveText("[]");
});

test("toolbar grip and minimize share a column, show is standalone", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?no-sidebar");
  const toolbar = page.getByRole("group", { name: "Graph navigation" });
  const grip = toolbar.getByRole("button", { name: "Move toolbar" });
  const minimize = toolbar.getByRole("button", { name: "Minimize toolbar" });
  const restore = toolbar.getByRole("button", { name: "Show toolbar" });

  const expectStacked = async (toggle: typeof minimize) => {
    await expect(grip).toBeVisible();
    await expect(toggle).toBeVisible();
    const gripBox = (await grip.boundingBox())!;
    const toggleBox = (await toggle.boundingBox())!;
    expect(Math.abs(gripBox.x - toggleBox.x)).toBeLessThan(1);
    expect(toggleBox.y).toBeGreaterThanOrEqual(gripBox.y + gripBox.height);
  };

  await expectStacked(minimize);
  await expect(restore).toHaveCount(0);
  await minimize.click();
  await expect(restore).toBeVisible();
  await expect(restore).toBeFocused();
  await expect(grip).toHaveCount(0);
  await expect(minimize).toHaveCount(0);
  await expect(toolbar.getByRole("button")).toHaveCount(1);
  await expect(toolbar.getByRole("button", { name: "Zoom in" })).toHaveCount(0);
  await restore.click();
  await expectStacked(minimize);
  await expect(minimize).toBeFocused();
  await expect(restore).toHaveCount(0);
  await expect(toolbar.getByRole("button", { name: "Zoom in" })).toBeVisible();
});

test("minimized toolbar can be dragged or moved by keyboard without opening", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto("/app/jsxgraph-board?no-sidebar");
  const toolbar = page.getByRole("group", { name: "Graph navigation" });
  const minimize = toolbar.getByRole("button", { name: "Minimize toolbar" });
  const show = toolbar.getByRole("button", { name: "Show toolbar" });
  const originalWidth = (await toolbar.boundingBox())!.width;
  await minimize.click();
  const before = (await show.boundingBox())!;
  await page.mouse.move(
    before.x + before.width / 2,
    before.y + before.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    before.x + before.width / 2 - 80,
    before.y + before.height / 2 - 40,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect(show).toBeVisible();
  await expect(minimize).toHaveCount(0);
  const after = (await show.boundingBox())!;
  expect(after.x).toBeLessThan(before.x - 60);
  expect(after.y).toBeLessThan(before.y - 20);
  await show.press("ArrowLeft");
  await expect
    .poll(async () => (await show.boundingBox())!.x)
    .toBeLessThan(after.x);
  await show.press("Enter");
  await expect(minimize).toBeVisible();
  expect(
    Math.abs((await toolbar.boundingBox())!.width - originalWidth),
  ).toBeLessThan(2);
});

test("narrow toolbar wraps actions without orphaned separators or a full-height resize strip", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?no-sidebar&toolbar-wrap");
  const toolbar = page.getByRole("group", { name: "Graph navigation" });
  const edge = toolbar.getByRole("separator", { name: "Resize toolbar" });
  await expect(edge).toBeVisible();
  const actions = toolbar.locator(".jsxgraph-board-controls-actions");
  await expect(actions).toHaveClass(/jsxgraph-board-controls-actions-wrapped/);
  for (const separator of await actions
    .locator(".jsxgraph-board-control-separator")
    .all()) {
    await expect(separator).toBeHidden();
  }
  const box = (await toolbar.boundingBox())!;
  const handle = (await edge.boundingBox())!;
  expect(handle.height).toBeLessThan(box.height);
  expect(handle.x + handle.width).toBeLessThanOrEqual(box.x + 1);
  await expect(toolbar.getByRole("button", { name: "Zoom in" })).toBeVisible();
});

for (const side of ["left", "right"] as const) {
  test(`toolbar resizes directly from the free edge (${side})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.goto(
      `/app/jsxgraph-board?no-sidebar${side === "left" ? "&toolbar-left" : ""}`,
    );
    const toolbar = page.getByRole("group", { name: "Graph navigation" });
    const edge = toolbar.getByRole("separator", { name: "Resize toolbar" });
    await expect(edge).toBeVisible();
    await expect(
      toolbar.getByRole("button", { name: "Resize toolbar" }),
    ).toHaveCount(0);

    const original = (await toolbar.boundingBox())!;
    const grip = (await edge.boundingBox())!;
    const x = grip.x + grip.width / 2;
    const y = grip.y + grip.height / 2;
    const direction = side === "right" ? -1 : 1;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + direction * 80, y, { steps: 8 });
    await page.mouse.up();

    await expect
      .poll(async () => (await toolbar.boundingBox())!.width)
      .toBeGreaterThan(original.width + 70);
    const resized = (await toolbar.boundingBox())!;
    const anchoredEdge = (box: typeof original) =>
      side === "right" ? box.x + box.width : box.x;
    expect(
      Math.abs(anchoredEdge(resized) - anchoredEdge(original)),
    ).toBeLessThan(2);

    await edge.press(side === "right" ? "ArrowRight" : "ArrowLeft");
    await expect
      .poll(async () => (await toolbar.boundingBox())!.width)
      .toBeLessThan(resized.width);
    await edge.dblclick();
    await expect
      .poll(async () =>
        Math.abs((await toolbar.boundingBox())!.width - original.width),
      )
      .toBeLessThan(2);
    await expect(
      toolbar.getByRole("button", { name: "Zoom in" }),
    ).toBeVisible();
    await expect(
      toolbar.getByRole("button", { name: "Reset view" }),
    ).toBeVisible();
  });
}

for (const custom of [false, true]) {
  test(`JSXGraphBoard inspects arbitrary curve positions (${custom ? "custom React" : "native infobox"})`, async ({
    page,
  }) => {
    await page.goto(
      `/app/jsxgraph-board?no-sidebar${custom ? "&custom-tooltip" : ""}`,
    );
    const board = page.locator('[data-engine="jsxgraph"]');
    await expect(board.locator(":scope > svg")).toBeVisible();
    const box = (await board.boundingBox())!;
    const tooltip = page.getByRole("tooltip");
    for (const x of [-2, 1.5]) {
      // The fixture's bounding box is [-5, 5, 5, -5], and its curve is y=x.
      await page.mouse.move(
        box.x + (box.width * (x + 5)) / 10,
        box.y + (box.height * (5 - x)) / 10,
      );
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toHaveAttribute("data-element-id", "linear");
      if (custom) {
        await expect(tooltip).toContainText("Custom Linear");
        await expect(tooltip).toHaveClass(/JXGinfobox/);
        await expect(
          tooltip.locator(
            ".jsxgraph-board-infobox-root .jsxgraph-board-infobox-custom",
          ),
        ).toBeVisible();
        await expect(board.locator(".jsxgraph-board-infobox-host")).toHaveCount(
          1,
        );
      } else {
        await expect(tooltip).toHaveClass(/JXGinfobox/);
        await expect(tooltip.locator(".katex")).toBeVisible();
        await expect(
          tooltip.locator(".jsxgraph-board-infobox-coordinates"),
        ).toContainText("(");
      }
    }
    await page.locator('output[aria-label="Viewport"]').hover();
    await expect(tooltip).toHaveCount(0);
  });
}

test("GraphElement synchronizes controlled geometry and live sidebar data", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?controlled-native-point");
  const board = page.locator('[data-engine="jsxgraph"]');
  const point = page.getByTestId("controlled-native-point");
  const position = page.getByLabel("Point position");
  await expect(point).toBeVisible();
  await expect(position).toHaveText("[1,2]");
  const initial = (await point.boundingBox())!;
  const original = await point.elementHandle();
  const row = page.getByRole("button", { name: "Select Position" });
  const actions = page.getByLabel("Action data");
  await row.focus();
  await expect(page.getByRole("tooltip")).toHaveText("Point [1,2]");
  await expect(actions).toHaveText("[1,2]");
  await page
    .getByRole("button", { name: "Move point" })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByRole("tooltip")).toHaveText("Point [-2,-1]");
  await expect(actions).toHaveText("[-2,-1]");
  expect(
    await point.evaluate((node, previous) => node === previous, original),
  ).toBe(true);
  await row.press("Escape");
  await expect(position).toHaveText("[-2,-1]");
  await expect
    .poll(async () => (await point.boundingBox())!.x)
    .toBeLessThan(initial.x);
  await expect
    .poll(async () => (await point.boundingBox())!.y)
    .toBeGreaterThan(initial.y);

  const from = (await point.boundingBox())!;
  const area = (await board.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    area.x + area.width * 0.65,
    area.y + area.height * 0.35,
    { steps: 8 },
  );
  await page.mouse.up();
  await expect
    .poll(async () => JSON.parse((await position.textContent())!)[0])
    .toBeGreaterThan(0);
  await expect
    .poll(async () => JSON.parse((await position.textContent())!)[1])
    .toBeGreaterThan(0);
});

test("controlled expressions can be removed and restored independently of native elements", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?controlled-expressions");
  const ids = page.getByLabel("Expression IDs");
  const sidebar = page.getByRole("complementary", { name: "Graph elements" });
  await expect(ids).toHaveText('["linear"]');
  const marker = sidebar.getByRole("button", { name: "Marker", exact: true });
  await sidebar
    .getByRole("button", { name: "Delete Marker", exact: true })
    .click();
  await expect(marker).toHaveCount(0);
  await expect(ids).toHaveText('["linear"]');
  await expect(
    sidebar.getByRole("button", { name: "Delete Segment", exact: true }),
  ).toBeDisabled();
  await sidebar
    .getByRole("button", { name: "Delete Linear", exact: true })
    .click();
  await expect(ids).toHaveText("[]");
  await expect(
    sidebar.getByRole("button", { name: "Linear", exact: true }),
  ).toHaveCount(0);
  await expect(
    sidebar.getByRole("button", { name: "Segment", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset graph", exact: true }).click();
  await expect(ids).toHaveText('["linear","square"]');
  await expect(marker).toBeVisible();
  await expect(
    sidebar.getByRole("button", { name: "Linear", exact: true }),
  ).toBeVisible();
  await expect(
    sidebar.getByRole("button", { name: "Square", exact: true }),
  ).toBeVisible();
  await expect(
    sidebar.getByRole("button", { name: "Segment", exact: true }),
  ).toBeVisible();
});

test("managed infobox uses the existing glider and sample point and preserves consumer infoboxes", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?mixed-infobox");
  const board = page.locator('[data-engine="jsxgraph"]');
  await expect(board.locator(":scope > svg")).toBeVisible();
  const move = async (x: number, y: number) => {
    // Hovering lower SVG points can scroll the board; use its live screen bounds.
    const box = (await board.boundingBox())!;
    await page.mouse.move(
      box.x + (box.width * (x + 5)) / 10,
      box.y + (box.height * (5 - y)) / 10,
    );
  };
  const tooltip = page.getByRole("tooltip");
  const native = board.locator(".JXGinfobox");
  await move(1, 1);
  await expect(tooltip).toHaveAttribute("data-element-id", "linear");
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await expect(board).toHaveAttribute("data-infobox-element-type", "glider");
  const glider = page.getByTestId("inspection-glider");
  await expect(glider).toBeVisible();
  await move(-2, 1);
  await expect(tooltip).toHaveAttribute("data-element-id", "sample");
  await expect(board).toHaveAttribute("data-infobox-element-type", "point");
  await page.getByTestId("consumer-native-point").hover();
  await expect(tooltip).toBeVisible();
  await expect(
    tooltip.locator(".jsxgraph-board-infobox-root .jsxgraph-board-infobox"),
  ).toBeVisible();
  await expect(native).toBeVisible();
  await expect(native).toContainText(/\(2(?:\.0+)?,\s*3(?:\.0+)?\)/);
  await page.getByTestId("consumer-custom-point").hover();
  await expect(native).toContainText("Consumer infobox");
  await move(1, 1);
  await expect(tooltip).toHaveAttribute("data-element-id", "linear");
  await expect(page.getByRole("complementary")).toHaveCount(0);
  await expect(board).toHaveAttribute("data-infobox-element-type", "glider");
});

test("independent boards share their own native React infobox with element overrides", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?multiple-infobox");
  const a = page.getByTestId("graph-a");
  const b = page.getByTestId("graph-b");
  await page.getByTestId("point-a").hover();
  await expect(a.getByRole("tooltip")).toContainText("Board A: A");
  await expect(b.getByRole("tooltip")).toHaveCount(0);
  await page.getByTestId("point-override").hover();
  await expect(a.getByRole("tooltip")).toContainText("Element: Override");
  await page.getByTestId("point-b").hover();
  await expect(b.getByRole("tooltip")).toContainText("Board B: B");
  await expect(a.getByRole("tooltip")).toHaveCount(0);
  await expect(b.locator(".jsxgraph-board-infobox-root")).toHaveCount(1);
  await page.getByTestId("point-a").hover();
  await expect(a.getByRole("tooltip")).toContainText("Board A: A");
  await expect(b.getByRole("tooltip")).toHaveCount(0);
});

test("infobox renderers receive current data, the construction and its live anchor", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?infobox-data");
  await expect(page.getByRole("complementary")).toHaveCount(0);
  const tooltip = page.getByRole("tooltip");
  await page.getByTestId("data-point").hover();
  await expect(tooltip).toHaveText("Marker P in m");
  const box = (await page.locator('[data-engine="jsxgraph"]').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.35);
  await expect(tooltip).toHaveText("Original x in m via glider (#16a34a, 0,3)");
  await page
    .getByRole("button", { name: "Change units" })
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(tooltip).toHaveText("Updated x in cm via glider (#16a34a, 0,3)");
  await page.getByTestId("data-point").hover();
  await expect(tooltip).toHaveText("Marker P in cm");
});

test("metadata survives opting into and out of the sidebar", async ({
  page,
}) => {
  await page.goto("/app/jsxgraph-board?infobox-data");
  const point = page.getByTestId("data-point");
  const toggle = page.getByRole("button", { name: "Toggle marker row" });
  const sidebar = page.getByRole("complementary");
  await expect(point).toBeVisible();
  await expect(sidebar).toHaveCount(0);
  await toggle.click();
  await expect(
    sidebar.getByRole("button", { name: "Select Original" }),
  ).toHaveCount(0);
  await sidebar.getByRole("button", { name: "Marker", exact: true }).click();
  await expect(point).toBeHidden();
  await toggle.click();
  await expect(sidebar).toHaveCount(0);
  await expect(point).toBeVisible();
  await point.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Marker P in m");
});
