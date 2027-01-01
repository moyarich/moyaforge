# Virtual MDX preview utilities

Private documentation helpers for isolated, interactive Markdown and MDX examples. Keep example components, styles and documents beside their owning page under `examples/`. Shared examples should import canonical files rather than duplicate them.

Use `PreviewInteractive` for layout, import authored Markdown with `?raw`, and use the same in-memory source for rendering and source tabs. Derive heading IDs with the existing heading extractor. Example documents must not become site routes.
