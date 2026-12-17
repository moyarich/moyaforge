# MoyaForge component registry

Install editable React components into your own application. The registry includes component source, CSS and required shared files.

## Install components

```sh
npx @moyarich/moyaforge-cli@latest init
npx @moyarich/moyaforge-cli@latest add code-block
```

Browse the [component gallery](packages/moyaforge-ui/docs/page.mdx) and see the [CLI guide](packages/moyaforge-cli/README.md) for options. The component registry installs source files; it is distinct from the content registry that discovers Markdown and MDX pages.

## Installation targets

```text
src/components/
├── ui/      # Component source and component-local CSS
├── hooks/   # Shared React hooks
├── utils/   # Shared utilities
├── styles/  # Shared CSS imported by components
└── runners/ # Language runtime adapters
```

The native CLI recognizes these five target categories. Shared files are included in the importing component's registry item and preserve relative imports. With a custom UI directory such as `src/custom-components/ui`, the shared directories become siblings under `src/custom-components/`. Directories are created only when an installed item needs them. CSS files are copied as source, not injected into a global stylesheet.

## Language runners

Install `preview-code-editor` to get the default JavaScript, TypeScript and Python adapters automatically. The runner items can also be installed individually: `runner-javascript`, `runner-typescript` and `runner-python`. The CLI places runners beside the configured UI directory; no new alias is required.

## Interactive graphing

Install `cartesian-graph` for native JSXGraph geometry, expression plots and configurable React controls:

```sh
npx @moyarich/moyaforge-cli@latest add cartesian-graph
```

The registry includes component-local styles and declares the graph's npm dependencies. See the [CartesianGraph guide](packages/moyaforge-ui/docs/01-components/245-cartesian-graph/page.mdx).

## Maintaining the registry

See [registry maintenance](./docs/04-development/30-maintenance/70-component-registry/page.mdx) for generator configuration and CI.
