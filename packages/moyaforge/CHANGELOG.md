# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- Declare MoyaForge MDX as a required peer dependency shared with the consuming application, and retain it as a development dependency for local builds and tests. Compatible MDX updates no longer require changing the framework's dependency declaration.
- Declare Node.js 22.20.0 as the minimum runtime, subject to the requirements of installed peers.

## [0.1.0] - 2026-11-30

### Added

- Render Markdown and MDX documentation in existing React Router applications without adopting a prescribed layout or theme.
- Load documentation pages on demand, with customizable loading, error and not-found views.
- Resolve internal documentation links, including links between source files, and scroll to and focus linked headings.
- Navigate discovered documentation pages and map ranked search results to their corresponding routes.
- Combine framework routing with your own UI or the optional MoyaForge UI components.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge%400.1.0...HEAD
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge%400.1.0
