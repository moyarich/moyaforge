---
title: Markdown file preview
---

# Markdown file preview

Use the [Vite setup for files and modules](../page.mdx#vite-setup-for-files-and-modules). The `component` attribute selects the live React component. The nested `preview-code-sources` directive lists the files shown in the Code view.

::::preview-code[Greeting]{component="./GreetingCard.tsx"}

::preview-code-sources{files="./GreetingCard.tsx,./greeting-card.css,./greeting-message.ts" replacements="portable"}

::::
