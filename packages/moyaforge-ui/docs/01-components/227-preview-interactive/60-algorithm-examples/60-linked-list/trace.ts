export const operationIds = ["value","next"] as const;
export type Operation = (typeof operationIds)[number];
export const annotatedFiles = {
  "Python.py": "class ListNode:\n    def __init__(self, val):\n        self.val = val /* @step:value */\n        self.next = None /* @step:next */",
  "Java.java": "class ListNode {\n    String val; ListNode next;\n    ListNode(String val) {\n        this.val = val; /* @step:value */\n        this.next = null; /* @step:next */\n    }\n}",
  "C++.cpp": "struct ListNode {\n    std::string val; ListNode* next;\n    ListNode(std::string value) {\n        val = value; /* @step:value */\n        next = nullptr; /* @step:next */\n    }\n};",
  "JavaScript.js": "class ListNode {\n    constructor(val) {\n        this.val = val; /* @step:value */\n        this.next = null; /* @step:next */\n    }\n}",
  "C#.cs": "class ListNode {\n    string val; ListNode? next;\n    public ListNode(string val) {\n        this.val = val; /* @step:value */\n        this.next = null; /* @step:next */\n    }\n}",
  "Go.go": "type ListNode struct {\n    Val string\n    Next *ListNode\n}\nfunc NewNode(val string) *ListNode {\n    node := &ListNode{Val: val} /* @step:value */\n    node.Next = nil /* @step:next */\n    return node\n}",
  "Kotlin.kt": "class ListNode(value: String) {\n    val value = value /* @step:value */\n    var next: ListNode? = null /* @step:next */\n}",
  "Swift.swift": "class ListNode {\n    var val: String\n    var next: ListNode?\n    init(_ val: String) {\n        self.val = val /* @step:value */\n        self.next = nil /* @step:next */\n    }\n}",
};
export const steps = [0, 1].map((state) => ({ state, operations: [state === 0 ? "value" : "next"] as Operation[] }));
