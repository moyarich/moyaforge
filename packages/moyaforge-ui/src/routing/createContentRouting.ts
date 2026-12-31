/** Structural metadata required for routing and search result resolution. */
export interface ContentRoute {
  path: string;
  source: string;
  file: string;
  navigation: "visible" | "hidden" | "disabled";
}

export function createContentRouting<Page extends ContentRoute>(pages: readonly Page[]) {
  const routes = pages.filter((page) => page.navigation !== "disabled");
  const pagesByKey = new Map<string, Page>();
  for (const page of routes) {
    const key = `${page.source}/${page.file}`;
    if (!pagesByKey.has(key)) pagesByKey.set(key, page);
  }
  return {
    routes,
    normalizeRoute(path: string) {
      if (!path.startsWith("/") || path.startsWith("//")) return null;
      const normalized = path.replace(/\/+$/, "") || "/";
      return routes.find((page) => page.path === normalized)?.path ?? null;
    },
    firstContentRoute() {
      return (
        routes.find((page) => page.navigation === "visible")?.path ??
        routes[0]?.path ??
        null
      );
    },
    searchResultPage(key: string) {
      return pagesByKey.get(key) ?? null;
    },
    searchResultPages(keys: readonly string[]) {
      return keys.flatMap((key) => {
        const page = pagesByKey.get(key);
        return page ? [page] : [];
      });
    },
    searchResultRoute(key: string) {
      return this.searchResultPage(key)?.path ?? null;
    },
  };
}
