import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import JXG from "jsxgraph";
import type {
  GraphBoard,
  GraphEngine,
  registerGraphBoardCleanup,
} from "./GraphBoard.js";
import type { CompiledGraphExpression } from "./graphTypes.js";
import { GraphValueText, type GraphTextField } from "./GraphValueText.js";
import { inDomain, type Point } from "./graphExpressions.js";
import { GraphInfobox } from "./GraphInfobox.js";

export type GraphHit = {
  value: CompiledGraphExpression;
  point: JXG.Point;
  kind: "curve" | "point";
  x: number;
  y: number;
  sx: number;
  sy: number;
  distance: number;
};

/** Read the live JSXGraph point, without projecting or copying coordinates. */
export function readGraphHit(
  board: GraphBoard,
  value: CompiledGraphExpression,
  point: JXG.Point,
  kind: GraphHit["kind"],
  hover?: Point,
): GraphHit | undefined {
  if (board.objects[point.id] !== point) return undefined;
  const [, x, y] = point.coords.usrCoords;
  const [, sx, sy] = point.coords.scrCoords;
  if (
    ![x, y, sx, sy].every(Number.isFinite) ||
    sx < 0 ||
    sy < 0 ||
    sx > board.canvasWidth ||
    sy > board.canvasHeight
  )
    return undefined;
  if (kind === "curve" && !inDomain(value, x)) return undefined;
  return {
    value,
    point,
    kind,
    x,
    y,
    sx,
    sy,
    distance: hover ? Math.hypot(sx - hover.x, sy - hover.y) : 0,
  };
}

/**
 * Find managed geometry under a pointer and move matching gliders to the projected position.
 * @param hover - Board-relative screen pixels, or `null` when the pointer leaves.
 * @param underMouse - Native hits for this event. Omit to repeat hit testing after a viewport change.
 * @returns Candidates for {@link nearestGraphHit}, with distances in pixels.
 */
export function inspectGraph(
  board: GraphBoard | null,
  curves: GraphEngine["curves"] | undefined,
  points: GraphEngine["points"] | undefined,
  hover: Point | null,
  hidden: readonly string[],
  underMouse?: ReadonlySet<unknown>,
): GraphHit[] {
  if (!board || !hover) return [];
  const hits: GraphHit[] = [];
  const add = (
    value: CompiledGraphExpression,
    point: JXG.Point,
    kind: GraphHit["kind"],
  ) => {
    if (hidden.includes(value.id)) return;
    const hit = readGraphHit(board, value, point, kind, hover);
    if (hit) hits.push(hit);
  };
  for (const { point, definition } of points?.values() ?? []) {
    // The runtime Point method is missing in JSXGraph's declaration.
    if (
      !(underMouse
        ? underMouse.has(point)
        : (
            point as unknown as { hasPoint: (x: number, y: number) => boolean }
          ).hasPoint(hover.x, hover.y))
    )
      continue;
    add(definition.expression, point, "point");
  }
  for (const element of curves?.values() ?? []) {
    const { expressionSource: source, inspectionGlider } = element;
    if (
      hidden.includes(source.id) ||
      !(underMouse
        ? underMouse.has(element)
        : element.hasPoint(hover.x, hover.y))
    )
      continue;
    inspectionGlider.setPositionDirectly(JXG.COORDS_BY_SCREEN, [
      hover.x,
      hover.y,
    ]);
    add(source, inspectionGlider, "curve");
  }
  return hits;
}

/** Choose the nearest native hit, preferring the sidebar selection at exact ties. */
export function nearestGraphHit(
  hits: readonly GraphHit[],
  focused: string | null,
) {
  return hits.reduce<GraphHit | undefined>(
    (best, hit) =>
      !best ||
      hit.distance < best.distance ||
      (hit.distance === best.distance &&
        hit.value.id === focused &&
        best.value.id !== focused)
        ? hit
        : best,
    undefined,
  );
}

/** Native point/glider context, also used by managed expression infoboxes. */
export type GraphInfoboxContext<T = JXG.Point> = {
  board: GraphBoard;
  /** Native element supplying the infobox position. */
  element: T;
  /** Horizontal coordinate in board units. */
  x: number;
  /** Vertical coordinate in board units. */
  y: number;
  /** Compiled expression for managed curves and points. Absent for standalone native points. */
  value?: CompiledGraphExpression;
  /** Native infoboxText, when provided. */
  text?: string;
};
/** Return null, undefined or false to suppress infobox content. */
export type GraphInfoboxRenderer<T = JXG.Point> = (
  context: GraphInfoboxContext<T>,
) => ReactNode;

