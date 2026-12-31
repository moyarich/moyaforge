# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.6] - 2026-12-30

### Added

- Expose `createSourceDecorations` and source annotation types through the React editor entry point to group native decorations by file.

- Accept controlled, per-file native Monaco decoration arrays in both `MonacoEditorReact` and `MonacoEditorTypeFox`, including line, inline, gutter, and custom-class decorations.
- Expose `createEditorDecorations()` to manage an isolated native Monaco decoration collection without disturbing decorations supplied by other integrations.
- Provide public `--mr-monaco-highlight-*` and shared `--mr-code-highlight-*` CSS properties for customizable line, inline, and gutter highlighting.

### Changed

- Synchronize native decorations with the active file and editor model through controlled props; clear owned decorations when the editor or model changes without editing source text.

### Fixed

- Retain visited React editor model references until workspace teardown to prevent Command/Ctrl definition navigation from disposing active source models and blanking the editor.

## [0.1.5] - 2026-12-23

### Added

- Expose public `--mr-monaco-*` CSS properties for loading indicator spacing, typography, colors, animation duration and file-session sizing.

### Changed

- Automatically load the shared Monaco stylesheet from browser entry points for `MonacoEditorReact` and `MonacoEditorTypeFox`, while keeping Node entry points free of CSS imports for server rendering. The explicit `styles.css` export remains available.

### Fixed

- Preserve independent native VS Code menu, hover and suggestion palettes in detached overflow widgets, with system-color fallbacks when theme tokens are unavailable. Apply public `--mr-monaco-menu-*` overrides at the shadow boundary without circular references, and theme hover status bars, links and keyboard-focused copy controls without changing measured widget content.
- Keep floating editor menus in the document theme scope by default in React and TypeFox integrations, preventing transparent context menus with Monaco 0.58. Consumers can override `useShadowDOM` through native editor options.

## [0.1.4] - 2026-12-13

### Fixed

- Prevent Vite development startup failures when pre-bundling standalone Monaco worker imports. The existing `monacoReactTypesPlugin()` automatically excludes the worker configuration from dependency optimization; consumers do not need to configure `optimizeDeps` themselves.

## [0.1.3] - 2026-12-12

### Fixed

- Use Monaco 0.58 package exports for local workers and remove obsolete language contribution imports that can crash production applications at startup.

## [0.1.2] - 2026-12-11

### Changed

- Lower the minimum Node.js version to 22.20.0. Optional editor and Vite integrations retain their own compatibility requirements.

## [0.1.1]

### Changed

- The standalone React Monaco integration now requires `monaco-editor >=0.58.0` instead of the previous 0.52.x peer range. Applications upgrading from Monaco 0.52 must update their Monaco dependency to use this release.

### Fixed

- TypeScript worker initialization now uses Monaco 0.58's TypeScript API. Custom `typescript.compilerOptions` and `typescript.declarationLibraries` passed to `configureReactWorkers()` continue to work, preserving custom type-checking settings and editor declarations.
- Switching files in `MonacoEditorReact` no longer allows a delayed change notification from the previous editor model to overwrite the newly selected file's draft. Edits to each file remain independent when moving between tabs.

## [0.1.0] - 2026-11-30

### Added

- Embed a standalone React Monaco editor or a TypeFox editor backed by VS Code services.
- Edit multiple files with independent models and local drafts, controlled file selection and change callbacks.
- Support read-only workspaces, native editor options and automatic theme selection.
- Use both editor integrations in the same application through a shared VS Code-compatible runtime.
- Customize language workers, TypeScript compiler options, module paths and additional declaration libraries.
- Supply React and React DOM type declarations to editors through Vite for typed code completion.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.6...HEAD
[0.1.6]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.5...%40moyarich%2Fmoyaforge-monaco%400.1.6
[0.1.5]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.4...%40moyarich%2Fmoyaforge-monaco%400.1.5
[0.1.4]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.3...%40moyarich%2Fmoyaforge-monaco%400.1.4
[0.1.3]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.2...%40moyarich%2Fmoyaforge-monaco%400.1.3
[0.1.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.1...%40moyarich%2Fmoyaforge-monaco%400.1.2
[0.1.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.0...%40moyarich%2Fmoyaforge-monaco%400.1.1
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-monaco%400.1.0
