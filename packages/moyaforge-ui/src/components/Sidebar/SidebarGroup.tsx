import "./SidebarGroup.css";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

/** Controlled disclosure state, heading, count and optional custom trigger. */
export interface SidebarGroupProps extends ComponentPropsWithoutRef<"div"> {
  /** Group heading. */
  label: ReactNode;
  /** Optional count next to the label. */
  count?: ReactNode;
  /** Controlled visibility of the children. @default true */
  expanded?: boolean;
  /** Called when the default trigger is clicked; update expanded in the host. */
  onToggle?: () => void;
  /** Optional icon before the label. */
  icon?: ReactNode;
  /** Optional trailing disclosure icon. */
  indicator?: ReactNode;
  /** Replace the default disclosure button; preserve accessible disclosure behavior. */
  renderTrigger?: (trigger: {
    label: ReactNode;
    count?: ReactNode;
    expanded: boolean;
    icon?: ReactNode;
    indicator?: ReactNode;
    onToggle?: () => void;
  }) => ReactNode;
}

/** Render a collapsible group; update expanded in the host when onToggle is called. */
export function SidebarGroup({
  label,
  count,
  expanded = true,
  onToggle,
  icon,
  indicator,
  children,
  renderTrigger,
  ...props
}: SidebarGroupProps) {
  const trigger = { label, count, expanded, icon, indicator, onToggle };
  return (
    <div
      data-moyaforge-sidebar-group=""
      {...props}
      className={["mf-sidebar-group", props.className]
        .filter(Boolean)
        .join(" ")}
    >
      {renderTrigger ? (
        renderTrigger(trigger)
      ) : (
        <button
          className={[
            "mf-sidebar-group-trigger",
            expanded ? "is-expanded" : "",
            indicator != null ? "has-indicator" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
        >
          {icon}
          <span className="mf-sidebar-group-label">{label}</span>
          {count != null ? (
            <span className="mf-sidebar-count">{count}</span>
          ) : null}
          {indicator != null && (
            <span className="mf-sidebar-group-indicator">{indicator}</span>
          )}
        </button>
      )}
      {expanded ? (
        <div className="mf-sidebar-children" data-moyaforge-sidebar-children="">
          {children}
        </div>
      ) : null}
    </div>
  );
}
