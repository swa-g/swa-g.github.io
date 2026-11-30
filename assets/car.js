/* A small toy car, seen from above. It roams on its own and parks only in blank space; tap it and it follows the pointer.
   Red by day, white at night (the site's light and dark themes). In the dark theme its headlamps are lit, it throws a
   beam of light ahead, and the blocks it lights up glow along their edges. It drives over ordinary text and under
   headings, buttons and blocks with a single row of text. */
import * as THREE from "./vendor/three.module.min.js";

(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduceMq.matches) return;
  try {
    var probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return;
  } catch (e) { return; }

  var store = {
    get: function (k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var enabled = store.get("toycar", "on") !== "off";
  root.classList.toggle("car-on", enabled);       /* with the car on, the sections are frosted glass above it (see car.css) */

  /* ================================================================= scene */
  var canvas = document.createElement("canvas");
  canvas.id = "car-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  /* the light layer: a 2D canvas under the car, blended with "screen" so it adds light to the page (dark theme only) */
  var lightCv = document.createElement("canvas");
  lightCv.id = "car-light"; lightCv.setAttribute("aria-hidden", "true"); lightCv.style.display = "none";
  document.body.appendChild(lightCv);
  var lctx = lightCv.getContext("2d");
  /* the beam itself is a "colour dodge" layer: it multiplies up whatever is under it, so the page's own content is what
     brightens, instead of a white haze lying over it */
  var beamEl = document.createElement("canvas");
  beamEl.id = "car-beam"; beamEl.setAttribute("aria-hidden", "true"); beamEl.style.display = "none";
  document.body.appendChild(beamEl);
  var blx = beamEl.getContext("2d");
  /* a third layer in the "saturation" blend mode: lit items gain a little colour (grey and white are unchanged) */
  var satEl = document.createElement("canvas");
  satEl.id = "car-sat"; satEl.setAttribute("aria-hidden", "true"); satEl.style.display = "none";
  document.body.appendChild(satEl);
  var slx = satEl.getContext("2d");
  /* the day layer: tyre trails and flung dirt lie on the page, under the car (the dirt takes the colour of the surface it is thrown off) */
  var fxCv = document.createElement("canvas");
  fxCv.id = "car-fx"; fxCv.setAttribute("aria-hidden", "true"); fxCv.style.display = "none";
  document.body.appendChild(fxCv);
  var fctx = fxCv.getContext("2d");
  function setLightDisplay(on) { var v = on ? "" : "none"; lightCv.style.display = v; beamEl.style.display = v; satEl.style.display = v; if (!on) clearGlow(); }
  var lightScale = 1, lightShown = false, lightOp = "";
  var beamCv = document.createElement("canvas"), bctx = beamCv.getContext("2d"), beamImg = null;
  var airCv = document.createElement("canvas"), actx = airCv.getContext("2d"), airImg = null;   /* the two beams lit in the air */
  var edgeCv = document.createElement("canvas"), ectx = edgeCv.getContext("2d");
  var scene = new THREE.Scene();
  var cam = new THREE.OrthographicCamera(0, 100, 0, -100, -400, 400);
  var W = 0, H = 0, S = 1;

  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  var sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.position.set(-60, 90, 140);
  scene.add(sun);

  function rrect(w, h, r) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function lam(c) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05 }); }
  function extrude(shape, depth, bevel) {
    return new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  }

  /* the car is modelled facing +x, about 42 x 26 px, wheelbase 24 */
  var K = 11.5;                    /* pixels per metre: the Model 3 is 4.72 m long, so about 54 px, with a 2.93 m wheelbase */
  var L = 2.93 * K;
  var car3d = new THREE.Group();
  var body = new THREE.Group();
  car3d.add(body);

  /* The car is a top-view sprite of a Tesla Model 3, rendered from the 3D model in the LANCER-GPU fleet (sedan_model3.glb):
     body_red.png and body_white.png are the same body with red and white paint, wheel.png is one tyre (so the front pair can steer).
     The sprite faces +x and covers 4.9 x 2.5 m, centred on the middle of the wheelbase. */
  var SPRITES = {
    red: new URL("./car/body_red.png", import.meta.url).href,
    white: new URL("./car/body_white.png", import.meta.url).href,
    wheel: new URL("./car/wheel.png", import.meta.url).href
  };
  var texLoader = new THREE.TextureLoader();
  function loadTex(url) { var t = texLoader.load(url, function () { wake(); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
  var texRed = loadTex(SPRITES.red), texWhite = loadTex(SPRITES.white), texWheel = loadTex(SPRITES.wheel);
  var spriteGeo = new THREE.PlaneGeometry(4.9 * K, 2.5 * K);
  var bodyMat = new THREE.MeshBasicMaterial({ map: texRed, transparent: true, alphaTest: 0.02, depthWrite: false });
  var bodyPlane = new THREE.Mesh(spriteGeo, bodyMat); bodyPlane.position.z = 8; body.add(bodyPlane);
  var spriteIsWhite = false;
  var tintTex = null, tintKey = "", tintN = 0, revOn = false;
  function carTint() {
    var acc = (getComputedStyle(document.documentElement).getPropertyValue("--accent") || "").trim();
    var img = texWhite.image;
    if (!acc || !img || !img.width) return tintTex;
    if (acc === tintKey && tintTex) return tintTex;
    var cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
    var g = cv.getContext("2d");
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = "multiply"; g.fillStyle = acc; g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = "destination-in"; g.drawImage(img, 0, 0);
    var t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (tintTex) tintTex.dispose();
    tintTex = t; tintKey = acc;
    return t;
  }

  /* back lamps: slim red strips over the rear lamp bar, lit only while braking */
  var tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b, transparent: true, opacity: 0 });
  [-1, 1].forEach(function (sd) {
    var t = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 5.4), tailMat); t.position.set(-2.24 * K, sd * 0.56 * K, 9); body.add(t);
  });

  /* reverse lamps: small white strips on the inner side of each rear lamp, lit while the car is backing up */
  var revMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  [-1, 1].forEach(function (sd) {
    var r = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.2), revMat); r.position.set(-2.21 * K, sd * 0.38 * K, 9); body.add(r);
  });

  /* headlamps: bright white strips over the sprite's lamps, lit in the dark theme */
  var headMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  [-1, 1].forEach(function (sd) {
    var h = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.2), headMat);
    h.position.set(2.17 * K, sd * 0.62 * K, 9); h.rotation.z = sd * -0.55; body.add(h);
  });

  /* a sun glint: a soft highlight on the roof and bonnet, from a sun fixed at the top left. It slides across the car and
     brightens and fades as the car turns. Cut to the car's own outline by the sprite's alpha. Daytime only. */
  var glintMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tBody: { value: texRed }, uC: { value: new THREE.Vector2(0.5, 0.5) }, uK: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform sampler2D tBody; uniform vec2 uC; uniform float uK; varying vec2 vUv;" +
      "void main() { float a = texture2D(tBody, vUv).a; vec2 d = (vUv - uC) * vec2(4.9, 2.5) / vec2(0.95, 0.4); float r2 = dot(d, d);" +
      "float g = 0.5 * exp(-r2) + 0.55 * exp(-r2 * 6.0); gl_FragColor = vec4(1.0, 1.0, 1.0, a * g * uK); }"
  });
  var glintMesh = new THREE.Mesh(spriteGeo, glintMat); glintMesh.position.z = 9.4; glintMesh.visible = false; body.add(glintMesh);

  /* light and shade across the body: the side of the car that faces the light is brightened, in the colour of that light, and the side
     away from it darkened, in the colour of its shadow. Cut to the car's outline by the sprite's alpha, and drawn under the lamps. */
  var shadeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tBody: { value: texRed }, uDir: { value: new THREE.Vector2(0, 1) }, uD: { value: 0 }, uL: { value: 0 },
                uDc: { value: new THREE.Vector3(0, 0, 0) }, uLc: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform sampler2D tBody; uniform vec2 uDir; uniform float uD, uL; uniform vec3 uDc, uLc; varying vec2 vUv;" +
      "void main() { float a = texture2D(tBody, vUv).a; float s = dot((vUv - 0.5) * 2.0, uDir);" +
      "float d = smoothstep(0.0, 0.85, -s) * uD, l = smoothstep(0.0, 0.85, s) * uL, w = d + l;" +
      "gl_FragColor = vec4((uDc * d + uLc * l) / max(w, 0.0001), a * w); }"
  });
  var shadeMesh = new THREE.Mesh(spriteGeo, shadeMat); shadeMesh.position.z = 8.6; body.add(shadeMesh);

  /* wheels: drawn under the body, as in the real top view; the front pair turns with the steering */
  var wheelMat = new THREE.MeshBasicMaterial({ map: texWheel, transparent: true, alphaTest: 0.02, depthWrite: false });
  var frontWheels = [];
  /* the tyres are tucked under the body, so they are not seen when driving straight; the front pair swings out of the arches
     as the car steers (see draw) */
  [[-1.43, 0.8, false], [-1.43, -0.8, false], [1.5, 0.8, true], [1.5, -0.8, true]].forEach(function (w) {
    var g = new THREE.Group(); g.position.set(w[0] * K, w[1] * K, 3); g.userData.sy = w[1];
    var m = new THREE.Mesh(spriteGeo, wheelMat); g.add(m); g.userData.mesh = m; car3d.add(g);
    if (w[2]) frontWheels.push(g);
  });
  scene.add(car3d);

  /* shadows are the car's own silhouette, so it sits on the page: a tight contact shadow right under the tyres, and a longer
     one cast away from the sun */
  function shadowMesh() {
    var m = new THREE.Mesh(spriteGeo, new THREE.MeshBasicMaterial({ map: texRed, color: 0x000000, transparent: true, alphaTest: 0.02, opacity: 0.3, depthWrite: false }));
    m.position.z = -6; scene.add(m); return m;
  }
  var shadowContact = shadowMesh(), shadowCast = [];
  for (var sci = 0; sci < 12; sci++) shadowCast.push(shadowMesh());     /* the long shadow is the silhouette swept away from the sun, in twelve steps, the first right under the car */

  /* the sun: where it stands decides how long the shadow is and which way it points, how bright the sun is on the paint,
     and the tint of the shadow. Each theme has its own; a change blends over the same 1.2 s as the page colours.
     [shadow length (px, at the far end), (unused), shadow strength, shadow rgb, (unused), (unused), daylight 0..1, body light rgb,
      light x, y (the glow's centre, as a fraction of the window: the light the car is lit by and casts its shadow away from)]
     The shadow points away from that light, to wherever the car is, and the car's sides are lit from it. */
  var SKY = {
    sunrise: [ 30, 0, 0.24, [12, 30, 66],  0, 0, 0.80, [0.93, 0.97, 1.00], -0.02, -0.04],     /* the glow at the top left corner */
    noon:    [  9, 0, 0.28, [0, 0, 0],     0, 0, 1.00, [1.00, 1.00, 1.00],  0.50, -0.06],     /* the glow at the top, so the shadow is short */
    sunset:  [ 36, 0, 0.26, [52, 16, 10],  0, 0, 0.85, [1.00, 0.90, 0.80],  1.02, -0.04],     /* the glow at the top right corner */
    night:   [ 20, 0, 0.09, [0, 0, 0],     0, 0, 0.00, [0.78, 0.82, 0.95],  0.88,  0.09]      /* the moon's glow at the top right: a faint shadow */
  };
  var SKY_MS = 1200, LAMP_DELAY = 1300;
  function palName() { var p = root.getAttribute("data-palette"); return SKY[p] ? p : (night() ? "night" : "noon"); }
  var skyTo = palName(), skyFrom = SKY[skyTo].slice(), skyT0 = -1e9, nightT0 = skyTo === "night" ? -1e9 : 0, lampK = skyTo === "night" ? 1 : 0;
  var skyNowV = SKY[skyTo].slice(), skyLast = 0;
  function mix(a, b, e) { return a + (b - a) * e; }
  function skyBusy(now) { return now - skyT0 < SKY_MS + 60 || (skyTo === "night" ? lampK < 1 : lampK > 0); }
  /* the sky values right now: the old theme's values eased into the new theme's over SKY_MS */
  function skyStep(now, dt) {
    var p = palName();
    if (p !== skyTo) { skyFrom = skyNowV; skyTo = p; skyT0 = now; if (p === "night") nightT0 = now; }
    var u = clamp((now - skyT0) / SKY_MS, 0, 1), e = u * u * u * (u * (6 * u - 15) + 10), T = SKY[skyTo], v = [];
    for (var i = 0; i < 10; i++) {
      if (i === 3 || i === 7) { var f = skyFrom[i], t = T[i]; v.push([mix(f[0], t[0], e), mix(f[1], t[1], e), mix(f[2], t[2], e)]); }
      else v.push(mix(skyFrom[i], T[i], e));
    }
    skyNowV = v;
    /* the lamps come on only after the night colours have fully settled, and go out at once when it is no longer night */
    var lampWant = skyTo === "night" && now - nightT0 >= LAMP_DELAY;
    var wall = clamp((now - skyLast) / 1000, 0, 0.5); skyLast = now;      /* real elapsed time, so a slow frame rate does not stretch the fade */
    lampK = clamp(lampK + (lampWant ? wall / 0.7 : -wall / 0.25), 0, 1);
    return v;
  }

  /* exhaust puffs */
  var puffTex = (function () {
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  var puffs = [];
  for (var pi0 = 0; pi0 < 12; pi0++) {
    var pm = new THREE.SpriteMaterial({ map: puffTex, color: 0xa0a6b2, transparent: true, opacity: 0, depthWrite: false });
    var ps = new THREE.Sprite(pm); ps.visible = false; ps.position.z = -3; scene.add(ps);
    puffs.push({ s: ps, age: 1, life: 0.6, vx: 0, vy: 0 });
  }
  var puffClock = 0, puffIdx = 0;

  /* ================================================================= the page */
  function night() {
    var th = root.getAttribute("data-theme");
    return th ? th === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  var SKIP_TAG = /^(SCRIPT|STYLE|LINK|META|BR|HEAD|HTML|NOSCRIPT|PATH|G|CIRCLE|RECT|LINE|POLYLINE|POLYGON|USE|SPAN|B|I|EM|STRONG|SMALL|CODE|LABEL|SUP|SUB|TIME|MARK)$/i;
  var SKIP_IN = "#car-canvas,#car-light,#car-beam,#car-sat,.toycar-btn,.toycar-toast,#intro";
  function alphaOf(c) {
    var m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return c && c !== "transparent" ? 1 : 0;
    var p = m[1].split(/[ ,\/]+/);
    return p.length > 3 ? parseFloat(p[3]) : 1;
  }
  function fixedAncestor(el, cache) {
    var chain = [], cur = el, res = false;
    while (cur && cur !== document.body && cur !== root) {
      if (cache.has(cur)) { res = cache.get(cur); break; }
      chain.push(cur);
      var pos = getComputedStyle(cur).position;
      if (pos === "fixed" || pos === "sticky") { res = true; break; }
      cur = cur.parentElement;
    }
    chain.forEach(function (e) { cache.set(e, res); });
    return res;
  }
  /* how many rows of text an element holds: 0 for none, 1 for a single row, 2 for two or more */
  function textRows(el) {
    var tops = [], range = document.createRange(), walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = walker.nextNode())) {
      if (!/\S/.test(n.nodeValue)) continue;
      range.selectNodeContents(n);
      var rs = range.getClientRects();
      for (var i = 0; i < rs.length; i++) {
        if (rs[i].width < 1) continue;
        var t = Math.round(rs[i].top / 5);
        if (tops.indexOf(t) < 0) tops.push(t);
        if (tops.length > 1) return 2;
      }
    }
    return tops.length;
  }

  /* the four corner radii [top-left, top-right, bottom-right, bottom-left] of a block, in px, as it is actually drawn:
     percentages and elliptical corners are resolved, and neighbouring radii are scaled down if they would overlap */
  function cornerRadii(cs, w, h) {
    function one(v) {
      var p = (v || "0").split(" "), a = p[0], b = p[1] || p[0];
      function px(x, ref) { return x.indexOf("%") > -1 ? parseFloat(x) / 100 * ref : (parseFloat(x) || 0); }
      return Math.min(px(a, w), px(b, h));
    }
    var r = [one(cs.borderTopLeftRadius), one(cs.borderTopRightRadius), one(cs.borderBottomRightRadius), one(cs.borderBottomLeftRadius)];
    var f = 1;
    if (r[0] + r[1] > w) f = Math.min(f, w / (r[0] + r[1]));
    if (r[3] + r[2] > w) f = Math.min(f, w / (r[3] + r[2]));
    if (r[0] + r[3] > h) f = Math.min(f, h / (r[0] + r[3]));
    if (r[1] + r[2] > h) f = Math.min(f, h / (r[1] + r[2]));
    return r.map(function (x) { return x * f; });
  }
  var inkRects = [];     /* text rows and pictures, in document pixels: [left, top, right, bottom] */
  var boxes = [];        /* blocks with a background colour, which catch the light at their edges */
  var marked = [];       /* small blocks that are drawn above the car */
  var markedRects = [];  /* their places in the document: [left, top, right, bottom] */
  var paneRects = [];    /* the panes of glass the car drives under, never parks under: [left, top, right, bottom] in document pixels */
  var textObs = [];      /* rows of ordinary text, which the car drives around: [left, top, right, bottom] in document pixels */
  var glowEls = [];      /* white buttons and boxes: [{el, l, t, w, h, box, lv}] in document pixels */
  var glowWords = [];    /* the words of the page's text: {n: text node, o: offset, len, l, w, cy, lv: light level per character, act} */
  /* the words themselves glow: ranges are handed to the CSS highlight API (::highlight(car-g1..3) carries a text-shadow) */
  var HL = (window.CSS && CSS.highlights && window.Highlight) ? [1, 2, 3].map(function (i) { var h = new Highlight(); CSS.highlights.set("car-g" + i, h); return h; }) : null;
  function clearWords() { if (HL) HL.forEach(function (h) { h.clear(); }); glowWords.forEach(function (g) { if (g.act) { g.lv.fill(0); g.act = 0; } }); }
  function clearGlow() {
    clearWords();
    glowEls.forEach(function (g) { if (g.lv) { g.el.classList.remove("lit-b" + g.lv); g.lv = 0; } });
  }
  function brightRgb(c, min) {
    var m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return false;
    var p = m[1].split(/[ ,\/]+/).map(parseFloat);
    return (p.length < 4 || p[3] > 0.5) && p[0] >= min && p[1] >= min && p[2] >= min;
  }
  /* Frosted glass. Anything drawn above the page (a tag, a chip, a button, a card, any box with a fill) is above the car, which drives
     under it; each such box becomes a pane of glass: its own fill, made see-through, with a blur behind it, so the car shows
     through softly. The fill is found by which theme colour it is (data-cg), and the CSS makes that colour translucent. */
  var GLASS_INLINE = /^(SPAN|LABEL|CODE|MARK|SMALL)$/;      /* inline elements that can carry a fill of their own */
  var glassEls = [], GLASS_TOKENS = ["--surface", "--chip", "--accent-soft", "--line", "--ink", "--accent"];
  var glassIO = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle("cg-vis", e.isIntersecting); });      /* the blur is only paid for while a pane is on screen */
  }, { rootMargin: "160px" }) : null;
  var tokProbe = document.createElement("i");      /* one permanent probe (adding and removing one would look like a page change) */
  tokProbe.setAttribute("aria-hidden", "true"); tokProbe.style.cssText = "position:fixed;left:-9px;top:-9px;width:1px;height:1px;pointer-events:none;visibility:hidden";
  document.body.appendChild(tokProbe);
  function tokenMap() {
    var map = {};
    GLASS_TOKENS.forEach(function (t) { tokProbe.style.backgroundColor = "var(" + t + ")"; map[getComputedStyle(tokProbe).backgroundColor] = t.slice(2); });
    return map;
  }
  /* While the page is read, transitions are switched off (html.cg-scan): a box with a background transition (a round icon link, say)
     would otherwise still show its old, see-through glass fill a moment after its classes are cleared, miss its theme colour, and
     so lose its pane of glass until the next scan. */
  function collectPage() {
    root.classList.add("cg-scan");
    try { collectPageNow(); }
    finally { void document.body.offsetWidth; root.classList.remove("cg-scan"); }
  }
  function collectPageNow() {
    marked.forEach(function (m) { m.classList.remove("above-car"); });
    marked = []; markedRects = [];
    glassEls.forEach(function (g) { g.classList.remove("above-car", "car-glass", "car-glass-abs", "cg-vis"); g.removeAttribute("data-cg"); if (glassIO) glassIO.unobserve(g); });
    glassEls = []; var tokMap = tokenMap();
    clearGlow(); var glow2 = [], words2 = [], glowSeen = new Map();
    var sx = window.pageXOffset || 0, sy = window.pageYOffset || 0, cache = new Map(), range = document.createRange();
    var ink = [], bx = [], seen = new Set(), lastMarked = null, lastGlass = null, smallRows = [];
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !/\S/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        var p = n.parentElement;
        if (!p || p.closest("script,style,noscript," + SKIP_IN)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = walker.nextNode())) {
      if (fixedAncestor(n.parentElement, cache)) continue;
      range.selectNodeContents(n);
      var rs = range.getClientRects();
      var pe = n.parentElement, white = glowSeen.get(pe);
      if (white === undefined) {      /* every visible text colour glows, so long as the letters are actually painted (not clear gradient text) */
        var pcs = getComputedStyle(pe), fill = pcs.webkitTextFillColor;
        var paint = fill && fill.indexOf("rgb") > -1 ? fill : pcs.color;
        white = alphaOf(pcs.color) > 0.3 && alphaOf(paint) > 0.3;
        if (white) {                    /* dark letters (on a white button, say) cannot glow: a glow in their own colour would be a dark smudge */
          var pm = /rgba?\(([^)]+)\)/.exec(paint);
          if (pm) {
            var pp = pm[1].split(/[ ,\/]+/).map(parseFloat);
            if ((0.2126 * pp[0] + 0.7152 * pp[1] + 0.0722 * pp[2]) / 255 < 0.25) white = false;
          }
        }
        glowSeen.set(pe, white);
      }
      for (var i = 0; i < rs.length; i++) {
        var r0 = rs[i];
        if (r0.width < 2 || r0.height < 2) continue;
        ink.push([r0.left + sx, r0.top + sy, r0.right + sx, r0.bottom + sy]);
        smallRows.push([pe, r0.left + sx, r0.top + sy, r0.right + sx, r0.bottom + sy]);
      }
      if (white && night() && HL) {
        var txt = n.nodeValue, wre = /\S+/g, wm;
        while ((wm = wre.exec(txt))) {
          range.setStart(n, wm.index); range.setEnd(n, wm.index + wm[0].length);
          var wr = range.getBoundingClientRect();
          if (wr.width < 1 || wr.height < 1) continue;
          words2.push({ n: n, o: wm.index, len: wm[0].length, l: wr.left + sx, w: wr.width, cy: (wr.top + wr.bottom) / 2 + sy, lv: new Uint8Array(wm[0].length), act: 0 });
        }
      }
    }
    Array.prototype.forEach.call(document.querySelectorAll("img,video,svg,input,textarea,select"), function (el) {
      if (el.closest(SKIP_IN) || fixedAncestor(el, cache)) return;
      var r1 = el.getBoundingClientRect();
      if (r1.width < 8 || r1.height < 8) return;
      ink.push([r1.left + sx, r1.top + sy, r1.right + sx, r1.bottom + sy]);
    });
    var all = document.body.getElementsByTagName("*"), vh = window.innerHeight;
    for (var e = 0; e < all.length; e++) {
      var el2 = all[e], tag = el2.tagName;
      var inline = SKIP_TAG.test(tag);
      if ((inline && !GLASS_INLINE.test(tag)) || el2.closest(SKIP_IN)) continue;
      var r = el2.getBoundingClientRect();
      if (r.width < 22 || r.height < 14) continue;
      var big = tag === "SECTION" || el2.classList.contains("hero") || (el2.parentElement && el2.parentElement.id === "main");
      if (!big && r.height > 3 * vh) continue;
      var cs = getComputedStyle(el2);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      var hasBg = alphaOf(cs.backgroundColor) > 0.05;
      var hasBorder = (parseFloat(cs.borderTopWidth) || 0) > 0 && cs.borderTopStyle !== "none" && alphaOf(cs.borderTopColor) > 0.05;
      if (!hasBg && !hasBorder) continue;
      var fx = fixedAncestor(el2, cache);
      if (inline) {      /* a span (a pill, a badge, a count) matters here only if it has a fill: it is a pane of glass too */
        var cgi = hasBg && !fx && (cs.position === "static" || cs.position === "relative") ? tokMap[cs.backgroundColor] : null;
        if (cgi) {
          el2.classList.add("car-glass"); el2.setAttribute("data-cg", cgi); glassEls.push(el2);
          if (!(lastGlass && lastGlass.contains(el2))) { el2.classList.add("above-car"); lastGlass = el2; lastMarked = el2; if (glassIO) glassIO.observe(el2); }
        }
        continue;
      }
      /* a button, chip, label or block with a single row of text goes above the car */
      var inPlace = !fx && !big && !(lastMarked && lastMarked.contains(el2)) && (cs.position === "static" || cs.position === "relative");
      if (inPlace && r.height <= 120 && r.width * r.height <= 60000 && textRows(el2) === 1) {
        el2.classList.add("above-car"); marked.push(el2); markedRects.push([r.left + sx, r.top + sy, r.right + sx, r.bottom + sy]); lastMarked = el2;
      }
      /* a pane of glass: any other box with a fill (or a rounded outline), above the car; it does not hop when the car passes */
      var cg = hasBg ? tokMap[cs.backgroundColor] : ((parseFloat(cs.borderTopLeftRadius) || 0) >= 6 ? "veil" : null);
      var inGlass = !!(lastGlass && lastGlass.contains(el2));
      /* a box laid out with position:absolute (a card on a stage) keeps its place: it only gets a z-index. Hidden pop-ups are left alone. */
      var absGlass = !fx && !big && cs.position === "absolute" && cs.visibility === "visible" && parseFloat(cs.opacity) > 0.5;
      if ((inPlace || absGlass) && cg && !el2.classList.contains("ph-stack") && !inGlass) {   /* (the portrait is a photograph: nothing to see through) */
        el2.classList.add(inPlace ? "above-car" : "car-glass-abs", "car-glass"); el2.setAttribute("data-cg", cg); glassEls.push(el2); lastGlass = el2; lastMarked = el2;
        if (glassIO) glassIO.observe(el2);
      } else if (inGlass && hasBg && cg !== "veil" && !fx && (cs.position === "static" || cs.position === "relative")) {
        /* a box with its own fill inside a pane (a cell in the stats block, a pill in a list): its fill is see-through too, or it would
           hide the car behind it. The pane's blur already reaches it, so it needs no blur of its own. */
        el2.classList.add("car-glass"); el2.setAttribute("data-cg", cg); glassEls.push(el2);
      }
      if (hasBg && night() && !fx && brightRgb(cs.backgroundColor, 200)) glow2.push({ el: el2, l: r.left + sx, t: r.top + sy, w: r.width, h: r.height, box: true, lv: 0 });
      if (!hasBg) continue;                      /* only blocks with a visible fill have an edge to light */
      var key = Math.round(r.left) + "," + Math.round(r.top) + "," + Math.round(r.width) + "," + Math.round(r.height);
      if (seen.has(key)) continue;
      seen.add(key);
      var rads = cornerRadii(cs, r.width, r.height);
      /* a block inside a rounded box that clips its content (overflow hidden) has its corners cut by that box: where its own
         corner sits in the clipping box's corner, it takes that corner's curve instead of showing a right angle */
      for (var pa = el2.parentElement; pa && pa !== document.body; pa = pa.parentElement) {
        var pcs2 = getComputedStyle(pa);
        if (pcs2.overflow === "visible" && pcs2.overflowX === "visible" && pcs2.overflowY === "visible") continue;
        var prr = cornerRadii(pcs2, pa.offsetWidth || 1, pa.offsetHeight || 1);
        if (Math.max(prr[0], prr[1], prr[2], prr[3]) < 1) continue;
        var pr0 = pa.getBoundingClientRect(), bl = parseFloat(pcs2.borderLeftWidth) || 0, bt = parseFloat(pcs2.borderTopWidth) || 0,
            brr = parseFloat(pcs2.borderRightWidth) || 0, bbm = parseFloat(pcs2.borderBottomWidth) || 0;
        var pl = pr0.left + bl, ptp = pr0.top + bt, pright = pr0.right - brr, pbot = pr0.bottom - bbm;
        var ins = [Math.max(bl, bt), Math.max(brr, bt), Math.max(brr, bbm), Math.max(bl, bbm)];
        var nearL = Math.abs(r.left - pl) < 2, nearR = Math.abs(r.right - pright) < 2, nearT = Math.abs(r.top - ptp) < 2, nearB = Math.abs(r.bottom - pbot) < 2;
        var cut = [nearL && nearT, nearR && nearT, nearR && nearB, nearL && nearB];
        for (var ci2 = 0; ci2 < 4; ci2++) if (cut[ci2]) rads[ci2] = Math.max(rads[ci2], Math.max(0, prr[ci2] - ins[ci2]));
        break;
      }
      bx.push({ el: el2, l: r.left + (fx ? 0 : sx), t: r.top + (fx ? 0 : sy), w: r.width, h: r.height, rads: rads, fixed: fx, big: !!big });
    }
    /* headings and section headers are driven under too, so they get a pane of glass as well (a faint veil of the page colour and a blur) */
    Array.prototype.forEach.call(document.querySelectorAll("h1,h2,h3,h4,h5,h6,.sec-head,.kicker"), function (h) {
      if (h.closest(SKIP_IN) || h.closest(".car-glass") || fixedAncestor(h, cache)) return;      /* (a heading inside a pane is already behind glass) */
      var hr = h.getBoundingClientRect();
      if (hr.width < 22 || hr.height < 10) return;
      h.classList.add("above-car", "car-glass"); h.setAttribute("data-cg", "page"); glassEls.push(h);
      if (glassIO) glassIO.observe(h);
    });
    /* where the panes are (a heading counts as the width of its words, not of its whole row) */
    var panes = [];
    glassEls.forEach(function (g) {
      if (!g.classList.contains("above-car") && !g.classList.contains("car-glass-abs")) return;      /* a pane inside another is covered by it */
      var rr;
      if (g.getAttribute("data-cg") === "page") { var rg = document.createRange(); rg.selectNodeContents(g); rr = rg.getBoundingClientRect(); }
      else rr = g.getBoundingClientRect();
      if (rr.width < 8 || rr.height < 8) return;
      panes.push([rr.left + sx, rr.top + sy, rr.right + sx, rr.bottom + sy]);
    });
    paneRects = panes;
    /* headings, section headers and the text of buttons and chips are driven under; everything else is small text to go around */
    var under = new Map(), obs = [];
    smallRows.forEach(function (q) {
      var u = under.get(q[0]);
      if (u === undefined) { u = !!q[0].closest("h1,h2,h3,h4,h5,h6,.sec-head,.kicker,.above-car"); under.set(q[0], u); }
      if (!u) obs.push([q[1], q[2], q[3], q[4]]);
    });
    textObs = obs;
    inkRects = ink; boxes = bx; glowEls = glow2; glowWords = words2; bgCache.clear();
  }
  /* is this viewport point clear of text, pictures and panes of glass by at least pad pixels? */
  function isBlank(x, y, pad) {
    var dy = y + (window.pageYOffset || 0);
    for (var i = 0; i < inkRects.length; i++) {
      var q = inkRects[i];
      if (x > q[0] - pad && x < q[2] + pad && dy > q[1] - pad && dy < q[3] + pad) return false;
    }
    for (var j = 0; j < paneRects.length; j++) {
      var p = paneRects[j];
      if (x > p[0] - pad && x < p[2] + pad && dy > p[1] - pad && dy < p[3] + pad) return false;
    }
    return true;
  }
  /* The car may drive under the glass but never stops there: a goal that lies under a pane is moved to the nearest place just outside it. */
  function pushOut(x, y) {
    var sy0 = window.pageYOffset || 0, dy = y + sy0, pad = 26 * S;
    for (var n = 0; n < 6; n++) {
      var hit = null;
      for (var j = 0; j < paneRects.length; j++) {
        var p = paneRects[j];
        if (x > p[0] - pad && x < p[2] + pad && dy > p[1] - pad && dy < p[3] + pad) { hit = p; break; }
      }
      if (!hit) break;
      var cands = [[hit[0] - pad - x, 0], [hit[2] + pad - x, 0], [0, hit[1] - pad - dy], [0, hit[3] + pad - dy]], best = null, bestD = 1e9;
      for (var c = 0; c < 4; c++) {
        var nx = x + cands[c][0], ny = dy + cands[c][1] - sy0, d = Math.abs(cands[c][0]) + Math.abs(cands[c][1]);
        if (nx < 30 || nx > W - 30 || ny < 70 || ny > H - 30) d += 4000;      /* prefer a way out that stays in view */
        if (d < bestD) { bestD = d; best = cands[c]; }
      }
      x += best[0]; dy += best[1];
    }
    return [clamp(x, 24, W - 24), clamp(dy - sy0, 24, H - 24)];
  }
  var rebuildTimer = 0;
  function scheduleRebuild(delay) {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(function () { collectPage(); wake(); }, delay == null ? 450 : delay);
  }

  /* The route goes around ordinary text. The viewport is cut into a grid; cells near small text are walls (expensive, not
     forbidden, so a car that starts on text, or is sent to a spot on text, can still get there by the shortest crossing).
     A* finds the way, the path is pulled straight where it can be, and its corners are cut so the car can follow them. */
  function plan(sx0, sy0, gx, gy) {
    var straight = [{ x: sx0, y: sy0 }, { x: gx, y: gy }];
    if (!textObs.length) return straight;
    var cs = Math.max(8 * S, Math.sqrt(W * H / 16000)), nx = Math.ceil(W / cs), ny = Math.ceil(H / cs);
    var blocked = new Uint8Array(nx * ny), pad = 18 * S, sy = scrollNow, i, j;
    for (i = 0; i < textObs.length; i++) {
      var q = textObs[i];
      var c0 = Math.max(0, Math.floor((q[0] - pad) / cs)), c1 = Math.min(nx - 1, Math.floor((q[2] + pad) / cs));
      var r0 = Math.max(0, Math.floor((q[1] - sy - pad) / cs)), r1 = Math.min(ny - 1, Math.floor((q[3] - sy + pad) / cs));
      for (j = r0; j <= r1; j++) for (var ii = c0; ii <= c1; ii++) blocked[j * nx + ii] = 1;
    }
    function clearAround(px, py) {          /* the car's own spot and the goal are open ground */
      var rad = 26 * S, c0 = Math.max(0, Math.floor((px - rad) / cs)), c1 = Math.min(nx - 1, Math.floor((px + rad) / cs));
      var r0 = Math.max(0, Math.floor((py - rad) / cs)), r1 = Math.min(ny - 1, Math.floor((py + rad) / cs));
      for (var jj = r0; jj <= r1; jj++) for (var ci = c0; ci <= c1; ci++) {
        if (Math.hypot((ci + 0.5) * cs - px, (jj + 0.5) * cs - py) < rad) blocked[jj * nx + ci] = 0;
      }
    }
    clearAround(sx0, sy0); clearAround(gx, gy);
    function cellOf(x, y) { return clamp(Math.floor(y / cs), 0, ny - 1) * nx + clamp(Math.floor(x / cs), 0, nx - 1); }
    var sc = cellOf(sx0, sy0), gc = cellOf(gx, gy);
    if (sc === gc) return straight;
    /* A* with a binary heap */
    var N = nx * ny, g = new Float32Array(N).fill(1e9), par = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    var heap = [], hf = [];
    function push(c, f) {
      var k = heap.length; heap.push(c); hf.push(f);
      while (k > 0) { var p = (k - 1) >> 1; if (hf[p] <= hf[k]) break; var tc = heap[p], tf = hf[p]; heap[p] = heap[k]; hf[p] = hf[k]; heap[k] = tc; hf[k] = tf; k = p; }
    }
    function pop() {
      var top = heap[0], lc = heap.pop(), lf = hf.pop();
      if (heap.length) {
        heap[0] = lc; hf[0] = lf; var k = 0, n = heap.length;
        for (;;) {
          var l = 2 * k + 1, r = l + 1, m = k;
          if (l < n && hf[l] < hf[m]) m = l;
          if (r < n && hf[r] < hf[m]) m = r;
          if (m === k) break;
          var tc = heap[m], tf = hf[m]; heap[m] = heap[k]; hf[m] = hf[k]; heap[k] = tc; hf[k] = tf; k = m;
        }
      }
      return top;
    }
    var gx0 = gc % nx, gy0 = (gc / nx) | 0;
    function hEst(c) { var dxc = Math.abs((c % nx) - gx0), dyc = Math.abs(((c / nx) | 0) - gy0); return Math.max(dxc, dyc) + 0.4142 * Math.min(dxc, dyc); }
    g[sc] = 0; push(sc, hEst(sc));
    var found = false;
    while (heap.length) {
      var cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === gc) { found = true; break; }
      var cx = cur % nx, cy = (cur / nx) | 0;
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        var ex = cx + ox, ey = cy + oy;
        if (ex < 0 || ey < 0 || ex >= nx || ey >= ny) continue;
        var nc = ey * nx + ex;
        if (closed[nc]) continue;
        if (ox && oy && (blocked[cy * nx + ex] || blocked[ey * nx + cx]) && !(blocked[nc] && blocked[cur])) continue;   /* no squeezing between two corners */
        var stepc = (ox && oy ? 1.4142 : 1) * (blocked[nc] ? 5 : 1);
        var ng = g[cur] + stepc;
        if (ng < g[nc]) { g[nc] = ng; par[nc] = cur; push(nc, ng + hEst(nc)); }
      }
    }
    if (!found) return straight;
    var cells = [], c = gc;
    while (c !== sc && c >= 0) { cells.push(c); c = par[c]; }
    cells.reverse();
    var pts = [{ x: sx0, y: sy0 }];
    for (i = 0; i < cells.length - 1; i++) pts.push({ x: (cells[i] % nx + 0.5) * cs, y: (((cells[i] / nx) | 0) + 0.5) * cs });
    pts.push({ x: gx, y: gy });
    function los(ax, ay, bx, by) {
      var d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / (cs * 0.4)));
      for (var s = 1; s < n; s++) if (blocked[cellOf(ax + (bx - ax) * s / n, ay + (by - ay) * s / n)]) return false;
      return true;
    }
    /* pull the path straight: from each point, jump to the furthest point that can be seen from it */
    var out = [pts[0]], from = 0;
    while (from < pts.length - 1) {
      var to = from + 1, fails = 0;
      for (var k2 = from + 2; k2 < pts.length && fails < 10; k2++) {
        if (los(pts[from].x, pts[from].y, pts[k2].x, pts[k2].y)) { to = k2; fails = 0; } else fails++;
      }
      out.push(pts[to]); from = to;
    }
    /* cut each corner short, so the car's turn fits */
    var res = [out[0]];
    for (i = 1; i < out.length - 1; i++) {
      var P = out[i], A = out[i - 1], B = out[i + 1], da = Math.hypot(A.x - P.x, A.y - P.y), db = Math.hypot(B.x - P.x, B.y - P.y);
      var cut = Math.min(28 * S, da * 0.4, db * 0.4);
      if (cut < 6 * S) { res.push(P); continue; }
      var p1 = { x: P.x + (A.x - P.x) / da * cut, y: P.y + (A.y - P.y) / da * cut }, p2 = { x: P.x + (B.x - P.x) / db * cut, y: P.y + (B.y - P.y) / db * cut };
      if (los(p1.x, p1.y, p2.x, p2.y)) { res.push(p1); res.push(p2); } else res.push(P);
    }
    res.push(out[out.length - 1]);
    return res;
  }

  /* ================================================================= car physics */
  var car = { x: 0, y: 0, th: -0.6, v: 0, delta: 0, yaw: 0, accel: 0, mode: 1, hop: 0 };
  var pointer = null, goalX = 0, goalY = 0;
  var route = null, routeLen = 0, routeCum = [], seg = 0, planAt = 0, planGoalX = -1e9, planGoalY = -1e9, planScroll = 0;
  var brakeOn = false;
  var vMaxF, vMaxR, aMax, aBrake, aLat, wheelbase, offX, offY;

  function setScale() {
    S = W < 640 ? 0.78 : 1;
    car3d.scale.setScalar(S); shadowContact.scale.setScalar(S); shadowCast.forEach(function (m) { m.scale.setScalar(S); });
    wheelbase = L * S;
    vMaxF = 400 * S; vMaxR = 140 * S; aMax = 480 * S; aBrake = 950 * S; aLat = 1000 * S;
    offX = 26 * S; offY = 30 * S;
  }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  var routeTurns = [], routeCorners = [];
  function setRoute(pts) {
    route = pts; routeCum = [0];
    for (var i = 1; i < pts.length; i++) routeCum.push(routeCum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    routeLen = routeCum[routeCum.length - 1]; seg = 0;
    routeTurns = []; routeCorners = [];
    for (var cj = 1; cj < pts.length - 1; cj++) {
      var ax1 = pts[cj].x - pts[cj - 1].x, ay1 = pts[cj].y - pts[cj - 1].y, ax2 = pts[cj + 1].x - pts[cj].x, ay2 = pts[cj + 1].y - pts[cj].y;
      var phi = Math.abs(wrap(Math.atan2(ay2, ax2) - Math.atan2(ay1, ax1)));
      if (phi > 0.12) routeCorners.push({ s: routeCum[cj], phi: phi });
    }
    for (var j = 0; j < pts.length; j++) {
      if (!pts[j].arc) continue;
      var k = j; while (k + 1 < pts.length && pts[k + 1].arc) k++;
      routeTurns.push({ s0: routeCum[j], s1: routeCum[k], r: pts[j].r });
      j = k;
    }
  }
  /* point on the route at arc length s */
  var tp = { x: 0, y: 0 };
  function routeAt(s) {
    s = clamp(s, 0, routeLen);
    var i = Math.min(seg, route.length - 2);
    while (i < route.length - 2 && routeCum[i + 1] < s) i++;
    var l = routeCum[i + 1] - routeCum[i], t = l > 0 ? (s - routeCum[i]) / l : 0;
    tp.x = route[i].x + (route[i + 1].x - route[i].x) * t; tp.y = route[i].y + (route[i + 1].y - route[i].y) * t;
    return tp;
  }
  function project() {
    var best = 1e18, bs = 0;
    for (var i = seg; i < Math.min(route.length - 1, seg + 8); i++) {
      var ax = route[i].x, ay = route[i].y, bx = route[i + 1].x, by = route[i + 1].y;
      var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      var t = clamp(((car.x - ax) * dx + (car.y - ay) * dy) / l2, 0, 1);
      var px = ax + dx * t, py = ay + dy * t, d = (px - car.x) * (px - car.x) + (py - car.y) * (py - car.y);
      if (d < best) { best = d; bs = routeCum[i] + Math.sqrt(l2) * t; seg = i; }
    }
    return bs;
  }

  var scrollNow = 0, simTime = 0, gearTime = 0, closeTime = 0, closeGX = 0, closeGY = 0;
  var fwdTravel = 1e9;       /* how far the car has driven forward since it last was in reverse: a reverse needs some forward driving before it */
  var gearLog = [], shuffleLock = 0, revT = -99;     /* revT: when the car last backed up (the reverse lamps stay on a moment after it stops) */   /* recent gear changes; too many in a short time is a shuffle, and the car stops it */
  /* ---- roaming: a second mode, switched on by tapping the car ---- */
  var roam = true, roamGoal = null, roamWaiting = true, roamWaitUntil = 1.2, roamGoalAt = 0, lastScrollY = 0;
  /* a random spot in plain view where nothing is written: a street, a gutter, or an empty patch of page */
  function blankSpot(minFromCar) {
    for (var i = 0; i < 90; i++) {
      var q = [rnd(54, W - 54), rnd(86, H - 56)];
      if (q[0] < 90 && q[1] > H - 90) continue;                                      /* keep clear of the on/off buttons */
      if (minFromCar && Math.hypot(q[0] - car.x, q[1] - car.y) < minFromCar * S) continue;   /* a proper drive, not a shuffle */
      if (!isBlank(q[0], q[1], 22 * S)) continue;                                    /* never on text or a picture */
      return { x: q[0], y: q[1] };
    }
    return null;
  }
  var roamRev = false;   /* the current goal is behind the car, and is reached by reversing */
  function pickRoamGoal() {
    /* a lively drive: half the goals are behind the car (it backs up to them), the rest are off to the side or behind so that
       it has to turn properly, rather than rolling on in a straight line */
    var cth = Math.cos(car.th), sth = Math.sin(car.th), wantRev = Math.random() < 0.5 && fwdTravel >= 30 * S, spot = null;
    roamRev = false;
    for (var tries = 0; tries < 16 && !spot; tries++) {
      var q = blankSpot(wantRev ? 70 : 90);
      if (!q) break;
      var qd = Math.hypot(q.x - car.x, q.y - car.y), cosA = ((q.x - car.x) * cth + (q.y - car.y) * sth) / (qd || 1);
      if (wantRev) { if (cosA < -0.5 && qd < 360 * S) { spot = q; roamRev = true; } }
      else if (cosA < 0.55) spot = q;
    }
    if (!spot) spot = blankSpot(70);
    if (!spot) { roamGoal = { x: car.x, y: car.y }; roamGoalAt = simTime; roamWaiting = true; roamWaitUntil = simTime + 1; return; }
    roamGoal = spot; roamGoalAt = simTime; roamWaiting = false;
  }
  function onScreen(m) { return car.x > -m && car.x < W + m && car.y > -m && car.y < H + m; }
  function roamStep() {
    var visible = onScreen(10);
    var goalBad = !roamGoal || roamGoal.y < 60 || roamGoal.y > H - 30 || roamGoal.x < 30 || roamGoal.x > W - 30;
    if (roamWaiting) {
      if (simTime >= roamWaitUntil || !visible) pickRoamGoal();
    } else if (goalBad || simTime - roamGoalAt > 16) {
      pickRoamGoal();
    }
    if (roamWaiting) { goalX = car.x; goalY = car.y; } else { goalX = roamGoal.x; goalY = roamGoal.y; }
  }

  function step(dt) {
    simTime += dt;
    /* the car stands on the page, in either mode: when the page scrolls, the car scrolls with it, and in follow
       mode it then drives back to the pointer */
    var ds = scrollNow - lastScrollY; lastScrollY = scrollNow;
    if (ds) { car.y -= ds; if (roamGoal) roamGoal.y -= ds; }
    if (roam) roamStep();
    else {
      if (!pointer) return;
      /* point at the car and it stays put, so it can be tapped */
      if (Math.hypot(pointer.x - car.x, pointer.y - car.y) < 30 * S) { goalX = car.x; goalY = car.y; }
      else { goalX = clamp(pointer.x + offX, 24, W - 24); goalY = clamp(pointer.y + offY, 24, H - 24); }
    }
    if (paneRects.length) { var po = pushOut(goalX, goalY); goalX = po[0]; goalY = po[1]; }      /* never park under a pane */
    var dxg = goalX - car.x, dyg = goalY - car.y, dist = Math.hypot(dxg, dyg);
    var now = simTime;

    /* replan when the goal or the page has moved, or now and then while driving */
    var moved = Math.hypot(goalX - planGoalX, goalY - planGoalY) > 14 || Math.abs(scrollNow - planScroll) > 6;
    if (!route || (moved && now - planAt > 0.12) || (now - planAt > 0.5 && dist > 12)) {
      setRoute(plan(car.x, car.y, goalX, goalY));
      planAt = now; planGoalX = goalX; planGoalY = goalY; planScroll = scrollNow;
    }

    var sProj = project();
    var rem = Math.max(0, routeLen - sProj);

    /* forward or reverse? Near the spot, ask which gear can actually reach it: a point inside the car's turning circle
       cannot be reached by an arc, so the car backs off (or drives off) first and tries again, like a real 3-point turn. */
    var R = wheelbase / Math.tan(0.62) * 1.12;
    var cth = Math.cos(car.th), sth = Math.sin(car.th);
    var along = dxg * cth + dyg * sth, side = -dxg * sth + dyg * cth;
    function reach(gr) { var fx = along * gr, fy = Math.abs(side); var Rt = R - 13 * S; return fx > 0 && fx * fx + (fy - R) * (fy - R) >= Rt * Rt; }
    var want = car.mode, escape = false;
    var gd = route.length > 2 ? Math.max(dist, rem) : dist;       /* the way left to go, not as the crow flies */
    if (roam && roamRev && !roamWaiting && dist > 13 * S && gd < 380 * S && reach(-1)) want = -1;      /* back up to the spot */
    else if (roam && !roamRev && car.mode === -1 && !roamWaiting && dist > 13 * S && reach(1)) want = 1;   /* a forward goal after a reverse: drive forward */
    else if (gd < 2.8 * R && dist > 13 * S) {
      if (!reach(car.mode)) {
        if (reach(-car.mode)) want = -car.mode;
        else { escape = true; want = along > 0 ? -1 : 1; }
      }
    } else if (gd > 150 * S) want = 1;
    gearTime += dt;
    if (want === -1 && car.mode === 1 && fwdTravel < 30 * S) want = 1;       /* never two reverses in a row: some forward driving must come between */
    if (want !== car.mode && Math.abs(car.v) < 10 && gearTime > 0.45) {
      car.mode = want; gearTime = 0; if (car.mode === -1) revT = simTime;
      gearLog.push(simTime);
      while (gearLog.length && simTime - gearLog[0] > 5) gearLog.shift();
      if (gearLog.length >= 3) { shuffleLock = simTime + 3.5; gearLog.length = 0; }       /* to and fro: stop and call it done */
    }
    var switching = want !== car.mode;
    if (dist < 34 * S) closeTime += dt; else closeTime = 0;
    if (Math.hypot(goalX - closeGX, goalY - closeGY) > 20) { closeTime = 0; closeGX = goalX; closeGY = goalY; }
    var arrived = dist < 14 * S || closeTime > 4.5 || simTime < shuffleLock;   /* close enough is good enough: stop shuffling */

    /* pure pursuit toward a point further along the route */
    var Ld = clamp(0.32 * Math.abs(car.v) + 34 * S, 30 * S, 120 * S);
    var look = routeAt(sProj + Ld);
    var heading = car.mode === 1 ? car.th : car.th + Math.PI;
    var alpha = wrap(Math.atan2(look.y - car.y, look.x - car.x) - heading);
    var kappa = 2 * Math.sin(alpha) / Math.max(Ld, 1);
    var dTarget = Math.atan(wheelbase * kappa);
    if (car.mode === -1) dTarget = -dTarget;
    if (escape) dTarget = 0;
    var dMax = 0.62 / (1 + Math.pow(Math.abs(car.v) / (360 * S), 2));
    dTarget = clamp(dTarget, -dMax, dMax);
    car.delta += clamp(dTarget - car.delta, -5.5 * dt, 5.5 * dt);

    /* target speed: cruise, brake for the stop, slow for tight corners, crawl when facing away */
    var vLim = (car.mode === 1 ? vMaxF : vMaxR) * (roam && onScreen(0) ? 0.62 : 1);
    var vStop = Math.sqrt(2 * aBrake * 0.5 * Math.max(0, rem - 3 * S));
    var vCorner = Math.sqrt(aLat / Math.max(Math.abs(kappa), 1e-4));
    var vTurn = Math.abs(alpha) > 1.3 ? 150 * S : vLim;
    var vNear = Math.max(55 * S, gd * 4.5);       /* creep when close, so tight manoeuvres stay controlled */
    /* each right-angle turn is taken slowly: brake in time for it, hold a turning speed through it, then accelerate away */
    var vRoute = vLim;
    for (var tn = 0; tn < routeTurns.length; tn++) {
      var T = routeTurns[tn];
      if (T.s1 < sProj) continue;
      var vArc = Math.sqrt(550 * S * Math.max(20 * S, T.r * 0.6));
      vRoute = sProj >= T.s0 ? vArc : Math.sqrt(vArc * vArc + 2 * aBrake * 0.4 * (T.s0 - sProj));
      break;
    }
    for (var rc = 0; rc < routeCorners.length; rc++) {
      var C = routeCorners[rc], dC = C.s - sProj;
      if (dC < -12 * S) continue;
      var vc = Math.max(85 * S, vLim / (1 + 2.2 * C.phi * C.phi));
      vRoute = Math.min(vRoute, Math.sqrt(vc * vc + 2 * aBrake * 0.4 * Math.max(0, dC)));
    }
    var vDes = Math.min(vLim, vStop, vCorner, vTurn, vNear, vRoute);
    if (escape) vDes = Math.min(vDes, 95 * S);
    if (arrived) vDes = 0;
    vDes *= car.mode;
    if (switching) vDes = 0;

    var dv = vDes - car.v, a;
    if (dv > 0) a = Math.min(aMax, dv * 9); else a = Math.max(-aBrake, dv * 9);
    if (vDes === 0 && Math.abs(car.v) < 6) { car.v = 0; a = 0; }
    car.accel = a;
    car.v += a * dt;

    /* kinematic bicycle model referenced at the middle of the wheelbase */
    var beta = Math.atan(0.5 * Math.tan(car.delta));
    car.x += car.v * Math.cos(car.th + beta) * dt;
    car.y += car.v * Math.sin(car.th + beta) * dt;
    car.yaw = car.v * Math.cos(beta) * Math.tan(car.delta) / wheelbase;
    car.th += car.yaw * dt;
    if (car.mode === 1) { if (car.v > 0) fwdTravel += car.v * dt; } else { fwdTravel = 0; if (Math.abs(car.v) > 3) revT = simTime; }

    if (roam && !roamWaiting && arrived && Math.abs(car.v) < 8) { roamWaiting = true; roamWaitUntil = simTime + rnd(0.3, 1.2); }
    brakeOn = (car.v > 8 && a < -260 * S) || (car.v < -8 && a > 260 * S) || (vDes === 0 && Math.abs(car.v) > 8);
    fxSample(dt, a);
    /* puffs when pulling away hard */
    puffClock -= dt;
    if (puffClock <= 0 && Math.abs(a) > aMax * 0.75 && Math.abs(car.v) < 280 * S && a * car.mode > 0) {
      puffClock = 0.045;
      var pf = puffs[puffIdx++ % puffs.length], sgn = car.mode === 1 ? -1 : 1;
      pf.age = 0; pf.life = rnd(0.45, 0.7); pf.s.visible = true;
      pf.s.position.set(car.x + Math.cos(car.th) * 22 * S * sgn, -(car.y + Math.sin(car.th) * 22 * S * sgn), -3);
      pf.vx = Math.cos(car.th) * 40 * sgn + rnd(-14, 14); pf.vy = -(Math.sin(car.th) * 40 * sgn) + rnd(-14, 14);
      pf.s.scale.set(7, 7, 1);
    }
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ================================================================= day effects: tyre trails, flung dirt, bumped chips */
  var TRAIL_LIFE = 3.4, trail = [], trailHead = 0, lastWheel = [null, null, null, null];
  var DIRT_LIFE = 1.7, dirt = [], dirtHead = 0;
  var WHEELS = [[-1.43, 0.8], [-1.43, -0.8], [1.5, 0.8], [1.5, -0.8]];
  function fxSample(dt, a) {
    if (night() || !enabled) { lastWheel = [null, null, null, null]; return; }
    var ct = Math.cos(car.th), st = Math.sin(car.th), dY = scrollNow;
    var moving = Math.abs(car.v) > 8 * S;
    /* how hard the tyres are working: a hard start, hard braking and cornering all scrub the tyres */
    var lat = Math.min(1, Math.abs(car.v * car.yaw) / (0.55 * aLat));
    var brk = (car.v > 8 && a < -0.35 * aBrake) || (car.v < -8 && a > 0.35 * aBrake) ? Math.min(1, Math.abs(a) / aBrake) : 0;
    var go = Math.abs(a) > 0.6 * aMax && a * car.v >= 0 ? 0.65 : 0;
    var work = Math.max(lat, brk, go);
    for (var w = 0; w < 4; w++) {
      var lx = WHEELS[w][0] * K * S, ly = WHEELS[w][1] * K * S;
      var wx = car.x + ct * lx - st * ly, wy = car.y + st * lx + ct * ly + dY;
      var lw = lastWheel[w];
      if (!moving) { lastWheel[w] = null; continue; }
      if (lw && Math.hypot(wx - lw[0], wy - lw[1]) < 3.5 * S) continue;
      if (lw && Math.hypot(wx - lw[0], wy - lw[1]) < 60) {
        trail.push({ x0: lw[0], y0: lw[1], x1: wx, y1: wy, t: simTime, a: 0.05 + 0.3 * work, w: (2.5 + 1.4 * work) * S });
      }
      lastWheel[w] = [wx, wy];
      /* dirt is kicked back from the driven rear tyres when they work hard */
      if (w < 2 && work > 0.3 && Math.abs(car.v) > 22 * S && dirt.length - dirtHead < 160 && Math.random() < 0.35 + 0.5 * work) {
        var dirn = car.v >= 0 ? -1 : 1, sp = rnd(45, 130) * (0.6 + work);
        var ang = Math.atan2(st * dirn, ct * dirn) + rnd(-0.65, 0.65) + (w ? 0.35 : -0.35);
        var tn0 = Math.random();
        dirt.push({ x: wx, y: wy, vx: Math.cos(ang) * sp + ct * car.v * 0.25, vy: Math.sin(ang) * sp + st * car.v * 0.25, z: 1, vz: rnd(40, 110),
                    t: simTime, r: rnd(0.8, 2.1) * S, land: 0, tone: tn0, rgb: dirtRgb(wx, wy - scrollNow, tn0) });
      }
    }
    /* dirt in flight: it goes up and comes down, then lies on the page and fades */
    for (var i = 0; i < dirt.length; i++) {
      var d = dirt[i];
      if (d.land) continue;
      d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - 2.2 * dt; d.vy *= 1 - 2.2 * dt;
      d.z += d.vz * dt; d.vz -= 420 * dt;
      if (d.z <= 0) { d.z = 0; d.land = simTime; }
    }
  }
  /* The dirt takes its colour from the surface it is thrown off: a little darker than that surface, or, when the surface is already
     dark, a little lighter. The surface under a point is its element's background laid over the backgrounds behind it. */
  var bgCache = new Map();
  function parseRgba(s) {
    var m = /^rgba?\(([^)]+)\)/.exec(s), p;
    if (m) { p = m[1].split(/[ ,\/]+/).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = /^color\(srgb ([^)]+)\)/.exec(s);
    if (m) { p = m[1].split(/[ \/]+/).map(parseFloat); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; }
    return null;
  }
  function surfaceRgb(x, y) {
    var el = document.elementFromPoint(x, y), layers = [], opaque = false;
    for (; el; el = el.parentElement) {
      var b = bgCache.get(el);
      if (b === undefined) { b = parseRgba(getComputedStyle(el).backgroundColor); if (b && b[3] < 0.02) b = null; bgCache.set(el, b); }
      if (b) { layers.push(b); if (b[3] > 0.97) { opaque = true; break; } }
    }
    var base = [251, 250, 248];
    if (!opaque) { var rb = parseRgba(getComputedStyle(root).backgroundColor); if (rb && rb[3] > 0.9) base = rb; }
    for (var i = layers.length - 1; i >= 0; i--) {
      var L = layers[i], a = L[3];
      base = [base[0] * (1 - a) + L[0] * a, base[1] * (1 - a) + L[1] * a, base[2] * (1 - a) + L[2] * a];
    }
    return base;
  }
  function dirtRgb(x, y, tone) {
    var s = surfaceRgb(x, y), lum = (0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]) / 255, k, out;
    if (lum > 0.3) { k = 0.7 + 0.14 * tone; out = [s[0] * k, s[1] * k, s[2] * k]; }                         /* slightly darker */
    else { k = 0.2 + 0.14 * tone; out = [s[0] + (255 - s[0]) * k, s[1] + (255 - s[1]) * k, s[2] + (255 - s[2]) * k]; }   /* slightly lighter */
    return [Math.round(out[0]), Math.round(out[1]), Math.round(out[2])];
  }
  function clearFx() { trail = []; trailHead = 0; dirt = []; dirtHead = 0; lastWheel = [null, null, null, null]; fctx.setTransform(1, 0, 0, 1, 0, 0); fctx.clearRect(0, 0, fxCv.width, fxCv.height); }
  var fxShown = false;
  function fxIdle() { return trail.length === trailHead && dirt.length === dirtHead; }
  function drawFx() {
    var show = enabled && !night();
    if (show !== fxShown) { fxShown = show; fxCv.style.display = show ? "" : "none"; if (!show) clearFx(); }
    if (!show) return;
    var c = fctx, sy = scrollNow;
    c.setTransform(lightScale, 0, 0, lightScale, 0, 0); c.clearRect(0, 0, W, H);
    while (trailHead < trail.length && simTime - trail[trailHead].t > TRAIL_LIFE) trailHead++;
    if (trailHead > 400) { trail = trail.slice(trailHead); trailHead = 0; }
    c.lineCap = "butt";
    for (var i = trailHead; i < trail.length; i++) {
      var s = trail[i], k = 1 - (simTime - s.t) / TRAIL_LIFE;
      var y0 = s.y0 - sy, y1 = s.y1 - sy;
      if ((y0 < -20 && y1 < -20) || (y0 > H + 20 && y1 > H + 20)) continue;
      c.strokeStyle = "rgba(45,38,34," + (s.a * k * k).toFixed(3) + ")"; c.lineWidth = s.w;
      c.beginPath(); c.moveTo(s.x0, y0); c.lineTo(s.x1, y1); c.stroke();
    }
    while (dirtHead < dirt.length && dirt[dirtHead].land && simTime - dirt[dirtHead].land > DIRT_LIFE) dirtHead++;
    if (dirtHead > 60) { dirt = dirt.slice(dirtHead); dirtHead = 0; }
    for (var j = dirtHead; j < dirt.length; j++) {
      var d = dirt[j];
      if (d.land && simTime - d.land > DIRT_LIFE) continue;
      var al = d.land ? 0.8 * (1 - (simTime - d.land) / DIRT_LIFE) : 0.9, py = d.y - sy - d.z * 0.5;
      c.fillStyle = "rgba(" + d.rgb[0] + "," + d.rgb[1] + "," + d.rgb[2] + "," + al.toFixed(3) + ")";
      c.beginPath(); c.arc(d.x, py, d.r * (d.land ? 1 : 1 + d.z / 90), 0, 6.2832); c.fill();
    }
  }

  /* a button or chip the car drives under gives a little hop, away from the car, and settles */
  function bumpStep() {
    if (!marked.length || Math.abs(car.v) < 30 * S || !enabled) return;
    var cy = car.y + scrollNow, pad = 10 * S, now = performance.now();
    for (var i = 0; i < marked.length; i++) {
      var q = markedRects[i];
      if (car.x < q[0] - pad || car.x > q[2] + pad || cy < q[1] - pad || cy > q[3] + pad) continue;
      var el = marked[i];
      if (el._bumpAt && now - el._bumpAt < 900) continue;
      el._bumpAt = now;
      var mx = (q[0] + q[2]) / 2, my = (q[1] + q[3]) / 2, vx = mx - car.x, vy = my - cy, vl = Math.hypot(vx, vy) || 1;
      var bx2 = vx / vl * 2.4, by2 = vy / vl * 2.4 - 2.2;
      try {
        el.animate([
          { transform: "translate(0px,0px) scale(1)" },
          { transform: "translate(" + bx2.toFixed(2) + "px," + by2.toFixed(2) + "px) scale(1.05)", offset: 0.33 },
          { transform: "translate(0px,0px) scale(1)" }
        ], { duration: 420, easing: "cubic-bezier(.25,.8,.3,1)", composite: "add" });
      } catch (err) {}
    }
  }

  /* ================================================================= drawing */
  var lastDrawn = { x: -1, y: -1, th: 0 };
  function draw(dt) {
    car3d.position.set(car.x, -car.y, 0);
    car3d.rotation.z = -car.th;
    /* body sway and a little pitch from the accelerations, hop when clicked */
    var lat = clamp(car.v * car.yaw / (900 * S), -1, 1), lon = clamp(car.accel / (aBrake), -1, 1);
    body.rotation.z = lat * 0.05;
    body.scale.set(1 + lon * 0.012, 1, 1);
    if (car.hop > 0) {
      car.hop -= dt * 3.4;
      var h = Math.sin(Math.max(0, car.hop) * Math.PI);
      car3d.position.z = h * 8; car3d.scale.setScalar(S * (1 + h * 0.12));
      if (car.hop <= 0) { car3d.position.z = 0; car3d.scale.setScalar(S); }
    }
    /* steering: the front tyres turn and, the more lock there is, the further they come out from under the body */
    var lock = Math.min(1, Math.abs(car.delta) / 0.42); lock = lock * lock * (3 - 2 * lock);
    frontWheels.forEach(function (w) {
      w.rotation.z = -car.delta;
      w.position.y = w.userData.sy * (0.8 + 0.17 * lock) * K;
      w.userData.mesh.scale.set(1 + 0.2 * lock, 1 + 0.5 * lock, 1);
    });
    /* the body is painted in the site's accent colour (the white sprite, multiplied by the accent); until it has loaded,
       white in the dark theme and red in the light theme */
    var tt = (tintTex && (tintN++ % 15)) ? tintTex : carTint();
    if (tt) { if (bodyMat.map !== tt) { bodyMat.map = tt; bodyMat.needsUpdate = true; } }
    else {
      var wantWhite = isDark();
      if (wantWhite !== spriteIsWhite) { spriteIsWhite = wantWhite; bodyMat.map = wantWhite ? texWhite : texRed; bodyMat.needsUpdate = true; }
    }
    /* back lamps: red, and only while braking; the headlamps are lit in the dark theme */
    revOn = car.mode === -1 && simTime - revT < 0.9;
    revMat.opacity = revOn ? 1 : 0;
    tailMat.opacity = brakeOn ? 1 : 0;
    var sky = skyStep(performance.now(), dt);
    headMat.opacity = lampK;
    /* the sun on the paint: its colour, and the glint, which follows the car's heading against the sun of the moment */
    bodyMat.color.setRGB(sky[7][0], sky[7][1], sky[7][2]);
    var dayK = sky[6];
    /* the light: the glow's centre. The shadow points from it to the car; the car is lit from the side that faces it. */
    var lvx = car.x - sky[8] * W, lvy = car.y - sky[9] * H, ld = Math.hypot(lvx, lvy) || 1, ux = lvx / ld, uy = lvy / ld;
    var gc = Math.cos(car.th), gs = Math.sin(car.th), sxs = -ux * 0.95, sys = uy * 0.95;      /* the direction to the light, in scene axes */
    var glx = sxs * gc - sys * gs, gly = sxs * gs + sys * gc;                                 /* ... and in the car's own axes */
    var shC = clamp(sky[0] / 36, 0, 1), shK = 0.45 + 0.55 * shC;                              /* a low light (a long shadow) shades the sides more */
    shadeMat.uniforms.uDir.value.set(glx, gly);
    shadeMat.uniforms.uD.value = (0.20 + 0.26 * dayK) * shK;
    shadeMat.uniforms.uL.value = (0.13 + 0.22 * dayK) * shK;
    shadeMat.uniforms.uDc.value.set(sky[3][0] / 255, sky[3][1] / 255, sky[3][2] / 255);
    shadeMat.uniforms.uLc.value.set(Math.min(1, sky[7][0] + 0.1), Math.min(1, sky[7][1] + 0.1), Math.min(1, sky[7][2] + 0.1));
    if (dayK > 0.01) {
      glintMat.uniforms.uC.value.set(0.5 + glx * 1.0 / 4.9, 0.5 + gly * 0.42 / 2.5);
      glintMat.uniforms.uK.value = Math.min(1, 0.34 + 0.8 * Math.abs(gly) + 0.15 * Math.max(0, glx)) * dayK;
      glintMesh.visible = true;
    } else glintMesh.visible = false;
    /* shadows: a tight one right under the tyres and the long one, both as long as the sun's height says and tinted by its light */
    var tilt = car3d.position.z;
    var lift = 1 - Math.min(0.55, tilt / 14);                  /* a hop lifts the car off its shadow */
    var shLen = sky[0] * clamp(0.75 + 0.5 * ld / Math.max(W, H), 0.75, 1.3);      /* (a car farther from the light casts a slightly longer shadow) */
    var sa = sky[2], sdx = ux * shLen * S, sdy = uy * shLen * S, sc = sky[3];
    var scol = ((Math.round(sc[0]) << 16) | (Math.round(sc[1]) << 8) | Math.round(sc[2]));
    var sl = Math.hypot(sdx, sdy) || 1, cox = sdx / sl * 2.4 * S, coy = sdy / sl * 2.4 * S;     /* the tight shadow leans a little towards the long one */
    shadowContact.position.set(car.x + cox + tilt * 0.4, -(car.y + coy + tilt * 0.4), -6);
    shadowContact.rotation.z = -car.th;
    shadowContact.material.opacity = Math.min(0.8, sa * 2.6) * lift * Math.min(1, sa * 8);     /* dark right under the tyres, so the car sits on the page whatever the sun */
    shadowContact.material.color.setHex(scol);
    var NS = shadowCast.length, per = 1 - Math.pow(1 - Math.min(0.55, sa * 1.4), 1 / NS);     /* the stack of all the steps adds up to this under the car and thins out towards the far end */
    for (var si = 0; si < NS; si++) {
      var su = si / (NS - 1), m = shadowCast[si];                      /* from right under the car (no offset at all) to the far end, so the shadow always joins the car */
      m.position.set(car.x + sdx * su + tilt * 0.6 * su, -(car.y + sdy * su + tilt * 0.6 * su), -6.5 - si * 0.01);
      m.rotation.z = -car.th;
      m.material.opacity = per * lift * (0.1 + 2.7 * Math.pow(1 - su, 1.6));      /* the steps nearest the car are the darkest; the shadow fades steadily as it runs out */
      m.material.color.setHex(scol);
    }
    for (var i = 0; i < puffs.length; i++) {
      var p = puffs[i];
      if (p.age >= 1) { p.s.visible = false; continue; }
      p.age += dt / p.life;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt;
      var k = Math.min(1, p.age);
      p.s.scale.set(7 + k * 15, 7 + k * 15, 1);
      p.s.material.opacity = 0.42 * (1 - k);
      p.s.material.color.setHex(isDark() ? 0xc4cad8 : 0x9aa1ae);
    }
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  function isDark() { return night(); }


  /* ================================================================= headlights (dark theme) */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function rr4(c, x, y, w, h, r) {        /* rounded rectangle with a radius per corner */
    c.moveTo(x + r[0], y);
    c.lineTo(x + w - r[1], y); if (r[1] > 0) c.arc(x + w - r[1], y + r[1], r[1], -Math.PI / 2, 0);
    c.lineTo(x + w, y + h - r[2]); if (r[2] > 0) c.arc(x + w - r[2], y + h - r[2], r[2], 0, Math.PI / 2);
    c.lineTo(x + r[3], y + h); if (r[3] > 0) c.arc(x + r[3], y + h - r[3], r[3], Math.PI / 2, Math.PI);
    c.lineTo(x, y + r[0]); if (r[0] > 0) c.arc(x + r[0], y + r[0], r[0], Math.PI, 1.5 * Math.PI);
    c.closePath();
  }
  /* the outline of a rounded rectangle as short pieces in order: [x, y, outward normal x, y]. Pieces outside the window
     (wx0..wx1, wy0..wy1) are left out and leave a null, so a big block costs only the part near the beam. */
  function outlinePts(x0, y0, x1, y1, r, wx0, wy0, wx1, wy1, step) {
    var P = [], PI = Math.PI;
    function put(x, y, nx, ny) {
      if (x < wx0 || x > wx1 || y < wy0 || y > wy1) { if (P.length && P[P.length - 1]) P.push(null); return; }
      P.push([x, y, nx, ny]);
    }
    function line(ax, ay, bx, by, nx, ny) {
      var d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / step));
      for (var i = 0; i < n; i++) { var u = i / n; put(ax + (bx - ax) * u, ay + (by - ay) * u, nx, ny); }
    }
    function arc(cx, cy, rad, a0, a1) {
      if (rad < 0.5) return;
      var n = Math.max(3, Math.ceil(rad * (a1 - a0) / 4));
      for (var i = 0; i < n; i++) { var a = a0 + (a1 - a0) * i / n; put(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, Math.cos(a), Math.sin(a)); }
    }
    line(x0 + r[0], y0, x1 - r[1], y0, 0, -1);
    arc(x1 - r[1], y0 + r[1], r[1], -PI / 2, 0);
    line(x1, y0 + r[1], x1, y1 - r[2], 1, 0);
    arc(x1 - r[2], y1 - r[2], r[2], 0, PI / 2);
    line(x1 - r[2], y1, x0 + r[3], y1, 0, 1);
    arc(x0 + r[3], y1 - r[3], r[3], PI / 2, PI);
    line(x0, y1 - r[3], x0, y0 + r[0], -1, 0);
    arc(x0 + r[0], y0 + r[0], r[0], PI, 1.5 * PI);
    if (P.length && P[0] && P[P.length - 1]) P.push(P[0]);
    return P;
  }
  /* a round glow that fades out smoothly: the falloff is eased to zero slope at the rim, so there is no visible edge */
  function glow(c, x, y, rad, rgb, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, rad);
    for (var k = 0; k <= 12; k++) {
      var u = k / 12, s = u * u * (3 - 2 * u), f = 1 - s;
      g.addColorStop(u, "rgba(" + rgb + "," + (a * f * f).toFixed(4) + ")");
    }
    c.fillStyle = g; c.beginPath(); c.arc(x, y, rad + 1, 0, 6.2832); c.fill();
  }
  var WARM = "250,252,255", COOL = "170,190,255";   /* neutral white; a cool tint only for big blocks */
  function drawLight() {
    var dark = lampK > 0.002;                   /* the lamps are lit only once the night colours have settled; they fade in */
    if (dark !== lightShown) { lightShown = dark; setLightDisplay(dark && enabled); }
    if (!dark || !enabled) return;
    var lop = lampK.toFixed(3);
    if (lop !== lightOp) { lightOp = lop; lightCv.style.opacity = beamEl.style.opacity = satEl.style.opacity = lop; }
    var c = lctx;
    c.setTransform(lightScale, 0, 0, lightScale, 0, 0);
    c.clearRect(0, 0, W, H);
    blx.setTransform(lightScale, 0, 0, lightScale, 0, 0); blx.clearRect(0, 0, W, H);
    slx.setTransform(lightScale, 0, 0, lightScale, 0, 0); slx.clearRect(0, 0, W, H);
    var dx = Math.cos(car.th), dy = Math.sin(car.th), nx = -dy, ny = dx;
    var cx = car.x, cy = car.y;
    var R = 270 * S;
    if (cx < -R - 60 || cx > W + R + 60 || cy < -R - 60 || cy > H + R + 60) return;
    var sy = window.pageYOffset || 0;

    /* The beam is worked out per pixel, so it has no bands and no hard edges: it fades with distance and falls off
       smoothly either side of the axis, identically on the left and the right. */
    var bx = cx + dx * 21 * S, by = cy + dy * 21 * S;            /* the bumper */
    var BS = 0.42, BN = Math.ceil(2 * R * BS);                   /* beam map: low resolution, scaled up smoothly */
    if (beamCv.width !== BN) { beamCv.width = beamCv.height = BN; beamImg = bctx.createImageData(BN, BN); airCv.width = airCv.height = BN; airImg = actx.createImageData(BN, BN); }
    var px = beamImg.data, tau = 0.42, w0 = 8 * S, Rinv = 1 / R, step = 1 / BS, lampOff = 0.62 * K * S;
    /* two kinds of light. The ground: a soft cone that lights the page, the surfaces and the text. The air: two beams,
       one from each lamp, that widen (and drift apart) with distance, like headlamps through moist air. */
    function ground(wx, wy) {
      var u = wx * dx + wy * dy, v = wx * nx + wy * ny;
      if (u <= -10 * S) return 0;
      var rr2 = Math.sqrt(wx * wx + wy * wy) * Rinv;
      if (rr2 >= 1) return 0;
      var f = 1 - rr2, av = Math.abs(v) - w0; if (av < 0) av = 0;
      var tt = av / ((u + 10 * S) * tau + 4);
      var ang = 1 / (1 + tt * tt * tt * tt);
      var ramp = (u + 10 * S) / (26 * S); if (ramp > 1) ramp = 1;
      var val = f * f * ramp * ang * 0.8;
      return val > 1 ? 1 : val;
    }
    function air(wx, wy) {
      var u = wx * dx + wy * dy, v = wx * nx + wy * ny;
      if (u <= -10 * S) return 0;
      var rr2 = Math.sqrt(wx * wx + wy * wy) * Rinv;
      if (rr2 >= 1) return 0;
      var f = 1 - rr2, ramp = (u + 10 * S) / (26 * S); if (ramp > 1) ramp = 1;
      var uu = u > 0 ? u : 0, lw = 2.3 * S + 0.12 * uu, off = lampOff + 0.07 * uu;
      var a1 = (v - off) / lw, a2 = (v + off) / lw, l1 = 1 / (1 + a1 * a1), l2 = 1 / (1 + a2 * a2);
      var thin = Math.sqrt(2.3 * S / lw);                        /* a wider beam is a little fainter */
      var val = f * ramp * thin * (l1 * l1 + l2 * l2);
      return val > 1 ? 1 : val;
    }
    function beamVal(wx, wy) { var g = ground(wx, wy) + air(wx, wy); return g > 1 ? 1 : g; }   /* all the light at a point (for the text glow) */
    var pa = airImg.data;
    for (var j = 0; j < BN; j++) {
      var wy0 = -R + (j + 0.5) * step;
      for (var i = 0; i < BN; i++) {
        var o = (j * BN + i) * 4, wx0 = -R + (i + 0.5) * step;
        px[o] = 150; px[o + 1] = 150; px[o + 2] = 155; px[o + 3] = ground(wx0, wy0) * 255;
        pa[o] = 200; pa[o + 1] = 218; pa[o + 2] = 255; pa[o + 3] = air(wx0, wy0) * 255;
      }
    }
    actx.putImageData(airImg, 0, 0);
    bctx.putImageData(beamImg, 0, 0);
    var ox = bx - R, oy = by - R;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    /* the beam brightens the content under it (colour dodge): dark ground stays dark, grey and coloured items come up */
    blx.setTransform(lightScale, 0, 0, lightScale, 0, 0);
    blx.clearRect(0, 0, W, H);
    blx.imageSmoothingEnabled = true; blx.imageSmoothingQuality = "high";
    blx.globalAlpha = 0.9;
    blx.drawImage(beamCv, ox, oy, 2 * R, 2 * R);
    blx.globalAlpha = 1;
    /* the same beam shape, painted in a fully saturated colour, at a low strength */
    slx.imageSmoothingEnabled = true; slx.imageSmoothingQuality = "high";
    slx.globalAlpha = 0.28; slx.drawImage(beamCv, ox, oy, 2 * R, 2 * R); slx.globalAlpha = 1;
    slx.globalCompositeOperation = "source-in"; slx.fillStyle = "rgb(255,30,90)"; slx.fillRect(ox, oy, 2 * R, 2 * R);
    slx.globalCompositeOperation = "source-over";
    /* the dark page itself is lit too: colour dodge cannot brighten black, so the same beam adds a soft neutral light
       (screen layer) that lifts the page base, kept low so it never reads as a haze over the content */
    c.globalAlpha = 0.32; c.drawImage(beamCv, ox, oy, 2 * R, 2 * R); c.globalAlpha = 1;
    /* the beams in the air: a faint cool-white light you see in front of the lamps */
    c.globalAlpha = 0.42; c.drawImage(airCv, ox, oy, 2 * R, 2 * R); c.globalAlpha = 1;

    /* items that are already white cannot get brighter, so they get a tiny glow where the beam reaches them:
       a soft halo behind each row of white text, and a drop-shadow halo on white buttons */
    if (HL) {
      /* each character takes its own level of light, so the glow follows the beam through a word, letter by letter */
      var changed = false;
      for (var wi = 0; wi < glowWords.length; wi++) {
        var gw = glowWords[wi], wdy = gw.cy - sy - by;
        if (Math.abs(wdy) > R + 40 || gw.l - bx > R + 40 || gw.l + gw.w - bx < -R - 40) {
          if (gw.act) { gw.lv.fill(0); gw.act = 0; changed = true; }
          continue;
        }
        var cw = gw.w / gw.len, any = 0;
        for (var ck = 0; ck < gw.len; ck++) {
          var wv = beamVal(gw.l + cw * (ck + 0.5) - bx, wdy);
          var lvc = wv > 0.4 ? 3 : (wv > 0.2 ? 2 : (wv > 0.08 ? 1 : 0));
          if (lvc !== gw.lv[ck]) { gw.lv[ck] = lvc; changed = true; }
          if (lvc) any = 1;
        }
        gw.act = any;
      }
      if (changed) {
        HL.forEach(function (h) { h.clear(); });
        for (var wj = 0; wj < glowWords.length; wj++) {
          var gx = glowWords[wj];
          if (!gx.act) continue;
          for (var rs0 = 0; rs0 < gx.len;) {                     /* runs of characters at the same level share one range */
            var lv0 = gx.lv[rs0], re0 = rs0 + 1;
            while (re0 < gx.len && gx.lv[re0] === lv0) re0++;
            if (lv0) HL[lv0 - 1].add(new StaticRange({ startContainer: gx.n, startOffset: gx.o + rs0, endContainer: gx.n, endOffset: gx.o + re0 }));
            rs0 = re0;
          }
        }
      }
    }
    for (var gi = 0; gi < glowEls.length; gi++) {
      var ge = glowEls[gi], gx = ge.l + ge.w / 2, gy = ge.t + ge.h / 2 - sy, lv = 0;
      if (Math.abs(gx - bx) < R + 40 && Math.abs(gy - by) < R + 40) {
        var gv = beamVal(gx - bx, gy - by);
        lv = gv > 0.4 ? 2 : (gv > 0.13 ? 1 : 0);
      }
      if (lv !== ge.lv) {
        if (ge.lv) ge.el.classList.remove("lit-b" + ge.lv);
        if (lv) ge.el.classList.add("lit-b" + lv);
        ge.lv = lv;
      }
    }

    /* edges and surfaces in the beam, drawn to a scratch layer and then masked by the same beam map */
    var EN = Math.ceil(2 * R * lightScale);
    if (edgeCv.width !== EN) { edgeCv.width = edgeCv.height = EN; }
    var e = ectx;
    e.setTransform(lightScale, 0, 0, lightScale, -ox * lightScale, -oy * lightScale);
    e.clearRect(ox, oy, 2 * R, 2 * R);
    var any = false;
    for (var q = 0; q < boxes.length; q++) {
      /* the cached position only picks the blocks near the beam; the edge is drawn where the block is right now, so
         reveal animations, hover lifts and late layout changes cannot leave the highlight off the boundary */
      var bb0 = boxes[q], t0 = bb0.fixed ? bb0.t : bb0.t - sy;
      if (bb0.l > ox + 2 * R + 80 || bb0.l + bb0.w < ox - 80 || t0 > oy + 2 * R + 80 || t0 + bb0.h < oy - 80) continue;
      if (!bb0.el.isConnected) continue;
      var lr = bb0.el.getBoundingClientRect();
      if (lr.width < 2 || lr.height < 2) continue;
      var bb = { l: lr.left, w: lr.width, h: lr.height, rads: bb0.rads, big: bb0.big }, top = lr.top;
      if (bb.l > ox + 2 * R || bb.l + bb.w < ox || top > oy + 2 * R || top + bb.h < oy) continue;
      any = true;
      var col = bb.big ? "rgb(" + COOL + ")" : "rgb(" + WARM + ")";
      var x0 = bb.l, x1 = bb.l + bb.w, y0 = top, y1 = top + bb.h, R4 = bb.rads;
      var inside = bx > x0 && bx < x1 && by > y0 && by < y1;
      if (!bb.big) { e.globalAlpha = 0.2; e.fillStyle = "rgb(" + WARM + ")"; e.beginPath(); rr4(e, x0, y0, bb.w, bb.h, R4); e.fill(); }
      /* the edge is one continuous outline, straight sides and rounded corners alike. It is cut into short pieces and each piece
         is lit by how squarely it faces the car (smoothly, so nothing switches on or off at a corner); from inside the box
         every piece is lit. Pieces of the same strength are stroked together as one path. */
      var op = outlinePts(x0, y0, x1, y1, R4, ox - 12, oy - 12, ox + 2 * R + 12, oy + 2 * R + 12, bb.big ? 18 : 9);
      var curQ = 0, started = false, aW = bb.big ? 0.3 : 0.24, aN = bb.big ? 0.95 : 0.8, wW = bb.big ? 7 : 5, wN = bb.big ? 2.2 : 1.4;
      e.strokeStyle = col; e.lineCap = "butt"; e.lineJoin = "round";
      var flush = function () {
        if (!started) return;
        e.globalAlpha = aW * curQ / 8; e.lineWidth = wW; e.stroke();
        e.globalAlpha = aN * curQ / 8; e.lineWidth = wN; e.stroke();
        started = false;
      };
      for (var oi = 0; oi < op.length; oi++) {
        var P0 = op[oi];
        if (!P0) { flush(); continue; }
        var qv = 8;
        if (!inside) {
          var vx = bx - P0[0], vy = by - P0[1], vd = Math.hypot(vx, vy) || 1, fc = (P0[2] * vx + P0[3] * vy) / vd, uu = Math.max(0, Math.min(1, fc / 0.35));
          qv = Math.round(uu * uu * (3 - 2 * uu) * 8);
        }
        if (started) {
          e.lineTo(P0[0], P0[1]);                                  /* the piece leading to this point keeps the strength it started with */
          if (qv !== curQ) { flush(); if (qv > 0) { e.beginPath(); e.moveTo(P0[0], P0[1]); started = true; curQ = qv; } }
        } else if (qv > 0) { e.beginPath(); e.moveTo(P0[0], P0[1]); started = true; curQ = qv; }
      }
      flush();
    }
    if (any) {
      e.setTransform(1, 0, 0, 1, 0, 0);
      e.globalAlpha = 1; e.globalCompositeOperation = "destination-in";
      e.imageSmoothingEnabled = true;
      e.drawImage(beamCv, 0, 0, EN, EN);
      e.globalCompositeOperation = "source-over";
      c.drawImage(edgeCv, ox, oy, 2 * R, 2 * R);
    }

    /* the lamps are white; each has a small round glow */
    for (var sgn = -1; sgn <= 1; sgn += 2) {
      var hx = cx + dx * 2.17 * K * S + nx * 0.62 * K * S * sgn, hy = cy + dy * 2.17 * K * S + ny * 0.62 * K * S * sgn;
      glow(c, hx, hy, 24 * S, "255,255,255", 1);          /* one glow, bright in the middle and fading out smoothly */
    }
    if (revOn) {                                           /* the reverse lamps are white, each with a small glow */
      for (var r2 = -1; r2 <= 1; r2 += 2) {
        var rx = cx - dx * 2.21 * K * S + nx * 0.38 * K * S * r2, ry = cy - dy * 2.21 * K * S + ny * 0.38 * K * S * r2;
        glow(c, rx, ry, 17 * S, "255,255,255", 0.85);
      }
    }
    if (brakeOn) {
      for (var t2 = -1; t2 <= 1; t2 += 2) {
        var tx = cx - dx * 2.24 * K * S + nx * 0.56 * K * S * t2, ty = cy - dy * 2.24 * K * S + ny * 0.56 * K * S * t2;
        glow(c, tx, ty, 20 * S, "255,50,38", 0.8);
      }
    }
  }

  /* ================================================================= loop */
  var running = false, raf = 0, lastT = 0, idleSince = 0;
  function frame(t) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
    scrollNow = window.pageYOffset || 0;
    var sub = 2;
    for (var i = 0; i < sub; i++) step(dt / sub);
    draw(dt);
    drawLight();
    bumpStep();
    drawFx();
    var settled = Math.abs(car.v) < 0.5 && Math.abs(car.delta) < 0.02 && !car.hop && puffs.every(function (p) { return p.age >= 1; }) && fxIdle() && !skyBusy(t);
    var near = pointer && (Math.hypot(goalX - car.x, goalY - car.y) < 14 * S || closeTime > 4.5);
    if (settled && !roam && (near || !pointer)) {
      if (!idleSince) idleSince = t;
      if (t - idleSince > 900) { stopLoop(); }
    } else idleSince = 0;
  }
  function wake() { if (!enabled || running) { idleSince = 0; return; } running = true; idleSince = 0; lastT = performance.now(); raf = requestAnimationFrame(frame); }
  function stopLoop() { running = false; cancelAnimationFrame(raf); }

  function resize() {
    W = root.clientWidth; H = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    lightScale = Math.min(window.devicePixelRatio || 1, 1.5);
    lightCv.width = Math.round(W * lightScale); lightCv.height = Math.round(H * lightScale);
    lightCv.style.width = W + "px"; lightCv.style.height = H + "px";
    satEl.width = lightCv.width; satEl.height = lightCv.height; satEl.style.width = W + "px"; satEl.style.height = H + "px";
    beamEl.width = lightCv.width; beamEl.height = lightCv.height; beamEl.style.width = W + "px"; beamEl.style.height = H + "px";
    fxCv.width = lightCv.width; fxCv.height = lightCv.height; fxCv.style.width = W + "px"; fxCv.style.height = H + "px";
    cam.left = 0; cam.right = W; cam.top = 0; cam.bottom = -H; cam.updateProjectionMatrix();
    setScale(); route = null;
  }

  /* ================================================================= input */
  function onPointer(e) {
    if (e.pointerType === "mouse" && e.buttons === undefined) return;
    pointer = { x: e.clientX, y: e.clientY };
    if (car.x === 0 && car.y === 0) { car.x = W - 90; car.y = H - 90; }
    if (!roam) wake();
  }
  window.addEventListener("pointermove", onPointer, { passive: true });
  /* tapping the car switches between following the pointer and roaming on its own */
  var toast = document.createElement("div");
  toast.className = "toycar-toast"; toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  var toastTimer = 0;
  function say(msg) {
    toast.textContent = msg; toast.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2600);
  }
  var carHit = false, carHitTimer = 0;
  function setRoam(on, e) {
    roam = on; route = null; roamGoal = null; roamWaiting = true; roamWaitUntil = simTime + 0.5; lastScrollY = window.pageYOffset || 0;
    if (on) say("Roaming. Tap the car to call it back.");
    else { if (e) pointer = { x: e.clientX, y: e.clientY }; say("Following your pointer."); }
    car.hop = 1; wake();
  }
  window.addEventListener("pointerdown", function (e) {
    if (!enabled) return;
    var hitR = (e.pointerType === "touch" ? 46 : 32) * S;
    if (car.x !== 0 && Math.hypot(e.clientX - car.x, e.clientY - car.y) < hitR && onScreen(0)) {
      carHit = true; clearTimeout(carHitTimer); carHitTimer = setTimeout(function () { carHit = false; }, 500);
      setRoam(!roam, e);
      return;
    }
    onPointer(e);
  }, { passive: true });
  /* a tap that lands on the car should not also press the link or button underneath it */
  window.addEventListener("click", function (e) { if (carHit) { carHit = false; e.preventDefault(); e.stopPropagation(); } }, true);
  window.addEventListener("scroll", function () { wake(); }, { passive: true });
  new MutationObserver(function () { wake(); }).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-palette"] });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { wake(); });
  new MutationObserver(function () { scheduleRebuild(1300); }).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-palette"] });   /* the colours blend for 1.2 s; read them once they have settled */
  window.addEventListener("resize", function () { resize(); scheduleRebuild(200); wake(); });
  if ("ResizeObserver" in window) new ResizeObserver(function () { scheduleRebuild(500); }).observe(document.body);
  new MutationObserver(function () { scheduleRebuild(700); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  /* a box whose class changes may change its fill (an active filter chip, say): look again, ignoring the classes this script adds itself */
  var OWN_CLS = /^(above-car|car-glass|car-glass-abs|cg-vis|lit-b\d)$/;
  function stripCls(s) { return (s || "").split(/\s+/).filter(function (c) { return c && !OWN_CLS.test(c); }).sort().join(" "); }
  new MutationObserver(function (recs) {
    for (var i = 0; i < recs.length; i++) if (stripCls(recs[i].oldValue) !== stripCls(recs[i].target.getAttribute("class"))) { scheduleRebuild(350); return; }
  }).observe(document.body, { attributes: true, attributeFilter: ["class"], attributeOldValue: true, subtree: true });
  window.addEventListener("load", function () { scheduleRebuild(300); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { scheduleRebuild(200); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) stopLoop(); else wake(); });

  /* ================================================================= on/off button */
  var btn = document.createElement("button");
  btn.type = "button"; btn.className = "toycar-btn";
  btn.title = "Toy car on or off"; btn.setAttribute("aria-label", "Toy car on or off");
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h14v-5l-2-5H7l-2 5z"/><circle cx="8" cy="17" r="1.5"/><circle cx="16" cy="17" r="1.5"/><path d="M5 12h14"/></svg>';
  function syncBtn() { btn.setAttribute("aria-pressed", String(enabled)); btn.classList.toggle("on", enabled); root.classList.toggle("car-on", enabled); canvas.style.display = enabled ? "" : "none"; lightShown = !(lampK > 0.002); if (!enabled) { setLightDisplay(false); clearFx(); fxCv.style.display = "none"; fxShown = false; } }
  btn.addEventListener("click", function () {
    enabled = !enabled; store.set("toycar", enabled ? "on" : "off"); syncBtn();
    lastScrollY = window.pageYOffset || 0;
    if (enabled) { renderer.setSize(W, H, false); wake(); } else stopLoop();
  });
  document.body.appendChild(btn);

  /* ================================================================= start */
  resize();
  syncBtn();
  collectPage();
  car.x = W - 90; car.y = H - 90;
  /* it starts on a street, in a blank space, and roams from there; tapping it makes it follow the pointer */
  (function () {
    var spot = blankSpot(0);
    if (spot) { car.x = spot.x; car.y = spot.y; car.th = rnd(-3, 3); }
  })();
  lastScrollY = window.pageYOffset || 0;
  draw(0.016);
  drawLight();
  wake();
  if (store.get("toycar-hint", "") !== "seen") { store.set("toycar-hint", "seen"); setTimeout(function () { say("The car roams on its own. Tap it to make it follow your pointer."); }, 1800); }
})();
