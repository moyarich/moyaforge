# @moyarich/moyaforge-search-sqlite

Add searchable documentation to your site using SQLite. Use the core API with your own documents or the Vite integration to index Markdown and MDX pages automatically. You control the search UI and navigation.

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

Install the optional peers before using the Vite adapter:

```sh
npm install @moyarich/moyaforge-mdx@^0.1.1 vite@^8
```

The adapter requires both peers at runtime; their engine requirements also apply. For Node.js 22, use an MDX release that supports Node.js 22.

The standalone `@moyarich/moyaforge-search-sqlite/vite` entry point handles
registry-driven SQLite indexing, development middleware, file watching, and
production asset emission. The adapter remains Vite-specific.

```js
import { sqliteSearchPlugin } from "@moyarich/moyaforge-search-sqlite/vite";
import registry from "./registry.config";

// In vite.config.js:
sqliteSearchPlugin({ registry, root: import.meta.dirname });
```

The Vite virtual module `virtual:moyaforge-search/database` exports
`databaseUrl`, which resolves to the development endpoint or a hashed
production asset with Vite's base path applied. Search UIs may subscribe to
the `moyaforge-search:updated` custom HMR event and reload their databases.
Vite and MoyaForge MDX are optional peer dependencies and are not required to use core indexing or querying functions.

The Vite adapter indexes canonical `page.md` and `page.mdx` files only, even when configured source globs include other Markdown files such as `README.md` or `notes.mdx`. This keeps its searchable documents aligned with MoyaForge content-page discovery.

## Authoring, visibility and validation

Content discovery by the optional Vite adapter accepts configured source roots and glob patterns, but indexes only `page.md` and `page.mdx`. YAML frontmatter is parsed with the `yaml` parser; quoted values work, duplicate keys or malformed YAML produce source-path errors, and `navigation: disabled` excludes a page. Hidden pages remain searchable.

When using the Vite plugin, import `databaseUrl` from `virtual:moyaforge-search/database` rather than hardcoding `/assets/search.sqlite`: development uses `/__moyaforge_search.sqlite` and production uses a content-hashed asset under the configured Vite base path. Reload the client database upon `moyaforge-search:updated` during development to avoid stale results.

### Optional Vite browser client

Import `searchPages` and `reloadSearch` from
`@moyarich/moyaforge-search-sqlite/client` in an app using `sqliteSearchPlugin`.
The client loads SQL.js and the generated database on the first non-empty query,
returns document keys, and invalidates its cache when the Vite plugin reports
content updates. Applications or MoyaForge resolve those keys to routes.
The core package entry remains independent of Vite and browser APIs.

## Release notes

See the [changelog](CHANGELOG.md) for search and browser client updates.
