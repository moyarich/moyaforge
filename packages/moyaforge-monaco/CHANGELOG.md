# Changelog

## Unreleased

## 0.1.0

Initial release of the Monaco editor integrations.

### Added

- Embed a standalone React Monaco editor or a TypeFox editor backed by VS Code services.
- Edit multiple files with independent models and local drafts, controlled file selection and change callbacks.
- Support read-only workspaces, native editor options and automatic theme selection.
- Use both editor integrations in the same application through a shared VS Code-compatible runtime.
- Customize language workers, TypeScript compiler options, module paths and additional declaration libraries.
- Supply React and React DOM type declarations to editors through Vite for typed code completion.

### Requirements

- React 18 or later and Node.js 24.11 or later.
- Install compatible peer dependencies for the selected editor runtime; Vite integration requires Vite 8.
