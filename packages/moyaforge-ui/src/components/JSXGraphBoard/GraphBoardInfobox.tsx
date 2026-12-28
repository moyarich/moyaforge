import { createElementData } from "./GraphContext.js";
import {
  useLayoutEffect,
  useSyncExternalStore,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import JXG from "jsxgraph";
import type { GraphBoard, registerGraphBoardCleanup } from "./GraphBoard.js";
import { GraphValueText, type GraphTextField } from "./GraphValueText.js";
import type { GraphElementMetadata } from "./graphTypes.js";
import { GraphInfobox } from "./GraphInfobox.js";

/** Direct native constructions have display defaults but no application ID. */
type InfoboxMetadata = Omit<GraphElementMetadata, "id"> & { id?: string };

export type GraphHit = {
  /** Native construction owning the active anchor. */
  owner?: object;
  metadata: InfoboxMetadata;
  point: JXG.Point;
  kind: string;
  activate?: () => void;
  deactivate?: () => void;
  valid?: () => boolean;
  x: number;
  y: number;
  sx: number;
  sy: number;
  distance: number;
};

/** Read the live JSXGraph point, without projecting or copying coordinates. */
export function readGraphHit(
  board: GraphBoard,
  target: Omit<GraphHit, "x" | "y" | "sx" | "sy" | "distance">,
  hover?: { x: number; y: number },
): GraphHit | undefined {
  const { point } = target;
  if (board.objects[point.id] !== point || target.valid?.() === false)
    return undefined;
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

  return {
    ...target,
    x,
    y,
    sx,
    sy,
    distance: hover ? Math.hypot(sx - hover.x, sy - hover.y) : 0,
  };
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
        hit.metadata.id === focused &&
        best.metadata.id !== focused)
        ? hit
        : best,
    undefined,
  );
}

/** Native point/glider context, also used by managed infoboxes. */
export type GraphInfoboxContext<
  T = JXG.Point,
  TData = unknown,
  TMetadata extends InfoboxMetadata = InfoboxMetadata,
> = {
  board: GraphBoard;
  /** GraphElement's create result. At board level this is the native point or glider. */
  element: T;
  /** Native point or glider supplying the coordinates, including on composite elements. */
  anchor: JXG.Point;
  /** Latest GraphElement data. Narrow unknown at board level. */
  data: TData;
  /** Horizontal coordinate in board units. */
  x: number;
  /** Vertical coordinate in board units. */
  y: number;
  /** Shared presentation for the inspected construction or GraphElement, even without a sidebar row. */
  metadata?: TMetadata;
  /** Native infoboxText, when provided. */
  text?: string;
};
/** Return null, undefined or false to suppress infobox content. */
export type GraphInfoboxRenderer<
  T = JXG.Point,
  TData = unknown,
  TMetadata extends InfoboxMetadata = InfoboxMetadata,
> = (context: GraphInfoboxContext<T, TData, TMetadata>) => ReactNode;

// Native element identity already scopes each renderer to its board.
const emptyData = createElementData(undefined);
type InfoboxBinding = {
  source: typeof emptyData;
  render?: GraphInfoboxRenderer;
};
const bindings = new WeakMap<object, InfoboxBinding>();
export function registerElementInfobox(
  element: unknown,
  binding: InfoboxBinding,
): () => void {
  if (Array.isArray(element)) {
    const releases = element.map((item) =>
      registerElementInfobox(item, binding),
    );
    return () => releases.forEach((release) => release());
  }
  if (!element || typeof element !== "object") return () => {};
  bindings.set(element, binding);
  return () => {
    if (bindings.get(element) === binding) bindings.delete(element);
  };
}

type InfoboxContent = Omit<GraphInfoboxContext, "data"> & {
  coordinates?: string;
  owner?: object;
};
/** Last native point reported by JSXGraph; a competing managed anchor may need to yield. */
export type NativeInfoboxCandidate = { point: JXG.Point; displaced: boolean };

