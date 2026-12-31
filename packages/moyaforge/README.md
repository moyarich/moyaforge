# @moyarich/moyaforge

Framework-independent TypeScript utilities for MoyaForge documentation and content. This package does not require React, React DOM, React Router, Lucide or MoyaForge UI.

Use it for content descriptors, page metadata, navigation trees, configuration, route lookups and documentation link resolution. React routing, error boundaries and documentation components are installed as editable source through the MoyaForge CLI.

[Documentation](https://moyarich.github.io/moyaforge/) · [Changelog](CHANGELOG.md)

## Install utilities

```sh
npm install @moyarich/moyaforge
```

```ts
import {
  defineMoyaForgeConfig,
  createContentRouting,
  createMoyaForgeSource,
  resolveDocumentationHref,
} from "@moyarich/moyaforge";

const config = defineMoyaForgeConfig({
  mode: "docs",
  site: { title: "My documentation" },
});

const source = createMoyaForgeSource({
  docs: {
    dir: "docs",
    baseUrl: "/docs",
    modules: {
      "page.mdx": { frontmatter: { title: "Documentation" } },
    },
  },
});

console.log(source.getPage("/docs")?.title); // "Documentation"

// Pass MDX registry metadata to createContentRouting when available.
const routing = createContentRouting([]);
console.log(routing.firstContentRoute()); // null
```

The core uses structural content metadata and its own page ID utility. Neither MDX nor React is required.

## Install React routing into an application

In a React/Vite project configured with `@moyarich/moyaforge-mdx`:

```sh
npx @moyarich/moyaforge-cli@latest add registry-routes
```

The CLI installs editable `src/routing/` source, including `RegistryRoutes`, `RegistryRouteView`, `DocumentationLink`, the error boundary, the documentation hash hook and their helpers. It also installs the npm dependencies required by those source files. It does **not** install either `@moyarich/moyaforge` or `@moyarich/moyaforge-ui` as a dependency.

```tsx
import { routes } from "virtual:moyaforge-mdx/metadata";
import { sources } from "virtual:moyaforge-mdx/lazy-registry";
import { HashRouter } from "react-router-dom";
import { MDXProvider } from "@mdx-js/react";
import { RegistryRoutes } from "./routing/RegistryRoutes.js";
import { DocumentationLink } from "./routing/DocumentationLink.js";

export function App() {
  return (
    <HashRouter>
      <MDXProvider components={{ a: DocumentationLink }}>
        <RegistryRoutes routes={routes} sources={sources} showErrorDetails={import.meta.env.DEV} />
      </MDXProvider>
    </HashRouter>
  );
}
```

Install individual routing items with `add documentation-link`, `add use-documentation-hash`, `add content-routing` or `add headless-docs-routes`. Registry dependencies are resolved automatically. Visual components such as `documentation-site` are installed separately.

**Breaking change:** the former `@moyarich/moyaforge/headless` and `@moyarich/moyaforge/registry-routes` entry points have been removed. Replace those imports with installed source. The framework-independent helper functions remain exported from `@moyarich/moyaforge`.

## Further reading

- [CLI](../moyaforge-cli/README.md)
- [MoyaForge UI](../moyaforge-ui/README.md)
- [Routing guide](../../docs/01-routing/page.mdx)
- [Release notes](CHANGELOG.md)
