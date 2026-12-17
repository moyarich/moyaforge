import type { GraphBounds } from "./graphTypes.js";

export const clampSidebar = (size: number) => Math.min(60, Math.max(15, Number.isFinite(size) ? size : 30));

export const defaultBounds: [number, number, number, number] = [-4, 24, 24, -6];


/** Reject non-finite, reversed, degenerate or numerically unusable coordinate ranges. */
export function isGraphBounds(bounds: GraphBounds): boolean {
  const [left, top, right, bottom] = bounds;
  const width = right - left, height = top - bottom;
  return bounds.every(Number.isFinite) && Number.isFinite(width) && Number.isFinite(height) && width >= 1e-8 && height >= 1e-8 && width <= 1e12 && height <= 1e12;
}
