import { createContext, useContext, useId, useState, useEffect, useRef, type CSSProperties, type ReactNode, type ComponentType, type MouseEvent, type Dispatch, type RefObject, type SetStateAction } from "react";
import { useCartesianGraph, type CartesianGraphContextValue } from "./CartesianGraphContext.js";
import { createPortal } from "react-dom";
import { FunctionSquare, Eye, EyeOff } from "lucide-react";
import { clampSidebar } from "./graphViewport.js";
import type { GraphValue, SidebarTooltipRenderer, GraphActionContext } from "./graphTypes.js";
import { GraphValueText, type GraphTextField } from "./GraphValueText.js";

/** Display, tooltip, action and resize options for the graph sidebar. */
export type GraphSidebarConfig = {
  /** Custom header; false hides it. */
  header?: ReactNode | ((graph: CartesianGraphContextValue) => ReactNode);
  /** Replace expression rows with custom content. */
  renderRow?: (value: GraphValue, graph: CartesianGraphContextValue) => ReactNode;
  /** Content rendered below the expression list. */
  footer?: ReactNode | ((graph: CartesianGraphContextValue) => ReactNode);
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
  /** Initial sidebar percentage of available space, clamped to 15–60. @default 30 */
  initialWidth?: number;
  /** Enable the keyboard- and pointer-operated resize divider. @default true */
  resizable?: boolean;
};

const SidebarConfigContext = createContext<GraphSidebarConfig>({});

const defaultSidebarFields = ["label"] as const;
const defaultTooltipFields = ["label", "equation", "description", "domain"] as const;

