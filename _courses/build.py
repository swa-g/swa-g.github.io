#!/usr/bin/env python3
"""Builds the unlisted course pages in /courses/ from this folder.

    python3 _courses/build.py

- Shorthand in the lesson text: [[icon:x]] [[art:x]] [[heart]]  [[goals: a | b]]  [[sum: a | b]]  [[read: a | b]]
  [[check: question || option | *right option | option || why]]   [[myth: wrong idea || what is true]]
  [[ex Level]]question[[sol]]solution[[/ex]]   [[deep Title]]text[[/deep]]
- A course is a folder: course.json (title, intro) and chapter-1.txt, chapter-2.txt, ... Each chapter file starts with "# Chapter title".
  A lesson starts with  === id | Title | short description | minutes+extra minutes in Deep Mode | icon | opt | part:Sign on the road
  "opt" marks a stop that Light Mode shows under "Go deeper". If nothing follows the line, the text comes from <id>.html.
- Lesson text is light Markdown: ## heading, ### heading, - list, 1. list, **bold**, `code`, | table | rows |. Raw HTML works too.
- Courses in C and C++ have "lang" in course.json. Their code is checked by browser_check.py, and trace.py records the "Step through" views.
- Blocks with Python (every example and solution is tested by _courses/check.py):
  [[run Title]] code [[/run]]      [[code]] code that is only shown [[/code]]      [[widget name | Title]]
  [[try Level | Title]] task [[start]] code [[tests]] tests [[sol]] code --- explanation [[/try]]    ([[maps]] adds the car)
  [[predict]] code [[opts]] a | *b | c || why [[/predict]]     [[order Title]] lines in the right order [[/order]]
  [[file name.csv]] before [[start]] gives the program a file.   [[code plain]] shows text that is not in the language of the course.
  [[run Title | error]] expects an error, [[run Title | pytest]] runs the code as a test file.
  [[hint Title]] an answer or a hint that stays closed in both modes [[/hint]]
  [[quiz]] one question per line: question || a | *b | c || why   ("+ " in front: only in Deep Mode) [[/quiz]]
- Deep Mode has files of its own: deep-1.txt belongs to chapter-1.txt. "=== id" with the id of a lesson adds an "In depth" part before its key points
  (usually several [[deep Title]] blocks; the time is estimated). "=== new-id | Title | description | 0 | icon | after:id" is a lesson that only Deep Mode has.
  For a checkpoint: more quiz questions, one per line.
- Courses with "langs" in course.json show their code in C or Python, as the student likes (C comes first). A block holds the Python version, then a line [[C]],
  then the C version: the whole block again without its title. In a [[try]] the C version may start with a task text of its own.
  Text for one language: {{C text ^ Python text}} in a line, or [[in c]] ... [[/in]] and [[in py]] ... [[/in]] for whole paragraphs.
- Looks: assets/courses.css     Saved progress, quick checks, quiz: assets/courses.js
- Interactive tools: assets/course-widgets.js and assets/courses.js
- GitHub Pages does not serve folders that start with "_", so this folder stays off the website.
- To launch the courses publicly: change ROBOTS to "index, follow", add the pages to sitemap.xml and link /courses/.
"""
import datetime, hashlib, html, json, pathlib, re

SRC = pathlib.Path(__file__).resolve().parent
ROOT = SRC.parent
SITE = "https://swarnendughosh.com"
ROBOTS = "noindex"
V = "28"   # raise this when courses.css or courses.js changes, so browsers fetch the new file

ICONS = {
    "flow": '<rect x="8" y="6.5" width="8" height="11" rx="2"/><path d="M2 12h6M16 12h6M19.5 9.5 22 12l-2.5 2.5"/>',
    "bulb": '<path d="M9 17.500h6M10 21h4M8.500 14.500a6 6 0 1 1 7 0c-.6.5-.9 1.200-.9 2H9.400c0-.8-.3-1.500-.9-2z"/>',
    "chip": '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.500" y="9.500" width="5" height="5" rx="1"/><path d="M9 6V3M15 6V3M9 21v-3M15 21v-3M6 9H3M6 15H3M21 9h-3M21 15h-3"/>',
    "cycle": '<path d="M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5"/>',
    "layers": '<path d="M12 3 3 8l9 5 9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5"/>',
    "translate": '<path d="M3 5h9v8H7l-4 3zM21 10h-6M21 10v11l-4-3h-6v-2"/>',
    "flag": '<path d="M5 21V4M5 4.500c5-3 8 3 14 0v9c-6 3-9-3-14 0"/>',
    "hand": '<path d="M9 11V4.500a1.500 1.500 0 0 1 3 0V10l5.500 1.200a2 2 0 0 1 1.500 2.300L18 18.500a3 3 0 0 1-3 2.500h-2.500a4 4 0 0 1-3-1.400L5 14.500a1.500 1.500 0 0 1 2.300-1.900L9 14z"/>',
    "memory": '<rect x="2.500" y="7" width="19" height="9" rx="1.500"/><path d="M6.500 10v3M10.200 10v3M13.800 10v3M17.500 10v3M5 16v3M9 16v3M15 16v3M19 16v3"/>',
    "screen": '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
    "disk": '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 17h.01M12 17h4"/>',
    "keyboard": '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>',
    "pot": '<path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 12h2M20 12h2M9 3c-1 1.500 1 2.500 0 4M14 3c-1 1.500 1 2.500 0 4"/>',
    "letters": '<path d="m3 18 5-12 5 12M4.800 14h6.400M21 18v-7M21 14.500a3 3.500 0 1 1-6 0 3 3.500 0 0 1 6 0z"/>',
    "gate": '<path d="M7 5h5a7 7 0 0 1 0 14H7zM2 9h5M2 15h5M19 12h3"/>',
    "tree": '<circle cx="12" cy="5" r="2.500"/><circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="18" r="2.500"/><path d="m11 7.500-4 8M13 7.500l4 8"/>',
    "stack": '<rect x="5" y="4" width="14" height="4.500" rx="1.200"/><rect x="5" y="10" width="14" height="4.500" rx="1.200"/><rect x="5" y="16" width="14" height="4.500" rx="1.200"/>',
    "left": '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    "right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "play": '<path d="M8 5.500v13l11-6.500z"/>',
    "box": '<path d="M4 8.500 12 4l8 4.500v7L12 20l-8-4.500zM4 8.500l8 4.500 8-4.500M12 13v7"/>',
    "text": '<path d="M5 6h14M5 11h14M5 16h9"/>',
    "calc": '<path d="M5 7h6M8 4v6M14 7h5M5 17h6M14 15.500h5M14 18.500h5"/>',
    "talk": '<path d="M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5"/>',
    "bug": '<rect x="8" y="8" width="8" height="11" rx="4"/><path d="M12 8v11M9 5l1.500 3M15 5l-1.500 3M8 12H4M20 12h-4M8 16l-3.500 2M16 16l3.500 2"/>',
    "fork": '<path d="M12 21v-7M12 14C12 9 6 10 6 4M12 14c0-5 6-4 6-10M3.500 6.500 6 4l2.500 2.500M15.500 6.500 18 4l2.500 2.500"/>',
    "scale": '<path d="M12 4v16M7 20h10M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z"/>',
    "loop": '<path d="M17 4l3 3-3 3M20 7H9a5 5 0 0 0-5 5M7 20l-3-3 3-3M4 17h11a5 5 0 0 0 5-5"/>',
    "sum": '<path d="M17 5H7l6 7-6 7h10"/>',
    "grid": '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16"/>',
    "exit": '<path d="M13 4H5v16h8M10 12h11M17.500 8.500 21 12l-3.500 3.500"/>',
    "fn": '<path d="M9 20c3 0 3-16 7-16 1.500 0 2 1 2 2M7 11h8"/>',
    "list": '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>',
    "copy": '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    "book": '<path d="M12 6c-2-1.500-5-2-8-1.500V18c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6zM12 6v13.500"/>',
    "search": '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>',
    "sort": '<path d="M6 20V13M11 20V9M16 20V5M21 20H3"/>',
    "clock": '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
    "map": '<path d="m3.500 6 5.500-2 6 2 5.500-2v14L15 20l-6-2-5.500 2zM9 4v14M15 6v14"/>',
    "star": '<path d="m12 3.500 2.600 5.500 6 .8-4.400 4.100 1.100 6L12 17l-5.300 2.900 1.100-6L3.400 9.800l6-.8z"/>',
    "check": '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
}


