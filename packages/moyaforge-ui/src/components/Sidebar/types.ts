/** Minimal navigation data consumed by the installable sidebar. */
export interface SidebarNavigationNode {
  path: string;
  page?: {
    path: string;
    title: string;
    icon?: string;
  };
  children: SidebarNavigationNode[];
}

/** A simple navigation link for a flat page list. */
export interface SourcePage {
  url: string;
  title: string;
}

/** A source group with nested page nodes and optional disclosure settings. */
export interface DocumentationGroup {
  source: string;
  page?: { path: string; title: string; icon?: string };
  collapsible?: boolean;
  defaultOpen?: boolean;
  label: string;
  nodes: SidebarNavigationNode[];
}
