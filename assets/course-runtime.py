"""Runs students' code for the course pages. Loaded by py-worker.js in the browser, and by _courses/check.py for testing.
run(json) -> json. The input() trick: when a program asks for more input than it was given, the run stops with
{"need": prompt}. The page asks the student and runs the program again from the start with one more line of input.
The random numbers are seeded, so the second run goes the same way as the first."""
import ast, builtins, io, json, os, random, re, shutil, sys, tempfile, time, types

LIMIT_OUT, LIMIT_STEPS, FILE = 8000, 600, "main.py"


REAL_RANDINT = random.randint
WORK = {"dir": None}


class Need(BaseException):
    pass


class Halt(BaseException):
    pass


class Out(io.TextIOBase):
    def __init__(self):
        self.parts, self.n = [], 0

    def write(self, s):
        self.n += len(s)
        if self.n > LIMIT_OUT:
            raise Halt("It printed more than 8,000 characters, so I stopped it. Is there a loop that never ends?")
        self.parts.append(s)
        return len(s)

    def text(self):
        return "".join(self.parts)


class CarError(Exception):
    pass


DIRS = {"north": (-1, 0), "east": (0, 1), "south": (1, 0), "west": (0, -1)}
ORDER = ["north", "east", "south", "west"]


class Car:
    """The course car. # is a building, . a street, S the start (facing east) and G the goal."""
    def __init__(self, rows):
        self.rows = [list(r) for r in rows]
        self.r = self.c = 0
        self.d, self.log, self.n = 1, [], 0
        for i, row in enumerate(self.rows):
            for j, ch in enumerate(row):
                if ch in "S^>v<":
                    self.r, self.c = i, j
                    self.d = {"S": 1, "^": 0, ">": 1, "v": 2, "<": 3}[ch]
        self.note()

    def note(self, crash=0):
        self.log.append([self.r, self.c, self.d, crash])
        if len(self.log) > 3000:
            raise Halt("The car made 3,000 moves without finishing, so I stopped it. Is it driving in circles?")

    def free(self, d):
        r, c = self.r + DIRS[ORDER[d]][0], self.c + DIRS[ORDER[d]][1]
        return 0 <= r < len(self.rows) and 0 <= c < len(self.rows[r]) and self.rows[r][c] != "#"

    def forward(self, steps=1):
        """Drive forward."""
        for _ in range(steps):
            if not self.free(self.d):
                self.note(1)
                raise CarError("The car hit a building or left the map.")
            self.r += DIRS[ORDER[self.d]][0]
            self.c += DIRS[ORDER[self.d]][1]
            self.note()

    def left(self):
        self.d = (self.d - 1) % 4
        self.note()

    def right(self):
        self.d = (self.d + 1) % 4
        self.note()

    def go(self, direction):
        """Turn to north, east, south or west and drive one square."""
        if direction not in DIRS:
            raise ValueError("go() needs 'north', 'east', 'south' or 'west', not " + repr(direction))
        if self.d != ORDER.index(direction):
            self.d = ORDER.index(direction)
            self.note()
        self.forward()

    def blocked(self):
        return not self.free(self.d)

    def left_free(self):
        return self.free((self.d - 1) % 4)

    def right_free(self):
        return self.free((self.d + 1) % 4)

    def at_goal(self):
        return self.rows[self.r][self.c] == "G"

    def city_map(self):
        return ["".join(r) for r in self.rows]

    def position(self):
        return (self.r, self.c)

    def names(self):
        return {k: getattr(self, k) for k in ("forward", "left", "right", "go", "blocked", "left_free", "right_free", "at_goal", "city_map", "position")}


