/* Interactive tools for the course lessons. Each entry of window.CourseWidgets gets the <div data-widget="name"> it fills.
   assets/courses.js runs them. Loaded before courses.js. */
(function () {
  "use strict";
  var W = window.CourseWidgets = {};
  var $ = function (s, r) { return r.querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call(r.querySelectorAll(s)); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function btn(text, fn, cls) { var b = el("button", cls || "", text); b.type = "button"; b.addEventListener("click", fn); return b; }
  function chips() { var c = el("div", "chips"); for (var i = 0; i < arguments.length; i++) c.appendChild(arguments[i]); return c; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function bin(n, w) { n = n.toString(2); while (n.length < w) n = "0" + n; return n; }
  function hex(n, w) { n = n.toString(16).toUpperCase(); while (n.length < w) n = "0" + n; return n; }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function options(list, on, fn, label) {               /* a row of buttons where one is chosen */
    var c = el("div", "chips"), bs = []; c.setAttribute("role", "group"); if (label) c.setAttribute("aria-label", label);
    list.forEach(function (t, i) { var b = btn(t, function () { set(i); fn(i); }); bs.push(b); c.appendChild(b); });
    function set(i) { bs.forEach(function (x, j) { x.setAttribute("aria-pressed", String(i === j)); }); }
    set(on); c.set = set; return c;
  }
  function field(label, value, attrs, fn) {
    var l = el("label", "field"), i = el("input"); add(l, el("span", "", label), i); i.value = value;
    Object.keys(attrs || {}).forEach(function (k) { i.setAttribute(k, attrs[k]); }); i.addEventListener("input", function () { fn(i.value); }); l.input = i; return l;
  }
  /* Back / Forward / Play and a slider over a list of prepared frames */
  function player(host, draw, ms) {
    var frames = [], i = 0, timer = 0, back = btn("Back", function () { stop(); go(i - 1); }), fwd = btn("Forward", function () { stop(); go(i + 1); }, "go"),
      play = btn("Play", function () { if (timer) return stop(); if (i >= frames.length - 1) go(0); play.textContent = "Pause"; timer = setInterval(function () { go(i + 1); if (i >= frames.length - 1) stop(); }, ms || 900); }),
      r = el("input"), n = el("span", "stepno"), bar = el("div", "player");
    r.type = "range"; r.min = 0; r.setAttribute("aria-label", "Step"); r.addEventListener("input", function () { stop(); go(+r.value); });
    add(bar, chips(back, fwd, play), add(el("div", "scrub"), r, n)); host.appendChild(bar);
    function stop() { clearInterval(timer); timer = 0; play.textContent = "Play"; }
    function go(k) { i = Math.max(0, Math.min(frames.length - 1, k)); r.value = i; back.disabled = i === 0; fwd.disabled = i === frames.length - 1; n.textContent = "Step " + i + " of " + (frames.length - 1); draw(frames[i], i); }
    return { load: function (f, at) { stop(); frames = f; r.max = f.length - 1; go(at || 0); } };
  }
  function lines(list) { var o = el("ol", "code num"); list.forEach(function (t) { o.appendChild(el("li", "", t)); }); return o; }
  function light(list, k) { $$("li", list).forEach(function (l, i) { l.classList.toggle("hit", Array.isArray(k) ? k.indexOf(i) >= 0 : i === k); }); }
  function say() { var p = el("p", "say"); p.setAttribute("aria-live", "polite"); return p; }

  /* ---------- 1. Algorithms ---------- */
  W.largest = function (w) {
    var code = lines(["best = the first number", "for each other number x:", "    if x > best:", "        best = x", "report best"]), row = el("div", "cellsrow"), out = say(), nums;
    var top = el("div", "two tight"); add(top, code, add(el("div"), row, out)); w.appendChild(top);
    var P = player(w, function (f) {
      row.textContent = ""; nums.forEach(function (v, i) { row.appendChild(el("span", (i === f.i ? "cur " : "") + (i === f.b ? "best" : "") + (i < f.i || f.end ? " seen" : ""), v)); });
      light(code, f.l); out.textContent = f.t;
    }, 800);
    function make() {
      nums = []; while (nums.length < 7) { var v = 1 + Math.floor(Math.random() * 98); if (nums.indexOf(v) < 0) nums.push(v); }
      var f = [{ i: -1, b: -1, l: -1, t: "Seven numbers. The machine can look at only one at a time." }], b = 0, c = 0;
      f.push({ i: 0, b: 0, l: 0, t: "best = " + nums[0] + "." });
      for (var i = 1; i < nums.length; i++) {
        c++; var y = nums[i] > nums[b]; f.push({ i: i, b: b, l: 2, t: "Is " + nums[i] + " greater than " + nums[b] + "? " + (y ? "Yes." : "No, so best stays " + nums[b] + ".") + " Comparisons so far: " + c + "." });
        if (y) { b = i; f.push({ i: i, b: b, l: 3, t: "best = " + nums[i] + "." }); }
      }
      f.push({ i: 99, b: b, l: 4, end: 1, t: "The largest is " + nums[b] + ". It took " + c + " comparisons for " + nums.length + " numbers." }); P.load(f);
    }
    w.lastChild.firstChild.appendChild(btn("New numbers", make)); make();
  };
  W.growth = function (w) {
    var r = el("input"), l = el("label", "range"), a = el("div", "bars"), b = el("b"); r.type = "range"; r.min = 3; r.max = 30; r.value = 6; r.setAttribute("aria-label", "Number of names");
    add(l, document.createTextNode("Names "), b, r); add(w, l, a);
    function show() {
      var p = +r.value, n = Math.pow(2, p); b.textContent = fmt(n); a.innerHTML = "";
      [["One by one", n], ["Halving", p + 1]].forEach(function (x) { var d = el("div"); d.innerHTML = "<span>" + x[0] + "</span><i><u style='width:" + Math.max(.6, x[1] / n * 100) + "%'></u></i><b>" + fmt(x[1]) + (x[1] === 1 ? " look" : " looks") + "</b>"; a.appendChild(d); });
    }
    r.addEventListener("input", show); show();
  };

  /* ---------- 2. Numbers ---------- */
  W.signed = function (w) {
    var row = el("div", "bits"), o = el("div", "readout"), v = 251, bs = [];
    for (var p = 7; p >= 0; p--) (function (val) { var b = btn("", function () { v ^= val; show(); }); add(b, el("b"), el("small", "", val === 128 ? "−128" : val)); row.appendChild(b); bs.push([b, val]); })(1 << p);
    add(w, row, o, chips(btn("−1", function () { v = 255; show(); }), btn("−128", function () { v = 128; show(); }), btn("127", function () { v = 127; show(); }), btn("Negate", function () { v = (~v + 1) & 255; show(); }, "go")));
    function show() {
      var on = []; bs.forEach(function (x) { var y = !!(v & x[1]); if (y) on.push(x[1] === 128 ? "−128" : x[1]); x[0].setAttribute("aria-pressed", String(y)); x[0].setAttribute("aria-label", "Bit worth " + (x[1] === 128 ? "minus 128" : x[1])); $("b", x[0]).textContent = y ? 1 : 0; });
      o.innerHTML = "<div><small>Sum</small><b>" + (on.join(" + ") || "0") + "</b></div><div><small>Signed</small><b>" + String(v > 127 ? v - 256 : v).replace("-", "−") + "</b></div><div><small>Unsigned</small><b>" + v + "</b></div>";
    }
    show();
  };
  W.bases = function (w) {
    var o = el("div", "basesout"); add(w, add(el("div", "row"), field("Your number (0 to 65,535)", 202, { type: "number", min: 0, max: 65535, inputmode: "numeric" }, show)), o);
    function show(s) {
      var n = Math.floor(+s); if (s === "" || !(n >= 0 && n <= 65535)) { o.innerHTML = "<p class='say'>Type a whole number from 0 to 65,535.</p>"; return; }
      var wd = n > 255 ? 16 : 8, b = bin(n, wd), g = b.match(/..../g), t = "", k = n; if (!n) t = "<li>0 ÷ 2 = 0, remainder <b>0</b></li>";
      while (k > 0) { t += "<li>" + k + " ÷ 2 = " + Math.floor(k / 2) + ", remainder <b>" + (k % 2) + "</b></li>"; k = Math.floor(k / 2); }
      o.innerHTML = "<div class='nib'>" + g.map(function (x) { return "<span><b>" + x + "</b><i>" + hex(parseInt(x, 2), 1) + "</i></span>"; }).join("") + "</div><p>Binary <code>" + n.toString(2) + "</code>, hexadecimal <code>0x" + n.toString(16).toUpperCase() + "</code>. Read the remainders from bottom to top:</p><ol class='rem'>" + t + "</ol>";
    }
    show("202");
  };
  W.addbits = function (w) {
    var A = 90, B = 60, grid = el("div", "sumgrid"), out = say(), res = el("div", "readings"), f = el("div", "row");
    function num(s) { return Math.max(0, Math.min(255, Math.floor(+s) || 0)); }
    add(f, field("A", A, { type: "number", min: 0, max: 255 }, function (s) { A = num(s); make(); }), field("B", B, { type: "number", min: 0, max: 255 }, function (s) { B = num(s); make(); })); add(w, f, grid, out);
    var P = player(w, function (fr, i) {
      var h = "", rows = [["Carry", fr.c], ["A", bin(A, 8)], ["B", bin(B, 8)], ["Sum", fr.s]];
      rows.forEach(function (r, ri) { h += "<div class='r" + ri + "'><small>" + r[0] + "</small>"; for (var k = 0; k < 8; k++) h += "<span class='" + (7 - k === i - 1 ? "hit" : "") + "'>" + (r[1][k] === " " || r[1][k] == null ? "" : r[1][k]) + "</span>"; h += "</div>"; });
      grid.innerHTML = h; out.textContent = fr.t; res.style.visibility = i === 8 ? "visible" : "hidden";
    }, 900); w.appendChild(res);
    function make() {
      var c = 0, cs = "       0".split(""), s = "        ".split(""), F = [{ c: cs.join(""), s: s.join(""), t: "Start at the right, just like adding on paper." }];
      for (var i = 0; i < 8; i++) {
        var a = A >> i & 1, b = B >> i & 1, t = a + b + c, was = c; s[7 - i] = t & 1; c = t >> 1; if (i < 7) cs[6 - i] = c;
        F.push({ c: cs.join(""), s: s.join(""), t: "Column " + (1 << i) + ": " + a + " + " + b + (was ? " + carry 1" : "") + " = " + t + ", which is " + bin(t, 2) + " in binary. Write " + (t & 1) + (c ? ", carry 1" + (i === 7 ? " out of the byte. That carry has nowhere to go." : ".") : ".") });
      }
      var sum = A + B & 255, sg = function (x) { return x > 127 ? x - 256 : x; }, so = sg(A) + sg(B), u = A + B > 255, o = so !== sg(sum), neg = function (x) { return String(x).replace("-", "−"); };
      res.innerHTML = "<p class='" + (u ? "bad" : "ok") + "'><b>Read as unsigned:</b> " + A + " + " + B + " = " + sum + (u ? ". Wrong: the true sum is " + (A + B) + ", which needs a ninth bit." : ". Correct.") + "</p><p class='" + (o ? "bad" : "ok") + "'><b>Read as signed:</b> " + neg(sg(A)) + " + " + (sg(B) < 0 ? "(" + neg(sg(B)) + ")" : sg(B)) + " = " + neg(sg(sum)) + (o ? ". Wrong: the true sum is " + neg(so) + ", outside −128 to 127." : ". Correct.") + "</p>";
      P.load(F);
    }
    make();
  };

  /* ---------- 3. Text, colour, fractions ---------- */
  W.utf8 = function (w) {
    var t = el("div", "utf"), s = say(); add(w, add(el("div", "row"), field("Type anything", "Aé€😀", { type: "text", maxlength: 24, spellcheck: "false" }, show)), t, s);
    function show(v) {
      var enc = new TextEncoder(), total = 0, chars = Array.from(v); t.innerHTML = "";
      chars.forEach(function (ch) {
        var by = Array.from(enc.encode(ch)); total += by.length;
        t.innerHTML += "<div><b>" + (ch === " " ? "space" : esc(ch)) + "</b><small>U+" + hex(ch.codePointAt(0), 4) + "</small>" + by.map(function (b, i) { var s = bin(b, 8), k = by.length === 1 ? 1 : i ? 2 : by.length + 1; return "<code><u>" + s.slice(0, k) + "</u>" + s.slice(k) + "</code>"; }).join("") + "</div>";
      });
      s.textContent = chars.length + (chars.length === 1 ? " code point, " : " code points, ") + total + (total === 1 ? " byte." : " bytes.") + " The faded bits only mark how long each character is.";
    }
    show("Aé€😀");
  };
  W.rgb = function (w) {
    var v = [255, 183, 28], sw = el("div", "swatch"), o = el("p", "say"), box = el("div", "sliders");
    ["Red", "Green", "Blue"].forEach(function (n, i) { var l = el("label", "range"), r = el("input"), b = el("b"); r.type = "range"; r.min = 0; r.max = 255; r.value = v[i]; add(l, document.createTextNode(n + " "), b, r); r.addEventListener("input", function () { v[i] = +r.value; show(); }); l.b = b; box.appendChild(l); });
    add(w, add(el("div", "two tight"), box, sw), o);
    function show() { $$("label", box).forEach(function (l, i) { l.b.textContent = v[i]; }); sw.style.background = "rgb(" + v + ")"; o.innerHTML = "Three bytes: <code>" + v.map(function (x) { return bin(x, 8); }).join("</code> <code>") + "</code>. Web designers write them in hexadecimal: <code>#" + v.map(function (x) { return hex(x, 2); }).join("") + "</code>."; }
    show();
  };
  W.float = function (w) {
    var o = el("div", "fl"), f = field("A decimal number", "0.1", { type: "text", inputmode: "decimal", maxlength: 24 }, show);
    function to(s) { return function () { f.input.value = s; show(s); }; }
    add(w, add(el("div", "row"), f), chips(btn("0.1", to("0.1")), btn("0.5", to("0.5")), btn("0.1 + 0.2", to("0.1+0.2")), btn("0.3", to("0.3")), btn("9007199254740993", to("9007199254740993"))), o);
    function exact(x) {
      var d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, x); var b = d.getBigUint64(0), e = Number(b >> BigInt(52) & BigInt(2047)), m = b & (BigInt(1) << BigInt(52)) - BigInt(1);
      if (e) m += BigInt(1) << BigInt(52); else e = 1; e -= 1075; if (m === BigInt(0)) return "0";
      while (e < 0 && !(m & BigInt(1))) { m >>= BigInt(1); e++; }
      if (e >= 0) return (m << BigInt(e)).toString();
      var s = (m * BigInt(5) ** BigInt(-e)).toString(); while (s.length <= -e) s = "0" + s; return s.slice(0, e) + "." + s.slice(e);
    }
    function show(s) {
      var parts = s.replace(/\s|,/g, "").split("+"), x = parts.reduce(function (a, p) { return a + (p === "" ? NaN : Number(p)); }, 0);
      if (!isFinite(x) || Math.abs(x) > 1e22 || (x && Math.abs(x) < 1e-9)) { o.innerHTML = "<p class='say'>Type a number such as 0.1, or a sum such as 0.1+0.2.</p>"; return; }
      var d = new DataView(new ArrayBuffer(8)); d.setFloat64(0, x); var b = bin(d.getUint32(0), 32) + bin(d.getUint32(4), 32), e = parseInt(b.slice(1, 12), 2), ex = exact(Math.abs(x));
      o.innerHTML = "<div class='fbits'><span class='sg'><b>" + b[0] + "</b><small>sign</small></span><span class='ex'><b>" + b.slice(1, 12) + "</b><small>exponent: " + (e ? "2 to the power " + String(e - 1023).replace("-", "−") : "zero") + "</small></span><span class='fr'><b>" + b.slice(12) + "</b><small>fraction: 52 bits</small></span></div><p><b>Stored value:</b> <span class='long'>" + (x < 0 ? "−" : "") + ex + "</span></p><p class='" + (parts.length === 1 && same(parts[0], ex) ? "ok" : "bad") + "'>" + (parts.length > 1 ? "Python prints this as <b>" + String(x) + "</b>." : same(parts[0], ex) ? "<b>Exact.</b> This number fits." : "<b>Rounded.</b> This is the closest value that 64 bits can hold.") + "</p>";
    }
    function same(a, b) { var n = function (s) { s = s.replace(/^[-+]/, ""); if (s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, ""); return s.replace(/^0+(?=\d)/, "").replace(/^\./, "0."); }; return n(a) === n(b); }
    show("0.1");
  };

  /* ---------- 4. Logic ---------- */
  function bitBtn(name, get, flip) { var b = btn("", flip, "bitb"); b.sync = function () { var v = get(); b.innerHTML = "<small>" + name + "</small><b>" + v + "</b>"; b.setAttribute("aria-pressed", String(!!v)); b.setAttribute("aria-label", name + " is " + v); }; return b; }
  function wire(on, d) { return "<path class='w" + (on ? " on" : "") + "' d='" + d + "'/>"; }
  function gbox(x, y, n) { return "<rect class='g' x='" + x + "' y='" + y + "' width='80' height='60' rx='12'/><text x='" + (x + 40) + "' y='" + (y + 37) + "'>" + n + "</text>"; }
  W.gate = function (w) {
    var G = { AND: [function (a, b) { return a & b; }, "1 only when both inputs are 1."], OR: [function (a, b) { return a | b; }, "1 when at least one input is 1."], XOR: [function (a, b) { return a ^ b; }, "1 when the inputs are different."], NAND: [function (a, b) { return 1 - (a & b); }, "The opposite of AND: 0 only when both inputs are 1."], NOT: [function (a) { return 1 - a; }, "Flips its single input."] }, names = Object.keys(G), g = "AND", v = [1, 0];
    var A = bitBtn("A", function () { return v[0]; }, function () { v[0] ^= 1; show(); }), B = bitBtn("B", function () { return v[1]; }, function () { v[1] ^= 1; show(); }), pic = el("div", "pic"), tab = el("div"), s = say();
    add(w, options(names, 0, function (i) { g = names[i]; show(); }, "Choose a gate"), add(el("div", "gatebox"), add(el("div", "ins"), A, B), pic, tab), s);
    function show() {
      A.sync(); B.sync(); var one = g === "NOT"; B.style.visibility = one ? "hidden" : "visible"; var q = G[g][0](v[0], v[1]);
      pic.innerHTML = "<svg viewBox='0 0 260 130' role='img' aria-label='" + g + " gives " + q + "'>" + (one ? wire(v[0], "M0 34H50V65H90") : wire(v[0], "M0 34H50V52H90") + wire(v[1], "M0 98H50V78H90")) + wire(q, "M170 65H214") + gbox(90, 35, g) + "<circle class='lamp" + (q ? " on" : "") + "' cx='232' cy='65' r='18'/><text x='232' y='71'>" + q + "</text></svg>";
      var r = one ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
      tab.innerHTML = "<table class='truth'><thead><tr><th>A</th>" + (one ? "" : "<th>B</th>") + "<th>Out</th></tr></thead><tbody>" + r.map(function (x) { return "<tr" + (x[0] === v[0] && (one || x[1] === v[1]) ? " class='hit'" : "") + "><td>" + x.join("</td><td>") + "</td><td><b>" + G[g][0](x[0], x[1]) + "</b></td></tr>"; }).join("") + "</tbody></table>";
      s.textContent = g + ": " + G[g][1];
    }
    show();
  };
  W.fulladder = function (w) {
    var v = [1, 0, 1], N = ["A", "B", "Carry in"], bs = N.map(function (n, i) { return bitBtn(n, function () { return v[i]; }, function () { v[i] ^= 1; show(); }); }), pic = el("div", "scroll pic"), s = say(), r = el("div", "bitrow"); bs.forEach(function (b) { r.appendChild(b); }); add(w, r, pic, el("small", "swipe", "Swipe the picture sideways to see all of it."), s);
    function show() {
      bs.forEach(function (b) { b.sync(); }); var a = v[0], b = v[1], c = v[2], x = a ^ b, sum = x ^ c, p = x & c, q = a & b, co = p | q, dot = function (on, x, y) { return "<circle class='d" + (on ? " on" : "") + "' cx='" + x + "' cy='" + y + "' r='5'/>"; };
      pic.innerHTML = "<svg viewBox='0 0 730 315' role='img' aria-label='Sum " + sum + ", carry out " + co + "'>" + wire(a, "M34 70H150M110 70V255H380") + wire(b, "M34 100H150M80 100V285H380") + wire(c, "M34 205H380M335 205V115H380") + wire(x, "M230 85H380M295 85V175H380") + wire(sum, "M460 100H650") + wire(p, "M460 190H495V215H525") + wire(q, "M460 270H495V245H525") + wire(co, "M605 230H650") +
        dot(a, 110, 70) + dot(b, 80, 100) + dot(c, 335, 205) + dot(x, 295, 85) + gbox(150, 55, "XOR") + gbox(380, 70, "XOR") + gbox(380, 160, "AND") + gbox(380, 240, "AND") + gbox(525, 200, "OR") +
        "<text x='18' y='76'>A</text><text x='18' y='106'>B</text><text x='16' y='211'>C</text><text class='o' x='688' y='106'>Sum " + sum + "</text><text class='o' x='690' y='236'>Carry " + co + "</text></svg>";
      s.textContent = a + " + " + b + " + " + c + " = " + (a + b + c) + ", which is " + co + sum + " in binary: carry " + co + ", sum " + sum + ".";
    }
    show();
  };
  W.ripple = function (w) {
    var A = 6, B = 3, g = el("div", "ripple"), s = say(); add(w, g, s);
    function show() {
      g.textContent = ""; var c = 0, cols = [];
      for (var i = 0; i < 4; i++) (function (i) {
        var a = A >> i & 1, b = B >> i & 1, t = a + b + c, d = el("div"), ba = bitBtn("A" + i, function () { return a; }, function () { A ^= 1 << i; show(); focus(i, 0); }), bb = bitBtn("B" + i, function () { return b; }, function () { B ^= 1 << i; show(); focus(i, 1); });
        ba.sync(); bb.sync(); var u = el("div", "fa"); u.innerHTML = "<b>Full adder</b><small>carry in " + c + "</small>"; c = t >> 1; add(d, ba, bb, u, el("div", "cout" + (c ? " on" : ""), "carry " + c), el("div", "sbit" + (t & 1 ? " on" : ""), t & 1)); cols.unshift(d);
      })(i);
      cols.forEach(function (d) { g.appendChild(d); }); s.textContent = bin(A, 4) + " + " + bin(B, 4) + " = " + (c ? "1 " : "") + bin(A + B & 15, 4) + ". In decimal: " + A + " + " + B + " = " + (A + B) + "." + (c ? " The last carry needs a fifth bit." : "");
    }
    function focus(i, k) { $$("button", g.children[3 - i])[k].focus(); }
    show();
  };

  /* ---------- 5. Cache ---------- */
  W.cache = function (w) {
    var mode = 0, g = el("div", "cgrid"), s = say(), st = el("div", "readout"); add(w, options(["Row by row", "Column by column"], 0, function (i) { mode = i; make(); }, "Order"), add(el("div", "two tight"), g, add(el("div"), st, s)));
    var P = player(w, function (f) {
      var h = ""; for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) { var k = r * 8 + c; h += "<span class='" + (f.in.indexOf(r) >= 0 ? "in " : "") + (f.seen[k] || "") + (k === f.at ? " cur" : "") + "'></span>"; } g.innerHTML = h;
      st.innerHTML = "<div><small>Time</small><b>" + fmt(f.h + f.m * 100) + "</b></div><div><small>Hits</small><b>" + f.h + "</b></div><div><small>Misses</small><b>" + f.m + "</b></div>"; s.textContent = f.t;
    }, 130);
    function make() {
      var L = [], h = 0, m = 0, seen = {}, F = [{ in: [], seen: {}, at: -1, h: 0, m: 0, t: "Each row of the grid is one block in memory. The cache has room for four blocks." }];
      for (var i = 0; i < 64; i++) { var r = mode ? i % 8 : i >> 3, c = mode ? i >> 3 : i % 8, hit = L.indexOf(r) >= 0; L = L.filter(function (x) { return x !== r; }); L.push(r); if (L.length > 4) L.shift(); if (hit) h++; else m++; seen = Object.assign({}, seen); seen[r * 8 + c] = hit ? "hit" : "miss"; F.push({ in: L.slice(), seen: seen, at: r * 8 + c, h: h, m: m, t: hit ? "Hit: this block is already in the cache. Cost 1." : "Miss: fetch the whole block from memory. Cost 100." }); }
      F[64].t = mode ? "Every single access missed. By the time we return to a block, it has been pushed out." : "Only the first access to each row missed. The other seven were already there."; P.load(F);
    }
    make();
  };

  /* ---------- 6. The programmable machine ---------- */
  var OPS = { LOAD: 1, ADD: 2, STORE: 3, SUB: 4, JUMP: 5, JZERO: 6, PRINT: 7, STOP: 15 }, NAMES = {}; Object.keys(OPS).forEach(function (k) { NAMES[OPS[k]] = k; });
  function decode(b) { var n = NAMES[b >> 4]; return n ? n + (n === "PRINT" || n === "STOP" ? "" : " " + (b & 15)) : null; }
  function assemble(s) {
    s = s.trim().toUpperCase(); if (s === "") return 0; if (/^\d+$/.test(s)) return +s < 256 ? +s : null;
    var m = /^([A-Z]+)(?:\s+(\d+))?$/.exec(s); if (!m || !OPS[m[1]]) return null; var none = m[1] === "PRINT" || m[1] === "STOP"; if (none ? m[2] != null : m[2] == null || +m[2] > 15) return null; return OPS[m[1]] << 4 | (none ? 0 : +m[2]);
  }
  W.machinelab = function (w) {
    var DEMO = { "Add two numbers": ["LOAD 13", "ADD 14", "PRINT", "STOP", "", "", "", "", "", "", "", "", "", "20", "22", ""], "Count down": ["LOAD 13", "PRINT", "JZERO 5", "SUB 14", "JUMP 1", "STOP", "", "", "", "", "", "", "", "5", "1", ""], "Multiply": ["LOAD 14", "JZERO 8", "SUB 12", "STORE 14", "LOAD 15", "ADD 13", "STORE 15", "JUMP 0", "LOAD 15", "PRINT", "STOP", "", "1", "6", "7", "0"], "Empty": [] };
    var keys = Object.keys(DEMO), src = DEMO[keys[0]].slice(), mem, S, hist = [], timer = 0, cells = [], box = el("ol", "labmem"), info = el("dl", "labregs"), out = el("pre", "out"), s = say();
    for (var i = 0; i < 16; i++) (function (i) { var li = el("li"), inp = el("input"), b = el("code"); inp.type = "text"; inp.spellcheck = false; inp.autocapitalize = "characters"; inp.setAttribute("aria-label", "Box " + i); inp.addEventListener("input", function () { src[i] = inp.value; reset(true); }); add(li, el("small", "", i), inp, b); box.appendChild(li); cells.push([li, inp, b]); })(i);
    var step = btn("Forward", function () { halt(); go(); show(); }, "go"), back = btn("Back", function () { halt(); if (hist.length) { S = hist.pop(); show(); } }), run = btn("Run", function () { if (timer) return halt(); if (S.off) reset(); run.textContent = "Pause"; timer = setInterval(function () { go(); show(); if (S.off) halt(); }, 260); });
    add(w, options(keys, 0, function (i) { src = DEMO[keys[i]].slice(); reset(); }, "Load a program"), add(el("div", "plab"), box, add(el("div"), info, s, chips(back, step, run, btn("Reset", function () { reset(); })), el("small", "lbl", "Output"), out)));
    function halt() { clearInterval(timer); timer = 0; run.textContent = "Run"; }
    function reset(typing) {
      halt(); hist = []; var bad = []; S = { pc: 0, acc: 0, n: 0, out: [], mem: [], last: -1, off: false, t: "Ready. The program counter points to box 0." };
      for (var i = 0; i < 16; i++) { var t = src[i] || "", b = assemble(t); if (b === null) bad.push(i); S.mem.push(b || 0); cells[i][0].classList.toggle("err", b === null); if (!typing) cells[i][1].value = t; }
      if (bad.length) { S.off = true; S.t = "Box " + bad.join(", ") + ": use a number from 0 to 255 or one of the eight instructions, such as LOAD 13."; } show(typing);
    }
    function go() {
      if (S.off) return; hist.push(S); if (hist.length > 3000) hist.shift(); var o = S, b = o.mem[o.pc], op = NAMES[b >> 4], a = b & 15; S = { pc: o.pc + 1 & 15, acc: o.acc, n: o.n + 1, out: o.out, mem: o.mem, last: -1, off: false, at: o.pc, t: "" }; var v = o.mem[a], d = decode(b);
      if (op === "LOAD") { S.acc = v; S.last = a; S.t = d + ": copy " + v + " from box " + a + " to the accumulator."; }
      else if (op === "ADD" || op === "SUB") { var r = op === "ADD" ? o.acc + v : o.acc - v; S.acc = r & 255; S.last = a; S.t = d + ": " + o.acc + (op === "ADD" ? " + " : " − ") + v + " = " + String(r).replace("-", "−") + "." + (r !== S.acc ? " It doesn't fit in 8 bits, so it wraps round to " + S.acc + "." : ""); }
      else if (op === "STORE") { S.mem = o.mem.slice(); S.mem[a] = o.acc; S.last = a; S.t = d + ": copy " + o.acc + " from the accumulator to box " + a + "."; }
      else if (op === "JUMP") { S.pc = a; S.t = d + ": the next instruction is in box " + a + "."; }
      else if (op === "JZERO") { if (o.acc === 0) S.pc = a; S.t = d + ": the accumulator is " + o.acc + (o.acc === 0 ? ", so jump to box " + a + "." : ", not 0, so carry on."); }
      else if (op === "PRINT") { S.out = o.out.concat(o.acc); S.t = d + ": show " + o.acc + "."; }
      else if (op === "STOP") { S.off = true; S.pc = o.pc; S.t = "STOP: finished after " + S.n + " instructions."; }
      else { S.off = true; S.pc = o.pc; S.t = "Box " + o.pc + " holds " + b + ", which is not an instruction. The machine crashes. A STOP is probably missing."; }
      if (!S.off && S.n >= 2000) { S.off = true; S.t = "Stopped after 2,000 instructions. This looks like an infinite loop."; }
    }
    function show(typing) {
      cells.forEach(function (c, i) { c[0].classList.toggle("ip", i === S.pc); c[0].classList.toggle("hit", i === S.last); c[2].textContent = bin(S.mem[i], 8); if (!typing) { var o = assemble(src[i] || ""); c[1].value = o === S.mem[i] || o === null ? src[i] || "" : S.mem[i]; } });
      info.innerHTML = "<div><dt>Program counter</dt><dd>" + S.pc + "</dd></div><div><dt>Accumulator</dt><dd>" + S.acc + "</dd></div><div><dt>Instructions run</dt><dd>" + fmt(S.n) + "</dd></div>"; out.textContent = S.out.slice(-60).join("  "); s.textContent = S.t; back.disabled = !hist.length; step.disabled = S.off;
    }
    reset();
  };

  /* ---------- 7. High-level code and its instructions ---------- */
  W.mapping = function (w) {
    var D = [["Assignment", ["total = price + tax"], [["LOAD 12", 0], ["ADD 13", 0], ["STORE 14", 0]], "Box 12 is price, 13 is tax and 14 is total. One line became three instructions."],
      ["If", ["if x == 0:", "    y = 1", "print(y)"], [["LOAD 12", 0], ["JZERO 3", 0], ["JUMP 5", 0], ["LOAD 14", 1], ["STORE 13", 1], ["LOAD 13", 2], ["PRINT", 2]], "Box 12 is x, 13 is y and 14 holds the number 1. The processor has no “if”. It can only jump over the lines that shouldn't run."],
      ["While", ["while n != 0:", "    print(n)", "    n = n - 1", "print(99)"], [["LOAD 12", 0], ["JZERO 8", 0], ["LOAD 12", 1], ["PRINT", 1], ["LOAD 12", 2], ["SUB 13", 2], ["STORE 12", 2], ["JUMP 0", 0], ["LOAD 14", 3], ["PRINT", 3]], "Box 12 is n, 13 holds 1 and 14 holds 99. The line “while” owns the test at the top and the jump back at the bottom."]];
    var a = el("div"), s = say(); add(w, options(D.map(function (d) { return d[0]; }), 0, make, "Choose code"), a, s);
    function make(k) {
      var d = D[k], two = el("div", "two tight map"), L = el("ol", "code num"), R = el("ol", "code num zero"); a.textContent = "";
      function pick(i) { $$("li", L).forEach(function (l, j) { l.classList.toggle("hit", j === i); $("button", l).setAttribute("aria-pressed", String(i === j)); }); $$("li", R).forEach(function (l, j) { l.classList.toggle("hit", d[2][j][1] === i); }); }
      d[1].forEach(function (t, i) { L.appendChild(add(el("li"), btn(t, function () { pick(i); }))); }); d[2].forEach(function (t) { R.appendChild(el("li", "", t[0])); });
      add(a, add(two, L, R)); s.textContent = d[3]; pick(0);
    }
    make(0);
  };

  /* ---------- 8. Cost of translating, and kinds of error ---------- */
  W.cost = function (w) {
    var jit = w.hasAttribute("data-jit"), r = el("input"), l = el("label", "range"), b = el("b"), bars = el("div", "bars"), s = say(); r.type = "range"; r.min = 0; r.max = 60; r.value = 20; r.setAttribute("aria-label", "Rounds of the loop"); add(l, document.createTextNode("Rounds "), b, r); add(w, l, bars, s);
    function show() {
      var n = Math.round(1000 * Math.pow(10, r.value / 20)), k = n / 1000, T = [["Compiler", 3 + k * .001, "3 s to translate"], ["Interpreter", .1 + k * .03, "starts at once"]]; if (jit) T.push(["JIT", k <= 40 ? .1 + k * .03 : .1 + 1.2 + .5 + (k - 40) * .0015, k <= 40 ? "still interpreting" : "hot loop compiled"]);
      var mx = Math.max.apply(0, T.map(function (t) { return t[1]; })), best = T.slice().sort(function (x, y) { return x[1] - y[1]; })[0]; b.textContent = fmt(n);
      bars.innerHTML = T.map(function (t) { return "<div><span>" + t[0] + "<small>" + t[2] + "</small></span><i><u style='width:" + Math.max(1, t[1] / mx * 100) + "%'></u></i><b>" + t[1].toFixed(1) + " s</b></div>"; }).join(""); s.textContent = best[0] + " finishes first at " + fmt(n) + " rounds.";
    }
    r.addEventListener("input", show); show();
  };
  W.errors = function (w) {
    var K = ["Syntax", "Run-time", "Logic"], D = [["print(\"Hello\"", 0, "The closing bracket is missing. The text doesn't follow the grammar, so nothing can run."], ["average = total / 0", 1, "The grammar is fine. The division fails when the line runs."], ["area = width + height", 2, "It runs without complaint, but the area of a rectangle is width × height."], ["for = 5", 0, "“for” is a reserved word in Python, so it can't be a name."], ["numbers = [4, 8, 15]\nprint(numbers[3])", 1, "Positions start at 0, so the last one is 2. Python finds out only when it runs the line."], ["# is this person an adult (18 or over)?\nadult = age > 18", 2, "Someone who is exactly 18 is left out. It should be >=."]], right = 0, done = 0, s = say(); s.textContent = "Which kind of error is each one?";
    D.forEach(function (d) {
      var x = el("div", "srt"), c = el("div", "chips"), y = el("p", "why"); add(x, el("pre", "", d[0]), c);
      K.forEach(function (k, i) { c.appendChild(btn(k, function () { $$("button", c).forEach(function (b, j) { b.disabled = true; if (j === d[1]) b.classList.add("right"); else if (j === i) b.classList.add("wrong"); }); var ok = i === d[1]; y.innerHTML = "<b>" + (ok ? "Correct. " : "Not quite. ") + "</b>"; if (!ok) y.classList.add("no"); y.appendChild(document.createTextNode(d[2])); x.appendChild(y); if (ok) right++; done++; s.textContent = right + " of " + done + " right" + (done === D.length ? ". Logic errors are the hardest, because no tool complains." : "."); })); }); w.appendChild(x);
    }); w.appendChild(s);
  };

  /* ---------- 9. A small compiler ---------- */
  function lex(src) {
    var t = [], i = 0; while (i < src.length) { var c = src[i], m; if (/\s/.test(c)) { i++; continue; } if (m = /^\d+(\.\d+)?/.exec(src.slice(i))) t.push({ k: "number", v: m[0], p: i }); else if (m = /^[A-Za-z_]\w*/.exec(src.slice(i))) t.push({ k: "name", v: m[0], p: i }); else if (/[-+*\/()=]/.test(c)) { m = [c]; t.push({ k: c === "=" ? "assign" : /[()]/.test(c) ? "bracket" : "operator", v: c, p: i }); } else throw { m: "Unknown character “" + c + "”.", p: i, stage: "Lexer" }; i += m[0].length; } return t;
  }
  function parse(t, end) {
    var i = 0; function pk() { return t[i] && t[i].v; } function err(m) { throw { m: m, p: t[i] ? t[i].p : end, stage: "Parser" }; }
    function expr() { var a = term(); while (pk() === "+" || pk() === "-") { var o = t[i++].v; a = { k: "bin", v: o, a: a, b: term() }; } return a; }
    function term() { var a = fac(); while (pk() === "*" || pk() === "/") { var o = t[i++].v; a = { k: "bin", v: o, a: a, b: fac() }; } return a; }
    function fac() { var x = t[i]; if (!x) err("The line ends too early. A number, a name or “(” should come next."); if (x.k === "number") { i++; return { k: "num", v: x.v }; } if (x.k === "name") { i++; return { k: "name", v: x.v }; } if (x.v === "(") { i++; var e = expr(); if (pk() !== ")") err("A closing bracket is missing."); i++; return e; } if (x.v === "-") { i++; return { k: "neg", v: "−", a: fac() }; } err("“" + x.v + "” can't stand here. A number, a name or “(” should come next."); }
    if (!t.length) err("Type a line of code."); var r; if (t[0].k === "name" && t[1] && t[1].k === "assign") { i = 2; r = { k: "set", v: "=", a: { k: "name", v: t[0].v }, b: expr() }; } else r = expr(); if (i < t.length) err(t[i].v === ")" ? "This closing bracket has no partner." : t[i].v === "=" ? "Only a name can stand to the left of “=”." : "“" + t[i].v + "” comes too soon. An operator such as + is missing."); return r;
  }
  function neat(x) { return String(+x.toPrecision(12)); }
  function fold(n, log) {
    if (!n || n.k === "num" || n.k === "name") return n; if (n.k === "set") return { k: "set", v: "=", a: n.a, b: fold(n.b, log) }; var a = fold(n.a, log);
    if (n.k === "neg") { return a.k === "num" ? { k: "num", v: neat(-a.v) } : { k: "neg", v: n.v, a: a }; } var b = fold(n.b, log), A = a.k === "num" ? +a.v : null, B = b.k === "num" ? +b.v : null, o = n.v;
    if (A !== null && B !== null && !(o === "/" && B === 0)) { var v = neat(o === "+" ? A + B : o === "-" ? A - B : o === "*" ? A * B : A / B); log.push(a.v + " " + o + " " + b.v + " is always " + v); return { k: "num", v: v }; }
    if ((o === "*" || o === "/") && B === 1 || (o === "+" || o === "-") && B === 0) { log.push("“" + o + " " + b.v + "” changes nothing"); return a; } if (o === "*" && A === 1 || o === "+" && A === 0) { log.push("“" + a.v + " " + o + "” changes nothing"); return b; }
    return { k: "bin", v: o, a: a, b: b };
  }
  function tac(n) { var out = [], c = 0; function g(x) { if (x.k === "num" || x.k === "name") return x.v; if (x.k === "neg") { var q = g(x.a); out.push("t" + ++c + " = 0 - " + q); return "t" + c; } var a = g(x.a), b = g(x.b); out.push("t" + ++c + " = " + a + " " + x.v + " " + b); return "t" + c; } if (n.k === "set") { var r = g(n.b); out.push(n.a.v + " = " + r); } else { var e = g(n); out.push("result = " + e); } return out; }
  function tree(root) {
    var x = 0, dmax = 0, nodes = [], links = []; function lay(n, d) { dmax = Math.max(dmax, d); var kids = [n.a, n.b].filter(Boolean), xs = kids.map(function (k) { return lay(k, d + 1); }), wd = Math.max(46, n.v.length * 10 + 24), cx; if (!kids.length) { cx = x + wd / 2; x += wd + 18; } else if (kids.length === 1) cx = xs[0]; else cx = (xs[0] + xs[1]) / 2; xs.forEach(function (q) { links.push([cx, d, q, d + 1]); }); nodes.push([cx, d, n, wd]); return cx; } lay(root, 0);
    var W0 = Math.max(x, 60), Y = function (d) { return 26 + d * 66; }; return "<svg style='width:100%;max-width:" + W0 + "px;min-width:" + Math.round(W0 * .72) + "px' viewBox='-3 0 " + (W0 + 6) + " " + (Y(dmax) + 28) + "' role='img' aria-label='Syntax tree'>" + links.map(function (l) { return "<path class='w' d='M" + l[0] + " " + Y(l[1]) + "L" + l[2] + " " + Y(l[3]) + "'/>"; }).join("") + nodes.map(function (n) { var leaf = !n[2].a; return "<rect class='" + (leaf ? "leaf" : "g") + "' x='" + (n[0] - n[3] / 2) + "' y='" + (Y(n[1]) - 19) + "' width='" + n[3] + "' height='38' rx='" + (leaf ? 9 : 19) + "'/><text" + (leaf ? " class='lf'" : "") + " x='" + n[0] + "' y='" + (Y(n[1]) + 6) + "'>" + esc(n[2].v) + "</text>"; }).join("") + "</svg>";
  }
  function oops(e, src) { return "<p class='bad'><b>" + e.stage + " error:</b> " + esc(e.m) + "</p><pre>" + esc(src) + "\n" + new Array(e.p + 1).join(" ") + "^</pre>"; }
  W.compiler = function (w) {
    var o = el("div", "comp"), stage = 0, src = "total = price + tax * (60 * 60)", N = ["1. Tokens", "2. Tree", "3. Instructions", "4. Optimised"], f = field("One line of code", src, { type: "text", maxlength: 60, spellcheck: "false", autocapitalize: "off" }, function (v) { src = v; show(); });
    function to(s) { return function () { f.input.value = src = s; show(); }; }
    add(w, f, chips(btn("a = (b + c) * 2", to("a = (b + c) * 2")), btn("a = b + c * 2", to("a = b + c * 2")), btn("a = b + * 2", to("a = b + * 2"))), options(N, 0, function (i) { stage = i; show(); }, "Stage"), o); f.classList.add("wide");
    function show() {
      try {
        var t = lex(src); if (stage === 0) { o.innerHTML = "<p>The <b>lexer</b> groups characters into words, called tokens, and labels each one.</p><div class='toks'>" + t.map(function (x) { return "<span class='" + x.k + "'><b>" + esc(x.v) + "</b><small>" + x.k + "</small></span>"; }).join("") + "</div>"; return; }
        var a = parse(t, src.length); if (stage === 1) { o.innerHTML = "<p>The <b>parser</b> finds the structure. Whatever is lowest in the tree is worked out first.</p><div class='scroll pic tree'>" + tree(a) + "</div>"; return; }
        if (stage === 2) { o.innerHTML = "<p>The <b>code generator</b> walks through the tree from the bottom up and writes one simple instruction for each operator.</p><pre>" + esc(tac(a).join("\n")) + "</pre>"; return; }
        var log = [], b = fold(a, log), n = tac(a).length, m = tac(b).length; o.innerHTML = "<p>The <b>optimiser</b> does work now so that it needn't be done on every run.</p><pre>" + esc(tac(b).join("\n")) + "</pre><p class='ok'>" + (log.length ? log.map(esc).join(". ") + ". <b>" + n + " instructions became " + m + ".</b>" : "Nothing to improve here. Try adding “* 1” or “+ 2 * 3”.") + "</p>";
      } catch (e) { if (!e.stage) throw e; o.innerHTML = oops(e, src); }
    }
    show();
  };
  W.pipeline = function (w) {
    var F = [["hello.c", "You", "Source code: text that you wrote.", "#include <stdio.h>\nint main(void) {\n    printf(\"Hello\\n\");\n    return 0;\n}"], ["hello.i", "Preprocessor", "Still C, but the #include line has been replaced by the text of stdio.h, hundreds of lines long.", "…\nextern int printf(const char *, ...);\n…\nint main(void) {\n    printf(\"Hello\\n\");\n    return 0;\n}"], ["hello.s", "Compiler", "Assembly language for one kind of processor. This is where tokens, trees and optimising happen.", "main:\n    …\n    lea   rdi, message\n    call  puts\n    …\n    ret"], ["hello.o", "Assembler", "Machine code, but with a gap: the address of puts isn't known yet.", "48 8D 3D  ?? ?? ?? ??\nE8        ?? ?? ?? ??"], ["hello", "Linker", "A complete program file. The linker connects your code to the library that contains puts.", "your code  +  start-up code  +  link to the C library"], ["a running process", "Loader", "The operating system copies the file into memory, gives it space of its own and sets the program counter to its first instruction.", "memory:  [ code ][ data ][ heap →      ← stack ]"]];
    var names = el("ol", "stages"), h = el("h3"), p = el("p", "say"), c = el("pre"); F.forEach(function (f) { names.appendChild(el("li", "", f[1])); }); add(w, names, h, p, c);
    player(w, function (f, i) { $$("li", names).forEach(function (l, j) { l.className = j === i ? "now" : j < i ? "done" : ""; }); h.textContent = f[0]; p.textContent = f[2]; c.textContent = f[3]; }, 2600).load(F);
  };

  /* ---------- 10. A stack machine ---------- */
  W.vm = function (w) {
    var src = "total = price + tax * 2", vars = { price: 50, tax: 4 }, f = field("One line of code", src, { type: "text", maxlength: 48, spellcheck: "false", autocapitalize: "off" }, function (v) { src = v; make(); }), vs = el("div", "row"), code = el("ol", "code num zero"), stack = el("div", "stack"), s = say(), e = el("div"); f.classList.add("wide");
    var body = add(el("div"), add(el("div", "two tight"), code, add(el("div", "stackbox"), el("small", "lbl", "Stack"), stack)), s); add(w, f, vs, e, body);
    var P = player(body, function (x) { light(code, x.l); stack.innerHTML = x.s.map(function (v) { return "<span>" + esc(v) + "</span>"; }).join(""); s.textContent = x.t; }, 1100);
    function make() {
      try {
        var a = parse(lex(src), src.length), ops = [], names = []; (function g(n) { if (n.k === "num") ops.push(["PUSH", +n.v]); else if (n.k === "name") { ops.push(["LOAD", n.v]); if (names.indexOf(n.v) < 0) names.push(n.v); } else if (n.k === "neg") { g(n.a); ops.push(["NEGATE"]); } else if (n.k === "set") { g(n.b); ops.push(["STORE", n.a.v]); } else { g(n.a); g(n.b); ops.push([{ "+": "ADD", "-": "SUBTRACT", "*": "MULTIPLY", "/": "DIVIDE" }[n.v]]); } })(a);
        vs.textContent = ""; names.forEach(function (n) { if (vars[n] == null) vars[n] = 3; vs.appendChild(field(n, vars[n], { type: "number" }, function (v) { vars[n] = +v || 0; run(); })); });
        code.textContent = ""; ops.forEach(function (o) { code.appendChild(el("li", "", o.join(" "))); }); e.innerHTML = ""; body.hidden = false; run();
      } catch (x) { if (!x.stage) throw x; body.hidden = true; vs.textContent = ""; e.innerHTML = oops(x, src); }
      function run() {
        var st = [], F = [{ l: -1, s: [], t: "The bytecode is ready. The stack is empty." }];
        for (var i = 0; i < ops.length; i++) { var o = ops[i], t; if (o[0] === "PUSH") { st = st.concat(o[1]); t = "Put " + o[1] + " on top."; } else if (o[0] === "LOAD") { st = st.concat(vars[o[1]]); t = "Look up " + o[1] + " and put its value, " + vars[o[1]] + ", on top."; } else if (o[0] === "STORE") { t = "Take " + st[st.length - 1] + " off and save it as " + o[1] + "."; st = st.slice(0, -1); } else if (o[0] === "NEGATE") { var q = -st[st.length - 1]; st = st.slice(0, -1).concat(q); t = "Turn the top value into " + q + "."; } else { var b = st[st.length - 1], c = st[st.length - 2], op = { ADD: "+", SUBTRACT: "−", MULTIPLY: "×", DIVIDE: "÷" }[o[0]]; if (o[0] === "DIVIDE" && b === 0) { F.push({ l: i, s: st, t: "Run-time error: division by zero. The bytecode was fine; the value wasn't." }); break; } var r = +neat(o[0] === "ADD" ? c + b : o[0] === "SUBTRACT" ? c - b : o[0] === "MULTIPLY" ? c * b : c / b); st = st.slice(0, -2).concat(r); t = "Take two values off, work out " + c + " " + op + " " + b + " = " + r + ", and put it back."; } F.push({ l: i, s: st, t: t }); } P.load(F);
      }
    }
    make();
  };
  /* ---------- Chapters 3 to 9 ---------- */
  function slider(name, min, max, v, fn) { var l = el("label", "range"), r = el("input"), b = el("b"); r.type = "range"; r.min = min; r.max = max; r.value = v; r.setAttribute("aria-label", name); add(l, document.createTextNode(name + " "), b, r); l.sync = function () { b.textContent = String(r.value).replace("-", "−"); }; l.sync(); r.addEventListener("input", function () { l.sync(); fn(+r.value); }); l.get = function () { return +r.value; }; l.input = r; return l; }
  W.ladder = function (w) {
    var R = [["if points >= 90:", 90, "excellent"], ["elif points >= 70:", 70, "good"], ["elif points >= 50:", 50, "passed"], ["else:", -1, "failed"]], box = el("div", "rungs"), s = say(), sl = slider("points", 0, 100, 76, show); add(w, sl, box, s);
    function show() {
      var p = sl.get(), hit = -1; R.forEach(function (x, i) { if (hit < 0 && p >= x[1]) hit = i; });
      box.innerHTML = R.map(function (x, i) { var st = i < hit ? "false" : i === hit ? (i === 3 ? "runs" : "true") : "not checked"; return "<div class='" + (i === hit ? "hit" : i > hit ? "off" : "") + "'><code>" + esc(x[0]) + "\n    print(\"" + x[2] + "\")</code><b>" + st + "</b></div>"; }).join(""); s.textContent = "Prints “" + R[hit][2] + "”. Python checked " + Math.min(hit + 1, 3) + (hit ? " conditions" : " condition") + " and ran one block.";
    } show();
  };
  W.logic = function (w) {
    var v = [true, false], row = el("div", "bitrow"), out = el("div"), bs = ["a", "b"].map(function (n, i) { var b = btn("", function () { v[i] = !v[i]; show(); }, "bitb"); row.appendChild(b); return b; }); add(w, row, out);
    function show() {
      bs.forEach(function (b, i) { b.innerHTML = "<small>" + "ab"[i] + "</small><b>" + (v[i] ? "True" : "False") + "</b>"; b.setAttribute("aria-pressed", String(v[i])); }); var a = v[0], b = v[1];
      out.innerHTML = "<table class='logic'><tbody>" + [["a and b", a && b, "both must be true"], ["a or b", a || b, "one is enough"], ["not a", !a, "turned round"], ["a and not b", a && !b, "a, but without b"], ["not (a or b)", !(a || b), "neither of them"]].map(function (x) { return "<tr><td><code>" + x[0] + "</code></td><td><b class='" + (x[1] ? "t" : "f") + "'>" + (x[1] ? "True" : "False") + "</b></td><td>" + x[2] + "</td></tr>"; }).join("") + "</tbody></table>";
    } show();
  };
  W.rangeline = function (w) {
    var a = slider("start", 0, 20, 2, show), b = slider("stop", 0, 20, 14, show), c = slider("step", -5, 5, 3, show), line = el("div", "nline"), s = say(), box = el("div", "sliders"); add(box, a, b, c); add(w, box, line, s);
    function show() {
      var st = c.get(), on = [], i; if (st === 0) { line.innerHTML = ""; s.textContent = "The step can't be 0. Python would stop with a ValueError."; return; }
      for (i = a.get(); st > 0 ? i < b.get() : i > b.get(); i += st) on.push(i); var h = ""; for (i = 0; i <= 20; i++) h += "<span class='" + (on.indexOf(i) >= 0 ? "on " : "") + (i === b.get() ? "stop" : "") + "'>" + i + "</span>"; line.innerHTML = h;
      s.innerHTML = "<code>range(" + a.get() + ", " + b.get() + (st === 1 ? "" : ", " + st) + ")</code> gives " + (on.length ? "<b>" + on.join(", ") + "</b>, so " + on.length + (on.length === 1 ? " round." : " rounds.") : "nothing, so the loop has no rounds.") + " The dashed number is the stop value.";
    } show();
  };
  W.slicer = function (w) {
    var T = "programming", a = slider("start", 0, 11, 3, show), b = slider("stop", 0, 11, 7, show), g = el("div", "slice"), s = say(), box = el("div", "sliders"); add(box, a, b); add(w, box, g, s);
    function show() { var i = a.get(), j = b.get(), h = "<i>0</i>"; T.split("").forEach(function (c, k) { h += "<span class='" + (k >= i && k < j ? "on" : "") + "'>" + c + "</span><i class='" + (k + 1 === i || k + 1 === j ? "cut" : "") + "'>" + (k + 1) + "</i>"; }); g.innerHTML = h; if (i === 0 || j === 0) $("i", g).className = "cut"; s.innerHTML = "<code>\"" + T + "\"[" + i + ":" + j + "]</code> is <code>\"" + T.slice(i, Math.max(i, j)) + "\"</code>" + (j <= i ? ", an empty text, because the stop isn't after the start." : ", " + (j - i) + (j - i === 1 ? " character." : " characters.")); }
    show();
  };
  W.searching = function (w) {
    var A = [3, 7, 9, 12, 15, 18, 21, 26, 30, 34, 37, 41, 45, 48, 52, 57], m = 1, want = 41, row = el("div", "cellsrow sm"), s = say(); add(w, options(["Linear", "Binary"], 1, function (i) { m = i; make(); }, "Method"), add(el("div", "row"), field("Look for", want, { type: "number" }, function (v) { want = +v; make(); })), row, s);
    var P = player(w, function (f) { row.innerHTML = A.map(function (x, i) { return "<span class='" + (i === f.i ? f.ok ? "best" : "cur" : "") + (i < f.a || i > f.b ? " gone" : "") + "'>" + x + "</span>"; }).join(""); s.textContent = f.t; }, 900);
    function make() {
      var F = [{ i: -1, a: 0, b: 15, t: "16 sorted numbers. Where is " + want + "?" }], n = 0, a = 0, b = 15, c;
      if (m === 0) { for (c = 0; c < 16; c++) { n++; if (A[c] === want) { F.push({ i: c, a: c, b: 15, ok: 1, t: "Found at position " + c + " after " + n + (n === 1 ? " look." : " looks.") }); break; } F.push({ i: c, a: c, b: 15, t: A[c] + " isn't " + want + ". Next." }); } if (c === 16) F.push({ i: -1, a: 99, b: 0, t: want + " isn't in the list. That took 16 looks." }); }
      else { while (a <= b) { c = (a + b) >> 1; n++; if (A[c] === want) { F.push({ i: c, a: a, b: b, ok: 1, t: "Found at position " + c + " after " + n + (n === 1 ? " look." : " looks.") }); break; } F.push({ i: c, a: a, b: b, t: "The middle is " + A[c] + ", which is too " + (A[c] < want ? "small. Forget everything up to it." : "large. Forget everything from it on.") }); if (A[c] < want) a = c + 1; else b = c - 1; } if (a > b) F.push({ i: -1, a: 99, b: 0, t: "Nothing is left, so " + want + " isn't in the list. That took " + n + " looks." }); }
      P.load(F);
    } make();
  };
  W.sorting = function (w) {
    var M = ["Selection", "Insertion"].concat(w.hasAttribute("merge") ? ["Merge"] : []), D = [[7, 3, 9, 2, 12, 5, 10, 1, 8, 4, 11, 6], [1, 2, 3, 5, 4, 6, 7, 8, 10, 9, 11, 12], [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]], m = M.length - 1 === 2 ? 2 : 0, d = 0, g = el("div", "sortbars"), s = say();
    add(w, options(M, m, function (i) { m = i; make(); }, "Method"), options(["Random", "Nearly sorted", "Reversed"], 0, function (i) { d = i; make(); }, "Data"), g, s);
    var P = player(w, function (f) { g.innerHTML = f.a.map(function (x, i) { return "<span class='" + (f.c.indexOf(i) >= 0 ? "cur " : "") + (f.d(i) ? "ok" : "") + "' style='height:" + (14 + x * 11) + "px'><b>" + x + "</b></span>"; }).join(""); s.textContent = f.t + " Comparisons: " + f.n + "."; }, 260);
    function make() {
      var a = D[d].slice(), n = 0, F = [], N = a.length, snap = function (c, done, t) { F.push({ a: a.slice(), c: c, d: done, n: n, t: t }); }, no = function () { return false; }; snap([], no, "Ready."); var i, j, k, t;
      if (m === 0) { for (i = 0; i < N - 1; i++) { k = i; var dn = (function (q) { return function (x) { return x < q; }; })(i); for (j = i + 1; j < N; j++) { n++; if (a[j] < a[k]) k = j; snap([j, k], dn, "Smallest so far: " + a[k] + "."); } t = a[i]; a[i] = a[k]; a[k] = t; snap([i], (function (q) { return function (x) { return x <= q; }; })(i), a[i] + " goes to place " + (i + 1) + "."); } }
      else if (m === 1) { for (i = 1; i < N; i++) { j = i; var v = a[i]; while (j > 0) { n++; if (a[j - 1] <= v) { snap([j - 1, j], no, v + " is in its place."); break; } t = a[j]; a[j] = a[j - 1]; a[j - 1] = t; j--; snap([j], no, "Push " + v + " to the left."); } } }
      else { for (var z = 1; z < N; z *= 2) for (i = 0; i < N; i += 2 * z) { var mid = Math.min(i + z, N), e = Math.min(i + 2 * z, N), L = a.slice(i, mid), R = a.slice(mid, e); if (!R.length) continue; k = i; while (L.length || R.length) { if (L.length && R.length) { n++; a[k] = L[0] <= R[0] ? L.shift() : R.shift(); } else a[k] = L.length ? L.shift() : R.shift(); for (j = 0; j < L.length; j++) a[k + 1 + j] = L[j]; for (j = 0; j < R.length; j++) a[k + 1 + L.length + j] = R[j]; snap([k], no, "Merge places " + (i + 1) + " to " + e + "."); k++; } } }
      snap([], function () { return true; }, "Sorted."); P.load(F);
    } make();
  };
  W.growthrace = function (w) {
    var l = el("label", "range"), r = el("input"), b = el("b"), bars = el("table", "logic"), s = say(); r.type = "range"; r.min = 3; r.max = 24; r.value = 10; r.setAttribute("aria-label", "Items"); add(l, document.createTextNode("n "), b, r); add(w, l, bars, s); r.addEventListener("input", show);
    function time(x) { var t = x / 1e7; return t < 1e-3 ? "under 1 ms" : t < 1 ? Math.round(t * 1000) + " ms" : t < 90 ? t.toFixed(1) + " s" : t < 5400 ? Math.round(t / 60) + " min" : t < 172800 ? Math.round(t / 3600) + " hours" : t < 6.3e7 ? fmt(Math.round(t / 86400)) + " days" : fmt(Math.round(t / 31556952)) + " years"; }
    function show() { var p = +r.value, n = Math.pow(2, p); b.textContent = fmt(n); bars.innerHTML = "<thead><tr><th>Growth</th><th>Steps</th><th>Time</th></tr></thead><tbody>" + [["O(1)", 1], ["O(log n)", p], ["O(n)", n], ["O(n log n)", n * p], ["O(n²)", n * n]].map(function (x) { var t = x[1] / 1e7; return "<tr><td><b>" + x[0] + "</b></td><td>" + fmt(x[1]) + "</td><td class='" + (t > 60 ? "slow" : "") + "'>" + time(x[1]) + "</td></tr>"; }).join("") + "</tbody>"; s.textContent = "At 10 million steps per second, roughly what Python manages."; } show();
  };
  W.fibtree = function (w) {
    var sl = slider("n", 1, 6, 5, show), pic = el("div", "scroll pic tree"), s = say(); add(w, sl, pic, s);
    function show() { var seen = {}, calls = 0, mk = function (n) { calls++; seen[n] = (seen[n] || 0) + 1; return n < 2 ? { v: "fib(" + n + ")" } : { v: "fib(" + n + ")", a: mk(n - 1), b: mk(n - 2) }; }, t = mk(sl.get()), fib = [0, 1, 1, 2, 3, 5, 8][sl.get()]; pic.innerHTML = tree(t); s.textContent = calls + (calls === 1 ? " call" : " calls") + " to find out that fib(" + sl.get() + ") = " + fib + "." + (seen[2] > 1 ? " fib(2) alone was worked out " + seen[2] + " times." : ""); } show();
  };
  W.flood = function (w) {
    var C = ["S..#....", "#.#...#.", "..#.#.#.", ".##.#...", "....##.G"], H = C.length, WW = C[0].length, g = el("div", "flood"), s = say(); g.style.gridTemplateColumns = "repeat(" + WW + ", 1fr)"; add(w, g, s); var dist = { 0: 0 }, from = {}, q = [0], max = 0, goal;
    while (q.length) { var k = q.shift(), r = Math.floor(k / WW), c = k % WW; max = Math.max(max, dist[k]); [[-1, 0], [0, 1], [1, 0], [0, -1]].forEach(function (d) { var y = r + d[0], x = c + d[1], n = y * WW + x; if (y < 0 || x < 0 || y >= H || x >= WW || C[y][x] === "#" || dist[n] != null) return; dist[n] = dist[k] + 1; from[n] = k; q.push(n); if (C[y][x] === "G") goal = n; }); }
    var way = [], z = goal; while (z != null) { way.push(z); z = from[z]; } var F = []; for (var i = 0; i <= dist[goal]; i++) F.push({ d: i, t: i === 0 ? "The water starts at S." : i === dist[goal] ? "The water has reached the goal after " + i + " steps." : "After " + i + (i === 1 ? " step" : " steps") + ", the water covers every square marked " + i + " or less." }); F.push({ d: dist[goal], way: 1, t: "Walk back from the goal, always to where the water came from. That's the shortest way." });
    player(w, function (f) { var h = ""; for (var y = 0; y < H; y++) for (var x = 0; x < WW; x++) { var n = y * WW + x, c = C[y][x], on = dist[n] != null && dist[n] <= f.d; h += "<span class='" + (c === "#" ? "b" : on ? (dist[n] === f.d && !f.way ? "wet new" : "wet") : "") + (f.way && way.indexOf(n) >= 0 ? " way" : "") + "'>" + (c === "S" || c === "G" ? c : on ? dist[n] : "") + "</span>"; } g.innerHTML = h; s.textContent = f.t; }, 600).load(F);
  };
  W._ui = { el: el, add: add, btn: btn, chips: chips, player: player, say: say, esc: esc, options: options, field: field, lines: lines, light: light, fmt: fmt };
  W._test = { lex: lex, parse: parse, fold: fold, tac: tac, assemble: assemble, decode: decode };
})();
