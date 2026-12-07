# @moyarich/moyaforge

Add Markdown and MDX documentation to a React application without replacing your existing router, layout or design system.

MoyaForge connects discovered documentation pages to React Router, loads articles on demand, resolves documentation links and provides page metadata for your own navigation and search UI.

[Live documentation](https://moyarich.github.io/moyaforge/) · [Routing guide](https://moyarich.github.io/moyaforge/#/docs/routing-and-navigation) · [Changelog](CHANGELOG.md)

## When to use this package

- Add a documentation section to an existing React application.
- Build a custom documentation layout with your own navigation and branding.
- Load Markdown and MDX pages without writing a separate route for every article.

Want a complete starter site instead? Use the [MoyaForge CLI](https://github.com/moyarich/moyaforge/tree/main/packages/moyaforge-cli).

## Installation

In an existing React and Vite application, install:

```sh
npm install @moyarich/moyaforge @moyarich/moyaforge-mdx @mdx-js/react react-router-dom@7
npm install -D @mdx-js/rollup
```

Requires Node.js 22.20 or later, React and React DOM 18+, React Router 7.18.4 or a compatible 7.x version, and Vite 8 for the registry integration. MoyaForge MDX is a required peer dependency shared with the consuming application. Choose an MDX release compatible with your Node.js runtime; compatible updates within the declared peer range do not require a new framework release.

## Add documentation to your app

### 1. Create a documentation page

Create docs/page.mdx:

```mdx
---
title: Documentation
---

# Documentation

Welcome to the guide.

[Installation](/docs/installation)
```

Create docs/01-installation/page.mdx:

```mdx
---
title: Installation
---

# Installation

Install the package and start building.

[Back to documentation](/docs)
```

The source name supplies the /docs prefix. Child page titles determine their URL segments.

### 2. Register your content

Create registry.config.ts in the project root:

```ts
import type { RegistryConfiguration } from "@moyarich/moyaforge-mdx/vite";

export default {
  sources: {
    docs: {
      base: "./docs",
      include: ["**/page.{md,mdx}"],
      navigation: { label: "Documentation" },
    },
  },
} satisfies RegistryConfiguration;
```

Update vite.config.ts to discover and compile the pages. Keep any other plugins or settings your application needs.

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import mdx from "@mdx-js/rollup";
import { createMdxOptions } from "@moyarich/moyaforge-mdx";
import { mdxRegistryPlugin } from "@moyarich/moyaforge-mdx/vite";
import registry from "./registry.config";

export default defineConfig({
  plugins: [
    mdxRegistryPlugin({ registry, root: import.meta.dirname }),
    { ...mdx(createMdxOptions()), enforce: "pre" },
    react({ include: /\.(?:js|jsx|md|mdx|ts|tsx)$/ }),
  ],
});
```

For TypeScript, add these declarations to src/vite-env.d.ts:

```ts
/// <reference types="vite/client" />
/// <reference types="@moyarich/moyaforge-mdx/virtual" />
```

### 3. Connect your router

In src/App.tsx:

```tsx
import { MDXProvider } from "@mdx-js/react";
import { HashRouter, Link, Route, Routes } from "react-router-dom";
import { DocumentationLink } from "@moyarich/moyaforge/headless";
import { RegistryRoutes } from "@moyarich/moyaforge/registry-routes";

export default function App() {
  return (
    <HashRouter>
      <nav>
        <Link to="/">Home</Link> <Link to="/docs">Documentation</Link>
      </nav>

      <Routes>
        <Route path="/" element={<h1>My application</h1>} />
        <Route
          path="/docs/*"
          element={
            <MDXProvider components={{ a: DocumentationLink }}>
              <RegistryRoutes />
            </MDXProvider>
          }
        />
      </Routes>
    </HashRouter>
  );
}
```

If your application already has a router, add only the documentation route. Do not mount another router inside it. Use BrowserRouter instead of HashRouter when your hosting serves the app at every route URL.

Start your existing Vite development server and visit /#/docs with the example above. MoyaForge loads the matching article and handles internal MDX links. Add more page files without editing the route configuration.

## Customize the documentation layout

RegistryRoutes accepts a renderPage callback with the matched page metadata and rendered article. Use it to wrap articles in your own layout:

```tsx
<RegistryRoutes
  fallback={<p>Loading documentation…</p>}
  notFound={<p>Documentation page not found.</p>}
  renderPage={(page, content) => <main aria-label={page.title}>{content}</main>}
/>
```

Page-load errors have a built-in reload view. The package does not impose a CSS theme or supply a sidebar; your application controls the surrounding UI.

## Build navigation from your pages

The MDX registry exposes metadata without importing the article components. For example, render links to visible pages in your documentation layout:

```tsx
import { Link } from "react-router-dom";
import { navigation } from "virtual:moyaforge-mdx/metadata";

export function DocsNavigation() {
  return (
    <nav aria-label="Documentation">
      {navigation.map((page) => (
        <div key={page.path}>
          <Link to={page.path}>{page.title}</Link>
        </div>
      ))}
    </nav>
  );
}
```

Use the tree export for nested navigation and headings for page outlines. Pages marked navigation: hidden remain accessible by URL; navigation: disabled removes them from routing.

## Connect search results

If you have a search index that returns source-relative document keys, resolve them to documentation pages:

```ts
import { createContentRouting } from "@moyarich/moyaforge/headless";
import { routes } from "virtual:moyaforge-mdx/metadata";

const routing = createContentRouting(routes);
const results = routing.searchResultPages(["docs/01-installation/page.mdx"]);
// Use each result's title and path to render a search result link.
```

Use [moyaforge-search-sqlite](https://github.com/moyarich/moyaforge/tree/main/packages/moyaforge-search-sqlite) to generate and query a documentation search index, or connect your own search provider.

## Choose an integration

| API                   | Use it when                                                                        |
| --------------------- | ---------------------------------------------------------------------------------- |
| RegistryRoutes        | You use the Vite MDX registry and want automatic article routing.                  |
| RegistryRouteView     | You supply your own registry metadata and lazy page loaders.                       |
| HeadlessDocsRoutes    | You already have a MoyaForgeSource and supply the current pathname yourself.       |
| DocumentationLink     | You want known MDX links to use React Router, with native anchors for other links. |
| createContentRouting  | You need route lookup, a first content route or search result mapping.             |
| defineMoyaForgeConfig | You want typed site settings and default directory names for your own integration. |

Import RegistryRoutes from @moyarich/moyaforge/registry-routes, the documentation link and route lookup helpers from @moyarich/moyaforge/headless, and the other route components and configuration helper from @moyarich/moyaforge.

## Add more capabilities

- [MoyaForge UI](https://github.com/moyarich/moyaforge/tree/main/packages/moyaforge-ui) — ready-made layouts, navigation, code blocks and interactive components.
- [MoyaForge MDX](https://github.com/moyarich/moyaforge/tree/main/packages/moyaforge-mdx) — compilation options, directives, discovery and metadata.
- [MoyaForge Monaco](https://github.com/moyarich/moyaforge/tree/main/packages/moyaforge-monaco) — optional embedded code editors.

## Further reading

- [Routing and navigation](https://moyarich.github.io/moyaforge/#/docs/routing-and-navigation)
- [Markdown and MDX](https://moyarich.github.io/moyaforge/#/docs/mdx/markdown-and-mdx)
- [Component gallery](https://moyarich.github.io/moyaforge/#/ui)
- [Release notes](CHANGELOG.md)

MIT license.
