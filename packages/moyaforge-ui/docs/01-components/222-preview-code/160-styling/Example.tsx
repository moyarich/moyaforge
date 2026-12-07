import type { CSSProperties } from "react";
import { PreviewCode } from "../../../../src/components/PreviewCode/index.js";

export default function Example({ source }: { source: string }) {
  const frameStyle: CSSProperties & Record<`--mf-preview-${string}`, string> = {
    "--mf-preview-border": "#3b82f6",
    "--mf-preview-radius": "1rem",
    "--mf-preview-padding": "1rem",
  };

  return (
    <div style={frameStyle}>
      <PreviewCode
        title="Styled preview"
        files={[{ label: "Example.tsx", code: source }]}
      >
        <p>This preview uses a custom frame.</p>
      </PreviewCode>
    </div>
  );
}
