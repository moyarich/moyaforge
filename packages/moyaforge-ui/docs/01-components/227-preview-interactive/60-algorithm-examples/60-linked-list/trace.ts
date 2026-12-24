export const files = {
  "Python.py": "class ListNode:\n    def __init__(self, val):\n        self.val = val\n        self.next = None",
  "Java.java": "class ListNode {\n    String val; ListNode next;\n    ListNode(String val) {\n        this.val = val;\n        this.next = null;\n    }\n}",
  "C++.cpp": "struct ListNode {\n    std::string val; ListNode* next;\n    ListNode(std::string value) {\n        val = value;\n        next = nullptr;\n    }\n};",
  "JavaScript.js": "class ListNode {\n    constructor(val) {\n        this.val = val;\n        this.next = null;\n    }\n}",
  "C#.cs": "class ListNode {\n    string val; ListNode? next;\n    public ListNode(string val) {\n        this.val = val;\n        this.next = null;\n    }\n}",
  "Go.go": "type ListNode struct {\n    Val string\n    Next *ListNode\n}\nfunc NewNode(val string) *ListNode {\n    node := &ListNode{Val: val}\n    node.Next = nil\n    return node\n}",
  "Kotlin.kt": "class ListNode(value: String) {\n    val value = value\n    var next: ListNode? = null\n}",
  "Swift.swift": "class ListNode {\n    var val: String\n    var next: ListNode?\n    init(_ val: String) {\n        self.val = val\n        self.next = nil\n    }\n}",
};
const lines = [3, 4, 4, 3, 4, 6, 2, 5];
export const steps = [0, 1].map((state) => ({
  state,
  highlights: Object.keys(files).map((file, index) => ({
    file, startLine: lines[index] + state, endLine: lines[index] + state,
  })),
}));
