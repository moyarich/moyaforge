# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.1]

### Changed

- Require Monaco Editor 0.58 or newer; existing integrations using 0.52 must upgrade.

### Fixed

- Preserve TypeScript compiler settings and declaration libraries with the updated Monaco worker API.
- Keep independent file drafts intact when switching editor tabs, including late change notifications from another file.

## [0.1.0] - 2026-11-30

### Added

- Embed a standalone React Monaco editor or a TypeFox editor backed by VS Code services.
- Edit multiple files with independent models and local drafts, controlled file selection and change callbacks.
- Support read-only workspaces, native editor options and automatic theme selection.
- Use both editor integrations in the same application through a shared VS Code-compatible runtime.
- Customize language workers, TypeScript compiler options, module paths and additional declaration libraries.
- Supply React and React DOM type declarations to editors through Vite for typed code completion.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.1...HEAD
[0.1.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.0...%40moyarich%2Fmoyaforge-monaco%400.1.1
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-monaco%400.1.0
