string Encode(string[] values) {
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
}
