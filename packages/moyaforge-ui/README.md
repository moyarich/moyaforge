# @moyarich/moyaforge-ui

React components and styles for documentation sites and interactive examples. Use the package in your React application or install editable component source with the MoyaForge CLI.

[Browse live examples](https://moyarich.github.io/moyaforge/) · [Component documentation](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-ui/docs/page.mdx)

## Install the package

```sh
npm install @moyarich/moyaforge-ui
```

Import individual components and their styles using the package's component entry points. Node.js 22.20 or later and React 18 or newer are required. No other MoyaForge package is required. Supply editor implementations and routing data from your application.

## Install editable components

```sh
npx @moyarich/moyaforge-cli@latest init
npx @moyarich/moyaforge-cli@latest add code-block
```

The CLI copies component source, required styles and shared files into your project. Customize the installed files to suit your application. Existing modifications are preserved unless you pass `--overwrite`.

See the [CLI guide](https://github.com/moyarich/moyaforge/tree/main/packages/moyaforge-cli) for installation options and the component documentation for examples.

## Runnable code examples

Install `preview-code-editor` from the registry to get its default runners and import `PreviewCodeEditor` from `@/components/ui/PreviewCodeEditor`. Pass editable files with a name, language and source value. The active file selects JavaScript (QuickJS), TypeScript (Sucrase followed by QuickJS), or Python (Pyodide worker). TypeScript execution does not perform full type checking. Python requires access to its distribution and is for trusted programs, not untrusted code isolation.

For Markdown authoring and custom runtime registration, see the [PreviewCodeEditor guide](https://github.com/moyarich/moyaforge/blob/main/packages/moyaforge-ui/docs/01-components/225-preview-code-editor/page.mdx). The registry also offers `mermaid-diagram` for Mermaid diagrams.

## Editor and routing integration (0.5.0)

The editor panel owns file tabs, draft state and toolbar actions. Supply the editor through `renderEditor`:

```tsx
import { EditorPanel } from "@moyarich/moyaforge-ui/components/EditorPanel";

<EditorPanel
  files={[{ name: "example.ts", value: "const x = 1;" }]}
  renderEditor={({ activeFile, onFileChange, readOnly }) => (
    <textarea
      value={activeFile.value}
      readOnly={readOnly || activeFile.readOnly}
      onChange={(event) => onFileChange(activeFile.name, event.target.value)}
    />
  )}
/>
```

`PreviewCodeEditor` also accepts `renderEditor` and falls back to a native text editor. Monaco and TypeFox integrations are supplied by the host; install their runtime separately if needed. Existing editor panel consumers must migrate to the renderer callback.

`RegistryRoutes` requires `routes` and `sources` props. The host can obtain them from MDX virtual modules or supply its own metadata and lazy component loaders. See the [routing guide](../../docs/01-routing/page.mdx).

## Interactive graphs

JSXGraphBoard combines native JSXGraph rendering and geometry with a React toolbar, expression sidebar and educational tooltips. Configure the board with standard JSXGraph options and create native elements through `onBoardReady` or `useJSXGraphBoard()`.

```sh
npx @moyarich/moyaforge-cli@latest add jsxgraph-board
```

```tsx
import { GraphElement, JSXGraphBoard } from "@/components/ui/JSXGraphBoard";
import "katex/dist/katex.min.css";

export default function Example() {
  return (
    <JSXGraphBoard options={{ boundingbox: [-5, 10, 10, -5] }}>
      <GraphElement
        sidebar
        metadata={{ id: "square", label: "Quadratic", color: "#2563eb" }}
        create={(board) =>
          board.create("mfexpression", [{ expression: "x^2" }])
        }
      />
    </JSXGraphBoard>
  );
}
```

See the [JSXGraphBoard guide](docs/01-components/245-jsxgraph-board/page.mdx) for native geometry, controlled state, toolbar and sidebar customization, and styling.

## Upgrading to 0.3.0

Replace `defaultOutputOpen` with `showOutput` in `Preview`, `PreviewCode`, `PreviewCodeEditor` and `PreviewInteractive`. Output is collapsed by default; pass `showOutput={true}` to open it. Subsequent prop changes synchronize visibility, and `onOutputChange` reports user toggles. Live `PreviewCodeEditor` renderers receive a scoped console as their second argument; custom output renderers remain supported.

## Upgrading to 0.2.0

`PreviewCodeEditor` no longer renders a built-in Clear output button. For execution examples, provide your own clear control using the `clear` callback received by `renderOutput({ state, clear })`.

Vertical execution layouts keep the editor and output visible in a resizable workspace. Override `--mf-preview-code-editor-workspace-height` to customize its height.

For Monaco editor integrations, use `@moyarich/moyaforge-monaco` 0.1.1 or a compatible later version.

## Release notes

See the [changelog](CHANGELOG.md) for component and style updates.
