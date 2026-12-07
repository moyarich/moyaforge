import { directiveHeaderRules } from "../plugins/remark/directive-header-rules.js";
import remarkDirective from "remark-directive";
import { remarkNormalizeDirectiveHeaders } from "../plugins/remark/remark-directive/remark-normalize-directive-headers.js";
import { dirname, resolve, posix } from "node:path";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMdx from "remark-mdx";
import remarkFrontmatter from "remark-frontmatter";
import type { PageRegistry } from "../registry/index.js";
import type { TocHeading } from "../navigation/toc/index.js";

export interface LinkIssue {
  file: string;
  href: string;
  reason: "missing-page" | "missing-anchor" | "invalid-link";
}
export interface LinkDocument {
  source: string;
  file: string;
  content: string;
  /** Absolute authored filename, used for source links across content sources. */
  filename?: string;
}

/** Collect all heading IDs recursively for fragment validation. */
function anchors(nodes: readonly TocHeading[]): Set<string> {
  const ids = new Set<string>();
  /** Add each heading and its descendants to the anchor set. */
  const visit = (entries: readonly TocHeading[]) => {
    for (const entry of entries) {
      ids.add(entry.id);
      visit(entry.children ?? []);
    }
  };
  visit(nodes);
  return ids;
}

/**
 * Validate internal Markdown links, definitions and literal MDX anchor hrefs.
 * Checks registered routes and heading IDs; skips external URLs and non-page file links.
 * @param documents - Authored documents with source keys and optional absolute filenames.
 * @param registry - Normalized page registry used to resolve targets.
 * @param headings - Heading trees keyed by source/filename.
 * @returns Issues identifying missing pages, missing anchors or invalid links.
 */
export function validateInternalLinks(
  documents: readonly LinkDocument[],
  registry: PageRegistry,
  headings: Record<string, TocHeading[]>,
): LinkIssue[] {
  const diagnostics: LinkIssue[] = [];
  const bySourceFile = new Map(
    registry.pages.map(
      /** Index each page by its source-qualified filename. */ (page) => [
        page.source + "/" + page.file,
        page,
      ],
    ),
  );
  const byFilename = new Map(
    documents
      .filter(
        /** Keep documents with an absolute authored filename. */ (document) =>
          document.filename,
      )
      .map(
        /** Associate an absolute document filename with its registered page. */ (
          document,
        ) => [
          resolve(document.filename!),
          bySourceFile.get(document.source + "/" + document.file),
        ],
      ),
  );
  for (const document of documents) {
    const key = document.source + "/" + document.file;
    const current = bySourceFile.get(key);
    if (!current) continue;
    const ast = unified()
      .use(remarkParse)
      .use(remarkFrontmatter, ["yaml"])
      .use(remarkGfm)
      .use(remarkMdx)
      .use(remarkDirective)
      .use(remarkNormalizeDirectiveHeaders, directiveHeaderRules, {
        allowInlinePreviewStyles: true,
      })
      .parse(document.content);
    /** Walk the authored AST, recording invalid internal destinations and missing fragments. */
    const visit = (node: any) => {
      const mdxAnchor =
        (node.type === "mdxJsxFlowElement" ||
          node.type === "mdxJsxTextElement") &&
        node.name === "a";
      if (node.type === "link" || node.type === "definition" || mdxAnchor) {
        const href = mdxAnchor
          ? node.attributes?.find(
              /** Match a literal JSX href attribute, excluding expression-valued links. */ (
                attribute: any,
              ) =>
                attribute.type === "mdxJsxAttribute" &&
                attribute.name === "href" &&
                typeof attribute.value === "string",
            )?.value
          : (node.url as string);
        if (href && !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) {
          try {
            const fragmentAt = href.indexOf("#");
            const pathPart = fragmentAt < 0 ? href : href.slice(0, fragmentAt);
            const hash = fragmentAt < 0 ? null : href.slice(fragmentAt + 1);
            // Decode before route lookup so invalid percent escapes are reported
            // consistently even when the target page does not exist.
            const decodedHash = hash === null ? null : decodeURIComponent(hash);
            const clean = decodeURIComponent(pathPart.split("?")[0]);
            if (
              !clean ||
              /\.mdx?$/.test(clean) ||
              !/\.[a-z\d]+$/i.test(clean)
            ) {
              let path = clean
                ? clean.startsWith("/")
                  ? posix.normalize(clean)
                  : posix.resolve(current.path, clean)
                : current.path;
              path =
                path
                  .replace(/\/(?:page\.mdx?|index\.html?)$/, "")
                  .replace(/\/$/, "") || "/";
              const sourceTarget = /\.mdx?$/.test(clean)
                ? document.filename && !clean.startsWith("/")
                  ? byFilename.get(resolve(dirname(document.filename), clean))
                  : bySourceFile.get(
                      clean.startsWith("/")
                        ? clean.slice(1)
                        : document.source +
                            "/" +
                            posix.normalize(
                              posix.join(posix.dirname(document.file), clean),
                            ),
                    )
                : undefined;
              const target =
                sourceTarget?.navigation !== "disabled" && sourceTarget
                  ? sourceTarget
                  : registry.byPath.get(path);
              if (!target)
                diagnostics.push({ file: key, href, reason: "missing-page" });
              else if (
                decodedHash &&
                !anchors(headings[target.source + "/" + target.file] ?? []).has(
                  decodedHash,
                )
              )
                diagnostics.push({ file: key, href, reason: "missing-anchor" });
            }
          } catch {
            diagnostics.push({ file: key, href, reason: "invalid-link" });
          }
        }
      }
      if (Array.isArray(node.children))
        for (const child of node.children) visit(child);
    };
    visit(ast);
  }
  return diagnostics;
}
