import type { CSSProperties, HTMLAttributes } from "react";
import "./GraphInfoboxContent.css";

export type GraphInfoboxProps = HTMLAttributes<HTMLDivElement> & {
  /** Optional accent/background color; otherwise uses the neutral theme. */
  color?: string;
  /** Neutral custom-content treatment. */
  custom?: boolean;
};

/** Standalone styled React infobox. No board, context or geometry dependency. */
export function GraphInfobox({ children, color, custom = false, className, style, ...props }: GraphInfoboxProps) {
  return <div {...props} className={`cartesian-graph-hit-tooltip cartesian-graph-native-tooltip${custom ? " cartesian-graph-hit-tooltip-custom" : ""}${className ? ` ${className}` : ""}`} data-custom={custom} style={{ ...style, ...(color ? { "--_mf-cartesian-graph-curve-color": color } : {}) } as CSSProperties}>{children}</div>;
}