function SidebarItem({ value, config, visible, onToggle, onHoverCurve, onSelectCurve, onSetVisible, onSetSelected, onRemove, canRemove, graphActions, selected, debugKeepTooltips }: {
  value: GraphValue;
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
  const tooltipId = useId();
  const [tooltipTheme, setTooltipTheme] = useState<CSSProperties>({});
  const openTooltip = (element: HTMLButtonElement) => {
    const computed = getComputedStyle(element);
    const tokens = ["--_mf-cartesian-graph-tooltip-background", "--_mf-cartesian-graph-tooltip-foreground", "--_mf-cartesian-graph-tooltip-border", "--_mf-cartesian-graph-tooltip-radius", "--_mf-cartesian-graph-tooltip-shadow", "--_mf-cartesian-graph-muted-foreground", "--_mf-cartesian-graph-tooltip-z-index"];
    setTooltipTheme(Object.fromEntries(tokens.map(token => [token, computed.getPropertyValue(token)])) as CSSProperties);
    setAnchor(element.getBoundingClientRect());
  };
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const fields = config.fields ?? defaultSidebarFields;
  const tooltipFields = config.tooltipFields ?? defaultTooltipFields;
  const enabled = tooltipFields !== false && (!!config.renderTooltip || tooltipFields.some(field => field === "label" || field === "equation" && !!(value.equation ?? value.expression) || field === "description" && !!value.description || field === "domain" && !!value.domain));
  const actions = config.actions ?? (config.showVisibility === false ? [] : ["visibility"] as const);
  return <div className={`cartesian-graph-expression${selected ? " cartesian-graph-expression-selected" : ""}${!visible ? " cartesian-graph-expression-hidden" : ""}`} data-hidden={!visible} data-selected={selected} style={{ "--_mf-cartesian-graph-curve-color": value.color } as React.CSSProperties} onMouseEnter={() => onHoverCurve(visible ? value.id : null)} onMouseLeave={() => onHoverCurve(null)}>
    {config.showColor !== false && <span className="cartesian-graph-dot" style={{ background: value.color, opacity: visible ? 1 : 0.25 }} />}
    <button type="button" className="cartesian-graph-button cartesian-graph-fields cartesian-graph-tooltip-trigger"
      aria-label={`Select ${value.label}`}
      aria-pressed={selected}
      aria-disabled={!visible}
      onClick={() => { if (visible) onSelectCurve(); }}
      aria-describedby={anchor && enabled ? tooltipId : undefined}
      onMouseEnter={event => openTooltip(event.currentTarget)}
      onMouseLeave={() => { if (!debugKeepTooltips) setAnchor(null); }}
      onFocus={event => openTooltip(event.currentTarget)}
      onBlur={() => { if (!debugKeepTooltips) setAnchor(null); }}
      onKeyDown={event => { if (event.key === "Escape") setAnchor(null); }}>
      <GraphValueText value={value} fields={fields} />
    </button>
    {actions.length > 0 && <GraphSidebarActions actions={actions} context={{ ...graphActions, value, visible, selected, setVisible: onSetVisible, setSelected: onSetSelected, toggleVisibility: onToggle, toggleSelection: onSelectCurve, canRemove, remove: onRemove }} />}
    {anchor && enabled && createPortal(
      <div id={tooltipId} role="tooltip" className="cartesian-graph-tooltip" style={{
        ...tooltipTheme,
        left: Math.max(8, Math.min(anchor.left, window.innerWidth - Math.min(320, window.innerWidth - 16) - 8)),
        ...(anchor.bottom + 180 < window.innerHeight ? { top: anchor.bottom + 6 } : { bottom: window.innerHeight - anchor.top + 6 }),
      }}>
        {config.renderTooltip ? config.renderTooltip({ value, visible }) : <GraphValueText value={value} fields={tooltipFields} />}
      </div>, document.body)}
  </div>;
}

/** A reusable expression row connected to the nearest graph. */
export function GraphSidebarRow({ id, config }: { id: string; config?: GraphSidebarConfig }) {
  const inherited = useContext(SidebarConfigContext);
  const resolved = { ...inherited, ...config };
  const graph = useCartesianGraph();
  const value = graph.sidebarValues.find(value => value.id === id);
  if (!value) return null;
  const visible = !graph.hiddenIds.includes(id);
  const selected = graph.selectedId === id;
  return <SidebarItem key={`${id}:${graph.inspectionReset}`} value={value} config={resolved} visible={visible} selected={selected}
    debugKeepTooltips={graph.debugKeepTooltips} onHoverCurve={graph.setHovered}
    onToggle={() => graph.setVisible(id,!visible)} onSelectCurve={() => graph.setSelected(id,!selected)}
    onSetVisible={next => graph.setVisible(id,next)} onSetSelected={next => graph.setSelected(id,next)}
    onRemove={() => graph.remove(id)} canRemove={graph.canResetValues && graph.values.some(value => value.id === id)} graphActions={graph} />;
}

/** Standalone sidebar presentation using the shared graph context. */
export function GraphSidebar({ id, config = {}, children }: { id?: string; config?: GraphSidebarConfig; children?: ReactNode }) {
  const graph = useCartesianGraph();
  const values = graph.sidebarValues.filter(value => !config.ids || config.ids.includes(value.id));
  const hasNative = values.some(value => !graph.compiledValues.some(expression => expression.id === value.id));
  const count = values.filter(value => !graph.hiddenIds.includes(value.id)).length;
  return <SidebarConfigContext.Provider value={config}><aside id={id} className="cartesian-graph-sidebar" aria-label={hasNative ? "Graph elements" : "Graph expressions"}>
    {config.header !== false && <div className="cartesian-graph-sidebar-header">{config.header === undefined ? <><FunctionSquare size={15} aria-hidden /><span>{hasNative ? "Elements" : "Expressions"}</span><small aria-label={`${count} of ${values.length} visible`}>{count}/{values.length}</small></> : typeof config.header === "function" ? config.header(graph) : config.header}</div>}
    <div className="cartesian-graph-sidebar-items">{children ?? values.map(value => config.renderRow ? <div key={value.id}>{config.renderRow(value,graph)}</div> : <GraphSidebarRow key={value.id} id={value.id} config={config} />)}</div>
    {config.footer !== undefined && <div className="cartesian-graph-sidebar-footer">{typeof config.footer === "function" ? config.footer(graph) : config.footer}</div>}
  </aside></SidebarConfigContext.Provider>;
}

/** Expression-specific and graph-wide operations available to sidebar actions. */
export type GraphSidebarActionContext = GraphActionContext & {
  /** Expression represented by this row. */
  value: GraphValue;
  /** Whether this expression is currently plotted. */
  visible: boolean;
  /** Whether this expression is persistently selected, independent of hover. */
  selected: boolean;
  /** Show or hide this curve without deleting it. Hiding clears its selection. */
  setVisible: (visible: boolean) => void;
  /** Select or deselect this expression. Hidden expressions cannot be selected. */
  setSelected: (selected: boolean) => void;
  /** Toggle whether this expression is plotted. */
  toggleVisibility: () => void;
  /** Toggle persistent selection without changing visibility. */
  toggleSelection: () => void;
  /** True for function values when onValuesChange is supplied. */
  canRemove: boolean;
  /**
   * Request deletion through onValuesChange. Returns true if a request was sent,
   * not necessarily accepted. Returns false for a read-only or missing expression.
   * @example onClick: ({ remove }) => { remove(); }
   */
  remove: () => boolean;
};

/** A static option or a value derived from the current row context. */
type ActionOption<T> = T | ((context: GraphSidebarActionContext) => T);

/**
 * Custom action rendered as a button in each expression row.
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
  icon?: ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;
  /** Render custom non-interactive button content instead of the icon or label. */
  render?: (context: GraphSidebarActionContext) => ReactNode;
  /** Called on activation with the current row context and React mouse event. */
  onClick: (context: GraphSidebarActionContext, event: MouseEvent<HTMLButtonElement>) => void;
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
export type GraphSidebarActionEntry = "default" | "visibility" | GraphSidebarAction;

function resolve<T>(option: ActionOption<T> | undefined, context: GraphSidebarActionContext, fallback: T): T {
  return option === undefined ? fallback : typeof option === "function" ? (option as (context: GraphSidebarActionContext) => T)(context) : option;
}

export function GraphSidebarActions({ actions, context }: {
  actions: readonly GraphSidebarActionEntry[];
  context: GraphSidebarActionContext;
}) {
  const entries = actions.flatMap(action => action === "default" ? ["visibility" as const] : [action]);
  const seen = new Set<string>();
  return <div className="cartesian-graph-sidebar-actions">
    {entries.map(action => {
      const id = typeof action === "string" ? action : action.id;
      if (seen.has(id)) return null;
      seen.add(id);
      if (action === "visibility") {
        const Icon = context.visible ? Eye : EyeOff;
        return <button key="visibility" type="button" className="cartesian-graph-button cartesian-graph-sidebar-action cartesian-graph-sidebar-visibility" data-action-id="visibility" aria-label={context.value.label} aria-pressed={context.visible} title={context.visible ? "Hide element" : "Show element"} onClick={context.toggleVisibility}><Icon size={16} strokeWidth={1.75} aria-hidden /></button>;
      }
      if (!resolve(action.visible, context, true)) return null;
      const label = resolve(action.label, context, "");
      const active = action.active === undefined ? undefined : resolve(action.active, context, false);
      const Icon = action.icon;
      return <button key={action.id} type="button"
        className={["cartesian-graph-button cartesian-graph-sidebar-action", action.id === "visibility" ? "cartesian-graph-sidebar-visibility" : "", resolve(action.className, context, "")].filter(Boolean).join(" ")}
        data-action-id={action.id}
        aria-label={label}
        title={label}
        aria-pressed={active}
        disabled={resolve(action.disabled, context, false)}
        onClick={event => action.onClick(context, event)}>
        {action.render ? action.render(context) : Icon ? <Icon size={16} strokeWidth={1.75} aria-hidden /> : label}
      </button>;
    })}
  </div>;
}

export function useGraphSidebarResize(container: RefObject<HTMLDivElement | null>, initialWidth = 30) {
  const [sidebarSize, setSidebarSize] = useState(() => clampSidebar(initialWidth));
  const [stacked, setStacked] = useState(false);
  const resizeDrag = useRef<{ position: number; size: number; extent: number; stacked: boolean } | null>(null);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const update = () => setStacked(node.clientWidth <= 520);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [container]);

  return { sidebarSize, setSidebarSize, stacked, resizeDrag };
}

