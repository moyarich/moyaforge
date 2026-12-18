import {
  getExpressionMarkers,
  syncExpressionCurves,
  syncExpressionMarkers,
} from "../../src/components/JSXGraphBoard/graphExpressions.js";
import { describe, expect, it, vi } from "vitest";
import JXG from "jsxgraph";
import { compileGraphExpression } from "../../src/components/JSXGraphBoard/graphExpressions.js";
import {
  inDomain,
  graphEndpoints,
} from "../../src/components/JSXGraphBoard/graphExpressions.js";
import { clampSidebar } from "../../src/components/JSXGraphBoard/GraphDivider.js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphInfobox } from "../../src/components/JSXGraphBoard/GraphInfobox.js";
import {
  GraphInfoboxContent,
  nearestGraphHit,
  inspectGraph,
  type GraphHit,
} from "../../src/components/JSXGraphBoard/GraphBoardInfobox.js";
import type { GraphEngine } from "../../src/components/JSXGraphBoard/GraphBoard.js";

// The native no-renderer board exercises JessieCode without a DOM or a mocked evaluator.
// Upstream declarations omit the low-level constructor and NoRenderer.
const { NoRenderer } = JXG as unknown as { NoRenderer: new () => object };
const board = Reflect.construct(JXG.Board, [
  null,
  new NoRenderer(),
  "expression-test",
  [250, 250],
  1,
  1,
  50,
  50,
  500,
  500,
  { ...JXG.Options.board, registerevents: false },
]) as JXG.Board;
const compile = (value: Parameters<typeof compileGraphExpression>[0]) =>
  compileGraphExpression(value, board);

const markerTheme = {
  dimmedOpacity: 0.5,
  endpointSize: 8,
  discreteSize: 7,
  endpointRingWidth: 1.5,
  endpointBackground: "#fff",
};
const curve = compile({
  id: "linear",
  label: "Linear",
  expression: "x",
  color: "#123456",
  domain: [1, 5],
  openEnd: true,
});

