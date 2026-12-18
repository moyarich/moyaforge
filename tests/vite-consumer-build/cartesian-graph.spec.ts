import { expect, test } from "@playwright/test";

test("packaged CartesianGraph renders native geometry and zoom controls", async ({
  page,
}) => {
  await page.goto("/app/cartesian-graph");
  await expect(page.locator('[data-engine="jsxgraph"] svg')).toBeVisible();
  const viewport = page.locator('output[aria-label="Viewport"]');
  await expect(viewport).toHaveText("[-5,5,5,-5]");
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(viewport).not.toHaveText("[-5,5,5,-5]");
  await page.getByRole("button", { name: "Reset view", exact: true }).click();
  await expect(viewport).toHaveText("[-5,5,5,-5]");
});

for (const sidebar of [true, false]) {
  test(`CartesianGraph fills a centered flex container (sidebar: ${sidebar})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.goto(`/app/cartesian-graph${sidebar ? "" : "?no-sidebar"}`);

    const stage = page.getByTestId("graph-stage");
    const graph = stage.locator(".cartesian-graph");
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
      await expect(graph.getByRole("separator")).toHaveAttribute(
        "aria-orientation",
        "horizontal",
      );
    }
    await page.setViewportSize({ width: 1000, height: 800 });
    await expectLayout();
    if (sidebar) {
      await expect(graph.getByRole("separator")).toHaveAttribute(
        "aria-orientation",
        "vertical",
      );
    }

    await graph.getByRole("button", { name: "Fullscreen", exact: true }).click();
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