export function CartesianGraphDivider({ id, container, sidebarSize, setSidebarSize, stacked, resizeDrag, initialWidth }: {
  id: string;
  container: RefObject<HTMLDivElement | null>;
  sidebarSize: number;
  setSidebarSize: Dispatch<SetStateAction<number>>;
  stacked: boolean;
  resizeDrag: RefObject<{position:number;size:number;extent:number;stacked:boolean} | null>;
  initialWidth: number;
}) {
  return <div
      className="cartesian-graph-divider"
      role="separator"
      tabIndex={0}
      aria-label="Resize graph sidebar"
      aria-controls={`cartesian-graph-sidebar-${id}`}
      aria-orientation={stacked ? "horizontal" : "vertical"}
      aria-valuemin={15}
      aria-valuemax={60}
      aria-valuenow={Math.round(sidebarSize)}
      aria-valuetext={`${Math.round(sidebarSize)}%`}
      onPointerDown={event => {
        if (event.button !== 0 || !container.current) return;
        const extent = (stacked ? container.current.clientHeight : container.current.clientWidth) - 8;
        if (extent <= 0) return;
        resizeDrag.current = { position: stacked ? event.clientY : event.clientX, size: sidebarSize, extent, stacked };
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault();
      }}
      onPointerMove={event => {
        const drag = resizeDrag.current;
        if (!drag) return;
        const delta = (drag.stacked ? event.clientY : event.clientX) - drag.position;
        setSidebarSize(clampSidebar(drag.size + delta / drag.extent * 100));
      }}
      onPointerUp={() => { resizeDrag.current = null; }}
      onPointerCancel={() => { resizeDrag.current = null; }}
      onLostPointerCapture={() => { resizeDrag.current = null; }}
      onDoubleClick={() => setSidebarSize(clampSidebar(initialWidth))}
      onKeyDown={event => {
        const decrease = stacked ? "ArrowUp" : "ArrowLeft";
        const increase = stacked ? "ArrowDown" : "ArrowRight";
        if (event.key === decrease || event.key === increase) {
          event.preventDefault();
          setSidebarSize(size => clampSidebar(size + (event.key === decrease ? -5 : 5)));
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          setSidebarSize(event.key === "Home" ? 15 : 60);
        }
      }}
    ><span aria-hidden="true" /></div>;
}
