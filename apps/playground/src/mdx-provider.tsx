import BigOEditor from "../../../packages/moyaforge-ui/docs/01-components/245-jsxgraph-board/60-big-o-notation/BigOEditor.tsx";
import { PreviewCodeEditor } from "../../../packages/moyaforge-ui/src/components/PreviewCodeEditor/index.js";
import { type ComponentProps, type PropsWithChildren } from "react";
import type { MDXComponents } from "mdx/types.js";
import {
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Code,
  ExternalLink,
  FileText,
  Info,
  Search as SearchIcon,
  Settings,
  Terminal as TerminalIcon,
} from "lucide-react";
import { MDXProvider } from "@mdx-js/react";
import { Console, Terminal } from "@moyarich/console";
import { Card } from "../../../packages/moyaforge-ui/src/components/Card/index.js";
import { CustomBlock } from "../../../packages/moyaforge-ui/src/components/CustomBlock/index.ts";
import { CodeBlock } from "../../../packages/moyaforge-ui/src/components/CodeBlock/index.ts";
import {
  CodeGroup,
  CodeTab,
} from "../../../packages/moyaforge-ui/src/components/CodeGroup/index.ts";
import { CopyButton } from "../../../packages/moyaforge-ui/src/components/CopyButton/index.ts";
import { Demo } from "../../../packages/moyaforge-ui/src/components/Demo/index.ts";
import { NavigationTree } from "../../../packages/moyaforge-ui/src/components/NavigationTree/index.ts";
import { Page } from "../../../packages/moyaforge-ui/src/components/Page/index.ts";
import { Search } from "../../../packages/moyaforge-ui/src/components/Search/index.ts";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarItem,
  SidebarSection,
  SidebarNavigation,
  SidebarScrollArea,
  SidebarOutline,
} from "../../../packages/moyaforge-ui/src/components/Sidebar/index.ts";
import { Source } from "../../../packages/moyaforge-ui/src/components/Source/index.ts";
import { TableOfContents } from "../../../packages/moyaforge-ui/src/components/TableOfContents/index.ts";
import { EmptyState } from "../../../packages/moyaforge-ui/src/components/EmptyState/index.ts";
import { EditPageLink } from "../../../packages/moyaforge-ui/src/components/EditPageLink/index.ts";
import { DocOutline } from "../../../packages/moyaforge-ui/src/components/DocOutline/index.ts";
import { DocsLayout } from "../../../packages/moyaforge-ui/src/components/Layout/DocsLayout/DocsLayout.tsx";
import { DocumentationSite } from "../../../packages/moyaforge-ui/src/components/Layout/DocumentationSite/DocumentationSite.tsx";
import { DocsShellFocused } from "../../../packages/moyaforge-ui/src/components/DocsShellFocused/index.ts";
import { DocsShellWide } from "../../../packages/moyaforge-ui/src/components/DocsShellWide/index.ts";
import { DocumentationLink } from "../../../packages/moyaforge-ui/src/routing/DocumentationLink.js";
import { PreviewCode } from "../../../packages/moyaforge-ui/src/components/PreviewCode/PreviewCode.tsx";

import { MermaidDiagram } from "../../../packages/moyaforge-ui/src/components/MermaidDiagram/index.js";

function MdxPreviewCodeEditor({
  preview,
  ...props
}: ComponentProps<typeof PreviewCodeEditor> & { preview?: string }) {
  if (preview === "big-o") return <BigOEditor {...props} />;
  return <PreviewCodeEditor {...props} />;
}

const components = {
  PreviewCodeEditor: MdxPreviewCodeEditor,
  MermaidDiagram,
  a: DocumentationLink,
  PreviewCode,
  pre: CodeBlock,
  CodeBlock,
  CustomBlock,
  Card,
  CodeGroup,
  CodeTab,
  CopyButton,
  Demo,
  NavigationTree,
  Page,
  Search,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarItem,
  SidebarSection,
  SidebarNavigation,
  SidebarScrollArea,
  SidebarOutline,
  Source,
  TableOfContents,
  EditPageLink,
  EmptyState,
  DocOutline,
  DocsLayout,
  DocumentationSite,
  DocsShellFocused,
  DocsShellWide,
  Console,
  Terminal,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Code,
  ExternalLink,
  FileText,
  Info,
  SearchIcon,
  Settings,
  TerminalIcon,
};

export function PlaygroundMdxProvider({
  children,
  components: overrides = {},
}: PropsWithChildren<{
  components?: MDXComponents;
}>) {
  return (
    <MDXProvider components={{ ...components, ...overrides }}>
      {children}
    </MDXProvider>
  );
}
