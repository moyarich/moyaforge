/** Resolved public CSS theme tokens passed to the native JSXGraph elements. */
export type GraphBoardTheme = ReturnType<typeof readGraphBoardTheme>;

export function readGraphBoardTheme(element: HTMLElement) {
  const style = getComputedStyle(element);
  const token = (key: string, fallback: string) =>
    style.getPropertyValue("--_mf-jsxgraph-board-" + key).trim() || fallback;
  const number = (key: string, fallback: number, min = 0, max = 1000) => {
    const value = Number.parseFloat(token(key, String(fallback)));
    return Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : fallback;
  };
  // JSXGraph accepts a dash style index rather than a Canvas dash array.
  const dash = token("axis-dash", "4 3");
  const dashIndex = /^[0-6]$/.test(dash)
    ? Number(dash)
    : dash === "none"
      ? 0
      : 2;
  return {
    axisColor: token("axis-color", style.color),
    gridColor: token("grid-color", style.color),
    tickColor: token("tick-color", style.color),
    axisOpacity: number("axis-opacity", 0.45, 0, 1),
    gridOpacity: number("grid-opacity", 0.1, 0, 1),
    tickOpacity: number("tick-opacity", 0.65, 0, 1),
    axisDash: dashIndex,
    gridWidth: number("grid-width", 1, 0.1),
    tickFontSize: number(
      "tick-font-size",
      Number.parseFloat(token("tick-font", "11px system-ui")) || 11,
      1,
      64,
    ),
    tickDistance: 65 / number("grid-density", 1.35, 0.1, 5),
    curveWidth: number("curve-width", 1.8, 0.1),
    selectedCurveWidth: number("selected-curve-width", 3, 0.1),
    dimmedOpacity: number("dimmed-opacity", 0.35, 0, 1),
    endpointSize: number("endpoint-size", 8, 1),
    discreteSize: number("discrete-size", 7, 1),
    endpointRingWidth: number("open-ring-width", 1.5, 0.1),
    endpointBackground: token(
      "endpoint-background",
      token("background", "#fff"),
    ),
  };
}
