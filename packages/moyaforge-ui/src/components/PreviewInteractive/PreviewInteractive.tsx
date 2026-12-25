import "./PreviewInteractive.css";
import { Children, isValidElement, forwardRef, useImperativeHandle, useState, type ReactNode, type Ref, type ComponentType } from "react";
import { Settings2, PanelLeft, Code2 } from "lucide-react";
import {
  Preview,
  PreviewHeader,
  PreviewActions,
  PreviewPaneToggle,
  PreviewSplitToggle,
  type View,
  PreviewContent,
  PreviewOutput,
  PreviewOutputToggle,
} from "../Preview/index.js";
import { CodeGroup, CodeTab } from "../CodeGroup/index.js";
import { HighlightedCode, type CodeHighlight } from "../HighlightedCode/HighlightedCode.js";
import { previewLanguage } from "../HighlightedCode/highlightedCodeUtils.js";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "../ResizablePanel/index.js";

/** Content and layout options for an interactive documentation example. */
interface PreviewInteractiveLayoutProps {
  /** Accessible name and visible heading for this example. */
  title: string;
  layout?: "stacked" | "split" | "split-vertical";
  view?: View;
  onViewChange?: (view: View) => void;
  headerDetails?: ReactNode;
  workspaceHeader?: ReactNode;
  workspaceFooter?: ReactNode;
  lineNumbers?: boolean;
  renderer?: ComponentType<PreviewInteractiveSourceRendererProps>;
  /** Optional introduction beneath the heading. */
  description?: ReactNode;
  /** Source text keyed by displayed filename; highlighting follows the extension. */
  files?: Readonly<Record<string, string>>;
  /** Controlled source highlights keyed by displayed filename. */
  highlights?: readonly CodeHighlight[];
  onHighlightsChange?: (highlights: readonly CodeHighlight[]) => void;
  activeFile?: string;
  defaultActiveFile?: string;
  onActiveFileChange?: (file: string) => void;
  /** Rendered example supplied by the consumer; source files are not executed. */
  children?: ReactNode;
  /** Configuration controls. Shares a resizable row with metadata when both exist. */
  controls?: ReactNode;
  /** Resolved values displayed alongside controls, separate from the rendered example. */
  metadata?: ReactNode;
  /** Heading for resolved values. @default "Resolved metadata" */
  metadataTitle?: string;
  /** Optional description alongside the preview row title. */
  previewDescription?: ReactNode;
  /** Description alongside the source row title. @default "Source files" */
  sourceDescription?: ReactNode;
  /** Optional content beneath the source files, such as playback or navigation. */
  sourceFooter?: ReactNode;
  /** Filename to place first in the source tabs. */
  primaryFile?: string;
  /** Additional root class for instance styling. */
  className?: string;
  /** Allow resizing the outer preview frame. @default true */
  resizable?: boolean;
  /** Optional application-owned output, independent of source files. */
  output?: ReactNode;
  /** Label for the output panel and its toggle. */
  outputLabel?: string;
  /** Visibility of the optional output panel, synchronized when changed. */
  showOutput?: boolean;
  /** Called when the user toggles output visibility. */
  onOutputChange?: (visible: boolean) => void;
}

/**
 * Present a live example, optional controls and metadata, and highlighted source tabs.
 * Source text is displayed rather than evaluated; the caller owns interactive state.
 * @example
 * ```tsx
 * <PreviewInteractive title="Button">
 *   <PreviewInteractiveSource files={{ "Example.tsx": "<button>Run</button>" }} />
 *   <PreviewInteractiveContent><button>Run</button></PreviewInteractiveContent>
 * </PreviewInteractive>
 * ```
 */
