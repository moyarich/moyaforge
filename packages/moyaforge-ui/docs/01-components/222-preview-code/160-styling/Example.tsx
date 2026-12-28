import { PreviewCode } from "../../../../src/components/PreviewCode/index.js";
import "./Example.css";

export default function Example({
  source,
  cssSource,
}: {
  source: string;
  cssSource: string;
}) {
  return (
    <div className="preview-code-styled-frame">
      <PreviewCode
        title="Styled preview"
        files={[
          { label: "Example.tsx", code: source },
          { label: "Example.css", code: cssSource, language: "css" },
        ]}
      >
        <p>This preview uses a custom frame.</p>
      </PreviewCode>
    </div>
  );
}
