import "./Example.css";
import {
  JSXGraphBoard,
  GraphElement,
  GraphInfobox,
  type GraphExpression,
  type GraphElementMetadata,
} from "../../../../src/components/JSXGraphBoard/index.js";

interface ComplexityMetadata extends GraphElementMetadata {
  complexity: string;
  examples: string[];
}

const expressions: readonly {
  metadata: ComplexityMetadata;
  geometry: GraphExpression;
}[] = [
  {
    metadata: {
      id: "constant",
      complexity: "Constant",
      examples: ["Array indexing"],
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
      complexity: "Logarithmic",
      examples: ["Binary search"],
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
      complexity: "Linear",
      examples: ["Linear search", "Array traversal"],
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
      complexity: "Linearithmic",
      examples: ["Merge sort"],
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
      complexity: "Quadratic",
      examples: ["Pairwise comparisons"],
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
      complexity: "Exponential",
      examples: ["Enumerating subsets"],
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
      complexity: "Factorial",
      examples: ["Enumerating permutations"],
      description:
        "Work grows as the product of the integers from 1 to x. The curve uses the gamma extension between integer inputs.",
      label: "O(n!)",
      equation: String.raw`y = \Gamma(x+1)`,
      color: "#c74383",
    },
    geometry: { expression: "import('math').gamma(x + 1)", domain: [1] },
  },
];

export default function Example() {
  return (
    <JSXGraphBoard className="big-o-board">
      {expressions.map(({ metadata, geometry }) => (
        <GraphElement
          key={metadata.id}
          sidebar
          metadata={metadata}
          create={(board) => board.create("mfexpression", [geometry])}
          renderInfobox={({ metadata, x, y }) => (
            <GraphInfobox color={metadata?.color}>
              <strong>{metadata?.label}: {metadata?.complexity}</strong>
              <span>{metadata?.examples.join(", ")}</span>
              <span>({x.toFixed(2)}, {y.toFixed(2)})</span>
            </GraphInfobox>
          )}
        />
      ))}
    </JSXGraphBoard>
  );
}
