import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  JSXGraphBoard,
  GraphElement,
  GraphInfobox,
  type GraphExpression,
  type GraphElementMetadata,
} from "../src/components/JSXGraphBoard/index.js";

type Plot = { metadata: GraphElementMetadata; geometry: GraphExpression };
function plot(definitions: readonly Plot[], showEndpoints = true) {
  return definitions.map(({ metadata, geometry }) => (
    <GraphElement
      key={metadata.id}
      sidebar
      metadata={metadata}
      create={(board) =>
        board.create("mfexpression", [geometry], { showEndpoints })
      }
    />
  ));
}
const meta = {
  title: "Visualization/JSXGraphBoard",
  component: JSXGraphBoard,
  render: (args) => (
    <div style={{ maxWidth: 900, padding: 24 }}>
      <JSXGraphBoard {...args} />
    </div>
  ),
} satisfies Meta<typeof JSXGraphBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Expressions: Story = {
  args: {
    options: { boundingbox: [-5, 10, 10, -5] },
    children: plot([
      {
        metadata: { id: "linear", label: "Linear", color: "#2563eb" },
        geometry: { expression: "x" },
      },
      {
        metadata: { id: "square", label: "Quadratic", color: "#16a34a" },
        geometry: { expression: "x^2", domain: [0, 3], openEnd: true },
      },
      {
        metadata: { id: "samples", label: "Integer samples", color: "#9333ea" },
        geometry: {
          expression: "x^2",
          domain: [-3, -1],
          integerOnly: true,
          attributes: { face: "diamond", size: 5 },
        },
      },
    ]),
  },
};

export const Arrowheads: Story = {
  args: {
    options: { boundingbox: [-4, 2, 4, -2] },

    children: plot(
      [
        {
          metadata: { id: "sine", label: "Sine with arrows", color: "#2563eb" },
          geometry: {
            expression: "sin(x)",
            domain: [-3, 3],
            attributes: {
              strokeWidth: 2,
              firstArrow: true,
              lastArrow: { type: 7, size: 6 },
            },
          },
        },
      ],
      false,
    ),
  },
};

export const NativeGeometry: Story = {
  args: {
    options: { boundingbox: [-5, 5, 5, -5], keepAspectRatio: true },
    sidebar: false,
    children: (
      <GraphElement
        create={(board) => board.create("point", [2, 3], { name: "P" })}
      />
    ),
    onBoardReady: (board) => {
      board.create("circle", [[0, 0], 2], { strokeColor: "#2563eb" });
      board.create(
        "segment",
        [
          [0, 0],
          [3, -2],
        ],
        { strokeColor: "#9333ea" },
      );
    },
  },
};

export const CustomPointInfoboxes: Story = {
  args: {
    sidebar: false,
    options: { boundingbox: [-1, 5, 6, -1], keepAspectRatio: true },
    children: (
      <>
        <GraphElement
          create={(board) =>
            board.create("point", [1, 2], {
              name: "A",
              showInfobox: true,
              fillColor: "#16a34a",
              strokeColor: "#15803d",
            })
          }
          renderInfobox={({ x, y }) => (
            <GraphInfobox color="#86efac">
              <strong>Start point</strong>
              <span>
                ({x}, {y})
              </span>
            </GraphInfobox>
          )}
        />
        <GraphElement
          create={(board) =>
            board.create("point", [4, 3], {
              name: "B",
              showInfobox: true,
              fillColor: "#9333ea",
              strokeColor: "#7e22ce",
            })
          }
          renderInfobox={() => (
            <GraphInfobox color="#d8b4fe">
              <strong>Destination</strong>
              <span>Target reached!</span>
            </GraphInfobox>
          )}
        />
      </>
    ),
  },
};

