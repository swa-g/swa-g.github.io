"""Runs inside gdb (started by trace.py): follows a small C or C++ program line by line and writes what its memory holds."""
import gdb, json, os, re
SRC, OUT, LIMIT = os.environ["T_SRC"], os.environ["T_OUT"], 260
LINES = open(SRC).read().split("\n")
CPP = SRC.endswith("cpp")
T = gdb
def strip(t): return t.strip_typedefs().unqualified()
def raw(v, n=None):
    try: return bytes(gdb.selected_inferior().read_memory(int(v), n))
    except Exception: return None
def unset(v):
    try:
        if v.address is None: return False
        b = raw(v.address, v.type.sizeof); return bool(b) and (set(b) <= {0xFE} or set(b) <= {0xCD} or set(b) <= {0xDD})
    except Exception: return False
def heap():
    out = []
    try:
        b = gdb.parse_and_eval("blocks"); void = gdb.lookup_type("char").pointer()
        while int(b):
            out.append((int((b + 1).cast(void)), int(b["size"]), int(b["line"]), int(b["state"]))); b = b["next"]
    except gdb.error: pass
    return out[::-1]
PREV = [0]
NUM = {}        # every heap block gets its number when it is first shown
class Snap:
    def __init__(s):
        s.vars, s.heapkinds, s.vecs = [], {}, []           # vars: (address, size, name, type)
        s.heap = heap(); s.frames = []
        fr, L = gdb.newest_frame(), []
        while fr:
            sal = fr.find_sal()
            if sal.symtab and os.path.basename(sal.symtab.filename) == os.path.basename(SRC) and fr.name(): L.append(fr)
            fr = fr.older()
        s.fl = L[::-1]
        for d, fr in enumerate(s.fl):
            line = fr.find_sal().line; items, seen = [], set()
            try: b = fr.block()
            except RuntimeError: b = None
            chain = []
            while b and not b.is_global and not b.is_static:
                chain.append(b)
                if b.function: break
                b = b.superblock
            for b in chain:
                for y in b:
                    if not (y.is_variable or y.is_argument) or y.name in seen or y.name.startswith("__"): continue
                    if y.addr_class == gdb.SYMBOL_LOC_STATIC: continue
                    if not y.is_argument and y.line >= line:
                        try:
                            if y.line > line or not re.match(r"\s*(for|while|if)\b", LINES[line - 1]) or unset(y.value(fr)) or (fr == s.fl[-1] and PREV[0] <= line): continue
                        except Exception: continue
                    seen.add(y.name); items.append((0 if y.is_argument else 1, y.line, len(items), y))
            vs = []
            for _, _, _, y in sorted(items, key=lambda x: x[:3]):
                try: vs.append((y.name, y.value(fr)))
                except Exception: pass
            s.frames.append((re.sub(r"\[abi:.*?\]", "", fr.name()).split("(")[0], vs))
        g = []
        try:
            st = gdb.newest_frame().find_sal().symtab
            for bl in (s.fl[-1].find_sal().symtab.static_block(), s.fl[-1].find_sal().symtab.global_block()):
                for y in bl:
                    if y.is_variable and y.symtab and os.path.basename(y.symtab.filename) == os.path.basename(SRC) and y.addr_class == gdb.SYMBOL_LOC_STATIC: g.append((y.line, y.name, y.value()))
        except Exception: pass
        s.globals = [(n, v) for _, n, v in sorted(g, key=lambda x: x[0]) if not n.startswith("_")]
        for where, vs in [("", s.globals)] + s.frames:
            for n, v in vs:
                t = strip(v.type); ref = t.code in (gdb.TYPE_CODE_REF, gdb.TYPE_CODE_RVALUE_REF)
                if not ref and v.address is not None:
                    s.vars.append((int(v.address), max(1, v.type.sizeof), n, t, where))
                    if CPP and str(t).startswith("std::vector"):
                        try:
                            ch = list(gdb.default_visualizer(v).children()); u = strip(ch[0][1].type)
                            if int(ch[0][1].address) in {h for h, _, _, st in s.heap if st == 1}: s.vecs.append((int(ch[0][1].address), len(ch) * u.sizeof, n, u.sizeof))
                        except Exception: pass
    def target(s, a, t, alone=False):
        """Names the thing at address a."""
        if a == 0: return "NULL" if not CPP else "nullptr", None
        for (h, size, line, state) in s.heap:
            if h <= a <= h + size:
                for (b, z, m, e) in s.vecs:
                    if b <= a < b + z: return "%s[%d]" % (m, (a - b) // e), m
                n = NUM.setdefault(h, len(NUM) + 1); el = max(1, t.sizeof) if t.code != gdb.TYPE_CODE_VOID else 1; base = a if alone or (a - h) % el else h
                if t.code not in (gdb.TYPE_CODE_VOID, gdb.TYPE_CODE_FUNC): s.heapkinds.setdefault(h, (t, base, alone or base != h))
                i = (a - s.heapkinds.get(h, (t, h, 0))[1]) // el
                return ("heap %d" % n) + ("[%d]" % i if i else "") + (" (freed)" if state == 2 else ""), "h%d" % n
        for (b, size, n, vt, where) in s.vars[::-1]:
            if b <= a < b + size:
                if vt.code == gdb.TYPE_CODE_ARRAY:
                    e = vt.target(); i = (a - b) // e.sizeof; r = (a - b) % e.sizeof; u = strip(e)
                    return "%s[%d]" % (n, i) + ("[%d]" % (r // u.target().sizeof) if u.code == gdb.TYPE_CODE_ARRAY and t.sizeof == strip(u.target()).sizeof else ""), n
                if vt.code == gdb.TYPE_CODE_STRUCT and a > b:
                    for f in vt.fields():
                        if hasattr(f, "bitpos") and f.name and f.bitpos // 8 == a - b: return n + "." + f.name, n
                return n, n
            if a == b + size and vt.code == gdb.TYPE_CODE_ARRAY: return "the end of " + n, n
        return None, None
    def show(s, v, deep=0):
        try: return s.look(v, deep)
        except Exception: return {"k": "q", "v": "?"}
    def look(s, v, deep=0):
        t = strip(v.type); c = t.code; V = lambda x, k="v": {"k": k, "v": x}
        if c in (gdb.TYPE_CODE_REF, gdb.TYPE_CODE_RVALUE_REF):
            r = v.referenced_value(); a = int(r.address)
            if any(h <= a < h + z and st == 1 and h not in s.heapkinds for h, z, _, st in s.heap) and not any(b <= a < b + z for b, z, _, _ in s.vecs): return s.look(r, deep)
            n, i = s.target(int(r.address), strip(r.type)); return V("is " + n, "p") | {"to": i} if n else s.look(r, deep)
        if v.is_optimized_out: return V("?")
        if c not in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION, gdb.TYPE_CODE_ARRAY) and unset(v): return V("?", "q")
        p = gdb.default_visualizer(v) if CPP and c in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION) else None
        if p is not None: return s.pretty(v, t, p, deep)
        if c == gdb.TYPE_CODE_PTR:
            a = int(v); u = strip(t.target())
            if u.code == gdb.TYPE_CODE_FUNC: return V("the function " + re.sub(r".*<(.*?)(\(.*)?>.*", r"\1", str(v)) if a else "NULL", "p")
            n, i = s.target(a, u)
            if n is None and u.sizeof == 1 and u.code == gdb.TYPE_CODE_INT:
                try: return V(json.dumps(v.string(length=-1)[:40], ensure_ascii=False))
                except Exception: pass
            return V(("" if a == 0 else "→ ") + (n or ("a place that's gone" if 0x7ff000000000 <= a < 0x800000000000 else "elsewhere")), "p") | {"to": i}
        if c == gdb.TYPE_CODE_ARRAY:
            lo, hi = t.range(); n = hi - lo + 1; m = min(n, 16); u = strip(t.target())
            if u.sizeof == 1 and u.code == gdb.TYPE_CODE_INT and "char" in str(u) and n > 16:
                b = raw(v.address, n) or b""; return V(json.dumps(b.split(b"\0")[0].decode("utf-8", "replace")))
            return {"k": "list", "v": [s.show(v[lo + i], deep + 1) for i in range(m)], **({"more": n - m} if n > m else {})}
        if c in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION):
            if deep > 3: return V("…")
            return {"k": "obj", "c": (t.name or str(v.type.unqualified())).replace("struct ", ""), "v": [[("" if f.is_base_class else "") + (f.name or "?"), s.show(v[f], deep + 1)] for f in t.fields() if not f.artificial and hasattr(f, "bitpos") and not (f.name or "").startswith("_vptr") and not (f.is_base_class and not [g for g in f.type.fields() if not g.artificial and not (g.name or "").startswith("_vptr")])][:8]}
        if c == gdb.TYPE_CODE_BOOL: return V("true" if v else "false")
        if c == gdb.TYPE_CODE_INT and t.sizeof == 1 and str(t) == "char":
            x = int(v) & 255; return V({0: "'\\0'", 10: "'\\n'", 9: "'\\t'"}.get(x) or ("'%c'" % x if 32 <= x < 127 else str(int(v))))
        if c == gdb.TYPE_CODE_INT: return V(str(int(v)))
        if c == gdb.TYPE_CODE_FLT: return V("%.6g" % float(v) if t.sizeof == 4 else repr(round(float(v), 12)))
        if c == gdb.TYPE_CODE_ENUM: return V(str(v).split("::")[-1])
        return V(str(v)[:60])
    def pretty(s, v, t, p, deep):
        name = re.sub(r"std::(__cxx11::|__debug::|__\w+::)?", "", str(v.type.unqualified())); name = re.sub(r"basic_string<char.*?> >", "string", name); name = re.sub(r"<.*", "", name) if "<" in name else name
        hint = getattr(p, "display_hint", lambda: None)(); ch = list(p.children()) if hasattr(p, "children") else []
        if hint == "string" or name == "string":
            x = p.to_string(); x = x.string(length=x.length) if hasattr(x, "string") and hasattr(x, "length") else x.string() if hasattr(x, "string") else str(x).strip('"'); return {"k": "v", "v": json.dumps(x[:40], ensure_ascii=False)}
        sh = lambda x: s.show(x if isinstance(x, gdb.Value) else gdb.Value(x), deep + 1)
        if name in ("unique_ptr", "shared_ptr", "weak_ptr"):
            q = ch[0][1] if ch else None
            if q is None or int(q) == 0: return {"k": "p", "v": "nullptr", "to": None}
            s.target(int(q), strip(q.type).target(), name == "shared_ptr"); r = s.show(q, deep + 1); m = re.search(r"use count (\d+)", str(p.to_string())); return {**r, "v": r["v"] + (" (%s owner%s)" % (m[1], "" if m[1] == "1" else "s") if m else "")}
        if hint == "map": return {"k": "dict", "v": [[k["v"].strip('"') if k.get("k") == "v" else "?", b] for k, b in ((sh(ch[i][1]), sh(ch[i + 1][1])) for i in range(0, min(len(ch), 16) - 1, 2))]}
        if hint == "array" or name in ("vector", "array", "deque", "set", "list", "multiset", "unordered_set", "initializer_list", "span", "stack", "queue"): return {"k": "set" if "set" in name else "list", "v": [sh(x) for _, x in ch[:16]], **({"more": len(ch) - 16} if len(ch) > 16 else {})}
        if name == "optional": return sh(ch[0][1]) if ch else {"k": "v", "v": "nothing"}
        if ch: return {"k": "obj", "c": name, "v": [[str(a), sh(b)] for a, b in ch[:6]]}
        return {"k": "v", "v": name}
    def data(s):
        F = ([{"n": "Global variables", "v": [[n, s.show(v)] for n, v in s.globals]}] if s.globals else []) + [{"n": f, "v": [[n, s.show(v)] for n, v in vs]} for f, vs in s.frames]
        H, done = [], set(); again = True
        while again:
            again = False
            for i, (h, size, line, state) in enumerate(s.heap):
                t, at, alone = s.heapkinds.get(h) or (None, 0, 0)
                if t is None or h in done: continue
                done.add(h); again = True; i = NUM[h]; name = "heap %d" % i
                if state == 2: H.append((i, [name, {"k": "v", "v": "freed"}])); continue
                try:
                    n = 1 if alone else max(1, size // max(1, t.sizeof)); v = gdb.Value(at).cast(t.pointer())
                    if CPP and t.code == gdb.TYPE_CODE_STRUCT and v.dereference().dynamic_type != t: v, n = v.cast(strip(v.dereference().dynamic_type).pointer()), 1
                    one = n == 1
                    val = s.show(v.dereference()) if one else {"k": "list", "v": [s.show(v[j]) for j in range(min(n, 16))], **({"more": n - 16} if n > 16 else {})}
                    H.append((i, [name, val]))
                except Exception as e: H.append((i, [name, {"k": "v", "v": "%d bytes" % size}]))
        if not CPP or s.heapkinds:
            for i, (h, size, line, state) in enumerate(s.heap):
                if h not in done: 
                    if state == 2 or not CPP: i = NUM.setdefault(h, len(NUM) + 1); H.append((i, ["heap %d" % i, {"k": "v", "v": "freed" if state == 2 else "still in use, but no pointer leads here any more"}]))
        if H and len(H) <= 12: F.insert(0, {"n": "Heap", "v": [x for _, x in sorted(H, key=lambda x: x[0])]})
        for f in F:
            for p in f["v"]:
                if p[0] == "this" and "elsewhere" in str(p[1]["v"]): p[1]["v"] = "→ the object being made"
        return F
def fsize(): return os.path.getsize(OUT + ".out") if os.path.exists(OUT + ".out") else 0
def chars(): return len(open(OUT + ".out", encoding="utf-8", errors="replace").read()) if fsize() else 0
gdb.execute("set pagination off"); gdb.execute("set confirm off"); gdb.execute("set print repeats unlimited"); gdb.execute("set breakpoint pending on"); gdb.execute("set auto-solib-add on")
if CPP: gdb.execute("skip -gfi /usr/include/*"); gdb.execute("skip -gfi */bits/*"); gdb.execute("skip -gfi */c++/*")
gdb.execute("skip -gfi *cc-support*")
steps, ended = [], [False]
gdb.events.exited.connect(lambda e: ended.__setitem__(0, True))
gdb.execute("break main"); gdb.execute("run < /dev/null > %s.out 2> %s.err" % (OUT, OUT), to_string=True)
last = None; depth = 0; guard = 0; why = ""
while not ended[0] and guard < 4000:
    guard += 1
    try: fr = gdb.newest_frame(); sal = fr.find_sal()
    except gdb.error: break
    if sal.symtab and os.path.basename(sal.symtab.filename) == os.path.basename(SRC):
        S = Snap(); d = len(S.fl); key = (sal.line, d)
        if key != last or True:
            x = {"e": "call" if d > depth and depth else "line", "l": sal.line, "f": S.data(), "o": chars()}
            if not steps or json.dumps(steps[-1]) != json.dumps(x): steps.append(x)
        last, depth = key, d; PREV[0] = sal.line
        if len(steps) >= LIMIT: why = "long"; break
        try: gdb.execute("step", to_string=True)
        except gdb.error as e: why = str(e); break
    else:
        try:
            if fr.older() is None or "libc_start" in (fr.name() or "") or "libc_start" in (fr.older().name() or ""): gdb.execute("continue", to_string=True)
            else: gdb.execute("finish" if not any(os.path.basename((f.find_sal().symtab.filename if f.find_sal().symtab else "")) == "x" for f in [fr]) else "step", to_string=True)
        except gdb.error as e:
            if ended[0]: break
            why = str(e); break
    if not ended[0] and gdb.selected_inferior().threads() and gdb.selected_thread() is None: break
clean = []
for i, x in enumerate(steps):                # jumps to the closing bracket and back, made by hidden clean-up code
    d = len(x["f"]); n = x["f"][-1]["n"] if x["f"] else ""
    if LINES[x["l"] - 1] == "}" and any(y["f"] and y["f"][-1]["n"] == n and LINES[y["l"] - 1] != "}" for y in steps[i + 1:i + 2]) and n == "main": continue
    if clean and clean[-1]["l"] == x["l"] and clean[-1]["o"] == x["o"] and json.dumps(clean[-1]["f"]) == json.dumps(x["f"]): continue
    clean.append(x)
steps = clean
json.dump({"steps": steps, "why": why}, open(OUT, "w"), ensure_ascii=False)
gdb.execute("kill") if not ended[0] else None
