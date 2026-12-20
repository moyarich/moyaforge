import { useMemo, type PropsWithChildren } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import type { RegistryPage } from "@moyarich/moyaforge-mdx";
import { buildDocumentationGroups } from "@moyarich/moyaforge-mdx/navigation";
import { getTableOfContents } from "@moyarich/moyaforge-mdx/toc";
import { routes, headings } from "virtual:moyaforge-mdx/metadata";
import { DocumentationSite } from "@/ui/Layout/DocumentationSite/index.js";
import { Sidebar } from "@/ui/Sidebar/index.js";
import { DocOutline, DocOutlineShell } from "@/ui/DocOutline/index.js";
import registry from "../registry.config.js";
import { SearchAdapter } from "./SearchAdapter.js";

export function PlaygroundShell({
  page,
  children,
}: PropsWithChildren<{ page?: RegistryPage }>) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const groups = useMemo(() => buildDocumentationGroups(routes, registry.sources), []);
  const toc = page
    ? getTableOfContents(headings[`${page.source}/${page.file}`] ?? [], page.toc)
    : null;
  return (
    <DocumentationSite
      title="My Playground"
      pages={routes}
      currentPath={page?.path}
      onNavigate={navigate}
      onSearch={SearchAdapter}
      sidebar={<Sidebar as="aside" variant="documentation"><Sidebar.ScrollArea><Sidebar.Navigation groups={groups} /></Sidebar.ScrollArea></Sidebar>}
      outline={page && toc && toc.options.placement !== "none" ? (
        <DocOutlineShell>
          <DocOutline
            key={page.path}
            headings={toc.headings}
            title={toc.options.label}
            collapsible={toc.options.collapsible}
            defaultOpen={toc.options.defaultOpen}
            renderLink={(item, active) => (
              <a href={`#${pathname}#${encodeURIComponent(item.id)}`}
                aria-current={active ? "location" : undefined}>{item.label}</a>
            )}
          />
        </DocOutlineShell>
      ) : null}
    >
      {children}
    </DocumentationSite>
  );
}