def icon(name):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
            'stroke-linejoin="round" aria-hidden="true">%s</svg>' % ICONS[name])


ART = {
    # tile pictures: lines take the text colour, the filled parts take the accent
    "programming": '<rect x="12" y="20" width="96" height="72" rx="10" class="s"/><path d="M12 38h96" class="s"/><circle cx="23" cy="29" r="2.500" class="f"/><circle cx="32" cy="29" r="2.500" class="m"/><path d="m28 54 11 9-11 9" class="a"/><path d="M48 73h24" class="a"/>',
    "ml": '<path d="M18 16v82h86" class="s"/><path d="M26 86 98 26" class="a"/><circle cx="36" cy="70" r="4" class="f"/><circle cx="48" cy="76" r="4" class="m"/><circle cx="56" cy="54" r="4" class="f"/><circle cx="70" cy="58" r="4" class="m"/><circle cx="76" cy="36" r="4" class="f"/><circle cx="92" cy="42" r="4" class="m"/>',
    "dl": '<path d="M24 38 60 24M24 38l36 36M24 38l36 11M24 82l36-58M24 82l36-8M24 82l36-33M24 82l36 17M24 38l36 61M60 24l36 36M60 49l36 11M60 74l36-14M60 99l36-39" class="s thin"/><circle cx="24" cy="38" r="7" class="b"/><circle cx="24" cy="82" r="7" class="b"/><circle cx="60" cy="24" r="7" class="f"/><circle cx="60" cy="49" r="7" class="f"/><circle cx="60" cy="74" r="7" class="f"/><circle cx="60" cy="99" r="7" class="f"/><circle cx="96" cy="60" r="7" class="b"/>',
    "basics": '<rect x="34" y="34" width="52" height="52" rx="8" class="s"/><rect x="48" y="48" width="24" height="24" rx="4" class="f"/><path d="M46 34V18M60 34V18M74 34V18M46 102V86M60 102V86M74 102V86M34 46H18M34 60H18M34 74H18M102 46H86M102 60H86M102 74H86" class="s"/>',
    "pyfun": '<path d="M20 26h44" class="a"/><path d="M36 44h52M36 60h34" class="s"/><path d="M52 76h40" class="a"/><path d="M36 92h26" class="s"/><path d="M24 40v56" class="s thin"/>',
    "pyint": '<path d="M60 58C50 42 42 36 33 36a22 22 0 0 0 0 44c9 0 17-6 27-22" class="s"/><path d="M60 58c10 16 18 22 27 22a22 22 0 0 0 0-44c-9 0-17 6-27 22" class="a"/><path d="m64 41 -1 13 13-1" class="a"/>',
    "pyadv": '<rect x="16" y="22" width="88" height="76" rx="8" class="s"/><path d="M16 42h88M42 22v76" class="s"/><path d="M24 32h10M24 55h10M24 70h10M24 85h10" class="s"/><path d="m52 84 14-16 12 8 17-24" class="a"/><circle cx="66" cy="68" r="4" class="f"/><circle cx="78" cy="76" r="4" class="f"/><circle cx="95" cy="52" r="4" class="f"/>',
    "struct": '<path d="M60 26 34 58M60 26l26 32M34 58 20 92M34 58l14 34M86 58 72 92M86 58l14 34" class="s"/><circle cx="60" cy="26" r="9" class="f"/><circle cx="34" cy="58" r="8" class="b"/><circle cx="86" cy="58" r="8" class="f"/><circle cx="20" cy="92" r="7" class="b"/><circle cx="48" cy="92" r="7" class="b"/><circle cx="72" cy="92" r="7" class="f"/><circle cx="100" cy="92" r="7" class="b"/>',
    "algo": '<path d="M24 96V80M42 96V66M60 96V52" class="s" style="stroke-width:11"/><path d="M78 96V38M96 96V24" class="a" style="stroke-width:11"/><path d="M18 58 54 22M40 21l14 1 0 14" class="s"/>',
    "c": '<path d="M84 40a30 30 0 1 0 0 40" class="a" style="stroke-width:12"/>',
    "cpp": '<path d="M62 40a28 28 0 1 0 0 40" class="a" style="stroke-width:12"/><path d="M68 60h18M77 51v18M93 60h18M102 51v18" class="s" style="stroke-width:5"/>',
    "book": '<path d="M60 34c-10-8-26-9-40-6v58c14-3 30-2 40 6 10-8 26-9 40-6V28c-14-3-30-2-40 6zM60 34v58" class="s"/><path d="M30 42c7-1 14 0 20 3M30 54c7-1 14 0 20 3" class="s"/><path d="M70 45c6-3 13-4 20-3M70 57c6-3 13-4 20-3M70 69c6-3 13-4 20-3" class="a"/>',
    "live": '<circle cx="34" cy="66" r="10" class="s"/><path d="M16 98c0-12 8-18 18-18s18 6 18 18" class="s"/><circle cx="86" cy="66" r="10" class="f"/><path d="M68 98c0-12 8-18 18-18s18 6 18 18" class="a"/><path d="M18 20h32v20H36l-6 7v-7H18z" class="s"/><path d="M70 20h32v20H90l-6 7v-7H70z" class="a"/><path d="M25 30h18" class="s"/><path d="M77 30h18" class="a"/>',
}


