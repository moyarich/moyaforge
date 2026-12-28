def encode(values):
    s = "" # @step initialize
    for value in values:
        s += str(len(value.encode("utf-16-le", "surrogatepass")) // 2) + "#" + value # @step encode
    return s # @step encoded

def decode(s):
    res = [] # @step start
    units = s.encode("utf-16-le", "surrogatepass")
    i = 0 # @step cursor
    while i < len(units) // 2:
        delim = next(j for j in range(i, len(units) // 2) if units[2*j:2*j+2] == b"#\x00") # @step delimiter
        length = int(units[2*i:2*delim].decode("utf-16-le")) # @step length
        i = delim + 1 # @step advance
        res.append(units[2*i:2*(i+length)].decode("utf-16-le", "surrogatepass")) # @step extract
        i += length # @step next
    return res # @step done
