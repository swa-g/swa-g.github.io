/* Course pages: the road, saved progress (this browser only) and the interactive parts of the lessons. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var body = document.body, course = body.getAttribute("data-course"), stop = body.getAttribute("data-stop");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Light Mode and Deep Mode ---------- */
  var root = document.documentElement, C = window.COURSE || { url: "", stops: [] };
  function deep() { return root.getAttribute("data-mode") === "deep"; }
  function counts(x) { return deep() || !x[3]; }                       /* does this stop belong to the chosen mode? */
  var onMode = [], ready = false;
  function setMode(m, quiet) {
    root.setAttribute("data-mode", m); if (!quiet) try { localStorage.setItem("courseMode", m); } catch (e) {}
    $$("[data-mode-set]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode-set") === m)); });
    $$("details.deep").forEach(function (d) { d.open = m === "deep"; }); onMode.forEach(function (f) { f(); });
  }
  $$("[data-mode-set]").forEach(function (b) { b.addEventListener("click", function () { setMode(b.getAttribute("data-mode-set")); }); });

  /* C or Python: some courses show their code in both */
  function setCode(g, quiet) {
    root.setAttribute("data-code", g); if (!quiet) try { localStorage.setItem("courseCode", g); } catch (e) {}
    $$("[data-code-set]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-code-set") === g)); });
  }
  $$("[data-code-set]").forEach(function (b) { b.addEventListener("click", function () { var box = b.closest(".l-c, .l-py"), y = b.getBoundingClientRect().top, g = b.getAttribute("data-code-set"); setCode(g); if (box) { var o = (box.classList.contains("l-c") ? box.nextElementSibling : box.previousElementSibling), t = box.getBoundingClientRect().height ? b : o && o.querySelector('[data-code-set="' + g + '"]'); if (t) b = t; } scrollBy({ top: b.getBoundingClientRect().top - y, behavior: "instant" }); b.focus({ preventScroll: true }); }); });
  setCode(root.getAttribute("data-code") || "c", true);

  /* ---------- Progress ---------- */
  var was = window.COURSE && window.COURSE.was;      // a renamed course: take over what was saved under its old name
  if (was) try {
    Object.keys(localStorage).forEach(function (k) {
      var m = k.match(/^(course|code):([^:]+)(.*)$/); if (!m || m[2] !== was) return;
      var n = m[1] + ":" + course + m[3]; if (localStorage.getItem(n) === null) localStorage.setItem(n, localStorage.getItem(k)); localStorage.removeItem(k);
    });
  } catch (e) {}
  var KEY = "course:" + course, state = { done: [], car: "" };
  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && Array.isArray(saved.done)) state = { done: saved.done, car: saved.car || "" }; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function isDone(id) { return state.done.indexOf(id) >= 0; }
  function finish(id) { if (!isDone(id)) { state.done.push(id); save(); } }
  function nextStop() { var l = C.stops.filter(counts); for (var i = 0; i < l.length; i++) if (!isDone(l[i][0])) return l[i]; return null; }

  /* ---------- The road of one chapter ---------- */
  var CAR = '<svg viewBox="0 0 54 30"><path class="beam" d="M50 8 104-6v42L50 22z" fill="url(#beam)"/><defs><linearGradient id="beam"><stop offset="0" stop-color="#fff6c9" stop-opacity=".75"/><stop offset="1" stop-color="#fff6c9" stop-opacity="0"/></linearGradient></defs>' +
      '<g fill="#17191d"><rect x="9" y="1" width="10" height="28" rx="2"/><rect x="36" y="1" width="10" height="28" rx="2"/></g><rect x="2" y="3" width="50" height="24" rx="9" fill="#f7b91c"/><path d="M34 6.500c4 0 5 4 5 8.500s-1 8.500-5 8.500l-3-2.500V9z" fill="#22303d"/><path d="M13 7.500c-2.500 0-3 3.500-3 7.500s.5 7.500 3 7.500l3-2V9.500z" fill="#22303d"/><rect x="16" y="8.500" width="15" height="13" rx="2.500" fill="#ffd45c"/><path d="M49 7v4M49 19v4" stroke="#fffbe0" stroke-width="3" stroke-linecap="round"/><path d="M4 8v3M4 19v3" stroke="#d5341f" stroke-width="2.500" stroke-linecap="round"/></svg>';
  function makeRoad(sec) {
    var road = $(".road", sec), svg = $(".tarmac", road), car = $(".car", road), all = $$(".road li", sec), items = [], lens = [], line = null, R = { sec: sec }; car.innerHTML = CAR.replace(/beam"/g, "beam" + sec.getAttribute("data-ch") + '"').replace("#beam", "#beam" + sec.getAttribute("data-ch")).replace('class="beam' + sec.getAttribute("data-ch"), 'class="beam');
    function place(at) { var p = line.getPointAtLength(at), a = line.getPointAtLength(Math.max(0, at - 2)), b = line.getPointAtLength(at + 2); car.style.transform = "translate(" + p.x + "px," + p.y + "px) rotate(" + Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + "deg)"; }
    function at(id) { for (var i = 0; i < items.length; i++) if (items[i].getAttribute("data-stop") === id) return i; return id === "end" ? items.length : -1; }
    R.draw = function () {
      items = all.filter(function (li) { return deep() || !li.classList.contains("opt"); }); items.forEach(function (li, i) { li.classList.toggle("rt", i % 2 === 1); li.classList.toggle("last", i === items.length - 1); });
      if (!road.offsetParent) return; var H = road.getBoundingClientRect().height, pts = items.map(function (li) { var n = $(".node", li), y = 0, x = 0, e = n; while (e && e !== road) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x + n.offsetWidth / 2, y: y + n.offsetHeight / 2 }; });
      var d = "M" + pts[0].x + " 0L" + pts[0].x + " " + pts[0].y, probe = document.createElementNS("http://www.w3.org/2000/svg", "path"); lens = [];
      pts.forEach(function (p, i) { if (i) { var o = pts[i - 1], m = (p.y - o.y) * .62; d += "C" + o.x + " " + (o.y + m) + " " + p.x + " " + (p.y - m) + " " + p.x + " " + p.y; } probe.setAttribute("d", d); lens.push(probe.getTotalLength() - 74); });   /* the car waits just before the stop */
      d += "L" + pts[pts.length - 1].x + " " + H; probe.setAttribute("d", d); lens.push(probe.getTotalLength() - 32);
      svg.innerHTML = '<path class="r" d="' + d + '"/><path class="l" d="' + d + '"/>'; line = $(".l", svg);
    };
    R.paint = function (nx) {
      var c = 0; items.forEach(function (li) { var id = li.getAttribute("data-stop"), ok = isDone(id), now = nx && nx[0] === id; if (ok) c++; li.classList.toggle("done", ok); li.classList.toggle("now", !!now); $(".st", li).textContent = ok ? "Done" : now ? (state.done.length ? "Next stop" : "Start here") : ""; });
      $$(".deeper li", sec).forEach(function (li) { li.classList.toggle("done", isDone(li.getAttribute("data-stop"))); });
      $(".bar i", sec).style.width = c / items.length * 100 + "%"; $(".cnt", sec).textContent = c === items.length ? "Complete" : c + " of " + items.length + " stops"; sec.classList.toggle("full", c === items.length);
      R.here = nx && at(nx[0]) >= 0; car.hidden = !R.here; if (R.here && line) place(lens[at(nx[0])]);
    };
    R.drive = function (from, to) {
      var A = lens[at(from)], B = lens[at(to)]; if (A == null || B == null || calm) return; place(A); items[at(to)].scrollIntoView({ block: "center", behavior: "smooth" });
      var t0 = null, T = Math.min(3200, 900 + Math.abs(B - A) * 4), go = function (t) { if (t0 === null) t0 = t; var k = Math.min(1, (t - t0) / T), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; place(A + (B - A) * e); if (k < 1) requestAnimationFrame(go); }; setTimeout(function () { requestAnimationFrame(go); }, 450);
    };
    R.open = function (on) { sec.classList.toggle("open", on); $(".chap", sec).setAttribute("aria-expanded", String(on)); if (on) { R.draw(); R.paint(nextStop()); } };
    $(".chap", sec).addEventListener("click", function () { R.open(!sec.classList.contains("open")); });
    return R;
  }
  var roads = $$(".chapter").map(makeRoad);
  if (roads.length) {
    var all = function () { var n = nextStop(); roads.forEach(function (r) { r.draw(); r.paint(n); }); $(".reset").hidden = !state.done.length; };
    var nx = nextStop(), home = nx ? nx[2] : 1; roads.forEach(function (r) { r.open(+r.sec.getAttribute("data-ch") === home); }); all();
    if (nx && state.car && state.car !== nx[0]) { var was = state.car; roads.forEach(function (r) { if (r.here) r.drive(was, nx[0]); }); if (C.stops.some(function (x) { return x[0] === was && x[2] !== nx[2]; }) && !calm) roads[nx[2] - 1].sec.scrollIntoView({ block: "start", behavior: "smooth" }); }
    else if (nx && nx[2] > 1) roads[nx[2] - 1].sec.scrollIntoView({ block: "start" });
    state.car = nx ? nx[0] : ""; if (state.done.length) save();
    onMode.push(function () { if (ready) all(); }); window.addEventListener("resize", all); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { var n = nextStop(); roads.forEach(function (r) { r.draw(); }); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); });
    $(".reset").addEventListener("click", function () { state = { done: [], car: "" }; save(); roads.forEach(function (r, i) { r.open(i === 0); }); all(); window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); });
  }

  /* ---------- Lesson pages ---------- */
  $$(".segs i").forEach(function (s) { if (isDone(s.getAttribute("data-stop"))) s.classList.add("done"); });
  if (stop) {
    onMode.push(function () {
      var i = C.stops.findIndex(function (x) { return x[0] === stop; }), p = null, n = null, k;
      for (k = i - 1; k >= 0 && !p; k--) if (counts(C.stops[k])) p = C.stops[k]; for (k = i + 1; k < C.stops.length && !n; k++) if (counts(C.stops[k])) n = C.stops[k];
      $$("[data-go]").forEach(function (a) { var w = a.getAttribute("data-go"), x = w === "prev" ? p : n, t = $("span", a), word = w === "prev" ? "Previous: " : "Next: "; a.href = x ? C.url + x[0] + ".html" : C.url; if (t) { a.hidden = !x; t.textContent = x ? x[1] : ""; } else { a.classList.toggle("off", !x); if (x) { a.setAttribute("aria-label", word + x[1]); a.title = word + x[1]; } } });
    });
    if (!$(".quiz")) $$("[data-finish]").forEach(function (a) { a.addEventListener("click", function () { finish(stop); }); });
    else { var fb = $(".finish .primary"); if (fb) fb.textContent = "Back to the road"; }
  }
  setMode(deep() ? "deep" : "light", true); ready = true;

  function outs(w) { var o = {}; $$("[data-o]", w).forEach(function (e) { o[e.getAttribute("data-o")] = e; }); return o; }
  function choose(w, fn) {
    var bs = $$("button[data-k]", w);
    bs.forEach(function (b) { b.addEventListener("click", function () { bs.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); fn(b.getAttribute("data-k")); }); });
  }
  var pad = function (n, w) { n = n.toString(2); while (n.length < w) n = "0" + n; return n; };

  var W = {
    machine: function (w) {
      var o = outs(w), flow = $(".flow", w), D = {
        calc: ["You press 2 + 3 =", "Keeps 2, + and 3", "Adds 2 and 3", "The screen shows 5"],
        wash: ["You choose 40 °C; a sensor measures the water", "Keeps the 40 °C setting", "Compares the water with 40 °C", "Switches the heater on or off"],
        phone: ["Light falls on the sensor", "Keeps millions of colour values", "Brightens and sharpens them", "The photo appears on the screen"] };
      choose(w, function (k) { D[k].forEach(function (t, i) { o[i].textContent = t; }); flow.classList.remove("run"); void flow.offsetWidth; flow.classList.add("run"); });
    },
    bits: function (w) {
      var o = outs(w), row = $(".bits", w), v = 65, btns = [];
      for (var p = 7; p >= 0; p--) (function (val) {
        var b = el("button"); b.type = "button";
        b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round" aria-hidden="true"><path d="M8.500 14.500a6 6 0 1 1 7 0c-.6.5-.9 1.200-.9 2H9.400c0-.8-.3-1.500-.9-2zM9.500 19.500h5M10.500 22h3"/></svg><b></b>';
        b.appendChild(el("small", "", val)); b.addEventListener("click", function () { v ^= val; show(); }); row.appendChild(b); btns.push([b, val]);
      })(1 << p);
      function show() {
        var on = [];
        btns.forEach(function (x) { var y = !!(v & x[1]); if (y) on.push(x[1]); x[0].setAttribute("aria-pressed", String(y)); x[0].setAttribute("aria-label", "Switch worth " + x[1]); $("b", x[0]).textContent = y ? 1 : 0; });
        o.sum.textContent = on.length ? on.join(" + ") : "Nothing is on"; o.num.textContent = v;
        o.chr.textContent = v === 32 ? "space" : v > 32 && v < 127 ? String.fromCharCode(v) : "–";
      }
      $$("[data-set]", w).forEach(function (b) { b.addEventListener("click", function () { v = +b.getAttribute("data-set"); show(); }); });
      show();
    },
    board: function (w) {
      var o = outs(w), D = {
        cpu: ["Processor (CPU)", "Does the actual work. It follows instructions one after another: add, compare, copy, jump. It has almost no space of its own.", "The cook, who does one small task after another, very fast."],
        ram: ["Memory (RAM)", "Holds the programs and files you're using right now, so that the processor can reach them quickly. It's emptied when the power goes off.", "The counter, where ingredients in use are laid out. It's cleared every night."],
        ssd: ["Storage (SSD or hard disk)", "Keeps your files and programs even when the power is off. It has far more space than memory, but it's much slower.", "The pantry. It holds a lot, but you have to walk there."],
        io: ["Input and output", "Connects the computer to the world: keyboard, touch screen, microphone, camera, speakers and network.", "The door of the kitchen. Orders come in and dishes go out."] };
      var show = function (k) { o.name.textContent = D[k][0]; o.job.textContent = D[k][1]; o.kit.textContent = D[k][2]; };
      choose(w, show); show("cpu");
    },
    cpu: function (w) {
      var o = outs(w), list = $(".cells", w), say = o.say, step = $('[data-a="step"]', w), back = $('[data-a="back"]', w), count = 0, cells = {}, P = ["LOAD 10", "ADD 11", "STORE 12", "STOP"], s, inp = {};
      [0, 1, 2, 3, null, 10, 11, 12].forEach(function (a) {
        if (a === null) { list.appendChild(el("li", "gap", "⋮")); return; }
        var li = el("li"), box = el("span"); li.appendChild(el("small", "", a)); li.appendChild(box); list.appendChild(li); cells[a] = li;
        if (a < 4) box.textContent = P[a];
        else if (a === 12) box.textContent = "0";
        else { var i = el("input"); i.type = "number"; i.min = 0; i.max = 999; i.value = a === 10 ? 5 : 7; i.setAttribute("aria-label", "Number in box " + a); i.addEventListener("input", reset); box.appendChild(i); inp[a] = i; }
      });
      function val(a) { return a === 12 ? s.r : Math.round(+inp[a].value) || 0; }
      function mark(phase, ip, hit) {
        Object.keys(cells).forEach(function (a) { cells[a].className = +a === hit ? "hit" : +a === ip ? "ip" : ""; });
        $$(".phases span", w).forEach(function (p, i) { p.classList.toggle("on", i === phase); });
        o.pc.textContent = s.pc; o.ir.textContent = s.ir || "–"; o.acc.textContent = s.acc; $("span", cells[12]).textContent = s.r;
      }
      function reset() { s = { pc: 0, ir: "", acc: 0, r: 0, ph: 0, cur: 0 }; count = 0; back.disabled = true; step.disabled = false; mark(-1, 0, -1); say.textContent = "Ready. The program counter points to box 0, where the program starts."; }
      function go() {
        count++; back.disabled = false;
        var a = +s.ir.split(" ")[1], op = s.ir.split(" ")[0];
        if (s.ph === 0) { s.cur = s.pc; s.ir = P[s.pc]; s.pc++; mark(0, -1, s.cur); say.textContent = "Fetch: copy the instruction from box " + s.cur + " into the processor. The program counter moves on to " + s.pc + "."; s.ph = 1; return; }
        if (s.ph === 1) { mark(1, s.cur, -1); say.textContent = "Decode: " + { LOAD: "LOAD means “copy a number from memory”. The number is in box " + a + ".", ADD: "ADD means “add a number from memory”. The number is in box " + a + ".", STORE: "STORE means “copy the accumulator to memory”. It goes to box " + a + ".", STOP: "STOP means the program is finished." }[op]; s.ph = 2; return; }
        if (op === "LOAD") { s.acc = val(a); say.textContent = "Execute: the accumulator now holds " + s.acc + "."; }
        if (op === "ADD") { var b = s.acc; s.acc += val(a); say.textContent = "Execute: " + b + " + " + val(a) + " = " + s.acc + ". The accumulator now holds " + s.acc + "."; }
        if (op === "STORE") { s.r = s.acc; say.textContent = "Execute: box " + a + " now holds " + s.r + "."; }
        if (op === "STOP") { say.textContent = "Execute: the machine stops. The answer, " + s.r + ", is in box 12."; step.disabled = true; }
        mark(2, s.cur, op === "STOP" ? -1 : a); s.ph = 0;
      }
      step.addEventListener("click", go);
      back.addEventListener("click", function () { var n = count - 1; reset(); while (n-- > 0) go(); });   /* replay, one step shorter */
      $('[data-a="reset"]', w).addEventListener("click", reset); reset();
    },
    encode: function (w) {
      var o = outs(w), r = $("input", w), op = "LOAD", C = { LOAD: 1, ADD: 2, STORE: 3, STOP: 15 };
      function show() {
        var stopOp = op === "STOP", n = stopOp ? 0 : +r.value; r.disabled = stopOp;
        o.n.textContent = stopOp ? "–" : n; o.op.textContent = pad(C[op], 4); o.opl.textContent = "means " + op; o.ad.textContent = pad(n, 4); o.adl.textContent = stopOp ? "no box needed" : "means box " + n;
      }
      choose(w, function (k) { op = k; show(); }); r.addEventListener("input", show); show();
    },
    translate: function (w) {
      var box = $("input", w), step = $('[data-a="step"]', w), back = $('[data-a="back"]', w), n, seq, out = ["Hello", "5", "Bye"];
      function src() { return ['print("Hello")', "print(2 + 3)", box.checked ? 'prnt("Bye")' : 'print("Bye")']; }
      var S = { c: $('[data-side="c"]', w), i: $('[data-side="i"]', w) };
      function reset() {
        n = 0; back.disabled = true; step.disabled = false;
        ["c", "i"].forEach(function (k) {
          var ol = $(".code", S[k]); ol.textContent = ""; src().forEach(function (t) { var li = el("li", "", t); li.appendChild(el("small")); ol.appendChild(li); });
          $(".out", S[k]).textContent = "";
        });
        $('[data-o="file"]', S.c).textContent = "not made yet";
        $(".say", S.c).textContent = "Ready to read the whole program."; $(".say", S.i).textContent = "Ready to read line 1.";
        var bad = box.checked;
        /* each entry: [line, badge, output, message, file] */
        seq = {
          c: [[0, "translated", "", "Line 1 is fine. Nothing runs yet."], [1, "translated", "", "Line 2 is fine. Nothing runs yet."]].concat(bad ?
            [[2, "mistake", "", "Line 3 has an unknown word, prnt. No program is made, so nothing can run.", "not made"]] :
            [[2, "translated", "", "Line 3 is fine. The program file is ready.", "ready"], [-1, "", "Hello\n5\nBye", "The finished program runs from start to end. You can run it again without translating."]]),
          i: [[0, "done", "Hello", "Line 1: translated and run at once."], [1, "done", "5", "Line 2: translated and run at once."], bad ?
            [2, "mistake", "", "Line 3 has an unknown word, prnt. It stops here, after two lines have already run."] :
            [2, "done", "Bye", "Line 3: translated and run at once. The program is finished."]] };
      }
      function apply(k) {
        var e = seq[k][n], ls = $$(".code li", S[k]); ls.forEach(function (l) { l.classList.remove("hit"); });
        if (!e) return;
        if (e[0] >= 0) { ls[e[0]].classList.add(e[1] === "mistake" ? "err" : "hit"); $("small", ls[e[0]]).textContent = e[1]; }
        if (e[2]) { var p = $(".out", S[k]); p.textContent += (p.textContent ? "\n" : "") + e[2]; }
        $(".say", S[k]).textContent = e[3]; if (e[4]) $('[data-o="file"]', S[k]).textContent = e[4];
      }
      function go() { apply("c"); apply("i"); n++; back.disabled = false; if (n >= Math.max(seq.c.length, seq.i.length)) step.disabled = true; }
      step.addEventListener("click", go);
      back.addEventListener("click", function () { var k = n - 1; reset(); while (k-- > 0) go(); });
      $('[data-a="reset"]', w).addEventListener("click", reset); box.addEventListener("change", reset); reset();
    },
    quiz: function (w) {
      /* [question, options, index of the right one, why, only in Deep Mode] */
      var ALL = JSON.parse($("script", w).textContent), Q = ALL, right, answered, host = w.appendChild(el("div")), ch = (C.stops.filter(function (x) { return x[0] === stop; })[0] || [0, 0, 1])[2]; w = host;
      function start() {
        Q = ALL.filter(function (q) { return deep() || !q[4]; }); right = 0; answered = 0; w.textContent = "";
        Q.forEach(function (q, qi) {
          var d = el("div", "q"), opts = el("div", "opts"); var h = el("h2"); h.innerHTML = qi + 1 + ". " + q[0]; d.appendChild(h); d.appendChild(opts);
          var why = el("p", "why"); why.setAttribute("aria-live", "polite");
          q[1].forEach(function (t, i) {
            var b = el("button"); b.innerHTML = t; b.type = "button";
            b.addEventListener("click", function () {
              var ok = i === q[2]; $$("button", opts).forEach(function (x, j) { x.disabled = true; if (j === q[2]) x.classList.add("right"); });
              if (!ok) { b.classList.add("wrong"); why.classList.add("no"); }
              why.appendChild(el("b", "", ok ? "Correct. " : "Not quite. ")); var z = el("span"); z.innerHTML = q[3]; why.appendChild(z); d.appendChild(why);
              if (ok) right++; if (++answered === Q.length) end();
            });
            opts.appendChild(b);
          });
          w.appendChild(d);
        });
      }
      function end() {
        var need = Math.ceil(Q.length * .75), pass = right >= need, s = el("div", "score"); s.setAttribute("role", "status");
        s.appendChild(el("h2", "", right + " of " + Q.length + " correct"));
        s.appendChild(el("p", "", pass ? "You've passed this checkpoint. Chapter " + ch + " is behind you." : "You need " + need + " to complete the chapter. Read the explanations above, then try again."));
        var c = el("div", "chips"), b = el("button", pass ? "" : "go", "Try again"); b.type = "button"; b.addEventListener("click", function () { start(); window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); }); c.appendChild(b); s.appendChild(c); w.appendChild(s);
        if (pass) finish(stop);
      }
      start(); onMode.push(start);
    }
  };
  var X = window.CourseWidgets || {};
  $$("[data-widget]").forEach(function (w) { var n = w.getAttribute("data-widget"); (W[n] || X[n])(w); });

  /* ---------- Quick checks between the paragraphs ---------- */
  $$(".check").forEach(function (c) {
    var bs = $$("button", c), a = +c.getAttribute("data-a"), why = $(".why", c);
    bs.forEach(function (b, i) { b.addEventListener("click", function () {
      var ok = i === a; b.classList.add(ok ? "right" : "wrong");
      if (!ok) { b.disabled = true; why.hidden = false; why.className = "why no"; if (!why.t) why.t = why.innerHTML; why.innerHTML = "<b>Not quite.</b> Try another answer."; return; }
      bs.forEach(function (x) { x.disabled = true; }); var t = why.t || why.innerHTML; why.hidden = false; why.className = "why"; why.textContent = ""; why.appendChild(el("b", "", "Correct. ")); var z = el("span"); z.innerHTML = t; why.appendChild(z);
    }); });
  });
})();