def art(name):
    return '<svg class="art" viewBox="0 0 120 116" aria-hidden="true">%s</svg>' % ART[name]


def heart():
    rows = [0b01100110, 0b11111111, 0b11111111, 0b11111111, 0b01111110, 0b00111100, 0b00011000, 0]
    out = ['<div class="heart" role="img" aria-label="A heart drawn on a grid of 8 by 8 dots. Each row is one byte.">']
    for r in rows:
        out.append('<div>%s<b>%d</b></div>' % ("".join('<i%s>%s</i>' % (' class="on"' if c == "1" else "", c) for c in format(r, "08b")), r))
    return "".join(out) + "</div>"


def items(s):
    return "".join("<li>%s</li>" % x.strip() for x in s.split(" | "))


def marks(t):
    """{{C text ^ Python text}}: marked first, so that the rest of the text is read normally; say() makes two spans of it."""
    return re.sub(r"\{\{([^{}^\n]*?) ?\^ ?([^{}\n]*?)\}\}", "\x03\\1\x04\\2\x05", t)


def say(h):
    return re.sub("\x03([^\x04]*)\x04([^\x05]*)\x05", r'<span class="l-c">\1</span><span class="l-py">\2</span>', h)


def cut(t, sep):
    """Split at sep, but not inside `code` or <code>."""
    safe = re.sub(r"`[^`\n]*`|<code>.*?</code>", lambda m: m.group(0).replace("|", "\x01"), t)
    return [x.strip().replace("\x01", "|") for x in safe.split(sep)]


def check(m):
    q, opts, why = cut(m.group(1), "||")
    q, why = inline(q), inline(why)
    opts = cut(opts, " | ")
    right = [i for i, o in enumerate(opts) if o.startswith("*")]
    assert len(right) == 1, "a quick check needs exactly one right answer: " + q
    return '<div class="check" data-a="%d"><p><b>Quick check.</b> %s</p><div class="opts">%s</div><p class="why" aria-live="polite" hidden>%s</p></div>' % (
        right[0], q, "".join('<button type="button">%s</button>' % o.lstrip("*") for o in opts), why)


def slug(t):
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"<[^>]+>", "", t).lower()).strip("-")


MORE = "insertrace|hashtable|bstree|heapview|graphwalk|dijkstra|spanning|editdistance|queens"     # tools in course-widgets-2.js
MORE3 = "ptrlab|stackheap|bitlab|structpad|buildsteps|strbytes|arraymath|vgrow|ownership|vtable"     # tools in course-widgets-3.js
BLOCKS = []      # every piece of Python in the course, for check.py
STOP = {"id": "", "n": 0}


def inline(t, italics=True):
    t = re.sub(r"`([^`]+)`", lambda m: "<code>%s</code>" % html.escape(m.group(1), quote=False).replace("*", "&#42;"), t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    return re.sub(r"(?<![\w*&;])\*(?![\s*])([^*\n]*?[^\s*])\*(?![\w*])", r"<i>\1</i>", t) if italics else t


def markdown(s, lead=False):
    out = []
    for para in re.split(r"\n\s*\n", s.strip()):
        rows = para.strip("\n").split("\n")
        a = rows[0]
        if not para.strip():
            continue
        if a.startswith("<") or re.match(r"^\x00\d+\x00$", para.strip()):
            out.append(para)
        elif a.startswith("## ") or a.startswith("### "):
            k = 2 if a.startswith("## ") else 3
            out.append("<h%d>%s</h%d>" % (k, inline(a[k + 1:]), k))
            if rows[1:]:
                out.append(markdown("\n".join(rows[1:])))
        elif a.startswith("- "):
            out.append("<ul>%s</ul>" % "".join("<li>%s</li>" % inline(x[2:]) for x in rows))
        elif re.match(r"\d+\. ", a):
            out.append('<ol class="steps">%s</ol>' % "".join("<li>%s</li>" % inline(x.split(". ", 1)[1]) for x in rows))
        elif a.startswith("|"):
            cells = [[inline(c.strip()) for c in x.strip().strip("|").split(" | ")] for x in rows]
            out.append('<div class="scroll"><table><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (
                "".join("<th>%s</th>" % c for c in cells[0]), "".join("<tr>%s</tr>" % "".join("<td>%s</td>" % c for c in x) for x in cells[1:])))
        else:
            out.append("<p%s>%s</p>" % (' class="lead"' if lead and not out else "", inline(" ".join(rows))))
    return "\n".join(out)


def parts(body, names):
    """Split a block at [[start]], [[tests]] and so on."""
    got, key = {"": []}, ""
    for line in body.strip("\n").split("\n"):
        m = re.match(r"^\[\[(%s|file [^\]]+)\]\]$" % "|".join(names), line.strip())
        if m:
            key = m.group(1)
            got[key] = []
        else:
            got[key].append(line)
    return {k: "\n".join(v).strip("\n") for k, v in got.items()}


def cities(t):
    return [[r.strip() for r in m.strip().split("\n")] for m in re.split(r"\n\s*\n", t.strip())]


LANG = {"lang": "", "traces": set(), "two": False}      # language of the course that is being built; recorded step views (trace.py)


def files_in(p):
    """The files of a block. show.h, map.h and the like lie in this folder and come along by themselves."""
    files = {k[5:]: v + "\n" for k, v in p.items() if k.startswith("file ")}
    for n in re.findall(r'^#include "(\w+\.h)"', "\n".join(p.values()), flags=re.M):
        if n not in files and (SRC / n).exists():
            files[n] = (SRC / n).read_text(encoding="utf-8")
    return files or None


