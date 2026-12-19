import "./Sidebar.css";
import { createElement } from "react";
import type { PolymorphicProps } from "../Page/index.js";
import { SidebarContent } from "./SidebarContent.js";
import { SidebarFooter } from "./SidebarFooter.js";
import { SidebarGroup } from "./SidebarGroup.js";
import { SidebarHeader } from "./SidebarHeader.js";
import { SidebarItem } from "./SidebarItem.js";
import { SidebarSection } from "./SidebarSection.js";

/** Choose the standard or compact application navigation appearance. */
export interface SidebarProps extends PolymorphicProps {
  variant?: "default" | "application";
}

function SidebarRoot({
  as = "nav",
  variant = "default",
  children,
  ...props
}: SidebarProps) {
  return createElement(
    as,
    {
      "data-moyaforge-sidebar": "",
      ...props,
      "data-moyaforge-sidebar-variant": variant,
      className: [
        "mf-sidebar-v2",
        variant === "application" ? "mf-sidebar-v2-application" : "",
        typeof props.className === "string" ? props.className : "",
      ]
        .filter(Boolean)
        .join(" "),
    },
    children,
  );
}

/** Compose a sidebar using Sidebar.Header, Sidebar.Content, Sidebar.Section, Sidebar.Group, Sidebar.Item and Sidebar.Footer. */
export const Sidebar = Object.assign(SidebarRoot, {
  Header: SidebarHeader,
  Content: SidebarContent,
  Section: SidebarSection,
  Footer: SidebarFooter,
  Group: SidebarGroup,
  Item: SidebarItem,
});
