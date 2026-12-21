/** [from, to]. Strings replace every occurrence; RegExps use their own flags. */
export type Replacement = [from: string | RegExp, to: string];

/* ---------- Default replacement ---------- */

/** Default portable import rewrites for displayed documentation snippets. */
export const CODE_REPLACEMENTS: Replacement[] = [
  // any "../../.../src/components/<path>.js" -> "@/components/ui/<path>"
  [/(?:\.\.\/)+src\/components\/([^"']+?)\.js/g, "@/components/ui/$1"],
  // "../setup" or '../setup' -> "./setup" (keeps the original quote style)
  [/(["'])\.\.\/setup\1/g, "$1./setup$1"],
];

/** Apply ordered display-only replacements without changing the original source. */
export function applyReplacements(
  code: string,
  replacements: readonly Replacement[],
) {
  return replacements.reduce(
    (acc, [from, to]) =>
      typeof from === "string"
        ? acc.split(from).join(to)
        : acc.replace(from, to),
    code,
  );
}
