/* Compiles and runs C and C++ in the student's browser. Nothing is sent anywhere. The compiler is Clang (./vendor/clang/).
   Messages: {id, msg: json} -> {id, res}. The answer has the same form as the one of course-runtime.py. */
const HERE = new URL("./", import.meta.url).href, VER = new URL(import.meta.url).search, real = self.fetch.bind(self);
self.fetch = async (u, o) => {                       // the large files are stored compressed
  const url = String(u); if (!/\/vendor\/clang\/.*\.(core\.wasm|tar)$/.test(url)) return real(u, o);
  const r = await real(url + ".gz"); if (!r.ok) throw new Error("could not load " + url);
  return new Response(r.body.pipeThrough(new DecompressionStream("gzip")), { headers: { "content-type": url.endsWith("wasm") ? "application/wasm" : "application/x-tar" } });
};
let shown = -1; console.log = (t) => { const m = /fetched (\d+)%/.exec(t); if (m && +m[1] > shown) { shown = +m[1]; postMessage({ load: shown }); } };      // the compiler reports its loading here
const enc = new TextEncoder(), dec = new TextDecoder();
let clang, Exit, supportCpp, support, track, testC, testCpp;
const ready = (async () => {
  const m = await import("./vendor/clang/bundle.js"); clang = m.runClang; Exit = m.Exit;
  const t = async (n) => (await real(HERE + n + VER)).text();
  const [s, h] = await Promise.all([t("cc-support.c"), t("cc-track.h")]); track = h;
  support = (await build(["clang", "-O1", "-D_WASI_EMULATED_PROCESS_CLOCKS", "-c", "support.c", "-o", "support.o"], { "support.c": s })).files["support.o"];
})();
async function helper() { if (!supportCpp) supportCpp = (await build(["clang++", ...CPP, "-c", "s.cpp", "-o", "s.o"], { "s.cpp": await (await real(HERE + "cc-support.cpp" + VER)).text() })).files["s.o"]; return supportCpp; }
async function build(args, files) {
  let text = ""; const put = (b) => { if (b) text += dec.decode(b); };
  try { return { files: await clang(args, files, { stdout: put, stderr: put, fetchProgress() {} }), text }; }
  catch (e) { if (e instanceof Exit) return { files: null, text }; throw e; }
}
const UB = "-fsanitize=signed-integer-overflow,integer-divide-by-zero,shift-base,shift-exponent,array-bounds,null,alignment,pointer-overflow,vla-bound,bool,enum,return,unreachable";
const safe = (cpp) => { const u = cpp ? UB.replace(",alignment", "") : UB; return ["-Xclang", u, "-Xclang", u.replace("sanitize", "sanitize-recover").replace(",return,unreachable", "")]; };
const cache = new Map(), heads = new Map();             // heads: C++ headers that were read before, kept ready (makes the next run four times as fast)
const CPP = ["-std=c++23", "-O0", "-fwasm-exceptions", "-mllvm", "-wasm-use-legacy-eh=false", "-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_DEBUG"];
const top = (src) => { const a = []; for (const l of src.split("\n")) { if (/^\s*(#\s*include\s*(<\w+>|"cc-show\.h")\s*(\/\/.*)?)?$/.test(l)) { if (l.trim()) a.push(l.replace(/\/\/.*/, "").trim()); } else if (!/^\s*\/\//.test(l)) break; } return a.sort().join("\n"); };
let want = null, idle = 0, now = 0;            // now: the request that is being worked on
async function prepare() { const h = want; want = null; if (!h || heads.has(h)) return; if (heads.size > 3) heads.delete(heads.keys().next().value); const r = await build(["clang++", ...CPP, ...safe(true), "-fno-color-diagnostics", "-w", "-x", "c++-header", "head.h", "-o", "head.pch"], { "head.h": h + "\n", "cc-show.h": SHOW_CPP }); heads.set(h, r.files ? r.files["head.pch"] : null); }
async function compile(src, lang, files, lib) {
  if (now) postMessage({ id: now, hold: true });
  const key = lang + "\0" + src + "\0" + JSON.stringify(files || {}); if (cache.has(key)) return cache.get(key);
  const cpp = lang === "cpp", name = cpp ? "main.cpp" : "main.c", tree = { "support.o": support, [name]: src };
  const flags = [cpp ? "clang++" : "clang", ...(cpp ? CPP : ["-std=c17", "-O0", "-D_WASI_EMULATED_PROCESS_CLOCKS"]), "-Wall", "-Wextra", "-Wno-unused-parameter", "-fno-color-diagnostics", ...safe(cpp), "-Wl,-z,stack-size=1048576"], all = Object.entries(files || {}).filter(([n]) => /\.(h|hpp|c|cpp)$/.test(n));
  for (const [n, t] of all) tree[n] = t;
  if (!cpp && /#\s*include\s*<(stdlib|string)\.h>/.test([src, ...all.map((x) => x[1])].join("\n"))) { tree["cc-track.h"] = track; flags.push("-include", "cc-track.h"); }
  if (cpp) { tree["cc-show.h"] = SHOW_CPP; tree["cc-support.o"] = await helper(); const h = top(src), p = heads.get(h); if (p) { tree["head.pch"] = p; tree["head.h"] = h + "\n"; flags.push("-include-pch", "head.pch"); } else if (h && !heads.has(h)) want = h; }
  const r = await build([...flags, name, ...all.map((x) => x[0]).filter((n) => /\.(c|cpp)$/.test(n)), "support.o", ...(cpp ? ["cc-support.o", "-Wl,--wrap=__main_void", "-lunwind"] : []), "-o", "main.wasm"], tree);
  const out = { text: r.text.trim(), module: r.files && r.files["main.wasm"] ? await WebAssembly.compile(r.files["main.wasm"]) : null };
  if (cache.size > 30) cache.clear(); cache.set(key, out); return out;
}

/* ---------- Messages of the compiler ---------- */
const HELP = [[/expected ';'/, "A semicolon is missing at the end of this line, or of the one before."], [/use of undeclared identifier|undeclared function|undeclared library function/, "The compiler doesn't know this name. Check the spelling, or whether a declaration or an #include is missing."], [/expected '}'|expected '\)'|expected ']'/, "A bracket was opened and never closed."], [/control reaches end|non-void function/, "The function promises a value but may end without returning one."], [/incompatible (pointer|integer)/, "The types don't fit. Compare what the function or variable expects with what you give it."], [/file not found/, "The header file doesn't exist. Check the name between < > or quotes."], [/undefined symbol: main|entry symbol/, "The program has no main function."], [/undefined symbol/, "The function is declared but was never written, or its name is spelled differently."], [/too (few|many) arguments/, "The call has the wrong number of values."], [/redefinition of/, "The name is defined twice."], [/expected expression/, "Something is missing or left over here."], [/no matching (function|constructor)|no matching member/, "There's no version of this function for these types."], [/not marked const/, "The object is const, so only functions that are marked const can be called."], [/(const|read-only)/, "The value is const, so it can't be changed."], [/call to deleted|deleted (constructor|function)/, "This operation was switched off for the type. A unique_ptr, for example, can be moved but not copied."]];
function first(text) {
  const m = /^(?:\.\/)?([\w./-]+\.(?:c|cpp|h|hpp)):(\d+):(\d+): (?:fatal )?error: (.*)$/m.exec(text), l = /wasm-ld: error: .*?(undefined symbol: .*|duplicate symbol: .*|entry symbol.*)$/m.exec(text), msg = m ? m[4] : l ? l[1] : "The program could not be compiled.";
  const h = HELP.find(([r]) => r.test(msg)); return { type: m && !/^main\./.test(m[1]) ? "Compiler error in " + m[1] : l && !m ? "Linker error" : "Compiler error", msg, line: m ? +m[2] : null, help: h ? h[1] : "", full: shorten(text) };
}
function shorten(t) { t = t.replace(/^wasm-ld: error: \/tmp\/\S+: /gm, "linker: ").replace(/^\d+ (warning|error)s? .*generated\.$/gm, "").replace(/^clang\S*: error: linker command failed.*$/gm, "").trim(); const a = t.split("\n"); return a.length > 24 ? a.slice(0, 24).join("\n") + "\n…" : t; }

/* ---------- A small operating system for the program (WASI) ---------- */
class Stop { constructor(kind, v) { this.kind = kind; this.v = v; } }
async function run(module, { inputs = [], files = {}, eof = false, quiet = false, args = ["main"] }) {
  files = files || {};
  if (now) postMessage({ id: now, go: true });                       // the time limit starts here
  const res = { out: "", err: null, need: null }, disk = new Map(Object.entries(files).map(([n, t]) => [n, typeof t === "string" ? enc.encode(t) : t])), before = new Map(disk);
  let mem, err = "", size = 0, pend = new Uint8Array(0), line = 0, last = ""; const fds = [{ t: 0 }, { t: 1 }, { t: 2 }, { t: "dir" }], outDec = new TextDecoder(), errDec = new TextDecoder(), V = () => new DataView(mem.buffer), U = (p, n) => new Uint8Array(mem.buffer, p, n);
  const emit = (b) => { size += b.length; if (size > 8000) throw new Stop("halt", "It printed more than 8,000 characters, so I stopped it. Is there a loop that never ends?"); const t = outDec.decode(b, { stream: true }); res.out += t; };
  const str = (p, n) => dec.decode(U(p, n).slice()).replace(/^\.\//, "");
  const io = (fd, iov, n, done, f) => { let total = 0; for (let i = 0; i < n; i++) { const p = V().getUint32(iov + 8 * i, true), l = V().getUint32(iov + 8 * i + 4, true), k = f(p, l); total += k; if (k < l) break; } V().setUint32(done, total, true); return 0; };
  const W = {
    args_sizes_get(c, s) { V().setUint32(c, args.length, true); V().setUint32(s, args.reduce((a, x) => a + enc.encode(x).length + 1, 0), true); return 0; },
    args_get(v, b) { args.forEach((x, i) => { const e = enc.encode(x + "\0"); V().setUint32(v + 4 * i, b, true); U(b, e.length).set(e); b += e.length; }); return 0; },
    environ_sizes_get(c, s) { V().setUint32(c, 0, true); V().setUint32(s, 0, true); return 0; }, environ_get: () => 0,
    clock_time_get(id, _, p) { V().setBigUint64(p, BigInt(Math.round((id ? performance.now() : Date.now()) * 1e6)), true); return 0; }, clock_res_get(_, p) { V().setBigUint64(p, 1000n, true); return 0; },
    random_get(p, n) { crypto.getRandomValues(U(p, n)); return 0; }, sched_yield: () => 0,
    proc_exit(c) { throw new Stop("exit", c); },
    fd_fdstat_get(fd, p) { if (!fds[fd]) return 8; U(p, 24).fill(0); V().setUint8(p, fds[fd].t === "dir" ? 3 : fds[fd].t === "file" ? 4 : 2); V().setBigUint64(p + 8, 0xffffffffffffffffn, true); V().setBigUint64(p + 16, 0xffffffffffffffffn, true); return 0; }, fd_fdstat_set_flags: () => 0,
    fd_prestat_get(fd, p) { if (fd !== 3) return 8; V().setUint8(p, 0); V().setUint32(p + 4, 1, true); return 0; }, fd_prestat_dir_name(fd, p) { U(p, 1)[0] = 46; return 0; },
    fd_close(fd) { if (!fds[fd]) return 8; fds[fd] = null; return 0; },
    fd_write(fd, iov, n, done) {
      const f = fds[fd]; if (!f) return 8;
      return io(fd, iov, n, done, (p, l) => { const b = U(p, l).slice(); if (f.t === 1) emit(b); else if (f.t === 2) { err += errDec.decode(b, { stream: true }); if (err.length > 20000) throw new Stop("halt", "It printed too many error messages, so I stopped it."); } else { let d = disk.get(f.n); if (f.app) f.at = d.length; if (f.at + l > d.length) { const e = new Uint8Array(f.at + l); e.set(d); d = e; } d.set(b, f.at); f.at += l; disk.set(f.n, d); } return l; });
    },
    fd_read(fd, iov, n, done) {
      const f = fds[fd]; if (!f) return 8;
      return io(fd, iov, n, done, (p, l) => {
        if (f.t === "file") { const d = disk.get(f.n), k = Math.max(0, Math.min(l, d.length - f.at)); U(p, k).set(d.subarray(f.at, f.at + k)); f.at += k; return k; }
        if (!l) return 0; if (!pend.length) { if (line >= inputs.length) { if (eof) return 0; throw new Stop("need", res.out.split("\n").pop()); } const x = inputs[line++]; if (x === null) { line--; return 0; } pend = enc.encode(x + "\n"); if (!quiet) emit(pend); }
        const k = Math.min(l, pend.length); U(p, k).set(pend.subarray(0, k)); pend = pend.subarray(k); return k;
      });
    },
    fd_seek(fd, off, wh, p) { const f = fds[fd]; if (!f || f.t !== "file") return 29; f.at = Number(off) + (wh === 0 ? 0 : wh === 1 ? f.at : disk.get(f.n).length); V().setBigUint64(p, BigInt(f.at), true); return 0; },
    fd_tell(fd, p) { V().setBigUint64(p, BigInt(fds[fd].at || 0), true); return 0; },
    fd_filestat_get(fd, p) { const f = fds[fd]; if (!f) return 8; U(p, 64).fill(0); V().setUint8(p + 16, f.t === "file" ? 4 : f.t === "dir" ? 3 : 2); if (f.t === "file") V().setBigUint64(p + 32, BigInt(disk.get(f.n).length), true); return 0; },
    path_filestat_get(_, fl, p, n, b) { const f = str(p, n), d = f === "." || f === ""; if (!d && !disk.has(f)) return 44; U(b, 64).fill(0); V().setUint8(b + 16, d ? 3 : 4); if (!d) V().setBigUint64(b + 32, BigInt(disk.get(f).length), true); return 0; },
    path_open(_, df, p, n, of, rb, ri, ff, out) { const f = str(p, n); if (f === "." || f === "") { fds.push({ t: "dir" }); V().setUint32(out, fds.length - 1, true); return 0; } if (!disk.has(f)) { if (!(of & 1)) return 44; disk.set(f, new Uint8Array(0)); } else if (of & 4) return 20; if (of & 8) disk.set(f, new Uint8Array(0)); disk.set(f, disk.get(f).slice()); fds.push({ t: "file", n: f, at: 0, app: !!(ff & 1) }); V().setUint32(out, fds.length - 1, true); return 0; },
    path_unlink_file(_, p, n) { return disk.delete(str(p, n)) ? 0 : 44; },
    path_rename(_, p, n, __, q, m) { const a = str(p, n); if (!disk.has(a)) return 44; disk.set(str(q, m), disk.get(a)); disk.delete(a); return 0; },
    poll_oneoff(inp, out, n, done) { let ms = 0; for (let i = 0; i < n; i++) if (V().getUint8(inp + 48 * i + 8) === 0) ms = Math.max(ms, Number(V().getBigUint64(inp + 48 * i + 24, true)) / 1e6); const end = performance.now() + (quiet ? 0 : ms); while (performance.now() < end); for (let i = 0; i < n; i++) { U(out + 32 * i, 32).fill(0); V().setBigUint64(out + 32 * i, V().getBigUint64(inp + 48 * i, true), true); } V().setUint32(done, n, true); return 0; },
  };
  const imports = { wasi_snapshot_preview1: new Proxy(W, { get: (o, k) => o[k] || (() => 52) }) }; let code = 0;
  try { const i = await WebAssembly.instantiate(module, imports); mem = i.exports.memory; i.exports._start(); }
  catch (e) {
    if (e instanceof Stop) { if (e.kind === "exit") code = e.v; else if (e.kind === "need") res.need = e.v; else res.halt = e.v; }
    else { const m = String(e.message || e); res.err = /call stack|stack overflow/i.test(m) ? { type: "Stack overflow", msg: "Too many calls inside each other, or a local array that's too large.", line: null, help: "Is there a case in which the function stops calling itself?" } : /out of bounds/.test(m) ? { type: "Crash", msg: "The program used memory that doesn't belong to it.", line: null, help: "On a normal computer: segmentation fault. Look at indexes and pointers." } : { type: "Crash", msg: /unreachable/.test(m) ? "The program was stopped (abort)." : m, line: null, help: "" }; }
  }
  const bad = /\x02(\d+)\|(.*)/.exec(err); if (bad) { res.err = { type: "Undefined behaviour", msg: bad[2], line: +bad[1] || null, help: "On another computer this could seem to work, print nonsense or crash. That's why it's caught here." }; code = 0; }
  const memo = /\x03(\w+)\|(.*)/.exec(err); if (memo) res.mem = { ok: memo[1] === "ok", t: memo[2] };
  const thrown = /\x05(.*?)\|(.*)/.exec(err); if (thrown) { res.err = { type: "Exception", msg: thrown[1] + ": " + thrown[2], line: null, help: "The program threw this exception and nobody caught it, so the program ended." }; code = 0; }
  const hard = /libc\+\+ Hardening assertion .*? failed: (.*)/.exec(err); if (hard) { res.err = { type: "Undefined behaviour", msg: hard[1], line: null, help: "The containers of this course check their use. Without that check the program would read or change memory that isn't its own." }; err = ""; }
  err = err.replace(/^[\x02\x03\x05].*\n?/gm, ""); res.stderr = err; if (!bad && /terminating|libc\+\+abi/.test(err)) { res.err = { type: "Exception", msg: err.replace(/^libc\+\+abi: /gm, "").trim().split("\n")[0], line: null, help: "Nobody caught it, so the program ended." }; res.stderr = ""; }
  res.code = code; if (!quiet) { res.files = {}; for (const [n, d] of disk) { const o = before.get(n); if (!o || o.length !== d.length || o.some((x, i) => x !== d[i])) res.files[n] = d.includes(0) ? "(" + d.length + " bytes that aren't text)" : dec.decode(d).slice(0, 3000); } }
  return res;
}

/* ---------- Tests ---------- */
const clean = (s) => s.trim().split("\n").map((x) => x.trimEnd()).join("\n"), squash = (s) => s.toLowerCase().split(/\s+/).join(" ").trim();
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, " ");
const SHOW_C = `
#include <stdio.h>
#include <string.h>
#include <math.h>
static void cc_i(long long v){fprintf(stderr,"%lld",v);} static void cc_u(unsigned long long v){fprintf(stderr,"%llu",v);} static void cc_d(double v){fprintf(stderr,"%g",v);} static void cc_c(char v){fprintf(stderr,"'%c'",v);} static void cc_b(_Bool v){fputs(v?"true":"false",stderr);} static void cc_s(const char*v){if(v)fprintf(stderr,"\\"%s\\"",v);else fputs("NULL",stderr);} static void cc_p(const void*v){fputs(v?"an address":"NULL",stderr);}
#define CC_SHOW(x) _Generic((x),_Bool:cc_b,char:cc_c,signed char:cc_i,short:cc_i,int:cc_i,long:cc_i,long long:cc_i,unsigned char:cc_u,unsigned short:cc_u,unsigned:cc_u,unsigned long:cc_u,unsigned long long:cc_u,float:cc_d,double:cc_d,char*:cc_s,const char*:cc_s,default:cc_p)(x)
#define CC_AUTO __auto_type
static int cc_same_s(const char*a,const char*b){return a&&b&&!strcmp(a,b);}
`, SHOW_CPP = `
#include <cstdio>
#include <cmath>
#include <iostream>
#include <sstream>
#include <string>
template<class T> void cc_put(std::ostream&o,const T&v){ if constexpr(std::is_same_v<T,bool>) o<<(v?"true":"false"); else if constexpr(std::is_convertible_v<T,std::string>) o<<'"'<<std::string(v)<<'"'; else if constexpr(std::is_same_v<T,char>) o<<"'"<<v<<"'"; else if constexpr(requires{o<<v;}) o<<v; else if constexpr(requires{v.begin();v.end();}){ o<<'{'; bool f=true; for(const auto&x:v){ if(!f)o<<", "; f=false; cc_put(o,x);} o<<'}'; } else if constexpr(requires{v.has_value();*v;}){ if(v.has_value())cc_put(o,*v); else o<<"nothing"; } else if constexpr(requires{v.first;v.second;}){ o<<'{';cc_put(o,v.first);o<<", ";cc_put(o,v.second);o<<'}'; } else o<<"another value"; }
template<class T> void CC_SHOW(const T&v){ std::ostringstream o; cc_put(o,v); fputs(o.str().c_str(),stderr); }
#define CC_AUTO auto
static bool cc_same_s(const std::string&a,const std::string&b){return a==b;}
`;
function split(t) { let d = 0, q = ""; for (let i = 0; i < t.length - 1; i++) { const c = t[i]; if (q) { if (c === "\\") i++; else if (c === q) q = ""; continue; } if (c === '"' || c === "'") q = c; else if ("([{".includes(c)) d++; else if (")]}".includes(c)) d--; else if (!d && c === "=" && t[i + 1] === "=" && !"<>!=".includes(t[i - 1])) return [t.slice(0, i).trim(), t.slice(i + 2).trim()]; } return null; }
async function check(m) {
  const rows = [], lang = m.lang, own = await compile(m.src, lang, m.files), lines = m.tests.split("\n").map((x) => x.trim()).filter(Boolean);
  const needsMain = lines.some((l) => /^(in:|memory)/.test(l)); if (!own.module && !(lang && /undefined symbol: main|undefined symbol: __main|entry symbol/.test(own.text) && !/: error:/.test(own.text.replace(/wasm-ld: error:/g, "")))) return [{ ok: false, t: "The program doesn't compile yet.", err: first(own.text) }];
  if (!own.module && needsMain) return [{ ok: false, t: "The program has no main function.", err: first(own.text) }];
  const ex = []; let body = "";
  for (const t of lines) {
    if (/^(uses|avoid):/.test(t)) { const k = t.startsWith("uses"), w = t.slice(t.indexOf(":") + 1).trim(), b = bare(m.src), has = /^\w+$/.test(w) ? new RegExp("\\b" + w + "\\b").test(b) : b.includes(w) || m.src.includes(w) && /["<]/.test(w); rows.push({ ok: has === k, t: (k ? "Uses " : "Works without ") + w }); }
    else if (t === "memory") { const r = await run(own.module, { files: m.files, eof: true, quiet: true }); rows.push({ ok: !r.err && !r.halt && !(r.mem && !r.mem.ok), t: "All memory is freed, and nothing is used wrongly", err: r.err, halt: r.halt || (r.mem && !r.mem.ok ? r.mem.t : null) }); }
    else if (t.startsWith("in:")) {
      const exact = t.includes(" => "), at = t.indexOf(exact ? " => " : " -> "), a = t.slice(3, at).trim(), b = t.slice(at + 4).trim().replace(/\\n/g, "\n"), given = a ? a.split("|").map((x) => x.trim()) : [], r = await run(own.module, { inputs: given, files: m.files, eof: true, quiet: true }), label = given.length ? "With input " + given.join(", ") + ": " : "";
      if (r.err || r.halt) rows.push({ ok: false, t: label + "the program didn't finish", err: r.err, halt: r.halt });
      else if (exact) { const ok = clean(r.out) === clean(b); rows.push({ ok, t: label + "prints exactly the right output", want: b, got: r.out }); }
      else for (let p of b.split(";;").map((x) => x.trim())) { const no = p.startsWith("!"); if (no) p = p.slice(1).trim(); const ok = squash(r.out).includes(squash(p)) !== no; rows.push({ ok, t: label + (no ? "doesn't print " : "prints ") + "“" + p + "”", got: ok ? null : r.out }); }
    } else if (t.startsWith("do:")) body += t.slice(3).trim() + "\n";
    else {
      const e = split(t), n = ex.length; ex.push({ t, e, row: rows.push(null) - 1 });
      if (e) { const s = /^"/.test(e[1]), f = /^-?\d*\.\d+(e-?\d+)?f?$|^-?\d+\.\d*$/.test(e[1]); body += `{ fprintf(stderr,"\\004${n} "); CC_AUTO got_ = (${e[0]}); int ok_ = ${s ? `cc_same_s(got_, ${e[1]})` : f ? `(fabs((double)got_ - (${e[1]})) < 1e-6)` : `(got_ == (${e[1]}))`}; fprintf(stderr,"%d ",ok_); if(!ok_) CC_SHOW(got_); fputs("\\n",stderr); }\n`; }
      else body += `fprintf(stderr,"\\004${n} "); fprintf(stderr,"%d \\n",(${t})?1:0);\n`;
    }
  }
  if (ex.length) {
    const src = (lang === "cpp" ? '#include "cc-show.h"\n' : SHOW_C) + "#define main student_main\n#line 1\n" + m.src + "\n#undef main\n#line 100000\n#pragma clang diagnostic ignored \"-Weverything\"\nint main(" + (lang === "cpp" ? "" : "void") + ") {\n" + body + "return 0; }\n", c = await compile(src, lang, m.files);
    if (!c.module) { const e = first(c.text); if (e.line >= 100000) { e.line = null; e.help = "The tests call your functions. Do the names, the parameters and the result types match the task?"; e.full = null; } ex.forEach((x, i) => { rows[x.row] = i ? null : { ok: false, t: "The tests can't use your code yet.", err: e }; }); }
    else {
      const r = await run(c.module, { files: m.files, eof: true, quiet: true }), got = {}; for (const g of r.stderr.matchAll(/\x04(\d+) (?:([01]) (.*))?/g)) got[g[1]] = g; let stopped = false; if (r.err && r.err.line >= 100000) r.err.line = null;
      ex.forEach((x, i) => { const g = got[i]; if (g && g[2] != null) { const ok = g[2] === "1"; rows[x.row] = { ok, t: x.e ? (ok ? x.e[0] + " is " + x.e[1] : x.e[0] + " should be " + x.e[1] + ", but it is " + g[3] + ".") : x.t + (ok ? "" : " is not true") }; } else { rows[x.row] = stopped ? { ok: false, t: x.t + " (not reached)" } : { ok: false, t: x.t + ": the program didn't finish", err: r.err, halt: r.halt }; stopped = true; } });
    }
  }
  return rows.filter(Boolean);
}
async function work(m) {
  if (m.do === "check") return { rows: await check(m) };
  const c = await compile(m.src, m.lang, m.files); if (!c.module) return { out: "", err: first(c.text), need: null };
  const r = await run(c.module, { inputs: m.inputs || [], files: m.files }); const w = shorten(c.text); if (/warning:/.test(w)) r.warn = w; if (m.lang === "cpp" && r.mem && r.mem.ok && !/\b(new|delete)\b/.test(bare(m.src))) delete r.mem; return r;
}
ready.then(() => postMessage({ ready: true }), (e) => postMessage({ fail: String(e) }));
onmessage = async (e) => {
  const id = e.data.id; clearTimeout(idle); try { await ready; now = id; const m = JSON.parse(e.data.msg), res = await work(m); now = 0; postMessage({ id, res }); } catch (x) { postMessage({ id, fail: String(x && x.stack || x) }); }
  idle = setTimeout(prepare, 1200);
};
