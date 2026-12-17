# MoyaForge

Build documentation websites, interactive component galleries, and live code examples with React, Vite, Markdown and MDX.

Start with a complete site or add just the components you need to an existing React application. Customize the layout, styles, and source code to fit your project.

**[Explore the live documentation](https://moyarich.github.io/moyaforge/)** · [Component gallery](https://moyarich.github.io/moyaforge/#/ui) · [CLI guide](packages/moyaforge-cli/docs/page.mdx) · [Releases](https://github.com/moyarich/moyaforge/releases)

## Features

- **Documentation from Markdown and MDX** — automatic page routes, nested navigation, heading anchors and tables of contents.
- **Interactive examples** — show working React components alongside highlighted source code and multiple file tabs.
- **Editable UI components** — customize layouts, sidebars, cards, callouts, code blocks and more.
- **Live code editors** — build editable examples with Monaco or TypeFox, including multi-file editing and custom preview or output rendering.
- **Runnable lessons** — edit JavaScript, TypeScript and Python in Markdown directives, run the active file and inspect console output.
- **Diagrams** — render Mermaid fences without importing a component in every page.
- **Interactive graphs** — plot mathematical functions and native JSXGraph geometry with customizable React controls.
- **Built-in search** — SQLite-backed documentation search without a separate search server.

## Quick start

Requires Node.js 22.20 or later and npm.

```sh
npx @moyarich/moyaforge-cli@latest init
npm --prefix moyaforge run dev
```

The documentation application lives in `moyaforge/`, with its own package.json and configuration. Content lives in `docs/`; existing Markdown and MDX are reused automatically. SQLite search is enabled by default. Use `--app-dir .` for root placement, `--docs-dir` to select content, `--no-starter-docs` to skip sample pages, or `--no-search` for lightweight search.

See [project setup and CLI options](packages/moyaforge-cli/docs/10-init/page.mdx).

## Write documentation

Edit the starter `docs/page.mdx` or add another page to your configured content directory:

```md
---
title: Getting started
description: Learn how to use my project.
---

# Getting started

Welcome to my documentation.

## Installation

Follow these steps to install the project.
```

Pages appear in navigation automatically. Use Markdown for ordinary guides and MDX when you want to embed React components. Configure page order, visibility and outlines through YAML frontmatter.

See the [Markdown and MDX guide](docs/02-mdx/10-markdown-and-mdx/page.mdx).

### Runnable code and diagrams

Newly scaffolded sites support editable programs in Markdown and MDX:

````md
:::preview-code-editor[Count]

```python
for i in range(3):
    print(i)
```

:::
````

Select Run to execute the active file. JavaScript, TypeScript and Python runtimes are included; Python is intended for trusted programs. Use ordinary fenced code for static examples and `mermaid` fences for diagrams. See the [editor guide](packages/moyaforge-ui/docs/01-components/225-preview-code-editor/page.mdx).

## Install individual components

You do not need to scaffold a site to use MoyaForge components. From your React application's root:

```sh
npx @moyarich/moyaforge-cli@latest list
npx @moyarich/moyaforge-cli@latest add copy-button code-group
```

Use an installed component in your application:

```tsx
import { CopyButton } from "./components/ui/CopyButton/CopyButton.js";

export default function App() {
  return <CopyButton value="npm install">Copy command</CopyButton>;
}
```

The CLI copies editable source, styles and required shared files into your project. Use `--path` (`-p`) to choose the UI destination, or configure named registries and destination aliases in `moyaforge.components.json`. Existing changes are preserved unless you explicitly request an overwrite.

Prefer shadcn? Install the same component source through the compatible registry:

```sh
npx shadcn@latest add moyarich/moyaforge/code-group
```

Prefer package imports? Install `@moyarich/moyaforge-ui` from npm and import the components you need.

Browse the [component gallery](https://moyarich.github.io/moyaforge/#/ui) for working examples, installation commands and styling options.

## Packages

Use MoyaForge as a complete documentation solution or choose its independent packages.

| Package                                                                           | Choose it when you need                               | Release notes                                              |
| --------------------------------------------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------- |
| [`@moyarich/moyaforge`](packages/moyaforge/README.md)                             | Documentation routing in a React app.                 | [Changelog](packages/moyaforge/CHANGELOG.md)               |
| [`@moyarich/moyaforge-cli`](packages/moyaforge-cli/README.md)                     | Starter sites and editable component installation.    | [Changelog](packages/moyaforge-cli/CHANGELOG.md)           |
| [`@moyarich/moyaforge-mdx`](packages/moyaforge-mdx/README.md)                     | Markdown/MDX compilation and content discovery.       | [Changelog](packages/moyaforge-mdx/CHANGELOG.md)           |
| [`@moyarich/moyaforge-ui`](packages/moyaforge-ui/README.md)                       | Documentation layouts, navigation and interactive UI. | [Changelog](packages/moyaforge-ui/CHANGELOG.md)            |
| [`@moyarich/moyaforge-monaco`](packages/moyaforge-monaco/README.md)               | Monaco and TypeFox editor integration.                | [Changelog](packages/moyaforge-monaco/CHANGELOG.md)        |
| [`@moyarich/moyaforge-search-sqlite`](packages/moyaforge-search-sqlite/README.md) | Searchable content and browser-based search.          | [Changelog](packages/moyaforge-search-sqlite/CHANGELOG.md) |

## Resources

- [Live documentation and examples](https://moyarich.github.io/moyaforge/)
- [Getting started with the packages](docs/page.mdx)
- [CLI commands and configuration](packages/moyaforge-cli/docs/page.mdx)
- [Editable component registry](README-registry.md)
- [Report a problem or request a feature](https://github.com/moyarich/moyaforge/issues)

## Contributing

See the [development guides](docs/04-development/page.mdx).

## License

[MIT](LICENSE).
