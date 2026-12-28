export const operationIds = [
  "initialize",
  "encode",
  "encoded",
  "start",
  "cursor",
  "delimiter",
  "length",
  "advance",
  "extract",
  "next",
  "done",
] as const;
export type Operation = (typeof operationIds)[number];

export const annotatedFiles = {
  "Solution.cs": `string Encode(string[] values) {
    string s = ""; // @step initialize
    foreach (var value in values) {
        s += value.Length + "#" + value; // @step encode
    }
    return s; // @step encoded
}
List<string> Decode(string s) {
    List<string> res = new(); // @step start
    int i = 0; // @step cursor
    while (i < s.Length) {
        int delim = s.IndexOf('#', i); // @step delimiter
        int len = int.Parse(s.Substring(i, delim - i)); // @step length
        i = delim + 1; // @step advance
        res.Add(s.Substring(i, len)); // @step extract
        i += len; // @step next
    }
    return res; // @step done
}`,
  "Solution.ts": `function encode(values: string[]) {
    let s = ""; // @step initialize
    for (const value of values) {
        s += value.length + "#" + value; // @step encode
    }
    return s; // @step encoded
}
function decode(s: string) {
    const res: string[] = []; // @step start
    let i = 0; // @step cursor
    while (i < s.length) {
        const delim = s.indexOf("#", i); // @step delimiter
        const len = Number(s.slice(i, delim)); // @step length
        i = delim + 1; // @step advance
        res.push(s.slice(i, i + len)); // @step extract
        i += len; // @step next
    }
    return res; // @step done
}`,
  "Solution.py": `def encode(values):
    s = "" # @step initialize
    for value in values:
        s += str(len(value.encode("utf-16-le", "surrogatepass")) // 2) + "#" + value # @step encode
    return s # @step encoded

def decode(s):
    res = [] # @step start
    units = s.encode("utf-16-le", "surrogatepass")
    i = 0 # @step cursor
    while i < len(units) // 2:
        delim = next(j for j in range(i, len(units) // 2) if units[2*j:2*j+2] == b"#\\x00") # @step delimiter
        length = int(units[2*i:2*delim].decode("utf-16-le")) # @step length
        i = delim + 1 # @step advance
        res.append(units[2*i:2*(i+length)].decode("utf-16-le", "surrogatepass")) # @step extract
        i += length # @step next
    return res # @step done
`,
};
