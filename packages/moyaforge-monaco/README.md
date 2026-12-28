# @moyarich/moyaforge-monaco

Headless Monaco React and TypeFox editor runtimes, with models and application-level worker integration. Reusable tabs, toolbar, breadcrumbs and actions live in `@moyarich/moyaforge-ui`.

## Installation

```sh
npm install @moyarich/moyaforge-monaco
```

Requires Node.js 22.20 or later and React 18 or later. For standalone React Monaco, use Monaco Editor 0.58 or newer. Existing integrations using Monaco 0.52 must update to a compatible version.

Choose React Monaco for a standalone editor or TypeFox for VS Code service integration. Install the optional peer dependencies required by your chosen runtime.

## Package entry points

| Import suffix                             | Purpose                                                        |
| ----------------------------------------- | -------------------------------------------------------------- |
| `/components/MonacoEditorReact`           | Headless React Monaco editor                                   |
| `/components/MonacoEditorTypeFox`         | Headless TypeFox editor backed by VS Code services             |
| `/styles.css`                             | Combined Monaco component styles                               |
| `/workers/configureReactWorkers`          | Standalone React Monaco worker setup                           |
| `/workers/configureTypeFoxWorkers`        | Standalone TypeFox worker setup                                |
| `/workers/createMonacoVscodeWorkerConfig` | Lazy worker loaders for host-managed registration              |
| `/runtime/initializeMonacoVscodeRuntime`  | Shared VS Code-compatible runtime for React Monaco and TypeFox |
| `/vite/monacoReactTypesPlugin`            | Vite plugin that supplies React declarations to the editor     |
| `/vite/react-types`                       | Type declaration for the Vite virtual module                   |

## Application setup