describe("graph utilities", () => {
  it("compiles expressions and domain predicates", () => {
    const value = compile({
      id: "square",
      label: "Square",
      expression: "y = x^2 {x >= 1}",
      color: "#123456",
    });
    expect(value.evaluate(3)).toBe(9);
    expect(value.evaluate(0)).toBeNaN();
    expect(value.equation).toContain("y =");
  });

  it("honors open and closed domain boundaries", () => {
    expect(inDomain(curve, 1)).toBe(true);
    expect(inDomain(curve, 5)).toBe(false);
    expect(inDomain(curve, 0)).toBe(false);
  });

  it("evaluates native JessieCode expressions and rejects malformed input", () => {
    const value = compile({
      id: "native",
      label: "Native",
      color: "#123456",
      expression: "sin(x) + log2(x)",
    });
    expect(value.evaluate(2)).toBeCloseTo(Math.sin(2) + 1);
    expect(compile({ ...value, expression: "x +" }).evaluate(2)).toBeNaN();
    expect(compile({ ...value, expression: "sqrt(-1)" }).evaluate(2)).toBeNaN();
  });

  it("evaluates non-interval predicates using JessieCode", () => {
    const value = compile({
      id: "predicate",
      label: "Predicate",
      color: "#123456",
      expression: "x^2 {x < -1 || x > 1}",
    });
    expect(value.evaluate(-2)).toBe(4);
    expect(value.evaluate(0)).toBeNaN();
    expect(value.evaluate(2)).toBe(4);
  });

  it("keeps a native functiongraph dependent on its board geometry", () => {
    const point = board.create("point", [2, 3], {
      name: "P",
      withLabel: false,
    });
    const engine: GraphEngine = {
      board,
      curves: new Map(),
      markers: new Map(),
    };
    const value = compile({
      id: "dependent",
      label: "Dependent",
      color: "#123456",
      expression: "X(P) * x",
      domain: [1, 4],
      openEnd: true,
    });
    try {
      syncExpressionCurves(engine, [value], [], null, {
        curveWidth: 2,
        selectedCurveWidth: 3,
        dimmedOpacity: 0.5,
      });
      const curve = engine.curves.get(value.id)!;
      expect(curve.Y(2, false)).toBe(4);
      expect(curve.Y(4, false)).toBe(8);
      point.setPosition(JXG.COORDS_BY_USER, [3, 3]);
      board.update();
      expect(curve.Y(2, false)).toBe(6);
    } finally {
      syncExpressionCurves(engine, [], [], null, {
        curveWidth: 2,
        selectedCurveWidth: 3,
        dimmedOpacity: 0.5,
      });
      board.removeObject(point);
    }
  });

  it("skips unchanged curves and keeps native overrides across focus changes", () => {
    const engine: GraphEngine = {
      board,
      curves: new Map(),
      markers: new Map(),
    };
    const theme = { curveWidth: 2, selectedCurveWidth: 4, dimmedOpacity: 0.3 };
    const other = compile({
      id: "other",
      label: "Other",
      color: "#abcdef",
      expression: "-x",
      attributes: { strokeWidth: 7, layer: 6 },
    });
    const draw = (focus: string | null, hidden: string[] = []) =>
      syncExpressionCurves(engine, [curve, other], hidden, focus, theme);
    try {
      draw(null);
      const line = engine.curves.get(curve.id)!;
      const custom = engine.curves.get(other.id)!;
      const update = vi.spyOn(board, "fullUpdate");
      const style = vi.spyOn(line, "setAttribute");
      draw(null, ["unrelated"]);
      expect(update).not.toHaveBeenCalled();
      expect(style).not.toHaveBeenCalled();
      draw(other.id);
      expect(line.getAttribute("strokeOpacity")).toBe(0.3);
      expect(custom.getAttribute("strokeWidth")).toBe(7);
      expect(custom.getAttribute("layer")).toBe(6);
      draw(other.id, [other.id]);
      expect(line.getAttribute("strokeOpacity")).toBe(1);
      draw(curve.id);
      expect(line.getAttribute("strokeWidth")).toBe(4);
      expect(engine.curves.get(curve.id)).toBe(line);
    } finally {
      vi.restoreAllMocks();
      syncExpressionCurves(engine, [], [], null, theme);
    }
  });

  it("preserves native arrowheads and cleans up the curve and its glider together", () => {
    const engine: GraphEngine = {
      board,
      curves: new Map(),
      markers: new Map(),
    };
    const theme = { curveWidth: 2, selectedCurveWidth: 3, dimmedOpacity: 0.5 };
    const value = compile({
      id: "arrows",
      label: "Sine with arrows",
      expression: "sin(x)",
      color: "#2563eb",
      domain: [-3, 3],
      attributes: { firstArrow: true, lastArrow: { type: 7, size: 6 } },
    });
    try {
      syncExpressionCurves(engine, [value], [], null, theme);
      const element = engine.curves.get(value.id)!;
      expect(element.getAttribute("firstArrow")).toBe(true);
      expect(element.getAttribute("lastArrow")).toMatchObject({
        type: 7,
        size: 6,
      });
      syncExpressionCurves(engine, [value], [value.id], null, theme);
      expect(element.getAttribute("visible")).toBe(false);
      expect(engine.curves.get(value.id)).toBe(element);
      expect(board.objects[element.inspection.id]).toBe(element.inspection);
      syncExpressionCurves(engine, [], [], null, theme);
      expect(board.objects[element.id]).toBeUndefined();
      expect(board.objects[element.inspection.id]).toBeUndefined();
    } finally {
      syncExpressionCurves(engine, [], [], null, theme);
    }
  });

  it("clamps sidebar dimensions", () => {
    expect(clampSidebar(0)).toBe(15);
    expect(clampSidebar(100)).toBe(60);
    expect(clampSidebar(NaN)).toBe(30);
  });
});

it("chooses the nearest native hit, preferring selection at ties", () => {
  const point = board.create("point", [3, 3], { withLabel: false });
  try {
    const first: GraphHit = {
      value: curve,
      point,
      kind: "marker",
      x: 3,
      y: 3,
      sx: 30,
      sy: 70,
      distance: 1,
    };
    const second = { ...first, value: { ...curve, id: "second" }, distance: 4 };
    expect(nearestGraphHit([first, second], null)).toBe(first);
    const tied = { ...second, distance: 1 };
    expect(nearestGraphHit([first, tied], "second")).toBe(tied);
    expect(nearestGraphHit([], null)).toBeUndefined();
  } finally {
    board.removeObject(point);
  }
});

