import { PreviewInteractive } from "../../../../src/components/PreviewInteractive/index.js";

const files = { "sum.ts": "let sum = 0;\nsum += 2;\nsum += 3;" };
const steps = [0, 2, 5].map((state, index) => ({
  state,
  highlights: [{ file: "sum.ts", startLine: index + 1, endLine: index + 1 }],
}));

export default function Example() {
  return (
    <PreviewInteractive
      title="Running sum"
      files={files}
      playback={{ steps, renderStep: (step) => <output>Sum: {step.state}</output> }}
    />
  );
}