SWITCH = '<div class="lsw" role="group" aria-label="Language of the code"><button type="button" data-code-set="c">C</button><button type="button" data-code-set="py">Python</button></div>'


def two(c, py):
    return '<div class="l-c">%s</div><div class="l-py">%s</div>' % (c, py)


def versions(body):
    """The Python and the C version of a block. The second one is missing in courses with one language."""
    py, _, c = body.partition("\n[[C]]\n")
    return py, c


def pybox(code, tests=None, maps=None, files=None, flag="", lang=None):
    second = lang is not None
    lang = LANG["lang"] if lang is None else lang
    STOP["n"] += not second
    data = {"code": code}
    if tests:
        data["tests"] = tests
    if maps:
        data["maps"] = maps
    if files:
        data["files"] = files
    if flag == "pytest":
        data["pytest"] = True
    if lang:
        h = hashlib.sha1((lang + "\0" + code.strip("\n")).encode()).hexdigest()[:16]
        f = SRC / "traces" / (h + ".json")
        if not tests and f.exists() and '{"none"' not in f.read_text()[:8]:
            data["steps"] = h
            LANG["traces"].add(f)
    return '<div class="py"%s data-key="%s-%s%d"><script type="application/json">%s</script><noscript><pre>%s</pre></noscript></div>' % (
        ' data-lang="%s"' % lang if LANG["two"] else "", STOP["id"], "c-" if second else "", STOP["n"], json.dumps(data, ensure_ascii=False).replace("</", "<\\/"), html.escape(code))


def pycode(code, kind="", lang=""):
    return '<pre class="pycode%s"%s>%s</pre>' % (" plain" if kind else "", ' data-lang="%s"' % lang if LANG["two"] else "", html.escape(code.strip("\n"), quote=False))


def b_run(title, body):
    title, _, flag = [x.strip() for x in title.partition("|")]
    def box(body, lang=None):
        m = re.match(r"\[\[\| (\w+)\]\]\n", body)          # the C version may have a flag of its own: [[| error]]
        f, body = (m.group(1), body[m.end():]) if m else (flag, body)
        p = parts(body, ["maps", "start"])
        code, maps = (p["start"] if "start" in p else p[""]), cities(p["maps"]) if "maps" in p else None
        BLOCKS.append({"stop": STOP["id"], "kind": "run", "code": code, "maps": maps, "files": files_in(p), "flag": "" if f == "none" else f, "lang": LANG["lang"] if lang is None else lang})
        return pybox(code, None, maps, files_in(p), "" if f == "none" else f, lang)
    py, c = versions(body)
    h = box(py)
    return '<div class="widget">%s%s%s</div>' % (SWITCH if c else "", "<h3>%s</h3>" % inline(title) if title else "", two(box(c, "c"), h) if c else h)


def b_try(title, body):
    level, _, name = [x.strip() for x in title.partition("|")]
    def box(body, lang=None):
        p = parts(body, ["maps", "start", "tests", "sol"])
        maps = cities(p["maps"]) if "maps" in p else None
        sol, _, why = p["sol"].partition("\n---")
        BLOCKS.append({"stop": STOP["id"], "kind": "try", "code": p.get("start", ""), "tests": p["tests"], "sol": sol, "maps": maps, "files": files_in(p), "flag": "", "name": name, "lang": LANG["lang"] if lang is None else lang})
        return p[""], pybox(p.get("start", ""), p["tests"], maps, files_in(p), lang=lang), pycode(sol, lang=lang or "") + (md(why) if why.strip() else "")
    py, c = versions(body)
    task, run, sol = box(py)
    task = md(task)
    if c:
        t2, r2, s2 = box(c, "c")
        task, run, sol = two(md(t2), task) if t2.strip() else task, two(r2, run), two(s2, sol)
    h = '<div class="ex"><small class="lvl">%s</small>%s<h3>%s</h3>%s%s<details><summary>Show solution</summary><div>%s</div></details></div>' % (level, SWITCH if c else "", inline(name), task, run, sol)
    return deeper("A challenge: " + name, h) if level == "Challenge" else h


def b_predict(_, body):
    def box(body, lang=None):
        code, rest = body.strip("\n").split("\n[[opts]]\n")
        opts, why = cut(rest, "||")
        opts = cut(opts, " | ")
        right = [i for i, o in enumerate(opts) if o.startswith("*")]
        assert len(right) == 1, "predict needs one right answer: " + rest
        BLOCKS.append({"stop": STOP["id"], "kind": "predict", "code": code, "want": opts[right[0]].lstrip("*").replace("`", ""), "flag": "", "maps": None, "files": files_in({"": code}), "lang": LANG["lang"] if lang is None else lang})
        return '<div class="check" data-a="%d">%s<p><b>What does it print?</b> Decide before you choose.</p>%s<div class="opts">%s</div><p class="why" aria-live="polite" hidden>%s</p></div>' % (
            right[0], SWITCH if c else "", pycode(code, lang=lang or ""), "".join('<button type="button">%s</button>' % inline(o.lstrip("*")) for o in opts), inline(why))
    py, c = versions(body)
    h = box(py)
    return two(box(c, "c"), h) if c else h


def b_code(kind, body):
    py, c = versions(body)
    h = pycode(py, kind)
    return '<div class="both">%s%s</div>' % (SWITCH, two(pycode(c, kind, "c"), h)) if c else h


def b_order(title, body):
    lines = body.strip("\n").split("\n")
    BLOCKS.append({"stop": STOP["id"], "kind": "run", "code": "\n".join(lines), "maps": None, "flag": "input", "lang": LANG["lang"]})
    return '<div class="widget"><h3>%s</h3><p>These lines are mixed up. Move them until the program works.</p><div class="order"><script type="application/json">%s</script></div></div>' % (
        inline(title), json.dumps(lines, ensure_ascii=False).replace("</", "<\\/"))


def b_quiz(_, body):
    qs = []
    for line in [x.strip() for x in body.strip().split("\n") if x.strip()]:
        deep = line.startswith("+ ")
        q, opts, why = cut(line[2 if deep else 0:], "||")
        opts = cut(opts, " | ")
        right = [i for i, o in enumerate(opts) if o.startswith("*")]
        assert len(right) == 1, "a question needs one right answer: " + q
        qs.append([say(inline(q)).replace("\\n", "\n"), [say(inline(o.lstrip("*"))) for o in opts], right[0], say(inline(why)), deep])
    return '<div class="quiz" data-widget="quiz"><script type="application/json">%s</script></div>' % json.dumps(qs, ensure_ascii=False).replace("</", "<\\/")


