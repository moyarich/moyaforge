import { useRef, useState } from "react";
import {
  JSXGraphBoard,
  GraphElement,
  GraphInfobox,
} from "@moyarich/moyaforge-ui/components/JSXGraphBoard";
import "@moyarich/moyaforge-ui/components/JSXGraphBoard/styles.css";
import "katex/dist/katex.min.css";

const expressions = [
  { id: "linear", label: "Linear", expression: "x", color: "#2563eb" },
];

function NativeSurfaceFixture() {
  const changeRadius = useRef(null);
  return (
    <main>
      <JSXGraphBoard
        options={{
          boundingbox: [-7, 7, 7, -7],
          axis: false,
          grid: false,
          pan: { enabled: false },
          zoom: { enabled: false },
        }}
        toolbar={{ actions: ["fullscreen", "screenshot"] }}
      >
        <GraphElement
          sidebar
          metadata={{ id: "surface", label: "Hyperboloid", color: "#2563eb" }}
          create={(board) => {
            const view = board.create(
              "view3d",
              [
                [-5.5, -3],
                [10, 9],
                [
                  [-4, 4],
                  [-4, 4],
                  [-3, 3],
                ],
              ],
              {},
            );
            const radius = board.create(
              "slider",
              [
                [-5, -5.5],
                [3, -5.5],
                [0.5, 1, 2],
              ],
              { name: "r" },
            );
            const surface = view.create(
              "parametricsurface3d",
              [
                (u, v) => radius.Value() * Math.cos(u) - v * Math.sin(u),
                (u, v) => radius.Value() * Math.sin(u) + v * Math.cos(u),
                (_u, v) => v,
                [0, 2 * Math.PI],
                [-2.5, 2.5],
              ],
              {
                type: "wireframe",
                strokeColor: "#2563eb",
                stepsU: 24,
                stepsV: 6,
              },
            );
            // JSXGraph may render a wireframe or a collection of shaded face paths.
            const projections = surface.polyhedron
              ? surface.polyhedron.faces.map((face) => face.element2D)
              : [surface.element2D];
            for (const projection of projections) {
              projection.rendNode.setAttribute(
                "data-testid",
                "surface-projection",
              );
            }
            changeRadius.current = () => {
              radius.setValue(1.8);
              board.update();
            };
            return surface;
          }}
          onCreate={() => () => {
            changeRadius.current = null;
          }}
        />
      </JSXGraphBoard>
      <button onClick={() => changeRadius.current?.()}>Change radius</button>
    </main>
  );
}

function NativeSidebarFixture() {
  const [hidden, setHidden] = useState(["point"]);
  const [showCircle, setShowCircle] = useState(true);
  return (
    <main>
      <JSXGraphBoard
        hiddenIds={hidden}
        onHiddenIdsChange={setHidden}
        sidebar={{
          renderTooltip: ({ metadata, visible }) => (
            <strong>
              {metadata.label} · {visible ? "Shown" : "Hidden"}
            </strong>
          ),
          renderActions: ({ metadata, visible, toggleVisibility }, defaults) =>
            metadata.id === "series" ? (
              <input
                type="checkbox"
                aria-label="Show monthly totals"
                checked={visible}
                onChange={toggleVisibility}
              />
            ) : (
              defaults
            ),
        }}
      >
        <GraphElement
          create={(board) => board.create("point", [2, 3], { name: "P" })}
          sidebar
          metadata={{ id: "point", label: "Point P", color: "#dc2626" }}
          onCreate={(point) =>
            point.rendNode.setAttribute("data-testid", "native-point")
          }
        />
        <GraphElement
          sidebar
          metadata={{ id: "series", label: "Monthly totals", color: "#0f766e" }}
          create={(board) =>
            board.create("chart", [2, 4, 3], { chartStyle: "bar,line" })
          }
          onCreate={([bars, line]) => {
            bars.forEach((bar, i) =>
              bar.rendNode.setAttribute("data-testid", "bar-" + i),
            );
            line.rendNode.setAttribute("data-testid", "series-line");
          }}
        />
        {showCircle && (
          <GraphElement
            sidebar
            metadata={{ id: "circle", label: "Circle", color: "#16a34a" }}
            create={(board) =>
              board.create("circle", [[0, 0], 2], { strokeColor: "#16a34a" })
            }
            onCreate={(circle) =>
              circle.rendNode.setAttribute("data-testid", "native-circle")
            }
          />
        )}
        <GraphElement
          sidebar
          metadata={{
            id: "segment",
            label: "Segment",
            color: "#9333ea",
          }}
          create={(board) =>
            board.create(
              "segment",
              [
                [-3, -2],
                [1, -3],
              ],
              { strokeColor: "#9333ea", fixed: true },
            )
          }
          onCreate={(segment) =>
            segment.rendNode.setAttribute("data-testid", "native-segment")
          }
        />
      </JSXGraphBoard>
      <button onClick={() => setShowCircle((value) => !value)}>
        Toggle circle mount
      </button>
      <output aria-label="Hidden IDs">{JSON.stringify(hidden)}</output>
    </main>
  );
}

