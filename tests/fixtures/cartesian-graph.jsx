import { useState } from "react";
import { CartesianGraph } from "@moyarich/moyaforge-ui/components/CartesianGraph";
import "@moyarich/moyaforge-ui/components/CartesianGraph/styles.css";
import "katex/dist/katex.min.css";

const values = [
  { id: "linear", label: "Linear", expression: "x", color: "#2563eb" },
];

export default function CartesianGraphFixture() {
  const [viewport, setViewport] = useState([-5, 5, 5, -5]);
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
          toolbar={{ actions: ["fullscreen", "zoom-in", "zoom-out", "screenshot", "reset"] }}
        />
      </div>
      <output aria-label="Viewport">{JSON.stringify(viewport)}</output>
    </main>
  );
}
