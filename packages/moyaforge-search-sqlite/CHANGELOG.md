# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Make MoyaForge MDX an optional peer dependency used by the Vite adapter, rather than a mandatory dependency of the standalone SQLite search engine. Applications using the adapter must install a compatible MDX version explicitly.
- Lower the core Node.js engine minimum to 22.20.0; adapter users must also meet the optional peers' runtime requirements.

## [0.1.1]

### Fixed

- The documentation indexer now depends on `@moyarich/moyaforge-mdx ^0.1.1` rather than pinning MDX to `0.1.0`. This allows applications using the SQLite search Vite plugin to share a compatible MDX 0.1.x version with their documentation compiler, including the HTML-comment parsing fixes in MDX 0.1.1.

## [0.1.0] - 2026-11-30

### Added

- Build and query searchable indexes from your own documents without requiring React or Vite.
- Search titles, descriptions and body text with prefix matching and typo-tolerant title matches; prioritize more relevant title and description matches.
- Automatically index canonical Markdown and MDX documentation pages in Vite, including hidden pages while excluding disabled pages.
- Run search in the browser without a dedicated search server, with the database loaded on the first non-empty query.
- Refresh the search index as documentation changes during development and emit a deployable database during production builds.
- Integrate ranked document identifiers with your own search interface and navigation.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-search-sqlite%400.1.1...HEAD
[0.1.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-search-sqlite%400.1.0...%40moyarich%2Fmoyaforge-search-sqlite%400.1.1
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-search-sqlite%400.1.0
