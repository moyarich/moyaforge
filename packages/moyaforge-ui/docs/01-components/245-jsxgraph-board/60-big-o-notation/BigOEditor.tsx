import { PreviewCodeEditor } from "../../../../src/components/PreviewCodeEditor/index.js";
import type { ComponentProps } from "react";
import BigOPreview from "./BigOPreview.tsx";

type Props = Pick<ComponentProps<typeof PreviewCodeEditor>, "title" | "files">;

export default function BigOEditor({ title, files }: Props) {
  return (
    <PreviewCodeEditor
      title={title}
      files={files}
      height={440}
      renderPreview={(currentFiles) => (
        <BigOPreview
          source={currentFiles.find((file) => file.name === "Example.tsx")?.value ?? ""}
          styles={currentFiles.find((file) => file.name === "Example.css")?.value ?? ""}
        />
      )}
    />
  );
}
