# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] - 2026-12-31

### Added

- Expose documentation routing components, router-aware links, error boundaries and navigation hooks as CLI-installable source and through `./routing/*` package exports, independently of the core package.
- Publish shadcn-compatible registry item payloads with embedded source and URL-based registry dependencies, derived from the canonical registry without a shadcn dependency.
- Add optional `autoRun` to `PreviewCodeEditor` to execute initial source on mount in explicit execution mode. Subsequent edits still require manual execution.

### Changed

- **Breaking:** Inject editor implementations through `renderEditor`; remove the Monaco peer dependency. The preview editor provides a native text editor fallback.

- **Breaking:** Supply routes and lazy page loaders to `RegistryRoutes` through props. Routing no longer imports MDX or its virtual modules.

- Align optional MDX and Monaco integrations with the 0.5.0 release.

- Generate registry items from configurable source directories and standalone modules, with semantic item and file classifications and explicit installation targets. Routing uses the same discovery and dependency resolution pipeline as other sources.
- Extract `LiveWorkspace` into its own source file and include it in the component registry.

### Fixed

- Reset page-load errors when the route changes and support optional error details.
- Observe tab children without requiring `DOM.Iterable`.

## [0.4.0] - 2026-12-30

### Added

- Add `SourceBindings` with explicit bindings, range indexing, tagged-comment extraction and optional consumer-supplied Tree-sitter providers.
- Add `ExecutionBindings`, `ExecutionBindingsReact`, `ExecutionTrace` and `ExecutionInstrumentation` for recording execution, projecting state and mapping trace frames to source ranges.
- Add `ExpressionPlayground` for interactive expression visualizations.
- Add standalone `PlaybackControls`, `ControllerPlaybackControls`, `usePlaybackController` and `createPlaybackController` with seeking, step navigation, adjustable speed, subscriptions and replaceable or appendable steps.
- Add custom source renderers, workspace header and footer slots, configurable placement and independent resizing to `PreviewInteractive`.
- Add controlled per-file line and column highlighting to `PreviewCode`, `PreviewCodeEditor` and `PreviewInteractive`, including custom classes and shared styling tokens.
- Forward native Monaco decorations through `MonacoEditorPanel` and `PreviewCodeEditor`.
- Add line numbers, exact playback speed input and configurable `speedStep`.
- Add interactive examples for playback, source mapping, algorithm execution and expression evaluation.

### Changed

- Separate execution, playback and source rendering so consumers can compose them independently.
- Refine responsive workspace sizing, compact controls and editor and graph resize grips.
- Style playback speed controls with `--mr-playback-controls-speed-border`.
- **Compatibility:** Optional Monaco integrations now require `@moyarich/moyaforge-monaco` version `^0.2.0`. Upgrade Monaco alongside UI when using these integrations.

### Fixed

- Improve narrow-screen workspace sizing and header stacking.
- Use class-based header placement styling.

## [0.3.2] - 2026-12-23

### Changed

- Refine PreviewCodeEditor with compact neutral workspace chrome, a primary Run action, smaller toolbar controls, muted runtime status, and visible panel resize grips. Expose theme and sizing CSS properties without adding styling dependencies.

- Load Monaco styles automatically from `MonacoEditorPanel` and `TypeFoxEditorPanel` (including `PreviewCodeEditor` through the React panel), removing the need for an application-level stylesheet import.
- Group the React and TypeFox editor guides under a shared Monaco Editor documentation page with one shared-runtime example and updated setup links.

### Fixed

- Keep detached color pickers and other sticky hovers interactive in `PreviewCodeEditor` when moving the pointer from editor content into the widget. Let empty overflow layers pass pointer events through and provide a longer default hover hiding delay while respecting custom hover options.
- Align editor and Console headers, keep filter and search inputs compact at narrow widths, isolate Console controls from host label styles, and give the right-docked output a more usable default width.
- Give Monaco context menus an opaque, theme-aware surface, border, shadow, and stacking order in `PreviewCodeEditor`, with public CSS properties for customization.
- Remove competing vertical workspace height rules so resizable editor and output panels use their allocated space consistently.
- Constrain docked Console content to the available panel height and tighten runtime status spacing without changing editor or output controls.

## [0.3.1] - 2026-12-21

### Added

- Provide a resizable editor workspace in PreviewCodeEditor with right or bottom output docking, output visibility controls, independent pane sizes per orientation, and workspace reset without remounting the editor.
- Add an `application` Sidebar variant with compact navigation, count badges, and an optional trailing group indicator.

### Changed

- **Breaking:** Consolidate Sidebar V1 and V2 into the single `sidebar` registry component with `default`, `documentation`, and `application` variants. Migrate imports to `@moyarich/moyaforge-ui/components/Sidebar` (or the installed `Sidebar` directory), and use the independently exported or compound subcomponents. Customize the unified sidebar through `--mr-sidebar-*` theme tokens.
- Upgrade PreviewCodeEditor to Console 0.3.0, including the matching Core, filtering, search, and data-export addons. Keep the MoyaForge-owned workspace and dock controls while using Console's public header composition and theme tokens.
- Consolidate the docked Console title, workspace commands, and Console menu into one compact header; align and wrap filtering and search controls for narrow panes.
- Enable outer Preview frame resizing by default, including the live code-editor workspace. Respect size limits and retain manual dimensions when switching fullscreen modes.
- Preserve public and component-private CSS customization tokens for the unified sidebar, documentation layouts, graph sidebar, and dock controls.
- Extract preview, highlighting, and graph toolbar utilities into dedicated TypeScript modules.

### Fixed

- Use native CSS Anchor Positioning for the Console level-filter popover in inline and expanded workspaces instead of JavaScript positioning.
- Restrict documentation focus outlines to layout-owned controls, preserving keyboard focus styles in embedded inputs, editors, and reusable components.
- Display the fullscreen editor in an opaque native modal above documentation navigation.
- Stack the JSXGraphBoard toolbar movement grip and minimize control in one column. When minimized, display a draggable standalone Show toolbar button; preserve the expanded width on restore, use a compact edge resize handle, and avoid orphaned separators in wrapped controls.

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

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.5.0...HEAD
[0.5.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.4.0...%40moyarich%2Fmoyaforge-ui%400.5.0
[0.4.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.3.2...%40moyarich%2Fmoyaforge-ui%400.4.0
[0.3.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.3.1...%40moyarich%2Fmoyaforge-ui%400.3.2
[0.3.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.3.0...%40moyarich%2Fmoyaforge-ui%400.3.1
[0.3.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.2...%40moyarich%2Fmoyaforge-ui%400.3.0
[0.2.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.1...%40moyarich%2Fmoyaforge-ui%400.2.2
[0.2.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.0...%40moyarich%2Fmoyaforge-ui%400.2.1
[0.2.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.1.0...%40moyarich%2Fmoyaforge-ui%400.2.0
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-ui%400.1.0
