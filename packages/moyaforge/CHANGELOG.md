# Changelog

Notable changes to this package are recorded here.

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] - 2026-12-31

### Changed

- Remove the MDX package dependency by using structural route metadata and a standalone page ID utility.

- **Breaking:** Make the core package framework-independent. Export content routing and documentation link resolution utilities from the package root without a dependency on MoyaForge UI.

### Removed

- **Breaking:** Remove React routing components, hooks, React dependencies and the `./headless` and `./registry-routes` entry points. Install editable routing source through the CLI or use the independent UI package.

## [0.1.2] - 2026-12-21

### Changed

- Coordinated release alongside the updated MoyaForge UI and CLI packages. No core runtime source changes are included in this release.

- Update sidebar composition coverage to reflect the consolidated sidebar in MoyaForge UI.

## [0.1.1] - 2026-12-11

### Changed

- Lower the minimum Node.js version to 22.20.0, subject to the requirements of installed peers.
- Share MoyaForge MDX with the consuming application as a required peer dependency instead of installing it as a private dependency. Compatible MDX releases within the supported range can be adopted independently.

## [0.1.0] - 2026-11-30

### Added

- Render Markdown and MDX documentation in existing React Router applications without adopting a prescribed layout or theme.
- Load documentation pages on demand, with customizable loading, error and not-found views.
- Resolve internal documentation links, including links between source files, and scroll to and focus linked headings.
- Navigate discovered documentation pages and map ranked search results to their corresponding routes.
- Combine framework routing with your own UI or the optional MoyaForge UI components.

[Unreleased]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge%400.5.0...HEAD
[0.5.0]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge%400.1.2...%40moyarich%2Fmoyaforge%400.5.0
[0.1.2]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge%400.1.1...%40moyarich%2Fmoyaforge%400.1.2
[0.1.1]: https://github.com/moyarich/moyaforge/compare/%40moyarich%2Fmoyaforge%400.1.0...%40moyarich%2Fmoyaforge%400.1.1
[0.1.0]: https://github.com/moyarich/moyaforge/releases/tag/%40moyarich%2Fmoyaforge%400.1.0
