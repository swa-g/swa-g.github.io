/* Blog pages: theme toggle, mobile menu, submenus, and the tag filter on the index. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  /* ---------- Theme: sunrise -> noon -> sunset -> night ----------
     data-palette names the palette; data-theme stays "light" or "dark" (night is the only dark one) so the rules written for light and dark keep working. */
  var root = document.documentElement;
  var themeBtn = $("#theme-toggle");
  var ORDER = ["sunrise", "noon", "sunset", "night"];
  var NAME = { sunrise: "Sunrise", noon: "Noon", sunset: "Sunset", night: "Night" };
  /* the button is a small sky (see style.css): a horizon, a sun and a moon that slide along the arc as the palette changes */
  var SKY = '<svg class="tg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" aria-hidden="true">' +
    '<defs><clipPath id="tg-sky"><rect x="-4" y="-6" width="32" height="23.5"/></clipPath></defs>' +
    '<g clip-path="url(#tg-sky)">' +
      '<g class="tg-star"><circle cx="5.5" cy="5.5" r=".8"/><circle cx="18.5" cy="4.5" r=".65"/><circle cx="19.5" cy="11" r=".55"/></g>' +
      '<g class="tg-sun"><path class="tg-ray" stroke-width="1.6" d="M5.2 0h1.6M-5.2 0h-1.6M0 5.2v1.6M0-5.2v-1.6M3.68 3.68l1.13 1.13M-3.68-3.68l-1.13-1.13M3.68-3.68l1.13-1.13M-3.68 3.68l-1.13 1.13"/><circle class="tg-sun-core" r="3.3"/></g>' +
      '<g class="tg-moon"><g transform="scale(.42) translate(-12 -12)"><path class="tg-moon-core" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></g></g>' +
    '</g>' +
    '<path class="tg-hz" stroke-width="1.6" d="M2 17.5h20"/><path class="tg-hz" stroke-width="1.4" opacity=".5" d="M7 20.7h10M10 23.4h4"/></svg>';
  function palette() {
    var p = root.getAttribute("data-palette");
    if (ORDER.indexOf(p) >= 0) return p;
    var th = root.getAttribute("data-theme");
    return (th ? th === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches) ? "night" : "noon";
  }
  /* the favicon is the signature in the palette's accent on its background */
  var favHref = null, favSrc = null, favUrl = null;
  function favicon() {
    var link = $('link[rel="icon"][type="image/svg+xml"]');
    if (!link || !window.fetch || !window.Blob || !URL.createObjectURL) return;
    if (!favHref) favHref = link.href;
    function put() {
      var cs = getComputedStyle(root), dark = root.getAttribute("data-theme") === "dark";
      var css = "<style>.bg{fill:" + cs.getPropertyValue("--bg").trim() + ";stroke:" + (dark ? "none" : cs.getPropertyValue("--line").trim()) + ";stroke-width:6}.ink{fill:" + cs.getPropertyValue("--accent").trim() + ";stroke:" + cs.getPropertyValue("--accent").trim() + "}</style>";
      var url = URL.createObjectURL(new Blob([favSrc.replace(/<style>[\s\S]*?<\/style>/, css)], { type: "image/svg+xml" }));
      if (favUrl) URL.revokeObjectURL(favUrl);
      favUrl = url; link.href = url;
    }
    if (favSrc) put(); else fetch(favHref).then(function (r) { return r.text(); }).then(function (t) { favSrc = t; put(); }).catch(function () {});
  }
  function syncThemeBtn() {
    var p = palette(), next = ORDER[(ORDER.indexOf(p) + 1) % ORDER.length];
    if (themeBtn) {
      if (!themeBtn.querySelector(".tg")) themeBtn.innerHTML = SKY;   /* built once; CSS moves the sun and moon when the palette changes */
      themeBtn.setAttribute("aria-label", "Theme: " + NAME[p] + ". Switch to " + NAME[next]);
      themeBtn.setAttribute("title", NAME[p] + " (next: " + NAME[next] + ")");
    }
  }
  function chrome() {
    var bg = getComputedStyle(root).getPropertyValue("--bg").trim();
    $$('meta[name="theme-color"]').forEach(function (m) { m.setAttribute("content", bg); });
    favicon();
  }
  var chromeTimer = 0;
  function setPalette(p) {
    root.setAttribute("data-palette", p);
    root.setAttribute("data-theme", p === "night" ? "dark" : "light");
    try { localStorage.setItem("theme", p); } catch (e) {}
    syncThemeBtn();
    clearTimeout(chromeTimer); chromeTimer = setTimeout(chrome, 1300);
  }
  if (themeBtn) {
    themeBtn.addEventListener("click", function () { setPalette(ORDER[(ORDER.indexOf(palette()) + 1) % ORDER.length]); });
    syncThemeBtn();
  }
  chrome();

  /* ---------- Handwritten hint: an arrow up to the theme button, shown until the visitor first uses it ---------- */
  (function () {
    var KEY = "themeHintSeen", nav = themeBtn && themeBtn.closest(".nav"), hint;
    try { if (!nav || localStorage.getItem(KEY) === "1") return; } catch (e) { return; }
    hint = document.createElement("div");
    hint.className = "theme-hint";
    hint.setAttribute("aria-hidden", "true");
    hint.innerHTML = '<span>try another time of day!</span><svg viewBox="0 0 56 54"><path class="th-line" d="M3 47C21 50 43 38 47 6"/><path class="th-head" d="M39.5 13.5 47.2 5l5.3 9.8"/></svg>';
    nav.appendChild(hint);
    /* the arrow's tip is 8px in from the hint's right edge: put it under the middle of the button */
    function place() { var n = nav.getBoundingClientRect(), b = themeBtn.getBoundingClientRect(); hint.style.setProperty("--hint-right", Math.max(4, n.right - (b.left + b.width / 2) - 8) + "px"); }
    function onScroll() { hint.classList.toggle("show", window.scrollY < 120); }
    place();
    setTimeout(onScroll, 900);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", place);
    themeBtn.addEventListener("click", function () {
      try { localStorage.setItem(KEY, "1"); } catch (e) {}
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", place);
      hint.classList.remove("show");
      setTimeout(function () { hint.remove(); }, 600);
    }, { once: true });
  })();

  var menuBtn = $("#menu-toggle"), links = $("#nav-links");
  if (menuBtn && links) {
    menuBtn.addEventListener("click", function () {
      var open = links.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    $$("a", links).forEach(function (a) {
      a.addEventListener("click", function () { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); });
    });
  }

  var groups = $$(".nav-group", links || document);
  function closeGroups(except) {
    groups.forEach(function (g) { if (g !== except) { g.classList.remove("open"); $(".nav-btn", g).setAttribute("aria-expanded", "false"); } });
  }
  groups.forEach(function (g) {
    var b = $(".nav-btn", g);
    b.addEventListener("click", function () {
      var open = !g.classList.contains("open");
      closeGroups(g); g.classList.toggle("open", open); b.setAttribute("aria-expanded", String(open));
    });
    g.addEventListener("mouseenter", function () { b.setAttribute("aria-expanded", "true"); });
    g.addEventListener("mouseleave", function () { b.setAttribute("aria-expanded", String(g.classList.contains("open"))); });
  });
  document.addEventListener("click", function (e) { if (!e.target.closest || !e.target.closest(".nav-group")) closeGroups(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeGroups(); });

  /* copy BibTeX */
  $$("[data-copy-target]").forEach(function (btn) {
    var label = btn.textContent;
    btn.addEventListener("click", function () {
      var src = document.getElementById(btn.getAttribute("data-copy-target"));
      if (!src) return;
      var text = src.textContent;
      function done(ok) {
        btn.textContent = ok ? "Copied BibTeX" : "Press Ctrl+C to copy";
        btn.classList.toggle("done", ok);
        if (!ok) { var r = document.createRange(); r.selectNodeContents(src); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
        setTimeout(function () { btn.textContent = label; btn.classList.remove("done"); }, 2200);
      }
      function legacy() {
        var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.top = "0"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length); var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta); return ok;
      }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacy()); });
      } else { done(legacy()); }
    });
  });

  /* tag filter (index only) */
  var chips = $$(".tag-chip");
  if (chips.length) {
    var cards = $$(".post-card"), blocks = $$(".year-block"), count = $("#post-count"), active = "all";
    function apply() {
      var shown = 0;
      cards.forEach(function (c) {
        var ok = active === "all" || (c.getAttribute("data-tags") || "").split("|").indexOf(active) > -1;
        c.hidden = !ok; if (ok) shown++;
      });
      blocks.forEach(function (b) { b.hidden = !$$(".post-card", b).some(function (c) { return !c.hidden; }); });
      if (count) count.textContent = shown + (shown === 1 ? " article" : " articles");
    }
    chips.forEach(function (ch) {
      ch.addEventListener("click", function () {
        active = ch.getAttribute("data-tag");
        chips.forEach(function (o) { o.setAttribute("aria-pressed", String(o === ch)); });
        apply();
      });
    });
    apply();
  }
})();
