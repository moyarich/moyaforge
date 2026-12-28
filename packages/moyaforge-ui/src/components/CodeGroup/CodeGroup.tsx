import "./CodeGroup.css";
import "./CodeGroupTabs.css";
import { CodeTab, type CodeTabProps } from "./CodeTab.js";
export { CodeTab, type CodeTabProps } from "./CodeTab.js";
import { CodeCopyIcon } from "../CodeBlock/CodeCopyIcon.js";
import { CopyButton } from "../CopyButton/CopyButton.js";
import { CodeGroupContext } from "../CodeBlock/CodeBlock.js";
import {
  Children,
  forwardRef,
  useImperativeHandle,
  isValidElement,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";

/** Options for a keyboard-accessible group of CodeTab children. */
export interface CodeGroupProps {
  /** Direct CodeTab children, in display order. */
  children: ReactNode;
  /** Accessible tab list name. @default "Code examples" */
  label?: string;
  activeTab?: string;
  defaultActiveTab?: string;
  onActiveTabChange?: (label: string) => void;
}
/**
 * Display alternative code snippets as tabs; copying uses the selected panel.
 * @example
 * <CodeGroup><CodeTab label="npm"><pre>npm install</pre></CodeTab></CodeGroup>
 */
export interface CodeGroupHandle {
  setActiveTab(label: string): void;
}

export const CodeGroup = forwardRef<CodeGroupHandle, CodeGroupProps>(
  function CodeGroup(
    {
      children,
      label = "Code examples",
      activeTab,
      defaultActiveTab,
      onActiveTabChange,
    },
    ref,
  ) {
    const tabs = Children.toArray(children)
      .filter(
        (child): child is ReactElement<CodeTabProps> =>
          isValidElement(child) && child.type === CodeTab,
      )
      .map((child) => ({
        label: child.props.label,
        content: child.props.children,
      }));
    const [selected, setSelected] = useState(defaultActiveTab);
    const select = (label: string) => {
      if (!tabs.some((tab) => tab.label === label)) return;
      if (activeTab === undefined) setSelected(label);
      onActiveTabChange?.(label);
    };
    useImperativeHandle(ref, () => ({ setActiveTab: select }));
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    if (!tabs.length) return null;
    const active = Math.max(
      0,
      tabs.findIndex((tab) => tab.label === (activeTab ?? selected)),
    );
    const keyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      const next =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? tabs.length - 1
            : event.key === "ArrowRight"
              ? (active + 1) % tabs.length
              : event.key === "ArrowLeft"
                ? (active - 1 + tabs.length) % tabs.length
                : -1;
      if (next < 0) return;
      event.preventDefault();
      select(tabs[next].label);
      event.currentTarget.parentElement
        ?.querySelectorAll<HTMLButtonElement>('button[role="tab"]')
        [next]?.focus();
    };
    return (
      <div className="mf-code-group" ref={root}>
        <div className="mf-code-toolbar">
          <div role="tablist" aria-label={label} className="mf-code-tabs">
            {tabs.map((tab, index) => (
              <button
                type="button"
                role="tab"
                key={index}
                id={`${id}-tab-${index}`}
                aria-controls={`${id}-panel-${index}`}
                aria-selected={active === index}
                className={
                  active === index
                    ? "mf-code-tab mf-code-tab--active"
                    : "mf-code-tab"
                }
                tabIndex={active === index ? 0 : -1}
                onClick={() => select(tab.label)}
                onKeyDown={keyDown}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <CopyButton
            icon={<CodeCopyIcon />}
            className="mf-code-copy"
            aria-label={`Copy ${tabs[active].label} code`}
            getValue={() => {
              const panel = root.current?.querySelector(
                '[role="tabpanel"]:not([hidden])',
              );
              return (
                panel?.querySelector("pre")?.textContent ??
                panel?.textContent ??
                ""
              );
            }}
          />
        </div>
        <CodeGroupContext.Provider value={true}>
          {tabs.map((tab, index) => (
            <div
              role="tabpanel"
              key={index}
              id={`${id}-panel-${index}`}
              aria-labelledby={`${id}-tab-${index}`}
              hidden={active !== index}
              className="mf-code-panel"
              data-moyaforge-code-panel=""
            >
              {tab.content}
            </div>
          ))}
        </CodeGroupContext.Provider>
      </div>
    );
  },
);