Pick the startup function for the editors your app mounts. Call it once at
application startup, before rendering. Install the optional peers for that
setup and configure the [Vite plugin](#vite).

| Editors           | Monaco runtime                                            | Startup function                        |
| ----------------- | --------------------------------------------------------- | --------------------------------------- |
| React Monaco only | Microsoft's `monaco-editor`                               | `configureReactWorkers()`               |
| TypeFox only      | `@codingame/monaco-vscode-editor-api`                     | `configureTypeFoxWorkers()`             |
| Both              | One shared `@codingame/monaco-vscode-editor-api` instance | `await initializeMonacoVscodeRuntime()` |

Microsoft's package provides a standalone browser editor with models and
language workers. CodinGame's compatible editor API can integrate with VS Code
services such as workspace files, TextMate grammars, and a web extension host.
[Microsoft Monaco Editor](https://github.com/microsoft/monaco-editor) · [CodinGame setup guide](https://github.com/CodinGame/monaco-vscode-api/wiki/Getting-started-guide)

### React Monaco only

```ts
import { configureReactWorkers } from "@moyarich/moyaforge-monaco/workers/configureReactWorkers";

configureReactWorkers();
```

### TypeFox only

```ts
import { configureTypeFoxWorkers } from "@moyarich/moyaforge-monaco/workers/configureTypeFoxWorkers";

configureTypeFoxWorkers();
```

### Both editor integrations

```tsx
import { createRoot } from "react-dom/client";
import { initializeMonacoVscodeRuntime } from "@moyarich/moyaforge-monaco/runtime/initializeMonacoVscodeRuntime";
import { App } from "./App.js";

await initializeMonacoVscodeRuntime();

createRoot(document.getElementById("root")!).render(<App />);
```

The shared initializer installs
one VS Code-compatible worker factory, points `@monaco-editor/react` at the
same Monaco instance used by TypeFox, and starts VS Code services. It caches
the initialization promise. Call only this initializer when mounting both
editors.

## Custom workers

React Monaco accepts the native `monaco.Environment` configuration. A host-provided `getWorker` or `getWorkerUrl` takes precedence over the built-in factory.

```ts
import {
  configureReactWorkers,
  getDefaultReactWorker,
} from "@moyarich/moyaforge-monaco/workers/configureReactWorkers";
import CustomWorker from "./custom.worker?worker";

configureReactWorkers({
  getWorker(moduleId, label) {
    if (label === "custom") return new CustomWorker();
    return getDefaultReactWorker(moduleId, label);
  },
});
```

TypeFox and the shared runtime accept the native `WorkerFactoryConfig` from `monaco-languageclient/workerFactory`. Additional `workerLoaders` extend the defaults, and matching labels override them.

```ts
import { Worker } from "monaco-languageclient/workerFactory";
import { configureTypeFoxWorkers } from "@moyarich/moyaforge-monaco/workers/configureTypeFoxWorkers";
import CustomWorkerUrl from "./custom.worker.ts?worker&url";

configureTypeFoxWorkers({
  workerLoaders: {
    custom: () =>
      new Worker(new URL(CustomWorkerUrl, import.meta.url), { type: "module" }),
  },
});
```

For both editors, pass `workerLoaders` to `initializeMonacoVscodeRuntime()`. Custom workers must implement the protocol expected by the requesting language service.

For a host that manages worker registration itself, import `createMonacoVscodeWorkerConfig(config)` from `@moyarich/moyaforge-monaco/workers/createMonacoVscodeWorkerConfig`. It returns the merged worker configuration without registering workers or changing TypeScript defaults.

## TypeScript options

All three startup functions accept a `typescript` object. Use `compilerOptions`
to override compiler defaults and `declarationLibraries` to add declarations
keyed by virtual file URI. Compiler `paths` merge by module name, and declaration
libraries merge by URI. Your entries win when a key matches a built-in entry.

```ts
configureReactWorkers({
  typescript: {
    compilerOptions: { strict: true },
    declarationLibraries: {
      "file:///types/app.d.ts": "declare const appVersion: string;",
    },
  },
});
```

## Vite

Add the plugin to your Vite config alongside your existing plugins. Pass the
project directory so it can resolve React, React DOM, and `csstype` declarations.

```ts
import { defineConfig } from "vite";
import { monacoReactTypesPlugin } from "@moyarich/moyaforge-monaco/vite/monacoReactTypesPlugin";

export default defineConfig({
  plugins: [monacoReactTypesPlugin(import.meta.dirname)],
});
```

Add `@moyarich/moyaforge-monaco/vite/react-types` to `compilerOptions.types` in
your TypeScript configuration. The plugin supplies the virtual module
`virtual:moyaforge-monaco/react-types` used by the startup functions.

## Components

```tsx
import { MonacoEditorReact } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { MonacoEditorTypeFox } from "@moyarich/moyaforge-monaco/components/MonacoEditorTypeFox";
```

These components render editor content only; they do not provide tabs, a toolbar, Save or Copy controls. Mount them inside a CLI-installed `EditorPanel`, or use the ready-to-compose `MonacoEditorPanel` and `TypeFoxEditorPanel` registry components. File selection is controlled with `activeFile`; external updates arrive through the `files` prop and edits through `onFileChange`.

For example:

```sh
npx @moyarich/moyaforge-cli@latest add monaco-editor-panel
```

```tsx
import { MonacoEditorPanel } from "@/components/ui/MonacoEditorPanel";

<MonacoEditorPanel
  files={files}
  onFileChange={(name, value) =>
    setFiles((current) =>
      current.map((file) => (file.name === name ? { ...file, value } : file)),
    )
  }
  height={320}
  showBreadcrumbs
/>;
```

## Styling and native options

The React and TypeFox panels import Monaco styles automatically. `PreviewCodeEditor`
gets the same styles through `MonacoEditorPanel`. Browser imports of the standalone
editor components also include their styles. Keep worker setup in your application
entry point.

Both editor integrations accept native Monaco options. Use `theme` to select a
registered Monaco theme and `options` to customize editor typography, minimap,
padding, and other editor behavior. Floating menus use document theme scope by
default; hosts can opt into Shadow DOM with `options.useShadowDOM`.

Set the following public CSS properties on an ancestor of the editor to customize
overlay typography, the loading indicator and file-session layout. Private
`--_mr-monaco-*` properties are implementation details.

| Public property                     | Default                               |
| ----------------------------------- | ------------------------------------- |
| `--mr-monaco-menu-font`             | `12px/normal system-ui, sans-serif`   |
| `--mr-monaco-hover-font`            | `400 13px/1.5 system-ui, sans-serif`  |
| `--mr-monaco-widget-radius`         | `6px`                                 |
| `--mr-monaco-loading-gap`           | `0.625rem`                            |
| `--mr-monaco-loading-padding`       | `2rem`                                |
| `--mr-monaco-loading-font`          | `0.8125rem/1.5 system-ui, sans-serif` |
| `--mr-monaco-loading-color`         | `inherit`                             |
| `--mr-monaco-loading-background`    | `transparent`                         |
| `--mr-monaco-loading-spin-duration` | `1s`                                  |
| `--mr-monaco-session-width`         | `100%`                                |
| `--mr-monaco-session-min-width`     | `0`                                   |

```css
.custom-editor {
  --mr-monaco-loading-padding: 1rem;
  --mr-monaco-loading-gap: 0.5rem;
  --mr-monaco-loading-color: #64748b;
}
```

The loading animation respects reduced-motion preferences. Use Monaco's native
theme colors (such as `menu.background`, `menu.foreground` and `menu.border`)
for editor context menus rather than styling workspace-specific selectors.

## Release notes

See the [changelog](CHANGELOG.md) for editor runtime and worker updates.

## Source annotations

`createSourceDecorations` converts one-based source ranges into native Monaco file decorations. Pass the result to a Monaco file session's decorations input or select the current file and pass its decorations to the editor. Native decoration options allow hover messages, glyph margins, injected text and tracked-range stickiness. CodeLens and hover providers can be registered using Monaco's language APIs in the editor mount callback; dispose registrations when no longer needed. The helper does not implement a debugger. External DAP clients should normalize source paths and coordinates before supplying ranges.

```ts
import { createSourceDecorations } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
const decorations = createSourceDecorations([
  {
    ranges: [{ file: "Solution.py", startLine: 3, endLine: 3 }],
    options: { hoverMessage: { value: "Current operation" } },
  },
]);
```
