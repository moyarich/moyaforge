import { CodeXml, Eye, Columns2, Rows2 } from "lucide-react";
import {
  Fragment,
  cloneElement,
  isValidElement,
  type ComponentPropsWithoutRef,
  type MouseEvent,
  type ReactElement,
} from "react";
import { usePreview } from "./PreviewContext.js";

export interface PreviewCodeToggleProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "type"
> {
  /** Merge trigger behavior onto one child button or forwardRef button component. */
  asChild?: boolean;
}

/** The child must forward onClick and ARIA props; no extra button is rendered. */
export function PreviewCodeToggle({
  asChild = false,
  children,
  onClick,
  className,
  ...props
}: PreviewCodeToggleProps) {
  const { view, setView, contentId } = usePreview();
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (!event.defaultPrevented) setView(view === "code" ? "preview" : "code");
  };
  const triggerProps = {
    ...props,
    className: ["mf-preview-toggle", className].filter(Boolean).join(" "),
    "aria-controls": contentId,
    "aria-expanded": view === "code",
    "data-moyaforge-preview-toggle": "",
    onClick: toggle,
  };
  if (asChild) {
    if (!isValidElement(children) || children.type === Fragment)
      throw new Error(
        "PreviewCodeToggle asChild requires exactly one non-fragment element.",
      );
    const child = children as ReactElement<ComponentPropsWithoutRef<"button">>;
    if (typeof child.type === "string" && child.type !== "button")
      throw new Error(
        "PreviewCodeToggle asChild requires a button or button-like component.",
      );
    return cloneElement(child, {
      ...triggerProps,
      ...child.props,
      className: [triggerProps.className, child.props.className]
        .filter(Boolean)
        .join(" "),
      "aria-controls": contentId,
      "aria-expanded": view === "code",
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        child.props.onClick?.(event);
        if (!event.defaultPrevented) toggle(event);
      },
    });
  }
  return (
    <button type="button" {...triggerProps}>
      {children ?? (
        <>
          {view === "code" ? (
            <Eye size={15} aria-hidden="true" />
          ) : (
            <CodeXml size={15} aria-hidden="true" />
          )}
          <span>{view === "code" ? "Preview" : "Code"}</span>
        </>
      )}
    </button>
  );
}

/** Toggle simultaneous source and live preview. */
export function PreviewSplitToggle({
  direction = "horizontal",
}: {
  direction?: "horizontal" | "vertical";
}) {
  const { view, setView } = usePreview();
  const target = direction === "vertical" ? "split-vertical" : "split";
  const label =
    direction === "vertical" ? "Vertical split" : "Horizontal split";
  const Icon = direction === "vertical" ? Rows2 : Columns2;
  return (
    <button
      type="button"
      className="mf-preview-toggle"
      aria-label={label}
      title={label}
      aria-pressed={view === target}
      onClick={() => setView(target)}
    >
      <Icon size={15} aria-hidden="true" />
    </button>
  );
}

/** Select a single pane without toggling through other views. */
export function PreviewPaneToggle({
  view: target,
}: {
  view: "preview" | "code";
}) {
  const { view, setView } = usePreview();
  const label = target === "code" ? "Code only" : "Preview only";
  const Icon = target === "code" ? CodeXml : Eye;
  return (
    <button
      type="button"
      className="mf-preview-toggle"
      aria-label={label}
      title={label}
      aria-pressed={view === target}
      onClick={() => setView(target)}
    >
      <Icon size={15} aria-hidden="true" />
    </button>
  );
}
