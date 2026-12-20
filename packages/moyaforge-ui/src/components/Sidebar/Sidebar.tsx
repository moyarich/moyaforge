import "./Sidebar.css";
import { createElement } from "react";
import type { PolymorphicProps } from "../Page/index.js";
import { SidebarContent } from "./SidebarContent.js";
import { SidebarFooter } from "./SidebarFooter.js";
import { SidebarGroup } from "./SidebarGroup.js";
import { SidebarHeader } from "./SidebarHeader.js";
import { SidebarItem } from "./SidebarItem.js";
import { SidebarSection } from "./SidebarSection.js";
import { SidebarNavigation } from "./SidebarNavigation.js";
import { SidebarScrollArea } from "./SidebarScrollArea.js";
import { SidebarOutline } from "./SidebarOutline.js";

export type SidebarVariant = "default" | "documentation" | "application";

export interface SidebarProps extends PolymorphicProps {
  /** The visual style of the sidebar. */
  variant?: SidebarVariant;
  /** Allow navigation labels to wrap rather than truncate. */
  wrapNavigation?: boolean;
}

function SidebarRoot({
  variant = "default",
  as = "nav",
  wrapNavigation = false,
  children,
  ...props
}: SidebarProps) {
  return createElement(
    as,
    {
      ...props,
      "data-moyaforge-sidebar": "",
      "data-variant": variant,
      className: [
        "mf-sidebar",
        variant === "documentation"
          ? "mf-sidebar-panel mf-sidebar-documentation"
          : "",
        variant === "application" ? "mf-sidebar-application" : "",
        wrapNavigation ? "mf-sidebar-wrap-navigation" : "",
        typeof props.className === "string" ? props.className : "",
      ]
        .filter(Boolean)
        .join(" "),
    },
    children,
  );
}

/** Compose a sidebar from independent structure and navigation subcomponents. */
export const Sidebar = Object.assign(SidebarRoot, {
  Header: SidebarHeader,
  Content: SidebarContent,
  Section: SidebarSection,
  Footer: SidebarFooter,
  Group: SidebarGroup,
  Item: SidebarItem,
  Navigation: SidebarNavigation,
  ScrollArea: SidebarScrollArea,
  Outline: SidebarOutline,
});
