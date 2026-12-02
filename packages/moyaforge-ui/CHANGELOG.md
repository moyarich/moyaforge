# Changelog

## 0.2.0

### Changed

- Build custom controls and toolbars inside `PreviewCodeEditor`’s `renderOutput` callback. Explicit execution passes `state` and `clear` to that callback so hosts can provide their own Clear action.
- Keep the source editor and output visible in stacked execution previews by giving the resizable workspace a defined height.

### Documentation

- Added dedicated examples for editable JavaScript and CSS, host-managed console output, preview controls and resolved metadata, and custom preview styling.

## 0.1.1

### Fixed

- Require the updated Monaco integration for editor components and registry installations to avoid Monaco 0.58 peer dependency conflicts.

## 0.1.0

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
