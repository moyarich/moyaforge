import type { ComponentType, ReactNode } from "react";

/** Structural source contract; the installed component has no core package dependency. */
export interface HeadlessDocsSource<Page extends { Component?: unknown }> {
  getPage(path: string): Page | undefined;
}

export interface HeadlessDocsRoutesProps<SourcePage extends { Component?: unknown }> {
  source: HeadlessDocsSource<SourcePage>;
  pathname: string;
  renderPage?: (page: SourcePage) => ReactNode;
  renderLayout?: (page: SourcePage, content: ReactNode) => ReactNode;
  notFound?: ReactNode;
}

/** Framework-only documentation route rendering; the host owns all page chrome. */
export function HeadlessDocsRoutes<SourcePage extends { Component?: unknown }>({
  source,
  pathname,
  renderPage,
  renderLayout,
  notFound = <p>Page not found.</p>,
}: HeadlessDocsRoutesProps<SourcePage>) {
  const path = "/" + pathname.split("/").filter(Boolean).join("/");
  const page = source.getPage(path);
  if (!page) return <>{notFound}</>;
  const Page = page.Component as ComponentType | undefined;
  const content = renderPage ? (
    renderPage(page)
  ) : Page ? (
    <Page />
  ) : (
    <p>This page has no rendered component.</p>
  );
  return <>{renderLayout ? renderLayout(page, content) : content}</>;
}
