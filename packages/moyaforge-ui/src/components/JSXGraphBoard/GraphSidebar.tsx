import {
  createContext,
  useContext,
  useId,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type ComponentType,
  type MouseEvent,
} from "react";
import {
  useGraphContext,
  sidebarData,
  createSidebarData,
  resolveActionOption,
  type JSXGraphBoardContextValue,
} from "./GraphContext.js";
import { createPortal } from "react-dom";
import { FunctionSquare, Eye, EyeOff } from "lucide-react";
import type {
  GraphElementMetadata,
  GraphMathMetadata,
  GraphActionContext,
} from "./graphTypes.js";
import { GraphValueText, type GraphTextField } from "./GraphValueText.js";

import type { GraphExpression } from "./graphExpressions.js";

/** A sidebar entry can describe geometry or a group without requiring a function. */
export type GraphSidebarMetadata = GraphElementMetadata & GraphMathMetadata;

/** Display fields for a sidebar row, whether it represents an expression or native geometry. */
export type GraphSidebarItem = GraphSidebarMetadata &
  Pick<GraphExpression, "expression" | "domain" | "openStart" | "openEnd">;

/** Sidebar item and current visibility passed to a sidebar tooltip. */
export type SidebarTooltipContext = {
  /** The current GraphElement data. Narrow before use because rows can have different types. */
  data?: unknown;
  /** Item represented by the sidebar row. */
  value: GraphSidebarItem;
  /** Whether the item is visible. */
  visible: boolean;
};
/** Render custom sidebar tooltip content. */
export type SidebarTooltipRenderer = (
  context: SidebarTooltipContext,
) => ReactNode;

/** Display, tooltip, action and resize options for the graph sidebar. */
export type GraphSidebarConfig = {
  /** Custom header; false hides it. */
  header?: ReactNode | ((graph: JSXGraphBoardContextValue) => ReactNode);
  /** Replace sidebar rows with custom content. */
  renderRow?: (
    value: GraphSidebarItem,
    graph: JSXGraphBoardContextValue,
  ) => ReactNode;
  /** Content rendered below the element list. */
  footer?: ReactNode | ((graph: JSXGraphBoardContextValue) => ReactNode);
  /** Ordered fields in each row. @default ["label"] */
  fields?: readonly GraphTextField[];
  /** Ordered tooltip fields. False disables tooltips. @default ["label", "equation", "description", "domain"] */
  tooltipFields?: readonly GraphTextField[] | false;
  /** Replace the default sidebar tooltip with custom React content. */
  renderTooltip?: SidebarTooltipRenderer;
  /** Limit sidebar rows to these item IDs; other elements remain plotted. */
  ids?: readonly string[];
  /** Show the curve color indicator. @default true */
  showColor?: boolean;
  /** Show the default visibility action when actions is omitted. @default true */
  showVisibility?: boolean;
  /**
   * Ordered built-in and custom row actions. An explicit array takes precedence
   * over showVisibility. Pass [] to hide all row actions.
   * @default ["visibility"]
   * @example
   * actions: ["visibility", {
   *   id: "remove",
   *   label: "Delete expression",
   *   disabled: ({ canRemove }) => !canRemove,
   *   onClick: ({ remove }) => { remove(); },
   * }]
   */
  actions?: readonly GraphSidebarActionEntry[];
  /**
   * Render complete React controls beside each row, outside the selection button.
   * Include the second argument to keep configured actions, or return null to hide them.
   * @example
   * renderActions: ({ value, visible, toggleVisibility }) => (
   *   <input type="checkbox" aria-label={value.label} checked={visible} onChange={toggleVisibility} />
   * )
   */
  renderActions?: (
    context: GraphSidebarActionContext,
    defaultActions: ReactNode,
  ) => ReactNode;
  /** Initial sidebar percentage of available space, clamped to 15–60. @default 30 */
  initialWidth?: number;
  /** Enable the keyboard- and pointer-operated resize divider. @default true */
  resizable?: boolean;
};

const SidebarConfigContext = createContext<GraphSidebarConfig>({});

const defaultSidebarFields = ["label"] as const;
const defaultTooltipFields = [
  "label",
  "equation",
  "description",
  "domain",
] as const;

const emptyData = createSidebarData(undefined);

