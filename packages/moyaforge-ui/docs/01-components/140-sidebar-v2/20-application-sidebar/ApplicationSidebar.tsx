import { useState } from "react";
import { BookOpen, Braces, Puzzle } from "lucide-react";
import { Search } from "../../../../src/components/Search/index.js";
import {
  Sidebar,
  SidebarOutline,
} from "../../../../src/components/SidebarV2/index.js";

const pages = [
  { id: "overview", label: "Overview" },
  { id: "installation", label: "Installation" },
  { id: "configuration", label: "Configuration" },
  { id: "components", label: "Components" },
  { id: "extensions", label: "Extensions" },
];

export default function ApplicationSidebar() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("installation");
  const [expanded, setExpanded] = useState({
    guide: true,
    components: true,
    extensions: true,
  });
  const normalizedQuery = query.trim().toLowerCase();
  const results = pages.filter((page) =>
    page.label.toLowerCase().includes(normalizedQuery),
  );

  function toggle(group: keyof typeof expanded) {
    setExpanded((current) => ({ ...current, [group]: !current[group] }));
  }

  function item(page: (typeof pages)[number]) {
    return (
      <Sidebar.Item
        key={page.id}
        active={page.id === selected}
        onSelect={() => setSelected(page.id)}
      >
        {page.label}
      </Sidebar.Item>
    );
  }

  return (
    <div
      style={{
        height: 470,
        width: "min(100%, 320px)",
        border: "1px solid var(--mf-sidebar-border-color)",
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <Sidebar variant="application" aria-label="Application documentation">
        <Sidebar.Header>Documentation</Sidebar.Header>
        <Sidebar.Content>
          <Search
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            inputProps={{
              "aria-label": "Search documentation",
              placeholder: "Search all documentation…",
            }}
          />
          {normalizedQuery ? (
            <Sidebar.Section title="Search results" count={results.length}>
              {results.length ? (
                results.map(item)
              ) : (
                <p role="status">No matching pages</p>
              )}
            </Sidebar.Section>
          ) : (
            <>
              <Sidebar.Section title="Guide" count={3}>
                <Sidebar.Group
                  label="Getting started"
                  icon={<BookOpen aria-hidden="true" />}
                  count={3}
                  expanded={expanded.guide}
                  onToggle={() => toggle("guide")}
                >
                  {item(pages[0])}
                  {item(pages[1])}
                  <SidebarOutline
                    items={[
                      { id: "requirements", label: "Requirements" },
                      { id: "setup", label: "Setup" },
                    ]}
                    value={selected}
                    onChange={setSelected}
                  />
                  {item(pages[2])}
                </Sidebar.Group>
              </Sidebar.Section>
              <Sidebar.Section title="Reference" count={2}>
                <Sidebar.Group
                  label="Components"
                  icon={<Braces aria-hidden="true" />}
                  count={2}
                  expanded={expanded.components}
                  onToggle={() => toggle("components")}
                >
                  {item(pages[3])}
                  <Sidebar.Group
                    label="Extensibility"
                    icon={<Puzzle aria-hidden="true" />}
                    count={1}
                    expanded={expanded.extensions}
                    onToggle={() => toggle("extensions")}
                  >
                    {item(pages[4])}
                  </Sidebar.Group>
                </Sidebar.Group>
              </Sidebar.Section>
            </>
          )}
        </Sidebar.Content>
        <Sidebar.Footer>Documentation workspace</Sidebar.Footer>
      </Sidebar>
    </div>
  );
}
