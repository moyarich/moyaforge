import { PreviewCodeEditor } from "../../../../src/components/PreviewCodeEditor/index.js";
import type { ComponentProps } from "react";
import BigOPreview from "./BigOPreview.tsx";

type Props = ComponentProps<typeof PreviewCodeEditor>;

export default function BigOEditor(props: Props) {
  return (
    <PreviewCodeEditor
      {...props}
      runSource={undefined}
      direction={undefined}
      renderOutput={undefined}
      renderPreview={(currentFiles, output) => (
        <BigOPreview
          output={output}
          source={
            currentFiles.find((file) => file.name === "Example.tsx")?.value ??
            ""
          }
          styles={
            currentFiles.find((file) => file.name === "Example.css")?.value ??
            ""
          }
        />
      )}
    />
  );
}
