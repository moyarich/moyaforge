import {
  inspectGraph,
  registerMFExpression,
} from "../../src/components/JSXGraphBoard/mfexpression.js";
import {
  getExpressionPoints,
  syncExpressionCurves,
  syncExpressionPoints,
} from "../../src/components/JSXGraphBoard/graphExpressions.js";
import { describe, expect, it, vi } from "vitest";
import JXG from "jsxgraph";
import { compileGraphExpression } from "../../src/components/JSXGraphBoard/graphExpressions.js";
import {
  inDomain,
  getExpressionEndpoints,
} from "../../src/components/JSXGraphBoard/graphExpressions.js";
import { clampSidebar } from "../../src/components/JSXGraphBoard/GraphDivider.js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphInfobox } from "../../src/components/JSXGraphBoard/GraphInfobox.js";
import {
  GraphInfoboxContent,
  nearestGraphHit,
  type GraphHit,
} from "../../src/components/JSXGraphBoard/GraphBoardInfobox.js";
import type { ExpressionGeometry } from "../../src/components/JSXGraphBoard/graphExpressions.js";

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

const pointTheme = {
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
    const engine: ExpressionGeometry = {
      board,
      curves: new Map(),
      points: new Map(),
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
    const engine: ExpressionGeometry = {
      board,
      curves: new Map(),
      points: new Map(),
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
    const engine: ExpressionGeometry = {
      board,
      curves: new Map(),
      points: new Map(),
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
      expect(board.objects[element.inspectionGlider.id]).toBe(
        element.inspectionGlider,
      );
      syncExpressionCurves(engine, [], [], null, theme);
      expect(board.objects[element.id]).toBeUndefined();
      expect(board.objects[element.inspectionGlider.id]).toBeUndefined();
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
      metadata: curve,
      point,
      kind: "point",
      x: 3,
      y: 3,
      sx: 30,
      sy: 70,
      distance: 1,
    };
    const second = {
      ...first,
      metadata: { ...curve, id: "second" },
      distance: 4,
    };
    expect(nearestGraphHit([first, second], null)).toBe(first);
    const tied = { ...second, distance: 1 };
    expect(nearestGraphHit([first, tied], "second")).toBe(tied);
    expect(nearestGraphHit([], null)).toBeUndefined();
  } finally {
    board.removeObject(point);
  }
});

