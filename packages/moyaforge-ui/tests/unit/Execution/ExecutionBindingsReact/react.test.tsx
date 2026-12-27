import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { createExecution } from "../../../../src/components/ExecutionBindings/index.js";
import { useExecutionFrameBindings } from "../../../../src/components/ExecutionBindingsReact/index.js";

it("renders the selected recorded frame through the React adapter", () => {
  const execution = createExecution();
  try {
    execution.emit({ event: "step", variables: { value: 1 } });
    execution.emit({ event: "step", variables: { value: 2 } });
    const bindings = { value: { expr: "$variables.value" } };
    function Visualizer() {
      const result = useExecutionFrameBindings<{ value: number }>({
        controller: execution.controller,
        bindings,
      });
      return <span>{result.status === "ready" ? result.props.value : result.status}</span>;
    }
    execution.controller.seek(0);
    expect(renderToStaticMarkup(<Visualizer />)).toBe("<span>1</span>");
    execution.controller.seek(1);
    expect(renderToStaticMarkup(<Visualizer />)).toBe("<span>2</span>");
  } finally {
    execution.dispose();
  }
});
