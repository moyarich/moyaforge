import { AlgorithmVisualizer } from "../../../../src/components/AlgorithmVisualizer/index.js";
import { createTrace, files, nums } from "./trace.js";
import "./Example.css";

const steps = createTrace(nums);

export default function Example() {
  return (
    <AlgorithmVisualizer
      title="Contains Duplicate"
      files={files}
      steps={steps}
      className="mf-duplicate-example"
      headerDetails={<span className="mf-duplicate-tracing">Tracing: <code>nums = [1, 2, 3, 3]</code></span>}
      resizable={false}
      renderStep={({ state }) => (
        <div className="mf-duplicate-state">
          <section className="mf-duplicate-card">
            <h4>Current operation</h4>
            <p>{state.operation}</p>
          </section>
          <output className="mf-duplicate-result">result <code>{state.result === null ? "—" : String(state.result)}</code></output>
          <section className="mf-duplicate-card">
            <h4>nums</h4>
            <div className="mf-duplicate-array">
              {nums.map((num, index) => (
                <div key={index} className="mf-duplicate-cell">
                  <span className="mf-duplicate-pointer">{index === state.index ? "num ↓" : ""}</span>
                  <span className={index === state.index ? "mf-duplicate-value mf-duplicate-value--active" : "mf-duplicate-value"}>{num}</span>
                  <small>{index}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="mf-duplicate-card">
            <h4>seen</h4>
            <div className="mf-duplicate-set">
              {state.seen.length ? state.seen.map((num) => <span key={num} className="mf-duplicate-value">{num}</span>) : <span>Empty set</span>}
            </div>
          </section>
        </div>
      )}
    />
  );
}