function PreviewInteractiveLayout({
  title,
  layout = "stacked",
  view: controlledView,
  onViewChange,
  headerDetails,
  workspaceHeader,
  workspaceFooter,
  lineNumbers = false,
  renderer: SourceRenderer = DefaultSourceRenderer,
  description,
  files = {},
  highlights = [],
  activeFile,
  defaultActiveFile,
  onActiveFileChange,
  children,
  controls,
  metadata,
  metadataTitle = "Resolved metadata",
  previewDescription,
  sourceDescription = "Source files",
  sourceFooter,
  primaryFile,
  className,
  output,
  outputLabel,
  showOutput,
  onOutputChange,
  resizable = true,
}: PreviewInteractiveLayoutProps) {
  const [localView, setLocalView] = useState<View | undefined>();
  const view = controlledView ?? localView ?? (layout === "split" ? "split" : "split-vertical");
  const naturalStack = view === "split-vertical" && localView === undefined && controlledView === undefined && layout === "stacked";
  const changeView = (next: View) => { if (controlledView === undefined) setLocalView(next); onViewChange?.(next); };
  const orderedFiles = Object.entries(files).sort(
    ([left], [right]) =>
      Number(right === primaryFile) - Number(left === primaryFile),
  );
  const controlsContent =
    controls == null ? null : (
      <fieldset className="preview-interactive-controls">
        <legend>
          <Settings2 aria-hidden="true" />
          Controls
        </legend>
        {controls}
      </fieldset>
    );
  const metadataContent =
    metadata == null ? null : (
      <section
        className="preview-interactive-metadata"
        aria-label={`${title} metadata`}
      >
        <strong className="preview-interactive-metadata-title">
          {metadataTitle}
        </strong>
        {metadata}
      </section>
    );
  const configuration = (controlsContent || metadataContent) && (
        <div className="preview-interactive-configuration">
          {controlsContent && metadataContent ? (
            <ResizablePanelGroup>
              <ResizablePanel
                defaultSize={50}
                minSize={25}
                className="preview-interactive-configuration-panel"
              >
                {controlsContent}
              </ResizablePanel>
              <ResizableHandle aria-label="Resize preview controls" />
              <ResizablePanel
                defaultSize={50}
                minSize={25}
                className="preview-interactive-configuration-panel"
              >
                {metadataContent}
              </ResizablePanel>
            </ResizablePanelGroup>
          ) : (
            <div className="preview-interactive-configuration-panel">
              {controlsContent}
              {metadataContent}
            </div>
          )}
        </div>
  );
  const sourceContent = (
    <section
        className="preview-interactive-row preview-interactive-code"
        aria-label={`${title} source`}
      >
        <div className="preview-interactive-row-title">
          <Code2 aria-hidden="true" />
          <strong>Code</strong>
          <span>{sourceDescription}</span>
        </div>
        <div className="preview-interactive-source-scroll">
        <CodeGroup label={`${title} files`} activeTab={activeFile} defaultActiveTab={defaultActiveFile} onActiveTabChange={onActiveFileChange}>
          {orderedFiles.map(([path, code]) => (
            <CodeTab key={path} label={path}>
              <SourceRenderer
                file={path}
                code={code}
                lineNumbers={lineNumbers}
                language={previewLanguage(path)}
                highlights={highlights.filter((range) => range.file === path)}
              />
            </CodeTab>
          ))}
        </CodeGroup>
        </div>
        {sourceFooter != null && <div className="preview-interactive-source-footer">{sourceFooter}</div>}
      </section>
  );
  const resultContent = (
    <PreviewContent asChild>
        <section
          className="preview-interactive-row"
          aria-label={`${title} result`}
        >
          <div className="preview-interactive-row-title">
            <PanelLeft aria-hidden="true" />
            <strong>Preview</strong>
            {previewDescription != null && <span>{previewDescription}</span>}
          </div>
          {children}
        </section>
      </PreviewContent>
  );
  return (
    <Preview
      className={["preview-interactive", view === "split" && "preview-interactive--split", className].filter(Boolean).join(" ")}
      title={title}
      view={view}
      onViewChange={changeView}
      resizable={resizable}
      outputLabel={outputLabel}
      showOutput={showOutput}
      onOutputChange={onOutputChange}
    >
      <PreviewHeader className="preview-interactive-header">
        <div>
          <strong>{title}</strong>
          {description != null && <p>{description}</p>}
        </div>
        {headerDetails}
        <PreviewActions>
          <PreviewPaneToggle view="preview" />
          <PreviewPaneToggle view="code" />
          <PreviewSplitToggle />
          <PreviewSplitToggle direction="vertical" />
          {output != null && <PreviewOutputToggle />}
        </PreviewActions>
      </PreviewHeader>
      {configuration}
      {workspaceHeader != null && <div className="preview-interactive-workspace-header">{workspaceHeader}</div>}
      <ResizablePanelGroup direction={view === "split" ? "horizontal" : "vertical"} className={naturalStack || view === "preview" || view === "code" ? "preview-interactive-stacked-group" : view === "split-vertical" ? "preview-interactive-vertical-group" : "preview-interactive-split-group"}>
        <ResizablePanel defaultSize={52} minSize={25} className="preview-interactive-split-source" hidden={view === "preview"}>
          {sourceContent}
        </ResizablePanel>
        <ResizableHandle aria-label="Resize source and preview" hidden={view === "preview" || view === "code" || naturalStack} />
        <ResizablePanel defaultSize={48} minSize={25} className="preview-interactive-split-result" hidden={view === "code"}>
          {resultContent}
        </ResizablePanel>
      </ResizablePanelGroup>
      {workspaceFooter != null && <div className="preview-interactive-workspace-footer">{workspaceFooter}</div>}

      {output != null && (
        <PreviewOutput className="preview-interactive-row">
          {output}
        </PreviewOutput>
      )}

    </Preview>
  );
}

/** Renderer receives the current tab's source and file-local highlights. */
export interface PreviewInteractiveSourceRendererProps {
  file: string;
  code: string;
  language: ReturnType<typeof previewLanguage>;
  lineNumbers: boolean;
  highlights: readonly CodeHighlight[];
}

function DefaultSourceRenderer({ code, language, lineNumbers, highlights }: PreviewInteractiveSourceRendererProps) {
  return <pre><HighlightedCode code={code} language={language} lineNumbers={lineNumbers} highlights={highlights} /></pre>;
}