// Native element identity already scopes each renderer to its board.
const elementRenderers = new WeakMap<object, GraphInfoboxRenderer>();
export function registerElementInfobox<T>(
  element: T,
  render: GraphInfoboxRenderer<T>,
) {
  if (!element || typeof element !== "object") return () => {};
  const renderer = render as unknown as GraphInfoboxRenderer;
  elementRenderers.set(element, renderer);
  return () => {
    if (elementRenderers.get(element) === renderer)
      elementRenderers.delete(element);
  };
}

type InfoboxContent = GraphInfoboxContext & { coordinates?: string };
/** Last native point reported by JSXGraph; a competing managed anchor may need to yield. */
export type NativeInfoboxCandidate = { point: JXG.Point; displaced: boolean };

/** Default expression presentation, using the same standalone infobox as native points. */
export function GraphInfoboxContent({
  hit,
  fields = ["label"],
  showCoordinates = true,
  coordinatePrecision = 5,
}: {
  hit: Pick<GraphHit, "value" | "x" | "y">;
  fields?: readonly GraphTextField[];
  showCoordinates?: boolean;
  coordinatePrecision?: number;
}) {
  const precision = Number.isFinite(coordinatePrecision)
    ? Math.max(1, Math.min(15, Math.trunc(coordinatePrecision)))
    : 5;
  return (
    <GraphInfobox color={hit.value.color}>
      {fields.length > 0 && (
        <div className="jsxgraph-board-hit-details">
          <GraphValueText value={hit.value} fields={fields} />
        </div>
      )}
      {showCoordinates && (
        <span className="jsxgraph-board-hit-coordinates">{`(${Number(hit.x.toPrecision(precision))}, ${Number(hit.y.toPrecision(precision))})`}</span>
      )}
    </GraphInfobox>
  );
}

