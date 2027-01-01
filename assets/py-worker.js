/* Runs Python in a worker, so the page stays usable and a program that never ends can be stopped. */
import { loadPyodide } from "./vendor/pyodide/pyodide.mjs";
const ready = (async () => {
  const py = await loadPyodide({ indexURL: new URL("./vendor/pyodide/", import.meta.url).href });
  const src = await (await fetch(new URL("./course-runtime.py", import.meta.url).href + new URL(import.meta.url).search)).text();
  py.runPython(src);
  return py.globals.get("run");
})();
ready.then(() => postMessage({ ready: true }), (e) => postMessage({ fail: String(e) }));
onmessage = async (e) => {
  try { const run = await ready; postMessage({ id: e.data.id, res: JSON.parse(run(e.data.msg)) }); }
  catch (x) { postMessage({ id: e.data.id, fail: String(x) }); }
};
