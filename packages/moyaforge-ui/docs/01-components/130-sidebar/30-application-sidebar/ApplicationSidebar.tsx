import "./ApplicationSidebar.css";
import { useState } from "react";
import {
  BookOpen,
  Boxes,
  ChevronDown,
  ChevronRight,
  Terminal,
} from "lucide-react";
import { Sidebar } from "../../../../src/components/Sidebar/index.js";
import { Search } from "../../../../src/components/Search/index.js";

const packages = [
  {
    name: "Console",
    icon: Terminal,
    pages: ["Overview", "Configuration", "API reference"],
  },
  {
    name: "Addons",
    icon: Boxes,
    pages: ["Getting started", "Extension points", "Built-in addons"],
  },
];

export default function ApplicationSidebar() {
  const [selected, setSelected] = useState("Console/Overview");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const filtered = packages
    .map((group) => ({
      ...group,
      pages: group.pages.filter((page) =>
        `${group.name} ${page}`.toLowerCase().includes(term),
      ),
    }))
    .filter((group) => group.pages.length);

  return (
    <Sidebar
      variant="application"
      className="application-sidebar-example"
      aria-label="Package navigation"
    >
      <Sidebar.Header>
        <Search
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (event.target.value.trim()) setCollapsed([]);
          }}
          inputProps={{
            "aria-label": "Search packages",
            placeholder: "Search packages",
          }}
        />
      </Sidebar.Header>
      <Sidebar.Content>
        <Sidebar.Section title="Packages" count={filtered.length}>
          {filtered.map(({ name, icon: Icon, pages }) => {
            const expanded = !collapsed.includes(name);
            const Chevron = expanded ? ChevronDown : ChevronRight;
            return (
              <Sidebar.Group
                key={name}
                label={name}
                count={pages.length}
                icon={<Icon aria-hidden="true" />}
                indicator={<Chevron aria-hidden="true" />}
                expanded={expanded}
                onToggle={() =>
                  setCollapsed((current) =>
                    current.includes(name)
                      ? current.filter((id) => id !== name)
                      : [...current, name],
                  )
                }
              >
                {pages.map((page) => {
                  const id = `${name}/${page}`;
                  return (
                    <Sidebar.Item
                      key={id}
                      active={selected === id}
                      onSelect={() => setSelected(id)}
                    >
                      {page}
                    </Sidebar.Item>
                  );
                })}
              </Sidebar.Group>
            );
          })}
          {filtered.length === 0 && <p>No matching packages.</p>}
        </Sidebar.Section>
        <Sidebar.Section title="Resources">
          <Sidebar.Item
            active={selected === "Guides"}
            onSelect={() => setSelected("Guides")}
          >
            <BookOpen aria-hidden="true" /> Guides
          </Sidebar.Item>
        </Sidebar.Section>
      </Sidebar.Content>
      <Sidebar.Footer>{selected}</Sidebar.Footer>
    </Sidebar>
  );
}
