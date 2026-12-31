#!/usr/bin/env python3
"""Builds the unlisted course pages in /courses/ from this folder.

    python3 _courses/build.py

- Shorthand in the lesson text: [[icon:x]] [[art:x]] [[heart]]  [[goals: a | b]]  [[sum: a | b]]  [[read: a | b]]
  [[check: question || option | *right option | option || why]]   [[myth: wrong idea || what is true]]
  [[ex Level]]question[[sol]]solution[[/ex]]   [[deep Title]]text[[/deep]]
- Course outline: _courses/<course>/course.json     Lesson text: _courses/<course>/<lesson id>.html
- Looks: assets/courses.css     Saved progress, quick checks, quiz: assets/courses.js
- Interactive tools: assets/course-widgets.js and assets/courses.js
- GitHub Pages does not serve folders that start with "_", so this folder stays off the website.
- To launch the courses publicly: change ROBOTS to "index, follow", add the pages to sitemap.xml and link /courses/.
"""
import html, json, pathlib, re

SRC = pathlib.Path(__file__).resolve().parent
ROOT = SRC.parent
SITE = "https://swarnendughosh.com"
ROBOTS = "noindex"
V = "3"   # raise this when courses.css or courses.js changes, so browsers fetch the new file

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
    "pyadv": '<path d="M60 16 98 37 60 58 22 37z" class="s"/><path d="m22 58 38 21 38-21" class="a"/><path d="m22 79 38 21 38-21" class="s"/>',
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


def check(m):
    q, opts, why = [x.strip() for x in m.group(1).split("||")]
    opts = [o.strip() for o in opts.split(" | ")]
    right = [i for i, o in enumerate(opts) if o.startswith("*")]
    assert len(right) == 1, "a quick check needs exactly one right answer: " + q
    return '<div class="check" data-a="%d"><p><b>Quick check.</b> %s</p><div class="opts">%s</div><p class="why" aria-live="polite" hidden>%s</p></div>' % (
        right[0], q, "".join('<button type="button">%s</button>' % o.lstrip("*") for o in opts), why)


def slug(t):
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"<[^>]+>", "", t).lower()).strip("-")


