import { routes } from "virtual:moyaforge-mdx/metadata";
import { sources } from "virtual:moyaforge-mdx/lazy-registry";
import { HashRouter, Navigate, useLocation } from "react-router-dom";
import { RegistryRoutes } from "./routing/RegistryRoutes.js";
import { Loading } from "./Loading.js";
import { PlaygroundShell } from "./PlaygroundShell.js";
import { PlaygroundMdxProvider } from "./mdx-provider.js";

function Pages() {
  const { pathname } = useLocation();
  if (pathname === "/") return <Navigate to="/docs" replace />;
  return (
    <RegistryRoutes
      routes={routes}
      sources={sources}
      fallback={<Loading label="Loading documentation…" />}
      notFound={<PlaygroundShell><h1>Page not found</h1></PlaygroundShell>}
      renderPage={(page, content) => (
        <PlaygroundShell page={page}>{content}</PlaygroundShell>
      )}
    />
  );
}

export function App() {
  return (
    <PlaygroundMdxProvider>
      <HashRouter><Pages /></HashRouter>
    </PlaygroundMdxProvider>
  );
}