def deeper(title, body):
    return '<details class="deep"><summary><span><em>Go deeper</em> %s</span></summary><div>%s</div></details>' % (inline(title), body)


def b_ex(level, body):
    q, sol = body.split("[[sol]]")
    h = '<div class="ex"><small class="lvl">%s</small>%s<details><summary>Show solution</summary><div>%s</div></details></div>' % (level, md(q), md(sol))
    return deeper("A challenge", h) if level == "Challenge" else h


def md(s, lead=False):
    """Light Markdown with our blocks inside it."""
    kept = []
    def keep(h):
        kept.append(h)
        return "\n\n\x00%d\x00\n\n" % (len(kept) - 1)
    fn = {"run": b_run, "try": b_try, "predict": b_predict, "order": b_order, "quiz": b_quiz, "ex": b_ex,
          "deep": lambda t, b: deeper(t, md(b)), "hint": lambda t, b: '<details class="hint"><summary>%s</summary><div>%s</div></details>' % (inline(t or "Hint"), md(b)), "code": b_code, "in": lambda t, b: '<div class="l-%s">%s</div>' % (t, md(b)), "example": lambda t, b: '<div class="example"><h3>%s</h3>%s</div>' % (inline(t), md(b))}
    s = re.sub(r"^\[\[(%s)(?: ([^\n]*?))?\]\]\n(.*?)\n\[\[/\1\]\]$" % "|".join(fn), lambda m: keep(fn[m.group(1)](m.group(2) or "", m.group(3))), s, flags=re.S | re.M)
    s = re.sub(r"\[\[widget ([\w-]+)(?: ([a-z-]+))?(?: \| ([^\]]+))?\]\]", lambda m: keep('<div class="widget" data-widget="%s"%s>%s</div>' % (m.group(1), " " + m.group(2) if m.group(2) else "", "<h3>%s</h3>" % m.group(3) if m.group(3) else "")), s)
    s = re.sub(r"^\[\[(check|myth|goals|sum|read): (.*?)\]\]$", lambda m: keep("[[%s: %s]]" % (m.group(1), inline(m.group(2), m.group(1) != "check"))), s, flags=re.M)
    h = markdown(s, lead)
    while "\x00" in h:
        h = re.sub(r"\x00(\d+)\x00", lambda m: kept[int(m.group(1))], h)
    return h


def expand(s):
    s = re.sub(r"\[\[check: (.*?)\]\](?=[ \t]*(?:\n|$|</div>))", check, s)
    s = re.sub(r"\[\[myth: (.*?) \|\| (.*?)\]\]", r'<div class="myth"><p><b>Common mistake:</b> “\1”</p><p>\2</p></div>', s)
    s = re.sub(r"\[\[sum: (.*?)\]\](?=[ \t]*(?:\n|$))", lambda m: '<div class="summary"><h2>Key points</h2><ul>%s</ul></div>' % items(m.group(1)), s)
    s = re.sub(r"\[\[read: (.*?)\]\](?=[ \t]*(?:\n|$|</div>))", lambda m: '<div class="reading"><h3>Read further</h3><ul>%s</ul></div>' % items(m.group(1)), s)
    def ex(m):
        para = lambda x: x if re.match(r"\s*<(p|div|h\d|pre|ul|ol|table|blockquote)\b", x) else "<p>%s</p>" % x.strip()
        h = '<div class="ex"><small class="lvl">%s</small>%s<details><summary>Show solution</summary><div>%s</div></details></div>' % (m.group(1), para(m.group(2)), para(m.group(3)))
        return deeper("A challenge", h) if m.group(1) == "Challenge" else h
    s = re.sub(r"\[\[ex (.+?)\]\](.*?)\[\[sol\]\](.*?)\[\[/ex\]\]", ex, s, flags=re.S)
    s = re.sub(r"\[\[deep (.+?)\]\](.*?)\[\[/deep\]\]", lambda m: deeper(m.group(1), m.group(2)), s, flags=re.S)
    heads = []
    def h2(m):
        heads.append((slug(m.group(1)), m.group(1)))
        return '<h2 id="%s">%s</h2>' % heads[-1]
    s = re.sub(r"<h2>(.*?)</h2>", h2, s)
    topics, (top, mark, low) = [], s.partition('<h2 id="in-depth">')       # the parts of "In depth" get a place in the list of contents
    def topic(m):
        topics.append(("deep-%d" % (len(topics) + 1), re.sub(r"<[^>]+>", "", m.group(1))))
        return '<details class="deep" id="%s"><summary><span><em>Go deeper</em> %s</span>' % (topics[-1][0], m.group(1))
    s = top + mark + re.sub(r'<details class="deep"><summary><span><em>Go deeper</em> (.*?)</span>', topic, low)
    s = re.sub(r"\[\[goals: (.*?)\]\]", lambda m: '<div class="goals"><div><h2>After this lesson you can</h2><ul>%s</ul></div><nav aria-label="In this lesson"><h2>In this lesson</h2><ol>%s</ol></nav></div>' % (
        items(m.group(1)), "".join('<li><a href="#%s">%s</a>%s</li>' % (*h, '<ul class="do">%s</ul>' % "".join('<li><a href="#%s">%s</a></li>' % x for x in topics if not x[1].startswith("A challenge")) if h[0] == "in-depth" else "") for h in heads)), s)
    s = re.sub(r"\[\[icon:(\w+)\]\]", lambda m: icon(m.group(1)), s)
    s = re.sub(r"\[\[art:(\w+)\]\]", lambda m: art(m.group(1)), s)
    s = s.replace("[[heart]]", heart())
    plain = re.sub(r"<script.*?</script>|<pre.*?</pre>|<code>.*?</code>", "", s, flags=re.S)
    assert "[[" not in plain, STOP["id"] + ": unknown shorthand: " + plain[plain.index("[["):][:80]
    return s


