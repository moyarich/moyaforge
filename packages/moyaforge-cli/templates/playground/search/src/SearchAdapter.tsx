import { createContentRouting } from "./routing/createContentRouting.js";
import { searchPages } from "@moyarich/moyaforge-search-sqlite/client";
import { routes } from "virtual:moyaforge-mdx/metadata";

const contentRouting = createContentRouting(routes);
export async function SearchAdapter(query: string) {
  return contentRouting.searchResultPages(await searchPages(query)).map(page => ({
    path: page.path,
    label: page.title,
    source: page.source,
    sourcePath: page.sourcePath,
  }));
}
