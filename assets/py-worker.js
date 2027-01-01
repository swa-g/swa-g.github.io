/* Runs Python in a worker, so the page stays usable and a program that never ends can be stopped.
   Libraries such as NumPy are loaded from ./vendor/pyodide/ when a program imports them. The clock starts after that ("go"). */
import { loadPyodide } from "./vendor/pyodide/pyodide.mjs";
let py;
const ready = (async () => {
  py = await loadPyodide({ indexURL: new URL("./vendor/pyodide/", import.meta.url).href });
  const src = await (await fetch(new URL("./course-runtime.py", import.meta.url).href + new URL(import.meta.url).search)).text();
  py.runPython(src);
  return py.globals.get("run");
})();
const have = {};
async function libraries(m, id) {
  const text = m.src + "\n" + (m.tests || "") + "\n" + (m.pytest ? "import pytest" : "") + "\n" + Object.values(m.files || {}).join("\n");
  for (const [find, name, first] of [["numpy", "numpy", "numpy"], ["pandas", "pandas", "pandas"], ["matplotlib", "matplotlib", "matplotlib.pyplot"], ["scipy", "scipy", "scipy"], ["sklearn", "scikit-learn", "sklearn"], ["bs4", "beautifulsoup4", "bs4"], ["pytest", "pytest", "pytest"]]) {
    if (have[find] || !new RegExp("(import|from)\\s+" + find + "\\b").test(text)) continue;
    postMessage({ id, note: "Loading " + find + ". This happens only the first time." });
    await py.loadPackage(name, { messageCallback() {}, errorCallback() {} });
    py.runPython((find === "matplotlib" ? "import matplotlib\nmatplotlib.use('agg')\n" : "") + "import " + first); have[find] = 1;
  }
}
ready.then(() => postMessage({ ready: true }), (e) => postMessage({ fail: String(e) }));
onmessage = async (e) => {
  const id = e.data.id;
  try { const run = await ready; await libraries(JSON.parse(e.data.msg), id); postMessage({ id, go: true }); postMessage({ id, res: JSON.parse(run(e.data.msg)) }); }
  catch (x) { postMessage({ id, fail: String(x) }); }
};