/** Source configuration and optional footer composition. */
export interface PreviewInteractiveSourceProps {
  files: Readonly<Record<string, string>>;
  highlights?: readonly CodeHighlight[];
  lineNumbers?: boolean;
  primaryFile?: string;
  renderer?: ComponentType<PreviewInteractiveSourceRendererProps>;
  children?: ReactNode;
}
export function PreviewInteractiveSource({ children }: PreviewInteractiveSourceProps) { return <>{children}</>; }
export function PreviewInteractiveSourceFooter({ children }: { children?: ReactNode }) { return <>{children}</>; }
export function PreviewInteractiveHeader({ children }: { children?: ReactNode }) { return <>{children}</>; }
export function PreviewInteractiveFooter({ children }: { children?: ReactNode }) { return <>{children}</>; }
export function PreviewInteractiveContent({ children }: { children?: ReactNode }) { return <>{children}</>; }
export function PreviewInteractiveControls({ children }: { children?: ReactNode }) { return <>{children}</>; }
export function PreviewInteractiveMetadata({ children }: { children?: ReactNode }) { return <>{children}</>; }

export type PreviewInteractiveProps = Omit<PreviewInteractiveLayoutProps, "files" | "renderer" | "lineNumbers" | "primaryFile" | "highlights" | "controls" | "metadata" | "sourceFooter" | "output" | "workspaceHeader" | "workspaceFooter">;
export function PreviewInteractiveOutput({ children }: { children?: ReactNode }) { return <>{children}</>; }

export interface PreviewInteractiveHandle {
  setHighlights(highlights: readonly CodeHighlight[]): void;
  clearHighlights(): void;
  setActiveFile(file: string): void;
  showOutput(): void;
  hideOutput(): void;
}

/** Composable workspace; interaction logic is owned by the consumer. */
export const PreviewInteractive = forwardRef(function PreviewInteractive(
  input: PreviewInteractiveProps,
  ref: Ref<PreviewInteractiveHandle>,
) {
  const props = resolveInteractiveSlots(input);
  const [localHighlights, setLocalHighlights] = useState<readonly CodeHighlight[]>([]);
  const [localOutput, setOutput] = useState<boolean | undefined>(undefined);
  const [localFile, setFile] = useState(props.defaultActiveFile);
  const changeHighlights = (ranges: readonly CodeHighlight[]) => {
    if (props.highlights === undefined) setLocalHighlights(ranges);
    props.onHighlightsChange?.(ranges);
  };
  const changeOutput = (visible: boolean) => {
    if (props.showOutput === undefined) setOutput(visible);
    props.onOutputChange?.(visible);
  };
  const changeFile = (file: string) => {
    if (!Object.prototype.hasOwnProperty.call(props.files ?? {}, file)) return;
    if (props.activeFile === undefined) setFile(file);
    props.onActiveFileChange?.(file);
  };
  useImperativeHandle(ref, () => ({
    setHighlights: changeHighlights,
    clearHighlights: () => changeHighlights([]),
    setActiveFile: changeFile,
    showOutput: () => changeOutput(true),
    hideOutput: () => changeOutput(false),
  }));
  return <PreviewInteractiveLayout
    {...props}
    highlights={props.highlights ?? localHighlights}
    activeFile={props.activeFile ?? localFile}
    onActiveFileChange={changeFile}
    showOutput={props.showOutput ?? localOutput}
    onOutputChange={changeOutput}
  />;
});

/** Normalize shorthand and direct compound slots into the same workspace. */
function resolveInteractiveSlots(input: PreviewInteractiveProps): PreviewInteractiveLayoutProps {
  const props: PreviewInteractiveLayoutProps = { ...input };
  const content: ReactNode[] = [];
  for (const child of Children.toArray(input.children)) {
    if (isValidElement<PreviewInteractiveSourceProps>(child) && child.type === PreviewInteractiveSource) {
      const { children, ...source } = child.props;
      Object.assign(props, source);
      const footer = Children.toArray(children).flatMap((slot) => isValidElement<{ children?: ReactNode }>(slot) && slot.type === PreviewInteractiveSourceFooter ? [slot.props.children] : [slot]);
      if (footer.length > 0) props.sourceFooter = footer;
    } else if (isValidElement<{ children?: ReactNode }>(child) && child.type === PreviewInteractiveHeader) {
      props.workspaceHeader = child.props.children;
    } else if (isValidElement<{ children?: ReactNode }>(child) && child.type === PreviewInteractiveFooter) {
      props.workspaceFooter = child.props.children;
    } else if (isValidElement<{ children?: ReactNode }>(child) && child.type === PreviewInteractiveControls) {
      props.controls = child.props.children;
    } else if (isValidElement<{ children?: ReactNode }>(child) && child.type === PreviewInteractiveMetadata) {
      props.metadata = child.props.children;
    } else if (isValidElement<{ children?: ReactNode }>(child) && child.type === PreviewInteractiveOutput) {
      props.output = child.props.children;
    } else if (isValidElement<{ children?: ReactNode }>(child) && child.type === PreviewInteractiveContent) {
      content.push(child.props.children);
    } else {
      throw new Error("PreviewInteractive requires compound children.");
    }
  }
  props.children = content;
  return props;
}