function ControlledNativePointFixture() {
  const [position, setPosition] = useState([1, 2]);
  return (
    <main>
      <JSXGraphBoard
        options={{ boundingbox: [-5, 5, 5, -5] }}
        sidebar={{
          renderTooltip: ({ data }) => (
            <strong>Point {JSON.stringify(data)}</strong>
          ),
          renderActions: ({ data }) => (
            <output aria-label="Action data">{JSON.stringify(data)}</output>
          ),
        }}
      >
        <GraphElement
          sidebar
          metadata={{ id: "position", label: "Position", color: "#2563eb" }}
          data={position}
          create={(board, coordinates) =>
            board.create("point", coordinates, { name: "P", fixed: false })
          }
          update={(point, board, coordinates) => {
            if (point.X() !== coordinates[0] || point.Y() !== coordinates[1])
              point.moveTo(coordinates, 0);
          }}
          onCreate={(point) => {
            point.rendNode.setAttribute(
              "data-testid",
              "controlled-native-point",
            );
            const onDrag = () => setPosition([point.X(), point.Y()]);
            point.on("drag", onDrag);
            return () => {
              point.off("drag", onDrag);
            };
          }}
        />
      </JSXGraphBoard>
      <button onClick={() => setPosition([-2, -1])}>Move point</button>
      <output aria-label="Point position">{JSON.stringify(position)}</output>
    </main>
  );
}

const initialExpressions = [
  ...expressions,
  { id: "square", label: "Square", expression: "x^2", color: "#16a34a" },
];

function ControlledExpressionsFixture() {
  const [inputExpressions, setExpressions] = useState(expressions);
  const [showPoint, setShowPoint] = useState(true);
  return (
    <main>
      <JSXGraphBoard
        onRemoveElement={(id) => {
          if (id === "marker") setShowPoint(false);
          else
            setExpressions((current) =>
              current.filter((item) => item.id !== id),
            );
        }}
        onResetElements={() => {
          setExpressions(initialExpressions);
          setShowPoint(true);
        }}
        resetOptions={{ elements: true }}
        toolbar={{ actions: ["reset"] }}
        sidebar={{
          actions: [
            "visibility",
            {
              id: "delete",
              label: ({ metadata }) => `Delete ${metadata.label}`,
              disabled: ({ canRemove }) => !canRemove,
              onClick: ({ remove }) => remove(),
            },
          ],
        }}
      >
        {inputExpressions.map(({ expression, ...metadata }) => (
          <GraphElement
            key={metadata.id}
            sidebar
            metadata={metadata}
            data={{ expression }}
            create={(board, data) => board.create("mfexpression", [data])}
          />
        ))}
        {showPoint && (
          <GraphElement
            sidebar
            metadata={{ id: "marker", label: "Marker", color: "#ea580c" }}
            create={(board) => board.create("point", [2, 3], { name: "M" })}
          />
        )}
        <GraphElement
          sidebar
          metadata={{
            id: "segment",
            label: "Segment",
            color: "#9333ea",
            removable: false,
          }}
          create={(board) =>
            board.create(
              "segment",
              [
                [-3, -2],
                [1, -3],
              ],
              { strokeColor: "#9333ea", fixed: true },
            )
          }
        />
      </JSXGraphBoard>
      <output aria-label="Expression IDs">
        {JSON.stringify(inputExpressions.map((expression) => expression.id))}
      </output>
    </main>
  );
}

