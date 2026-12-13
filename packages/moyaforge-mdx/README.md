# @moyarich/moyaforge-mdx

Compile Markdown and MDX, discover documentation pages, and generate navigation and tables of contents for your site. Use the compiler independently or integrate it with Vite.

## Installation

Requires Node.js 22.20 or later. Vite integrations must also satisfy the installed Vite version's engine requirements.

```sh
npm install @moyarich/moyaforge-mdx @mdx-js/rollup
```

Vite is not required for standalone Markdown and MDX processing. For Vite integration, install it in your application:

```sh
npm install -D vite@latest
```

Use a Vite version compatible with the package's declared peer dependency. Import Vite-specific APIs from the dedicated entry point:

```ts
import {
  createPreviewCodePlugin,
  createPreviewCodeRegistry,
  mdxRegistryPlugin,
} from "@moyarich/moyaforge-mdx/vite";
```

The published TypeScript declarations include JSDoc for compiler, discovery, diagnostics and preview APIs, providing parameter hints and usage guidance in editors such as VS Code.

## Configure MDX

```ts
import { createMdxOptions } from "@moyarich/moyaforge-mdx";
import mdx from "@mdx-js/rollup";
import remarkCodeGroup from "./remarkCodeGroup";
import rehypeShiki from "@shikijs/rehype";

const options = createMdxOptions({
  additionalRemarkPlugins: [remarkCodeGroup],
  additionalRehypePlugins: [rehypeShiki],
});
const plugin = mdx(options);
```

Shared defaults cover GFM, YAML frontmatter parsing in the compiler, heading slugs, and table-of-contents extraction/export. A compiled JavaScript `frontmatter` export is **opt-in**. Consumers supply optional compiler plugins and own application routing and rendering.

## HTML comments

Use ordinary HTML comments in Markdown or MDX to leave authoring notes or temporarily hide content:

```md
<!-- Author note: update this example later. -->

## Visible heading

<!--
## Hidden heading
-->
```

Comments are omitted from compiled content and heading outlines. Comments inside inline code or fenced code examples remain literal text.

## Directive component props

Map a directive to a React component once. New props require no compiler configuration change.

```ts
createMdxOptions({
  componentMappings: {
    card: { component: "Card", titleProp: "title" },
  },
});
```

```md
:::card[Example]{compact count=3 enabled=false variant="outline" options='json:{"gap":8}'}
Content
:::
```

The component receives compact=true, count=3, enabled=false, variant="outline", options={ gap: 8 }, and title="Example". Quoted values are strings unless explicitly prefixed with `json:`; unquoted booleans, null and finite numbers are typed. Bare names are true. The spaced form `::: card Example {compact}` also works. No prop allowlist is needed; legacy booleanProps configuration is accepted but unnecessary.

Use MDX JSX for callbacks, React elements, spreads and other executable expressions. Directive attributes are declarative data only. Compiler-owned preview references, generated source props and directive metadata retain their special meaning and validation. Duplicate prop names and unsafe structural or executable props are rejected.

## Runnable programs and Mermaid

Configure the compiler once and register `PreviewCodeEditor` and `MermaidDiagram` in the host MDX provider. The compiler does not import React UI or execute authored programs.

```ts
createMdxOptions({
  mermaid: true,
  componentMappings: {
    "preview-code-editor": {
      component: "PreviewCodeEditor",
      titleProp: "title",
      editableCode: true,
    },
  },
});
```

````md
:::preview-code-editor[Count]

```python
for i in range(3):
    print(i)
```

:::
````

Each fence needs a language. Optional `filename="example.py"` metadata names its editable tab; otherwise the compiler generates a name. Multiple fences run independently, not as a multi-file project. The host component chooses a runtime, and the compiler emits source as literal data. The `mermaid: true` option maps Mermaid fences to the host's diagram component before highlighting.

## React preview syntax

