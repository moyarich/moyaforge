import type { ReactNode } from "react";
import { PreviewHeader } from "./PreviewHeader.js";
import { PreviewTitle } from "./PreviewTitle.js";
import { PreviewActions } from "./PreviewActions.js";
import { PreviewContent } from "./PreviewContent.js";
import { PreviewSource } from "./PreviewSource.js";
import { PreviewFooter } from "./PreviewFooter.js";
import { PreviewOutput } from "./PreviewOutput.js";
import { PreviewOutputToggle } from "./PreviewOutputToggle.js";

const slotComponents = new Set<unknown>([
  PreviewHeader,
  PreviewTitle,
  PreviewActions,
  PreviewContent,
  PreviewSource,
  PreviewFooter,
  PreviewOutput,
  PreviewOutputToggle,
]);
export function isPreviewSlot(value: ReactNode): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    slotComponents.has(value.type)
  );
}