export const NativeSidebar: Story = {
  args: {
    options: { boundingbox: [-5, 5, 5, -5], keepAspectRatio: true },
    children: (
      <>
        <GraphElement
          sidebar
          metadata={{ id: "linear", label: "Line", color: "#2563eb" }}
          create={(board) =>
            board.create("mfexpression", [{ expression: "x" }])
          }
        />
        <GraphElement
          create={(board) => board.create("point", [2, 3], { name: "P" })}
          sidebar
          metadata={{ id: "point", label: "Point P", color: "#dc2626" }}
        />
        <GraphElement
          create={(board) =>
            board.create("circle", [[0, 0], 2], { strokeColor: "#16a34a" })
          }
          sidebar
          metadata={{ id: "circle", label: "Circle", color: "#16a34a" }}
        />
        <GraphElement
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
          sidebar
          metadata={{ id: "segment", label: "Segment", color: "#9333ea" }}
        />
      </>
    ),
  },
};

export const CompactToolbar: Story = {
  args: {
    ...Expressions.args,
    toolbar: { position: "top-right", defaultWidth: 180 },
    sidebar: { fields: ["label", "equation"] },
  },
};

export const RuledSurface3D: Story = {
  args: {
    sidebar: false,
    options: {
      boundingbox: [-7, 7, 7, -7],
      axis: false,
      grid: false,
      keepAspectRatio: false,
      pan: { enabled: false },
      zoom: { enabled: false },
    },
    toolbar: { actions: ["fullscreen", "screenshot"] },
    onBoardReady: (board) => {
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
        { name: "r", snapWidth: 0.1 },
      );

      view.create(
        "parametricsurface3d",
        [
          (u: number, v: number) =>
            radius.Value() * Math.cos(u) - v * Math.sin(u),
          (u: number, v: number) =>
            radius.Value() * Math.sin(u) + v * Math.cos(u),
          (_u: number, v: number) => v,
          [0, 2 * Math.PI],
          [-2.5, 2.5],
        ],
        { type: "wireframe", strokeColor: "#2563eb", stepsU: 24, stepsV: 6 },
      );
    },
  },
};

const growthExpressions: readonly Plot[] = [
  {
    metadata: {
      id: "constant",
      description: "Work stays the same as input grows.",
      label: "O(1)",
      equation: "y = 1",
      color: "#0089ef",
    },
    geometry: { expression: "1", domain: [1] },
  },
  {
    metadata: {
      id: "binary",
      description: "Doubling the input adds one unit of work.",
      label: "O(log n)",
      equation: String.raw`y = \log_2(x)`,
      color: "#08b653",
    },
    geometry: { expression: "log2(x)", domain: [1] },
  },
  {
    metadata: {
      id: "linear",
      description: "Doubling the input doubles the work.",
      label: "O(n)",
      equation: "y = x",
      color: "#efc535",
    },
    geometry: { expression: "x", domain: [1] },
  },
  {
    metadata: {
      id: "n-log-n",
      description: "Work grows slightly faster than linear.",
      label: "O(n log n)",
      equation: String.raw`y = x\log_2(x)`,
      color: "#f47721",
    },
    geometry: { expression: "x * log2(x)", domain: [1] },
  },
  {
    metadata: {
      id: "square",
      description: "Doubling the input quadruples the work.",
      label: "O(n²)",
      equation: "y = x^2",
      color: "#af8bea",
    },
    geometry: { expression: "x^2", domain: [1] },
  },
  {
    metadata: {
      id: "subsets",
      description: "Each additional input doubles the work.",
      label: "O(2ⁿ)",
      equation: "y = 2^x",
      color: "#ef9da9",
    },
    geometry: { expression: "2^x", domain: [1] },
  },
  {
    metadata: {
      id: "permutations",
      description:
        "Work grows as the product of the integers from 1 to x. The curve uses the gamma extension between integer inputs.",
      label: "O(n!)",
      equation: String.raw`y = \Gamma(x+1)`,
      color: "#c74383",
    },
    geometry: { expression: "import('math').gamma(x + 1)", domain: [1] },
  },
];

export const BigONotation: Story = {
  args: { children: plot(growthExpressions) },
};
