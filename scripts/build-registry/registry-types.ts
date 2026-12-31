export interface RegistryManifest {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  registryDependencies?: Record<string, string>;
}

/** A package root from which the registry can discover and install components. */
export interface RegistryComponentSource {
  /** Workspace-relative package directory containing package.json. */
  packagePath: string;
  /** Package-relative component directory; defaults to src/components. */
  componentsPath?: string;
  /** Optional public registry names keyed by component folder name. */
  nameOverrides?: Readonly<Record<string, string>>;
  runnersPath?: string;
}

export interface SourceContext {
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
}

export interface RegistryFile {
  path: string;
  type: "registry:file";
  target: string;
}

export interface RegistryItem {
  name: string;
  type: "registry:block" | "registry:component" | "registry:lib" | "registry:hook";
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
