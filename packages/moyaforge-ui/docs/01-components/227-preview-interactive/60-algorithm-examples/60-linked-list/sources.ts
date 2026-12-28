// Load the actual language source files so displayed code and annotations stay in sync.
import source0 from "./sources/Python.py?raw";
import source1 from "./sources/Java.java?raw";
import source2 from "./sources/C++.cpp?raw";
import source3 from "./sources/JavaScript.js?raw";
import source4 from "./sources/CSharp.cs?raw";
import source5 from "./sources/Go.go?raw";
import source6 from "./sources/Kotlin.kt?raw";
import source7 from "./sources/Swift.swift?raw";

export const annotatedFiles: Record<string, string> = {
  "Python.py": source0,
  "Java.java": source1,
  "C++.cpp": source2,
  "JavaScript.js": source3,
  "CSharp.cs": source4,
  "Go.go": source5,
  "Kotlin.kt": source6,
  "Swift.swift": source7,
};
