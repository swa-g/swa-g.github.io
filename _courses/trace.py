#!/usr/bin/env python3
"""Records the step-by-step views of the C and C++ lessons (the "Step through" button) with gcc and gdb.
    python3 _courses/trace.py c cpp data-structures algorithms [--clean]       Results: _courses/traces/<hash>.json, used by build.py. Programs with input are skipped."""
import hashlib, importlib.util, json, os, pathlib, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
HERE = pathlib.Path(__file__).resolve().parent; ASSETS = HERE.parent / "assets"; STORE = HERE / "traces"
sys.dont_write_bytecode = True
def key(code, lang): return hashlib.sha1((lang + "\0" + code.strip("\n")).encode()).hexdigest()[:16]
def record(code, lang, files=None):
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d); src = d / ("main." + lang); src.write_text(code.strip("\n") + "\n"); cpp = lang == "cpp"
        for n, t in (files or {}).items(): (d / n).write_text(t)
        sup = ["-c", "-g", "-O0", "-w"]; subprocess.run(["gcc", *sup, str(ASSETS / "cc-support.c"), "-o", str(d / "sup.o")], check=True)
        if cpp:
            (d / "new.cpp").write_text('#include <new>\n#include <cstdlib>\nextern "C" { void* cc_malloc(size_t,int); void cc_free(void*,int); }\n' + "".join("void* operator new%s(size_t n){ return cc_malloc(n?n:1,%d); }\nvoid operator delete%s(void*p) noexcept { cc_free(p,%d); }\nvoid operator delete%s(void*p,size_t) noexcept { cc_free(p,%d); }\n" % (a, k, a, k, a, k) for a, k in (("", -1), ("[]", -2))))
            subprocess.run(["g++", "-c", "-w", str(d / "new.cpp"), "-o", str(d / "new.o")], check=True)
        track = ["-include", str(ASSETS / "cc-track.h")] if not cpp and re.search(r"include\s*<(stdlib|string)\.h>", "\n".join([code, *(files or {}).values()])) else []
        r = subprocess.run(["g++" if cpp else "gcc", "-std=" + ("c++23" if cpp else "c17"), "-g", "-O0", "-w", "-ftrivial-auto-var-init=pattern", "-fno-stack-protector", *track, str(src), str(d / "sup.o"), *([str(d / "new.o")] if cpp else []), "-o", str(d / "prog"), "-lm"], capture_output=True, text=True, cwd=d)
        if r.returncode: return None, r.stderr[:300]
        try: g = subprocess.run(["gdb", "-q", "-batch", "-nx", "-x", str(HERE / "trace_gdb.py"), str(d / "prog")], capture_output=True, text=True, cwd=d, timeout=120, env={**os.environ, "T_SRC": str(src), "T_OUT": str(d / "t.json")})
        except subprocess.TimeoutExpired: return None, "timeout"
        if not (d / "t.json").exists(): return None, (g.stdout + g.stderr)[-500:]
        x = json.loads((d / "t.json").read_text()); out = (d / "t.json.out").read_text(errors="replace") if (d / "t.json.out").exists() else ""
        if x["why"] or not x["steps"]: return None, x["why"] or "no steps" + g.stderr[-300:]
        last = x["steps"][-1]; x["steps"].append({"e": "end", "l": [y["l"] for y in x["steps"] if y["f"] and y["f"][-1]["n"] == "main"][-1], "f": [f for f in last["f"] if f["n"] in ("Heap", "Global variables", "main")], "o": len(out)})
        frames, at = [], {}                        # equal frames are stored once
        for y in x["steps"]:
            for i, f in enumerate(y["f"]):
                t = json.dumps(f); at.setdefault(t, len(at)); len(at) > len(frames) and frames.append(f); y["f"][i] = at[t]
        return {"out": out, "frames": frames, "steps": x["steps"]}, ""
if __name__ == "__main__":
    sp = importlib.util.spec_from_file_location("build", HERE / "build.py"); Bd = importlib.util.module_from_spec(sp); sp.loader.exec_module(Bd)
    STORE.mkdir(exist_ok=True); todo = {}; used = set()
    for folder in [a for a in sys.argv[1:] if a != "--clean"]:
        conf = json.loads((HERE / folder / "course.json").read_text()); Bd.LANG["lang"], Bd.LANG["two"] = conf.get("lang", ""), "langs" in conf
        for k in Bd.load(folder):
            for s in k["stops"]:
                Bd.BLOCKS.clear(); Bd.lesson_html(folder, s)
                for x in Bd.BLOCKS:
                    if x["kind"] != "run" or x["flag"] or not x["lang"] or re.search(r"\b(scanf|getchar|fgets|cin|fopen|fstream|time|thread|abort|assert)\b", x["code"]) or "main" not in x["code"] or any(n.endswith((".c", ".cpp")) for n in x.get("files") or {}): continue
                    lang = x["lang"]; h = key(x["code"], lang); used.add(h)
                    if not (STORE / (h + ".json")).exists(): todo[h] = (x["code"], lang, x.get("files"), s["id"])
    def one(i):
        h, (c, l, f, sid) = i; r, e = record(c, l, f); (STORE / (h + ".json")).write_text(json.dumps(r or {"none": e}, ensure_ascii=False, separators=(",", ":"))); return sid, c.strip().split("\n")[-4:-1], e, len(r["steps"]) if r else 0
    with ThreadPoolExecutor(6) as pool:
        for sid, c, e, n in pool.map(one, todo.items()):
            if e: print("no steps for", sid, c, e)
    for f in STORE.glob("*.json"):
        if f.stem not in used and "--clean" in sys.argv: f.unlink()
    good = [f for f in STORE.glob("*.json") if "none" not in json.loads(f.read_text())]; print(len(todo), "recorded now;", len(good), "programs with steps,", sum(f.stat().st_size for f in good) // 1024, "kB")
