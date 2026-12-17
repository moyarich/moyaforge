import { useLayoutEffect, useRef } from "react";
import type JXG from "jsxgraph";
import { GraphElement } from "./GraphElement.js";

export type GraphPointPosition = [x: number, y: number];
export type GraphPointProps = {
  /** Controlled coordinates. Without this prop, the native point owns its position. */
  position?: GraphPointPosition;
  defaultPosition?: GraphPointPosition;
  onPositionChange?: (position: GraphPointPosition) => void;
  attributes?: Partial<JXG.PointAttributes> & Record<string,unknown>;
  onCreate?: (point: JXG.Point) => void | (() => void);
};

/** Point with optional React-controlled coordinates and native drag events. */
export function GraphPoint({ position, defaultPosition = [0,0], onPositionChange, attributes, onCreate }: GraphPointProps) {
  const initial = useRef(position ?? defaultPosition);
  const native = useRef<JXG.Point | null>(null);
  const latest = useRef(position);
  latest.current = position;
  const frame = useRef(0);
  const applied = useRef<typeof attributes>(undefined);
  const change = useRef(onPositionChange);
  change.current = onPositionChange;
  const reconcile = () => {
    const point = native.current, next = latest.current;
    if (point && next && (point.X() !== next[0] || point.Y() !== next[1])) point.moveTo(next,0);
  };
  useLayoutEffect(reconcile);
  useLayoutEffect(() => () => cancelAnimationFrame(frame.current),[]);
  return <GraphElement create={board => {
      applied.current = attributes;
      return board.create("point",initial.current,attributes);
    }}
    update={point => {
      if (attributes !== applied.current) {
        if (attributes) point.setAttribute(attributes);
        applied.current = attributes;
      }
    }}
    onCreate={point => {
      native.current = point;
      reconcile();
      const drag = () => {
        change.current?.([point.X(),point.Y()]);
        if (latest.current) { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(reconcile); }
      };
      point.on("drag",drag);
      const cleanup = onCreate?.(point);
      return () => {
        point.off("drag",drag);
        native.current = null;
        cancelAnimationFrame(frame.current);
        if (typeof cleanup === "function") cleanup();
      };
    }} />;
}
