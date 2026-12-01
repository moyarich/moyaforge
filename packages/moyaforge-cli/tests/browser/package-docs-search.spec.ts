import {
  test,
  preparePackedConsumer,
  verifyPackedConsumer,
  cleanupPackedConsumer,
  type PreparedConsumer,
} from "./packed-consumer-helper.js";

let consumer: PreparedConsumer;

test.beforeAll(async ({ packedArtifacts }) => {
  // Preparation is separate from the one-minute browser test timeout.
  test.setTimeout(10 * 60_000);
  consumer = await preparePackedConsumer(
    packedArtifacts,
    {"template":"playground","search":true},
    "package-docs-search",
  );
});

test.afterAll(async () => {
  await cleanupPackedConsumer(consumer);
});

test("playground search packed CLI consumer", async ({ page }) => {
  await verifyPackedConsumer(page, consumer);
});
