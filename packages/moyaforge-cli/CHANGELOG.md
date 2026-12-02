# Changelog

## Unreleased

- Generate matching Vite and TypeScript import aliases from component configuration for both starter placements.

### Changed

- **Breaking:** Replace flat component configuration with schema-backed `aliases` and named `registries`. Install namespaced items with `add @namespace/item`; configure shared destinations separately. No legacy configuration keys are accepted.

- **Breaking:** Align CLI flags with shadcn: use `--cwd` (`-c`) instead of `--project-dir` and `--path` (`-p`) instead of `--ui-dir`. Programmatic options are now `cwd` and `path`; configuration uses `aliases.ui` instead of `uiDir`. No backward-compatible aliases or configuration migration are provided.

## 0.2.0

### Changed

- **Breaking:** Replace `--cwd` with `--project-dir` across CLI commands and `--directory` with `--ui-dir` for component installation. Update programmatic options to `projectDir` and `uiDir`, and the saved component configuration key to `uiDir`. Existing configurations must rename the old `directory` key; old CLI flags are not supported.

## 0.1.1

### Changed

- Enable SQLite full-text search by default in playgrounds; use `--no-search` to retain lightweight page-title search.

- Consolidate documentation starters into the full-featured playground, including grouped navigation, outlines and live code previews. Existing-app placement uses the same starter without replacing host scripts. Remove the redundant `docs`, `hybrid` and routing-mode choices.

### Added

- Choose where starter documentation is written with `init --docs-dir`, using relative or absolute paths, including directories outside the project.

### Fixed

- Fix npm dependency resolution failures when initializing playgrounds by requiring the corrected Monaco integration (0.1.1 or newer), Monaco Editor 0.58 and the compatible React wrapper.

## 0.1.0

### Added

- Create a documentation site, interactive playground, or combined site with `moyaforge init`.
- Add documentation to an existing React application without replacing its existing entry point or scripts.
- Choose locally editable routing or package-managed routing when scaffolding documentation, hybrid, and existing-app projects.
- Browse and install one or more editable UI components at once, including required shared files, styles, and dependencies.
- Use custom local or remote component registries and save registry and destination preferences for future installations.
- Install components into another project or a custom directory, preview file changes before applying them, and optionally skip automatic npm installation.
- Keep local component customizations unless you explicitly request an overwrite.
- Enable searchable documentation with the `--search` option.
