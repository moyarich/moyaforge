import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
export const clampSidebar = (size: number) =>
  Math.min(60, Math.max(15, Number.isFinite(size) ? size : 30));

export function useGraphSidebarResize(
  container: RefObject<HTMLDivElement | null>,
  initialWidth = 30,
) {
  const [sidebarSize, setSidebarSize] = useState(() =>
    clampSidebar(initialWidth),
  );
  const [stacked, setStacked] = useState(false);
  const resizeDrag = useRef<{
    position: number;
    size: number;
    extent: number;
    stacked: boolean;
  } | null>(null);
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

export function GraphDivider({
  id,
  container,
  sidebarSize,
  setSidebarSize,
  stacked,
  resizeDrag,
  initialWidth,
}: {
  id: string;
  container: RefObject<HTMLDivElement | null>;
  sidebarSize: number;
  setSidebarSize: Dispatch<SetStateAction<number>>;
  stacked: boolean;
  resizeDrag: RefObject<{
    position: number;
    size: number;
    extent: number;
    stacked: boolean;
  } | null>;
  initialWidth: number;
}) {
  return (
    <div
      className="jsxgraph-board-divider"
      role="separator"
      tabIndex={0}
      aria-label="Resize graph sidebar"
      aria-controls={`jsxgraph-board-sidebar-${id}`}
      aria-orientation={stacked ? "horizontal" : "vertical"}
      aria-valuemin={15}
      aria-valuemax={60}
      aria-valuenow={Math.round(sidebarSize)}
      aria-valuetext={`${Math.round(sidebarSize)}%`}
      onPointerDown={(event) => {
        if (event.button !== 0 || !container.current) return;
        const extent =
          (stacked
            ? container.current.clientHeight
            : container.current.clientWidth) - 8;
        if (extent <= 0) return;
        resizeDrag.current = {
          position: stacked ? event.clientY : event.clientX,
          size: sidebarSize,
          extent,
          stacked,
        };
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault();
      }}
      onPointerMove={(event) => {
        const drag = resizeDrag.current;
        if (!drag) return;
        const delta =
          (drag.stacked ? event.clientY : event.clientX) - drag.position;
        setSidebarSize(clampSidebar(drag.size + (delta / drag.extent) * 100));
      }}
      onPointerUp={() => {
        resizeDrag.current = null;
      }}
      onPointerCancel={() => {
        resizeDrag.current = null;
      }}
      onLostPointerCapture={() => {
        resizeDrag.current = null;
      }}
      onDoubleClick={() => setSidebarSize(clampSidebar(initialWidth))}
      onKeyDown={(event) => {
        const decrease = stacked ? "ArrowUp" : "ArrowLeft";
        const increase = stacked ? "ArrowDown" : "ArrowRight";
        if (event.key === decrease || event.key === increase) {
          event.preventDefault();
          setSidebarSize((size) =>
            clampSidebar(size + (event.key === decrease ? -5 : 5)),
          );
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          setSidebarSize(event.key === "Home" ? 15 : 60);
        }
      }}
    >
      <span aria-hidden="true" />
    </div>
  );
}
