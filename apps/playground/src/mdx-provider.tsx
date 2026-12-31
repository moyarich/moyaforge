import { alignOverflowHost } from "../../../packages/moyaforge-ui/src/components/PreviewCodeEditor/alignOverflowHost.js";
import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact, type MonacoEditorReactProps } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import BigOEditor from "../../../packages/moyaforge-ui/docs/01-components/245-jsxgraph-board/60-big-o-notation/BigOEditor.tsx";
import { PreviewCodeEditor } from "@moyarich/moyaforge-ui/components/PreviewCodeEditor";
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
import { Card } from "@moyarich/moyaforge-ui/components/Card";
import { CustomBlock } from "@moyarich/moyaforge-ui/components/CustomBlock";
import { CodeBlock } from "@moyarich/moyaforge-ui/components/CodeBlock";
import {
  CodeGroup,
  CodeTab,
} from "@moyarich/moyaforge-ui/components/CodeGroup";
import { CopyButton } from "@moyarich/moyaforge-ui/components/CopyButton";
import { Demo } from "@moyarich/moyaforge-ui/components/Demo";
import { NavigationTree } from "@moyarich/moyaforge-ui/components/NavigationTree";
import { Page } from "@moyarich/moyaforge-ui/components/Page";
import { Search } from "@moyarich/moyaforge-ui/components/Search";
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
} from "@moyarich/moyaforge-ui/components/Sidebar";
import { Source } from "@moyarich/moyaforge-ui/components/Source";
import { TableOfContents } from "@moyarich/moyaforge-ui/components/TableOfContents";
import { EmptyState } from "@moyarich/moyaforge-ui/components/EmptyState";
import { EditPageLink } from "@moyarich/moyaforge-ui/components/EditPageLink";
import { DocOutline } from "@moyarich/moyaforge-ui/components/DocOutline";
import { DocsLayout } from "@moyarich/moyaforge-ui/components/Layout/DocsLayout";
import { DocumentationSite } from "@moyarich/moyaforge-ui/components/Layout/DocumentationSite";
import { DocsShellFocused } from "@moyarich/moyaforge-ui/components/DocsShellFocused";
import { DocsShellWide } from "@moyarich/moyaforge-ui/components/DocsShellWide";
import { DocumentationLink } from "@moyarich/moyaforge-ui/routing/DocumentationLink";
import { PreviewCode } from "@moyarich/moyaforge-ui/components/PreviewCode";

import { MermaidDiagram } from "@moyarich/moyaforge-ui/components/MermaidDiagram";

function MdxPreviewCodeEditor({
  preview,
  ...props
}: ComponentProps<typeof PreviewCodeEditor> & { preview?: string }) {
  if (preview === "big-o") return <BigOEditor {...props} />;
  return <PreviewCodeEditor {...props} renderEditor={({ files, activeFile, onFileChange, readOnly, theme, options, decorations, overflowHost }) => (
    <MonacoEditorReact files={files} activeFile={activeFile.name} onFileChange={onFileChange} readOnly={readOnly} height="100%" theme={theme} onMount={(editor) => {
            if (!options?.fixedOverflowWidgets) {
              editor.onDidDispose(alignOverflowHost(editor.getContainerDomNode(), overflowHost));
            }
          }}
          options={{ ...options, overflowWidgetsDomNode: overflowHost } as MonacoEditorReactProps["options"]} decorations={decorations as MonacoEditorReactProps["decorations"]} />
  )} />;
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