def expand(s):
    s = re.sub(r"\[\[check: (.*?)\]\]", check, s)
    s = re.sub(r"\[\[myth: (.*?) \|\| (.*?)\]\]", r'<div class="myth"><p><b>Common mistake:</b> “\1”</p><p>\2</p></div>', s)
    s = re.sub(r"\[\[sum: (.*?)\]\]", lambda m: '<div class="summary"><h2>Key points</h2><ul>%s</ul></div>' % items(m.group(1)), s)
    s = re.sub(r"\[\[read: (.*?)\]\]\s*$", lambda m: '<div class="reading"><h3>Read further</h3><ul>%s</ul></div>' % items(m.group(1)), s)
    s = re.sub(r"\[\[ex (.+?)\]\](.*?)\[\[sol\]\](.*?)\[\[/ex\]\]", r'<div class="ex"><small class="lvl">\1</small>\2<details><summary>Show solution</summary><div>\3</div></details></div>', s, flags=re.S)
    s = re.sub(r"\[\[deep (.+?)\]\](.*?)\[\[/deep\]\]", r'<details class="deep"><summary><span><em>Go deeper</em> \1</span></summary><div>\2</div></details>', s, flags=re.S)
    heads = []
    def h2(m):
        heads.append((slug(m.group(1)), m.group(1)))
        return '<h2 id="%s">%s</h2>' % heads[-1]
    s = re.sub(r"<h2>(.*?)</h2>", h2, s)
    s = re.sub(r"\[\[goals: (.*?)\]\]", lambda m: '<div class="goals"><div><h2>After this lesson you can</h2><ul>%s</ul></div><nav aria-label="In this lesson"><h2>In this lesson</h2><ol>%s</ol></nav></div>' % (
        items(m.group(1)), "".join('<li><a href="#%s">%s</a></li>' % h for h in heads)), s)
    s = re.sub(r"\[\[icon:(\w+)\]\]", lambda m: icon(m.group(1)), s)
    s = re.sub(r"\[\[art:(\w+)\]\]", lambda m: art(m.group(1)), s)
    s = s.replace("[[heart]]", heart())
    assert "[[" not in s, "unknown shorthand: " + s[s.index("[["):][:80]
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
  <footer><div class="wrap"><div class="row"><span>© 2026 Swarnendu Ghosh</span></div></div></footer>
  <script src="/assets/blog.js"></script>
{scripts}</body>
</html>
'''


def write(path, url, title, desc, main, cls="", body="", scripts=""):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(PAGE.format(title=html.escape(title), desc=html.escape(desc), robots=ROBOTS, site=SITE, url=url, v=V,
                             main=main, cls=cls, body=body, scripts=scripts), encoding="utf-8")
    print("wrote", path)


def crumbs(*items):
    return '<nav class="crumbs" aria-label="Breadcrumb">%s</nav>' % "".join('<a href="%s">%s</a>' % i for i in items)


def tile(name, picture, href=None, note=""):
    if href:
        return '<li><a class="tile" href="%s">%s<b>%s</b><span>%s</span></a></li>' % (href, art(picture), name, note)
    return '<li><div class="tile soon">%s<b>%s</b><span>To be launched</span></div></li>' % (art(picture), name)


def tiles_page(path, url, title, desc, h1, lede, tiles, back=""):
    write(path, url, title, desc, '''    <div class="wrap c-head">%s<h1>%s</h1><p class="lede">%s</p></div>
    <div class="wrap"><ul class="tiles">%s</ul></div>''' % (back, h1, lede, "".join(tiles)), "c-tiles")


def course(folder):
    d = SRC / folder
    c = json.loads((d / "course.json").read_text(encoding="utf-8"))
    stops, url = c["stops"], c["url"]
    out = url.strip("/")
    n = len(stops)
    js = '  <script src="/assets/course-widgets.js?v=%s"></script>\n  <script src="/assets/courses.js?v=%s"></script>\n' % (V, V)
    hours = round(sum(s["min"] for s in stops) / 60)

    items = "".join(
        '<li data-stop="{id}">{part}<a href="{url}{id}.html"><span class="node">{ic}<span class="tick">{ck}</span></span>'
        '<span class="lab"><b>{t}</b><span class="d">{d}</span><small><span class="st"></span>{m} min</small></span></a></li>'.format(
            id=s["id"], url=url, ic=icon(s["icon"]), ck=icon("check"), t=s["title"], d=s["desc"], m=s["min"],
            part='<span class="sign">%s</span>' % s["part"] if s.get("part") else "") for s in stops)
    write(out + "/index.html", url, c["title"], c["intro"], '''    <div class="wrap c-head">%s<h1>%s</h1><p class="lede">%s</p></div>
    <div class="wrap path">
      <div class="chap"><div><small>Chapter 1</small><h2>%s</h2></div>
        <div class="prog"><div class="bar"><i></i></div><span data-o="count">0 of %d stops</span><span>, about %d hours</span></div></div>
      <div class="road"><svg class="tarmac" aria-hidden="true"></svg><div class="car" aria-hidden="true"></div><ol>%s</ol></div>
      <div class="chap next"><div><small>Chapter 2</small><h2>To be launched</h2></div></div>
      <button type="button" class="reset" hidden>Clear my progress</button>
    </div>''' % (crumbs(("/courses/", "Courses"), ("/courses/programming/", "Programming")), c["title"], c["intro"], c["chapter"], n, hours, items),
          "c-path", ' data-course="%s"' % c["slug"], js)

    for i, s in enumerate(stops):
        text = expand((d / (s["id"] + ".html")).read_text(encoding="utf-8")).rstrip()
        nxt = stops[i + 1] if i + 1 < n else None
        prv = stops[i - 1] if i else None
        # arrows at the top only move between lessons; the buttons at the end also mark this one as done (not "back")
        arrow = lambda x, ic, word: ('<a class="icon-btn" href="%s%s.html" aria-label="%s: %s" title="%s: %s">%s</a>' % (url, x["id"], word, x["title"], word, x["title"], icon(ic))
                                     if x else '<span class="icon-btn off" aria-hidden="true">%s</span>' % icon(ic))
        hop = '<div class="hop">%s%s</div>' % (arrow(prv, "left", "Previous"), arrow(nxt, "right", "Next"))
        segs = "".join('<i data-stop="%s"%s></i>' % (x["id"], ' class="now"' if x is s else "") for x in stops)
        end = '''<div class="finish">{pv}<a class="btn primary" data-finish href="{u}">{l}</a>{nx}</div>'''.format(
            u=url, l="Finish and drive on" if nxt else "Back to the road",
            pv='<a class="btn" href="%s%s.html">%s%s</a>' % (url, prv["id"], icon("left"), prv["title"]) if prv else "",
            nx='<a class="btn" data-finish href="%s%s.html">%s%s</a>' % (url, nxt["id"], nxt["title"], icon("right")) if nxt else "")
        write("%s/%s.html" % (out, s["id"]), "%s%s.html" % (url, s["id"]), "%s, %s" % (s["title"], c["title"]), s["desc"] + ".",
              '''    <div class="wrap lesson">
      <div class="l-top">%s<div class="segs" role="img" aria-label="Stop %d of %d">%s</div>%s</div>
      <h1>%s</h1>
%s
      %s
    </div>''' % (crumbs((url, c["title"])), i + 1, n, segs, hop, s["title"], text, end),
              "c-lesson", ' data-course="%s" data-stop="%s"' % (c["slug"], s["id"]), js)


tiles_page("courses/index.html", "/courses/", "Courses", "Courses by Swarnendu Ghosh, taught in short illustrated lessons.",
           "Courses", "Learn in short, illustrated lessons, with exercises you can check yourself.",
           [tile("Programming", "programming", "/courses/programming/", "1 course open"), tile("Machine Learning", "ml"), tile("Deep Learning", "dl")])
tiles_page("courses/programming/index.html", "/courses/programming/", "Programming courses", "Programming courses by Swarnendu Ghosh.",
           "Programming", "Start with how a computer works, then learn to write code of your own.",
           [tile("Programming Basics", "basics", "/courses/programming/basics/", "Chapter 1 is open"), tile("Python Fundamentals", "pyfun"), tile("Python Advanced", "pyadv")],
           crumbs(("/courses/", "Courses")))
course("programming-basics")
