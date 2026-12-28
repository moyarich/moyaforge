import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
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
      return (
        <span>
          {result.status === "ready" ? result.props.value : result.status}
        </span>
      );
    }
    execution.controller.seek(0);
    expect(renderToStaticMarkup(<Visualizer />)).toBe("<span>1</span>");
    execution.controller.seek(1);
    expect(renderToStaticMarkup(<Visualizer />)).toBe("<span>2</span>");
  } finally {
    execution.dispose();
  }
});

it("does not subscribe during server rendering", () => {
  const execution = createExecution();
  const subscribe = vi.spyOn(execution.controller, "subscribe");
  try {
    execution.emit({ event: "step", variables: { value: 7 } });
    function Visualizer() {
      const result = useExecutionFrameBindings<{ value: number }>({
        controller: execution.controller,
        bindings: { value: { expr: "$variables.value" } },
      });
      return (
        <span>
          {result.status === "ready" ? result.props.value : result.status}
        </span>
      );
    }
    expect(renderToStaticMarkup(<Visualizer />)).toBe("<span>7</span>");
    expect(subscribe).not.toHaveBeenCalled();
  } finally {
    subscribe.mockRestore();
    execution.dispose();
  }
});
