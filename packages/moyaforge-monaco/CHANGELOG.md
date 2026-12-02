# Changelog

## 0.1.2

### Fixed

- Preserve each file’s draft when switching editor tabs. A content-change notification from the newly selected model can no longer overwrite the previous file.

## 0.1.1

### Fixed

- Allow Monaco Editor 0.58.0 and newer through the peer dependency range, preventing npm peer dependency conflicts when installing the React editor.
- Update the standalone React editor's TypeScript worker configuration to use Monaco's new TypeScript API, preserving TSX compiler options and declaration libraries.

## 0.1.0

### Added

- Embed a standalone React Monaco editor or a TypeFox editor backed by VS Code services.
- Edit multiple files with independent models and local drafts, controlled file selection and change callbacks.
- Support read-only workspaces, native editor options and automatic theme selection.
- Use both editor integrations in the same application through a shared VS Code-compatible runtime.
- Customize language workers, TypeScript compiler options, module paths and additional declaration libraries.
- Supply React and React DOM type declarations to editors through Vite for typed code completion.
