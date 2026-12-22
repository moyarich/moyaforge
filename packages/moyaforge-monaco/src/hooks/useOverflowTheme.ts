import { useEffect } from "react";
import "../styles/MonacoOverflow.css";

const scopedWidgets = new WeakSet<Element>();
const hosts = new WeakMap<HTMLElement, number>();

/** Subscribe dedicated overflow nodes to Monaco's generated theme stylesheet. */
export function useOverflowTheme(host?: HTMLElement | null) {
  useEffect(() => {
    if (!host || host === host.ownerDocument?.body ||
        host === host.ownerDocument?.documentElement) return;
    const count = hosts.get(host) ?? 0;
    if (!count && host.classList.contains("monaco-component")) return;
    hosts.set(host, count + 1);
    host.classList.add("monaco-component", "mf-monaco-overflow");
    // Monaco replaces this container on file switches. Restore the ancestor
    // selector used by its native hover, markdown and color picker styles.
    const scopeWidgets = () => {
      for (const node of host.querySelectorAll(":scope > .overflowingContentWidgets:not(.monaco-editor)")) {
        node.classList.add("monaco-editor");
        scopedWidgets.add(node);
      }
    };
    const observer = new MutationObserver(scopeWidgets);
    observer.observe(host, { childList: true });
    scopeWidgets();
    return () => {
      observer.disconnect();
      const remaining = (hosts.get(host) ?? 1) - 1;
      if (remaining) hosts.set(host, remaining);
      else {
        hosts.delete(host);
        for (const node of host.children) {
          if (scopedWidgets.delete(node)) node.classList.remove("monaco-editor");
        }
        host.classList.remove("monaco-component", "mf-monaco-overflow");
      }
    };
  }, [host]);
}
