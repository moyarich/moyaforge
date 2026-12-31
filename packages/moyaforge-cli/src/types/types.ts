/** A source write with the snapshot used to detect concurrent edits. */
export interface PlannedFile {
  path: string;
  content: string;
  previous?: string;
  /** Permit a generated merge while preserving unrelated manifest fields. */
  merge?: boolean;
  /** Starter documentation file, eligible for the explicitly selected docs directory. */
  documentation?: boolean;
}

/** A reviewable installation plan; creating a plan performs no writes. */
export interface InstallPlan {
  files: PlannedFile[];
  dependencies: string[];
  instructions?: string[];
}

/** File metadata accepted from a shadcn-compatible component registry. */
export interface RegistryFile {
  /** shadcn registry file classification. */
  type?: "registry:file" | "registry:component" | "registry:hook" | "registry:lib" | "registry:ui" | "registry:page" | "registry:block" | "registry:style" | "registry:theme" | "registry:font";
  path: string;
  target?: string;
  content?: string;
}

/** A component and the source files and dependencies required to install it. */
export interface RegistryItem {
  /** shadcn registry item classification. */
  type?: "registry:ui" | "registry:component" | "registry:hook" | "registry:lib" | "registry:block" | "registry:file" | "registry:page" | "registry:style" | "registry:theme" | "registry:item" | "registry:font" | "registry:base";
  name: string;
  title?: string;
  description?: string;
  docs?: string;
  dependencies?: string[];
  registryDependencies?: string[];
  devDependencies?: string[];
  files?: RegistryFile[];
}

/** Registry metadata used by listing and installation. */
export interface Registry {
  items: RegistryItem[];
}

/** Consumer manifest fields modified by scaffolding; other fields are retained. */
export interface PackageManifest {
  name?: string;
  version?: string;
  private?: boolean;
  type?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  [field: string]: unknown;
}
