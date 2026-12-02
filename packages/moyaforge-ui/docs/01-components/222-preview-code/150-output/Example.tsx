import { PreviewCode } from "../../../../src/components/PreviewCode/index.js";

export default function Example({ source }: { source: string }) {
  return (
    <PreviewCode
      title="Report preview"
      files={[{ label: "Example.tsx", code: source }]}
      output={<p role="status">Report generated successfully.</p>}
      outputLabel="Status"
      defaultOutputOpen={false}
    >
      <p>Quarterly report</p>
    </PreviewCode>
  );
}
