import type { ContentSourcesConfig, DiscoveredContent } from "./discovery.js";
import { discoverContent } from "./discover-content.js";

/**
 * Share a cached discovery promise between build-time consumers.
 * Concurrent get calls reuse the same discovery; failed discovery clears the cache.
 * @param config - Content source configuration.
 * @param root - Application root for resolving content directories.
 * @returns A get/invalidate pair for reading and refreshing discovery.
 * @example
 * const discovery = createContentDiscovery(config, root);
 * const { registry } = await discovery.get();
 * discovery.invalidate();
 */
export function createContentDiscovery(
  config: ContentSourcesConfig,
  root: string,
) {
  let pending: Promise<DiscoveredContent> | undefined;
  return {
    /**
     * Reuse the current discovery promise, or start a new scan.
     * @returns Discovered content shared by concurrent callers.
     * @throws If discovery fails; the next call can retry.
     */
    get() {
      /** Discard rejected cached discovery promises so a later request can retry. */
      return (pending ??= discoverContent(config, root).catch(
        /** .catch callback resets the failed discovery cache and rethrows the original error. */ (
          error,
        ) => {
          pending = undefined;
          throw error;
        },
      ));
    },
    /** Clear the cached discovery promise so the next request rescans content. */
    invalidate() {
      pending = undefined;
    },
  };
}
