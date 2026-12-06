# @moyarich/moyaforge-cli

The MoyaForge CLI creates React/Vite/MDX documentation sites and installs editable UI components from the public component registry. Requires Node.js 24.11+ and npm.

## Quick start

```sh
npx @moyarich/moyaforge-cli@latest init --template playground
npm run dev
```

The playground includes grouped navigation, page outlines, interactive code previews and editable registry UI. Both templates enable SQLite full-text search by default; use `--no-search` for lightweight page-title search. To add documentation alongside an existing app without replacing its entry files or scripts:

```sh
npx @moyarich/moyaforge-cli@latest init --template existing
npm run docs:dev
```

Pass `--no-search` for lightweight page-title search in either template. The former `--search` flag has been removed; omit it to enable SQLite.

To add components without generating an application:

```sh
npx @moyarich/moyaforge-cli@latest init
npx @moyarich/moyaforge-cli@latest add code-block
```

The CLI installs component source from the MoyaForge registry. Components own their CSS imports, and user modifications are preserved unless `--overwrite` is provided.

```text
src/components/
├── ui/      # Component source and component-local CSS
├── hooks/   # Shared React hooks
├── utils/   # Shared utilities
└── styles/  # Shared CSS imported by components
```

Shared files are installed automatically when required. Custom UI destinations keep the shared directories as siblings, so relative imports continue to work.

## Starter dependency versions

The CLI build derives starter dependency ranges from the maintained playground manifest and the MoyaForge workspace package versions. The resulting dependency snapshot is included in the published CLI, so scaffolding does not need to fetch version metadata from GitHub or maintain a separate version list. Existing consumer dependency ranges remain unchanged.

## Choose a documentation directory

`docs/` is the default. Use `--docs-dir` to place pages elsewhere:

```sh
npx @moyarich/moyaforge-cli@latest init --template playground --docs-dir src/docs
```

Relative paths resolve against the project directory (`--cwd`); absolute paths are also accepted, including directories outside the project. The generated registry uses the selected directory without changing documentation URLs.

## Import generated components

The generated Vite and TypeScript configs resolve `@/` to your project's
`src/` directory. With the default component destination, use imports such as
`import { PreviewCode } from "@/components/ui/PreviewCode";`.

## Registries and component destinations

Use `--path` (`-p`) with `init` or `add` to choose the UI destination. Use `--cwd` (`-c`) to target another project.

```sh
npx @moyarich/moyaforge-cli@latest add code-block --path src/components/ui
```

Configure `moyaforge.components.json` to add named registries and customize destinations. Registry URLs may point to a registry index or contain a `{name}` placeholder for individual items. Install a named item with `add @namespace/item`.

The `aliases` object supports `components`, `ui`, `utils`, `hooks` and `styles`. Paths are relative to your project; `@/` is shorthand for `src/`.

## Upgrading from 0.1.x

| Previous option | Replacement |
| --- | --- |
| `--directory` | `--path` (`-p`) |
| Programmatic `directory` | `path` |
| Configuration `directory` | `aliases.ui` |
| Configuration `registry` | `registries` (use `@moyaforge` for the default registry) |
| `--template docs` or `hybrid` | `--template playground` |
| `--mode source` or `package` | Removed; starters use package-managed routing with editable UI |

Update existing configuration files before using the new CLI.

## Documentation

See the [CLI documentation](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/page.mdx) for setup and command options.

- [Initialize and scaffold a project](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/10-init/page.mdx)
- [Install components](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/20-add/page.mdx)

## Release notes

See the [changelog](CHANGELOG.md) for CLI updates.
