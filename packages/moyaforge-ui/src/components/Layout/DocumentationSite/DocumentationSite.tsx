import "./DocumentationSite.css";
import { Maximize2, Minimize2, PanelLeft } from "lucide-react";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "../../ResizablePanel/index.js";
import { DocumentationSearch } from "../../Search/DocumentationSearch.js";
import { Sidebar } from "../../Sidebar/index.js";
import { useEffect, useId, useState, type ReactNode } from "react";
import type {
  DocumentationSitePage,
  DocumentationSiteProps,
} from "./DocumentationSite.types.js";
import {
  getDocumentationNavigation,
  getRepositoryEditUrl,
} from "./documentation-site-utils.js";
import { useMobileNavigation } from "./use-mobile-navigation.js";

const defaultSearchShortcut = {
  hotkey: ["meta+k", "ctrl+k"],
  kbd: "⌘ K",
} as const;

/** Standalone documentation chrome. Routing, page discovery and search are provided by the consumer. */
export function DocumentationSite({
  title,
  children,
  repository,
  repositoryBranch = "main",
  pages = [],
  currentPath,
  breadcrumbs,
  sidebar,
  sidebarHeader,
  sidebarFooter,
  sidebarLabel,
  sidebarVersion,
  outline,
  outlineHeader,
  outlineFooter,
  onSearch,
  searchShortcut = defaultSearchShortcut,
  onNavigate,
}: DocumentationSiteProps) {
  const layoutId = useId();
  const [navigationSize, setNavigationSize] = useState(50);
  useEffect(() => {
    const update = () =>
      setNavigationSize(Math.min(75, (280 / window.innerWidth) * 100));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const [fullscreen, setFullscreen] = useState(false);
  const { menu, setMenu, menuButton, closeMenu, closeAfterNavigation } =
    useMobileNavigation(currentPath, fullscreen);
  const [appearance, setAppearance] = useState<boolean | null>(null);
  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !menu) setFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen, menu]);
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => {
    if (appearance !== null || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [appearance]);
  const dark = appearance ?? systemDark;
  const {
    visiblePages,
    current,
    previous,
    next,
    breadcrumbs: defaultBreadcrumbs,
  } = getDocumentationNavigation(pages, currentPath);
  const breadcrumbItems = breadcrumbs ?? defaultBreadcrumbs;
  const contributeHref = getRepositoryEditUrl(
    repository,
    repositoryBranch,
    current?.sourcePath,
  );
  const navigate = (path: string) => {
    setMenu(false);
    onNavigate?.(path);
  };
  const link = (
    page: Pick<DocumentationSitePage, "path">,
    children: ReactNode,
  ) => (
    <a
      className="mf-docs-focus-ring"
      href={page.path}
      aria-current={page.path === currentPath ? "page" : undefined}
      onClick={(event) => {
        if (
          onNavigate &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          event.button === 0
        ) {
          event.preventDefault();
          navigate(page.path);
        }
      }}
    >
      {children}
    </a>
  );
  const sidebarContent =
    sidebar !== undefined ? (
      sidebar
    ) : (
      <Sidebar as="aside" variant="documentation">
        {sidebarHeader !== undefined ? (
          sidebarHeader
        ) : sidebarLabel != null || sidebarVersion != null ? (
          <Sidebar.Header>
            <div className="mf-version">
              {sidebarLabel}
              {sidebarVersion != null && <span>{sidebarVersion}</span>}
            </div>
          </Sidebar.Header>
        ) : null}
        <Sidebar.ScrollArea>
          <nav aria-label="Documentation navigation">
            <ul>
              {visiblePages.map((page) => (
                <li key={page.path}>{link(page, page.title)}</li>
              ))}
            </ul>
          </nav>
        </Sidebar.ScrollArea>
        {sidebarFooter != null && (
          <Sidebar.Footer>{sidebarFooter}</Sidebar.Footer>
        )}
      </Sidebar>
    );
  return (
    <div className={`mf-docs${dark ? " mf-docs-dark" : ""}${fullscreen ? " mf-docs-fullscreen" : ""}`}>
      <a className="mf-skip mf-docs-focus-ring" href="#main">
        Skip to content
      </a>
      <header className="mf-header" inert={menu}>
        <button
          type="button"
          ref={menuButton}
          className="mf-menu"
          onClick={() => setMenu((value) => !value)}
          aria-expanded={menu}
          aria-label={menu ? "Close navigation" : "Open navigation"}
          title={menu ? "Close navigation" : "Open navigation"}
        >
          <PanelLeft aria-hidden="true" focusable="false" />
        </button>
        <div className="mf-brand">
          {visiblePages[0] ? link(visiblePages[0], title) : title}
        </div>
        {onSearch && (
          <DocumentationSearch
            key={currentPath}
            search={onSearch}
            onNavigate={onNavigate ? navigate : undefined}
            {...searchShortcut}
          />
        )}
        <nav aria-label="Main navigation">
          <button
            type="button"
            className="mf-docs-focus-ring mf-docs-fullscreen-toggle"
            onClick={() => {
              setMenu(false);
              setFullscreen((value) => !value);
            }}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            title={fullscreen ? "Exit full screen (Esc)" : "Full screen"}
            aria-pressed={fullscreen}
          >
            {fullscreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
          </button>
          {visiblePages[0] ? link(visiblePages[0], "Guide") : null}
          {repository ? (
            <a className="mf-docs-focus-ring" href={repository}>
              GitHub ↗
            </a>
          ) : null}
          <button
            type="button"
            className="mf-docs-focus-ring"
            onClick={() => setAppearance(!dark)}
            aria-label="Toggle appearance"
          >
            {dark ? "☀" : "☾"}
          </button>
        </nav>
      </header>
      {menu && (
        <button
          type="button"
          className="mf-sidebar-backdrop"
          aria-label="Close navigation"
          tabIndex={-1}
          onClick={() => {
            setMenu(false);
            menuButton.current?.focus();
          }}
        />
      )}
      {sidebar !== null && (
        <ResizablePanelGroup className="mf-mobile-navigation" hidden={!menu}>
          <ResizablePanel
            defaultSize={navigationSize}
            minSize={Math.min(20, navigationSize)}
            maxSize={95}
            className="mf-mobile-sidebar-panel"
            onClickCapture={closeAfterNavigation}
          >
            <div className="mf-mobile-navigation-header">
              <span className="mf-brand">{title}</span>
              <button
                type="button"
                className="mf-menu"
                onClick={closeMenu}
                aria-label="Close navigation"
                title="Close navigation"
                aria-expanded={menu}
              >
                <PanelLeft aria-hidden="true" focusable="false" />
              </button>
            </div>
            {sidebarContent}
          </ResizablePanel>
          <ResizableHandle
            aria-label="Resize mobile navigation"
            className="mf-mobile-sidebar-handle"
          />
          <ResizablePanel
            defaultSize={100 - navigationSize}
            minSize={5}
            className="mf-mobile-dismiss-panel"
          >
            <button
              type="button"
              aria-label="Close navigation"
              tabIndex={-1}
              onClick={closeMenu}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      )}
      <ResizablePanelGroup
        className={[
          "mf-docs-grid",
          "mf-docs-resizable",
          menu && "is-menu-open",
          sidebar === null && "mf-no-sidebar",
          outline === null && "mf-no-outline",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {sidebar !== null && (
          <>
            <ResizablePanel
              id={`${layoutId}-sidebar`}
              defaultSize={22}
              minSize={14}
              maxSize={40}
              className="mf-docs-sidebar-panel"
              onClickCapture={closeAfterNavigation}
            >
              {sidebarContent}
            </ResizablePanel>
            <ResizableHandle
              className="mf-docs-sidebar-handle"
              aria-label="Resize documentation sidebar"
            />
          </>
        )}
        <ResizablePanel
          id={`${layoutId}-content`}
          defaultSize={sidebar === null ? 100 : 78}
          minSize={60}
          className="mf-docs-content-panel"
          inert={menu}
        >
          <div className="mf-docs-content-grid">
            <main id="main" className="mf-article" tabIndex={-1}>
              {breadcrumbItems.length > 0 && (
                <nav className="mf-breadcrumb" aria-label="Breadcrumb">
                  <ol>
                    {breadcrumbItems.map((item, index) => (
                      <li key={item.path}>
                        {index > 0 && (
                          <span
                            className="mf-breadcrumb-separator"
                            aria-hidden="true"
                          >
                            /
                          </span>
                        )}
                        {index === breadcrumbItems.length - 1 ? (
                          <span aria-current="page">{item.title}</span>
                        ) : (
                          link(item, item.title)
                        )}
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
              {children}
              <footer className="mf-page-footer">
                {repository ? (
                  <a
                    className="mf-docs-focus-ring"
                    href={contributeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Contribute on GitHub ↗
                  </a>
                ) : null}
                <div>
                  {previous
                    ? link(previous, <>Previous page ← {previous.title}</>)
                    : null}
                  {next ? link(next, <>Next page → {next.title}</>) : null}
                </div>
              </footer>
            </main>
            {outline !== undefined ? (
              outline
            ) : (
              <aside className="mf-outline">
                {outlineHeader}
                {outlineFooter}
              </aside>
            )}
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
