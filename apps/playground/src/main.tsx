import React from "react";
import { createRoot } from "react-dom/client";
import { initializeMonacoVscodeRuntime } from "@moyarich/moyaforge-monaco/runtime/initializeMonacoVscodeRuntime";
import "@fontsource-variable/inter";
import "@moyarich/console/styles.css";
import "@moyarich/moyaforge-ui/styles.css";
import "./styles.css";
import { PlaygroundMdxProvider } from "./mdx-provider.tsx";
import { App } from "./App.tsx";

import "./utils/vite-preload-error.ts";

// Lazy-page failures that persist after a refresh are handled by RegistryRouteView.
const root = document.getElementById("root");
if (!root) throw new Error("Playground root element not found");
// Mirror UI source modules while preserving their relative import paths.
const uiSources = import.meta.glob<string>(
  "../../../packages/moyaforge-ui/src/**/*.{ts,tsx}",
  { eager: true, query: "?raw", import: "default" },
);
const declarationLibraries = Object.fromEntries(
  Object.entries(uiSources).map(([path, source]) => [
    path.replace(
      "../../../packages/moyaforge-ui/src/",
      "file:///moyaforge-ui/src/",
    ),
    source,
  ]),
);
await initializeMonacoVscodeRuntime({
  typescript: {
    compilerOptions: {
      paths: {
        "@/*": ["file:///moyaforge-ui/src/*"],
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
