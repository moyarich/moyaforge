export function run(arr: number[]) {
  for (let i = 0; i < arr.length - 1; i++) {
    for (let j = 0; j < arr.length - i - 1; j++) {
      // @emit("trace", $registry.compare)
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        // @emit("trace", $registry.swap)
      }
    }
  }
  // @emit("trace", $registry.done)
  return arr;
}