/** One native callback path, one active content record and one portal per board. */
export function GraphBoardInfobox({
  board,
  hit,
  fields,
  showCoordinates,
  precision,
  renderInfobox,
  nativePoint,
  registerCleanup,
}: {
  board: GraphBoard;
  hit?: GraphHit;
  fields?: readonly GraphTextField[];
  showCoordinates: boolean;
  precision?: number;
  renderInfobox?: GraphInfoboxRenderer;
  nativePoint: RefObject<NativeInfoboxCandidate | undefined>;
  registerCleanup: typeof registerGraphBoardCleanup;
}) {
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const [content, setContent] = useState<InfoboxContent>();
  // Synchronous pointer to the current native callback record, not a second ownership model.
  const current = useRef<InfoboxContent | undefined>(undefined);
  // Only managed gliders/points require activation and deactivation by React.
  const anchor = useRef<GraphHit | undefined>(undefined);
  const publish = (next: InfoboxContent | undefined) => {
    current.current = next;
    setContent(next);
  };
  const deactivate = () => {
    const previous = anchor.current;
    anchor.current = undefined;
    if (previous && board.objects[previous.point.id] === previous.point) {
      previous.point.setAttribute({
        showInfobox: false,
        ...(previous.kind === "curve" ? { visible: false } : {}),
      });
    }
    return previous;
  };

  useLayoutEffect(() => {
    const node = board.infobox.rendNode;
    const target = document.createElement("div");
    target.className = "react-infobox-root";
    setPortalHost(target);
    const highlight = board.highlightInfobox;
    const highlightCustom = board.highlightCustomInfobox;
    const detach = () => {
      if (target.parentNode !== node) return;
      target.remove();
      node.classList.remove("jsxgraph-board-native-infobox");
      node.removeAttribute("role");
      node.removeAttribute("data-curve-id");
      node.style.removeProperty("--_mf-jsxgraph-board-curve-color");
    };
    const update = (
      element: unknown,
      text: Pick<InfoboxContent, "coordinates" | "text">,
    ) => {
      if (!(element instanceof JXG.Point)) return false;
      const value =
        anchor.current?.point === element ? anchor.current.value : undefined;
      if (!value) nativePoint.current = { point: element, displaced: false };
      else if (nativePoint.current) nativePoint.current.displaced = true;
      const [, x, y] = element.coords.usrCoords;
      node.classList.add("jsxgraph-board-native-infobox");
      if (target.parentNode !== node) node.replaceChildren(target);
      if (value) {
        node.setAttribute("data-curve-id", value.id);
        node.style.setProperty("--_mf-jsxgraph-board-curve-color", value.color);
      } else {
        node.removeAttribute("data-curve-id");
        node.style.removeProperty("--_mf-jsxgraph-board-curve-color");
      }
      publish({ board, element, x, y, value, ...text });
      return true;
    };
    const reactHighlight: typeof highlight = (x, y, element) => {
      if (update(element, { coordinates: `(${x}, ${y})` })) return board;
      detach();
      nativePoint.current = undefined;
      publish(undefined);
      return highlight.call(board, x, y, element);
    };
    const reactCustom: typeof highlightCustom = (text, element) => {
      if (update(element, { text })) return board;
      detach();
      nativePoint.current = undefined;
      publish(undefined);
      return highlightCustom.call(board, text, element);
    };
    board.highlightInfobox = reactHighlight;
    board.highlightCustomInfobox = reactCustom;
    return registerCleanup(board, () => {
      deactivate();
      if (target.parentNode === node) board.displayInfobox(false);
      detach();
      nativePoint.current = undefined;
      current.current = undefined;
      if (board.highlightInfobox === reactHighlight)
        board.highlightInfobox = highlight;
      if (board.highlightCustomInfobox === reactCustom)
        board.highlightCustomInfobox = highlightCustom;
    });
  }, [board, nativePoint, registerCleanup]);

  useLayoutEffect(() => {
    if (!portalHost) return;
    if (!hit || board.objects[hit.point.id] !== hit.point) {
      const previous = deactivate();
      if (previous && current.current?.element === previous.point) {
        board.displayInfobox(false);
        publish(undefined);
      }
      return;
    }
    const changedPoint = anchor.current?.point !== hit.point;
    if (changedPoint) deactivate();
    anchor.current = hit;
    if (hit.kind === "curve") {
      const style = getComputedStyle(board.infobox.rendNode);
      const size =
        Number.parseFloat(
          style.getPropertyValue("--mf-jsxgraph-board-coordinate-size"),
        ) || 9;
      const ring =
        style.getPropertyValue("--mf-jsxgraph-board-coordinate-ring").trim() ||
        style.getPropertyValue("--_mf-jsxgraph-board-background").trim() ||
        "#fff";
      hit.point.setAttribute({
        showInfobox: true,
        visible: true,
        size: size / 2,
        strokeWidth: 2,
        strokeColor: ring,
        fillColor: hit.value.color,
        ...(!hit.value.integerOnly && hit.value.gliderAttributes),
      });
    } else if (changedPoint || hit.point.getAttribute("showInfobox") !== true) {
      hit.point.setAttribute({ showInfobox: true });
    }
    // Both managed and consumer geometry reach the same native callback.
    board.updateInfobox(hit.point);
  }, [board, hit, portalHost]);

  const context =
    content && board.objects[content.element.id] === content.element
      ? content
      : undefined;
  const renderer =
    context && (elementRenderers.get(context.element) ?? renderInfobox);
  const body = !context ? null : renderer ? (
    renderer(context)
  ) : context.value ? (
    <GraphInfoboxContent
      hit={{ value: context.value, x: context.x, y: context.y }}
      fields={fields}
      showCoordinates={showCoordinates}
      coordinatePrecision={precision}
    />
  ) : (
    <GraphInfobox custom>
      {context.text !== undefined ? (
        <span dangerouslySetInnerHTML={{ __html: context.text }} />
      ) : (
        <span className="jsxgraph-board-hit-coordinates">
          {context.coordinates}
        </span>
      )}
    </GraphInfobox>
  );
  useLayoutEffect(() => {
    const node = board.infobox.rendNode;
    if (portalHost?.parentNode !== node) return;
    if (body === null || body === undefined || body === false) {
      // Do not hide a fresh callback that has not committed its content yet.
      if (current.current === content) {
        node.removeAttribute("role");
        board.displayInfobox(false);
      }
    } else {
      node.setAttribute("role", "tooltip");
      (board.infobox as JXG.Text & { updateSize(): void }).updateSize();
    }
  });
  return portalHost ? createPortal(body, portalHost) : null;
}