const arrowExpressions = [
  {
    id: "sine",
    label: "Sine with arrows",
    expression: "sin(x)",
    color: "#2563eb",
    domain: [-3, 3],
    attributes: {
      strokeWidth: 2,
      firstArrow: true,
      lastArrow: { type: 7, size: 6 },
    },
  },
];

function ArrowheadsFixture() {
  return (
    <JSXGraphBoard
      options={{ boundingbox: [-4, 2, 4, -2], axis: false, grid: false }}
    >
      {arrowExpressions.map(({ id, label, color, ...geometry }) => (
        <GraphElement
          key={id}
          sidebar
          metadata={{ id, label, color }}
          create={(board) =>
            board.create("mfexpression", [geometry], { showEndpoints: false })
          }
        />
      ))}
    </JSXGraphBoard>
  );
}

const infoboxExpressions = [
  { ...expressions[0], gliderAttributes: { fillColor: "#f97316", size: 5 } },
  {
    id: "sample",
    label: "Sample",
    expression: "1",
    color: "#9333ea",
    integerOnly: true,
    domain: [-2, -2],
  },
];

function MixedInfoboxFixture() {
  return (
    <JSXGraphBoard
      // Playwright can jump between targets faster than JSXGraph's 40 Hz move limit.
      options={{ boundingbox: [-5, 5, 5, -5], maxFrameRate: 1000 }}
      onBoardReady={(board) => {
        const update = board.updateInfobox;
        board.updateInfobox = (element) => {
          if (element.getAttribute("showInfobox") === true) {
            board.containerObj.dataset.infoboxElementType = element.elType;
            if (element.elType === "glider")
              element.rendNode.setAttribute("data-testid", "inspection-glider");
          }
          return update.call(board, element);
        };
        return () => {
          board.updateInfobox = update;
        };
      }}
    >
      {infoboxExpressions.map(({ id, label, color, ...geometry }) => (
        <GraphElement
          key={id}
          metadata={{ id, label, color }}
          create={(board) =>
            board.create("mfexpression", [geometry], { showEndpoints: false })
          }
        />
      ))}
      <GraphElement
        create={(board) =>
          board.create("point", [2, 3], { name: "P", showInfobox: true })
        }
        onCreate={(point) => {
          point.rendNode.setAttribute("data-testid", "consumer-native-point");
        }}
      />
      <GraphElement
        create={(board) => {
          const point = board.create("point", [-2, -2], {
            name: "Q",
            showInfobox: true,
          });
          point.infoboxText = "Consumer infobox";
          return point;
        }}
        onCreate={(point) => {
          point.rendNode.setAttribute("data-testid", "consumer-custom-point");
        }}
      />
    </JSXGraphBoard>
  );
}

function InfoboxDataFixture() {
  const [unit, setUnit] = useState("m");
  const [showRow, setShowRow] = useState(false);
  return (
    <main>
      <JSXGraphBoard
        options={{ boundingbox: [-5, 5, 5, -5] }}
        renderInfobox={({ element, metadata, data }) => (
          <GraphInfobox>
            {metadata.label} {element.name} in {data.unit}
          </GraphInfobox>
        )}
      >
        <GraphElement
          sidebar={showRow}
          metadata={{ id: "p", label: "Marker", color: "#2563eb" }}
          data={{ unit }}
          create={(board) =>
            board.create("point", [-2, 2], { name: "P", showInfobox: true })
          }
          onCreate={(point) =>
            point.rendNode.setAttribute("data-testid", "data-point")
          }
        />
        <GraphElement
          metadata={{
            id: "line",
            label: unit === "m" ? "Original" : "Updated",
            color: "#16a34a",
          }}
          data={{ unit }}
          create={(board) =>
            board.create("mfexpression", [{ expression: "x", domain: [0, 3] }])
          }
          renderInfobox={({ element, anchor, data, metadata }) => (
            <GraphInfobox>
              {metadata.label} {element.expression.expression} in {data.unit}{" "}
              via {anchor.elType} ({metadata.color}, {metadata.domain.join(",")}
              )
            </GraphInfobox>
          )}
        />
      </JSXGraphBoard>
      <button onClick={() => setShowRow((previous) => !previous)}>
        Toggle marker row
      </button>
      <button onClick={() => setUnit("cm")}>Change units</button>
    </main>
  );
}

