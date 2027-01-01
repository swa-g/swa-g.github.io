/* Interactive tools for the C and C++ courses. Loaded after course-widgets.js, only on pages that use them. */
(function () {
  "use strict";
  var W = window.CourseWidgets, U = W._ui, el = U.el, add = U.add, btn = U.btn, esc = U.esc;
  function hex(n, w) { n = n.toString(16); while (n.length < w) n = "0" + n; return n; }
  function bin8(n) { n = (n & 255).toString(2); while (n.length < 8) n = "0" + n; return n; }

  /* ---------- Pointers: two numbers, two pointers, real addresses ---------- */
  W.ptrlab = function (w) {
    var A = { x: 0x1000, y: 0x1004, p: 0x1008, q: 0x1010 }, v, pic = el("div", "mem"), s = U.say(), bar = el("div", "chips"), OPS = [["p = &x;", function () { v.p = A.x; return "p now holds the address of x."; }], ["p = &y;", function () { v.p = A.y; return "p now holds the address of y."; }], ["q = p;", function () { if (v.p == null) return "p was never set. Copying it copies nonsense."; v.q = v.p; return "The address is copied. Both pointers lead to " + nm(v.q) + "."; }],
      ["*p = 50;", function () { if (v.p == null) return bad("p"); v[nm(v.p)] = 50; return "Go to the address in p, and write 50 there. " + nm(v.p) + " changes, p doesn't."; }], ["*q = *q + 1;", function () { if (v.q == null) return bad("q"); v[nm(v.q)]++; return nm(v.q) + " goes up by one, without its name appearing in the code."; }], ["x = y;", function () { v.x = v.y; return "The value is copied. No pointer is involved, and none changes."; }]];
    function nm(a) { return a === A.x ? "x" : "y"; } function bad(n) { return n + " doesn't point anywhere yet. Using *" + n + " now is undefined behaviour."; }
    OPS.forEach(function (o) { var b = btn(o[0], function () { var old = JSON.stringify(v), t = o[1](); draw(JSON.parse(old)); s.textContent = t; }, "mono"); bar.appendChild(b); }); bar.appendChild(btn("Start again", reset, "quiet")); add(w, bar, pic, s);
    function draw(old) {
      pic.innerHTML = ["x", "y", "p", "q"].map(function (n) { var P = n === "p" || n === "q", t = P ? (v[n] == null ? "?" : "0x" + hex(v[n], 4)) : v[n], who = P ? "" : ["p", "q"].filter(function (k) { return v[k] === A[n]; }).map(function (k) { return "<em>\u2190 " + k + "</em>"; }).join(" "); return "<div class='cell" + (old && old[n] !== v[n] ? " new" : "") + (who ? " aim" : "") + "'><small>0x" + hex(A[n], 4) + "</small><code>" + (P ? "int *" : "int ") + n + "</code><b>" + t + "</b><span>" + (P ? (v[n] == null ? "not set" : "leads to " + nm(v[n])) : who) + "</span></div>"; }).join("");
    }
    function reset() { v = { x: 7, y: 20, p: null, q: null }; draw(); s.textContent = "Two numbers and two pointers that aren't set yet. Press a line of code to run it."; } reset();
  };

  /* ---------- Stack and heap ---------- */
  W.stackheap = function (w) {
    var st, hp, n, st1 = el("div", "col"), hp1 = el("div", "col"), s = U.say(), bar = U.chips(btn("Call work()", call, "go"), btn("malloc in this function", grab), btn("free", drop), btn("Return the pointer", function () { back(true); }), btn("Return without it", function () { back(false); }), btn("Start again", reset, "quiet")); add(w, bar, add(el("div", "two tight"), add(el("div"), el("h4", "", "Stack"), st1), add(el("div"), el("h4", "", "Heap"), hp1)), s);
    function top() { return st[st.length - 1]; }
    function draw() { st1.innerHTML = st.map(function (f, i) { return "<div class='frame" + (i === st.length - 1 ? " top" : "") + "'><b>" + f.n + "</b>" + (f.p ? "<span class='v p'>p \u2192 heap " + f.p + "</span>" : "<small>no pointer</small>") + "</div>"; }).reverse().join(""); hp1.innerHTML = hp.map(function (b) { var lost = b.on && !st.some(function (f) { return f.p === b.n; }); return "<div class='frame " + (b.on ? lost ? "lost" : "heap" : "gone") + "'><b>heap " + b.n + "</b><small>" + (b.on ? lost ? "lost: nothing leads here any more" : "100 bytes in use" : "freed") + "</small></div>"; }).join("") || "<small>nothing here</small>"; }
    function call() { if (st.length > 4) { s.textContent = "That's deep enough. Return first."; return; } st.push({ n: "work() " + st.length, p: 0 }); s.textContent = "A new frame on top of the stack. That costs almost nothing: one register is moved."; draw(); }
    function grab() { if (top().p) { s.textContent = "p would be overwritten, and the old block lost. Free it first, or call another function."; return; } hp.push({ n: ++n, on: true }); top().p = n; s.textContent = "malloc finds a free piece of the heap. The block is on the heap, and only the pointer to it is on the stack."; draw(); }
    function drop() { var f = top(), b = hp.filter(function (x) { return x.n === f.p; })[0]; if (!b) { s.textContent = "This function has no pointer that could be freed."; return; } if (!b.on) { s.textContent = "Freed already. A second free is undefined behaviour."; return; } b.on = false; s.textContent = "The block is given back. p still holds the old address, so it's a dangling pointer now."; draw(); }
    function back(keep) { if (st.length < 2) { s.textContent = "main() would end, and the program with it."; return; } var f = st.pop(), b = hp.filter(function (x) { return x.n === f.p; })[0]; if (keep && f.p && !top().p) { top().p = f.p; s.textContent = "The frame is gone, but its caller got the address. The block lives on."; } else s.textContent = b && b.on && !st.some(function (x) { return x.p === b.n; }) ? "The frame is gone, and the only pointer with it. The block stays in use, but nobody can free it: a memory leak." : "The frame is gone, with all its local variables."; draw(); }
    function reset() { st = [{ n: "main()", p: 0 }]; hp = []; n = 0; draw(); s.textContent = "The program has started. Call functions, take memory, and try to lose some."; } reset();
  };

  /* ---------- Bits ---------- */
  W.bitlab = function (w) {
    var a = 0x2c, b = 0x0f, op = 0, OPS = ["a & b", "a | b", "a ^ b", "~a", "a << 1", "a >> 1"], TXT = ["A bit of the result is 1 only where both are 1. So b works as a mask that lets bits through.", "A bit is 1 where at least one of them is 1. That's how bits are switched on.", "A bit is 1 where they differ. So 1 bits in b flip the bits of a.", "Every bit is flipped.", "All bits move one place to the left. Without overflow that's times 2.", "All bits move one place to the right: divided by 2, without the remainder."], rows = el("div", "bitrows"), s = U.say(); add(w, U.options(OPS, 0, function (i) { op = i; draw(); }, "Operation"), rows, s);
    function row(n, v, set) { var d = el("div", "brow"), c = el("code", "", n); d.appendChild(c); for (var i = 7; i >= 0; i--) (function (i) { var on = v >> i & 1, x; if (set) { x = btn(on, function () { set(1 << i); draw(); rows.querySelectorAll(".brow")[n === "a" ? 0 : 1].querySelectorAll("button")[7 - i].focus(); }, on ? "on" : ""); x.setAttribute("aria-label", n + ", bit " + i + ": " + on); } else x = el("span", on ? "on" : "", on); d.appendChild(x); })(i); d.appendChild(el("small", "", v + " = 0x" + hex(v, 2))); return d; }
    function draw() { rows.textContent = ""; var r = [a & b, a | b, a ^ b, ~a, a << 1, a >> 1][op] & 255; add(rows, row("a", a, function (m) { a ^= m; }), op < 3 ? row("b", b, function (m) { b ^= m; }) : null, row(OPS[op], r)); s.textContent = TXT[op]; } draw();
  };

  /* ---------- Struct with padding ---------- */
  W.structpad = function (w) {
    var T = { c: ["char", 1], i: ["int", 4], s: ["short", 2], d: ["double", 8] }, L = [["char a", "c"], ["double b", "d"], ["short c", "s"], ["int d", "i"]], pic = el("div", "pad"), list = el("ol", "code"), s = U.say(); add(w, add(el("div", "two tight"), list, add(el("div"), pic, s)));
    function draw(f) {
      var at = 0, al = 1, out = [], lost = 0; list.textContent = ""; L.forEach(function (m, i) { var t = T[m[1]], g = (t[1] - at % t[1]) % t[1], k; al = Math.max(al, t[1]); for (k = 0; k < g; k++) out.push(["", "gap"]); lost += g; for (k = 0; k < t[1]; k++) out.push([m[0].split(" ")[1], "m" + i % 4]); at += g + t[1]; var li = el("li"), u = btn("\u2191", function () { move(i, -1); }), d = btn("\u2193", function () { move(i, 1); }); u.setAttribute("aria-label", "Move " + m[0] + " up"); d.setAttribute("aria-label", "Move " + m[0] + " down"); u.disabled = !i; d.disabled = i === L.length - 1; add(li, el("span", "", m[0] + ";"), add(el("div", "mv"), u, d)); list.appendChild(li); });
      var e = (al - at % al) % al, k; for (k = 0; k < e; k++) out.push(["", "gap"]); lost += e; at += e; pic.innerHTML = out.map(function (x, i) { return "<span class='" + x[1] + "' title='byte " + i + "'>" + x[0] + "</span>"; }).join(""); s.textContent = "sizeof is " + at + " bytes, and " + lost + " of them are empty padding." + (at === 16 ? " Smaller isn't possible." : ""); if (f) { var q = list.children[f[0]].querySelectorAll("button"), z = q[f[1] < 0 ? 0 : 1]; (z.disabled ? q[f[1] < 0 ? 1 : 0] : z).focus(); }
    }
    function move(i, d) { var x = L.splice(i, 1)[0]; L.splice(i + d, 0, x); draw([i + d, d]); } draw();
  };

  /* ---------- From source to program ---------- */
  W.buildsteps = function (w) {
    var S = [["Preprocessor", "Follows all lines that start with #. It copies stdio.h in place of the #include and swaps in the 3 for LIMIT. The result is still C, only longer.", "gcc -E main.c", "\u2026 about 800 lines from stdio.h \u2026\nint printf(const char *, ...);\n\nint main(void) {\n    printf(\"%d\\n\", 3 + 1);\n    return 0;\n}"], ["Compiler", "Checks the types and turns C into assembly, the readable form of machine instructions. 3 + 1 is calculated right here.", "gcc -S main.c", "main:\n    mov   esi, 4\n    lea   rdi, .LC0[rip]\n    call  printf\n    mov   eax, 0\n    ret"], ["Assembler", "Turns each instruction into bytes. This is the object file. It doesn't know yet where printf is.", "gcc -c main.c   \u2192 main.o", "be 04 00 00 00\n48 8d 3d 00 00 00 00\ne8 00 00 00 00      \u2190 printf: address still missing\nb8 00 00 00 00\nc3"], ["Linker", "Puts all object files and libraries together and fills in the missing addresses. Now it's a program.", "gcc main.o -o main", "main        an executable file, about 16 kB\nprintf \u2192    found in the C library (libc)"]], out = el("pre", "out"), s = U.say(), cmd = el("code", "cmd"), src = el("pre", "out src");
    src.textContent = "#include <stdio.h>\n#define LIMIT 3\n\nint main(void) {\n    printf(\"%d\\n\", LIMIT + 1);\n    return 0;\n}"; add(w, el("small", "lbl", "main.c"), src, U.options(S.map(function (x, i) { return (i + 1) + ". " + x[0]; }), 0, show, "Stage"), s, cmd, out); function show(i) { s.textContent = S[i][1]; cmd.textContent = S[i][2]; out.textContent = S[i][3]; } show(0);
  };

  /* ---------- A string, byte by byte ---------- */
  W.strbytes = function (w) {
    var f = U.field("Text", "Hi, Žan", { maxlength: 14, autocapitalize: "off" }, draw), row = el("div", "bytes"), s = U.say(); add(w, f, row, s);
    function draw() { var t = f.input.value, e = new TextEncoder(), h = "", n = 0; Array.from(t).forEach(function (c) { var b = e.encode(c); n += b.length; h += "<div class='" + (b.length > 1 ? "multi" : "") + "' style='grid-column:span " + b.length + "'><b>" + esc(c === " " ? "\u2423" : c) + "</b><span>" + Array.from(b).map(function (x) { return x; }).join(" ") + "</span></div>"; }); row.innerHTML = h + "<div class='nul'><b>\\0</b><span>0</span></div>"; var k = Array.from(t).length; s.textContent = "strlen gives " + n + ". The array needs " + (n + 1) + " bytes, one more for the \\0 at the end." + (n > k ? " There are " + k + " letters but " + n + " bytes, because UTF-8 uses several bytes for letters outside English." : ""); } draw();
  };

  /* ---------- Address of a[i] ---------- */
  W.arraymath = function (w) {
    var T = [["char", 1], ["short", 2], ["int", 4], ["double", 8]], t = 2, i = 2, row = el("div", "cellsrow idx"), s = U.say(), r = el("input"); r.type = "range"; r.min = -1; r.max = 7; r.value = i; r.setAttribute("aria-label", "Index i"); r.addEventListener("input", function () { i = +r.value; draw(); }); add(w, U.options(T.map(function (x) { return x[0] + " a[6]"; }), 2, function (k) { t = k; draw(); }, "Type"), row, add(el("div", "scrub"), r), s);
    function draw() { var b = 0x2000, z = T[t][1], h = "", k; for (k = -1; k < 8; k++) h += "<span class='" + (k === i ? "cur " : "") + (k < 0 || k > 5 ? "far" : "") + "'>" + (k < 0 || k > 5 ? "?" : "a[" + k + "]") + "<small>" + hex(b + k * z, 4) + "</small></span>"; row.innerHTML = h; s.textContent = "a[" + i + "] is at 0x2000 + " + i + " \u00b7 " + z + " = 0x" + hex(b + i * z, 4) + ". " + (i < 0 || i > 5 ? "That's outside the array. C calculates the address all the same and uses whatever is there." : "One multiplication and one addition, whatever the index."); } draw();
  };

  /* ---------- C++: a growing vector ---------- */
  W.vgrow = function (w) {
    var n, cap, moved, allocs, row = el("div", "cellsrow sm"), s = U.say(), stat = el("p", "stat"), bar = U.chips(btn("push_back", push, "go"), btn("push 10", function () { for (var i = 0; i < 10; i++) push(); }), btn("reserve(32)", function () { if (cap < 32) { allocs++; moved += n; cap = 32; draw("One new block with 32 places. From here on nothing moves until it's full."); } else s.textContent = "There's room for 32 already."; }), btn("Start again", reset, "quiet")); add(w, bar, row, stat, s);
    function push() { if (n >= 40) { s.textContent = "Enough for this picture."; return; } var t = "There was room, so only one item was written."; if (n === cap) { allocs++; moved += n; var old = cap; cap = cap ? cap * 2 : 1; t = old ? "Full! A new block with " + cap + " places, and " + n + (n === 1 ? " item moves" : " items move") + " over. All old pointers, references and iterators are invalid now." : "The first block, with one place."; } n++; draw(t); }
    function draw(t) { var h = "", i; for (i = 0; i < cap; i++) h += "<span class='" + (i < n ? i === n - 1 ? "cur" : "best" : "gone") + "'>" + (i < n ? i + 1 : "") + "</span>"; row.innerHTML = h || "<small>no memory yet</small>"; stat.innerHTML = "<code>size() = " + n + "</code> <code>capacity() = " + cap + "</code> blocks taken: " + allocs + ", items moved: " + moved; s.textContent = t; }
    function reset() { n = cap = moved = allocs = 0; draw("An empty vector."); } reset();
  };

  /* ---------- C++: who owns it? ---------- */
  W.ownership = function (w) {
    var kind = 0, a, b, log, pic = el("div", "own"), s = U.say(), bar = el("div", "chips"); add(w, U.options(["unique_ptr", "shared_ptr"], 0, function (i) { kind = i; reset(); }, "Kind of pointer"), bar, pic, s);
    var OPS = [["b = a;", function () { if (!kind) return "Doesn't compile. A unique_ptr can't be copied, because then there would be two owners."; if (!a) return "a is empty, so b becomes empty."; b = a; return "Both own it now. The counter goes up to " + cnt() + "."; }], ["b = std::move(a);", function () { if (!a) return "a is empty, so there's nothing to hand over."; b = a; a = 0; return "The ownership moves to b, and a is empty. The object itself didn't move a byte."; }], ["a.reset();", function () { if (!a) return "a is empty already."; a = 0; return b ? "a lets go. b still owns the object, so it lives on." : "The last owner let go, so the object is deleted right now."; }], ["} // b ends", function () { if (!b) return "b owns nothing, so nothing happens."; b = 0; return a ? "b is gone. a still owns the object." : "The last owner is gone, so the object is deleted. Nobody had to write delete."; }]];
    OPS.forEach(function (o) { bar.appendChild(btn(o[0], function () { var t = o[1](); draw(); s.textContent = t; }, "mono")); }); bar.appendChild(btn("New object", reset, "quiet"));
    function cnt() { return (a ? 1 : 0) + (b ? 1 : 0); }
    function draw() { pic.innerHTML = "<div><span class='box" + (a ? " on" : "") + "'>a</span><span class='box" + (b ? " on" : "") + "'>b</span></div><svg viewBox='0 0 120 100' preserveAspectRatio='none' aria-hidden='true'>" + (a ? "<path d='M4 24 112 46'/>" : "") + (b ? "<path d='M4 76 112 54'/>" : "") + "</svg><span class='box obj" + (cnt() ? " on" : " dead") + "'>" + (cnt() ? "Robot" + (kind ? "<small>owners: " + cnt() + "</small>" : "") : "deleted") + "</span>"; }
    function reset() { a = 1; b = 0; draw(); s.textContent = kind ? "auto a = std::make_shared<Robot>();  One owner so far." : "auto a = std::make_unique<Robot>();  a is the only owner."; } reset();
  };

  /* ---------- C++: virtual calls ---------- */
  W.vtable = function (w) {
    var obj = 1, virt = 0, pic = el("div", "vt"), s = U.say(), O = ["Shape", "Circle", "Square"]; add(w, U.options(["Shape s", "Circle s", "Square s"], 1, function (i) { obj = i; draw(); }, "Real type of the object"), U.options(["without virtual", "virtual"], 0, function (i) { virt = i; draw(); }, "Kind of function"), el("p", "", "Shape& r = s;   r.name();"), pic, s); w.querySelector("p").className = "mono";
    function draw() { var t = virt ? O[obj] : "Shape"; pic.innerHTML = virt ? "<div class='step'><b>the object</b><small>type " + O[obj] + "</small><span class='v p'>vptr</span></div><i>\u2192</i><div class='step'><b>table of " + O[obj] + "</b><span class='v'>name: " + t + "::name</span><span class='v'>area: " + t + "::area</span></div><i>\u2192</i><div class='step on'><b>" + t + "::name()</b><small>runs</small></div>" : "<div class='step'><b>type of r</b><small>Shape&amp;</small></div><i>\u2192</i><div class='step on'><b>Shape::name()</b><small>runs</small></div>"; s.textContent = virt ? "The object carries a hidden pointer to the table of its real class. The call looks there while the program runs, so the real type decides." : "The compiler only sees the type of r, and that's Shape. It fixes the call right away" + (obj ? ", even though the object is a " + O[obj] + "." : "."); } draw();
  };
})();
