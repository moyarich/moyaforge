/** Public registry-source API. Implementation modules are split by responsibility. */
export { createContext } from "./registry-context.ts";
export { discoverSpecs } from "./registry-discovery.ts";
export { buildItem } from "./registry-item.ts";
export type {
  RegistryComponentSource,
  RegistryItem,
} from "./registry-types.ts";