it("returns the actual native glider and marker as infobox anchors", () => {
  const engine: GraphEngine = { board, curves: new Map(), markers: new Map() };
  const value = compile({
    id: "inspect",
    label: "Line",
    expression: "x",
    color: "#2563eb",
  });
  const sample = compile({
    id: "sample",
    label: "Sample",
    expression: "1",
    color: "#9333ea",
    integerOnly: true,
    domain: [-2, -2],
  });
  const theme = { curveWidth: 2, selectedCurveWidth: 3, dimmedOpacity: 0.5 };
  const bounds: [number, number, number, number] = [-5, 5, 5, -5];
  try {
    syncExpressionCurves(engine, [value, sample], [], null, theme);
    syncExpressionMarkers(
      board,
      engine.markers,
      [value, sample],
      [],
      null,
      bounds,
      true,
      markerTheme,
    );
    const glider = engine.curves.get(value.id)!.inspection;
    const [, sx, sy] = new JXG.Coords(JXG.COORDS_BY_USER, [2, 2], board, false)
      .scrCoords;
    const curveHit = nearestGraphHit(
      inspectGraph(board, engine.curves, engine.markers, { x: sx, y: sy }, []),
      null,
    );
    expect(curveHit?.point).toBe(glider);
    expect(curveHit?.kind).toBe("curve");
    const marker = [...engine.markers.values()][0].point;
    const [, mx, my] = marker.coords.scrCoords;
    const markerHit = nearestGraphHit(
      inspectGraph(board, engine.curves, engine.markers, { x: mx, y: my }, []),
      null,
    );
    expect(markerHit?.point).toBe(marker);
    expect(markerHit?.kind).toBe("marker");
  } finally {
    syncExpressionMarkers(
      board,
      engine.markers,
      [],
      [],
      null,
      bounds,
      true,
      markerTheme,
    );
    syncExpressionCurves(engine, [], [], null, theme);
  }
});

it("renders finite endpoints of strict and inclusive inline restrictions", () => {
  const value = compile({
    id: "interval",
    label: "Interval",
    color: "#2563eb",
    expression: "y = x^2 {1 < x <= 3}",
  });
  expect(value.evaluate(1)).toBeNaN();
  expect(graphEndpoints(value)).toEqual([
    { x: 1, open: true },
    { x: 3, open: false },
  ]);
  const markers: GraphEngine["markers"] = new Map();
  try {
    syncExpressionMarkers(
      board,
      markers,
      [value],
      [],
      null,
      [0, 10, 5, 0],
      true,
      markerTheme,
    );
    expect(
      [...markers.values()].map(({ point, marker }) => ({
        x: point.X(),
        y: point.Y(),
        open: marker.open,
      })),
    ).toEqual([
      { x: 1, y: 1, open: true },
      { x: 3, y: 9, open: false },
    ]);
  } finally {
    syncExpressionMarkers(
      board,
      markers,
      [],
      [],
      null,
      [0, 10, 5, 0],
      true,
      markerTheme,
    );
  }
});

it("keeps a finite upper endpoint without inventing a lower endpoint", () => {
  const value = compile({
    id: "upper",
    label: "Upper",
    color: "#2563eb",
    expression: "y = x {x < 2}",
  });
  expect(graphEndpoints(value)).toEqual([{ x: 2, open: true }]);
});

it("uses callback evaluations for explicit open endpoints", () => {
  const value = compile({
    id: "callback",
    label: "Callback",
    color: "#2563eb",
    evaluate: (x) => x * 2,
    domain: [1, 4],
    openEnd: true,
  });
  const markers: GraphEngine["markers"] = new Map();
  try {
    syncExpressionMarkers(
      board,
      markers,
      [value],
      [],
      null,
      [0, 10, 5, 0],
      true,
      markerTheme,
    );
    expect(
      [...markers.values()].map(({ point, marker }) => ({
        x: point.X(),
        y: point.Y(),
        open: marker.open,
      })),
    ).toEqual([
      { x: 1, y: 2, open: false },
      { x: 4, y: 8, open: true },
    ]);
  } finally {
    syncExpressionMarkers(
      board,
      markers,
      [],
      [],
      null,
      [0, 10, 5, 0],
      true,
      markerTheme,
    );
  }
});