HELP = {
    "SyntaxError": "Python couldn't understand this line. Look for a missing bracket, quote or colon, here or on the line above.",
    "IndentationError": "The spaces at the start of the line don't fit. Lines in the same block must start at the same place.",
    "TabError": "Tabs and spaces are mixed at the start of the line. Use only spaces.",
    "NameError": "Python doesn't know this name. Check the spelling, or whether it gets a value before this line.",
    "UnboundLocalError": "This name gets a value inside the function, but you use it before that happens.",
    "TypeError": "An operation got a value of the wrong type, such as adding a number to a text, or a function got the wrong number of values.",
    "ValueError": "The type is right, but the value isn't, such as int(\"hello\").",
    "ZeroDivisionError": "Something was divided by zero.",
    "IndexError": "The position doesn't exist. Positions start at 0, so the last one is the length minus 1.",
    "KeyError": "This key isn't in the dictionary.",
    "AttributeError": "This value doesn't have that method or property. Check the spelling and the type of the value.",
    "RecursionError": "The function called itself too often. Is there a case in which it stops?",
    "AssertionError": "A check in the program failed: what it claims is not true.",
    "ModuleNotFoundError": "There is no module with this name.",
    "FileNotFoundError": "There is no file with this name. Check the spelling and the folder.",
    "StopIteration": "The iterator has nothing left to give.",
    "ImportError": "The module exists, but this name isn't in it.",
    "CarError": "Check the last few moves before this one.",
}


def problem(e):
    line, tb = None, e.__traceback__
    while tb:
        if tb.tb_frame.f_code.co_filename == FILE:
            line = tb.tb_lineno
        tb = tb.tb_next
    if isinstance(e, SyntaxError):
        line = e.lineno
        msg = e.msg
    else:
        msg = str(e)
        if isinstance(e, NameError) and "Did you mean" not in msg:
            try:
                import traceback
                last = list(traceback.TracebackException.from_exception(e).format_exception_only())[-1].strip()
                msg = last.split(": ", 1)[1] if ": " in last else msg
            except Exception:
                pass
    kind = type(e).__name__
    return {"type": "Crash" if kind == "CarError" else kind, "msg": msg, "line": line, "help": HELP.get(kind, "")}


PATH = []


def show(v, depth=0):
    """A small description of a value for the step viewer."""
    if isinstance(v, (list, tuple)):
        return {"k": type(v).__name__, "id": id(v), "v": [show(x, depth + 1) if depth < 2 else {"k": "v", "v": "…"} for x in v[:24]], "more": max(0, len(v) - 24)}
    if isinstance(v, dict):
        return {"k": "dict", "id": id(v), "v": [[short(k), show(x, depth + 1) if depth < 2 else {"k": "v", "v": "…"}] for k, x in list(v.items())[:16]], "more": max(0, len(v) - 16)}
    if isinstance(v, (set, frozenset)) or type(v).__name__ == "deque":
        return {"k": "set" if type(v).__name__ != "deque" else "deque", "id": id(v), "v": [show(x, depth + 1) if depth < 2 else {"k": "v", "v": "…"} for x in list(v)[:24]], "more": max(0, len(v) - 24)}
    if callable(v) and hasattr(v, "__name__"):
        return {"k": "f", "v": ("class " if isinstance(v, type) else "function ") + v.__name__}
    if type(v).__module__ == "__main__" and not isinstance(v, BaseException):
        cls = type(v)
        names = list(getattr(v, "__dict__", {})) or [a for c in cls.__mro__ for a in (getattr(c, "__slots__", ()) if not isinstance(getattr(c, "__slots__", ()), str) else ())]
        if names and id(v) not in PATH and depth < 9:
            PATH.append(id(v))
            try:
                return {"k": "obj", "c": cls.__name__, "id": id(v), "v": [[a, show(object.__getattribute__(v, a) if a in getattr(v, "__dict__", {}) else getattr(v, a, None), depth + 1 if depth > 7 else max(depth, 0))] for a in names[:10]]}
            finally:
                PATH.pop()
        if not names and not isinstance(v, type):
            return {"k": "obj", "c": cls.__name__, "id": id(v), "v": []}
        if names:
            return {"k": "v", "v": "↺ " + cls.__name__, "t": cls.__name__}
    return {"k": "v", "v": short(v), "t": type(v).__name__}


def short(v):
    try:
        s = repr(v)
        if s.startswith("<__main__.") and " object at 0x" in s:
            s = "a " + type(v).__name__ + " object"
    except ValueError:
        return "a very large number"
    except Exception:
        return "a " + type(v).__name__ + " object"
    return s if len(s) < 70 else s[:67] + "..."


