export interface RegistryManifest {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  registryDependencies?: Record<string, string>;
}

/** A package root from which the registry can discover and install components. */
export type RegistryType =
  | "registry:ui"
  | "registry:component"
  | "registry:block"
  | "registry:hook"
  | "registry:lib"
  | "registry:page"
  | "registry:file"
  | "registry:item"
  | "registry:style"
  | "registry:theme"
  | "registry:font"
  | "registry:base";

export interface RegistryComponentSource {
  /** Default classification for discovered entries. */
  type?: RegistryType;
  /** Discover standalone modules instead of directory index entries. */
  discovery?: "directories" | "files";
  /** Override classifications by entry folder name. */
  types?: Readonly<Record<string, RegistryType>>;
  /** Installation root for entries discovered in this source. */
  target?: string;
  /** Workspace-relative package directory containing package.json. */
  packagePath: string;
  /** Package-relative component directory; defaults to src/components. */
  componentsPath?: string;
  /** Optional public registry names keyed by component folder name. */
  nameOverrides?: Readonly<Record<string, string>>;
  runnersPath?: string;
}

export interface SourceContext {
  discovery: "directories" | "files";
  type: RegistryType;
  types: Readonly<Record<string, RegistryType>>;
  target: string;
  sourceRoot: string;
  componentRoot: string;
  declared: Record<string, string>;
  nameOverrides: Readonly<Record<string, string>>;
  runnersRoot?: string;
}

export interface RegistrySpec {
  entry: string;
  source: SourceContext;
  template?: boolean;
  utility?: boolean;
  type?: RegistryType;
}

export interface RegistryFile {
  path: string;
  type: RegistryType;
  target: string;
}

export interface RegistryItem {
  name: string;
  type: RegistryType;
  title: string;
  description: string;
  docs?: string;
  dependencies: string[];
  registryDependencies?: string[];
  files: RegistryFile[];
}

export interface BuildContext {
  root: string;
  sources: SourceContext[];
  templateRoot?: string;
  docsRoot?: string;
  targetDir: string;
}
