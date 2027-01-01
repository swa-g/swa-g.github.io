/* Interactive tools for Data Structures and Algorithms. Loaded after course-widgets.js, only on pages that use them. */
(function () {
  "use strict";
  var W = window.CourseWidgets, U = W._ui, el = U.el, add = U.add, btn = U.btn, esc = U.esc;
  function num(w, label, fn, v) { var f = U.field(label, v == null ? "" : v, { type: "number", inputmode: "numeric" }, function () {}); f.input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); fn(); } }); w.appendChild(f); return f.input; }
  function svg(w, h, inner, label) { return "<div class='wide'><svg class='ds' viewBox='0 0 " + w + " " + h + "' style='max-width:" + w + "px;min-width:" + Math.min(w, 300) + "px' role='img' aria-label='" + esc(label) + "'>" + inner + "</svg></div>"; }
  function node(x, y, t, cls, sub) { return "<g class='" + (cls || "") + "'><circle cx='" + x + "' cy='" + y + "' r='19'/><text x='" + x + "' y='" + (y + 5) + "'>" + esc(t) + "</text>" + (sub != null ? "<text class='sub' x='" + x + "' y='" + (y > 150 ? y + 35 : y - 25) + "'>" + esc(sub) + "</text>" : "") + "</g>"; }
  function line(a, b, cls, t) { var x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; return "<path class='edge " + (cls || "") + "' d='M" + a[0] + " " + a[1] + "L" + b[0] + " " + b[1] + "'/>" + (t != null ? "<g class='wt'><rect x='" + (x - 11) + "' y='" + (y - 10) + "' width='22' height='20' rx='6'/><text x='" + x + "' y='" + (y + 5) + "'>" + t + "</text></g>" : ""); }
  function chipsrow(label, list, hot) { return "<p class='dsrow'><small>" + label + "</small>" + (list.length ? list.map(function (x, i) { return "<span" + (hot === i ? " class='hot'" : "") + ">" + esc(x) + "</span>"; }).join("") : "<em>empty</em>") + "</p>"; }

  /* ---------- Array and linked list: insert at a position ---------- */
  W.insertrace = function (w) {
    var items = ["A", "B", "C", "D", "E", "F"], at = 1, pic = el("div"), s = U.say(), P; var c = U.options(["front", "position 1", "middle", "end"], 1, function (i) { at = [0, 1, 3, 6][i]; make(); }, "Where"); add(w, c, pic, s);
    P = U.player(w, function (f) {
      var h = "", i; f.arr.forEach(function (x, j) { h += "<g class='" + (f.mv === j ? "on" : f.nw === j ? "new" : "") + "'><rect x='" + (10 + j * 52) + "' y='22' width='46' height='40' rx='8'/><text x='" + (33 + j * 52) + "' y='48'>" + (x || "") + "</text></g>"; });
      h += "<text class='cap' x='10' y='14'>Array: " + f.a + (f.a === 1 ? " item" : " items") + " moved</text><text class='cap' x='10' y='100'>Linked list: " + f.l + " steps walked, " + f.p + " arrows changed</text>";
      for (i = 0; i < 6; i++) { var x = 12 + i * 66; h += "<g class='" + (f.walk === i ? "on" : "") + "'><rect x='" + x + "' y='114' width='36' height='36' rx='8'/><text x='" + (x + 18) + "' y='138'>" + items[i] + "</text></g>"; if (i < 5 && !(f.link >= 1 && i === at - 1)) h += "<path class='edge arrow' d='M" + (x + 38) + " 132h24'/>"; }
      if (f.link >= 0) { var nx = at === 6 ? 342 : Math.max(12, 12 + at * 66 - 33); h += "<g class='new'><rect x='" + nx + "' y='180' width='36' height='36' rx='8'/><text x='" + (nx + 18) + "' y='204'>X</text></g>"; if (f.link >= 1 && at < 6) h += "<path class='edge arrow hot' d='M" + (nx + 34) + " 184L" + (12 + at * 66 + 16) + " 154'/>"; if (f.link >= 1 && at > 0) h += "<path class='edge arrow hot' d='M" + (12 + (at - 1) * 66 + 18) + " 152L" + (nx + 6) + " 178'/>"; }
      pic.innerHTML = svg(400, 222, "<defs><marker id='ah' viewBox='0 0 8 8' refX='6' refY='4' markerUnits='userSpaceOnUse' markerWidth='11' markerHeight='11' orient='auto'><path d='M0 0 8 4 0 8z'/></marker></defs>" + h, "An array and a linked list while X is inserted"); s.textContent = f.t;
    }, 700);
    function make() {
      var F = [], a = items.concat([""]), m = 0, i; F.push({ arr: a.slice(), a: 0, l: 0, p: 0, link: -1, t: "X is to go in at position " + at + "." });
      for (i = 6; i > at; i--) { a[i] = a[i - 1]; a[i - 1] = ""; m++; F.push({ arr: a.slice(), mv: i, a: m, l: 0, p: 0, link: -1, t: "The array needs a gap: " + a[i] + " moves one place to the right." }); }
      a[at] = "X"; F.push({ arr: a.slice(), nw: at, a: m, l: 0, p: 0, link: -1, t: "X goes into the gap. The array is done after " + m + (m === 1 ? " move." : " moves.") });
      for (i = 0; i < at; i++) F.push({ arr: a.slice(), a: m, l: i, p: 0, walk: i, link: -1, t: "The linked list walks from the front to the item before the gap." });
      F.push({ arr: a.slice(), a: m, l: Math.max(0, at - 1), p: 0, link: 0, t: "A new node is made, anywhere in memory." }); F.push({ arr: a.slice(), a: m, l: Math.max(0, at - 1), p: at === 0 || at === 6 ? 1 : 2, link: 1, t: at === 0 ? "X points to the old first node. Nothing else changes." : "Two arrows change, and no item moves." }); P.load(F);
    }
    make();
  };

  /* ---------- Hash table ---------- */
  W.hashtable = function (w) {
    var size = 7, data = [], pic = el("div", "buckets"), s = U.say(), f = U.field("Key", "kiwi", { maxlength: 12, autocapitalize: "off" }, function () { peek(); }), row = el("div", "chips fieldrow"); add(row, f, btn("Put in", put, "go"), btn("Clear", function () { data = []; size = 7; draw(-1); s.textContent = "Empty again."; })); add(w, row, s, pic);
    function code(k) { var h = 0; for (var i = 0; i < k.length; i++) h += k.charCodeAt(i); return h; }
    function work(k) { return k.split("").map(function (c) { return c.charCodeAt(0); }).join(" + ") + " = " + code(k); }
    function draw(hot) { var h = "", i; for (i = 0; i < size; i++) h += "<div class='" + (i === hot ? "hot" : "") + "'><small>" + i + "</small>" + data.filter(function (k) { return code(k) % size === i; }).map(function (k) { return "<span>" + esc(k) + "</span>"; }).join("") + "</div>"; pic.innerHTML = h; }
    function peek() { var k = f.input.value; if (!k) return; s.textContent = work(k) + ", and " + code(k) + " mod " + size + " = " + code(k) % size + ". So look in bucket " + code(k) % size + "."; draw(code(k) % size); }
    function put() { var k = f.input.value; if (!k) return; var b = code(k) % size, mates = data.filter(function (x) { return code(x) % size === b; }); if (data.indexOf(k) >= 0) { s.textContent = "“" + k + "” is already in bucket " + b + "."; return; } data.push(k); var t = "“" + k + "” goes into bucket " + b + "." + (mates.length ? " A collision: " + mates.join(", ") + (mates.length > 1 ? " are" : " is") + " there already, so the bucket keeps a small list." : ""); if (data.length > size * .75) { size = size * 2 + 1; t += " The table is more than three quarters full. It grows to " + size + " buckets, and every key gets a new place."; b = code(k) % size; } draw(b); s.textContent = t; f.input.select(); }
    f.input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); put(); } }); ["fig", "plum", "pear"].forEach(function (k) { data.push(k); }); peek();
  };

  /* ---------- Binary search tree, with or without balancing ---------- */
  W.bstree = function (w) {
    var avl = w.hasAttribute("balanced"), root = null, pic = el("div"), s = U.say(), row = el("div", "chips fieldrow"), i, P; w.appendChild(row); i = num(row, "Number", function () { go(1); }, 45); add(row, btn("Insert", function () { go(1); }, "go"), btn("Find", function () { go(0); }), btn("1 to 7 in order", function () { root = null; for (var k = 1; k <= 7; k++) root = ins(root, k); show(avl ? "The same seven numbers in sorted order, but the tree stays flat: height " + ht(root) + "." : "Sorted input is the worst case. The tree has become a list of height " + ht(root) + "."); }), btn("Start again", fresh)); add(w, pic, s);
    P = U.player(w, function (f) { pic.innerHTML = tree(f.r, f.path, f.hot); s.textContent = f.t; }, 800);
    function ht(n) { return n ? 1 + Math.max(ht(n.l), ht(n.r)) : 0; } function copy(n) { return n ? { v: n.v, l: copy(n.l), r: copy(n.r) } : null; }
    function rot(n, d) { var o = d === "l" ? "r" : "l", x = n[o]; n[o] = x[d]; x[d] = n; return x; }
    function fix(n) { if (!avl) return n; var b = ht(n.l) - ht(n.r); if (b > 1) { if (ht(n.l.l) < ht(n.l.r)) n.l = rot(n.l, "l"); return rot(n, "r"); } if (b < -1) { if (ht(n.r.r) < ht(n.r.l)) n.r = rot(n.r, "r"); return rot(n, "l"); } return n; }
    function ins(n, v) { if (!n) return { v: v, l: null, r: null }; if (v < n.v) n.l = ins(n.l, v); else if (v > n.v) n.r = ins(n.r, v); return fix(n); }
    function tree(r, path, hot) { var xs = [], n = 0, out = "", H = Math.max(1, ht(r)); (function walk(t, d) { if (!t) return; walk(t.l, d + 1); t.x = 30 + n++ * 46; t.y = 30 + d * 58; walk(t.r, d + 1); })(r, 0); (function e(t) { if (!t) return; [t.l, t.r].forEach(function (c) { if (c) out += line([t.x, t.y], [c.x, c.y], path.indexOf(c.v) > 0 ? "hot" : ""); e(c); }); })(r); (function d(t) { if (!t) return; out += node(t.x, t.y, t.v, t.v === hot ? "new" : path.indexOf(t.v) >= 0 ? "on" : ""); d(t.l); d(t.r); })(r); return svg(Math.max(300, 14 + n * 46), H * 58 + 6, out || "<text x='150' y='35'>empty</text>", "Tree of height " + ht(r)); }
    function show(t) { P.load([{ r: copy(root), path: [], t: t }]); }
    function go(put) {
      var v = parseInt(i.value, 10); if (isNaN(v)) { s.textContent = "Type a whole number first."; return; } var F = [], path = [], n = root, before = copy(root);
      while (n) { path.push(n.v); if (v === n.v) break; F.push({ r: before, path: path.slice(), t: v + (v < n.v ? " is smaller than " : " is greater than ") + n.v + ", so go " + (v < n.v ? "left." : "right.") }); n = v < n.v ? n.l : n.r; }
      if (n) F.push({ r: before, path: path.slice(), hot: v, t: "Found " + v + " after " + path.length + (path.length === 1 ? " comparison." : " comparisons.") }); else if (!put) F.push({ r: before, path: path, t: "There's nothing here. So " + v + " isn't in the tree, and that took " + path.length + " comparisons." });
      else { var h0 = JSON.stringify(strip(before)), plain = plainIns(copy(root), v); root = ins(root, v); F.push({ r: avl ? plain : copy(root), path: path, hot: v, t: "The empty place is found. " + v + " goes here." }); if (avl && JSON.stringify(strip(plain)) !== JSON.stringify(strip(root))) F.push({ r: copy(root), path: [], hot: v, t: "One side had become two levels deeper than the other, so the tree turned a few nodes round. Height now: " + ht(root) + "." }); }
      P.load(F); i.select();
    }
    function plainIns(n, v) { if (!n) return { v: v, l: null, r: null }; if (v < n.v) n.l = plainIns(n.l, v); else n.r = plainIns(n.r, v); return n; } function strip(n) { return n ? [n.v, strip(n.l), strip(n.r)] : 0; }
    function fresh() { root = null; [50, 30, 70, 20, 40, 60].forEach(function (v) { root = ins(root, v); }); show("Everything smaller is on the left, everything greater on the right."); } fresh();
  };

  /* ---------- Heap: a tree that lives in an array ---------- */
  W.heapview = function (w) {
    var h = [], pic = el("div"), s = U.say(), row = el("div", "chips fieldrow"), i, P; w.appendChild(row); i = num(row, "Number", push, 4); add(row, btn("Push", push, "go"), btn("Pop the smallest", pop)); add(w, pic, s);
    P = U.player(w, function (f) { var o = "", n = f.a.length, pos = function (k) { var d = Math.floor(Math.log2(k + 1)), c = Math.pow(2, d), j = k + 1 - c; return [200 + ((j + .5) / c - .5) * 380, 28 + d * 56]; }; f.a.forEach(function (_, k) { if (k) o += line(pos(k), pos((k - 1) >> 1), f.hot && f.hot.indexOf(k) >= 0 && f.hot.indexOf((k - 1) >> 1) >= 0 ? "hot" : ""); }); f.a.forEach(function (v, k) { var p = pos(k); o += node(p[0], p[1], v, f.hot && f.hot.indexOf(k) >= 0 ? "on" : ""); }); pic.innerHTML = svg(400, 60 + Math.floor(Math.log2(Math.max(1, n))) * 56, o, "Heap as a tree") + "<div class='cellsrow idx'>" + f.a.map(function (v, k) { return "<span class='" + (f.hot && f.hot.indexOf(k) >= 0 ? "cur" : "") + "'>" + v + "<small>" + k + "</small></span>"; }).join("") + "</div>"; s.textContent = f.t; }, 900);
    function snap(F, hot, t) { F.push({ a: h.slice(), hot: hot, t: t }); } function swap(a, b) { var t = h[a]; h[a] = h[b]; h[b] = t; }
    function push() { var v = parseInt(i.value, 10), F = []; if (isNaN(v) || h.length >= 15) { s.textContent = h.length >= 15 ? "Full enough. Pop a few first." : "Type a whole number first."; return; } h.push(v); var k = h.length - 1; snap(F, [k], v + " goes to the end of the array."); while (k) { var p = (k - 1) >> 1; if (h[p] <= h[k]) { snap(F, [k, p], "The parent " + h[p] + " isn't greater. " + v + " has found its place."); break; } snap(F, [k, p], "The parent " + h[p] + " is greater than " + v + ": swap them."); swap(k, p); k = p; } if (!k) snap(F, [0], v + " is at the top now, so it's the smallest."); P.load(F); i.select(); }
    function pop() { if (!h.length) return; var F = [], top = h[0]; snap(F, [0], "The smallest is always at the top: " + top + "."); var last = h.pop(); if (h.length) { h[0] = last; var k = 0; snap(F, [0], "The last item, " + last + ", fills the gap."); while (2 * k + 1 < h.length) { var c = 2 * k + 1; if (c + 1 < h.length && h[c + 1] < h[c]) c++; if (h[c] >= h[k]) { snap(F, [k], "Both children are at least " + h[k] + ". Done."); break; } snap(F, [k, c], "The smaller child is " + h[c] + ": swap them."); swap(k, c); k = c; } snap(F, [k], top + " is out, and the next smallest is at the top."); } else snap(F, [], "The heap is empty."); P.load(F); }
    [3, 8, 5, 12, 9, 6].forEach(function (v) { h.push(v); }); P.load([{ a: h.slice(), t: "Every parent is at most as large as its children. Node k has its children at 2k + 1 and 2k + 2." }]);
  };

  /* ---------- Graphs: breadth first, depth first, Dijkstra, smallest tree ---------- */
  var G = { p: { A: [40, 110], B: [130, 40], C: [130, 180], D: [225, 110], E: [320, 40], F: [320, 180], G: [395, 110] }, e: [["A", "B", 4], ["A", "C", 2], ["B", "D", 5], ["C", "D", 8], ["C", "F", 10], ["B", "E", 11], ["D", "E", 3], ["D", "F", 2], ["E", "G", 6], ["F", "G", 7], ["B", "C", 1]] };
  function near(x) { return G.e.filter(function (e) { return e[0] === x || e[1] === x; }).map(function (e) { return [e[0] === x ? e[1] : e[0], e[2]]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }); }
  function paintG(f, weights) { var o = ""; G.e.forEach(function (e) { var k = e[0] + e[1], r = e[1] + e[0], on = (f.tree || []).some(function (t) { return t === k || t === r; }); o += line(G.p[e[0]], G.p[e[1]], on ? "hot" : f.off && f.off.indexOf(k) >= 0 ? "off" : "", weights ? e[2] : null); }); Object.keys(G.p).forEach(function (n) { o += node(G.p[n][0], G.p[n][1], n, n === f.cur ? "new" : (f.done || []).indexOf(n) >= 0 ? "on" : (f.seen || []).indexOf(n) >= 0 ? "seen" : "", f.d ? (f.d[n] == null ? "∞" : f.d[n]) : null); }); return svg(435, 222, o, "Graph with seven nodes"); }
  W.graphwalk = function (w) {
    var deep = w.hasAttribute("dfs"), pic = el("div"), lst = el("div"), s = U.say(), c = U.options(["Breadth first (queue)", "Depth first (stack)"], deep ? 1 : 0, function (i) { deep = !!i; make(); }, "Method"); add(w, c, pic, lst, s);
    var P = U.player(w, function (f) { pic.innerHTML = paintG(f); lst.innerHTML = chipsrow("Visited", f.done) + chipsrow(f.deep ? "Stack (next: right)" : "Queue (next: left)", f.open); s.textContent = f.t; }, 1000);
    function make() {
      var F = [], open = ["A"], seen = ["A"], done = [], tree = []; function snap(cur, t) { F.push({ cur: cur, done: done.slice(), seen: seen.slice(), open: open.slice(), tree: tree.slice(), deep: deep, t: t }); } snap(null, "Start at A. A comes into the " + (deep ? "stack." : "queue."));
      var from = {}; while (open.length) { var x = deep ? open.pop() : open.shift(); if (done.indexOf(x) >= 0) { snap(null, x + " was visited already. Skip it."); continue; } if (from[x]) tree.push(from[x] + x); done.push(x); var nw = near(x).map(function (n) { return n[0]; }).filter(function (n) { return deep ? done.indexOf(n) < 0 : seen.indexOf(n) < 0; }); if (deep) nw.reverse(); nw.forEach(function (n) { open.push(n); if (seen.indexOf(n) < 0) seen.push(n); from[n] = x; }); snap(x, "Visit " + x + ". " + (nw.length ? "New: " + nw.join(", ") + "." : "No new neighbours.")); }
      F.push({ done: done.slice(), seen: seen, open: [], tree: tree, deep: deep, t: "Done. The order was " + done.join(", ") + "." }); P.load(F);
    } make();
  };
  W.dijkstra = function (w) {
    var pic = el("div"), s = U.say(); add(w, pic, s); var P = U.player(w, function (f) { pic.innerHTML = paintG(f, true); s.textContent = f.t; }, 1300), d = { A: 0 }, done = [], from = {}, F = [{ d: { A: 0 }, done: [], t: "The coloured number beside each node is the shortest distance from A found so far. At the start, only A is known." }];
    while (true) { var open = Object.keys(d).filter(function (n) { return done.indexOf(n) < 0; }); if (!open.length) break; var x = open.reduce(function (a, b) { return d[b] < d[a] ? b : a; }); done.push(x); var msg = []; near(x).forEach(function (n) { if (done.indexOf(n[0]) >= 0) return; var q = d[x] + n[1]; if (d[n[0]] == null || q < d[n[0]]) { msg.push(n[0] + (d[n[0]] == null ? " gets " : " improves from " + d[n[0]] + " to ") + d[x] + " + " + n[1] + " = " + q); d[n[0]] = q; from[n[0]] = x; } }); F.push({ d: copyO(d), done: done.slice(), cur: x, tree: done.filter(function (n) { return from[n]; }).map(function (n) { return from[n] + n; }), t: "The nearest open node is " + x + " with " + d[x] + ". Its distance is final. " + (msg.length ? msg.join(", ") + "." : "Nothing gets better.") }); }
    F.push({ d: copyO(d), done: done.slice(), tree: done.filter(function (n) { return from[n]; }).map(function (n) { return from[n] + n; }), t: "All distances are final. The green roads are the shortest ways from A." }); P.load(F);
  };
  W.spanning = function (w) {
    var pic = el("div"), lst = el("div"), s = U.say(); add(w, pic, lst, s); var P = U.player(w, function (f) { pic.innerHTML = paintG(f, true); lst.innerHTML = chipsrow("Groups", f.g); s.textContent = f.t; }, 1100), g = {}, tree = [], off = [], sum = 0, F; Object.keys(G.p).forEach(function (n) { g[n] = n; }); function groups() { var o = {}; Object.keys(g).forEach(function (n) { (o[g[n]] = o[g[n]] || []).push(n); }); return Object.keys(o).map(function (k) { return o[k].join(""); }); } F = [{ g: groups(), t: "Every node is a group of its own. Take the edges from cheap to expensive." }];
    G.e.slice().sort(function (a, b) { return a[2] - b[2]; }).forEach(function (e) { var a = g[e[0]], b = g[e[1]], t = e[0] + "–" + e[1] + " costs " + e[2] + ". "; if (a === b) { off.push(e[0] + e[1]); t += "Both ends are in the same group already, so it would only make a circle. Leave it out."; } else { tree.push(e[0] + e[1]); sum += e[2]; Object.keys(g).forEach(function (n) { if (g[n] === b) g[n] = a; }); t += "It connects two groups. Take it. Total: " + sum + "."; } F.push({ tree: tree.slice(), off: off.slice(), g: groups(), t: t }); }); P.load(F);
  };
  function copyO(o) { var c = {}; Object.keys(o).forEach(function (k) { c[k] = o[k]; }); return c; }

  /* ---------- A table that fills up: edit distance ---------- */
  W.editdistance = function (w) {
    var row = el("div", "chips fieldrow"), a = U.field("From", "house", { maxlength: 8 }, make), b = U.field("To", "mouse", { maxlength: 8 }, make), t = el("div", "scroll"), s = U.say(); add(row, a, b); add(w, row, t, s); var P = U.player(w, function (f) { t.innerHTML = f.h; s.textContent = f.t; }, 420);
    function make() {
      var x = a.input.value.toLowerCase(), y = b.input.value.toLowerCase(), D = [], i, j, F = [], n = x.length, m = y.length;
      for (i = 0; i <= n; i++) { D.push([]); for (j = 0; j <= m; j++) D[i][j] = i && j ? Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)) : i + j; }
      function table(k, way) { var h = "<table class='dp'><tr><th></th><th>–</th>" + y.split("").map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr>"; for (var r = 0; r <= n; r++) { h += "<tr><th>" + (r ? esc(x[r - 1]) : "–") + "</th>"; for (var c = 0; c <= m; c++) { var no = r && c ? (r - 1) * m + c : 0; h += "<td class='" + (way && way[r + "," + c] ? "way" : no === k && k ? "cur" : "") + "'>" + (no <= k ? D[r][c] : "") + "</td>"; } h += "</tr>"; } return h + "</table>"; }
      F.push({ h: table(0), t: "First row and column: making a text out of nothing costs one step for each letter." }); for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) { var same = x[i - 1] === y[j - 1]; F.push({ h: table((i - 1) * m + j), t: "“" + x[i - 1] + "” and “" + y[j - 1] + "” are " + (same ? "equal: take over the " + D[i - 1][j - 1] + " from the upper left." : "different: 1 + the smallest of left " + D[i][j - 1] + ", above " + D[i - 1][j] + ", upper left " + D[i - 1][j - 1] + " = " + D[i][j] + ".") }); }
      var way = { "0,0": 1 }; i = n; j = m; while (i || j) { way[i + "," + j] = 1; if (i && j && D[i][j] === D[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)) { i--; j--; } else if (i && D[i][j] === D[i - 1][j] + 1) i--; else j--; } F.push({ h: table(n * m, way), t: "The answer is in the last cell: " + D[n][m] + (D[n][m] === 1 ? " change." : " changes.") + " Going back along the decisions shows which ones." }); P.load(F);
    } make();
  };

  /* ---------- Queens: try, get stuck, go back ---------- */
  W.queens = function (w) {
    var n = 5, g = el("div", "qboard"), s = U.say(); add(w, U.options(["4", "5", "6"], 1, function (i) { n = 4 + i; make(); }, "Size"), g, s); var P = U.player(w, function (f) { g.style.gridTemplateColumns = "repeat(" + n + ", 1fr)"; g.style.maxWidth = n * 52 + "px"; var h = ""; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) h += "<span class='" + ((r + c) % 2 ? "dk " : "") + (f.t2 && f.t2[0] === r && f.t2[1] === c ? f.cls : "") + "'>" + (f.q[r] === c ? "♛" : "") + "</span>"; g.innerHTML = h; s.textContent = f.t; }, 350);
    function make() { var q = [], F = [{ q: [], t: "One queen in every row, and none may attack another." }], tries = 0, back = 0; (function put(r) { if (r === n) return true; for (var c = 0; c < n; c++) { tries++; var hit = -1; q.forEach(function (x, i) { if (x === c || Math.abs(x - c) === r - i) hit = i; }); if (hit >= 0) { F.push({ q: q.slice(), t2: [r, c], cls: "bad", t: "Row " + (r + 1) + ", column " + (c + 1) + ": attacked by the queen in row " + (hit + 1) + "." }); continue; } q.push(c); F.push({ q: q.slice(), t2: [r, c], cls: "ok", t: "Row " + (r + 1) + ", column " + (c + 1) + " is safe. On to the next row." }); if (put(r + 1)) return true; q.pop(); back++; F.push({ q: q.slice(), t2: [r, c], cls: "bad", t: "No place is left further down. Go back and take the queen in row " + (r + 1) + " away." }); } return false; })(0); F.push({ q: q.slice(), t: "Solved after " + tries + " tries and " + back + " steps back." }); P.load(F); } make();
  };
})();
