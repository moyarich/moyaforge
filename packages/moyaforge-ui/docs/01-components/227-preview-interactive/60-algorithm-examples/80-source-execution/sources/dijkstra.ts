export function run(graph: Record<string, [string, number][]>) {
  const dist = new Map(Object.keys(graph).map(v => [v, Infinity]));
  const visited = new Set<string>();
  dist.set("A", 0);
  for (const _ of Object.keys(graph)) {
    let current: string | undefined;
    for (const v of Object.keys(graph)) {
      if (!visited.has(v) && (current === undefined || dist.get(v)! < dist.get(current)!)) current = v;
    }
    if (current === undefined || dist.get(current) === Infinity) break;
    visited.add(current);
    // @emit("trace", $registry.settle)
    for (const [neighbor, weight] of graph[current]) {
      const candidate = dist.get(current)! + weight;
      if (candidate < dist.get(neighbor)!) {
        dist.set(neighbor, candidate);
        // @emit("trace", $registry.relax)
      }
    }
  }
  return dist;
}
