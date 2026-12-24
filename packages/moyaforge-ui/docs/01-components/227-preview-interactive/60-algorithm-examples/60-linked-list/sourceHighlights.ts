const anchors: Record<string, Record<string, string>> = {
  "Python.py": {
    "value": "self.val = val",
    "next": "self.next = None"
  },
  "Java.java": {
    "value": "this.val = val;",
    "next": "this.next = null;"
  },
  "C++.cpp": {
    "value": "val = value;",
    "next": "next = nullptr;"
  },
  "JavaScript.js": {
    "value": "this.val = val;",
    "next": "this.next = null;"
  },
  "C#.cs": {
    "value": "this.val = val;",
    "next": "this.next = null;"
  },
  "Go.go": {
    "value": "node := &ListNode{Val: val}",
    "next": "node.Next = nil"
  },
  "Kotlin.kt": {
    "value": "val value = value",
    "next": "var next: ListNode? = null"
  },
  "Swift.swift": {
    "value": "self.val = val",
    "next": "self.next = nil"
  }
};

/** Resolve semantic operations against the current source, using one-based lines. */
export function resolveHighlights(files: Readonly<Record<string, string>>, operations: readonly string[]) {
  return Object.entries(files).flatMap(([file, source]) => operations.map((operation) => {
    const anchor = anchors[file]?.[operation];
    const matches = source.split(/\r?\n/).flatMap((line, index) => line.trim() === anchor ? [index + 1] : []);
    if (matches.length !== 1) throw new Error(`Expected one source anchor for ${file}: ${operation}`);
    return { file, startLine: matches[0], endLine: matches[0] };
  }));
}
