# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] - 2026-12-31

### Changed

- Synchronize the package version with the MoyaForge 0.5.0 release; no package-specific runtime changes.

## [0.1.6] - 2026-12-30

### Changed

- Simplify the editable code-fence compiler implementation without changing the directive syntax.
- Expand compiler regression test coverage.

## [0.1.5] - 2026-12-23

### Fixed

- Resolve Vite Fast Refresh self-imports of registered inline React preview modules, including null-prefixed internal virtual IDs, so live previews continue working during hot reload.

## [0.1.4] - 2026-12-18

### Fixed

- Normalize `tsx` and `ts` editable code fences to Monaco’s `typescript` language identifier, and `jsx` and `js` to `javascript`, while preserving source filenames.

## [0.1.3] - 2026-12-12

### Added

- Add an opt-in `preview-code-editor` directive mapping that converts fenced programs to typed editable files without compiling or executing their source at build time.
- Opt into native Mermaid fenced diagrams with `createMdxOptions({ mermaid: true })`. Fences become host-provided `MermaidDiagram` components before syntax highlighting; ordinary code fences remain unchanged.

## [0.1.2] - 2026-12-11

### Changed

- Lower the minimum Node.js version to 22.20.0 while retaining support for newer Node.js versions.
- Support single-line and multiline source-only preview scripts without exposing their contents to MDX parsing.

## [0.1.1]

### Fixed

- Markdown and MDX pages containing ordinary HTML comments (`<!-- author note -->`) now compile without a parser error. Authors can leave private notes in the source or temporarily comment out content without converting it to JSX comment syntax.
- Headings inside multiline HTML comments no longer appear in generated page outlines or tables of contents. Visible headings continue to receive anchors normally.
- HTML comment syntax shown inside inline code or fenced code blocks remains visible as example text rather than being removed from the rendered documentation.

## [0.1.0] - 2026-11-30

### Added

- Compile Markdown and MDX with GitHub Flavored Markdown, YAML frontmatter, heading anchors and configurable tables of contents.
- Discover documentation across multiple content directories, with support for canonical page files or all matching Markdown files.
- Generate nested navigation and title-based URLs; configure page ordering, visibility, sidebar groups, icons and table of contents through frontmatter.
- Map Markdown directives to custom components with typed attributes, including callouts, cards and grouped code examples.
- Create runnable React examples from named JavaScript, JSX, TypeScript and TSX code fences or local component files, with accompanying source tabs and scoped styles.
- Detect broken internal links, missing headings, duplicate routes and invalid content before deploying. Report source filenames, positions and actionable diagnostics, including GitHub Actions annotations.
- Load documentation pages eagerly or on demand through Vite, or access metadata without loading React components.
- Generate static publication metadata and llms.txt content for published documentation.
- Customize compilation with additional remark and rehype plugins, optional syntax highlighting and opt-in frontmatter exports.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.5.0...HEAD
[0.5.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.1.6...%40moyarich%2Fmoyaforge-mdx%400.5.0
[0.1.6]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.1.5...%40moyarich%2Fmoyaforge-mdx%400.1.6
[0.1.5]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.1.4...%40moyarich%2Fmoyaforge-mdx%400.1.5
[0.1.4]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.1.3...%40moyarich%2Fmoyaforge-mdx%400.1.4
[0.1.3]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.1.2...%40moyarich%2Fmoyaforge-mdx%400.1.3
[0.1.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.1.1...%40moyarich%2Fmoyaforge-mdx%400.1.2
[0.1.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge-mdx%400.1.0...%40moyarich%2Fmoyaforge-mdx%400.1.1
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge-mdx%400.1.0
