import "@moyarich/moyaforge-monaco/styles.css";
import { MonacoEditorReact, type MonacoEditorReactProps } from "@moyarich/moyaforge-monaco/components/MonacoEditorReact";
import { PreviewCodeEditor } from "@/ui/PreviewCodeEditor/index.js";
import type { ReactNode, ComponentProps } from "react";
import { PreviewCode } from "@/ui/PreviewCode/index.js";
import { BookOpen } from "lucide-react";
import { MDXProvider } from "@mdx-js/react";
import { DocumentationLink } from "./routing/DocumentationLink.js";
import { CodeBlock } from "@/ui/CodeBlock/index.js";
import { CodeGroup, CodeTab } from "@/ui/CodeGroup/index.js";
import { Card } from "@/ui/Card/index.js";
import { CustomBlock } from "@/ui/CustomBlock/index.js";

import { MermaidDiagram } from "@/ui/MermaidDiagram/index.js";

function MdxPreviewCodeEditor(props: ComponentProps<typeof PreviewCodeEditor>) {
  return <PreviewCodeEditor {...props} renderEditor={({ files, activeFile, onFileChange, readOnly, theme, options, decorations, overflowHost, onMount }) => (
    <MonacoEditorReact files={files} activeFile={activeFile.name} onFileChange={onFileChange} readOnly={readOnly} height="100%" theme={theme} onMount={onMount} options={{ ...options, overflowWidgetsDomNode: overflowHost } as MonacoEditorReactProps["options"]} decorations={decorations as MonacoEditorReactProps["decorations"]} />
  )} />;
}
const components = {
  PreviewCodeEditor: MdxPreviewCodeEditor,
  MermaidDiagram,
  PreviewCode,
  a: DocumentationLink,
  BookOpen,
  pre: CodeBlock,
  CodeBlock,
  CodeGroup,
  CodeTab,
  CustomBlock,
  Card,
};

export function PlaygroundMdxProvider({ children }: { children: ReactNode }) {
  return <MDXProvider components={components}>{children}</MDXProvider>;
}
