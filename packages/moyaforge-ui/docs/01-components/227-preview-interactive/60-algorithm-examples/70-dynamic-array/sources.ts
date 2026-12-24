export const annotatedFiles = {
  "DynamicArray.ts": `class DynamicArray {
  private data: number[];
  private size = 0;
  constructor(capacity: number) {
    this.data = new Array(capacity); // @step initialize
  }
  get(i: number) {
    return this.data[i]; // @step get
  }
  set(i: number, value: number) {
    this.data[i] = value; // @step set
  }
  pushback(value: number) {
    if (this.size === this.data.length) this.resize(); // @step check
    this.data[this.size++] = value; // @step push
  }
  popback() {
    return this.data[--this.size]; // @step pop
  }
  resize() {
    const next = new Array(this.data.length * 2); // @step allocate
    for (let i = 0; i < this.size; i++) {
      next[i] = this.data[i]; // @step copy
    }
    this.data = next; // @step replace
  }
  getSize() { return this.size; } // @step size
  getCapacity() { return this.data.length; } // @step capacity
}`,
};
