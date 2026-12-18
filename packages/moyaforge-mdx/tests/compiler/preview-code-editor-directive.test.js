import { test, expect } from "vitest";
import { compile } from "@mdx-js/mdx";
import { createMdxOptions } from "../../dist/index.js";

const options = createMdxOptions({
  componentMappings: {
    "preview-code-editor": {
      component: "PreviewCodeEditor",
      titleProp: "title",
      editableCode: true,
    },
  },
});

test("emits literal editable files and forwards presentation props", async () => {
  const result = String(
    await compile(
      [
        ':::preview-code-editor[Programs]{direction="vertical"}',
        "",
        '```js filename="search.js"',
        'console.log("hello");',
        "```",
        "",
        "```python",
        'print("hello")',
        "```",
        "",
        ":::",
      ].join("\n"),
      options,
    ),
  );
  expect(result).toContain("PreviewCodeEditor");
  expect(result).toContain('title: "Programs"');
  expect(result).toContain('direction: "vertical"');
  expect(result).toContain("search.js");
  expect(result).toContain("example-2.py");
  expect(result).toContain("console.log");
  expect(result).toContain("print");
  expect(result).not.toContain("_components.pre");
});

test.each([
  "Text instead of code.",
  "```\nmissing language\n```",
  '```js filename="same.js"\n1\n```\n\n```js filename="same.js"\n2\n```',
])("rejects invalid editor bodies", async (body) => {
  await expect(
    compile(":::preview-code-editor[Invalid]\n\n" + body + "\n\n:::", options),
  ).rejects.toThrow(/preview-code-editor/);
});

test("normalizes React fence languages for Monaco", async () => {
  const result = String(await compile([
    "::::preview-code-editor[React]",
    "",
    '```tsx filename="Example.tsx"',
    "export default () => <div />;",
    "```",
    "",
    '```jsx filename="Other.jsx"',
    "export default () => <div />;",
    "```",
    "",
    "::::",
  ].join("\n"), options));
  expect(result).toMatch(/language["']?\]?\s*:\s*"typescript"/);
  expect(result).toMatch(/language["']?\]?\s*:\s*"javascript"/);
  expect(result).toContain("Example.tsx");
  expect(result).toContain("Other.jsx");
});

test("forwards arbitrary declarative editor props without an allowlist", async () => {
  const result = String(await compile([
    ':::preview-code-editor[Example]{showConsole defaultOutputOpen=false height=440 futureProp="custom" options=\'json:{"minimap":{"enabled":false}}\'}',
    "",
    "```tsx",
    "export default () => null;",
    "```",
    "",
    ":::",
  ].join("\n"), options));
  expect(result).toContain("showConsole: true");
  expect(result).toContain("defaultOutputOpen: false");
  expect(result).toContain("height: 440");
  expect(result).toContain('futureProp: "custom"');
  expect(result).toContain("minimap");
});