describe("graph markers", () => {
  it("styles endpoints independently and preserves hollow open ends by default", () => {
    const markers: GraphEngine["markers"] = new Map();
    const draw = (expressions: Parameters<typeof syncExpressionMarkers>[2]) =>
      syncExpressionMarkers(
        board,
        markers,
        expressions,
        [],
        null,
        [0, 10, 6, 0],
        true,
        markerTheme,
      );
    const line = compile({
      id: "styled",
      label: "Styled",
      expression: "x",
      color: "#2563eb",
      domain: [1, 5],
      openEnd: true,
      attributes: { strokeColor: "#ff0000", fillColor: "#00ff00" },
      endpointAttributes: { strokeColor: "#111111", strokeWidth: 3 },
    });
    try {
      draw([line]);
      const [closed, open] = [...markers.values()];
      expect(closed.point.getAttribute("fillColor")).toBe(line.color);
      expect(open.point.getAttribute("fillColor")).toBe(
        markerTheme.endpointBackground,
      );
      for (const { point } of markers.values()) {
        expect(point.getAttribute("strokeColor")).toBe("#111111");
        expect(point.getAttribute("strokeWidth")).toBe(3);
      }
      draw([
        {
          ...line,
          integerOnly: false,
          attributes: undefined,
          endpointAttributes: { fillColor: "#abcdef" },
        },
      ]);
      for (const { point } of markers.values())
        expect(point.getAttribute("fillColor")).toBe("#abcdef");
    } finally {
      draw([]);
    }
  });

  it("keeps coincident endpoints independent and updates dependent points without reconciliation", () => {
    const parent = board.create("point", [1, 2], {
      name: "Q",
      withLabel: false,
    });
    const first = compile({
      id: "a",
      label: "A",
      color: "#2563eb",
      expression: "x",
      domain: [1],
    });
    const second = compile({
      id: "b",
      label: "B",
      color: "#16a34a",
      expression: "X(Q)*x",
      domain: [1, 3],
      openStart: true,
    });
    const discrete = compile({
      id: "d",
      label: "D",
      color: "#9333ea",
      expression: "X(Q)*x",
      domain: [1, 2],
      integerOnly: true,
    });
    const markers: GraphEngine["markers"] = new Map();
    const coords = () =>
      [...markers.values()].map(({ point, marker }) => [
        marker.expression.id,
        point.X(),
        point.Y(),
      ]);
    try {
      syncExpressionMarkers(
        board,
        markers,
        [first, second, discrete],
        [],
        null,
        [0, 10, 5, 0],
        true,
        markerTheme,
      );
      expect(coords()).toEqual([
        ["a", 1, 1],
        ["b", 1, 1],
        ["b", 3, 3],
        ["d", 1, 1],
        ["d", 2, 2],
      ]);
      const instances = [...markers.values()].map(({ point }) => point);
      parent.setPosition(JXG.COORDS_BY_USER, [2, 2]);
      board.update();
      expect(coords()).toEqual([
        ["a", 1, 1],
        ["b", 1, 2],
        ["b", 3, 6],
        ["d", 1, 2],
        ["d", 2, 4],
      ]);
      expect(
        [...markers.values()].every(({ point }, i) => point === instances[i]),
      ).toBe(true);
      syncExpressionMarkers(
        board,
        markers,
        [first, second, discrete],
        ["b"],
        null,
        [0, 10, 5, 0],
        true,
        markerTheme,
      );
      expect(coords()).toEqual([
        ["a", 1, 1],
        ["d", 1, 2],
        ["d", 2, 4],
      ]);
      syncExpressionMarkers(
        board,
        markers,
        [first, second, discrete],
        [],
        null,
        [0, 10, 5, 0],
        false,
        markerTheme,
      );
      expect(coords()).toEqual([
        ["d", 1, 2],
        ["d", 2, 4],
      ]);
    } finally {
      syncExpressionMarkers(
        board,
        markers,
        [],
        [],
        null,
        [0, 10, 5, 0],
        true,
        markerTheme,
      );
      board.removeObject(parent);
    }
  });

  it("applies native point attributes to integer samples while retaining managed visibility", () => {
    const value = compile({
      id: "styled",
      label: "Styled points",
      expression: "x^2",
      color: "#2563eb",
      domain: [1, 2],
      integerOnly: true,
      attributes: {
        face: "diamond",
        size: 5,
        fillColor: "#9333ea",
        fixed: false,
        visible: false,
      },
    });
    const markers: GraphEngine["markers"] = new Map();
    try {
      syncExpressionMarkers(
        board,
        markers,
        [value],
        [],
        null,
        [0, 10, 5, 0],
        true,
        markerTheme,
      );
      expect(markers.size).toBe(2);
      for (const { point } of markers.values()) {
        expect(["diamond", "<>"]).toContain(point.getAttribute("face"));
        expect(point.getAttribute("size")).toBe(5);
        expect(point.getAttribute("fillColor")).toBe("#9333ea");
        expect(point.getAttribute("fixed")).toBe(true);
        expect(point.getAttribute("visible")).toBe(true);
      }
      syncExpressionMarkers(
        board,
        markers,
        [value],
        ["styled"],
        null,
        [0, 10, 5, 0],
        true,
        markerTheme,
      );
      expect(markers.size).toBe(0);
    } finally {
      syncExpressionMarkers(
        board,
        markers,
        [],
        [],
        null,
        [0, 10, 5, 0],
        true,
        markerTheme,
      );
    }
  });

  it("collects included integer inputs even when endpoint markers are disabled", () => {
    const discrete = compile({
      id: "d",
      label: "Discrete",
      color: "#ba487f",
      evaluate: (x) => x * x,
      domain: [1, 3],
      integerOnly: true,
      openStart: true,
    });
    const markers = getExpressionMarkers([discrete], [0, 10, 4, 0], false);
    expect(markers.map(({ x, open }) => ({ x, open }))).toEqual([
      { x: 2, open: false },
      { x: 3, open: false },
    ]);
  });
});

