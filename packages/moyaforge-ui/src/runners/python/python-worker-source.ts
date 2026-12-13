/** Worker script kept as text: the runtime URL is explicitly supplied by the host. */
export const pythonWorkerSource = `
self.onmessage = async ({ data }) => {
  const send = self.postMessage.bind(self);
  let remaining = 500;
  const output = (method, text) => {
    if (remaining-- > 0) send({ event: { method, data: [String(text).slice(0, 8192)] } });
  };
  try {
    const { loadPyodide } = await import(data.moduleURL);
    const python = await loadPyodide({
      indexURL: data.indexURL,
      stdout: text => output("log", text),
      stderr: text => output("error", text),
    });
    const result = await python.runPythonAsync(data.source);
    if (result && typeof result.destroy === "function") result.destroy();
    send({ done: true });
  } catch (error) {
    send({ error: String(error).slice(0, 8192) });
  }
};
`;
