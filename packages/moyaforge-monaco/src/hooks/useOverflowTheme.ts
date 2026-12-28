import { useEffect } from "react";
import "../styles/MonacoOverflow.css";

const hosts = new WeakMap<HTMLElement, number>();

/** Subscribe dedicated overflow nodes to Monaco's generated theme stylesheet. */
export function useOverflowTheme(host?: HTMLElement | null) {
  useEffect(() => {
    if (
      !host ||
      host === host.ownerDocument?.body ||
      host === host.ownerDocument?.documentElement
    )
      return;
    const count = hosts.get(host) ?? 0;
    if (!count && host.classList.contains("monaco-component")) return;
    hosts.set(host, count + 1);
    host.classList.add("monaco-component", "mf-monaco-overflow");
    return () => {
      const remaining = (hosts.get(host) ?? 1) - 1;
      if (remaining) hosts.set(host, remaining);
      else {
        hosts.delete(host);
        host.classList.remove("monaco-component", "mf-monaco-overflow");
      }
    };
  }, [host]);
}
