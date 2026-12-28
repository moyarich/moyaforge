type Node = { value: number; next?: Node };
export function run(values: number[]) {
  let head: Node | undefined;
  let tail: Node | undefined;
  for (const value of values) {
    const node: Node = { value };
    if (!head) head = node;
    if (tail) tail.next = node;
    tail = node;
    tail.next = head;
    // @emit("trace", $registry.link)
  }
  return head;
}
