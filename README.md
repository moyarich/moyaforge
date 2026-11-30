# MoyaForge

Build documentation websites, interactive component galleries, and live code examples with React, Vite, Markdown and MDX.

Start with a complete site or add just the components you need to an existing React application. Customize the layout, styles, and source code to fit your project.

**[Explore the live documentation](https://moyarich.github.io/moyaforge/)** · [Component gallery](https://moyarich.github.io/moyaforge/#/ui) · [CLI guide](packages/moyaforge-cli/docs/page.mdx) · [Releases](https://github.com/moyarich/moyaforge/releases)

## Features

- **Documentation from Markdown and MDX** — automatic page routes, nested navigation, heading anchors and tables of contents.
- **Interactive examples** — show working React components alongside highlighted source code and multiple file tabs.
- **Editable UI components** — customize layouts, sidebars, cards, callouts, code blocks and more.
- **Live code editors** — build editable examples with Monaco or TypeFox, including multi-file editing and custom preview or output rendering.
- **Optional search** — add SQLite-backed documentation search without a separate search server.

## Quick start

Requires Node.js 24.11 or later and npm.

Create a new documentation site:

```sh
mkdir my-docs
cd my-docs
npx @moyarich/moyaforge-cli@latest init --template docs
npm run dev
```

Open the URL printed by Vite. Your starter pages, layout and editable components are ready to customize.

### Choose a template

| Template | Use it for |
| --- | --- |
| `docs` | A documentation website. |
| `playground` | A gallery of interactive examples and code previews. |
| `hybrid` | Documentation with a separate playground. |
| `existing` | Documentation inside an existing React application. |

For example, create a playground with search in a new project directory:

```sh
npx @moyarich/moyaforge-cli@latest init --template playground --search
npm run dev
```

Or, from the root of an existing React app, add a separate documentation entry without replacing its existing scripts:

```sh
npx @moyarich/moyaforge-cli@latest init --template existing
npm run docs:dev
```

For documentation, hybrid and existing-app templates, routing is editable by default. Add `--mode package` to use the published framework routing instead. UI component source remains editable in either mode.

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

## Install individual components

You do not need to scaffold a site to use MoyaForge components. From your React application's root:

```sh
npx @moyarich/moyaforge-cli@latest init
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

The CLI copies editable source, styles and required shared files into your project. Existing changes are preserved unless you explicitly request an overwrite.

Prefer shadcn? Install the same component source through the compatible registry:

```sh
npx shadcn@latest add moyarich/moyaforge/code-group
```

Prefer package imports? Install `@moyarich/moyaforge-ui` from npm and import the components you need.

Browse the [component gallery](https://moyarich.github.io/moyaforge/#/ui) for working examples, installation commands and styling options.

## Packages

Use MoyaForge as a complete documentation solution or choose its independent packages.

| Package | Choose it when you need | Release notes |
| --- | --- | --- |
| [`@moyarich/moyaforge`](packages/moyaforge/README.md) | Documentation routing in a React app. | [Changelog](packages/moyaforge/CHANGELOG.md) |
| [`@moyarich/moyaforge-cli`](packages/moyaforge-cli/README.md) | Starter sites and editable component installation. | [Changelog](packages/moyaforge-cli/CHANGELOG.md) |
| [`@moyarich/moyaforge-mdx`](packages/moyaforge-mdx/README.md) | Markdown/MDX compilation and content discovery. | [Changelog](packages/moyaforge-mdx/CHANGELOG.md) |
| [`@moyarich/moyaforge-ui`](packages/moyaforge-ui/README.md) | Documentation layouts, navigation and interactive UI. | [Changelog](packages/moyaforge-ui/CHANGELOG.md) |
| [`@moyarich/moyaforge-monaco`](packages/moyaforge-monaco/README.md) | Monaco and TypeFox editor integration. | [Changelog](packages/moyaforge-monaco/CHANGELOG.md) |
| [`@moyarich/moyaforge-search-sqlite`](packages/moyaforge-search-sqlite/README.md) | Searchable content and browser-based search. | [Changelog](packages/moyaforge-search-sqlite/CHANGELOG.md) |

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