PAGE = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} | Swarnendu Ghosh</title>
  <meta name="description" content="{desc}">
  <meta name="author" content="Swarnendu Ghosh">
  <!-- Built by _courses/build.py. Unlisted: not linked from the site and kept out of search engines. -->
  <meta name="robots" content="{robots}">
  <link rel="canonical" href="{site}{url}">
  <meta name="theme-color" content="#ffffff">
  <link rel="icon" href="/favicon.ico?v=6" sizes="48x48">
  <link rel="icon" href="/assets/favicon.svg?v=6" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=6">
  <script>
    (function () {{
      var d = document.documentElement, t = null;
      try {{ t = localStorage.getItem("theme"); }} catch (e) {{}}
      if (t === "light") t = "noon"; else if (t === "dark") t = "night";
      if (t !== "sunrise" && t !== "noon" && t !== "sunset" && t !== "night") t = (function (h) {{ return h >= 20 || h < 4 ? "night" : h < 10 ? "sunrise" : h < 16 ? "noon" : "sunset"; }})(new Date().getHours());
      d.setAttribute("data-palette", t); d.setAttribute("data-theme", t === "night" ? "dark" : "light");
      try {{ d.setAttribute("data-mode", localStorage.getItem("courseMode") === "deep" ? "deep" : "light"); }} catch (e) {{ d.setAttribute("data-mode", "light"); }}
      try {{ d.setAttribute("data-code", localStorage.getItem("courseCode") === "py" ? "py" : "c"); }} catch (e) {{ d.setAttribute("data-code", "c"); }}
    }})();
  </script>
  <link rel="stylesheet" href="/assets/style.css">
  <link rel="stylesheet" href="/assets/courses.css?v={v}">
