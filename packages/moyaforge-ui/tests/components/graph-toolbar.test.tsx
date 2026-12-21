import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import {
  GraphToolbar,
  type GraphToolbarConfig,
} from "../../src/components/JSXGraphBoard/GraphToolbar.js";
import {
  JSXGraphBoardContext,
  type JSXGraphBoardContextValue,
} from "../../src/components/JSXGraphBoard/GraphContext.js";

function renderToolbar(config: GraphToolbarConfig = {}) {
  const context = { board: null } as JSXGraphBoardContextValue;
  return renderToStaticMarkup(
    <JSXGraphBoardContext.Provider value={context}>
      <GraphToolbar actions={["zoom-in", "zoom-out"]} {...config} />
    </JSXGraphBoardContext.Provider>,
  );
}

test("the grip and minimize button share one control column beside the actions", () => {
  const html = renderToolbar();
  const column = html
    .split('class="jsxgraph-board-controls-column"')[1]
    ?.split('class="jsxgraph-board-controls-actions"')[0];
  expect(column).toContain('aria-label="Move toolbar"');
  expect(column).toContain('aria-label="Minimize toolbar"');
  expect(html).toContain('aria-label="Zoom in"');
  expect(html).not.toContain('aria-label="Show toolbar"');
  // Two action columns plus one fixed control column.
  expect(html).toContain("var(--_mf-jsxgraph-board-controls-button-size) * 3");
});

test("collapsed toolbar displays only the show button", () => {
  const html = renderToolbar({ defaultCollapsed: true });
  expect(html).not.toContain('class="jsxgraph-board-controls-column"');
  expect(html).not.toContain('aria-label="Move toolbar"');
  expect(html).not.toContain('aria-label="Minimize toolbar"');
  expect(html).not.toContain('aria-label="Resize toolbar"');
  expect(html).toContain('aria-label="Show toolbar"');
  expect(html).toContain("Show toolbar; drag or use arrow keys to move");
  expect(html).not.toContain('class="jsxgraph-board-controls-actions"');
  expect(html).toContain("var(--_mf-jsxgraph-board-controls-button-size) * 1");
});

test("nonmovable collapsed toolbar only advertises restoring", () => {
  const html = renderToolbar({ defaultCollapsed: true, movable: false });
  expect(html).toContain('title="Show toolbar"');
  expect(html).not.toContain("drag or use arrow keys");
});

test("optional movement and collapse controls do not leave empty columns", () => {
  expect(renderToolbar({ movable: false })).not.toContain(
    'aria-label="Move toolbar"',
  );
  expect(renderToolbar({ collapsible: false })).not.toContain(
    'aria-label="Minimize toolbar"',
  );
  expect(renderToolbar({ movable: false, collapsible: false })).not.toContain(
    'class="jsxgraph-board-controls-column"',
  );
});