Select a named TSX fence with `preview="Example.tsx"`. The fence must default-export a React component. TypeScript, JSX and sibling named dependencies use the existing Vite compilation pipeline. Ordinary MDX continues to use JavaScript expressions.

## Build diagnostics

Content discovery reports malformed pages together, with authored filenames, line and column when available, and source excerpts. Builds still fail when errors are present. GitHub Actions receives escaped file annotations automatically; no workflow changes are required.

Use `collectDiagnostics: false` in the content registry configuration to stop after the first page error, or `githubActionsAnnotations: false` to disable annotations. Diagnostics are available independently of the build output:

```ts
import {
  discoverContent,
  MdxDiagnosticsError,
  formatJsonDiagnostics,
} from "@moyarich/moyaforge-mdx";

try {
  await discoverContent(registryConfig, projectRoot);
} catch (error) {
  if (error instanceof MdxDiagnosticsError) {
    console.error(formatJsonDiagnostics(error.diagnostics));
  }
  throw error;
}
```

A diagnostic includes a code, severity, processing phase, message and source location. Directive and component reference errors can also include the directive, attribute, expected syntax, correction hint and related source paths. Use `formatTerminalDiagnostic` for human-readable output and `formatGitHubActionsDiagnostic` for annotations. Individual compiler errors expose their structured diagnostic through `MdxDiagnosticError.diagnostic` and retain the original exception as their cause.

Source excerpts are bounded and intended for developer logs. Do not publish build logs containing private source material.

## Registry authoring and source discovery

The consuming application's `registry.config.ts` owns source roots and globs. Each source is ordinary content: docs, blogs, examples, and workspace packages follow the same `page.md`/`page.mdx` convention. By default (`pageFiles: "canonical"`), only `page.md` and `page.mdx` become pages. With `pageFiles: "all"`, every matching `.md`/`.mdx` file becomes a route, so exclude package and directory README files explicitly.

```ts
export default {
  toc: { placement: "right", minDepth: 2, maxDepth: 3 },
  sources: {
    docs: {
      base: "../../docs",
      include: ["**/*.{md,mdx}"],
      pageFiles: "all",
      exclude: ["**/{README,readme}.{md,mdx}"],
      navigation: { label: "Docs", order: 1 },
    },
    packages: {
      base: "../../packages",
      include: ["*/**/page.mdx"],
      navigation: { label: "Packages", order: 2 },
    },
  },
} as const;
```

Paths use numeric prefixes for ordering; these prefixes disappear from public routes. Markdown and MDX pages use YAML frontmatter to override `title`, `description`, `order`, `navigation`, `sidebar` and `toc`. Pages with `navigation: hidden` remain routable; `navigation: disabled` pages do not. Per-page `toc` overrides the project-wide default. Missing source directories produce an error; empty existing directories are valid.

## Optional Vite registry discovery

The `mdxRegistryPlugin` reads source rules from the consuming application's `registry.config.ts` and exposes three virtual modules:

- `virtual:moyaforge-mdx/registry` retains the existing eager `sources[name].pages` module map and `lazyPages` for compatibility.
- `virtual:moyaforge-mdx/lazy-registry` exports **only** `sources[name].lazyPages`. Its page values are functions returning dynamic `import()` promises, so importing the manifest does not itself statically import the compiled page modules.
- `virtual:moyaforge-mdx/metadata` exports page metadata, navigation, and heading records without importing page components.

```js
import { sources } from "virtual:moyaforge-mdx/lazy-registry";

const page = await sources.docs.lazyPages["01-getting-started/page.mdx"]();
// Render page.default using your application framework.
```

These modules use the same configured content roots and reload when content files are added or removed. The metadata module provides normalized page records, routes, navigation, and heading trees without loading page components. The eager registry remains an available public integration; use lazy loading when appropriate.

## Build-time page metadata

`discoverContent(registry, projectRoot)` reads authored YAML from `page.md` and `page.mdx`, validates the schema through the headless page registry and derives routable pages, visible navigation, titles and ordering without executing MDX.

