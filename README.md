# MoyaForge

Build documentation sites and interactive playgrounds with React, Vite, Markdown and MDX.

Start with a ready-to-use template, add documentation to an existing app, or install individual components. Your content, branding and application code stay in your project.

**[Live documentation & playground](https://moyarich.github.io/moyaforge/)** · [Getting started](docs/page.mdx) · [UI components](packages/moyaforge-ui/docs/page.mdx) · [Releases](https://github.com/moyarich/moyaforge/releases)

## What you can build

- Documentation sites with automatic navigation, page routes and tables of contents.
- Interactive React and TypeScript examples with runnable previews, source tabs and syntax highlighting.
- Component galleries with customizable layouts, sidebars and code blocks.
- Searchable documentation with optional SQLite search.
- Browser-based code editors using Monaco or TypeFox.

## Quick start

Requires Node.js 24.11+ and npm. Run these commands in your project directory:

```sh
npx @moyarich/moyaforge-cli@latest init --template docs
npm run dev
```

| Template | Purpose |
| --- | --- |
| `docs` | A documentation website |
| `playground` | Interactive examples and component demos |
| `hybrid` | Documentation with a separate playground route |
| `existing` | Add documentation to an existing React application |

Add `--search` to enable SQLite-backed search. See the [CLI guide](packages/moyaforge-cli/README.md) for more options.

## Write your first page

Create `docs/page.mdx` in your configured content directory:

```md
---
title: Welcome
description: Get started with my project.
---

# Welcome

Your documentation starts here.

## Installation

Follow these steps to install the project.
```

MoyaForge discovers pages, creates routes from titles and builds navigation and heading outlines. Use MDX when you want to include React components. Numeric folder prefixes can control navigation order without appearing in URLs.

## Install editable components

Already have a React application? Install only the components you need:

```sh
npx @moyarich/moyaforge-cli@latest init
npx @moyarich/moyaforge-cli@latest add code-block
```

The CLI copies component source, styles and required shared files into your project. Customize them directly; existing modifications are preserved unless you request `--overwrite`.

## Packages

Use the packages independently or together.

| Package | What it provides | Changes |
| --- | --- | --- |
| [@moyarich/moyaforge](packages/moyaforge/README.md) | Headless React routing and documentation helpers | [Changelog](packages/moyaforge/CHANGELOG.md) |
| [@moyarich/moyaforge-cli](packages/moyaforge-cli/README.md) | Project templates and editable component installation | [Changelog](packages/moyaforge-cli/CHANGELOG.md) |
| [@moyarich/moyaforge-mdx](packages/moyaforge-mdx/README.md) | Markdown and MDX compilation, discovery and diagnostics | [Changelog](packages/moyaforge-mdx/CHANGELOG.md) |
| [@moyarich/moyaforge-ui](packages/moyaforge-ui/README.md) | React components, layouts and styles | [Changelog](packages/moyaforge-ui/CHANGELOG.md) |
| [@moyarich/moyaforge-monaco](packages/moyaforge-monaco/README.md) | Monaco and TypeFox editor runtimes | [Changelog](packages/moyaforge-monaco/CHANGELOG.md) |
| [@moyarich/moyaforge-search-sqlite](packages/moyaforge-search-sqlite/README.md) | SQLite search indexing and browser client | [Changelog](packages/moyaforge-search-sqlite/CHANGELOG.md) |

## Learn more

Explore the [live documentation](https://moyarich.github.io/moyaforge/) for configuration, examples and deployment guidance. See [GitHub releases](https://github.com/moyarich/moyaforge/releases) for available versions.

## Contributing

See the [development guides](docs/04-development/page.mdx) for contributing, testing and repository maintenance.
