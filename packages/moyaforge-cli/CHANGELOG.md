# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] - 2026-12-31

### Added

- Install registry items with project-root file targets and recognize published MoyaForge registry dependency URLs without a shadcn dependency.
- Install documentation routing components, hooks and utilities under `src/routing/`, including their transitive source dependencies.

### Changed

- **Breaking:** Scaffold documentation routing as local, editable source instead of using the removed core React entry points. New applications no longer install `@moyarich/moyaforge` by default.
- Continue consuming the automatically generated root registry, with source classifications and installation targets supplied by registry metadata.

## [0.3.4] - 2026-12-30

### Fixed

- Guard the MDX transform hook in generated Vite configurations to address TypeScript errors in scaffolded applications.

## [0.3.3] - 2026-12-21

### Changed

- Scaffold the consolidated `sidebar` registry component and use its `documentation` variant in newly generated playgrounds, replacing the separate sidebar implementation in the starter template.

## [0.3.2] - 2026-12-18

### Changed

- Coordinated release alongside the updated MoyaForge MDX and UI packages; no CLI-specific source changes are included in this release.

## [0.3.1] - 2026-12-12

### Added

- Scaffold the PreviewCodeEditor component, built-in runners and Markdown directive mapping in new playground applications.
- Enable Mermaid fences in newly scaffolded documentation applications and install the shared `MermaidDiagram` component.

### Fixed

- Install independently registered language runners under the configured UI directory’s sibling `runners` folder, including custom UI paths and rebased relative imports.

## [0.3.0] - 2026-12-11

### Added

- Choose application placement explicitly with `--app-dir` (default: `moyaforge/`), independently of the content directory and starter template.
- Automatically reuse existing Markdown and MDX, including nested pages. Use `--no-starter-docs` to suppress sample content even when the directory is empty; content discovery remains configured.

### Changed

- Lower the minimum CLI Node.js version to 22.20.0, without an upper bound. Generated applications have independent engine requirements and explicitly declare shared integration dependencies, including MDX and Vite.
- **Breaking:** Plain `init` now scaffolds a complete playground instead of only writing component registry settings. The application has its own package manifest, component configuration, Vite and TypeScript files, and dependencies; the host manifest and lockfile are not intentionally modified. Use `--app-dir .` for root placement.
- **Breaking:** SQLite full-text search is enabled by default for every application placement. Use `--no-search` for lightweight search.
- **Breaking:** `--overwrite` applies to generated application files and components, not existing documentation.
- Resolve `--docs-dir` relative to `--cwd` (or use an absolute path), and resolve component destinations relative to the generated application. Run subsequent component and Vite commands from the application directory or pass its path using `--cwd`.

### Removed

- **Breaking:** Remove `--template existing`; use the default isolated application or choose `--app-dir` explicitly. The default template is `playground`.
- **Breaking:** Remove the redundant `--search` flag. Omit it for SQLite or pass `--no-search` to opt out.

### Fixed

- Keep packed CLI and browser consumer fixtures aligned with the isolated application layout, including programmatic initialization and dry-run behavior.
- Update CLI, playground and contributor guides to use the new paths, commands and documentation-preservation rules.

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

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.5.0...HEAD
[0.5.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.3.4...%40moyarich%2Fmoyaforge-cli%400.5.0
[0.3.4]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.3.3...%40moyarich%2Fmoyaforge-cli%400.3.4
[0.3.3]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.3.2...%40moyarich%2Fmoyaforge-cli%400.3.3
[0.3.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.3.1...%40moyarich%2Fmoyaforge-cli%400.3.2
[0.3.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.3.0...%40moyarich%2Fmoyaforge-cli%400.3.1
[0.3.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.2.0...%40moyarich%2Fmoyaforge-cli%400.3.0
[0.2.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-cli%400.1.0...%40moyarich%2Fmoyaforge-cli%400.2.0
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-cli%400.1.0
