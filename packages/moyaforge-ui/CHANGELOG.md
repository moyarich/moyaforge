# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Default preview output to a collapsed console; use `showOutput` and `onOutputChange` for visibility instead of `defaultOutputOpen` or `showConsole`.

- Integrate `@moyarich/console` into PreviewCodeEditor runtime output and live previews, with a scoped console passed to the live renderer.

- Allow native circles, lines and curves to opt into hover inspection with `GraphElement inspect`, using JSXGraph gliders and the shared infobox renderer.
- Make the Big O documentation example editable in Monaco, including its TSX and CSS source and live graph preview. Resolve local `@/components/*` imports through automatically discovered UI source modules in the playground, preserving custom metadata types without component-specific declaration stubs.

- Add `JSXGraphBoard`, a reusable JSXGraph-powered React component for function plots, native geometry, restricted domains, open and closed endpoints, and discrete samples.
- Provide a movable, resizable and collapsible graph toolbar, a configurable expression sidebar, and color-matched coordinate and KaTeX tooltips.
- Expose native board options, board access hooks, `GraphElement`, with optional controlled viewport, visibility and selection state.
- Distribute JSXGraphBoard through the npm component entry point and the editable `jsxgraph-board` registry item, with individual live documentation examples, including a native 3D ruled surface and Big O growth comparison.

- Allow native JSXGraph geometry, including points, circles and 3D surfaces, to opt into sidebar rows and controlled visibility through `GraphElement` metadata.

### Changed

- Use JSXGraph’s native infobox and inspection point for default curve tooltips while preserving custom React infobox renderers.
- Standardize infobox and sidebar-item CSS names, with public `--mf-jsxgraph-board-*` customization tokens resolved through private `--_mf-*` variables. Expose infobox z-index and mix-blend-mode customization.

- Use a single `renderInfobox` callback for managed expressions and consumer-created native elements, replacing `renderCurveTooltip`. The board uses one React portal and JSXGraph's native infobox callbacks.

- Rename the unreleased `CartesianGraph` component to `JSXGraphBoard`, including the npm entry point, `jsxgraph-board` registry item, context hook (`useGraphContext`), and styling namespace. Native `useJSXGraphBoard`, `GraphElement`, and `GraphInfobox` remain unchanged.

- Accept native JSXGraph point attributes for integer-only JSXGraphBoard expressions, using the same `attributes` prop as continuous function graphs.

- Replace the unreleased JSXGraphBoard `expressions` prop with `board.create("mfexpression", [definition])`. Pass `metadata={{ id, label, color }}` to `GraphElement` for infoboxes and add the `sidebar` flag for a row. Infobox, sidebar tooltip and action callbacks now receive `metadata` in place of `value`. Direct creation supports hover without adding a row. Use keyed `GraphElement` children with `onRemoveElement` and `onResetElements` for controlled lists. Pass `showEndpoints` and `compileExpression` in the construction attributes. Use `tooltipFields` for inspection and `resetOptions.elements` for collection resets.

- Use `GraphElement` for all React-managed native geometry, including controlled points via `update` and native drag events.
- JSXGraphBoard evaluates mathematical expressions using the native board's JessieCode interpreter. Math.js is retained only for automatic LaTeX presentation. Expression syntax now follows JessieCode; custom evaluators and explicit domain bounds remain supported.

- Resize the graph toolbar directly from its free border edge instead of a separate resize button; double-click the edge to fit the actions automatically.

### Fixed

- Stretch live PreviewCodeEditor content to the available width by default, with public CSS overrides for stage alignment, minimum height and padding.

- Isolate graph surface stacking so infoboxes can appear above geometry without covering the toolbar.

- Download a native JSXGraph SVG screenshot from the toolbar instead of opening a clipped renderer overlay.
- Align JSXGraphBoard styling with MoyaForge CSS variable and class conventions.
- Keep JSXGraphBoard at the available container width in flex and grid layouts, including narrow previews and fullscreen transitions.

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

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.2...HEAD
[0.2.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.1...%40moyarich%2Fmoyaforge-ui%400.2.2
[0.2.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.2.0...%40moyarich%2Fmoyaforge-ui%400.2.1
[0.2.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-ui%400.1.0...%40moyarich%2Fmoyaforge-ui%400.2.0
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-ui%400.1.0