function SidebarItem({
  value,
  config,
  visible,
  onToggle,
  onHoverCurve,
  onSelectCurve,
  onSetVisible,
  onSetSelected,
  onRemove,
  canRemove,
  graphActions,
  selected,
  debugKeepTooltips,
}: {
  value: GraphSidebarItem & {
    [sidebarData]?: ReturnType<typeof createSidebarData>;
  };
  config: GraphSidebarConfig;
  visible: boolean;
  debugKeepTooltips?: boolean;
  onToggle: () => void;
  onHoverCurve: (id: string | null) => void;
  onSelectCurve: () => void;
  onSetVisible: (visible: boolean) => void;
  onSetSelected: (selected: boolean) => void;
  onRemove: () => boolean;
  canRemove: boolean;
  graphActions: GraphActionContext;
  selected: boolean;
}) {
  const source = value[sidebarData] ?? emptyData;
  const data = useSyncExternalStore(
    source.subscribe,
    source.getSnapshot,
    source.getSnapshot,
  );
  const tooltipId = useId();
  const [tooltipTheme, setTooltipTheme] = useState<CSSProperties>({});
  const openTooltip = (element: HTMLButtonElement) => {
    const computed = getComputedStyle(element);
    const tokens = [
      "--_mf-jsxgraph-board-tooltip-background",
      "--_mf-jsxgraph-board-tooltip-foreground",
      "--_mf-jsxgraph-board-tooltip-border",
      "--_mf-jsxgraph-board-tooltip-radius",
      "--_mf-jsxgraph-board-tooltip-shadow",
      "--_mf-jsxgraph-board-muted-foreground",
      "--_mf-jsxgraph-board-tooltip-z-index",
    ];
    setTooltipTheme(
      Object.fromEntries(
        tokens.map((token) => [token, computed.getPropertyValue(token)]),
      ) as CSSProperties,
    );
    setAnchor(element.getBoundingClientRect());
  };
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const fields = config.fields ?? defaultSidebarFields;
  const tooltipFields = config.tooltipFields ?? defaultTooltipFields;
  const enabled =
    tooltipFields !== false &&
    (!!config.renderTooltip ||
      tooltipFields.some(
        (field) =>
          field === "label" ||
          (field === "equation" && !!(value.equation ?? value.expression)) ||
          (field === "description" && !!value.description) ||
          (field === "domain" && !!value.domain),
      ));
  const actions =
    config.actions ??
    (config.showVisibility === false ? [] : (["visibility"] as const));
  const actionContext: GraphSidebarActionContext = {
    ...graphActions,
    data,
    value,
    visible,
    selected,
    setVisible: onSetVisible,
    setSelected: onSetSelected,
    toggleVisibility: onToggle,
    toggleSelection: onSelectCurve,
    canRemove,
    remove: onRemove,
  };
  const defaultActions = actions.length ? (
    <GraphSidebarActions actions={actions} context={actionContext} />
  ) : null;
  return (
    <div
      className={`jsxgraph-board-expression${selected ? " jsxgraph-board-expression-selected" : ""}${!visible ? " jsxgraph-board-expression-hidden" : ""}`}
      data-hidden={!visible}
      data-selected={selected}
      style={
        {
          "--_mf-jsxgraph-board-curve-color": value.color,
        } as React.CSSProperties
      }
      onMouseEnter={() => onHoverCurve(visible ? value.id : null)}
      onMouseLeave={() => onHoverCurve(null)}
    >
      {config.showColor !== false && (
        <span
          className="jsxgraph-board-dot"
          style={{ background: value.color, opacity: visible ? 1 : 0.25 }}
        />
      )}
      <button
        type="button"
        className="jsxgraph-board-button jsxgraph-board-fields jsxgraph-board-tooltip-trigger"
        aria-label={`Select ${value.label}`}
        aria-pressed={selected}
        aria-disabled={!visible}
        onClick={() => {
          if (visible) onSelectCurve();
        }}
        aria-describedby={anchor && enabled ? tooltipId : undefined}
        onMouseEnter={(event) => openTooltip(event.currentTarget)}
        onMouseLeave={() => {
          if (!debugKeepTooltips) setAnchor(null);
        }}
        onFocus={(event) => openTooltip(event.currentTarget)}
        onBlur={() => {
          if (!debugKeepTooltips) setAnchor(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setAnchor(null);
        }}
      >
        <GraphValueText value={value} fields={fields} />
      </button>
      {config.renderActions
        ? config.renderActions(actionContext, defaultActions)
        : defaultActions}
      {anchor &&
        enabled &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            className="jsxgraph-board-tooltip"
            style={{
              ...tooltipTheme,
              left: Math.max(
                8,
                Math.min(
                  anchor.left,
                  window.innerWidth - Math.min(320, window.innerWidth - 16) - 8,
                ),
              ),
              ...(anchor.bottom + 180 < window.innerHeight
                ? { top: anchor.bottom + 6 }
                : { bottom: window.innerHeight - anchor.top + 6 }),
            }}
          >
            {config.renderTooltip ? (
              config.renderTooltip({ value, visible, data })
            ) : (
              <GraphValueText value={value} fields={tooltipFields} />
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** A reusable sidebar row connected to the nearest graph. */
export function GraphSidebarRow({
  id,
  config,
}: {
  id: string;
  config?: GraphSidebarConfig;
}) {
  const inherited = useContext(SidebarConfigContext);
  const resolved = { ...inherited, ...config };
  const graph = useGraphContext();
  const value = graph.sidebarValues.find((value) => value.id === id);
  if (!value) return null;
  const visible = !graph.hiddenIds.includes(id);
  const selected = graph.selectedId === id;
  return (
    <SidebarItem
      key={`${id}:${graph.inspectionReset}`}
      value={value}
      config={resolved}
      visible={visible}
      selected={selected}
      debugKeepTooltips={graph.debugKeepTooltips}
      onHoverCurve={graph.setHovered}
      onToggle={() => graph.setVisible(id, !visible)}
      onSelectCurve={() => graph.setSelected(id, !selected)}
      onSetVisible={(next) => graph.setVisible(id, next)}
      onSetSelected={(next) => graph.setSelected(id, next)}
      onRemove={() => graph.remove(id)}
      canRemove={
        graph.canRemoveExpression &&
        graph.compiledExpressions.some((value) => value.id === id)
      }
      graphActions={graph}
    />
  );
}

/** Standalone sidebar presentation using the shared graph context. */
export function GraphSidebar({
  id,
  config = {},
  children,
}: {
  id?: string;
  config?: GraphSidebarConfig;
  children?: ReactNode;
}) {
  const graph = useGraphContext();
  const values = graph.sidebarValues.filter(
    (value) => !config.ids || config.ids.includes(value.id),
  );
  const hasNative = values.some(
    (value) =>
      !graph.compiledExpressions.some(
        (expression) => expression.id === value.id,
      ),
  );
  const count = values.filter(
    (value) => !graph.hiddenIds.includes(value.id),
  ).length;
  return (
    <SidebarConfigContext.Provider value={config}>
      <aside
        id={id}
        className="jsxgraph-board-sidebar"
        aria-label={hasNative ? "Graph elements" : "Graph expressions"}
      >
        {config.header !== false && (
          <div className="jsxgraph-board-sidebar-header">
            {config.header === undefined ? (
              <>
                <FunctionSquare size={15} aria-hidden />
                <span>{hasNative ? "Elements" : "Expressions"}</span>
                <small aria-label={`${count} of ${values.length} visible`}>
                  {count}/{values.length}
                </small>
              </>
            ) : typeof config.header === "function" ? (
              config.header(graph)
            ) : (
              config.header
            )}
          </div>
        )}
        <div className="jsxgraph-board-sidebar-items">
          {children ??
            values.map((value) =>
              config.renderRow ? (
                <div key={value.id}>{config.renderRow(value, graph)}</div>
              ) : (
                <GraphSidebarRow key={value.id} id={value.id} config={config} />
              ),
            )}
        </div>
        {config.footer !== undefined && (
          <div className="jsxgraph-board-sidebar-footer">
            {typeof config.footer === "function"
              ? config.footer(graph)
              : config.footer}
          </div>
        )}
      </aside>
    </SidebarConfigContext.Provider>
  );
}

/** Row-specific and graph-wide operations available to sidebar actions. */
export type GraphSidebarActionContext = GraphActionContext & {
  /** The current GraphElement data, or undefined for expressions and elements without data. */
  data?: unknown;
  /** Item represented by this row. */
  value: GraphSidebarItem;
  /** Whether this item is currently visible. */
  visible: boolean;
  /** Whether this item is persistently selected, independent of hover. */
  selected: boolean;
  /** Show or hide this item without deleting it. Hiding clears its selection. */
  setVisible: (visible: boolean) => void;
  /** Select or deselect this item. Hidden items cannot be selected. */
  setSelected: (selected: boolean) => void;
  /** Toggle whether this item is visible. */
  toggleVisibility: () => void;
  /** Toggle persistent selection without changing visibility. */
  toggleSelection: () => void;
  /** True for expressions when onRemoveExpression is supplied. */
  canRemove: boolean;
  /**
   * Request deletion through onRemoveExpression. Returns true if a request was sent,
   * not necessarily accepted. Returns false for a read-only or missing expression.
   * @example onClick: ({ remove }) => { remove(); }
   */
  remove: () => boolean;
};

/** A static option or a value derived from the current row context. */
type ActionOption<T> = T | ((context: GraphSidebarActionContext) => T);

/**
 * Custom action rendered as a button in each sidebar row.
 *
 * @example
 * {
 *   id: "pin",
 *   label: ({ selected }) => selected ? "Unpin" : "Pin",
 *   active: ({ selected }) => selected,
 *   disabled: ({ visible }) => !visible,
 *   onClick: ({ toggleSelection }) => toggleSelection(),
 * }
 */
export type GraphSidebarAction = {
  /** Unique action ID within the array. Also exposed as data-action-id for inspection. */
  id: string;
  /** Accessible button name and native hover title. May depend on row state. */
  label: ActionOption<string>;
  /** Icon component, such as a Lucide icon. Ignored when render is provided. */
  icon?: ComponentType<{
    size?: number;
    strokeWidth?: number;
    "aria-hidden"?: boolean;
  }>;
  /** Render custom non-interactive button content instead of the icon or label. */
  render?: (context: GraphSidebarActionContext) => ReactNode;
  /** Called on activation with the current row context and React mouse event. */
  onClick: (
    context: GraphSidebarActionContext,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
  /** Whether to render this action for the current row. @default true */
  visible?: ActionOption<boolean>;
  /** Whether the button is disabled. @default false */
  disabled?: ActionOption<boolean>;
  /** Optional toggle state, reflected by aria-pressed and active styling. */
  active?: ActionOption<boolean>;
  /** Additional CSS class names, optionally derived from row state. */
  className?: ActionOption<string>;
};

/** Built-in visibility toggle or a custom action definition. */
export type GraphSidebarActionEntry =
  "default" | "visibility" | GraphSidebarAction;

export function GraphSidebarActions({
  actions,
  context,
}: {
  actions: readonly GraphSidebarActionEntry[];
  context: GraphSidebarActionContext;
}) {
  const entries = actions.flatMap((action) =>
    action === "default" ? ["visibility" as const] : [action],
  );
  const seen = new Set<string>();
  return (
    <div className="jsxgraph-board-sidebar-actions">
      {entries.map((action) => {
        const id = typeof action === "string" ? action : action.id;
        if (seen.has(id)) return null;
        seen.add(id);
        if (action === "visibility") {
          const Icon = context.visible ? Eye : EyeOff;
          return (
            <button
              key="visibility"
              type="button"
              className="jsxgraph-board-button jsxgraph-board-sidebar-action jsxgraph-board-sidebar-visibility"
              data-action-id="visibility"
              aria-label={context.value.label}
              aria-pressed={context.visible}
              title={context.visible ? "Hide element" : "Show element"}
              onClick={context.toggleVisibility}
            >
              <Icon size={16} strokeWidth={1.75} aria-hidden />
            </button>
          );
        }
        if (!resolveActionOption(action.visible, context, true)) return null;
        const label = resolveActionOption(action.label, context, "");
        const active =
          action.active === undefined
            ? undefined
            : resolveActionOption(action.active, context, false);
        const Icon = action.icon;
        return (
          <button
            key={action.id}
            type="button"
            className={[
              "jsxgraph-board-button jsxgraph-board-sidebar-action",
              action.id === "visibility"
                ? "jsxgraph-board-sidebar-visibility"
                : "",
              resolveActionOption(action.className, context, ""),
            ]
              .filter(Boolean)
              .join(" ")}
            data-action-id={action.id}
            aria-label={label}
            title={label}
            aria-pressed={active}
            disabled={resolveActionOption(action.disabled, context, false)}
            onClick={(event) => action.onClick(context, event)}
          >
            {action.render ? (
              action.render(context)
            ) : Icon ? (
              <Icon size={16} strokeWidth={1.75} aria-hidden />
            ) : (
              label
            )}
          </button>
        );
      })}
    </div>
  );
}
