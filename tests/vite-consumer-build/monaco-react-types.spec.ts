import { expect, test } from "@playwright/test";

test("standalone Monaco resolves installed React types and reports real type errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/could not create web worker/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  await page.goto("/app/monaco-react-types");
  // This fixture is lazy-loaded and Monaco initializes asynchronously.
  // Wait for its actual editor instead of assuming the chunk loads in 5s.
  await expect(page.getByRole("heading", { name: "React type checking" })).toBeVisible({
    timeout: 30000,
  });
  await expect(page.locator(".monaco-editor")).toBeVisible({
    timeout: 30000,
  });
  const check = page.getByRole("button", { name: "Check types" });
  const diagnostics = page.getByLabel("Diagnostics");
  await expect(async () => {
    await check.click();
    await expect(diagnostics).toHaveText("[2322]", { timeout: 3000 });
  }).toPass({ timeout: 30000 });
  await expect(errors).toEqual([]);
});
