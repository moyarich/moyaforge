import { PreviewCodeEditor } from "@/ui/PreviewCodeEditor/index.js";
import type { ReactNode } from "react";
import { PreviewCode } from "@/ui/PreviewCode/index.js";
import { BookOpen } from "lucide-react";
import { MDXProvider } from "@mdx-js/react";
import { DocumentationLink } from "./routing/DocumentationLink.js";
import { CodeBlock } from "@/ui/CodeBlock/index.js";
import { CodeGroup, CodeTab } from "@/ui/CodeGroup/index.js";
import { Card } from "@/ui/Card/index.js";
import { CustomBlock } from "@/ui/CustomBlock/index.js";

import { MermaidDiagram } from "@/ui/MermaidDiagram/index.js";

const components = {
  PreviewCodeEditor,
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
