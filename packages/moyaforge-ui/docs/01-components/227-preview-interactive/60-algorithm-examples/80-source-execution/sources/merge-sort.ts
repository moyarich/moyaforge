export function run(arr: number[]): number[] {
  // @emit("trace", $registry.enter)
  if (arr.length < 2) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = run(arr.slice(0, mid));
  const right = run(arr.slice(mid));
  const merged: number[] = [];
  while (left.length && right.length) {
    merged.push((left[0] <= right[0] ? left : right).shift()!);
    // @emit("trace", $registry.merge)
  }
  const result = merged.concat(left, right);
  // @emit("trace", $registry.done)
  return result;
}
