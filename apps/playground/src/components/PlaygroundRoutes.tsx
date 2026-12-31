import { routes } from "virtual:moyaforge-mdx/metadata";
import { sources } from "virtual:moyaforge-mdx/lazy-registry";
import { Navigate, useLocation } from "react-router-dom";
import { RegistryRoutes } from "@moyarich/moyaforge-ui/routing/RegistryRoutes";
import { Loading } from "./Shell/Loading.tsx";
import { PlaygroundShell } from "./Shell/PlaygroundShell.tsx";

export function PlaygroundRoutes() {
  const { pathname } = useLocation();
  if (pathname === "/") return <Navigate to="/docs" replace />;
  return (
    <RegistryRoutes
      routes={routes}
      sources={sources}
      fallback={<Loading label="Loading documentation…" />}
      notFound={
        <PlaygroundShell>
          <h1>Page not found</h1>
        </PlaygroundShell>
      }
      renderPage={(page, content) => (
        <PlaygroundShell page={page}>{content}</PlaygroundShell>
      )}
    />
  );
}