it("returns the actual native glider and point as infobox anchors", () => {
  const engine: ExpressionGeometry = {
    board,
    curves: new Map(),
    points: new Map(),
  };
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
    syncExpressionPoints(
      board,
      engine.points,
      [value, sample],
      [],
      null,
      bounds,
      true,
      pointTheme,
    );
    const glider = engine.curves.get(value.id)!.inspectionGlider;
    const [, sx, sy] = new JXG.Coords(JXG.COORDS_BY_USER, [2, 2], board, false)
      .scrCoords;
    const curveHit = nearestGraphHit(
      inspectGraph(board, engine.curves, engine.points, { x: sx, y: sy }, []),
      null,
    );
    expect(curveHit?.point).toBe(glider);
    expect(curveHit?.kind).toBe("curve");
    const samplePoint = [...engine.points.values()][0].point;
    const [, mx, my] = samplePoint.coords.scrCoords;
    const pointHit = nearestGraphHit(
      inspectGraph(board, engine.curves, engine.points, { x: mx, y: my }, []),
      null,
    );
    expect(pointHit?.point).toBe(samplePoint);
    expect(pointHit?.kind).toBe("point");
  } finally {
    syncExpressionPoints(
      board,
      engine.points,
      [],
      [],
      null,
      bounds,
      true,
      pointTheme,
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
  expect(getExpressionEndpoints(value)).toEqual([
    { x: 1, open: true },
    { x: 3, open: false },
  ]);
  const points: ExpressionGeometry["points"] = new Map();
  try {
    syncExpressionPoints(
      board,
      points,
      [value],
      [],
      null,
      [0, 10, 5, 0],
      true,
      pointTheme,
    );
    expect(
      [...points.values()].map(({ point, definition }) => ({
        x: point.X(),
        y: point.Y(),
        open: definition.open,
      })),
    ).toEqual([
      { x: 1, y: 1, open: true },
      { x: 3, y: 9, open: false },
    ]);
  } finally {
    syncExpressionPoints(
      board,
      points,
      [],
      [],
      null,
      [0, 10, 5, 0],
      true,
      pointTheme,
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
  expect(getExpressionEndpoints(value)).toEqual([{ x: 2, open: true }]);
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
  const points: ExpressionGeometry["points"] = new Map();
  try {
    syncExpressionPoints(
      board,
      points,
      [value],
      [],
      null,
      [0, 10, 5, 0],
      true,
      pointTheme,
    );
    expect(
      [...points.values()].map(({ point, definition }) => ({
        x: point.X(),
        y: point.Y(),
        open: definition.open,
      })),
    ).toEqual([
      { x: 1, y: 2, open: false },
      { x: 4, y: 8, open: true },
    ]);
  } finally {
    syncExpressionPoints(
      board,
      points,
      [],
      [],
      null,
      [0, 10, 5, 0],
      true,
      pointTheme,
    );
  }
});

describe("graph points", () => {
  it("styles endpoints independently and preserves hollow open ends by default", () => {
    const points: ExpressionGeometry["points"] = new Map();
    const draw = (expressions: Parameters<typeof syncExpressionPoints>[2]) =>
      syncExpressionPoints(
        board,
        points,
        expressions,
        [],
        null,
        [0, 10, 6, 0],
        true,
        pointTheme,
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
      const [closed, open] = [...points.values()];
      expect(closed.point.getAttribute("fillColor")).toBe(line.color);
      expect(open.point.getAttribute("fillColor")).toBe(
        pointTheme.endpointBackground,
      );
      for (const { point } of points.values()) {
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
      for (const { point } of points.values())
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
    const points: ExpressionGeometry["points"] = new Map();
    const coords = () =>
      [...points.values()].map(({ point, definition }) => [
        definition.expression.id,
        point.X(),
        point.Y(),
      ]);
    try {
      syncExpressionPoints(
        board,
        points,
        [first, second, discrete],
        [],
        null,
        [0, 10, 5, 0],
        true,
        pointTheme,
      );
      expect(coords()).toEqual([
        ["a", 1, 1],
        ["b", 1, 1],
        ["b", 3, 3],
        ["d", 1, 1],
        ["d", 2, 2],
      ]);
      const instances = [...points.values()].map(({ point }) => point);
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
        [...points.values()].every(({ point }, i) => point === instances[i]),
      ).toBe(true);
      syncExpressionPoints(
        board,
        points,
        [first, second, discrete],
        ["b"],
        null,
        [0, 10, 5, 0],
        true,
        pointTheme,
      );
      expect(coords()).toEqual([
        ["a", 1, 1],
        ["d", 1, 2],
        ["d", 2, 4],
      ]);
      syncExpressionPoints(
        board,
        points,
        [first, second, discrete],
        [],
        null,
        [0, 10, 5, 0],
        false,
        pointTheme,
      );
      expect(coords()).toEqual([
        ["d", 1, 2],
        ["d", 2, 4],
      ]);
    } finally {
      syncExpressionPoints(
        board,
        points,
        [],
        [],
        null,
        [0, 10, 5, 0],
        true,
        pointTheme,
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
    const points: ExpressionGeometry["points"] = new Map();
    try {
      syncExpressionPoints(
        board,
        points,
        [value],
        [],
        null,
        [0, 10, 5, 0],
        true,
        pointTheme,
      );
      expect(points.size).toBe(2);
      for (const { point } of points.values()) {
        expect(["diamond", "<>"]).toContain(point.getAttribute("face"));
        expect(point.getAttribute("size")).toBe(5);
        expect(point.getAttribute("fillColor")).toBe("#9333ea");
        expect(point.getAttribute("fixed")).toBe(true);
        expect(point.getAttribute("visible")).toBe(true);
      }
      syncExpressionPoints(
        board,
        points,
        [value],
        ["styled"],
        null,
        [0, 10, 5, 0],
        true,
        pointTheme,
      );
      expect(points.size).toBe(0);
    } finally {
      syncExpressionPoints(
        board,
        points,
        [],
        [],
        null,
        [0, 10, 5, 0],
        true,
        pointTheme,
      );
    }
  });

  it("collects included integer inputs even when endpoint points are disabled", () => {
    const discrete = compile({
      id: "d",
      label: "Discrete",
      color: "#ba487f",
      evaluate: (x) => x * x,
      domain: [1, 3],
      integerOnly: true,
      openStart: true,
    });
    const points = getExpressionPoints([discrete], [0, 10, 4, 0], false);
    expect(points.map(({ x, open }) => ({ x, open }))).toEqual([
      { x: 2, open: false },
      { x: 3, open: false },
    ]);
  });
});

it("plots the factorial gamma extension continuously without standalone integer points", () => {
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
    getExpressionPoints([factorial], [0, 30, 5, 0], true).map(
      ({ x, kind }) => ({ x, kind }),
    ),
  ).toEqual([{ x: 1, kind: "endpoint" }]);
});

it("retains finite endpoints outside the viewport for native clipping", () => {
  expect(
    getExpressionPoints([curve], [20, 30, 40, 10], true).map(({ x, open }) => ({
      x,
      open,
    })),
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
    getExpressionPoints([value], [left, 1, left + 5000, -1], false).map(
      (definition) => definition.x,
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
    metadata: value,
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

describe("native mfexpression", () => {
  const value = {
    id: "native",
    label: "Linear",
    expression: "x",
    color: "#2563eb",
  };
  it("keeps anonymous constructions independent without sidebar metadata", () => {
    registerMFExpression();
    const first = board.create("mfexpression", [{ expression: "x" }]);
    const second = board.create("mfexpression", [
      { expression: "x^2", domain: [0, 2] },
    ]);
    try {
      expect(first.expression.id).not.toBe(second.expression.id);
      expect(second.expression.evaluate(2)).toBe(4);
      first.setAttribute({ visible: false });
      expect(second.curve?.getAttribute("visible")).toBe(true);
      first.dispose();
      expect(second.points.map((point) => point.X())).toEqual([0, 2]);
    } finally {
      first.dispose();
      second.dispose();
    }
  });

  it("groups endpoints and curve without exposing the inspection glider on show", () => {
    registerMFExpression();
    registerMFExpression();
    const before = Object.keys(board.objects);
    const group = board.create("mfexpression", [
      { ...value, domain: [1, 3], openStart: true },
    ]);
    expect(group).toBeInstanceOf(JXG.Composition);
    expect(group.points.map((p) => p.X())).toEqual([1, 3]);
    expect(group.inspectionGlider?.elType).toBe("glider");
    expect(() => board.create("mfexpression", [value])).toThrow(/Duplicate/);
    group.setAttribute({ visible: false });
    expect(group.curve?.getAttribute("visible")).toBe(false);
    group.setAttribute({ visible: true });
    expect(group.inspectionGlider?.getAttribute("visible")).toBe(false);
    expect(group.points).toHaveLength(2);
    group.dispose();
    group.dispose();
    expect(Object.keys(board.objects)).toEqual(before);
  });
  it("respects construction attributes and an existing update suspension", () => {
    registerMFExpression();
    const compiler = vi.fn(compileGraphExpression);
    board.suspendUpdate();
    try {
      const group = board.create(
        "mfexpression",
        [{ ...value, domain: [0, 1] }],
        { visible: false, showEndpoints: false, compileExpression: compiler },
      );
      expect(compiler).toHaveBeenCalledWith(
        expect.objectContaining({ id: value.id }),
        board,
      );
      expect(group.curve?.getAttribute("visible")).toBe(false);
      group.setAttribute({ visible: true });
      expect(group.points).toHaveLength(0);
      board.removeObject(group);
      expect(board).toHaveProperty("isSuspendedUpdate", true);
    } finally {
      board.unsuspendUpdate();
    }
  });
  it("tracks viewport samples and releases the construction through removeObject", () => {
    registerMFExpression();
    const before = Object.keys(board.objects);
    const group = board.create("mfexpression", [
      { ...value, id: "integer", integerOnly: true },
    ]);
    expect(group.points.length).toBeGreaterThan(1);
    // The low-level NoRenderer constructor skips initBoard viewport limits.
    Object.assign(board, {
      maxboundingbox: [-Infinity, Infinity, Infinity, -Infinity],
    });
    const bounds = board.getBoundingBox();
    try {
      board.setBoundingBox([1, 5, 3, -5], false);
      expect(group.points.map((p) => p.X()).sort()).toEqual([1, 2, 3]);
      board.removeObject(group);
      board.setBoundingBox(bounds, false);
      expect(Object.keys(board.objects)).toEqual(before);
    } finally {
      board.setBoundingBox(bounds, false);
      group.dispose();
    }
  });
});
