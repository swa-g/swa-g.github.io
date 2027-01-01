#!/usr/bin/env python3
"""Opens every page of a course in a real browser, in both modes, wide and narrow, and runs all its code there.
Needs: pip install playwright.    python3 _courses/browser_check.py python-fundamentals [--pages] [--code] [--fresh]
--only=lesson-a,lesson-b limits the code checks to these lessons. --fresh starts Python anew for every lesson, as for a student."""
import functools, hashlib, http.server, importlib.util, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__).resolve().parent
sp = importlib.util.spec_from_file_location("build", HERE / "build.py"); Bd = importlib.util.module_from_spec(sp); sp.loader.exec_module(Bd)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(HERE.parent))); threading.Thread(target=srv.serve_forever, daemon=True).start()
LOOK = r"""()=>{const W=innerWidth,bad=[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>W+1&&!e.closest('.scroll,pre,.car,.ed,.code,.frame,.slice,.sumgrid,svg,.wide')}).map(e=>e.tagName+'.'+e.className).slice(0,3);
  const empty=[...document.querySelectorAll('[data-widget]')].filter(e=>e.textContent.trim().length<10).map(e=>e.dataset.widget);
  return {over:document.documentElement.scrollWidth-W,bad,empty,deepOpen:[...document.querySelectorAll('details.deep')].every(d=>d.open),deepShut:[...document.querySelectorAll('details.deep')].every(d=>!d.open),raw:(/\*\*|(^|\s)\*[a-z]+|\[\[|\x00|`/.exec([...document.querySelectorAll('main p,main li,main td,main h2,main h3,main summary,main button:not(.mono)')].map(x=>x.cloneNode(true)).map(x=>{x.querySelectorAll('code,script,pre').forEach(y=>y.remove());return x.textContent}).join(' '))||[null])[0],
  next:(document.querySelector('.finish [data-go=next]')||{}).hidden?null:(document.querySelector('.finish [data-go=next]')||{}).href}}"""
RUN = r"""async ([worker,jobs,fresh])=>{let w=new Worker(worker,{type:'module'});const wait=(send,ms)=>new Promise(r=>{let t=setTimeout(()=>r({fail:'TIMEOUT'}),ms);w.onmessage=e=>{if(e.data.ready||e.data.res||e.data.fail){clearTimeout(t);r(e.data)}};send&&send()});await wait(null,120000);const out=[];let slow=[0,''],last='';
  for(const [n,m,want] of jobs){const id=n.split(':')[0];if(fresh&&last&&id!==last){w.terminate();w=new Worker(worker,{type:'module'});await wait(null,120000)}last=id;const t=performance.now();const d=await wait(()=>w.postMessage({id:1,msg:JSON.stringify(m)}),60000);const dt=performance.now()-t;if(dt>slow[0])slow=[dt,n];if(d.fail){if(d.fail!=='TIMEOUT'||!n.endsWith('(start)'))out.push([n,d.fail]);if(d.fail==='TIMEOUT'){w.terminate();w=new Worker(worker,{type:'module'});await wait(null,120000)}continue}const q=d.res;
  if(m.do==='check'){const ok=q.rows.every(x=>x.ok);if(ok!==want)out.push([n,JSON.stringify(q.rows.filter(x=>!x.ok)).slice(0,400)])}else{if(want&&want.says!==undefined){const k=t=>t.replace(/ and then |,? then /g,' ').replace(/\s+/g,' ').trim(),g=k(q.out),y=k(want.says);if(want.error?!(q.err||q.halt):(q.err||q.halt||g!==y))out.push([n,'PREDICTION prints: '+g+' | says: '+y+' '+JSON.stringify(q.err||q.halt||'')]);continue}
  if(want&&want.same!==undefined){if(q.err||q.halt||q.out!==want.same)out.push([n,'THE RECORDED STEPS PRINT SOMETHING ELSE: '+JSON.stringify([want.same,q.out,q.err]).slice(0,300)]);continue}
  const f=!!(q.err||(q.halt&&m.do==='run'));if(f!==(want==='error')&&want!=='input')out.push([n,JSON.stringify(q.err||q.halt)])}}return [out,slow]}"""
