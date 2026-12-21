type Bounds = Pick<DOMRectReadOnly, "top" | "right" | "bottom" | "left">;

const gap = 6;
const viewportPadding = 8;

/** Align to the trigger's right edge, preferring below unless above has more room. */
export function positionConsolePopover(
  trigger: Bounds,
  menu: { width: number; height: number },
  viewport: { width: number; height: number },
) {
  const below = Math.max(
    0,
    viewport.height - trigger.bottom - gap - viewportPadding,
  );
  const above = Math.max(0, trigger.top - gap - viewportPadding);
  const openAbove = menu.height > below && above > below;
  const maxHeight = openAbove ? above : below;
  return {
    left: Math.max(
      viewportPadding,
      Math.min(
        trigger.right - menu.width,
        viewport.width - menu.width - viewportPadding,
      ),
    ),
    top: openAbove
      ? trigger.top - gap - Math.min(menu.height, maxHeight)
      : trigger.bottom + gap,
    maxHeight,
  };
}

/**
 * Console 0.3.0 uses an implicit CSS anchor, which can place the native popover
 * incorrectly in scrolling and resizable hosts. Position just its level menu
 * relative to the viewport without replacing its selection or dismissal logic.
 */
export function bindConsolePopoverPositioning(workspace: HTMLElement) {
  const view = workspace.ownerDocument.defaultView;
  if (!view) return () => {};
  let active: HTMLElement | null = null;
  let frame = 0;

  const stop = () => {
    view.cancelAnimationFrame(frame);
    if (active) {
      active.style.removeProperty("top");
      active.style.removeProperty("left");
      active.style.removeProperty("max-height");
      active = null;
    }
  };

  function update() {
    const menu = active;
    if (!menu?.isConnected || !menu.matches(":popover-open")) {
      stop();
      return;
    }
    const trigger = menu.parentElement?.querySelector<HTMLButtonElement>(
      ".console-filtering-trigger",
    );
    const viewport = workspace.ownerDocument.documentElement;
    const bounds = trigger?.getBoundingClientRect();
    if (
      !bounds ||
      !bounds.width ||
      !bounds.height ||
      bounds.bottom <= 0 ||
      bounds.top >= viewport.clientHeight ||
      bounds.right <= 0 ||
      bounds.left >= viewport.clientWidth
    ) {
      menu.hidePopover();
      stop();
      return;
    }

    const { left, top, maxHeight } = positionConsolePopover(
      bounds,
      {
        width: menu.getBoundingClientRect().width,
        height: menu.scrollHeight + menu.offsetHeight - menu.clientHeight,
      },
      { width: viewport.clientWidth, height: viewport.clientHeight },
    );

    for (const [property, value] of [
      ["left", left],
      ["top", top],
      ["max-height", maxHeight],
    ] as const) {
      const pixels = `${value}px`;
      if (menu.style.getPropertyValue(property) !== pixels) {
        menu.style.setProperty(property, pixels);
      }
    }

    // Track the anchor while open, including shifts caused by nested splitters,
    // scrolling, and layout changes that do not resize the trigger itself.
    frame = view!.requestAnimationFrame(update);
  }

  function handleToggle(event: Event) {
    const menu = event.target;
    if (
      !(menu instanceof view!.HTMLElement) ||
      !menu.matches(
        ".mf-preview-code-editor-console .console-filtering-method-popover",
      ) ||
      menu.closest(".mf-preview-code-editor-dialog") !== workspace
    ) {
      return;
    }
    if (menu.matches(":popover-open")) {
      stop();
      active = menu;
      update();
    } else if (active === menu) {
      stop();
    }
  }

  // Native toggle does not bubble; capture it at the workspace boundary.
  workspace.addEventListener("toggle", handleToggle, true);
  return () => {
    workspace.removeEventListener("toggle", handleToggle, true);
    stop();
  };
}
