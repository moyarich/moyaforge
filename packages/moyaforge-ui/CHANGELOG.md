# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0]

### Removed

- **Breaking:** `PreviewCodeEditor` no longer includes a built-in Clear output button. Custom output renderers can use the `clear` callback passed to `renderOutput`.

### Fixed

- Keep the editor and output visible in vertically arranged execution examples. Customize the workspace height with `--mf-preview-code-editor-workspace-height`.
- Support the updated Monaco integration through `@moyarich/moyaforge-monaco` 0.1.1 or compatible later versions.

## [0.1.0] - 2026-11-30

### Added

- Build documentation layouts with customizable shells, grouped and collapsible sidebars, nested navigation, page outlines, tables of contents and resizable panels.
- Present notes, warnings, tips, cards, empty states and repository edit links.
- Display highlighted code, grouped code tabs, named source files and clipboard feedback.
- Showcase interactive examples with preview and source views, multiple file tabs and host-provided renderers.
- Pair editable Monaco source with live previews or explicit execution, reset controls, keyboard shortcuts and resizable output panels; integrate your own console or result renderer.
- Compose multi-file editors with tabs, toolbars, breadcrumbs and read-only modes using the optional Monaco and TypeFox integrations.
- Add a customizable documentation search interface that works with your own search backend or SQLite search.
- Animate content with fade, slide, reveal and typewriter components.
- Install individual components and styles through npm or copy editable source using the MoyaForge CLI or shadcn-compatible registry.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.0...HEAD
[0.2.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.1.0...%40moyarich%2Fmoyaforge-ui%400.2.0
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-ui%400.1.0
