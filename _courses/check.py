#!/usr/bin/env python3
"""Runs every piece of Python in the courses: examples must run, predictions must match, solutions must pass their tests
and starting code must not.    python3 _courses/check.py"""
import importlib.util, json, pathlib, re, signal, sys
HERE = pathlib.Path(__file__).resolve().parent
sys.dont_write_bytecode = True
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
B, R = load("build", HERE / "build.py"), load("rt", HERE.parent / "assets/course-runtime.py")
def slow(*_): raise R.Halt("took more than 10 seconds")
signal.signal(signal.SIGALRM, slow)
want = [a for a in sys.argv[1:] if not a.startswith("-")]
def run(**m):
    signal.alarm(10)
    try: return json.loads(R.run(json.dumps(m)))
    except BaseException as e: return {"rows": [{"ok": False, "t": repr(e)}], "err": {"type": "X", "msg": repr(e)}, "out": ""}
    finally: signal.alarm(0)
bad = n = 0
for folder in [d.name for d in HERE.iterdir() if (d / "course.json").exists() and (not want or d.name in want)]:
    conf = json.loads((HERE / folder / "course.json").read_text()); lim = conf.get("py", {}).get("limit", 400)
    if conf.get("lang"): continue
    B.LANG["two"] = "langs" in conf
    for ch in B.load(folder):
        for s in ch["stops"]:
            B.BLOCKS.clear(); html = B.lesson_html(folder, s)
            for b in B.BLOCKS:
                if b["lang"]: continue          # C and C++ are checked by browser_check.py
                n += 1; w = "%s %s %s" % (s["id"], b["kind"], b.get("name", b["code"].split("\n")[0][:40]))
                if b["kind"] == "try":
                    r = run(do="check", src=b["sol"], tests=b["tests"], car=b["maps"], files=b.get("files"), limit=lim)["rows"]
                    if not all(x["ok"] for x in r): bad += 1; print("SOLUTION FAILS", w, [x for x in r if not x["ok"]])
                    r = run(do="check", src=b["code"], tests=b["tests"], car=b["maps"], files=b.get("files"), limit=lim)["rows"]
                    if all(x["ok"] for x in r): bad += 1; print("START ALREADY PASSES", w)
                else:
                    r = run(do="run", src=b["code"], car=b["maps"], map=0, pytest=b["flag"] == "pytest", files=b.get("files"), limit=lim)
                    failed = r.get("err") or r.get("halt")
                    if (b["flag"] == "error") != bool(failed) and b["flag"] != "input": bad += 1; print("UNEXPECTED", w, r.get("err"), r.get("halt"))
                    if b["kind"] == "predict":
                        got = re.sub(r"\s+", " ", r["out"]).strip(); want = re.sub(r"\s+", " ", re.sub(r" and then |,? then ", " ", b["want"])).strip()
                        if got != want and not (failed and "error" in want.lower()): bad += 1; print("PREDICTION", w, "| prints:", got, "| says:", want)
                    if "-v" in sys.argv and b["kind"] == "run": print("--", w, "\n" + r["out"][:300])
print("%d blocks, %d problems" % (n, bad)); sys.exit(bool(bad))
