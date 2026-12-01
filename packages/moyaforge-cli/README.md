# @moyarich/moyaforge-cli

The MoyaForge CLI creates React/Vite/MDX documentation sites and installs editable UI components from the public component registry. Requires Node.js 24.11+ and npm.

## Quick start

```sh
npx @moyarich/moyaforge-cli@latest init --template docs
npm run dev
```

Use `init --template playground --search` to scaffold a standalone registry-based playground with interactive examples. Its UI components are sourced through the same registry as `moyaforge add`.

Use `init --template docs --search` for SQLite-backed documentation search, `init --template hybrid` for an additional playground route, or `init --template existing` to keep an existing React app's entry and scripts separate.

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

## Choose a documentation directory

`docs/` is the default. Use `--docs-dir` to place pages elsewhere:

```sh
npx @moyarich/moyaforge-cli@latest init --template playground --search --docs-dir src/docs
```

Relative paths resolve against the project directory (`--cwd`); absolute paths are also accepted, including directories outside the project. The generated registry uses the selected directory without changing documentation URLs.

## Import generated components

The generated Vite and TypeScript configs resolve `@/` to your project's
`src/` directory. With the default component destination, use imports such as
`import { PreviewCode } from "@/components/ui/PreviewCode";`.

## Documentation

See the [CLI documentation](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/page.mdx) for setup and command options.

- [Initialize and scaffold a project](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/10-init/page.mdx)
- [Install components](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-cli/docs/20-add/page.mdx)

## Release notes

See the [changelog](CHANGELOG.md) for CLI updates.
