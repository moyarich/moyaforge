import { useEffect, useMemo, useState } from "react";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveHeader,
  PreviewInteractiveContent,
} from "../../../../../src/components/PreviewInteractive/index.js";
import {
  ControllerPlaybackControls,
  createPlaybackController,
  usePlaybackController,
} from "../../../../../src/components/PlaybackControls/index.js";
import { resolveTraceBindings } from "../../../../../src/components/ExecutionTrace/index.js";
import { createTrace } from "./trace.js";
import { loadSourceIndex } from "./treeSitter.js";
import "./Example.css";

type Index = Awaited<ReturnType<typeof loadSourceIndex>>;
function Run({ index, values }: { index: Index; values: string[] }) {
  const controller = useMemo(
    () =>
      createPlaybackController({
        steps: resolveTraceBindings(
          createTrace(values),
          index,
          (frame) => frame.operations,
        ),
      }),
    [index, values],
  );
  useEffect(() => () => controller.pause(), [controller]);
  const snapshot = usePlaybackController(controller);
  const step = snapshot.steps[snapshot.index];
  const state = step.state;
  return (
    <PreviewInteractive
      title="Encode and Decode Strings"
      layout="split-vertical"
    >
      <PreviewInteractiveHeader placement="top">
        <ControllerPlaybackControls
          controller={controller}
          speedControl="slider"
        />
      </PreviewInteractiveHeader>
      <PreviewInteractiveSource
        files={index.files}
        highlights={step.ranges}
        scrollToLine
        lineNumbers
      />
      <PreviewInteractiveContent>
        <div className="mf-encode-decode">
          <section>
            <small>
              {state.phase === "encode" ? "Encode" : "Decode"} ·{" "}
              {step.operations.join(", ")}
            </small>
            <p aria-live="polite">{state.message}</p>
            {state.phase === "decode" && step.operations[0] !== "start" && (
              <code>i = {state.cursor}</code>
            )}
          </section>
          <section>
            <h4>Encoded string (UTF-16 units)</h4>
            <div className="mf-encode-decode-cells">
              {state.encoded.split("").map((value, i) => (
                <div key={i}>
                  <code
                    className={
                      i >= state.active[0] && i < state.active[1]
                        ? "mf-encode-decode-active"
                        : undefined
                    }
                  >
                    {value.charCodeAt(0) >= 0xd800 &&
                    value.charCodeAt(0) <= 0xdfff
                      ? value.charCodeAt(0).toString(16)
                      : value === " "
                        ? "␣"
                        : value}
                  </code>
                  <small>{i}</small>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h4>Decoded list</h4>
            <div className="mf-encode-decode-cells">
              {state.result.map((value, i) => (
                <div key={i}>
                  <code>{JSON.stringify(value)}</code>
                  <small>{i}</small>
                </div>
              ))}
            </div>
          </section>
          <details>
            <summary>Tree-sitter source ranges</summary>
            <pre>{JSON.stringify(step.ranges, null, 2)}</pre>
          </details>
        </div>
      </PreviewInteractiveContent>
    </PreviewInteractive>
  );
}
export default function Example() {
  const [index, setIndex] = useState<Index>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [input, setInput] = useState('["hi", "bye"]');
  const [values, setValues] = useState(["hi", "bye"]);
  const [inputError, setInputError] = useState("");
  useEffect(() => {
    let active = true;
    loadSourceIndex().then(
      (value) => {
        if (active) setIndex(value);
      },
      (reason) => {
        if (active) setError(String(reason));
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <div className="mf-encode-decode">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          try {
            const parsed: unknown = JSON.parse(input);
            if (
              !Array.isArray(parsed) ||
              !parsed.every((value) => typeof value === "string")
            )
              throw new Error("Enter a JSON array of strings.");
            setValues(parsed);
            setInputError("");
          } catch (reason) {
            setInputError(String(reason));
          }
        }}
      >
        <label>
          Input strings{" "}
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </label>
        <button type="submit">Apply</button>
        {inputError && <p role="alert">{inputError}</p>}
      </form>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button
            onClick={() => {
              setError("");
              setAttempt((value) => value + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : index ? (
        <Run index={index} values={values} />
      ) : (
        <p role="status">Loading Tree-sitter and language grammars…</p>
      )}
    </div>
  );
}
