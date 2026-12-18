import type { Meta, StoryObj } from "@storybook/react-vite";
import { CartesianGraph, GraphPoint } from "../src/components/CartesianGraph/index.js";

const meta = {
  title: "Visualization/CartesianGraph",
  component: CartesianGraph,
  render: (args) => (
    <div style={{ maxWidth: 900, padding: 24 }}>
      <CartesianGraph {...args} />
    </div>
  ),
} satisfies Meta<typeof CartesianGraph>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Expressions: Story = {
  args: {
    options: { boundingbox: [-5, 10, 10, -5] },
    values: [
      { id: "linear", label: "Linear", expression: "x", color: "#2563eb" },
      {
        id: "square",
        label: "Quadratic",
        expression: "x^2",
        color: "#16a34a",
        domain: [0, 3],
        openEnd: true,
      },
    ],
  },
};

export const NativeGeometry: Story = {
  args: {
    options: { boundingbox: [-5, 5, 5, -5], keepAspectRatio: true },
    sidebar: false,
    children: <GraphPoint defaultPosition={[2, 3]} attributes={{ name: "P" }} />,
    onBoardReady: (board) => {
      board.create("circle", [[0, 0], 2], { strokeColor: "#2563eb" });
    },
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
        [[-5.5, -3], [10, 9], [[-4, 4], [-4, 4], [-3, 3]]],
        {},
      );
      const radius = board.create(
        "slider",
        [[-5, -5.5], [3, -5.5], [0.5, 1, 2]],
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
        { strokeColor: "#2563eb", stepsU: 24, stepsV: 6 },
      );
    },
  },
};
