import { useId, useState, type ChangeEvent } from "react";
import {
  PreviewInteractive,
  PreviewInteractiveSource,
  PreviewInteractiveControls,
  PreviewInteractiveMetadata,
  PreviewInteractiveContent,
} from "../../../../src/components/PreviewInteractive/index.js";

export default function Example({ source }: { source: string }) {
  const id = useId();
  const [message, setMessage] = useState("Hello, workspace.");
  function updateMessage(event: ChangeEvent<HTMLInputElement>) {
    setMessage(event.currentTarget.value);
  }
  return (
    <PreviewInteractive title="Configure a message">
      <PreviewInteractiveSource
        primaryFile="message.json"
        files={{
          "Example.tsx": source,
          "message.json": JSON.stringify({ message }, null, 2),
        }}
      />
      <PreviewInteractiveControls>
        <label htmlFor={id}>
          Message
          <input id={id} value={message} onChange={updateMessage} />
        </label>
      </PreviewInteractiveControls>
      <PreviewInteractiveMetadata>
        <p>{message.length} characters</p>
      </PreviewInteractiveMetadata>
      <PreviewInteractiveContent>
        <p>{message || "Enter a message above."}</p>
      </PreviewInteractiveContent>
    </PreviewInteractive>
  );
}
