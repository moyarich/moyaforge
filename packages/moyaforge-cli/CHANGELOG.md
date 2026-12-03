# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Replace `--directory` on `init` and `add` with `--path` (`-p`). The programmatic option is now `path` instead of `directory`. The existing `--cwd` option remains supported and gains the `-c` shorthand.
- **Breaking:** Replace the flat `registry` and `directory` keys in `moyaforge.components.json` with `registries` and `aliases.ui`. Existing configurations must be updated manually.
### Removed

- **Breaking:** Remove the `docs` and `hybrid` starter choices and the `--mode source|package` option. Use `--template playground` for a standalone site or `--template existing` for a playground alongside an existing app.

### Added

- Install components from named registries with `add @namespace/item`, including registries serving individual items through a `{name}` URL template.
- Configure separate destinations for components, UI, utilities, hooks and styles. Generated playgrounds use matching Vite and TypeScript import aliases.
- Set the documentation destination with `init --docs-dir`, using a project-relative or absolute path, including an explicitly selected directory outside the project.

### Changed

- Use the same full-featured playground starter for standalone and existing-app placement, without replacing existing host scripts.
- Enable SQLite full-text search by default for the standalone playground; use `--no-search` for page-title search or `--search` to enable full-text search in an existing-app starter.

### Fixed

- Generate Monaco 0.58-compatible dependencies for both starter placements, including the updated Monaco integration and React wrapper.

## [0.1.0] - 2026-11-30

### Added

- Create a documentation site, interactive playground, or combined site with `moyaforge init`.
- Add documentation to an existing React application without replacing its existing entry point or scripts.
- Choose locally editable routing or package-managed routing when scaffolding documentation, hybrid, and existing-app projects.
- Browse and install one or more editable UI components at once, including required shared files, styles, and dependencies.
- Use custom local or remote component registries and save registry and destination preferences for future installations.
- Install components into another project or a custom directory, preview file changes before applying them, and optionally skip automatic npm installation.
- Keep local component customizations unless you explicitly request an overwrite.
- Enable searchable documentation with the `--search` option.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.1.0...HEAD
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-cli%400.1.0
