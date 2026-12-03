# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Require Monaco Editor 0.58.0 or newer instead of the previous 0.52.x peer range. Update Monaco in existing integrations when upgrading.

### Fixed

- Configure TypeScript workers using Monaco's current TypeScript API, preserving compiler options and declaration libraries.
- Preserve independent file drafts when switching editor tabs; ignore change notifications originating from a different model.

## [0.1.0] - 2026-11-30

### Added

- Embed a standalone React Monaco editor or a TypeFox editor backed by VS Code services.
- Edit multiple files with independent models and local drafts, controlled file selection and change callbacks.
- Support read-only workspaces, native editor options and automatic theme selection.
- Use both editor integrations in the same application through a shared VS Code-compatible runtime.
- Customize language workers, TypeScript compiler options, module paths and additional declaration libraries.
- Supply React and React DOM type declarations to editors through Vite for typed code completion.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-monaco%400.1.0...HEAD
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-monaco%400.1.0