function MultipleInfoboxFixture() {
  return (
    <div style={{ display: "flex", gap: 16, width: "100%", height: 360 }}>
      <div data-testid="graph-a" style={{ flex: 1, minWidth: 0 }}>
        <JSXGraphBoard
          sidebar={false}
          options={{ boundingbox: [-5, 5, 5, -5] }}
          renderInfobox={({ element }) => (
            <GraphInfobox>Board A: {element.name}</GraphInfobox>
          )}
          onBoardReady={(board) => {
            const point = board.create("point", [1, 1], {
              name: "A",
              showInfobox: true,
            });
            point.rendNode.setAttribute("data-testid", "point-a");
          }}
        >
          <GraphElement
            create={(board) =>
              board.create("point", [-1, -1], {
                name: "Override",
                showInfobox: true,
              })
            }
            onCreate={(point) =>
              point.rendNode.setAttribute("data-testid", "point-override")
            }
            renderInfobox={({ element }) => (
              <GraphInfobox>Element: {element.name}</GraphInfobox>
            )}
          />
        </JSXGraphBoard>
      </div>
      <div data-testid="graph-b" style={{ flex: 1, minWidth: 0 }}>
        <JSXGraphBoard
          sidebar={false}
          options={{ boundingbox: [-5, 5, 5, -5] }}
          renderInfobox={({ element }) => (
            <GraphInfobox>Board B: {element.name}</GraphInfobox>
          )}
          onBoardReady={(board) => {
            const point = board.create("point", [1, 1], {
              name: "B",
              showInfobox: true,
            });
            point.rendNode.setAttribute("data-testid", "point-b");
          }}
        />
      </div>
    </div>
  );
}

export default function JSXGraphBoardFixture() {
  if (new URLSearchParams(window.location.search).has("multiple-infobox"))
    return <MultipleInfoboxFixture />;
  if (new URLSearchParams(window.location.search).has("infobox-data"))
    return <InfoboxDataFixture />;
  const [viewport, setViewport] = useState([-5, 5, 5, -5]);
  if (new URLSearchParams(window.location.search).has("mixed-infobox"))
    return <MixedInfoboxFixture />;
  if (new URLSearchParams(window.location.search).has("curve-arrows"))
    return <ArrowheadsFixture />;
  if (new URLSearchParams(window.location.search).has("controlled-expressions"))
    return <ControlledExpressionsFixture />;
  if (
    new URLSearchParams(window.location.search).has("controlled-native-point")
  )
    return <ControlledNativePointFixture />;
  if (new URLSearchParams(window.location.search).has("native-sidebar"))
    return <NativeSidebarFixture />;
  if (new URLSearchParams(window.location.search).has("3d")) {
    return <NativeSurfaceFixture />;
  }
  return (
    <main>
      <div
        data-testid="graph-stage"
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          maxWidth: 800,
        }}
      >
        <JSXGraphBoard
          options={{ boundingbox: [-5, 5, 5, -5], grid: false }}
          viewport={viewport}
          onViewportChange={setViewport}

          tooltipFields={["label", "equation"]}
          renderInfobox={
            new URLSearchParams(window.location.search).has("custom-tooltip")
              ? ({ metadata }) => (
                  <GraphInfobox custom>
                    <strong>Custom {metadata?.label}</strong>
                  </GraphInfobox>
                )
              : undefined
          }
          onBoardReady={(board) => {
            board.create("point", [2, 3], { name: "P" });
          }}
          sidebar={
            new URLSearchParams(window.location.search).has("no-sidebar")
              ? false
              : undefined
          }
          toolbar={{
            position: new URLSearchParams(window.location.search).has(
              "toolbar-left",
            )
              ? "bottom-left"
              : "bottom-right",
            defaultWidth: new URLSearchParams(window.location.search).has(
              "toolbar-wrap",
            )
              ? 115
              : undefined,
            actions: new URLSearchParams(window.location.search).has(
              "toolbar-wrap",
            )
              ? ["default"]
              : ["fullscreen", "zoom-in", "zoom-out", "screenshot", "reset"],
          }}
        >
          <GraphElement
            sidebar
            metadata={{ id: "linear", label: "Linear", color: "#2563eb" }}
            create={(board) =>
              board.create("mfexpression", [{ expression: "x" }])
            }
          />
        </JSXGraphBoard>
      </div>
      <output aria-label="Viewport">{JSON.stringify(viewport)}</output>
    </main>
  );
}
