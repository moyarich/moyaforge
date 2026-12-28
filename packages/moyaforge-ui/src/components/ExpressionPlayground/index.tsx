import { useState, type ReactNode } from "react";
import {
  evaluateRegistryEntry,
  testRegistry,
  validateRegistry,
  createTraceSerializer,
  restoreTraceSnapshot,
  type SerializedSnapshot,
  type BindingContext,
  type RegistryTestCase,
  type ExpressionProvider,
} from "../ExecutionBindings/index.js";

const pretty = (value: unknown) =>
  JSON.stringify(value, null, 2) ?? "undefined";

const snapshotText = (value: unknown) =>
  pretty(createTraceSerializer().capture(value));
export interface ExpressionPlaygroundPreset {
  name: string;
  registry: Readonly<Record<string, unknown>>;
  key: string;
  variables: Readonly<Record<string, unknown>>;
  snapshotMode?: boolean;
}
export interface ExpressionPlaygroundProps {
  presets: readonly [
    ExpressionPlaygroundPreset,
    ...ExpressionPlaygroundPreset[],
  ];
  provider: ExpressionProvider<BindingContext> & {
    validate?: (expression: string) => void;
  };
  renderPreview?: (payload: unknown) => ReactNode;
}
export function ExpressionPlayground({
  presets,
  provider,
  renderPreview,
}: ExpressionPlaygroundProps) {
  const [selected, setSelected] = useState(0);
  const [registry, setRegistry] = useState(pretty(presets[0].registry));
  const [key, setKey] = useState(presets[0].key);
  const [context, setContext] = useState(() =>
    presets[0].snapshotMode
      ? snapshotText({ variables: presets[0].variables })
      : pretty({ variables: presets[0].variables }),
  );
  const [snapshotMode, setSnapshotMode] = useState(!!presets[0].snapshotMode);
  const [expected, setExpected] = useState("");
  let output: unknown;
  let error = "";
  let outputText = "";
  let result: ReturnType<typeof testRegistry>[number] | undefined;
  try {
    const definition = JSON.parse(registry) as Record<string, unknown>;
    const diagnostics = validateRegistry(definition, {
      parseExpression: provider.validate,
    });
    if (diagnostics.length)
      throw new Error(
        diagnostics.map((item) => item.path + ": " + item.message).join("\n"),
      );
    const mock = (
      snapshotMode
        ? restoreTraceSnapshot(JSON.parse(context) as SerializedSnapshot)
        : JSON.parse(context)
    ) as BindingContext;
    output = evaluateRegistryEntry(definition, key, mock, provider);
    outputText = snapshotMode ? snapshotText(output) : pretty(output);
    if (expected.trim()) {
      const fixture: RegistryTestCase = {
        name: key,
        registryKey: key,
        context: mock,
        expected: snapshotMode
          ? restoreTraceSnapshot(JSON.parse(expected) as SerializedSnapshot)
          : JSON.parse(expected),
      };
      result = testRegistry(definition, [fixture], provider)[0];
    }
  } catch (reason) {
    error = String(reason);
  }
  return (
    <section className="mf-expression-playground">
      <label>
        Preset{" "}
        <select
          value={selected}
          onChange={(event) => {
            const index = Number(event.target.value),
              preset = presets[index];
            setSelected(index);
            setRegistry(pretty(preset.registry));
            setKey(preset.key);
            const useSnapshot = !!preset.snapshotMode;
            setSnapshotMode(useSnapshot);
            setContext(
              useSnapshot
                ? snapshotText({ variables: preset.variables })
                : pretty({ variables: preset.variables }),
            );
            setExpected("");
          }}
        >
          {presets.map((preset, i) => (
            <option key={preset.name} value={i}>
              {preset.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        <label>
          Registry entry{" "}
          <input value={key} onChange={(event) => setKey(event.target.value)} />
        </label>
      </p>
      <p>
        <label>
          Developer JSON registry
          <br />
          <textarea
            rows={14}
            cols={60}
            value={registry}
            onChange={(event) => setRegistry(event.target.value)}
          />
        </label>
      </p>
      <p>
        <label>
          <input
            type="checkbox"
            checked={snapshotMode}
            onChange={(event) => {
              const enabled = event.target.checked;
              setSnapshotMode(enabled);
              setContext(
                enabled
                  ? snapshotText({ variables: presets[selected].variables })
                  : pretty({ variables: {} }),
              );
              setExpected("");
            }}
          />{" "}
          Serialized graph fixture
        </label>
      </p>
      <p>
        <label>
          Mock execution context
          <br />
          <textarea
            rows={10}
            cols={60}
            value={context}
            onChange={(event) => setContext(event.target.value)}
          />
        </label>
      </p>
      <h3>Resolved payload</h3>
      {error ? <p role="alert">{error}</p> : <pre>{outputText}</pre>}
      {!error && renderPreview && <div>{renderPreview(output)}</div>}
      <h3>Expected output (optional)</h3>
      <textarea
        aria-label="Expected JSON output"
        rows={8}
        cols={60}
        value={expected}
        onChange={(event) => setExpected(event.target.value)}
      />
      <button
        type="button"
        disabled={!!error}
        onClick={() => setExpected(outputText)}
      >
        Use resolved output as expected
      </button>
      {result && (
        <p className="mf-expression-playground-status" role="status">
          {result.passed
            ? "Test passed"
            : "Test failed: output differs from expected"}
        </p>
      )}
    </section>
  );
}
