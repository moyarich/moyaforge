export interface DiscoveredSourceFile {
  absolute: string;
  relative: string;
}

export { isContentPageFile } from "./is-content-page-file.js";
export { discoverSourceFilesSync } from "./discover-source-files-sync.js";
