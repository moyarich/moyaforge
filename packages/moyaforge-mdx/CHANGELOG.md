# Changelog

## Unreleased

## 0.1.0

### Added

- Standalone Markdown and MDX compilation with GFM, YAML frontmatter, heading slugs and table-of-contents extraction.
- Content discovery, configurable Markdown page policies, title-derived routes, navigation trees and internal-link validation.
- Declarative directive props and isolated runnable React previews with named JS, JSX, TS and TSX fences and sibling source files.
- Optional Vite integration through `/vite` for registry modules and preview compilation; standalone processing does not require Vite.
- Structured source diagnostics, code frames, GitHub Actions annotations and JSON reporting.
- Static publication metadata, search index and llms.txt generation; optional syntax highlighting and compiled frontmatter exports.
- Expanded function JSDoc and IntelliSense documentation.

### Usage

- Import compiler and discovery helpers from the package root; import Vite preview and registry plugins from `/vite`.
- Install a compatible Vite version when compiling JavaScript or TypeScript previews; missing Vite produces an actionable error.
