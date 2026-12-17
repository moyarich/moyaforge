import { expect, test } from "@playwright/test";

test("packaged CartesianGraph renders native geometry and zoom controls", async ({ page }) => {
  await page.goto("/app/cartesian-graph");
  await expect(page.locator('[data-engine="jsxgraph"] svg')).toBeVisible();
  const viewport = page.locator('output[aria-label="Viewport"]');
  await expect(viewport).toHaveText("[-5,5,5,-5]");
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await expect(viewport).not.toHaveText("[-5,5,5,-5]");
  await page.getByRole("button", { name: "Reset view", exact: true }).click();
  await expect(viewport).toHaveText("[-5,5,5,-5]");
});
