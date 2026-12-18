import React from "react";
import { createRoot } from "react-dom/client";
import { initializeMonacoVscodeRuntime } from "@moyarich/moyaforge-monaco/runtime/initializeMonacoVscodeRuntime";
import "@fontsource-variable/inter";
import "@moyarich/console/styles.css";
import "./styles.css";
import { PlaygroundMdxProvider } from "./mdx-provider.tsx";
import { App } from "./App.tsx";

import "./utils/vite-preload-error.ts";

// Lazy-page failures that persist after a refresh are handled by RegistryRouteView.
const root = document.getElementById("root");
if (!root) throw new Error("Playground root element not found");
// Mirror the graph source modules into Monaco's virtual filesystem so the
// editable documentation uses the real component types, not ambient stubs.
const graphSources = import.meta.glob<string>(
  "../../../packages/moyaforge-ui/src/components/JSXGraphBoard/*.{ts,tsx}",
  { eager: true, query: "?raw", import: "default" },
);
const declarationLibraries = Object.fromEntries(
  Object.entries(graphSources).map(([path, source]) => [
    `file:///moyaforge-ui/src/components/JSXGraphBoard/${path.split("/").pop()}`,
    source,
  ]),
);
await initializeMonacoVscodeRuntime({
  typescript: {
    compilerOptions: {
      paths: {
        "@/components/*": ["file:///moyaforge-ui/src/components/*/index.ts"],
      },
    },
    declarationLibraries,
  },
});

createRoot(root).render(
  <React.StrictMode>
    <PlaygroundMdxProvider>
      <App />
    </PlaygroundMdxProvider>
  </React.StrictMode>,
);