/** Default element presentation, using the same standalone infobox as native points. */
export function GraphInfoboxContent({
  hit,
  fields = ["label"],
  showCoordinates = true,
  coordinatePrecision = 5,
}: {
  hit: Pick<GraphHit, "metadata" | "x" | "y">;
  fields?: readonly GraphTextField[];
  showCoordinates?: boolean;
  coordinatePrecision?: number;
}) {
  const precision = Number.isFinite(coordinatePrecision)
    ? Math.max(1, Math.min(15, Math.trunc(coordinatePrecision)))
    : 5;
  return (
    <GraphInfobox color={hit.metadata.color}>
      {fields.length > 0 && (
        <div className="jsxgraph-board-infobox-details">
          <GraphValueText metadata={hit.metadata} fields={fields} />
        </div>
      )}
      {showCoordinates && (
        <span className="jsxgraph-board-infobox-coordinates">{`(${Number(hit.x.toPrecision(precision))}, ${Number(hit.y.toPrecision(precision))})`}</span>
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
      if (previous.deactivate) previous.deactivate();
      else
        previous.point.setAttribute({
          showInfobox: false,
        });
    }
    return previous;
  };

  useLayoutEffect(() => {
    const node = board.infobox.rendNode;
    const target = document.createElement("div");
    target.className = "jsxgraph-board-infobox-root";
    setPortalHost(target);
    const highlight = board.highlightInfobox;
    const highlightCustom = board.highlightCustomInfobox;
    const detach = () => {
      if (target.parentNode !== node) return;
      target.remove();
      node.classList.remove("jsxgraph-board-infobox-host");
      node.removeAttribute("role");
      node.removeAttribute("data-element-id");
      node.style.removeProperty("--_mf-jsxgraph-board-infobox-color");
    };
    const update = (
      element: unknown,
      text: Pick<InfoboxContent, "coordinates" | "text">,
    ) => {
      if (!(element instanceof JXG.Point)) return false;
      const metadata =
        anchor.current?.point === element ? anchor.current.metadata : undefined;
      if (!metadata) nativePoint.current = { point: element, displaced: false };
      else if (nativePoint.current) nativePoint.current.displaced = true;
      const [, x, y] = element.coords.usrCoords;
      node.classList.add("jsxgraph-board-infobox-host");
      if (target.parentNode !== node) node.replaceChildren(target);
      if (metadata) {
        if (metadata.id !== undefined)
          node.setAttribute("data-element-id", metadata.id);
        else node.removeAttribute("data-element-id");
        node.style.setProperty(
          "--_mf-jsxgraph-board-infobox-color",
          metadata.color,
        );
      } else {
        node.removeAttribute("data-element-id");
        node.style.removeProperty("--_mf-jsxgraph-board-infobox-color");
      }
      publish({
        board,
        element,
        anchor: element,
        owner: metadata ? anchor.current?.owner : undefined,
        x,
        y,
        metadata,
        ...text,
      });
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
    if (hit.activate) hit.activate();
    else if (changedPoint || hit.point.getAttribute("showInfobox") !== true) {
      hit.point.setAttribute({ showInfobox: true });
    }
    // Both managed and consumer geometry reach the same native callback.
    board.updateInfobox(hit.point);
  }, [board, hit, portalHost]);

  const context =
    content && board.objects[content.element.id] === content.element
      ? content
      : undefined;
  const binding = context && bindings.get(context.owner ?? context.element);
  const source = binding?.source ?? emptyData;
  const { data, metadata: ownerMetadata } = useSyncExternalStore(
    source.subscribe,
    source.getSnapshot,
    source.getSnapshot,
  );
  const metadata = ownerMetadata ?? context?.metadata;
  const renderer = binding?.render ?? renderInfobox;
  const body = !context ? null : renderer ? (
    renderer({ ...context, metadata, data })
  ) : metadata && context.text === undefined ? (
    <GraphInfoboxContent
      hit={{ metadata, x: context.x, y: context.y }}
      fields={fields}
      showCoordinates={showCoordinates}
      coordinatePrecision={precision}
    />
  ) : (
    <GraphInfobox custom>
      {context.text !== undefined ? (
        <span dangerouslySetInnerHTML={{ __html: context.text }} />
      ) : (
        <span className="jsxgraph-board-infobox-coordinates">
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