it("plots the factorial gamma extension continuously without standalone integer markers", () => {
  const factorial = compile({
    id: "permutations",
    label: "Factorial",
    color: "#c74383",
    expression: "import('math').gamma(x + 1)",
    domain: [1],
  });
  expect(factorial.evaluate(3)).toBeCloseTo(6);
  expect(factorial.evaluate(4)).toBeCloseTo(24);
  expect(factorial.evaluate(2.5)).toBeCloseTo(3.3233509704);
  expect(
    getExpressionMarkers([factorial], [0, 30, 5, 0], true).map(
      ({ x, kind }) => ({ x, kind }),
    ),
  ).toEqual([{ x: 1, kind: "endpoint" }]);
});

it("retains finite endpoints outside the viewport for native clipping", () => {
  expect(
    getExpressionMarkers([curve], [20, 30, 40, 10], true).map(
      ({ x, open }) => ({
        x,
        open,
      }),
    ),
  ).toEqual([
    { x: 1, open: false },
    { x: 5, open: true },
  ]);
});

it("anchors large integer sample ranges independently of pan position", () => {
  const value = compile({
    id: "d",
    label: "D",
    color: "#123456",
    expression: "0",
    integerOnly: true,
  });
  const sample = (left: number) =>
    getExpressionMarkers([value], [left, 1, left + 5000, -1], false).map(
      (marker) => marker.x,
    );
  const first = sample(0),
    second = sample(1);
  expect(first.length).toBeLessThanOrEqual(2000);
  expect(second.every((x) => first.includes(x) || x > 5000)).toBe(true);
});

it("formats native infobox content in field order, escapes text and preserves coordinate precision", () => {
  const value = {
    ...curve,
    label: "<img src=x onerror=alert(1)>",
    description: "A & B",
  };
  const hit = {
    value,
    x: 1.234567,
    y: 2.345678,
    sx: 100,
    sy: 200,
    distance: 0,
  };
  const html = renderToStaticMarkup(
    createElement(GraphInfoboxContent, {
      hit,
      fields: ["description", "label", "equation", "domain"],
      showCoordinates: true,
      coordinatePrecision: 3,
    }),
  );
  expect(html).toContain("A &amp; B");
  expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  expect(html).not.toContain("<img");
  expect(html.indexOf("A &amp; B")).toBeLessThan(html.indexOf("&lt;img"));
  expect(html).toContain('class="katex"');
  expect(html).toContain("(1.23, 2.35)");
  expect(
    renderToStaticMarkup(
      createElement(GraphInfoboxContent, {
        hit,
        fields: [],
        showCoordinates: false,
      }),
    ),
  ).not.toContain("jsxgraph-board-hit-coordinates");
});

it("renders the standalone infobox without a board or graph context", () => {
  const html = renderToStaticMarkup(
    createElement(GraphInfobox, { color: "#123456" }, "Standalone <content>"),
  );
  expect(html).toContain("jsxgraph-board-hit-tooltip");
  expect(html).toContain("#123456");
  expect(html).toContain("Standalone &lt;content&gt;");
});
