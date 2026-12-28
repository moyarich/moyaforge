function encode(values: string[]) {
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
}
