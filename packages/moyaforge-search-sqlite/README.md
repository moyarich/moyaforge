# @moyarich/moyaforge-search-sqlite

Add searchable documentation to your site using SQLite. Use the core API with your own documents or the Vite integration with a host-provided document source. You control the search UI and navigation.

## Installation

```sh
npm install @moyarich/moyaforge-search-sqlite sql.js
```

Requires Node.js 22.20 or later. Core indexing and querying do not require MDX or Vite.

## Search your own documents

```ts
import initSqlJs from "sql.js";
import {
  buildSearchDatabase,
  querySearchDatabase,
} from "@moyarich/moyaforge-search-sqlite";

const SQL = await initSqlJs();
const bytes = buildSearchDatabase(SQL, [
  {
    key: "/guide",
    title: "Guide",
    description: "Overview",
    body: "Hello SQLite",
  },
]);
const db = new SQL.Database(bytes);
try {
  console.log(querySearchDatabase(db, "sqlite")); // ["/guide"]
} finally {
  db.close();
}
```

Search supports prefix matching and fuzzy title matching. The database is generated in memory; the consuming build integration decides where or whether to emit it.

## Optional Vite integration

Install Vite if using the optional adapter:

```sh
npm install vite@^8
```

The adapter does not require MDX. Supply indexable documents and optional watch callbacks from your application:

```ts
import { sqliteSearchPlugin } from "@moyarich/moyaforge-search-sqlite/vite";

sqliteSearchPlugin({
  getDocuments: () => [
    { key: "/guide", title: "Guide", description: "Overview", body: "Hello SQLite" },
  ],
});
```

`getDocuments` may return documents asynchronously. For file-backed content, provide `watchRoots`, optionally filter changes with `shouldInvalidate`, and clear discovery caches with `onInvalidate`. The host is responsible for parsing frontmatter, extracting text, selecting searchable pages and choosing stable document keys.

**Breaking in 0.5.0:** the previous registry/root/discovery options are replaced by the document provider contract.

The virtual module `virtual:moyaforge-search/database` exports `databaseUrl` for the development endpoint or hashed production asset. Reload the client database on the `moyaforge-search:updated` HMR event.

### Optional Vite browser client

Import `searchPages` and `reloadSearch` from
`@moyarich/moyaforge-search-sqlite/client` in an app using `sqliteSearchPlugin`.
The client loads SQL.js and the generated database on the first non-empty query,
returns document keys, and invalidates its cache when the Vite plugin reports
content updates. Applications or MoyaForge resolve those keys to routes.
The core package entry remains independent of Vite and browser APIs.

## Release notes

See the [changelog](CHANGELOG.md) for search and browser client updates.
