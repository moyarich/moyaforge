import * as React from "react";
import { transform } from "sucrase";
import * as Graph from "../../../../src/components/JSXGraphBoard/index.js";

export interface BigOPreviewProps {
  source: string;
  styles: string;
  output: globalThis.Console;
}

/** Demo renderer for PreviewCodeEditor; compilation stays with the host app. */
export default function BigOPreview({
  source,
  styles,
  output,
}: BigOPreviewProps) {
  const result = React.useMemo(() => {
    try {
      const { code } = transform(source, {
        transforms: ["typescript", "jsx", "imports"],
        jsxRuntime: "classic",
      });
      const exports: { default?: React.ComponentType } = {};
      const load = (name: string) => {
        if (name === "react") return React;
        if (name === "./Example.css") return {};
        if (name === "@/components/JSXGraphBoard") return Graph;
        if (name === "@moyarich/moyaforge-ui") return Graph;
        throw new Error(`Unsupported preview import: ${name}`);
      };
      new Function("React", "require", "exports", "console", code)(React, load, exports, output);
      if (typeof exports.default !== "function")
        throw new Error("Export a React component as the default export.");
      return { Component: exports.default };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }, [source, output]);

  return (
    <div className="mf-big-o-preview-stage">
      <style>{`@scope (.mf-big-o-preview-stage) { ${styles} }`}</style>
      {result.Component ? (
        <PreviewRenderBoundary key={source}>
          <result.Component />
        </PreviewRenderBoundary>
      ) : (
        <p role="alert">{result.error}</p>
      )}
    </div>
  );
}

class PreviewRenderBoundary extends React.Component<
  React.PropsWithChildren,
  { error?: string }
> {
  state: { error?: string } = {};
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    return this.state.error ? (
      <p role="alert">{this.state.error}</p>
    ) : (
      this.props.children
    );
  }
}
