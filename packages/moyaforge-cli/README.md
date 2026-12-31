# @moyarich/moyaforge-cli

The MoyaForge CLI creates React/Vite/MDX documentation sites and installs editable React routing, hooks and UI components from the public shadcn-compatible registry. Requires Node.js 22.20 or later and npm. Generated applications declare their own Node.js minimum and explicitly install shared MDX and Vite dependencies.

## Quick start

```sh
npx @moyarich/moyaforge-cli@latest init
npm --prefix moyaforge run dev
```

The application is isolated in `moyaforge/` with its own manifest and configuration. Existing Markdown and MDX in `docs/` are reused. Set `--app-dir .` for root placement, `--docs-dir` for custom content, `--no-starter-docs` to skip sample content and `--no-search` to opt out of SQLite.

Install additional editable components using:

```sh
npx @moyarich/moyaforge-cli@latest add code-block --cwd moyaforge
npx @moyarich/moyaforge-cli@latest add registry-routes --cwd moyaforge
```

Routing and hook items use `registry:lib`, `registry:hook` and `registry:file` conventions. Their source is installed under `src/routing/` and its required registry items are installed transitively. Generated starters import local routing source, not `@moyarich/moyaforge/headless` or `@moyarich/moyaforge/registry-routes`. The core and UI packages do not depend on one another; the starter does not require either as an npm dependency.

## Runnable lessons and diagrams

New sites include `PreviewCodeEditor`, its default JavaScript, TypeScript and Python runners, and `MermaidDiagram`. Write `:::preview-code-editor` directives and fenced Mermaid diagrams directly in Markdown or MDX. Existing sites need the updated MDX compiler, installed components and matching MDX provider and compiler mappings; see the [editor guide](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-ui/docs/01-components/225-preview-code-editor/page.mdx).

## Application composition

Generated applications supply route metadata and lazy loaders to local routing components, inject editor renderers into preview components, and provide documents to the optional SQLite search plugin. The six MoyaForge packages have independent published dependency requirements; the application installs only the integrations it uses.

## Starter dependency versions

The CLI build derives starter dependency ranges from the maintained playground manifest and the MoyaForge workspace package versions. The resulting dependency snapshot is included in the published CLI, so scaffolding does not need to fetch version metadata from GitHub or maintain a separate version list. Existing consumer dependency ranges remain unchanged.

## Choose a documentation directory

`docs/` is the default. Use `--docs-dir` to place pages elsewhere:

```sh
npx @moyarich/moyaforge-cli@latest init --template playground --docs-dir src/docs
```

Relative documentation paths resolve against the project directory (`--cwd`); absolute paths are also accepted, including directories outside the project. The generated registry uses the selected directory without changing documentation URLs.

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

The `aliases` object supports `components`, `ui`, `utils`, `hooks` and `styles`. The runner directory is automatically placed beside the configured UI directory. Paths are relative to your project; `@/` is shorthand for `src/`.

## Upgrading from 0.1.x

| Previous option               | Replacement                                                    |
| ----------------------------- | -------------------------------------------------------------- |
| `--directory`                 | `--path` (`-p`)                                                |
| Programmatic `directory`      | `path`                                                         |
| Configuration `directory`     | `aliases.ui`                                                   |
| Configuration `registry`      | `registries` (use `@moyaforge` for the default registry)       |
| `--template docs` or `hybrid` | `--template playground`                                        |
| `--mode source` or `package`  | Removed; starters use registry-installed routing and editable UI |

Update existing configuration files before using the new CLI.

## Documentation

See the [CLI documentation](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/page.mdx) for setup and command options.

- [Initialize and scaffold a project](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/10-init/page.mdx)
- [Install components](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/20-add/page.mdx)

## Release notes

See the [changelog](CHANGELOG.md) for CLI updates.

## Install with either CLI

MoyaForge does not depend on shadcn. The documentation site publishes self-contained registry items using the shadcn registry specification.

```sh
npx @moyarich/moyaforge-cli add registry-routes
# In a project already configured for shadcn:
npx shadcn@latest add https://moyarich.github.io/moyaforge/r/registry-routes.json
```

Both installers consume the same source and declared dependencies. Published items use explicit project-relative targets. MoyaForge's own installer remains available for plain Vite projects without shadcn configuration.