When using `mdxRegistryPlugin`, applications can import the metadata-only virtual module:

```ts
import {
  sources,
  pages,
  routes,
  navigation,
} from "virtual:moyaforge-mdx/metadata";
```

These are plain JSON-compatible records with no React component imports. The existing `virtual:moyaforge-mdx/lazy-registry` supplies page loaders separately. Pages marked `navigation: disabled` appear in the complete `pages` inventory but are excluded from `routes` and `navigation`. Hidden pages remain routable but are not in navigation.

Metadata is authored once in YAML, not in `package.json` or a required MDX JavaScript export. Older integrations can explicitly enable compiled exports with `createMdxOptions({ exportFrontmatter: true })`; they are not required.

TypeScript projects opt into the virtual module declarations through the `@moyarich/moyaforge-mdx/virtual` types-only subpath. Add `"@moyarich/moyaforge-mdx/virtual"` to `compilerOptions.types` or reference it in `vite-env.d.ts`:

```ts
/// <reference types="vite/client" />
/// <reference types="@moyarich/moyaforge-mdx/virtual" />
```

The declarations ship with the npm package and do not depend on a monorepo-relative path or the Vite plugin entry point.

## Derived navigation tree

The headless `buildPageRegistry()` result provides `tree` alongside `navigation`, `routes`, and `byPath`. `buildNavigationTree()` groups pages by their normalized routes; missing directory landing pages become _virtual group nodes_ with no invented route. `flattenNavigation()` returns visible pages in nested, numeric-directory order, so previous/next links respect hierarchy instead of a global sort. Hidden pages remain routable but are not placed in menu groups; disabled pages are excluded from routes and navigation.

The metadata-only Vite module also exports `tree`. When a Markdown or MDX file changes, its YAML metadata is rediscovered during development.

## Canonical table of contents settings

The headless `resolveTocOptions(pageToc, projectToc)`, `filterTableOfContents(headings, pageToc, projectToc)`, and `getTableOfContents(headings, pageToc, projectToc)` functions use a single `toc` contract. Default display is right, headings at depths 2–3, and the label `On this page`. A page's explicit `toc: false` overrides project settings; `toc: true` restores the defaults. A TOC with no matching headings is not displayed.

Input heading trees use `{ id, value, depth, children? }`, with anchor IDs supplied by the existing rehype-slug/extract-toc pipeline, not regenerated by these helpers. Rendering and TOC placement remain the consuming UI's responsibility. Build-time heading extraction is already included in the metadata module.

## Build-time heading extraction

`extractPageHeadings(source, filename)` uses the existing remark/GFM → rehype-slug → rehype-extract-toc plugin stack, preserving duplicate heading IDs. `discoverContent()` now also returns `headings`, indexed by source name and relative filename. `virtual:moyaforge-mdx/metadata` exports this heading map without importing React page components. Consumers can pass these trees to `getTableOfContents()` for filtering and placement. The heading parser accepts Markdown and MDX syntax; dynamically rendered headings created inside React components are not discoverable at build time.

## Internal link validation

`validateInternalLinks(documents, registry, headings)` checks authored Markdown links against the normalized route inventory and extracted heading IDs. It returns structured diagnostics with source file, original href, and `missing-page`, `missing-anchor`, or `invalid-link` reason. Relative route URLs resolve from the page's canonical directory route. Relative Markdown source links resolve from the authored file location. External links, images, and fenced code are excluded. The helper is opt-in for consumers. Literal MDX anchor links are supported. Dynamic JSX expressions cannot be resolved statically.

## Validate links during checks

`checkContentLinks(registryConfig, appRoot)` scans registered pages and invokes `validateInternalLinks` against their normalized routes and extracted heading IDs. It returns diagnostic objects suitable for CI reporting. `formatLinkIssues()` renders them for logs. Run this helper from your own check script and exit with a nonzero status when diagnostics are returned. These checks cover Markdown links and literal MDX `<a href="...">` links, including anchor targets and disabled pages. External URLs and dynamic JSX `href` expressions are not validated.

