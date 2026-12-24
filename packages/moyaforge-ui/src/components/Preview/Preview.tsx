import "./Preview.css";
import {
  useEffect,
  useId,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import {
  PreviewContext,
  type PreviewState,
  type View,
} from "./PreviewContext.js";
import { PreviewActions } from "./PreviewActions.js";
import { PreviewSplitToggle, PreviewPaneToggle } from "./PreviewCodeToggle.js";
import { PreviewContent } from "./PreviewContent.js";
import { PreviewCopyButton } from "./PreviewCopyButton.js";
import { isPreviewSlot } from "./previewUtils.js";
import { PreviewHeader } from "./PreviewHeader.js";
import { PreviewSource } from "./PreviewSource.js";
import { PreviewOutput } from "./PreviewOutput.js";
import { PreviewOutputToggle } from "./PreviewOutputToggle.js";
import { PreviewTitle } from "./PreviewTitle.js";

/** Source is supplied by the caller (or MDX tooling), not extracted from React children. */
export interface PreviewProps extends Omit<
  ComponentPropsWithoutRef<"section">,
  "title"
> {
  /** Allow resizing the outer preview frame. @default true */
  resizable?: boolean;
  /** Visible heading for the shorthand composition. */
  title?: string;
  /** Text used by the source view and copy action. */
  source?: string;
  /** Syntax grammar for the shorthand source view. @default "tsx" */
  language?: string;
  /** Initial live or code view. */
  defaultView?: View;
  view?: View;
  onViewChange?: (view: View) => void;
  /** Optional output for the shorthand composition. */
  output?: ReactNode;
  /** Label for the output region and toggle. */
  outputLabel?: string;
  /** Output visibility, synchronized when the prop changes. */
  showOutput?: boolean;
  /** Called when the user toggles output visibility. */
  onOutputChange?: (visible: boolean) => void;
}
/**
 * Coordinate the live view, source view, output and refresh state for preview slots.
 * Source is explicitly supplied by the caller; React children are not serialized.
 */
export function Preview({
  children,
  title = "Component preview",
  source,
  language = "tsx",
  defaultView = "preview",
  view: controlledView,
  onViewChange,
  output,
  outputLabel = "Output",
  showOutput = false,
  onOutputChange,
  className,
  resizable = true,
  ...props
}: PreviewProps) {
  const [localView, setLocalView] = useState<View>(defaultView);
  const view = controlledView ?? localView;
  const setView = (next: View) => {
    if (controlledView === undefined) setLocalView(next);
    onViewChange?.(next);
  };
  const contentId = useId();
  const outputId = useId();
  const [outputOpen, setOutputOpen] = useState(showOutput);
  useEffect(() => setOutputOpen(showOutput), [showOutput]);
  const state: PreviewState = {
    view,
    setView,
    contentId,
    source,
    outputId,
    outputOpen,
    setOutputOpen: (open) => {
      setOutputOpen(open);
      onOutputChange?.(open);
    },
    outputLabel,
  };
  const hasSlots = Array.isArray(children)
    ? children.some((child) => isPreviewSlot(child))
    : isPreviewSlot(children);
  return (
    <PreviewContext.Provider value={state}>
      <section
        data-moyaforge-preview=""
        data-view={view}
        aria-label={title}
        className={[
          "mf-preview",
          (view === "split" || view === "split-vertical") && "mf-preview-split",
          view === "split-vertical" && "mf-preview-split-vertical",
          resizable && "mf-preview-resizable",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        {hasSlots ? (
          children
        ) : (
          <>
            <PreviewHeader>
              <PreviewTitle>{title}</PreviewTitle>
              {(source !== undefined || output != null) && (
                <PreviewActions>
                  {source !== undefined && (
                    <>
                      <PreviewPaneToggle view="preview" />
                      <PreviewPaneToggle view="code" />
                      <PreviewSplitToggle />
                      <PreviewSplitToggle direction="vertical" />
                      <PreviewCopyButton />
                    </>
                  )}
                  {output != null && <PreviewOutputToggle />}
                </PreviewActions>
              )}
            </PreviewHeader>
            <PreviewContent>{children}</PreviewContent>
            {source !== undefined && (
              <PreviewSource code={source} language={language} />
            )}
            {output != null && <PreviewOutput>{output}</PreviewOutput>}
          </>
        )}
      </section>
    </PreviewContext.Provider>
  );
}