def workspace(files):
    """A fresh folder for every run, with the lesson's files in it."""
    for n, m in list(sys.modules.items()):
        if WORK["dir"] and str(getattr(m, "__file__", "") or "").startswith(WORK["dir"]):
            del sys.modules[n]
    if WORK["dir"]:
        os.chdir("/")
        shutil.rmtree(WORK["dir"], ignore_errors=True)
        if WORK["dir"] in sys.path:
            sys.path.remove(WORK["dir"])
    WORK["dir"] = d = os.path.realpath(tempfile.mkdtemp(prefix="lesson"))
    for name, text in (files or {}).items():
        os.makedirs(os.path.dirname(os.path.join(d, name)), exist_ok=True)
        with open(os.path.join(d, name), "w", encoding="utf-8", newline="") as f:
            f.write(text)
    os.chdir(d)
    sys.path.insert(0, d)
    import importlib
    importlib.invalidate_caches()
    sys.dont_write_bytecode = True


def written(files):
    """Text files that the program made or changed."""
    got = {}
    for base, _, names in os.walk(WORK["dir"]):
        for n in sorted(names):
            p = os.path.join(base, n)
            rel = os.path.relpath(p, WORK["dir"])
            if "__pycache__" in rel or len(got) >= 6:
                continue
            try:
                with open(p, encoding="utf-8") as f:
                    t = f.read(3000)
            except (UnicodeDecodeError, OSError):
                t = "(%d bytes that aren't text)" % os.path.getsize(p)
            if (files or {}).get(rel) != t:
                got[rel] = t
    return got


def figures():
    """Every open Matplotlib figure as a picture."""
    if "matplotlib.pyplot" not in sys.modules:
        return []
    import base64
    plt, got = sys.modules["matplotlib.pyplot"], []
    for n in plt.get_fignums()[:6]:
        b = io.BytesIO()
        plt.figure(n).savefig(b, format="png", dpi=110, bbox_inches="tight")
        got.append(base64.b64encode(b.getvalue()).decode())
    return got


def loops():
    """asyncio needs sockets, which a browser doesn't have. This small event loop only sleeps and runs tasks, and that's all the lessons need."""
    import asyncio
    if getattr(asyncio, "_course", False):
        return

    class Selector:
        def select(self, timeout=None):
            if timeout is None:
                raise RuntimeError("Every task is waiting, and nothing can wake them up.")
            if timeout > 0:
                time.sleep(timeout)
            return []

        def close(self):
            pass

    class Loop(asyncio.BaseEventLoop):
        def __init__(self):
            super().__init__()
            self._selector = Selector()

        def _process_events(self, events):
            pass

        def _write_to_self(self):
            pass

    def arun(main, *, debug=None, loop_factory=None):
        outer = asyncio._get_running_loop()      # the browser's own loop
        asyncio._set_running_loop(None)
        try:
            with asyncio.Runner(debug=debug, loop_factory=Loop) as r:
                return r.run(main)
        finally:
            asyncio._set_running_loop(outer)
    asyncio.run, asyncio._course = arun, True


