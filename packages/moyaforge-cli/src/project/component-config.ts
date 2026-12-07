import { dirname, relative, resolve } from "node:path";
import {
  within,
  defaultComponentPath,
  defaultRegistry,
} from "../registry/registry.js";

export const configSchema = "https://moyarich.github.io/moyaforge/schema.json";
export const aliasKeys = [
  "components",
  "ui",
  "utils",
  "hooks",
  "styles",
] as const;
export type Aliases = Record<(typeof aliasKeys)[number], string>;
export type Registries = Record<string, string>;
export interface ComponentConfig {
  $schema?: string;
  aliases?: Partial<Aliases>;
  registries?: Registries;
}

/** Aliases are project-relative paths; @/ is shorthand for src/. */
export function resolveAlias(root: string, value: string): string {
  if (typeof value !== "string" || !value.trim())
    throw Error("Invalid component alias");
  return relative(
    root,
    within(root, value.startsWith("@/") ? "src/" + value.slice(2) : value),
  ).replaceAll("\\", "/");
}

export function defaultAliases(
  root: string,
  ui = defaultComponentPath,
): Aliases {
  const path = resolveAlias(root, ui);
  const components = dirname(path).replaceAll("\\", "/");
  return {
    components,
    ui: path,
    utils: components + "/utils",
    hooks: components + "/hooks",
    styles: components + "/styles",
  };
}

export function validateConfig(value: unknown): ComponentConfig {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid component configuration");
  const config = value as ComponentConfig;
  for (const key of Object.keys(config))
    if (!["$schema", "aliases", "registries"].includes(key))
      throw Error("Unknown component configuration key: " + key);
  if (config.$schema !== undefined && typeof config.$schema !== "string")
    throw Error("Invalid schema URL");
  if (config.aliases !== undefined) {
    if (
      !config.aliases ||
      typeof config.aliases !== "object" ||
      Array.isArray(config.aliases)
    )
      throw Error("Invalid aliases");
    for (const [key, alias] of Object.entries(config.aliases))
      if (
        !aliasKeys.includes(key as keyof Aliases) ||
        typeof alias !== "string" ||
        !alias.trim()
      )
        throw Error("Invalid alias: " + key);
  }
  if (config.registries !== undefined) {
    if (
      !config.registries ||
      typeof config.registries !== "object" ||
      Array.isArray(config.registries)
    )
      throw Error("Invalid registries");
    for (const [key, source] of Object.entries(config.registries))
      if (
        !/^@[a-z0-9][a-z0-9._-]*$/i.test(key) ||
        typeof source !== "string" ||
        !source.trim()
      )
        throw Error("Invalid registry: " + key);
  }
  return config;
}

export function createComponentConfig(
  root: string,
  path = defaultComponentPath,
  registry = defaultRegistry,
  aliases?: Aliases,
  registries?: Registries,
) {
  const destinations = aliases ?? defaultAliases(root, path);
  return {
    $schema: configSchema,
    aliases: Object.fromEntries(
      Object.entries(destinations).map(([key, value]) => [
        key,
        value.startsWith("src/") ? "@/" + value.slice(4) : value,
      ]),
    ),
    registries: { "@moyaforge": registry, ...registries },
  };
}

export function resolveRegistryLocation(root: string, source: string) {
  return /^https?:\/\//.test(source) ? source : resolve(root, source);
}
