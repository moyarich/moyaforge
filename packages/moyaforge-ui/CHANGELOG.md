# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Consolidate the docked Console title, workspace commands and Console menu into one compact header; align and wrap filter and search controls to fit narrow panes.

- Use native CSS Anchor Positioning for the Console level-filter popover in inline and expanded workspaces; remove the JavaScript positioning workaround.

- Restrict documentation focus rings to layout-owned controls so embedded inputs, editors, and reusable components retain their own keyboard focus styles.

- Enable outer Preview frame resizing by default, including the live code-editor workspace; respect size limits and retain manual dimensions when switching fullscreen modes. Use an opaque native modal workspace that fills the viewport above documentation navigation.

- Upgrade PreviewCodeEditor to Console 0.3.0, including matching Core and addons, and use the public header composition and compact theme tokens while preserving the MoyaForge-owned dock controls.
- Stack the JSXGraphBoard toolbar movement grip and minimize control in one column; when minimized, display a draggable standalone Show toolbar button. Keep the expanded toolbar width when restoring, use a compact edge resize handle, and avoid orphaned separators in wrapped controls.

- **Breaking:** Consolidate Sidebar V1 and V2 into the single `sidebar` registry component with default, documentation and application variants, independently exported subcomponents, and `--mr-sidebar-*` theme tokens.
- Add the Console-style application variant, with compact navigation, count badges, and an optional trailing group indicator; visual variants use class hooks and shared CSS variables.

- Preserve private sizing and component-part tokens for the unified sidebar, documentation layouts and graph sidebar.

## [0.3.0] - 2026-12-18

### Added

- Introduce `JSXGraphBoard` for interactive function plots and native JSXGraph geometry, including restricted domains, open and closed endpoints, discrete samples and 3D constructions. Available through npm and the editable `jsxgraph-board` registry item.
- Register `mfexpression` as a native JSXGraph element, with JessieCode evaluation, automatic LaTeX presentation and optional custom evaluators.
- Provide a movable, resizable and collapsible toolbar, SVG downloads, optional sidebar rows, controlled viewport, selection and visibility, and collection removal and reset callbacks.
- Manage native geometry with `GraphElement`, including controlled point updates, optional metadata, custom data and hover inspection.
- Support custom React infoboxes for native geometry and expressions, with coordinate and KaTeX rendering and configurable CSS tokens.
- Add live graph documentation examples, including an editable Big O comparison with TSX and CSS tabs.
- Integrate `@moyarich/console` into PreviewCodeEditor execution and live previews, while retaining custom output renderers.

### Changed

- **Breaking:** Replace `defaultOutputOpen` with `showOutput` in `Preview`, `PreviewCode`, `PreviewCodeEditor` and `PreviewInteractive`. Output is now collapsed by default; pass `showOutput={true}` to open it initially. Subsequent prop changes are synchronized, and `onOutputChange` reports user toggles.
- Live `PreviewCodeEditor` previews receive a scoped console as the second `renderPreview` argument and show a built-in console when no custom output renderer is supplied.

### Fixed

- Stretch live PreviewCodeEditor content to the available width, with public CSS overrides for stage alignment, minimum height and padding.
- Resolve local UI imports in editable playground examples through generic source discovery rather than component-specific declaration stubs.
- Keep graph layouts responsive in flex and grid containers and fullscreen mode; isolate infobox stacking from the toolbar and use class-based inspection cursor styling.

## [0.2.2] - 2026-12-12

### Added

- Document and demonstrate editable JavaScript, TypeScript and Python programs using the new `:::preview-code-editor` Markdown directive.
- Add the registry-installable `MermaidDiagram` component with lazy-loaded SVG rendering, source disclosure, responsive presentation and an error fallback.
- Run active JavaScript, TypeScript and Python source tabs using built-in runtime selection in PreviewCodeEditor. Register local or application-wide custom runtimes, capture execution events, and stop active executions.
- Expose independently installable JavaScript, TypeScript and Python runner registry items.

### Fixed

- Highlight Mermaid diagram source using the shared Shiki highlighter with light and dark themes, including registry-installed components.

## [0.2.1] - 2026-12-11

### Changed

- Lower the minimum Node.js version to 22.20.0. Optional integrations remain subject to their own runtime requirements.

## [0.2.0]

### Removed

- **Breaking:** `PreviewCodeEditor` no longer renders a built-in **Clear output** button for execution examples using `runSource` and `renderOutput`. Applications that need this control can render their own button using the existing `clear` callback, for example:

  ```tsx
  renderOutput={({ state, clear }) => (
    <>
      <button type="button" onClick={clear}>Clear output</button>
      {/* Render the execution state here. */}
    </>
  )}
  ```

  This lets the application choose the placement and styling of its output controls.

### Fixed

- Execution examples configured with `direction="vertical"` now give the resizable editor/output workspace a definite height, preventing panels from collapsing and hiding their contents. The default height is `36rem`; override the `--mf-preview-code-editor-workspace-height` CSS custom property to customize it.
- Monaco-backed UI components now require `@moyarich/moyaforge-monaco ^0.1.1`, aligning the editor wrappers with the Monaco 0.58 integration and its multi-file editing fixes.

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

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.3.0...HEAD
[0.3.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.2...%40moyarich%2Fmoyaforge-ui%400.3.0
[0.2.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.1...%40moyarich%2Fmoyaforge-ui%400.2.2
[0.2.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.0...%40moyarich%2Fmoyaforge-ui%400.2.1
[0.2.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.1.0...%40moyarich%2Fmoyaforge-ui%400.2.0
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-ui%400.1.0
