import { expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PreviewCodeEditor } from "../../src/components/PreviewCodeEditor/index.js";

vi.mock("../../src/components/MonacoEditorPanel/index.js", () => ({
  MonacoEditorPanel: () => <div>Mock editor</div>,
}));

const files = [{ name: "input.json", language: "json", value: "{}" }];

test("explicit mode exposes a custom output renderer without running on mount", () => {
  const runSource = vi.fn(() => 42);
  const html = renderToStaticMarkup(
    <PreviewCodeEditor
      title="Parser"
      files={files}
      runSource={runSource}
      renderOutput={({ state }) => <div>Output: {state.status}</div>}
    />,
  );
  expect(html).toContain("Output: idle");
  expect(html).not.toContain("Clear output");
  expect(runSource).not.toHaveBeenCalled();
});

test("renderOutput can render host actions in the output pane", () => {
  const renderOutput = vi.fn(({ state, clear }) => (
    <button type="button" disabled={state.status === "idle"} onClick={clear}>
      Clear logs
    </button>
  ));
  const html = renderToStaticMarkup(
    <PreviewCodeEditor
      title="Parser"
      files={files}
      runSource={() => 42}
      renderOutput={renderOutput}
    />,
  );
  expect(renderOutput).toHaveBeenCalledWith({
    state: { status: "idle" },
    clear: expect.any(Function),
  });
  expect(html).toContain("Clear logs");
  expect(html).not.toContain("Clear output");
});

test("live preview offers a collapsed configurable console without discarding its renderer", () => {
  const html = renderToStaticMarkup(
    <PreviewCodeEditor
      title="Live"
      files={files}
      renderPreview={() => <button>Counter</button>}
      renderOutput={() => <div>Captured logs</div>}
      outputLabel="Console"
      showOutput={false}
    />,
  );
  expect(html).toContain("Show Console");
  expect(html).toContain('aria-expanded="false"');
  expect(html).toContain("Captured logs");
  expect(html).toContain('aria-label="Console" hidden=""');
});

test("live preview includes the built-in scoped console by default", () => {
  const renderPreview = vi.fn((current: typeof files) => (
    <div>Live: {current[0]?.value}</div>
  ));
  const html = renderToStaticMarkup(
    <PreviewCodeEditor
      title="Live"
      files={files}
      renderPreview={renderPreview}
    />,
  );
  expect(html).toContain("Show Console");
  expect(html).toContain("Live: {}");
  expect(renderPreview).toHaveBeenCalledWith(
    files,
    expect.objectContaining({ log: expect.any(Function) }),
  );
});

test("showOutput opens the default console", () => {
  const html = renderToStaticMarkup(
    <PreviewCodeEditor
      title="Live"
      files={files}
      renderPreview={() => null}
      showOutput
    />,
  );
  expect(html).toContain("Hide Console");
  expect(html).toContain('aria-expanded="true"');
});

test.each([false, true])(
  "built-in console uses the workspace header in live=%s mode",
  (live) => {
    const html = renderToStaticMarkup(
      <PreviewCodeEditor
        title="Example"
        files={files}
        outputLabel="Program logs"
        showOutput
        {...(live ? { renderPreview: () => null } : {})}
      />,
    );
    expect(html).toContain("mf-preview-code-editor-console-actions");
    expect(html).toContain(
      'class="console-panel-header-main"><div class="mf-editor-toolbar mf-preview-code-editor-dock-bar"',
    );
    expect(html.match(/mf-preview-code-editor-dock-bar/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Clear console"');
    expect(html).toContain('aria-label="Program logs"');
    expect(html).not.toContain('class="console-heading"');
  },
);
