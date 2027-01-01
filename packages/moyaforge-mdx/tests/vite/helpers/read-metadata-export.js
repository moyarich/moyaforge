export function readMetadataExport(code, name) {
  const prefix = "export const " + name + " = ";
  const line = code.split("\n").find((value) => value.startsWith(prefix));
  return JSON.parse(line.slice(prefix.length).replace(/;$/, ""));
}