## MDX-aware heading discovery

The build-time TOC extraction parser now accepts MDX ESM imports, JSX components, and expression nodes using `remark-mdx`. The same `rehype-slug` and TOC extraction plugins continue to assign heading IDs. This enables ordinary Markdown headings around MDX components to appear in metadata without evaluating components. Headings generated _at runtime by React components_ are not visible at build time; those require runtime instrumentation if they must appear in the TOC.

## Linked sidebar section headings

A source-root `page.mdx` can become its sidebar section’s clickable heading instead
of appearing as a separate Overview child. Configure its frontmatter:

```yaml
---
title: UI Components
icon: folder-open
sidebar:
  group: true
  collapsible: true
  defaultOpen: true
---
```

The heading opens the landing page; its adjacent disclosure button expands or
collapses the child navigation independently. The section heading uses `title`. `defaultOpen` defaults to
`true`, and `collapsible` defaults to `false`. Without `sidebar.group: true`, the
source configuration supplies the section heading and the landing page remains
an ordinary navigation item. Hidden or disabled pages cannot supply a linked
section heading. These options apply to source-root landing pages.

## Sidebar menu icons

Set `icon` to a Lucide kebab-case name on any page:

```yaml
---
title: Getting started
icon: book-open
---
```

The sidebar displays the icon before the page label. A promoted source landing
page uses the same icon beside its linked section heading. Icons load on demand;
unknown names display the text label without an icon. The headless MDX package
stores and validates the string without depending on Lucide or React. Omit `icon`
for a text-only item. Icons are decorative; links retain their accessible labels.

## Compiled frontmatter exports

Registry-based metadata discovery reads authored YAML from `page.md` and `page.mdx` at build time, without evaluating compiled components. `createMdxOptions()` does **not** generate a JavaScript `frontmatter` export by default. Older consumer integrations that explicitly import `page.frontmatter` can opt in with `createMdxOptions({ exportFrontmatter: true })` while migrating to `virtual:moyaforge-mdx/metadata`. This does not change the YAML syntax or normalized page registry.

## Optional static syntax highlighting

Static Markdown and MDX fenced code blocks can use [Shiki](https://shiki.style/) at **build time**. It is optional; MoyaForge does not require the Shiki package or ship a runtime highlighter.

Install `@shikijs/rehype` in the consuming application and pass its plugin to the shared compiler configuration:

```ts
import rehypeShiki from "@shikijs/rehype";
import { createMdxOptions } from "@moyarich/moyaforge-mdx";

const options = createMdxOptions({
  highlightingPlugin: [
    rehypeShiki,
    {
      themes: { light: "github-light", dark: "github-dark" },
    },
  ],
});
```

The Shiki rehype plugin runs after heading slugs and table-of-contents extraction, but before any additional host `additionalRehypePlugins`. It highlights **static** code blocks in the Markdown/MDX compile pipeline. Interactive editors, Monaco, terminal output, and runnable snippets should be rendered through their own MDX components rather than this static highlighter; avoid applying a second syntax highlighter to their output.

### Vite client types

Add `@moyarich/moyaforge-mdx/virtual` to the `compilerOptions.types` array
in your Vite app’s TypeScript config to load declarations for the virtual
registry and code preview modules.

```json
{
  "compilerOptions": {
    "types": ["vite/client", "@moyarich/moyaforge-mdx/virtual"]
  }
}
```

### Page title and URL identity

Declare a single `title` in page frontmatter. Page IDs and URL segments are generated from that title with `createPageId(title)`: lowercase, hyphenated, accent-normalized, and retaining non-Latin letters. Parent page titles determine ancestor segments; source landing pages retain their source route. Numeric filenames still determine order. Duplicate sibling URLs fail validation. Page `label` and `sidebar.label` overrides are no longer supported.

## Release notes

See the [changelog](CHANGELOG.md) for compiler and integration changes.
