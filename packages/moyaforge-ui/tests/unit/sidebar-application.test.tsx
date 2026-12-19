import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Search } from "../../src/components/Search/index.js";
import {
  Sidebar,
  SidebarOutline,
} from "../../src/components/SidebarV2/index.js";

describe("Sidebar application variant", () => {
  it("opts in without changing the default class or forwarding variant", () => {
    const standard = renderToStaticMarkup(
      <Sidebar className="custom">Navigation</Sidebar>,
    );
    expect(standard).toContain('class="mf-sidebar-v2 custom"');
    expect(standard).not.toContain("mf-sidebar-v2-application");

    const application = renderToStaticMarkup(
      <Sidebar variant="application" className="custom">
        Navigation
      </Sidebar>,
    );
    expect(application).toContain(
      'class="mf-sidebar-v2 mf-sidebar-v2-application custom"',
    );
    expect(application).toContain(
      'data-moyaforge-sidebar-variant="application"',
    );
    expect(application).not.toContain(' variant="application"');
  });

  it("preserves accessible search, selection, and controlled disclosure", () => {
    const html = renderToStaticMarkup(
      <Sidebar variant="application" aria-label="Documentation">
        <Sidebar.Content>
          <Search
            value="guide"
            onChange={() => undefined}
            inputProps={{ "aria-label": "Search documentation" }}
          />
          <Sidebar.Section title="Guide" count={2}>
            <Sidebar.Group label="Getting started" expanded count={2}>
              <Sidebar.Item active>Overview</Sidebar.Item>
              <SidebarOutline
                items={[{ id: "setup", label: "Setup" }]}
                value="setup"
                onChange={() => undefined}
              />
            </Sidebar.Group>
            <Sidebar.Group label="Collapsed" expanded={false}>
              <Sidebar.Item>Hidden page</Sidebar.Item>
            </Sidebar.Group>
          </Sidebar.Section>
        </Sidebar.Content>
      </Sidebar>,
    );
    expect(html).toContain('aria-label="Search documentation"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('aria-current="location"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("Hidden page");
  });
});
