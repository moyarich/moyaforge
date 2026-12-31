import { resolve, sep } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import initSqlJs from "sql.js";
import type { Plugin } from "vite";
import type { IndexedDocument } from "../src/index.js";
import { buildSearchDatabase } from "../src/index.js";

const virtualId = "virtual:moyaforge-search/database";
const resolvedId = "\0" + virtualId;
const endpoint = "/__moyaforge_search.sqlite";

export interface SqliteSearchPluginOptions {
  /** Supply indexable documents from any content source. */
  getDocuments: () => Iterable<IndexedDocument> | Promise<Iterable<IndexedDocument>>;
  /** Directories to watch for content changes. */
  watchRoots?: readonly string[];
  /** Optional filter for watched files. */
  shouldInvalidate?: (file: string) => boolean;
  /** Invalidate consumer-owned discovery caches before rebuilding. */
  onInvalidate?: () => void;
}

export function sqliteSearchPlugin({
  getDocuments,
  watchRoots = [],
  shouldInvalidate = () => true,
  onInvalidate,
}: SqliteSearchPluginOptions): Plugin {
  const roots = watchRoots.map((root) => resolve(root));
  let mode: "serve" | "build" = "serve",
    base = "/";
  let SQL: Awaited<ReturnType<typeof initSqlJs>> | undefined;
  let bytes: Uint8Array | undefined;
  let dirty = true;
  const build = async () => {
    if (!SQL)
      SQL = await initSqlJs({
        locateFile: (file) => require.resolve("sql.js/dist/" + file),
      });
    if (!dirty && bytes) return bytes;
    bytes = buildSearchDatabase(SQL, await getDocuments());
    dirty = false;
    return bytes;
  };
  const notify = (server: import("vite").ViteDevServer, file: string) => {
    const absolute = resolve(file);
    if (!roots.some((root) => absolute.startsWith(root + sep))) return;
    if (!shouldInvalidate(absolute)) return;
    dirty = true;
    onInvalidate?.();
    server.ws.send({ type: "custom", event: "moyaforge-search:updated" });
  };
  return {
    name: "moyaforge-search-sqlite:sqlite-search",
    configResolved(config) {
      mode = config.command;
      base = config.base;
    },
    resolveId(id) {
      if (id === virtualId) return resolvedId;
    },
    async load(id) {
      if (id !== resolvedId) return;
      if (mode === "serve")
        return `export const databaseUrl = import.meta.env.BASE_URL + "${endpoint.slice(1)}";`;
      const data = await build();
      const hash = createHash("sha256").update(data).digest("hex").slice(0, 10);
      const outputUrl = "assets/search-" + hash + ".sqlite";
      this.emitFile({ type: "asset", fileName: outputUrl, source: data });
      return `export const databaseUrl = import.meta.env.BASE_URL + "${outputUrl}";`;
    },
    configureServer(server) {
      server.watcher.add(roots);
      server.watcher.on("add", (file) => notify(server, file));
      server.watcher.on("change", (file) => notify(server, file));
      server.watcher.on("unlink", (file) => notify(server, file));
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.split("?")[0] !== base + endpoint.slice(1)) return next();
        try {
          const data = await build();
          res.setHeader("Content-Type", "application/vnd.sqlite3");
          res.setHeader("Cache-Control", "no-store");
          res.end(Buffer.from(data));
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
