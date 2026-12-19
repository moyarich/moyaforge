import type { CSSProperties, HTMLAttributes } from "react";
import "./GraphInfobox.css";

export type GraphInfoboxProps = HTMLAttributes<HTMLDivElement> & {
  /** Optional accent/background color; otherwise uses the neutral theme. */
  color?: string;
  /** Neutral custom-content treatment. */
  custom?: boolean;
};

/** Standalone styled React infobox. No board, context or geometry dependency. */
export function GraphInfobox({
  children,
  color,
  custom = false,
  className,
  style,
  ...props
}: GraphInfoboxProps) {
  return (
    <div
      {...props}
      className={`jsxgraph-board-infobox jsxgraph-board-infobox-content${custom ? " jsxgraph-board-infobox-custom" : ""}${className ? ` ${className}` : ""}`}
      data-custom={custom}
      style={
        {
          ...style,
          ...(color ? { "--_mf-jsxgraph-board-infobox-color": color } : {}),
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
