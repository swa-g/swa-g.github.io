/* Runs Python in a worker, so the page stays usable and a program that never ends can be stopped.
   Libraries such as NumPy are loaded from ./vendor/pyodide/ when a program imports them. The clock starts after that ("go"). */
import { loadPyodide } from "./vendor/pyodide/pyodide.mjs";
let py;
const ready = (async () => {
  py = await loadPyodide({ indexURL: new URL("./vendor/pyodide/", import.meta.url).href });
  const src = await (await fetch(new URL("./course-runtime.py", import.meta.url).href + new URL(import.meta.url).search)).text();
  py.runPython(src + "\nfrom pyodide.code import find_imports\n");
  return py.globals.get("run");
})();
const have = {};
const LIBS = [["numpy", "numpy", "numpy"], ["pandas", "pandas", "pandas"], ["matplotlib", "matplotlib", "matplotlib.pyplot"], ["scipy", "scipy", "scipy"], ["sklearn", "scikit-learn", "sklearn"], ["bs4", "beautifulsoup4", "bs4"], ["openpyxl", "openpyxl", "openpyxl"], ["packaging", "packaging", "packaging.version"], ["pytest", "pytest", "pytest"]];
async function libraries(m, id) {
  const find = py.globals.get("find_imports"), names = new Set(m.pytest ? ["pytest"] : []);
  for (const code of [m.src, ...Object.entries(m.files || {}).filter(([n]) => n.endsWith(".py")).map(([, t]) => t)]) { const got = find(code); for (const n of got.toJs()) names.add(n); got.destroy(); }
  for (const [name, pack, first] of LIBS) {
    if (have[name] || !names.has(name)) continue;
    postMessage({ id, note: "Loading " + name + ". This happens only the first time." });
    await py.loadPackage(pack, { messageCallback() {}, errorCallback() {} });
    py.runPython((name === "matplotlib" ? "import matplotlib\nmatplotlib.use('agg')\n" : "") + "import " + first); have[name] = 1;
  }
}
ready.then(() => postMessage({ ready: true }), (e) => postMessage({ fail: String(e) }));
onmessage = async (e) => {
  const id = e.data.id;
  try { const run = await ready; await libraries(JSON.parse(e.data.msg), id); postMessage({ id, go: true }); postMessage({ id, res: JSON.parse(run(e.data.msg)) }); }
  catch (x) { postMessage({ id, fail: String(x) }); }
};