</head>
<body{body}>
  <a class="skip" href="#main">Skip to content</a>
  <header class="nav">
    <div class="wrap">
      <a class="brand" href="/" aria-label="Swarnendu Ghosh, home"><span class="mark" aria-hidden="true"></span>Swarnendu Ghosh</a>
      <div class="nav-right">
        <nav class="nav-links c-nav" aria-label="Primary"><a href="/courses/">Courses</a></nav>
        <button id="theme-toggle" class="icon-btn" type="button" aria-label="Switch theme"></button>
      </div>
    </div>
  </header>
  <main id="main" class="{cls}">
{main}
  </main>
  <footer><div class="wrap"><div class="row"><span>© {year} Swarnendu Ghosh</span></div></div></footer>
  <script src="/assets/blog.js"></script>
{scripts}</body>
</html>
'''


WROTE = []


MOVED = '''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{title} | Swarnendu Ghosh</title>
<meta name="robots" content="{robots}">
<link rel="canonical" href="{site}{to}">
<script>location.replace("{to}" + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0; url={to}">
</head><body><p><a href="{to}">This page has moved. Continue</a></p></body></html>
'''


def write(path, url, title, desc, main, cls="", body="", scripts=""):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(PAGE.format(title=html.escape(title), desc=html.escape(desc), robots=ROBOTS, site=SITE, url=url, v=V, year=datetime.date.today().year,
                             main=main, cls=cls, body=body, scripts=scripts), encoding="utf-8")
    WROTE.append(path)


def crumbs(*items):
    return '<nav class="crumbs" aria-label="Breadcrumb">%s</nav>' % "".join('<a href="%s">%s</a>' % i for i in items)


def tile(name, picture, href=None, note=""):
    if href:
        return '<li><a class="tile" href="%s">%s<b>%s</b><span>%s</span></a></li>' % (href, art(picture), name, note)
    return '<li><div class="tile soon">%s<b>%s</b><span>To be launched</span></div></li>' % (art(picture), name)


def tiles_page(path, url, title, desc, h1, lede, tiles, back=""):
    write(path, url, title, desc, '''    <div class="wrap c-head">%s<h1>%s</h1><p class="lede">%s</p></div>
    <div class="wrap"><ul class="tiles">%s</ul></div>''' % (back, h1, lede, "".join(tiles)), "c-tiles")


MODE = '''<div class="mode" role="group" aria-label="How much to show"><button type="button" data-mode-set="light">Light Mode</button><button type="button" data-mode-set="deep">Deep Mode</button></div>'''


CODE = '<div class="mode lang" role="group" aria-label="Language of the code"><button type="button" data-code-set="c">C</button><button type="button" data-code-set="py">Python</button></div>'


def study_time(t):
    """Minutes that a piece of lesson text takes, in steps of five."""
    t = re.sub(r"^\[\[C\]\]$.*?(?=^\[\[/(?:run|code|predict|try)\]\]$)", "", t, flags=re.S | re.M)
    code = r"^\[\[(run|code|predict|try|order)\b.*?^\[\[/\1\]\]$"
    words = len(re.findall(r"[^\W\d_]{2,}", re.sub(code, "", t, flags=re.S | re.M)))
    n = lambda x: len(re.findall(x, t, flags=re.M))
    m = words / 110 + 3 * n(r"^\[\[(run|widget)\b") + n(r"^\[\[code\b") + 2 * n(r"^\[\[(check|predict)\b") + 6 * n(r"^\[\[(try|ex) Warm-up") + 12 * n(r"^\[\[(try|ex) Core") + 20 * n(r"^\[\[(try|ex) Challenge")
    return max(5, 5 * round(m / 5))


def add_deep(path, chapters):
    """Mix the Deep Mode file of a chapter into its lessons."""
    for t in re.split(r"^=== ", path.read_text(encoding="utf-8"), flags=re.M)[1:]:
        line, _, body = t.partition("\n")
        x, body = [y.strip() for y in line.split("|")], body.strip("\n")
        stops = chapters[-1]["stops"]
        if len(x) > 1:
            at = [s["id"] for s in stops].index(next(y[6:] for y in x if y.startswith("after:")))
            stops.insert(at + 1, {"id": x[0], "title": x[1], "desc": x[2], "min": study_time(body), "extra": 0, "icon": x[4], "opt": True, "part": "", "body": body})
            continue
        s = next(s for s in stops if s["id"] == x[0])
        if not s["body"]:                                                # a lesson in an HTML file of its own
            s["more"] = body
            s["extra"] += study_time(body)
        elif "[[/quiz]]" in s["body"]:
            new = ["+ " + y for y in body.split("\n") if y.strip()]
            s["body"] = s["body"].replace("[[/quiz]]", "\n".join(new) + "\n[[/quiz]]")
            s["extra"] += 5 * max(1, round(len(new) / 5))
        else:
            at = s["body"].rindex("\n[[sum:")
            s["body"] = s["body"][:at] + "\n## In depth\n\n" + body + "\n" + s["body"][at:]
            s["extra"] += study_time(body)


def load(folder):
    """Read the chapter files of a course."""
    d, chapters = SRC / folder, []
    for f in sorted(d.glob("chapter-*.txt"), key=lambda p: int(p.stem.split("-")[1])):
        head, *lessons = re.split(r"^=== ", f.read_text(encoding="utf-8"), flags=re.M)
        stops = []
        for t in lessons:
            line, _, body = t.partition("\n")
            x = [y.strip() for y in line.split("|")]
            m, _, extra = x[3].partition("+")
            flags = x[5:]
            stops.append({"id": x[0], "title": x[1], "desc": x[2], "min": int(m), "extra": int(extra or 0), "icon": x[4], "opt": "opt" in flags,
                          "part": next((y[5:] for y in flags if y.startswith("part:")), ""), "body": body.strip("\n")})
        chapters.append({"n": len(chapters) + 1, "title": head.strip().lstrip("# ").strip(), "stops": stops})
        extra = d / f.name.replace("chapter", "deep")
        if extra.exists():
            add_deep(extra, chapters)
    return chapters


def lesson_html(folder, s):
    STOP.update(id=s["id"], n=0)
    if s["body"]:
        return say(expand(md(marks(s["body"]) if LANG["two"] else s["body"], lead=True)))
    text = (SRC / folder / (s["id"] + ".html")).read_text(encoding="utf-8")
    if s.get("more"):
        at = text.rindex("\n[[sum:")
        text = text[:at] + "\n" + md("## In depth\n\n" + s["more"]) + "\n" + text[at:]
    return expand(text).rstrip()


def hours(m):
    return "%d min" % m if m < 75 else "%g h" % (round(m / 30) / 2)


def both(light, deep):
    return light if light == deep else '<span class="lo">%s</span><span class="do">%s</span>' % (light, deep)


def tools(js, text):
    """Adds the files with the extra tools that this lesson uses."""
    for n, names in ((2, MORE), (3, MORE3)):
        if re.search(r'data-widget="(%s)"' % names, text):
            js = js.replace('  <script src="/assets/courses.js', '  <script src="/assets/course-widgets-%d.js?v=%s"></script>\n  <script src="/assets/courses.js' % (n, V))
    return js


SECTIONS = {"programming": ("/courses/programming/", "Programming"), "machine-learning": ("/courses/machine-learning/", "Machine Learning")}


def course(folder):
    c = json.loads((SRC / folder / "course.json").read_text(encoding="utf-8"))
    chapters, url = load(folder), c["url"]
    LANG["lang"], LANG["traces"], LANG["two"] = c.get("lang", ""), set(), "langs" in c
    out, stops = url.strip("/"), [(k, s) for k in chapters for s in k["stops"]]
    ids = [s["id"] for _, s in stops]
    assert len(set(ids)) == len(ids), "two lessons have the same id"
    light = lambda ss: [s for s in ss if not s["opt"]]
    tl, td = (lambda ss: sum(s["min"] for s in light(ss))), (lambda ss: sum(s["min"] + s["extra"] for s in ss))

    def li(s):
        return ('<li data-stop="{id}"{opt}>{part}<a href="{url}{id}.html"><span class="node">{ic}<span class="tick">{ck}</span></span>'
                '<span class="lab"><b>{t}</b><span class="d">{d}</span><small><span class="st"></span>{m} min</small></span></a></li>').format(
            id=s["id"], opt=' class="opt"' if s["opt"] else "", url=url, ic=icon(s["icon"]), ck=icon("check"), t=s["title"], d=s["desc"],
            m=s["min"] + s["extra"] if s["opt"] else both(s["min"], s["min"] + s["extra"]), part='<span class="sign">%s</span>' % s["part"] if s["part"] else "")
    boxes = ""
    for k in chapters:
        opt = [s for s in k["stops"] if s["opt"]]
        deep = '<details class="deeper lo"><summary><span><em>Go deeper</em> %d optional %s</span></summary><ul>%s</ul></details>' % (
            len(opt), "lesson" if len(opt) == 1 else "lessons", "".join('<li data-stop="%s"><a href="%s%s.html"><b>%s</b> <span>%s, %d min</span></a></li>' % (s["id"], url, s["id"], s["title"], s["desc"], s["min"] + s["extra"]) for s in opt)) if opt else ""
        boxes += '''
      <section class="chapter" data-ch="{n}"><h2 class="chaph"><button type="button" class="chap" aria-expanded="false"><span><small>Chapter {n}</small><span class="ct">{t}</span></span>
        <span class="prog"><span class="bar"><i></i></span><span class="cnt"></span></span></button></h2>
        <div class="chbody"><div class="road"><svg class="tarmac" aria-hidden="true"></svg><div class="car" aria-hidden="true"></div><ol>{li}</ol></div>{deep}</div></section>'''.format(
            n=k["n"], t=k["title"], li="".join(li(s) for s in k["stops"]), deep=deep)
    outline = "window.COURSE = " + json.dumps({"url": url, "stops": [[s["id"], s["title"], k["n"], int(s["opt"])] for k, s in stops], **({"py": c["py"]} if "py" in c else {}), **({"was": c["was"]} if "was" in c else {}), **({"lang": c["lang"]} if "lang" in c else {}), **({"langs": c["langs"]} if "langs" in c else {})}, ensure_ascii=False) + ";\n"
    (ROOT / out).mkdir(parents=True, exist_ok=True)
    (ROOT / out / "outline.js").write_text(outline, encoding="utf-8")
    js = '  <script src="/%s/outline.js?v=%s"></script>\n  <script src="/assets/course-widgets.js?v=%s"></script>\n  <script src="/assets/courses.js?v=%s"></script>\n' % (out, V, V, V)
    py = '  <script src="/assets/course-python.js?v=%s"></script>\n' % V
    al = [s for _, s in stops]
    write(out + "/index.html", url, c["title"], c["intro"], '''    <div class="wrap c-head">%s<h1>%s</h1><p class="lede">%s</p></div>
    <div class="wrap path">
      <div class="modebar">%s<p><span class="lo"><b>Light Mode</b> shows the essentials: %d stops, about %s. Everything extra waits under “Go deeper”.</span><span class="do"><b>Deep Mode</b> includes everything: %d stops, about %s.</span></p></div>%s
      <button type="button" class="reset" hidden>Clear my progress</button>
    </div>''' % (crumbs(("/courses/", "Courses"), SECTIONS[url.split("/")[2]]), c["title"], c["intro"], MODE + (CODE if "langs" in c else ""), len(light(al)), hours(tl(al)), len(al), hours(td(al)), boxes),
          "c-path", ' data-course="%s"' % c["slug"], js)

    for i, (k, s) in enumerate(stops):
        text = lesson_html(folder, s)
        nxt = stops[i + 1][1] if i + 1 < len(stops) else None
        prv = stops[i - 1][1] if i else None
        # courses.js points these links to the right lessons for the chosen mode
        arrow = lambda x, ic, word: '<a class="icon-btn%s" data-go="%s" href="%s" aria-label="%s lesson">%s</a>' % ("" if x else " off", word, url + x["id"] + ".html" if x else url, "Previous" if word == "prev" else "Next", icon(ic))
        hop = '<div class="hop">%s%s</div>' % (arrow(prv, "left", "prev"), arrow(nxt, "right", "next"))
        segs = "".join('<i data-stop="%s" class="%s%s"></i>' % (x["id"], "now " if x is s else "", "opt" if x["opt"] else "") for x in k["stops"])
        end = '''<div class="finish"><a class="btn" data-go="prev" href="{p}">{lf}<span>{pt}</span></a><a class="btn primary" data-finish href="{u}">Finish and drive on</a><a class="btn" data-go="next" data-finish href="{n}"><span>{nt}</span>{rt}</a></div>'''.format(
            u=url, lf=icon("left"), rt=icon("right"), p=url + prv["id"] + ".html" if prv else url, pt=prv["title"] if prv else "", n=url + nxt["id"] + ".html" if nxt else url, nt=nxt["title"] if nxt else "")
        write("%s/%s.html" % (out, s["id"]), "%s%s.html" % (url, s["id"]), "%s, %s" % (s["title"], c["title"]), s["desc"] + ".",
              '''    <div class="wrap lesson">
      <div class="l-top">%s<div class="segs" aria-hidden="true">%s</div>%s</div>
      <div class="l-mode"><small>Chapter %d: %s%s</small>%s</div>
      <h1>%s</h1>
%s
      %s
    </div>''' % (crumbs((url, c["title"])), segs, hop, k["n"], k["title"], '<span class="optl"> · optional</span>' if s["opt"] else "", '<div class="modes">%s%s</div>' % (CODE, MODE) if LANG["two"] else MODE, s["title"], text, end),
              "c-lesson", ' data-course="%s" data-stop="%s"' % (c["slug"], s["id"]), tools(js, text) + (py if 'class="py"' in text or "pycode" in text or 'class="order"' in text else ""))
    for before in c.get("moved", []):                                    # old addresses of the course lead to the new ones
        old = ROOT / before.strip("/")
        old.mkdir(parents=True, exist_ok=True)
        for n in ["index"] + ids:
            to = url + ("" if n == "index" else n + ".html")
            (old / (n + ".html")).write_text(MOVED.format(title=html.escape(c["title"]), robots=ROBOTS, site=SITE, to=to), encoding="utf-8")
    for before in [url] + c.get("moved", []):                            # lessons that don't exist any more lead to the course
        for n in c.get("gone", []):
            (ROOT / before.strip("/") / (n + ".html")).write_text(MOVED.format(title=html.escape(c["title"]), robots=ROBOTS, site=SITE, to=url), encoding="utf-8")
    if LANG["traces"]:
        (ROOT / out / "steps").mkdir(exist_ok=True)
        for f in (ROOT / out / "steps").glob("*.json"):
            f.unlink()
        for f in LANG["traces"]:
            (ROOT / out / "steps" / f.name).write_bytes(f.read_bytes())
    LANG["lang"], LANG["two"] = "", False
    return chapters


PROGRAMMING = [  # folder, name on the tile, picture, what it covers (not shown). A tile opens when its folder has a course.json.
    ("programming-basics", "Programming Basics", "basics", ""),
    ("python-fundamentals", "Python Fundamentals", "pyfun", "pythonic code, files, exceptions, modules, classes"),
    ("python-intermediate", "Python Intermediate", "pyint", "iterators and generators, decorators, testing, type hints, concurrency, performance"),
    ("python-advanced", "Python Advanced", "pyadv", "NumPy, pandas, SQL, Matplotlib, SciPy, file formats, Beautiful Soup, pip and wheels, large projects"),
    ("data-structures", "Data Structures", "struct", ""),
    ("algorithms", "Algorithms", "algo", "starts with a short refresher of Programming Basics, Chapter 8"),
    ("c", "C", "c", ""),
    ("cpp", "C++", "cpp", ""),
]

MACHINE_LEARNING = [  # empty: the section waits for its first course (drafts are in drafts-machine-learning)
]


def tiles_of(courses):
    tiles = []
    for folder, name, pic, _ in courses:
        if (SRC / folder / "course.json").exists():
            n = len(course(folder))
            tiles.append(tile(name, pic, json.loads((SRC / folder / "course.json").read_text(encoding="utf-8"))["url"], "%d chapters" % n))
        else:
            tiles.append(tile(name, pic))
    return tiles


def how_many(tiles):
    n = sum('<a class="tile"' in t for t in tiles)
    return "%d course%s open" % (n, "" if n == 1 else "s")


if __name__ == "__main__":
    prog, ml = tiles_of(PROGRAMMING), tiles_of(MACHINE_LEARNING)
    tiles_page("courses/index.html", "/courses/", "Courses", "Courses by Swarnendu Ghosh, taught in short illustrated lessons.",
               "Courses", "Learn in short, illustrated lessons, with exercises you can check yourself.",
               [tile("Programming", "programming", "/courses/programming/", how_many(prog)), tile("Machine Learning", "ml", "/courses/machine-learning/", how_many(ml)) if ml else tile("Machine Learning", "ml"), tile("Deep Learning", "dl")])
    tiles_page("courses/programming/index.html", "/courses/programming/", "Programming courses", "Programming courses by Swarnendu Ghosh.",
               "Programming", "Start with how a computer works, then learn to write code of your own.", prog, crumbs(("/courses/", "Courses")))
    if ml:
        tiles_page("courses/machine-learning/index.html", "/courses/machine-learning/", "Machine learning courses", "Machine learning courses by Swarnendu Ghosh.",
                   "Machine Learning", "Start with data: collect it, understand it, and let the computer learn from it.", ml, crumbs(("/courses/", "Courses")))
    else:
        (ROOT / "courses/machine-learning").mkdir(exist_ok=True)
        (ROOT / "courses/machine-learning/index.html").write_text(MOVED.format(title="Courses", robots=ROBOTS, site=SITE, to="/courses/"), encoding="utf-8")
    print("wrote %d pages" % len(WROTE))
