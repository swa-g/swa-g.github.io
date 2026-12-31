/* Course pages: the road, saved progress (this browser only) and the interactive parts of the lessons. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var body = document.body, course = body.getAttribute("data-course"), stop = body.getAttribute("data-stop");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Progress ---------- */
  var KEY = "course:" + course, state = { done: [], at: 0 };
  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && Array.isArray(saved.done)) state = { done: saved.done, at: +saved.at || 0 }; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function isDone(id) { return state.done.indexOf(id) >= 0; }
  function finish(id) { if (!isDone(id)) { state.done.push(id); save(); } }

  /* ---------- The road ---------- */
  var road = $(".road");
  if (road) {
    var CAR = '<svg viewBox="0 0 54 30"><path class="beam" d="M50 8 104-6v42L50 22z" fill="url(#beam)"/><defs><linearGradient id="beam"><stop offset="0" stop-color="#fff6c9" stop-opacity=".75"/><stop offset="1" stop-color="#fff6c9" stop-opacity="0"/></linearGradient></defs>' +
      '<g fill="#17191d"><rect x="9" y="1" width="10" height="28" rx="2"/><rect x="36" y="1" width="10" height="28" rx="2"/></g><rect x="2" y="3" width="50" height="24" rx="9" fill="#f7b91c"/><path d="M34 6.500c4 0 5 4 5 8.500s-1 8.500-5 8.500l-3-2.500V9z" fill="#22303d"/><path d="M13 7.500c-2.500 0-3 3.500-3 7.500s.5 7.500 3 7.500l3-2V9.500z" fill="#22303d"/><rect x="16" y="8.500" width="15" height="13" rx="2.500" fill="#ffd45c"/><path d="M49 7v4M49 19v4" stroke="#fffbe0" stroke-width="3" stroke-linecap="round"/><path d="M4 8v3M4 19v3" stroke="#d5341f" stroke-width="2.500" stroke-linecap="round"/></svg>';
    var svg = $(".tarmac"), car = $(".car"), items = $$(".road li"), lens = [], line = null;
    car.innerHTML = CAR;
    var nowIndex = function () { for (var i = 0; i < items.length; i++) if (!isDone(items[i].getAttribute("data-stop"))) return i; return items.length; };
    var place = function (at) {
      var p = line.getPointAtLength(at), a = line.getPointAtLength(Math.max(0, at - 2)), b = line.getPointAtLength(at + 2);
      car.style.transform = "translate(" + p.x + "px," + p.y + "px) rotate(" + Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + "deg)";
    };
    var draw = function () {
      var box = road.getBoundingClientRect(), H = box.height;
      var pts = items.map(function (li) { var n = $(".node", li), y = 0, x = 0, e = n; while (e && e !== road) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x + n.offsetWidth / 2, y: y + n.offsetHeight / 2 }; });
      var d = "M" + pts[0].x + " 0L" + pts[0].x + " " + pts[0].y, probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
      lens = [];
      pts.forEach(function (p, i) {
        if (i) { var o = pts[i - 1], m = (p.y - o.y) * .62; d += "C" + o.x + " " + (o.y + m) + " " + p.x + " " + (p.y - m) + " " + p.x + " " + p.y; }
        probe.setAttribute("d", d); lens.push(probe.getTotalLength() - 74);          /* the car waits just before the stop */
      });
      d += "L" + pts[pts.length - 1].x + " " + H;
      probe.setAttribute("d", d); lens.push(probe.getTotalLength() - 32);
      svg.innerHTML = '<path class="r" d="' + d + '"/><path class="l" d="' + d + '"/>';
      line = $(".l", svg);
    };
    var paint = function () {
      var now = nowIndex(), n = items.length;
      items.forEach(function (li, i) {
        var ok = isDone(li.getAttribute("data-stop"));
        li.classList.toggle("done", ok); li.classList.toggle("now", i === now);
        $(".st", li).textContent = ok ? "Done" : i === now ? (state.done.length ? "Next stop" : "Start here") : "";
      });
      var c = items.filter(function (li) { return li.classList.contains("done"); }).length;
      $(".bar i").style.width = c / n * 100 + "%";
      $('[data-o="count"]').textContent = c === n ? "Chapter complete" : c + " of " + n + " stops";
      $(".reset").hidden = !c;
      return now;
    };
    draw();
    var now = paint(), from = Math.min(state.at, items.length);
    place(lens[from]);
    if (from !== now) {
      state.at = now; save();
      if (calm) place(lens[now]);
      else {
        if (items[Math.min(now, items.length - 1)].scrollIntoView) items[Math.min(now, items.length - 1)].scrollIntoView({ block: "center", behavior: "smooth" });
        var t0 = null, A = lens[from], B = lens[now], T = Math.min(3200, 900 + Math.abs(B - A) * 4);
        var drive = function (t) { if (t0 === null) t0 = t; var k = Math.min(1, (t - t0) / T), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; place(A + (B - A) * e); if (k < 1) requestAnimationFrame(drive); };
        setTimeout(function () { requestAnimationFrame(drive); }, 450);
      }
    }
    var again = function () { draw(); place(lens[nowIndex()]); };
    window.addEventListener("resize", again);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { var a = lens[0]; draw(); if (from === now) place(lens[now]); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); });
    $(".reset").addEventListener("click", function () { state = { done: [], at: 0 }; save(); paint(); place(lens[0]); window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); });
  }

  /* ---------- Lesson pages ---------- */
  $$(".segs i").forEach(function (s) { if (isDone(s.getAttribute("data-stop"))) s.classList.add("done"); });
  if (stop && stop !== "checkpoint") $$("[data-finish]").forEach(function (a) { a.addEventListener("click", function () { finish(stop); }); });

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
      /* [question, options, index of the right one, why] */
      var Q = [
        ["What does it mean that a computer stores its program?", ["The program is wired into the processor", "Instructions sit in memory, just like data", "Programs can't be changed", "Each program needs its own memory chip"], 1, "That's why loading different contents into memory makes the same machine do a different job."],
        ["A sorted list has 1,000 names. You look in the middle and drop half of it each time. How many looks do you need at most?", ["About 10", "About 100", "500", "1,000"], 0, "2 to the power 10 is 1,024, so after 10 looks nothing is left to search."],
        ["What is the binary number 1101 0110 in hexadecimal?", ["0x6D", "0xC6", "0x214", "0xD6"], 3, "1101 is 13, which is D, and 0110 is 6."],
        ["You add 100 and 50 in signed bytes. What does the machine give you?", ["150", "An error message", "−106", "127"], 2, "150 is above 127, so it wraps round: 150 − 256 = −106. No message appears."],
        ["Why is 0.1 + 0.2 == 0.3 false in most languages?", ["0.1 and 0.2 have no exact binary form, so they are rounded", "The processor is faulty", "The numbers are too small", "“==” works only for text"], 0, "Each number is rounded when it's stored, and the errors don't cancel out."],
        ["A text has 10 characters and takes 12 bytes in UTF-8. What must be true?", ["The file is damaged", "It contains two spaces", "At least one character is not in ASCII", "It was compressed"], 2, "ASCII characters take one byte each. The two extra bytes come from characters outside it."],
        ["In a full adder, all three inputs are 1. What are the outputs?", ["Sum 0, carry 1", "Sum 1, carry 0", "Sum 1, carry 1", "Sum 3, carry 0"], 2, "1 + 1 + 1 = 3, which is 11 in binary."],
        ["A cache hit takes 1 ns and a miss costs 100 ns more. The hit rate goes from 90% to 95%. What happens to the average time?", ["It falls by 5%", "It falls from 11 to 6 ns", "It falls from 90 to 95 ns", "It stays the same"], 1, "1 + 0.10 × 100 = 11 and 1 + 0.05 × 100 = 6. Halving the misses nearly halves the time."],
        ["Why is reading a large table row by row often faster than column by column?", ["Rows are shorter", "Columns need more additions", "The compiler skips empty rows", "Neighbours in a row share a block of memory"], 3, "One miss brings in a whole block. Going down a column uses only one value from each."],
        ["What does the processor do for JZERO 8 when the accumulator holds 3?", ["It goes on with the next instruction", "It jumps to box 8", "It sets the accumulator to 0", "It stops"], 0, "The jump happens only when the accumulator is 0."],
        ["What does a while loop become in machine instructions?", ["A single loop instruction", "One copy of the body for each round", "A test, a jump out, the body and a jump back", "A call to the operating system"], 2, "Test at the top, leave if it fails, do the work, jump back."],
        ["A program prints ten lines and then stops with “name ‘totl’ is not defined”. Which kind of error is it?", ["Syntax error", "Run-time error", "Logic error", "Linker error"], 1, "The grammar was fine, or nothing would have run. The name was looked up only when that line was reached."],
        ["Which part of a compiler notices that a closing bracket is missing?", ["The lexer", "The optimiser", "The linker", "The parser"], 3, "All the tokens are fine. It's the structure that doesn't fit the grammar."],
        ["In the tree for a + b * c, what is at the top?", ["The multiplication", "The addition", "a", "It depends on the values"], 1, "The top is done last. b * c is lower in the tree, so it's done first."],
        ["What's left on the stack after PUSH 8, PUSH 3, PUSH 2, MULTIPLY, SUBTRACT?", ["2", "10", "−2", "48"], 0, "3 × 2 = 6, then 8 − 6 = 2."],
        ["Why does a JIT compiler interpret the code first?", ["Interpreted code is more accurate", "To save electricity", "To start at once and find out which code is worth compiling", "Because it can't read source code"], 2, "Compiling everything would waste time on code that runs once."]
      ], right, answered;
      function start() {
        right = 0; answered = 0; w.textContent = "";
        Q.forEach(function (q, qi) {
          var d = el("div", "q"), opts = el("div", "opts"); d.appendChild(el("h2", "", qi + 1 + ". " + q[0])); d.appendChild(opts);
          var why = el("p", "why"); why.setAttribute("aria-live", "polite");
          q[1].forEach(function (t, i) {
            var b = el("button", "", t); b.type = "button";
            b.addEventListener("click", function () {
              var ok = i === q[2]; $$("button", opts).forEach(function (x, j) { x.disabled = true; if (j === q[2]) x.classList.add("right"); });
              if (!ok) { b.classList.add("wrong"); why.classList.add("no"); }
              why.appendChild(el("b", "", ok ? "Correct. " : "Not quite. ")); why.appendChild(document.createTextNode(q[3])); d.appendChild(why);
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
        s.appendChild(el("p", "", pass ? "You've completed chapter 1. You can now explain what happens between a line of code and the screen." : "You need " + need + " to complete the chapter. Read the explanations above, then try again."));
        var c = el("div", "chips"), b = el("button", pass ? "" : "go", "Try again"); b.type = "button"; b.addEventListener("click", function () { start(); window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); }); c.appendChild(b); s.appendChild(c); w.appendChild(s);
        if (pass) finish("checkpoint");
      }
      start();
    }
  };
  var X = window.CourseWidgets || {};
  $$("[data-widget]").forEach(function (w) { var n = w.getAttribute("data-widget"); (W[n] || X[n])(w); });

  /* ---------- Quick checks between the paragraphs ---------- */
  $$(".check").forEach(function (c) {
    var bs = $$("button", c), a = +c.getAttribute("data-a"), why = $(".why", c);
    bs.forEach(function (b, i) { b.addEventListener("click", function () {
      var ok = i === a; b.classList.add(ok ? "right" : "wrong");
      if (!ok) { b.disabled = true; why.hidden = false; why.className = "why no"; if (!why.t) why.t = why.textContent; why.innerHTML = "<b>Not quite.</b> Try another answer."; return; }
      bs.forEach(function (x) { x.disabled = true; }); var t = why.t || why.textContent; why.hidden = false; why.className = "why"; why.textContent = ""; why.appendChild(el("b", "", "Correct. ")); why.appendChild(document.createTextNode(t));
    }); });
  });
})();
