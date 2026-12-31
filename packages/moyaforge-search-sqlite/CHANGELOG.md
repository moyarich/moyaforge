# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] - 2026-12-31

### Removed

- **Breaking:** Replace MDX-specific Vite plugin configuration with an injected document provider and watch callbacks; remove the MDX peer dependency.

### Changed

- Synchronize the package version with the MoyaForge 0.5.0 release; no package-specific runtime changes.

### Compatibility

- MDX is used only by integration tests.

## [0.1.3] - 2026-12-30

### Documentation

- Update the SQLite search package documentation. No runtime changes.

## [0.1.2] - 2026-12-11

### Changed

- Use the standalone SQLite indexing and querying API without installing MoyaForge MDX or Vite. The Vite adapter now requires the application to provide compatible MDX and Vite peers explicitly.
- Lower the minimum Node.js version to 22.20.0; optional integrations retain their own runtime requirements.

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

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-search-sqlite%400.5.0...HEAD
[0.5.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-search-sqlite%400.1.3...%40moyarich%2Fmoyaforge-search-sqlite%400.5.0
[0.1.3]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-search-sqlite%400.1.2...%40moyarich%2Fmoyaforge-search-sqlite%400.1.3
[0.1.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-search-sqlite%400.1.1...%40moyarich%2Fmoyaforge-search-sqlite%400.1.2
[0.1.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-search-sqlite%400.1.0...%40moyarich%2Fmoyaforge-search-sqlite%400.1.1
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-search-sqlite%400.1.0
