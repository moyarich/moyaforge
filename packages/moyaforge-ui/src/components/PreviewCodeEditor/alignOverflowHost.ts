/** Absolute content widgets use editor coordinates even outside the pane. */
export function alignOverflowHost(editor: HTMLElement, host: HTMLElement) {
  const win = editor.ownerDocument.defaultView!;
  const update = () => {
    const rect = editor.getBoundingClientRect();
    Object.assign(host.style, {
      left: rect.left + "px",
      top: rect.top + "px",
      width: rect.width + "px",
      height: rect.height + "px",
      visibility: rect.width && rect.height ? "visible" : "hidden",
    });
  };
  const observer = new ResizeObserver(update);
  observer.observe(editor);
  win.addEventListener("scroll", update, true);
  win.addEventListener("resize", update);
  update();
  return () => {
    observer.disconnect();
    win.removeEventListener("scroll", update, true);
    win.removeEventListener("resize", update);
    host.style.removeProperty("visibility");
    for (const property of ["left", "top", "width", "height"])
      host.style.removeProperty(property);
  };
}
