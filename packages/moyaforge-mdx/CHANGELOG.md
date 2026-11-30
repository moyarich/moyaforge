# Changelog

## Unreleased

## 0.1.0

Initial release of the Markdown and MDX compiler and content tooling.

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

### Requirements

- Node.js 24.11 or later. Vite 8 is required for Vite integration and JavaScript/TypeScript preview compilation, but not standalone Markdown and MDX processing.