def jobs_of(folder, conf):
    jobs, lim = [], conf.get("py", {}).get("limit", 400)
    step = conf.get("py", {}).get("step", True); Bd.LANG["lang"], Bd.LANG["two"] = conf.get("lang", ""), "langs" in conf
    for k in Bd.load(folder):
        for s in k["stops"]:
            Bd.BLOCKS.clear(); Bd.lesson_html(folder, s)
            for x in Bd.BLOCKS:
                base = {"car": x["maps"], "files": x.get("files"), "limit": lim, "lang": x["lang"]}
                if x["kind"] == "try":
                    for src, tag, ok in ((x["sol"], "", True), (x["code"], " (start)", False)):
                        jobs.append([s["id"] + ": " + x["name"] + tag, {"do": "check", "src": src, "tests": x["tests"], "seed": 7, **base}, ok])
                else:
                    want = x["flag"]
                    if x["lang"]:
                        t = HERE / "traces" / (hashlib.sha1((x["lang"] + "\0" + x["code"].strip("\n")).encode()).hexdigest()[:16] + ".json")
                        if x["kind"] == "predict": want = {"says": x["want"], "error": "error" in x["want"].lower() or "compile" in x["want"].lower()}
                        elif not want and t.exists() and "steps" in (rec := json.loads(t.read_text())): want = {"same": rec["out"]}
                    for do in ("run", "trace") if step and x["flag"] != "pytest" and not x["lang"] else ("run",):
                        jobs.append(["%s: %s %s" % (s["id"], do, x["code"][:30]), {"do": do, "src": x["code"], "pytest": x["flag"] == "pytest", **base}, want])
    return jobs
if __name__ == "__main__":
    with sync_playwright() as p:
        b = p.chromium.launch(); bad = 0
        for folder in [a for a in sys.argv[1:] if not a.startswith("-")]:
            conf = json.loads((HERE / folder / "course.json").read_text()); P = "http://127.0.0.1:%d%s" % (srv.server_address[1], conf["url"])
            al = [s for k in Bd.load(folder) for s in k["stops"]]
            if "--code" not in sys.argv:
                for w in (1200, 390):
                    for mode in ("light", "deep"):
                        c = b.new_context(viewport={"width": w, "height": 850}, reduced_motion="reduce"); c.add_init_script("localStorage.setItem('courseMode','%s');localStorage.setItem('theme','%s')" % (mode, "noon" if mode == "light" else "night"))
                        g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if m.type == "error" else None); g.on("response", lambda r: errs.append(r.url) if r.status >= 400 else None)
                        opt = {x["id"] for x in al if x["opt"]}
                        for s in [{"id": "index"}] + al:
                            g.goto(P + s["id"] + ".html"); g.wait_for_timeout(40); o = g.evaluate(LOOK); nx = (o["next"] or "").split("/")[-1].replace(".html", "")
                            if o["over"] > 0 or o["bad"] or o["empty"] or o["raw"] or (mode == "deep" and not o["deepOpen"]) or (mode == "light" and (not o["deepShut"] or nx in opt)): bad += 1; print(w, mode, s["id"], o)
                        if errs: bad += 1; print(w, mode, "ERRORS", set(errs))
                        c.close()
            print(folder, len(al) + 1, "pages; problems so far:", bad)
            if "--pages" not in sys.argv:
                every = jobs_of(folder, conf); only = next((a[7:].split(",") for a in sys.argv if a.startswith("--only=")), None)
                if only: every = [j for j in every if j[0].split(":")[0] in only]
                g = b.new_page(); g.goto(P)
                for worker, jobs in (("/assets/py-worker.js", [j for j in every if not j[1]["lang"]]), ("/assets/cc-worker.js", [j for j in every if j[1]["lang"]])):
                    if not jobs: continue
                    r = g.evaluate(RUN, [worker + "?q", jobs, "--fresh" in sys.argv]); bad += len(r[0])
                    print(len(jobs), "runs in the browser; problems:", len(r[0]), "slowest %.1f s: %s" % (r[1][0] / 1000, r[1][1]))
                    for x in r[0][:25]: print("  ", x)
        sys.exit(bool(bad))
