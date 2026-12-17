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
      <CartesianGraph
        options={{ boundingbox: [-5, 5, 5, -5], grid: false }}
        viewport={viewport}
        onViewportChange={setViewport}
        values={values}
        onBoardReady={(board) => {
          board.create("point", [2, 3], { name: "P" });
        }}
        toolbar={{ actions: ["zoom-in", "zoom-out", "reset"] }}
      />
      <output aria-label="Viewport">{JSON.stringify(viewport)}</output>
    </main>
  );
}
