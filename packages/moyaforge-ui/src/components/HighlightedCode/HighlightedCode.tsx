import {
  DEFAULT_LANGUAGE,
  THEMES,
  resolveLanguage,
  sourceSegments,
  highlightLine,
  splitHighlightedToken,
  type CodeHighlight,
} from "./highlightedCodeUtils.js";
export type { CodeHighlight } from "./highlightedCodeUtils.js";
export { previewLanguage } from "./highlightedCodeUtils.js";
import { Fragment, type CSSProperties } from "react";
import { createHighlighterCoreSync, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import tsx from "shiki/langs/tsx.mjs";
import typescript from "shiki/langs/typescript.mjs";
import javascript from "shiki/langs/javascript.mjs";
import jsx from "shiki/langs/jsx.mjs";
import csharp from "shiki/langs/csharp.mjs";
import python from "shiki/langs/python.mjs";
import css from "shiki/langs/css.mjs";
import json from "shiki/langs/json.mjs";
import html from "shiki/langs/html.mjs";
import bash from "shiki/langs/bash.mjs";
import markdown from "shiki/langs/markdown.mjs";
import mdx from "shiki/langs/mdx.mjs";
import yaml from "shiki/langs/yaml.mjs";
import mermaid from "shiki/langs/mermaid.mjs";
import lightTheme from "shiki/themes/github-light.mjs";
import darkTheme from "shiki/themes/github-dark.mjs";

import "./HighlightedCode.css";

const DEFAULT_HIGHLIGHTER = /* @__PURE__ */ createHighlighterCoreSync({
  engine: createJavaScriptRegexEngine(),
  langs: [
    tsx,
    typescript,
    javascript,
    jsx,
    css,
    csharp,
    python,
    json,
    html,
    bash,
    markdown,
    mdx,
    yaml,
    mermaid,
  ],
  themes: [lightTheme, darkTheme],
});

/** Source text, grammar selection and optional reusable Shiki highlighter. */
export interface HighlightedCodeProps {
  code: string;
  lineNumbers?: boolean;
  /** Emit one-based data-line attributes, including for plain text. */
  lineAnchors?: boolean;
  highlights?: readonly CodeHighlight[];
  language?: string;
  /** Optional pre-built highlighter; defaults to a shared lazy instance. */
  highlighter?: HighlighterCore;
}

/**
 * Highlight runtime source as escaped React text, preserving exact line endings.
 * MDX raw style/script bodies use CSS/JavaScript grammars without executing code.
 * Browser regression tests should assert computed token colors inside the body,
 * not merely the presence of highlighted tags or token spans.
 */
export function HighlightedCode({
  code,
  lineNumbers = false,
  lineAnchors = false,
  language = DEFAULT_LANGUAGE,
  highlighter = DEFAULT_HIGHLIGHTER,
  highlights = [],
}: HighlightedCodeProps) {
  const lang = resolveLanguage(language);

  if (!highlighter.getLoadedLanguages().includes(lang)) {
    if (!highlights.length && !lineAnchors && !lineNumbers)
      return <code>{code}</code>;
    return (
      <code
        className={
          lineNumbers
            ? "mf-highlighted-code mf-highlighted-code--numbered"
            : "mf-highlighted-code"
        }
      >
        {code.split(/(\r\n|\r|\n)/).map((part, index) =>
          index % 2 ? (
            part
          ) : (
            <span
              key={index}
              data-line={lineAnchors ? index / 2 + 1 : undefined}
              className={[
                "mf-highlighted-code-line",
                lineClass(highlights, index / 2 + 1),
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {splitHighlightedToken(part, 1, index / 2 + 1, highlights).map(
                (piece, i) => (
                  <span key={i} className={piece.className}>
                    {piece.text}
                  </span>
                ),
              )}
            </span>
          ),
        )}
      </code>
    );
  }

  const highlighted = sourceSegments(code, lang).map((segment) => {
    const language = highlighter.getLoadedLanguages().includes(segment.lang)
      ? segment.lang
      : lang;
    const { tokens } = highlighter.codeToTokens(segment.code, {
      lang: language,
      themes: THEMES,
    });

    // Shiki removes line endings from tokens. Restore the exact separators,
    // including CRLF and a trailing newline before the next language segment.
    const lineEndings = segment.code.match(/\r\n|\r|\n/g) ?? [];
    return { tokens, lineEndings };
  });

  return (
    <code
      className={
        lineNumbers
          ? "mf-highlighted-code mf-highlighted-code--numbered"
          : "mf-highlighted-code"
      }
      data-moyaforge-highlighted-code=""
    >
      {highlighted.map(({ tokens, lineEndings }, segmentIndex) => (
        <Fragment key={segmentIndex}>
          {tokens.map((line, lineIndex) => {
            const lineNumber =
              1 +
              lineIndex +
              highlighted
                .slice(0, segmentIndex)
                .reduce((sum, segment) => sum + segment.lineEndings.length, 0);
            return (
              <Fragment key={lineIndex}>
                {lineIndex > 0 && lineEndings[lineIndex - 1]}
                <span
                  data-line={lineAnchors ? lineNumber : undefined}
                  className={[
                    "mf-highlighted-code-line",
                    lineClass(highlights, lineNumber),
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {line.map((token, tokenIndex) => (
                    <span
                      key={tokenIndex}
                      style={
                        {
                          "--shiki-light": token.htmlStyle?.color,
                          "--shiki-dark": token.htmlStyle?.["--shiki-dark"],
                          // Apply token colors directly so host documentation
                          // code styles cannot override embedded CSS/JS grammar.
                          // The public CSS token still takes precedence.
                          color:
                            "var(--mf-preview-syntax-color, var(--_mr-code-highlight-text, light-dark(var(--shiki-light, inherit), var(--shiki-dark, inherit))))",
                        } as CSSProperties
                      }
                    >
                      {splitHighlightedToken(
                        token.content,
                        1 +
                          line
                            .slice(0, tokenIndex)
                            .reduce(
                              (sum, previous) => sum + previous.content.length,
                              0,
                            ),
                        lineNumber,
                        highlights,
                      ).map((piece, index) => (
                        <span key={index} className={piece.className}>
                          {piece.text}
                        </span>
                      ))}
                    </span>
                  ))}
                </span>
              </Fragment>
            );
          })}
          {lineEndings.slice(Math.max(0, tokens.length - 1)).join("")}
        </Fragment>
      ))}
    </code>
  );
}

function lineClass(highlights: readonly CodeHighlight[], line: number) {
  const ranges = highlightLine(highlights, line).filter(
    (range) => range.startColumn === undefined && range.endColumn === undefined,
  );
  return ranges.length
    ? ["mf-code-highlight-line", ...ranges.map((range) => range.className)]
        .filter(Boolean)
        .join(" ")
    : undefined;
}
