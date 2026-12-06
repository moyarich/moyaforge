# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Explicit application placement with `--app-dir`; default `moyaforge/`.
- Automatic reuse of existing Markdown/MDX and `--no-starter-docs` to skip starter content.

### Changed

- **Breaking:** Plain init scaffolds a self-contained application with its own manifest and component configuration. Use `--app-dir .` for root placement. Documentation is never overwritten.

- **Breaking:** Existing-app starters now enable SQLite full-text search by default, matching playgrounds. Pass `--no-search` to retain lightweight search.

### Removed

- **Breaking:** Remove the `existing` template and redundant `--search` CLI flag. Omit it to enable SQLite search; use `--no-search` to disable SQLite.

## [0.2.0]

### Added

- Install components from multiple registries in the same project using namespaced item names, such as `moyaforge add @acme/button`. A registry can provide an entire index or individual item URLs containing a `{name}` placeholder.
- Configure independent destinations for component source, UI, utilities, hooks and styles. For example, `aliases.ui: "@/components/ui"` and `aliases.hooks: "@/hooks"` place UI and shared hooks in separate directories. The `@/` prefix resolves to the project's `src/` directory; generated playgrounds configure matching Vite and TypeScript aliases.
- Choose where documentation lives with `moyaforge init --template playground --docs-dir src/docs`. The default is `docs/`; absolute paths, including explicitly selected directories outside the project, are also supported.

### Changed

- **Breaking:** Both `init` and `add` now use `--path` (short form `-p`) instead of `--directory` to select the component destination. For programmatic calls to the CLI API, rename the `directory` option to `path`. The project-directory option `--cwd` remains available and now also accepts `-c`.
- **Breaking:** Existing `moyaforge.components.json` files must be migrated from the flat `registry` and `directory` keys to `registries` and `aliases`. For example, this is the equivalent of a configuration that used the default registry and `src/components/ui` as its destination:

  ```json
  {
    "registries": {
      "@moyaforge": "https://raw.githubusercontent.com/moyarich/moyaforge/main/registry.json"
    },
    "aliases": {
      "ui": "@/components/ui"
    }
  }
  ```

  Keep your existing registry URL and destination when migrating a customized configuration.
- Standalone and existing-app starters now share the same documentation and interactive playground features. Use `--template playground` for a standalone site, or `--template existing` to create a separate entry under `moyaforge/` without replacing the host application's entry point or scripts.
- Standalone playgrounds now include SQLite full-text search by default. Pass `--no-search` to search page titles instead. Existing-app starters retain lightweight page-title search by default; pass `--search` to enable full-text search.

### Removed

- **Breaking:** The `docs` and `hybrid` starter templates and `--mode source|package` have been removed. Select `playground` or `existing` according to where the site should run. Both use package-managed routing while retaining editable UI component source.

### Fixed

- Newly scaffolded sites now use mutually compatible Monaco 0.58, React Monaco and MoyaForge editor dependencies, including when documentation is added to an existing application.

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
