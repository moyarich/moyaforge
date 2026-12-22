import { expect, test, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { EditorProps } from "@monaco-editor/react";

const editorSpy = vi.hoisted(() => vi.fn());
vi.mock("@monaco-editor/react", () => ({
  Editor: (props: EditorProps) => {
    editorSpy(props);
    return null;
  },
}));

import { ReactMonacoSourceEditor } from "../../src/components/MonacoEditorReact/ReactMonacoSourceEditor.js";

test("floating widgets use document theme scope unless explicitly overridden", () => {
  editorSpy.mockClear();
  renderToStaticMarkup(
    h(ReactMonacoSourceEditor, { options: { fixedOverflowWidgets: true } }),
  );
  expect(editorSpy.mock.lastCall?.[0].options).toMatchObject({
    fixedOverflowWidgets: true,
    useShadowDOM: false,
  });
  renderToStaticMarkup(
    h(ReactMonacoSourceEditor, { options: { useShadowDOM: true } }),
  );
  expect(editorSpy.mock.lastCall?.[0].options.useShadowDOM).toBe(true);
});
