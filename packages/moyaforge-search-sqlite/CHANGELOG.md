# Changelog

## Unreleased

## 0.1.0

Initial release of SQLite-backed documentation search.

### Added

- Build and query searchable indexes from your own documents without requiring React or Vite.
- Search titles, descriptions and body text with prefix matching and typo-tolerant title matches; prioritize more relevant title and description matches.
- Automatically index canonical Markdown and MDX documentation pages in Vite, including hidden pages while excluding disabled pages.
- Run search in the browser without a dedicated search server, with the database loaded on the first non-empty query.
- Refresh the search index as documentation changes during development and emit a deployable database during production builds.
- Integrate ranked document identifiers with your own search interface and navigation.

### Requirements

- Node.js 24.11 or later; Vite 8 for the optional Vite integration.
