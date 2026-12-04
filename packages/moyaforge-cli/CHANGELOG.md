# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0]

### Added

- Install components from named registries with `add @namespace/item`, including registries with per-item URL templates.
- Configure separate destinations for UI components, utilities, hooks and styles.
- Choose a documentation directory with `init --docs-dir`, including an absolute path outside the project.

### Changed

- **Breaking:** Use `--path` (`-p`) instead of `--directory` on `init` and `add`; programmatic callers must use `path` instead of `directory`. `--cwd` also accepts `-c`.
- **Breaking:** Replace the flat `registry` and `directory` configuration keys with `registries` and `aliases.ui`.
- Use a shared playground starter for standalone documentation and documentation alongside an existing app, preserving existing host scripts.
- Standalone playgrounds enable SQLite full-text search by default; existing-app starters can opt in with `--search`.

### Removed

- **Breaking:** Replace the `docs` and `hybrid` templates and `--mode source|package` with `--template playground` and `--template existing`.

### Fixed

- Scaffold projects with compatible Monaco 0.58 editor integrations.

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

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.2.0...HEAD
[0.2.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.1.0...%40moyarich%2Fmoyaforge-cli%400.2.0
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-cli%400.1.0
