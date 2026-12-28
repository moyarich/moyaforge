const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  ts: "typescript",
  cs: "csharp",
  py: "python",
  js: "javascript",
  sh: "bash",
  shell: "bash",
  md: "markdown",
  yml: "yaml",
  htm: "html",
  mmd: "mermaid",
};

export const THEMES = { light: "github-light", dark: "github-dark" } as const;
export const DEFAULT_LANGUAGE = "tsx";

export function resolveLanguage(language: string): string {
  const requested = language.toLowerCase();
  return LANGUAGE_ALIASES[requested] ?? requested;
}

type HighlightSegment = { lang: string; code: string };

/**
 * For Markdown/MDX source tabs, use CSS and JavaScript grammars inside raw
 * style/script blocks. This is presentation-only and never executes source.
 */
export function sourceSegments(code: string, lang: string): HighlightSegment[] {
  if (lang !== "mdx" && lang !== "markdown") return [{ code, lang }];

  const segments: HighlightSegment[] = [];
  const lines = code.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean) ?? [];
  let embedded: "css" | "javascript" | undefined;

  const append = (part: string, language: string) => {
    const previous = segments.at(-1);
    if (previous?.lang === language) previous.code += part;
    else segments.push({ code: part, lang: language });
  };

  for (const line of lines) {
    const withoutNewline = line.replace(/(?:\r\n|\r|\n)$/, "");
    const open = /^[ \t]*<(style|script)>[ \t]*$/i.exec(withoutNewline);
    const close = /^[ \t]*<\/(style|script)>[ \t]*$/i.exec(withoutNewline);

    if (!embedded && open) {
      append(line, lang);
      embedded = open[1].toLowerCase() === "style" ? "css" : "javascript";
    } else if (
      embedded &&
      close &&
      ((embedded === "css" && close[1].toLowerCase() === "style") ||
        (embedded === "javascript" && close[1].toLowerCase() === "script"))
    ) {
      append(line, lang);
      embedded = undefined;
    } else {
      append(line, embedded ?? lang);
    }
  }

  return segments;
}

/** Infer a supported grammar from a source tab's filename. */
export function previewLanguage(label: string): string {
  const dot = label.lastIndexOf(".");
  return dot === -1 ? "text" : label.slice(dot + 1).toLowerCase();
}

/** One-based source coordinates; columns are optional and end-exclusive. */
export interface CodeHighlight {
  file: string;
  startLine: number;
  endLine: number;
  startColumn?: number;
  endColumn?: number;
  className?: string;
}

export function highlightLine(
  highlights: readonly CodeHighlight[],
  line: number,
) {
  return highlights.filter(
    (range) => range.startLine <= line && range.endLine >= line,
  );
}

/** Split a token at every intersecting inline highlight boundary. */
export function splitHighlightedToken(
  text: string,
  column: number,
  line: number,
  highlights: readonly CodeHighlight[],
) {
  const ranges = highlightLine(highlights, line)
    .filter(
      (range) =>
        range.startColumn !== undefined || range.endColumn !== undefined,
    )
    .map((range) => ({
      start: Math.max(
        0,
        Math.min(
          text.length,
          (line === range.startLine ? (range.startColumn ?? 1) : 1) - column,
        ),
      ),
      end: Math.max(
        0,
        Math.min(
          text.length,
          line === range.endLine && range.endColumn !== undefined
            ? range.endColumn - column
            : text.length,
        ),
      ),
      className: range.className,
    }))
    .filter((range) => range.start < range.end);
  const boundaries = [
    ...new Set([
      0,
      text.length,
      ...ranges.flatMap((range) => [range.start, range.end]),
    ]),
  ].sort((a, b) => a - b);
  return boundaries.slice(0, -1).map((start, index) => {
    const end = boundaries[index + 1];
    const active = ranges.filter(
      (range) => range.start <= start && range.end >= end,
    );
    return {
      text: text.slice(start, end),
      className: active.length
        ? [
            "mf-code-highlight-inline",
            ...active.map((range) => range.className),
          ]
            .filter(Boolean)
            .join(" ")
        : undefined,
    };
  });
}
