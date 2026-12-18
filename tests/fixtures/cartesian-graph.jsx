import { useRef, useState } from "react";
import { CartesianGraph } from "@moyarich/moyaforge-ui/components/CartesianGraph";
import "@moyarich/moyaforge-ui/components/CartesianGraph/styles.css";
import "katex/dist/katex.min.css";

const values = [
  { id: "linear", label: "Linear", expression: "x", color: "#2563eb" },
];

function NativeSurfaceFixture() {
  const changeRadius = useRef(null);
  return (
    <main>
      <CartesianGraph
        sidebar={false}
        options={{
          boundingbox: [-7, 7, 7, -7],
          axis: false,
          grid: false,
          pan: { enabled: false },
          zoom: { enabled: false },
        }}
        toolbar={{ actions: ["fullscreen", "screenshot"] }}
        onBoardReady={(board) => {
          const view = board.create(
            "view3d",
            [[-5.5, -3], [10, 9], [[-4, 4], [-4, 4], [-3, 3]]],
            {},
          );
          const radius = board.create(
            "slider",
            [[-5, -5.5], [3, -5.5], [0.5, 1, 2]],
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
            { type: "wireframe", strokeColor: "#2563eb", stepsU: 24, stepsV: 6 },
          );
          surface.element2D.rendNode.setAttribute(
            "data-testid",
            "surface-projection",
          );
          changeRadius.current = () => {
            radius.setValue(1.8);
            board.update();
          };
          return () => {
            changeRadius.current = null;
          };
        }}
      />
      <button onClick={() => changeRadius.current?.()}>Change radius</button>
    </main>
  );
}

export default function CartesianGraphFixture() {
  const [viewport, setViewport] = useState([-5, 5, 5, -5]);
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
        <CartesianGraph
          options={{ boundingbox: [-5, 5, 5, -5], grid: false }}
          viewport={viewport}
          onViewportChange={setViewport}
          values={values}
          onBoardReady={(board) => {
            board.create("point", [2, 3], { name: "P" });
          }}
          sidebar={
            new URLSearchParams(window.location.search).has("no-sidebar")
              ? false
              : undefined
          }
          toolbar={{
            position: new URLSearchParams(window.location.search).has("toolbar-left")
              ? "bottom-left"
              : "bottom-right",
            actions: ["fullscreen", "zoom-in", "zoom-out", "screenshot", "reset"],
          }}
        />
      </div>
      <output aria-label="Viewport">{JSON.stringify(viewport)}</output>
    </main>
  );
}
