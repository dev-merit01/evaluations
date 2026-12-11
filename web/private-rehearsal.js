/* Isolated presenter transport. The browser executes the same Python domain module as Django. */
window.Transport = (() => {
  const storeKey = "zbc-perf-board-v1",
    channel = new BroadcastChannel(storeKey);
  let seed, preview, runtime, session;
  function read() {
    const raw = localStorage.getItem(storeKey);
    return raw ? JSON.parse(raw) : structuredClone(seed);
  }
  async function python() {
    if (!runtime)
      runtime = (async () => {
        const [lib, src] = await Promise.all([
          import("./runtime/pyodide.mjs"),
          fetch("./domain.py").then((r) => r.text()),
        ]);
        const py = await lib.loadPyodide({
          indexURL: new URL("runtime/", location.href).href,
        });
        py.runPython(src);
        return py;
      })().catch((e) => {
        runtime = null;
        throw e;
      });
    return runtime;
  }
  async function evaluate(code, params) {
    const py = await python();
    py.globals.set("_wire", JSON.stringify(params));
    try {
      return JSON.parse(py.runPython("_input=json.loads(_wire)\n" + code));
    } catch (e) {
      throw Error(
        String(e.message)
          .split(/(?:RuleError|ValueError|KeyError): /)
          .pop()
          .trim()
          .split("\n")[0],
      );
    }
  }
  const view = async (s, result = "") => ({
    state: await evaluate('json.dumps(visible(_input["s"],_input["role"]))', {
      s: s.state,
      role: s.role,
    }),
    role: s.role,
    revision: s.revision,
    result,
  });
  async function load() {
    if (!seed) {
      [seed, preview] = await Promise.all(
        ["seed.json", "initial.json"].map((f) =>
          fetch(f).then((r) => r.json()),
        ),
      );
    }
    session = read();
    if (session.revision === 0 && session.role === "manager")
      return { state: preview, role: "manager", revision: 0, result: "" };
    return view(session);
  }
  async function change(action, data, key) {
    const current = read();
    if (action === "reset") {
      session = structuredClone(seed);
      session.revision = current.revision + 1;
    } else if (action === "role") {
      if (!preview.roles[data.role]) throw Error("Unknown role");
      session = { ...current, role: data.role };
    } else {
      if (current.revision !== session.revision)
        throw Error("This rehearsal changed in another tab. Reload the page.");
      const output = await evaluate(
        's=_input["s"]\nr=apply(s,_input["role"],_input["action"],_input["data"])\njson.dumps([s,r])',
        { s: current.state, role: current.role, action, data },
      );
      session = {
        ...current,
        state: output[0],
        revision: current.revision + 1,
        result: output[1],
      };
    }
    localStorage.setItem(storeKey, JSON.stringify(session));
    channel.postMessage(session.revision);
    return view(session, session.result || "");
  }
  return {
    load,
    command: (a, d, k) =>
      navigator.locks
        ? navigator.locks.request(storeKey, () => change(a, d, k))
        : change(a, d, k),
  };
})();