def execute(src, inputs, seed, car, trace=None, quiet=False, files=None, limit=400):
    """Run one program. Returns (result, namespace)."""
    workspace(files)
    if "asyncio" in src:
        loops()
    if "matplotlib" in src:
        import matplotlib
        matplotlib.use("agg")
        import matplotlib.pyplot as plt
        plt.close("all")
        plt.rcdefaults()
        plt.show = lambda *a, **k: None
    out, given, res = Out(), list(inputs), {"out": "", "err": None, "need": None}

    def ask(prompt=""):
        if not quiet:
            out.write(str(prompt))
        if not given:
            raise Need(str(prompt))
        s = given.pop(0)
        if not quiet:
            out.write(s + "\n")
        return s

    random.seed(seed)
    random.randint = (lambda lo, hi: (lo + hi) // 2) if quiet else REAL_RANDINT
    main, before = types.ModuleType("__main__"), sys.modules.get("__main__")
    ns = main.__dict__
    ns["input"] = ask
    sys.modules["__main__"] = main
    world = None
    if car:
        world = Car(car)
        ns.update(world.names())
    base = set(ns) | {"__builtins__"}
    old = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    sys.setrecursionlimit(limit)
    try:
        code = compile(src, FILE, "exec")
        if trace is not None:
            sys.settrace(tracer(trace, base, out))
        exec(code, ns)
    except Need as e:
        res["need"] = str(e)
    except Halt as e:
        res["halt"] = str(e)
    except SystemExit:
        pass
    except BaseException as e:
        sys.settrace(None)
        res["err"] = problem(e)
    finally:
        sys.settrace(None)
        sys.stdout, sys.stderr = old
        sys.setrecursionlimit(1000)
        ns["__keep__"] = before
    res["out"] = out.text()
    if not quiet and trace is None:
        res["files"] = written(files)
        if not res["err"]:
            res["figs"] = figures()
    if world:
        res["car"] = {"log": world.log, "goal": world.at_goal() and not res["err"]}
    return res, ns


def tracer(steps, base, out):
    def snap(frame, event, extra=None):
        if len(steps) >= LIMIT_STEPS:
            raise Halt("The step viewer shows the first %d steps." % LIMIT_STEPS)
        frames, f = [], frame
        while f:
            if f.f_code.co_filename == FILE:
                if not f.f_code.co_flags & 1 and f.f_code.co_name != "<module>":
                    f = f.f_back
                    continue
                top = f.f_code.co_name == "<module>"
                vs = [[k, show(v)] for k, v in f.f_locals.items() if not k.startswith("__") and not k.startswith(".") and (not top or k not in base) and type(v).__name__ != "module" and not (type(v).__module__ == "typing" or getattr(v, "__module__", "__main__") not in ("__main__", None) and callable(v))]
                frames.append({"n": "Program" if top else f.f_code.co_name, "l": f.f_lineno, "v": vs})
            f = f.f_back
        s = {"e": event, "l": frame.f_lineno, "f": frames[::-1], "o": out.n}
        if extra is not None:
            s["r"] = extra
        steps.append(s)

    def local(frame, event, arg):
        if event == "line":
            snap(frame, "line")
        elif event == "return" and frame.f_code.co_name != "<module>":
            snap(frame, "return", short(arg))
        elif event == "return":
            snap(frame, "end")
        return local

    def glob(frame, event, arg):
        if frame.f_code.co_filename != FILE or frame.f_code.co_name in ("<listcomp>", "<genexpr>", "<lambda>", "__annotate__") or (not frame.f_code.co_flags & 1 and frame.f_code.co_name != "<module>"):
            return None
        if event == "call" and frame.f_code.co_name != "<module>":
            snap(frame, "call")
        return local
    return glob


def words(src):
    """The names and keywords that really occur in the code, without comments and texts."""
    try:
        import io as _io, tokenize
        return [t.string for t in tokenize.generate_tokens(_io.StringIO(src).readline) if t.type in (tokenize.NAME, tokenize.OP, tokenize.NUMBER)]
    except Exception:
        return re.findall(r"\w+", src)


def clean(s):
    return "\n".join(x.rstrip() for x in s.strip().split("\n"))


def check(src, tests, seed, car, files=None, limit=400):
    """Tests, one per line:  expression == value   |   in: 5 | 6 -> text ;; other text ;; !not this   |   in: 5 => exact output
    uses: for   |   avoid: sorted   |   goal (the car must arrive on every map)"""
    rows = []
    try:
        compile(src, FILE, "exec")
    except SyntaxError as e:
        return [{"ok": False, "t": "The program can't start yet.", "err": problem(e)}]
    ns = first = None
    for t in [x.strip() for x in tests.split("\n") if x.strip()]:
        if t.startswith(("uses:", "avoid:")):
            k, w = [x.strip() for x in t.split(":", 1)]
            has = w in words(src)
            rows.append({"ok": has == (k == "uses"), "t": ("Uses " if k == "uses" else "Works without ") + w})
        elif t == "goal":
            for i, m in enumerate(car):
                r, _ = execute(src, [], seed, m, files=files, limit=limit)
                rows.append({"ok": bool(r["car"]["goal"]), "t": "The car reaches the goal" + (" on map %d" % (i + 1) if len(car) > 1 else ""), "err": r["err"], "halt": r.get("halt")})
        elif t.startswith("in:"):
            exact = " => " in t
            a, b = t[3:].split(" => " if exact else " -> ", 1)
            given = [x.strip() for x in a.split("|")] if a.strip() else []
            r, _ = execute(src, given, seed, car[0] if car else None, quiet=True, files=files, limit=limit)
            b = b.strip().replace("\\n", "\n")
            o, label = r["out"], ("With input " + ", ".join(given) + ": " if given else "")
            if r["err"] or r.get("halt") or r["need"] is not None:
                rows.append({"ok": False, "t": label + "the program didn't finish", "err": r["err"], "halt": r.get("halt") or ("It asked for more input than expected." if r["need"] is not None else None)})
            elif exact:
                ok = clean(o) == clean(b)
                rows.append({"ok": ok, "t": label + "prints exactly the right output", "want": b, "got": o})
            else:
                for p in [x.strip() for x in b.split(";;")]:
                    no = p.startswith("!")
                    p = p[1:].strip() if no else p
                    ok = (" ".join(p.lower().split()) in " ".join(o.lower().split())) != no
                    rows.append({"ok": ok, "t": label + ("doesn't print " if no else "prints ") + "“" + p + "”", "got": None if ok else o})
        else:
            if ns is None:
                first, ns = execute(src, [], seed, car[0] if car else None, quiet=True, files=files, limit=limit)
            if first["err"] or first.get("halt") or first["need"] is not None:
                if not any(r.get("first") for r in rows):
                    rows.append({"ok": False, "first": 1, "t": "The program didn't finish", "err": first["err"], "halt": first.get("halt") or ("This exercise needs no input()." if first["need"] is not None else None)})
                continue
            rows.append(expression(t, ns))
    return rows


def expression(t, ns):
    old, sys.stdout = sys.stdout, Out()
    try:
        tree = ast.parse(t, mode="eval").body
        if isinstance(tree, ast.Compare) and len(tree.ops) == 1 and isinstance(tree.ops[0], ast.Eq):
            left, right = ast.unparse(tree.left), ast.unparse(tree.comparators[0])
            want = eval(right, dict(ns))
            got = eval(left, ns)
            if hasattr(got, "item") and getattr(got, "shape", None) == ():
                got = got.item()
            ok = got == want or (isinstance(got, float) and isinstance(want, (int, float)) and abs(got - want) < 1e-9)
            ok = bool(ok) and (isinstance(got, bool) == isinstance(want, bool))
            hint = " Does the function return the result, or only print it?" if got is None and want is not None else ""
            return {"ok": ok, "t": left + " is " + short(want) if ok else left + " should be " + short(want) + ", but it is " + short(got) + "." + hint}
        return {"ok": bool(eval(t, ns)), "t": t}
    except (Halt, Need) as e:
        return {"ok": False, "t": t, "halt": str(e)}
    except BaseException as e:
        return {"ok": False, "t": t, "err": problem(e)}
    finally:
        sys.stdout = old


PYTEST = "import pytest\npytest.main(['-q', '-p', 'no:cacheprovider', '--capture=sys', '--color=no', 'test_lesson.py'])"


def run(msg):
    m = json.loads(msg)
    car = m.get("car")
    seed, files, limit = m.get("seed", 1), m.get("files"), m.get("limit") or 400
    if m["do"] == "check":
        return json.dumps({"rows": check(m["src"], m["tests"], seed, car, files, limit)})
    if m.get("pytest"):           # the program is a test file, and pytest runs it
        files, m["src"] = {**(files or {}), "test_lesson.py": m["src"]}, PYTEST
        os.environ["COLUMNS"] = "62"
    steps = [] if m["do"] == "trace" else None
    r, _ = execute(m["src"], m.get("inputs", []), seed, car[m.get("map", 0)] if car else None, steps, files=files, limit=limit)
    if steps is not None:
        r["steps"] = steps
    return json.dumps(r)
