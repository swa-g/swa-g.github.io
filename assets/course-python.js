/* Python in the lessons: editor, run, step through, check, and the car on its map.
   The code runs in the student's own browser (py-worker.js); nothing is sent anywhere. */
(function () {
  "use strict";
  var U = window.CourseWidgets._ui, el = U.el, add = U.add, btn = U.btn, esc = U.esc;
  var $ = function (s, r) { return r.querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call(r.querySelectorAll(s)); };
  var me = document.currentScript, V = (me.src.split("?")[1] || ""), course = document.body.getAttribute("data-course"), SET = (window.COURSE && window.COURSE.py) || {};

  /* ---------- One Python worker for the page. A program that runs too long is stopped with it. ---------- */
  var Py = { w: null, ready: false, wait: {}, n: 0 };
  Py.start = function () {
    if (Py.w) return; Py.ready = false; Py.w = new Worker("/assets/py-worker.js" + (V ? "?" + V : ""), { type: "module" });
    Py.w.onmessage = function (e) { var d = e.data; if (d.ready) { Py.ready = true; return; } if (d.go) { if (Py.wait[d.id]) Py.wait[d.id].clock(); return; } if (d.note) { if (Py.wait[d.id] && Py.wait[d.id].note) Py.wait[d.id].note(d.note); return; } if (d.fail && d.id == null) return Py.broken(d.fail); var j = Py.wait[d.id]; if (!j) return; delete Py.wait[d.id]; clearTimeout(j.t); j.done(d.res || { broken: d.fail }); };
    Py.w.onerror = function (e) { Py.broken(e.message || "Python could not start."); };
  };
  Py.broken = function (m) { var q = Py.wait; Py.wait = {}; if (Py.w) Py.w.terminate(); Py.w = null; Object.keys(q).forEach(function (k) { clearTimeout(q[k].t); q[k].done({ broken: m }); }); };
  Py.stop = function (why) { var q = Py.wait; Py.wait = {}; if (Py.w) Py.w.terminate(); Py.w = null; Object.keys(q).forEach(function (k) { clearTimeout(q[k].t); q[k].done({ out: "", halt: why }); }); };
  Py.call = function (m, done, note) {
    m.limit = SET.limit; Py.start(); var id = ++Py.n, j = { done: done, note: note, clock: function () { j.t = setTimeout(function () { Py.stop("It was still running after 10 seconds, so I stopped it. Either a loop never ends, or the method is too slow for this much data."); }, 10000); } };
    Py.wait[id] = j; Py.w.postMessage({ id: id, msg: JSON.stringify(m) });
  };

  /* ---------- Colours for code ---------- */
  var KEY = /^(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|not|or|pass|raise|return|try|while|with|yield)$/;
  function paint(s) {
    return s.replace(/(#[^\n]*)|(f?"(?:\\.|[^"\\\n])*"?|f?'(?:\\.|[^'\\\n])*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)|([&<>])/g, function (m, c, q, n, w, x) { return c ? "<i class='c'>" + esc(c) + "</i>" : q ? "<i class='s'>" + esc(q) + "</i>" : n ? "<i class='n'>" + n + "</i>" : w ? (KEY.test(w) ? "<i class='k'>" + w + "</i>" : w) : esc(x); });
  }
  $$("pre.pycode:not(.plain)", document).forEach(function (p) { p.innerHTML = paint(p.textContent); });

  /* ---------- Editor: a text box with a coloured copy behind it ---------- */
  function editor(code, key) {
    var box = el("div", "ed"), nums = el("div", "nums"), back = el("pre"), t = el("textarea"), first = code; nums.setAttribute("aria-hidden", "true"); back.setAttribute("aria-hidden", "true");
    try { var k = localStorage.getItem(key); if (k !== null) code = k; } catch (e) {}
    t.value = code; t.spellcheck = false; t.setAttribute("autocapitalize", "off"); t.setAttribute("autocomplete", "off"); t.setAttribute("autocorrect", "off"); t.setAttribute("aria-label", "Python code. Tab inserts spaces; press Escape, then Tab, to leave the editor."); t.wrap = "off";
    add(box, nums, add(el("div", "edin"), back, t));
    function draw(save) { var n = t.value.split("\n").length, s = ""; for (var i = 1; i <= n; i++) s += i + "\n"; nums.textContent = s; back.innerHTML = paint(t.value) + "\n"; t.style.height = back.style.height = ""; if (save) try { if (t.value === first) localStorage.removeItem(key); else localStorage.setItem(key, t.value); } catch (e) {} if (box.onedit) box.onedit(); }
    function put(s) { var a = t.selectionStart; if (!document.execCommand || !document.execCommand("insertText", false, s)) { t.setRangeText(s, a, t.selectionEnd, "end"); draw(true); } }
    var esc2 = false; t.addEventListener("input", function () { draw(true); });
    t.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { esc2 = true; return; }
      if (e.key === "Tab" && !esc2 && !e.shiftKey) { e.preventDefault(); var b = t.value.lastIndexOf("\n", t.selectionStart - 1) + 1, c = t.selectionStart - b; put("    ".slice(c % 4)); }
      else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (box.onrun) box.onrun(); }
      else if (e.key === "Enter") { var l = t.value.slice(t.value.lastIndexOf("\n", t.selectionStart - 1) + 1, t.selectionStart), ind = /^ */.exec(l)[0]; if (/:\s*(#.*)?$/.test(l)) ind += "    "; if (ind) { e.preventDefault(); put("\n" + ind); } }
      else if (e.key === "Backspace" && t.selectionStart === t.selectionEnd) { var m = t.value.slice(t.value.lastIndexOf("\n", t.selectionStart - 1) + 1, t.selectionStart); if (m && /^ +$/.test(m) && m.length % 4 === 0) { e.preventDefault(); t.setSelectionRange(t.selectionStart - 4, t.selectionStart); document.execCommand("delete"); } }
      esc2 = false;
    });
    t.addEventListener("scroll", function () { back.scrollLeft = t.scrollLeft; }); draw();
    box.get = function () { return t.value.replace(/\t/g, "    "); }; box.reset = function () { t.value = first; draw(true); }; box.changed = function () { return t.value !== first; };
    return box;
  }

  /* ---------- The car ---------- */
  var CAR = '<g fill="#17191d"><rect x="-18" y="-14" width="10" height="28" rx="2"/><rect x="9" y="-14" width="10" height="28" rx="2"/></g><rect x="-25" y="-12" width="50" height="24" rx="9" fill="#f7b91c"/><path d="M7 -8.500c4 0 5 4 5 8.500s-1 8.500-5 8.500l-3-2.500V-6z" fill="#22303d"/><path d="M-14 -7.500c-2.500 0-3 3.500-3 7.500s.5 7.500 3 7.500l3-2V-5.500z" fill="#22303d"/><rect x="-11" y="-6.500" width="15" height="13" rx="2.500" fill="#ffd45c"/><path d="M22 -8v4M22 4v4" stroke="#fffbe0" stroke-width="3" stroke-linecap="round"/>';
  function city(maps) {
    var box = el("div", "city"), pic = el("div", "map"), note = el("p", "say"), at = 0, timer = 0, S = 60; box.at = function () { return at; };
    if (maps.length > 1) box.appendChild(U.options(maps.map(function (_, i) { return "Map " + (i + 1); }), 0, function (i) { at = i; show(); }, "Map")); add(box, pic, note); note.setAttribute("aria-live", "polite");
    function show() {
      clearTimeout(timer); var m = maps[at], h = m.length, w = m[0].length, s = "", x, y, st = null;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var c = m[y][x]; if (c === "#") s += "<rect class='bld' x='" + (x * S + 4) + "' y='" + (y * S + 4) + "' width='52' height='52' rx='9'/><path class='win' d='M" + (x * S + 17) + " " + (y * S + 20) + "h8M" + (x * S + 35) + " " + (y * S + 20) + "h8M" + (x * S + 17) + " " + (y * S + 38) + "h8M" + (x * S + 35) + " " + (y * S + 38) + "h8'/>"; else s += "<rect class='str' x='" + x * S + "' y='" + y * S + "' width='60' height='60'/>"; if (c === "G") s += "<g class='goal'><circle cx='" + (x * S + 30) + "' cy='" + (y * S + 30) + "' r='21'/><path d='M" + (x * S + 24) + " " + (y * S + 43) + "v-26l16 6-16 7'/></g>"; if ("S^>v<".indexOf(c) >= 0) st = [y, x, { S: 1, "^": 0, ">": 1, v: 2, "<": 3 }[c], 0]; }
      pic.innerHTML = "<svg viewBox='0 0 " + w * S + " " + h * S + "' style='max-width:" + w * 62 + "px' role='img' aria-label='City map with " + w + " by " + h + " squares'>" + s + "<polyline class='trail'/><g class='auto'>" + CAR + "</g></svg>"; put(st, 0); note.textContent = ""; box.turn = st ? st[2] * 90 - 90 : 0;
    }
    function put(p, deg) { var g = $(".auto", pic); if (p && g) g.style.transform = "translate(" + (p[1] * S + 30) + "px," + (p[0] * S + 30) + "px) rotate(" + (deg == null ? p[2] * 90 - 90 : deg || p[2] * 90 - 90) + "deg)"; }
    box.play = function (car, err) {
      show(); var L = car.log, i = 0, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, T = calm ? 0 : Math.max(45, Math.min(330, 9000 / L.length)), trail = [], turn = L[0][2] * 90 - 90, g = $(".auto", pic), line = $(".trail", pic); g.style.transitionDuration = T + "ms";
      (function next() {
        var p = L[i], want = p[2] * 90 - 90, d = ((want - turn) % 360 + 540) % 360 - 180; turn += d; put(p, turn || 360); trail.push((p[1] * S + 30) + "," + (p[0] * S + 30)); line.setAttribute("points", trail.join(" ")); g.classList.toggle("crash", !!p[3]);
        if (++i < L.length) timer = setTimeout(next, T); else note.textContent = p[3] ? "Crash! The car hit a building or left the map." : car.goal ? "The car reached the goal in " + (L.length - 1) + " moves and turns." : err ? "" : "The car stopped before it reached the goal.";
      })();
    };
    show(); return box;
  }

  /* ---------- Step viewer ---------- */
  function value(v, same) {
    if (v.k === "v" || v.k === "f") return "<span class='v" + (v.k === "f" ? " f" : "") + "'>" + esc(v.v) + "</span>";
    var tag = same[v.id] ? "<em class='same'>" + same[v.id] + "</em>" : "";
    if (v.k === "dict") return tag + "<span class='dict'>" + (v.v.map(function (p) { return "<span><small>" + esc(p[0]) + "</small>" + value(p[1], same) + "</span>"; }).join("") || "<small>empty</small>") + (v.more ? "<small>+ " + v.more + "</small>" : "") + "</span>";
    if (v.k === "obj") return tag + "<span class='objv'><b>" + esc(v.c) + "</b>" + v.v.map(function (p) { return "<span><small>" + esc(p[0]) + "</small>" + value(p[1], same) + "</span>"; }).join("") + "</span>";
    if (v.k === "set") return tag + "<span class='lst setv'>" + (v.v.map(function (x) { return "<span>" + value(x, same) + "</span>"; }).join("") || "<small>empty set</small>") + (v.more ? "<small>+ " + v.more + "</small>" : "") + "</span>";
    return tag + "<span class='lst" + (v.k === "tuple" ? " tup" : "") + "'>" + (v.v.map(function (x, i) { return "<span>" + value(x, same) + "<small>" + i + "</small></span>"; }).join("") || "<small>empty</small>") + (v.more ? "<small>+ " + v.more + "</small>" : "") + "</span>";
  }
  function viewer(src, r) {
    var box = el("div", "trace"), code = el("ol", "code num src"), fr = el("div", "frames"), out = el("pre", "out"), s = U.say(), steps = r.steps; src.replace(/\s+$/, "").split("\n").forEach(function (l) { var li = el("li"); li.innerHTML = "<span>" + (paint(l) || " ") + "</span>"; code.appendChild(li); });
    add(box, s, add(el("div", "two tight"), code, add(el("div"), fr, el("small", "lbl", "Output"), out)));
    var lastErr = r.err || (r.halt ? { msg: r.halt } : null); if (lastErr) steps.push({ e: "err", l: lastErr.line || (steps.length ? steps[steps.length - 1].l : 1), f: steps.length ? steps[steps.length - 1].f : [], o: 1e9 });
    var P = U.player(box, function (x, i) {
      if (!x) { s.textContent = "Nothing ran."; return; } $$("li", code).forEach(function (l, j) { l.classList.toggle("hit", j === x.l - 1); l.classList.toggle("err", x.e === "err" && j === x.l - 1); }); var hit = $("li.hit", code); if (hit && code.scrollHeight > code.clientHeight) code.scrollTop = hit.offsetTop - code.offsetTop - 90;
      var ids = {}, same = {}, n = 0; x.f.forEach(function (f) { f.v.forEach(function (p) { if (p[1].id) (ids[p[1].id] = ids[p[1].id] || []).push(p[0]); }); }); Object.keys(ids).forEach(function (k) { if (ids[k].length > 1) same[k] = "same object: " + ids[k].join(", "); });
      var prev = i ? steps[i - 1].f : []; fr.innerHTML = x.f.map(function (f, d) { var old = {}; if (prev[d] && prev[d].n === f.n) prev[d].v.forEach(function (p) { old[p[0]] = JSON.stringify(p[1]); }); return "<div class='frame" + (d === x.f.length - 1 ? " top" : "") + "'><b>" + esc(f.n === "Program" ? "Program" : f.n + "()") + "</b>" + (f.v.filter(function (p) { return p[1].k !== "f"; }).map(function (p) { n++; return "<div class='var" + (old[p[0]] !== JSON.stringify(p[1]) ? " new" : "") + "'><code>" + esc(p[0]) + "</code><div>" + value(p[1], same) + "</div></div>"; }).join("") || "<small>no variables yet</small>") + "</div>"; }).join("");
      out.textContent = r.out.slice(0, x.o); var top = x.f[x.f.length - 1];
      s.textContent = x.e === "line" ? "Line " + x.l + " runs next." : x.e === "call" ? top.n + "() is called" + (top.v.length ? " with " + top.v.map(function (p) { return p[0] + " = " + (p[1].v && p[1].k === "v" ? p[1].v : p[1].k === "obj" ? "the " + p[1].c : "a " + p[1].k); }).join(", ") : "") + "." : x.e === "return" ? top.n + "() returns " + x.r + "." : x.e === "err" ? (lastErr.type ? lastErr.type + ": " : "") + lastErr.msg : "The program has ended.";
    }, 800); P.load(steps.length ? steps : [null]); return box;
  }

  /* ---------- A block with code ---------- */
  function trouble(e) { return "<div class='oops'><b>" + esc(e.type) + (e.line ? " on line " + e.line : "") + "</b><code>" + esc(e.msg) + "</code>" + (e.help ? "<p>" + esc(e.help) + "</p>" : "") + "</div>"; }
  $$(".py", document).forEach(function (box) {
    var d = JSON.parse($("script", box).textContent), key = "code:" + course + ":" + box.getAttribute("data-key"), ed = editor(d.code, key), res = el("div", "pyres"), map = d.maps ? city(d.maps) : null, seed = 1, inputs = [], busy = false;
    var run = btn(d.pytest ? "Run the tests" : "Run", function () { begin("run"); }, "go"), step = btn("Step through", function () { begin("trace"); }), chk = d.tests ? btn("Check", check, "go") : null, rs = btn("Reset", function () { ed.reset(); res.textContent = ""; }, "quiet"), stop = btn("Stop", function () { Py.stop("You stopped the program."); });
    if (chk) run.className = ""; stop.hidden = true; var bar = U.chips(run, step); if (chk) bar.appendChild(chk); add(bar, stop, rs); res.setAttribute("aria-live", "polite");
    ed.onedit = function () { rs.hidden = !ed.changed(); }; ed.onedit(); ed.onrun = function () { chk ? check() : begin("run"); };
    var docs = null; if (d.files) { docs = el("div", "files"); Object.keys(d.files).forEach(function (n) { var x = el("details", "file"), t = el("summary", "", n); add(x, t, el("pre", "", d.files[n])); docs.appendChild(x); }); }
    if (SET.step === false || d.pytest) step.hidden = true; function note(t) { res.innerHTML = "<p class='say'>" + esc(t) + "</p>"; }
    add(box, docs, map, ed, bar, res);
    function work(on, text) { busy = on; [run, step, chk].forEach(function (b) { if (b) b.disabled = on; }); stop.hidden = !on; if (on && !Py.ready) { res.innerHTML = "<p class='say'>Starting Python. The first time takes a few seconds.</p>"; } else if (on && text) res.innerHTML = "<p class='say'>" + text + "</p>"; }
    function begin(kind) { if (busy) return; inputs = []; seed = 1 + Math.floor(Math.random() * 1e6); go(kind); }
    function go(kind) {
      var src = ed.get(); work(true); Py.call({ do: kind, src: src, inputs: inputs, seed: seed, pytest: d.pytest, files: d.files, car: d.maps, map: map ? map.at() : 0 }, function (r) {
        work(false); res.textContent = ""; if (r.broken) { res.innerHTML = "<p class='say'>Python could not start. Check your internet connection and reload the page.</p>"; return; }
        if (r.need !== null && r.need !== undefined) {
          var pre = el("pre", "out"), f = el("form", "ask"), i = el("input"), b = el("button", "", "Enter"); pre.textContent = r.out || ""; i.type = "text"; i.setAttribute("aria-label", r.need || "Your input"); i.placeholder = "Type here, then press Enter"; i.autocomplete = "off"; i.autocapitalize = "off"; b.type = "submit"; add(f, i, b); add(res, pre, f); i.focus({ preventScroll: true });
          f.addEventListener("submit", function (e) { e.preventDefault(); inputs.push(i.value); go(kind); }); return;
        }
        if (kind === "trace" && r.steps) { res.appendChild(viewer(src, r)); if (r.err) res.insertAdjacentHTML("beforeend", trouble(r.err)); }
        else { if (r.out || !(r.err || r.halt || map || (r.figs && r.figs.length) || (r.files && Object.keys(r.files).length))) { var o = el("pre", "out"); o.textContent = r.out || ""; if (!r.out) o.innerHTML = "<small>The program ran and printed nothing.</small>"; res.appendChild(o); } if (r.err) res.insertAdjacentHTML("beforeend", trouble(r.err)); if (r.halt) add(res, el("p", "say halt", r.halt)); (r.figs || []).forEach(function (f) { var i = el("img", "plot"); i.alt = "The plot made by this program"; i.src = "data:image/png;base64," + f; res.appendChild(i); }); Object.keys(r.files || {}).forEach(function (n) { var x = el("details", "file new"); x.open = true; add(x, el("summary", "", n + (d.files && d.files[n] != null ? " (changed)" : " (new file)")), el("pre", "", r.files[n])); res.appendChild(x); }); }
        if (map && r.car) map.play(r.car, r.err);
      }, note);
    }
    function check() {
      if (busy) return; work(true, "Checking…"); Py.call({ do: "check", src: ed.get(), tests: d.tests, seed: 7, files: d.files, car: d.maps }, function (r) {
        work(false); res.textContent = ""; if (r.broken) { res.innerHTML = "<p class='say'>Python could not start. Check your internet connection and reload the page.</p>"; return; } if (r.halt) { add(res, el("p", "say halt", r.halt)); return; }
        var ok = r.rows.every(function (x) { return x.ok; }), h = "<div class='verdict " + (ok ? "yes" : "no") + "'><b>" + (ok ? "Correct. Well done!" : "Not there yet.") + "</b><ul>"; r.rows.forEach(function (x) { h += "<li class='" + (x.ok ? "y" : "n") + "'>" + esc(x.t) + (x.halt ? "<p>" + esc(x.halt) + "</p>" : "") + (x.ok || x.got == null ? "" : "<p>It printed:</p><pre class='out'>" + esc(x.got || " ") + "</pre>" + (x.want ? "<p>It should print:</p><pre class='out'>" + esc(x.want) + "</pre>" : "")) + (x.err ? trouble(x.err) : "") + "</li>"; }); res.innerHTML = h + "</ul></div>";
        if (ok) { var s = box.closest(".ex"); if (s) s.classList.add("solved"); }
        if (map) Py.call({ do: "run", src: ed.get(), inputs: [], seed: 7, car: d.maps, map: map.at() }, function (q) { if (q.car) map.play(q.car, q.err); });
      }, note);
    }
  });

  /* ---------- Put the lines in order ---------- */
  $$(".order", document).forEach(function (box) {
    var good = JSON.parse($("script", box).textContent), list = el("ol", "code"), now = good.map(function (t, i) { return { t: t, i: i }; }), s = U.say();
    do { now.sort(function () { return Math.random() - .5; }); } while (good.length > 1 && now.every(function (x, i) { return good[i] === x.t; }));
    function show(f) { list.textContent = ""; now.forEach(function (x, i) { var li = el("li"), c = el("span"); c.innerHTML = paint(x.t); var u = btn("↑", function () { move(i, -1); }), d = btn("↓", function () { move(i, 1); }); u.setAttribute("aria-label", "Move line up"); d.setAttribute("aria-label", "Move line down"); u.disabled = !i; d.disabled = i === now.length - 1; add(li, c, add(el("div", "mv"), u, d)); list.appendChild(li); }); if (f) { var q = $$("button", list.children[f[0]])[f[1] < 0 ? 0 : 1]; (q.disabled ? $$("button", list.children[f[0]])[f[1] < 0 ? 1 : 0] : q).focus(); } }
    function move(i, d) { var x = now.splice(i, 1)[0]; now.splice(i + d, 0, x); s.textContent = ""; show([i + d, d]); }
    add(box, list, U.chips(btn("Check the order", function () { var w = now.findIndex(function (x, i) { return x.t !== good[i]; }); $$("li", list).forEach(function (l, i) { l.classList.toggle("err", i === w); }); s.textContent = w < 0 ? "Correct. The program works in this order." : "Not yet. The first " + (w === 1 ? "line is" : w + " lines are") + " fine, but the marked line doesn't belong there."; if (w === 0) s.textContent = "Not yet. The marked line can't come first."; }, "go")), s); show();
  });
})();
