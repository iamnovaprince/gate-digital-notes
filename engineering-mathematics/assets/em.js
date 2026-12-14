/* =====================================================================
   GATE CSE · Engineering Mathematics notes — page shell + widgets
   Needs assets/em-core.js (window.EMCore) loaded first; KaTeX + auto-render optional.
   ---------------------------------------------------------------------
   Page shell (same contract as the CN / TOC notes): sidebar, on-page TOC,
   scroll-spy, pager, theme toggle, progress, MCQ / MSQ / NAT checking,
   KaTeX typesetting (\( … \), \[ … \], $ … $, $$ … $$).

   WIDGETS — write the spec as the text of a <div>; the engine replaces it.

   1. PLOT  <div class="plot" data-x="-3,3" data-y="-2,4" [data-size="640x360"] [data-xticks="pi"]
                 [data-equal] [data-title="…"] [data-nozoom] [data-hover="off"]>
        One item per line. Options follow " | " (colour c1…c6, dash, dot, thick, thin, muted, label=…, …).
        f(x) = x^3 - 3x | c1 | label=\(f(x)=x^3-3x\)      define + draw a function (also: fn y = …)
        g(x) = f'(x) | c4 dash | label=f′                  derivatives of your functions: f'(x), f''(x)
        h(x) = x^2 | hide                                   define without drawing
        y = sin(x)/x | c2 | domain=-6..6                    anonymous curve; domain limits the drawing
        slider a = 1 | -2..2 | step=0.01 | label=a          slider; usable in every expression
        pt a, f(a) | c5 | label=P                           filled point (open … = hollow point)
        open 0, 1 | c5                                      hollow point (hole)
        vline 1 | dash | label=x = 1 ·  hline 0 | dash      vertical / horizontal line
        band 0, 2 | c3                                      shaded vertical strip a ≤ x ≤ b
        tangent f @ a | c3                                  tangent at x = a (+ slope readout)
        secant f @ 0, 2 | c4                                secant through x = 0 and x = 2 (+ slope readout)
        area f @ 0, 1                                       shaded ∫ (+ value readout; noread to hide)
        between f, g @ 0, 1 | c2                            area between two curves (+ readout)
        riemann f @ 0, 2 | n=N | mode=left|right|mid|trap   Riemann rectangles / trapezoids (+ readout)
        critical f                                          mark local max / min (corners too)
        roots f · inflect f                                 mark zeros / inflection points
        taylor f @ 0 | n=K | c3 dash                        Taylor polynomial of degree K about 0
        seq 1/n | n=1..30 | c1                              points (n, aₙ)
        curve cos(t), sin(t) | t=0..2pi                     parametric curve
        seg 0,0, 1,2 | c3 ·  arrow 0,0, 1,2 | c5            segment / vector
        text 1, 2 | label=max | c5                          text in the plot (plain Unicode)
        show (f(2)-f(0))/2 | label=slope of secant [| nice] live readout
        limit f @ 0                                         table of f(0 ± h) under the plot
   2. MAT2D   <div class="mat2d" data-m="2,1;1,2"></div>       2×2 linear-map lab (det = area, eigen-directions)
   3. MATCALC <div class="matcalc" data-m="1,2;3,4" [data-b="…"] [data-ops="det,rank,inv,adj,eig,rref,pow,lu,tr,T,ab"] [data-show="eig"]></div>
   4. RREF    <div class="rref-lab" data-m="1,1,1,6;1,2,3,14;1,4,9,36" data-aug="1" [data-mode="ref|rref"]></div>
   5. LU      <div class="lu-lab" data-m="2,2;4,9" [data-b="4,13"] [data-method="doolittle|crout|cholesky|pivot"]></div>
   6. SERIES  <div class="series-lab" data-f="sin(x)/x" data-a="0" data-n="6"></div>
   7. DRILL   <div class="drill" data-options="A|B|C" [data-title]> <div class="drill-item" data-a="A" data-why="…">…</div> … </div>
   ===================================================================== */
(function () {
  "use strict";
  var C = window.EMCore;

  var CHAPTERS = [
    { n: "00", file: "index.html",                          title: "Hub & Study Plan",                 group: "Start" },
    { n: "01", file: "01-matrices.html",                    title: "Matrices",                         group: "Linear Algebra" },
    { n: "02", file: "02-determinants.html",                title: "Determinants",                     group: "Linear Algebra" },
    { n: "03", file: "03-linear-systems.html",              title: "Linear Systems & Vector Spaces",   group: "Linear Algebra" },
    { n: "04", file: "04-eigenvalues.html",                 title: "Eigenvalues & Eigenvectors",       group: "Linear Algebra" },
    { n: "05", file: "05-lu-decomposition.html",            title: "LU Decomposition",                 group: "Linear Algebra" },
    { n: "06", file: "06-limits.html",                      title: "Limits",                           group: "Calculus" },
    { n: "07", file: "07-continuity-differentiability.html",title: "Continuity & Differentiability",   group: "Calculus" },
    { n: "08", file: "08-maxima-minima.html",               title: "Maxima & Minima",                  group: "Calculus" },
    { n: "09", file: "09-mean-value-theorems.html",         title: "Mean Value Theorems",              group: "Calculus" },
    { n: "10", file: "10-integration.html",                 title: "Integration",                      group: "Calculus" },
    { n: "11", file: "11-exam-toolkit.html",                title: "Exam Toolkit & Mock Test",         group: "Revision" }
  ];
  window.EM_CHAPTERS = CHAPTERS;

  var DONE_KEY = "em-done-v1";
  var THEME_KEY = "em-theme";
  var page = document.body.getAttribute("data-page") || "00";

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function loadDone() { try { return JSON.parse(localStorage.getItem(DONE_KEY)) || {}; } catch (e) { return {}; } }
  function saveDone(d) { try { localStorage.setItem(DONE_KEY, JSON.stringify(d)); } catch (e) {} }
  function srcText(node) { var t = node.getAttribute("data-src"); if (t == null) { t = node.textContent; node.setAttribute("data-src", t); } return t; }
  function minus(s) { return String(s).replace(/-/g, "−"); }

  /* ================================================================
     KaTeX
     ================================================================ */
  var KOPTS = {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
      { left: "$", right: "$", display: false }
    ],
    ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "option", "svg"],
    ignoredClasses: ["no-math"],
    throwOnError: false,
    strict: false,
    macros: {
      "\\R": "\\mathbb{R}", "\\C": "\\mathbb{C}", "\\N": "\\mathbb{N}", "\\Z": "\\mathbb{Z}", "\\Q": "\\mathbb{Q}",
      "\\adj": "\\operatorname{adj}", "\\rank": "\\operatorname{rank}", "\\tr": "\\operatorname{tr}",
      "\\diag": "\\operatorname{diag}", "\\nullity": "\\operatorname{nullity}", "\\Span": "\\operatorname{span}",
      "\\sgn": "\\operatorname{sgn}", "\\dd": "\\,\\mathrm{d}"
    }
  };
  function typeset(node) {
    if (!window.renderMathInElement) return false;
    try { window.renderMathInElement(node || document.body, KOPTS); } catch (e) { if (window.console) console.error(e); }
    return true;
  }
  function tex(s, display) { // render a TeX string to HTML (fallback: the source in code)
    if (window.katex) { try { return window.katex.renderToString(s, { displayMode: !!display, throwOnError: false, strict: false, macros: KOPTS.macros }); } catch (e) {} }
    return "<code>" + esc(s) + "</code>";
  }
  function mathBanner() {
    if (window.renderMathInElement) return;
    var b = el("div", { class: "math-banner", role: "status" }, "Maths renderer (KaTeX) did not load, probably offline: formulas show as LaTeX source. Reload when online.<button type=\"button\" aria-label=\"Dismiss\">✕</button>");
    document.body.appendChild(b);
    $("button", b).addEventListener("click", function () { b.remove(); });
  }

  /* ================================================================
     PAGE SHELL
     ================================================================ */
  function currentTheme() { return document.documentElement.getAttribute("data-theme") || "light"; }
  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    var b = $("#theme-btn"); if (b) b.textContent = t === "dark" ? "☀ Light" : "☾ Dark";
  }
  if (!document.documentElement.getAttribute("data-theme")) {
    var saved = null; try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    setTheme(saved || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  }

  function buildSidebar() {
    var side = $("#sidebar"); if (!side) return;
    var done = loadDone();
    var html = '<a class="brand" href="index.html"><span class="brand-mark">EM</span>' +
      '<span class="brand-text"><b>Engineering Maths</b><span>GATE CSE · Linear Algebra + Calculus</span></span></a>' +
      '<div class="side-tools"><button id="theme-btn" type="button"></button>' +
      '<button id="sol-btn" type="button" title="Open or close every solution on this page">Solutions ±</button></div>';
    var chapters = CHAPTERS.filter(function (c) { return c.n !== "00"; });
    var count = chapters.filter(function (c) { return done[c.n]; }).length;
    html += '<div class="progress-wrap">Progress: <b>' + count + '</b> / ' + chapters.length + ' chapters' +
      '<div class="progress-bar"><i style="width:' + Math.round(100 * count / chapters.length) + '%"></i></div></div>';
    var group = null;
    CHAPTERS.forEach(function (c) {
      if (c.group !== group) {
        if (group !== null) html += "</ul>";
        html += '<div class="side-group">' + c.group + '</div><ul class="side-list">';
        group = c.group;
      }
      html += '<li><a href="' + c.file + '"' + (c.n === page ? ' class="active" aria-current="page"' : "") + '>' +
        '<span class="num">' + c.n + '</span><span>' + c.title + '</span>' +
        '<span class="done-dot">' + (done[c.n] ? "✓" : "") + '</span></a></li>';
    });
    html += "</ul>";
    side.innerHTML = html;
    $("#theme-btn").textContent = currentTheme() === "dark" ? "☀ Light" : "☾ Dark";
    $("#theme-btn").addEventListener("click", function () { setTheme(currentTheme() === "dark" ? "light" : "dark"); });
    $("#sol-btn").addEventListener("click", function () {
      var all = $$("details.solution");
      var anyClosed = all.some(function (d) { return !d.open; });
      all.forEach(function (d) { d.open = anyClosed; });
    });
    if (!$(".menu-btn")) {
      var mb = el("button", { class: "menu-btn", type: "button", "aria-label": "Open chapter menu" }, "☰ Chapters");
      document.body.appendChild(mb);
      mb.addEventListener("click", function () { document.body.classList.toggle("nav-open"); });
      document.addEventListener("click", function (e) {
        if (document.body.classList.contains("nav-open") && !side.contains(e.target) && e.target !== mb) document.body.classList.remove("nav-open");
      });
    }
  }

  function slug(s) { return s.toLowerCase().replace(/<[^>]+>/g, "").replace(/\\[a-z]+/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60); }
  function buildToc() {
    var main = $(".content"); var toc = $("#toc"); if (!main) return;
    var used = {};
    var heads = $$(".content > section > h2, .content > section > h3", main);
    heads.forEach(function (h) {
      if (!h.id) {
        var sec = h.parentElement;
        var base = (h.tagName === "H2" && sec.id && !used[sec.id]) ? null : slug(h.textContent);
        if (base !== null) { var id = base || "s", i = 2; while (used[id] || document.getElementById(id)) id = (base || "s") + "-" + i++; h.id = id; }
      }
      used[h.id || h.parentElement.id] = 1;
    });
    if (!toc) return;
    var html = '<div class="toc-title">On this page</div><ul>';
    heads.forEach(function (h) {
      var id = h.id || h.parentElement.id;
      html += '<li class="' + h.tagName.toLowerCase() + '"><a href="#' + id + '" data-target="' + id + '">' + esc(h.textContent) + "</a></li>";
    });
    toc.innerHTML = html + "</ul>";
    var links = $$("#toc a");
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute("data-target")); });
    function spy() {
      var y = window.scrollY + 120, idx = 0;
      for (var i = 0; i < targets.length; i++) { if (targets[i] && targets[i].getBoundingClientRect().top + window.scrollY <= y) idx = i; }
      links.forEach(function (a, i) { a.classList.toggle("active", i === idx); });
    }
    var tick = false;
    window.addEventListener("scroll", function () { if (!tick) { tick = true; requestAnimationFrame(function () { spy(); tick = false; }); } }, { passive: true });
    spy();
  }
  function buildPager() {
    var main = $(".content"); if (!main) return;
    var i = CHAPTERS.findIndex(function (c) { return c.n === page; });
    if (i < 0) return;
    var prev = CHAPTERS[i - 1], next = CHAPTERS[i + 1];
    var nav = el("nav", { class: "chapter-pager", "aria-label": "Chapter navigation" });
    nav.innerHTML =
      (prev ? '<a class="prev" href="' + prev.file + '"><small>← Previous · ' + prev.n + '</small>' + prev.title + "</a>" : "<span></span>") +
      (next ? '<a class="next" href="' + next.file + '"><small>Next · ' + next.n + ' →</small>' + next.title + "</a>" : "");
    main.appendChild(nav);
  }
  function buildDoneToggle() {
    if (page === "00") return;
    var hero = $(".chapter-hero"); if (!hero) return;
    var done = loadDone();
    var b = el("button", { class: "done-toggle" + (done[page] ? " on" : ""), type: "button" });
    function label() { b.innerHTML = done[page] ? "✓ Chapter completed" : "○ Mark chapter as completed"; }
    label();
    b.addEventListener("click", function () {
      done = loadDone(); done[page] = !done[page]; saveDone(done);
      b.classList.toggle("on", !!done[page]); label(); buildSidebar();
    });
    hero.appendChild(b);
  }

  /* ---------------- MCQ / MSQ / NAT ---------------- */
  function letter(i) { return String.fromCharCode(65 + i); }
  function openSolution(q) { var d = $("details.solution", q); if (d) d.open = true; }
  function setupMcq(q) {
    var ans = (q.getAttribute("data-answer") || "").toUpperCase().replace(/\s/g, "").split(",").filter(Boolean);
    var items = $$("ol.opts > li", q);
    if (!items.length || !ans.length) return;
    var multi = ans.length > 1 || q.classList.contains("msq");
    if (!multi) {
      items.forEach(function (li, i) {
        li.addEventListener("click", function () {
          if (q.classList.contains("answered")) return;
          q.classList.add("answered");
          items.forEach(function (x, j) { if (ans.indexOf(letter(j)) >= 0) x.classList.add("correct"); });
          if (ans.indexOf(letter(i)) < 0) li.classList.add("wrong");
          openSolution(q);
        });
      });
    } else {
      var picked = {};
      items.forEach(function (li, i) {
        li.addEventListener("click", function () {
          if (q.classList.contains("answered")) return;
          picked[i] = !picked[i];
          li.style.borderColor = picked[i] ? "var(--accent)" : "";
          li.style.background = picked[i] ? "var(--accent-soft)" : "";
        });
      });
      var btn = el("button", { class: "btn", type: "button", style: "margin:4px 0 6px" }, "Check selection (MSQ)");
      var ol = $("ol.opts", q); ol.parentNode.insertBefore(btn, ol.nextSibling);
      btn.addEventListener("click", function () {
        q.classList.add("answered"); btn.disabled = true;
        items.forEach(function (li, j) {
          li.style.borderColor = ""; li.style.background = "";
          var isAns = ans.indexOf(letter(j)) >= 0;
          if (isAns) li.classList.add("correct");
          else if (picked[j]) li.classList.add("wrong");
        });
        openSolution(q);
      });
    }
  }
  function setupNat(q) {
    var a = q.getAttribute("data-answer"); if (a == null) return;
    var lo, hi;
    if (a.indexOf(",") >= 0) { var p = a.split(","); lo = parseFloat(p[0]); hi = parseFloat(p[1]); }
    else { var t = parseFloat(q.getAttribute("data-tol") || "0"); lo = parseFloat(a) - t; hi = parseFloat(a) + t; }
    var box = el("div", { class: "nat-input" },
      '<input type="text" inputmode="decimal" placeholder="Your answer" aria-label="Numerical answer">' +
      '<button class="btn" type="button">Check</button><span class="verdict"></span>');
    var sol = $("details.solution", q);
    if (sol) q.insertBefore(box, sol); else q.appendChild(box);
    var inp = $("input", box), v = $(".verdict", box);
    function check() {
      var x = parseFloat(inp.value.replace(/−/g, "-"));
      if (isNaN(x)) { v.textContent = "Enter a number"; v.className = "verdict bad"; return; }
      var ok = x >= lo - 1e-9 && x <= hi + 1e-9;
      v.textContent = ok ? "✓ Correct" : "✗ Not quite (accepted: " + (lo === hi ? lo : lo + " to " + hi) + ")";
      v.className = "verdict " + (ok ? "ok" : "bad");
      openSolution(q);
    }
    $("button", box).addEventListener("click", check);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") check(); });
  }

  /* ================================================================
     Shared rendering helpers
     ================================================================ */
  function fmtEntry(x) {
    if (x == null) return "";
    if (C.isFrac(x)) return minus(x.toString());
    if (typeof x === "number") return C.fmtNum(x);
    return esc(String(x));
  }
  /* opts: {aug: k, piv: [r, c], rowHl: i, rowSrc: j, cells: [[i, j]], det: true, made: [[i, j]]} */
  function htmlMatrix(M, opts) {
    opts = opts || {};
    var n = M[0] ? M[0].length : 0, aug = opts.aug || 0;
    var h = '<span class="mtx' + (opts.det ? " det" : "") + '"><table>';
    M.forEach(function (row, i) {
      var cls = i === opts.rowHl ? "row-hl" : i === opts.rowSrc ? "row-src" : "";
      h += "<tr" + (cls ? ' class="' + cls + '"' : "") + ">";
      row.forEach(function (x, j) {
        var c = [];
        if (aug && j === n - aug) c.push("aug");
        if (opts.piv && opts.piv[0] === i && opts.piv[1] === j) c.push("piv");
        if (opts.cells && opts.cells.some(function (p) { return p[0] === i && p[1] === j; })) c.push("cell-hl");
        h += "<td" + (c.length ? ' class="' + c.join(" ") + '"' : "") + ">" + fmtEntry(x) + "</td>";
      });
      h += "</tr>";
    });
    return h + "</table></span>";
  }
  function texMatrix(M, env) {
    env = env || "bmatrix";
    return "\\begin{" + env + "}" + M.map(function (r) { return r.map(function (x) { return C.isFrac(x) ? x.toTex() : typeof x === "number" ? C.fmtNum(x).replace("−", "-") : String(x); }).join(" & "); }).join(" \\\\ ") + "\\end{" + env + "}";
  }
  function polyText(c, v) { // c lowest-first Frac coefficients → "λ³ − 6λ² + 11λ − 6"
    v = v || "λ"; var sup = "⁰¹²³⁴⁵⁶⁷⁸⁹", out = "";
    function pw(k) { return k === 0 ? "" : k === 1 ? v : v + String(k).split("").map(function (d) { return sup[+d]; }).join(""); }
    for (var k = c.length - 1; k >= 0; k--) {
      var a = C.F(c[k]); if (a.isZero()) continue;
      var neg = a.sign() < 0, ab = a.abs(), coef = (ab.eq(C.ONE) && k > 0) ? "" : ab.toString();
      out += (out ? (neg ? " − " : " + ") : (neg ? "−" : "")) + coef + pw(k);
    }
    return out || "0";
  }
  function polyTex(c, v) {
    v = v || "\\lambda"; var out = "";
    for (var k = c.length - 1; k >= 0; k--) {
      var a = C.F(c[k]); if (a.isZero()) continue;
      var neg = a.sign() < 0, ab = a.abs(), coef = (ab.eq(C.ONE) && k > 0) ? "" : ab.toTex();
      out += (out ? (neg ? " - " : " + ") : (neg ? "-" : "")) + coef + (k === 0 ? "" : k === 1 ? v : v + "^{" + k + "}");
    }
    return out || "0";
  }
  function widgetShell(host, title) {
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(title) + '</div><div class="widget-body"></div>';
    return $(".widget-body", host);
  }
  function safe(fn, node) {
    try { fn(node); } catch (err) {
      node.innerHTML = '<div class="w-err">Widget error: ' + esc(err.message) + "</div>";
      node.classList.add("widget-failed");
      if (window.console) console.error(err);
    }
    node.classList.add("ready");
  }

  /* ================================================================
     1. PLOT ENGINE
     ================================================================ */
  function niceStep(range, target) {
    var raw = range / (target || 8), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
  }
  function piLabel(k, den) { // k/den · π
    var g = (function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); })(k, den);
    var p = k / g, q = den / g;
    if (p === 0) return "0";
    var s = (p < 0 ? "−" : "") + (Math.abs(p) === 1 ? "" : Math.abs(p)) + "π";
    return q === 1 ? s : s + "/" + q;
  }
  function parseOpts(parts) {
    var o = { cls: [], kv: {}, range: null };
    parts.forEach(function (part) {
      part = part.trim(); if (!part) return;
      var m = /^([A-Za-z_][\w]*)\s*=\s*([\s\S]*)$/.exec(part);
      if (m) { o.kv[m[1].toLowerCase()] = m[2].trim(); return; }
      if (/\.\./.test(part) && !/\s/.test(part.replace(/\s*\.\.\s*/, ".."))) { o.range = part; return; }
      if (/\.\./.test(part)) { o.range = part; return; }
      part.split(/\s+/).forEach(function (f) { o.cls.push(f); });
    });
    return o;
  }
  var CLS_OK = /^(c[1-6]|dash|dot|thick|thin|muted|neg)$/;

  function setupPlot(host) {
    var spec = srcText(host);
    var sz = (host.getAttribute("data-size") || "640x360").split(/x/i).map(Number);
    var W = sz[0] || 640, H = sz[1] || 360;
    var piTicks = host.getAttribute("data-xticks") === "pi";
    var equal = host.hasAttribute("data-equal");
    var hoverOn = host.getAttribute("data-hover") !== "off";
    var title = host.getAttribute("data-title") || "Interactive plot";
    var body = widgetShell(host, title);
    host.classList.add("plot");

    var sliders = [], funcs = {}, fnOrder = [], items = [], errors = [];
    var ctx = { vars: ["x"], funcs: funcs, consts: {} };
    var env = {};
    var lines = spec.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l.indexOf("//") !== 0; });
    function splitParts(line) { return line.split(/\s*(?<!\|)\|(?!\|)\s*/); }

    // pass 1: sliders
    lines.forEach(function (line) {
      var parts = splitParts(line), head = parts[0], m = /^slider\s+([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(head);
      if (!m) return;
      var o = parseOpts(parts.slice(1));
      var r = (o.range || o.kv.range || "0..1").split("..");
      try {
        var s = { name: m[1], value: C.compile(m[2], { vars: [] })({}), min: C.compile(r[0], { vars: [] })({}), max: C.compile(r[1], { vars: [] })({}),
          step: o.kv.step ? C.compile(o.kv.step, { vars: [] })({}) : null, label: o.kv.label || m[1] };
        if (s.step == null) s.step = (s.max - s.min) / 200;
        sliders.push(s); env[s.name] = s.value; ctx.vars.push(s.name);
      } catch (e) { errors.push(line + " → " + e.message); }
    });
    var V = ctx.vars.slice();
    function cx(src, extra) { return C.compile(src, { vars: V.concat(extra || []), funcs: funcs, consts: {} }); }
    var anon = 0;
    // pass 2: functions (in order)
    lines.forEach(function (line) {
      var parts = splitParts(line), head = parts[0].replace(/^fn\s+/, ""), m;
      if (/^slider\s/.test(parts[0])) return;
      var name = null, param = "x", body = null;
      if ((m = /^([A-Za-z_]\w*)\s*\(\s*([A-Za-z_]\w*)\s*\)\s*=\s*([\s\S]+)$/.exec(head))) { name = m[1]; param = m[2]; body = m[3]; }
      else if ((m = /^y\s*=\s*([\s\S]+)$/.exec(head))) { name = "_y" + (++anon); body = m[1]; }
      else if (/^fn\s/.test(parts[0])) { name = "_y" + (++anon); body = head; }
      if (!name) return;
      try {
        var F = C.defineFunc(name, param, body, { vars: V, funcs: funcs, consts: {} });
        var o = parseOpts(parts.slice(1));
        var it = { type: "fn", name: name, F: F, o: o, src: body, line: line };
        if (o.kv.domain) { var d = o.kv.domain.split(".."); it.dom = [cx(d[0]), cx(d[1])]; }
        fnOrder.push(it); items.push(it);
      } catch (e) { errors.push(line + " → " + e.message); }
    });
    function needFn(n) { if (!funcs[n]) throw new Error("unknown function '" + n + "' (define it first, e.g. f(x) = …)"); return funcs[n]; }
    // pass 3: everything else
    lines.forEach(function (line) {
      var parts = splitParts(line), head = parts[0], o = parseOpts(parts.slice(1)), m;
      if (/^slider\s/.test(head) || /^fn\s/.test(head) || /^([A-Za-z_]\w*)\s*\(\s*[A-Za-z_]\w*\s*\)\s*=/.test(head) || /^y\s*=/.test(head)) return;
      try {
        var kw = (/^(\w+)/.exec(head) || [])[1], rest = head.slice(kw ? kw.length : 0).trim(), it = { type: kw, o: o, line: line };
        switch (kw) {
          case "pt": case "point": case "open":
            var a = C.splitTop(rest); if (a.length !== 2) throw new Error("needs x, y");
            it.type = kw === "open" ? "open" : "pt"; it.x = cx(a[0]); it.y = cx(a[1]); break;
          case "vline": case "hline": it.v = cx(rest); break;
          case "band": var bb = C.splitTop(rest); it.a = cx(bb[0]); it.b = cx(bb[1]); break;
          case "tangent": case "taylor": case "limit":
            m = /^([A-Za-z_]\w*)\s*@\s*(.+)$/.exec(rest); if (!m) throw new Error("use: " + kw + " f @ a");
            it.f = m[1]; needFn(it.f); it.at = cx(m[2]);
            if (kw === "taylor") it.n = cx(o.kv.n || o.kv.deg || "3");
            break;
          case "secant": case "area": case "riemann":
            m = /^([A-Za-z_]\w*)\s*@\s*(.+)$/.exec(rest); if (!m) throw new Error("use: " + kw + " f @ a, b");
            it.f = m[1]; needFn(it.f); var ab = C.splitTop(m[2]); it.a = cx(ab[0]); it.b = cx(ab[1]);
            if (kw === "riemann") { it.n = cx(o.kv.n || "6"); it.mode = o.kv.mode || "left"; }
            break;
          case "between":
            m = /^([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s*@\s*(.+)$/.exec(rest); if (!m) throw new Error("use: between f, g @ a, b");
            it.f = m[1]; it.g = m[2]; needFn(it.f); needFn(it.g); var ab2 = C.splitTop(m[3]); it.a = cx(ab2[0]); it.b = cx(ab2[1]); break;
          case "critical": case "roots": case "inflect": it.f = rest; needFn(it.f); break;
          case "seq":
            it.e = cx(rest, ["n"]); var nr = (o.kv.n || "1..20").split(".."); it.n0 = cx(nr[0]); it.n1 = cx(nr[1]); break;
          case "curve":
            var xy = C.splitTop(rest); if (xy.length !== 2) throw new Error("use: curve X(t), Y(t) | t=a..b");
            it.x = cx(xy[0], ["t"]); it.y = cx(xy[1], ["t"]); var tr = (o.kv.t || "0..1").split(".."); it.t0 = cx(tr[0]); it.t1 = cx(tr[1]); break;
          case "seg": case "arrow":
            var s4 = C.splitTop(rest); if (s4.length !== 4) throw new Error("needs x1, y1, x2, y2");
            it.p = s4.map(function (z) { return cx(z); }); break;
          case "text": var t2 = C.splitTop(rest); it.x = cx(t2[0]); it.y = cx(t2[1]); break;
          case "show": it.e = cx(rest); break;
          default: throw new Error("unknown item '" + (kw || head) + "'");
        }
        items.push(it);
      } catch (e) { errors.push(line + " → " + e.message); }
    });

    // view
    function rng(attr, dflt) {
      var a = host.getAttribute(attr); if (!a || a === "auto") return dflt;
      var p = C.splitTop(a); return [C.compile(p[0], { vars: [] })({}), C.compile(p[1], { vars: [] })({})];
    }
    var X0 = rng("data-x", [-5, 5]), Y0 = rng("data-y", null);
    function autoY(xr) {
      var ys = [];
      fnOrder.forEach(function (it) {
        if (it.o.cls.indexOf("hide") >= 0) return;
        for (var i = 0; i <= 200; i++) { var x = xr[0] + (xr[1] - xr[0]) * i / 200, y = it.F.fn(x, env); if (isFinite(y)) ys.push(y); }
      });
      if (!ys.length) return [-1, 1];
      ys.sort(function (a, b) { return a - b; });
      var lo = ys[Math.floor(ys.length * 0.03)], hi = ys[Math.ceil(ys.length * 0.97) - 1];
      lo = Math.min(lo, 0); hi = Math.max(hi, 0);
      var pad = (hi - lo || 2) * 0.12; return [lo - pad, hi + pad];
    }
    var home = { x: X0.slice(), y: Y0 ? Y0.slice() : autoY(X0) };
    if (equal) {
      var k = Math.max((home.x[1] - home.x[0]) / W, (home.y[1] - home.y[0]) / H);
      var cxh = (home.x[0] + home.x[1]) / 2, cyh = (home.y[0] + home.y[1]) / 2;
      home.x = [cxh - k * W / 2, cxh + k * W / 2]; home.y = [cyh - k * H / 2, cyh + k * H / 2];
    }
    var view = { x: home.x.slice(), y: home.y.slice() };

    // DOM
    var svgNS = "http://www.w3.org/2000/svg";
    body.innerHTML = '<svg class="pl" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(title) + '"></svg>' +
      '<div class="pl-legend"></div><div class="pl-ctrl"></div><div class="pl-read"></div>' +
      (hoverOn ? '<div class="pl-hover">Move the pointer over the plot to read values.</div>' : "") +
      '<div class="pl-limit"></div>' + (errors.length ? '<div class="w-err">' + errors.map(esc).join("<br>") + "</div>" : "");
    var svg = $("svg", body), legend = $(".pl-legend", body), ctrl = $(".pl-ctrl", body), read = $(".pl-read", body), hover = $(".pl-hover", body), limBox = $(".pl-limit", body);

    // legend
    var lg = fnOrder.filter(function (it) { return it.o.kv.label && it.o.cls.indexOf("hide") < 0; });
    legend.innerHTML = lg.map(function (it) { return '<span class="' + colorOf(it.o, "c1") + '"><i></i>' + it.o.kv.label + "</span>"; }).join("");
    items.filter(function (it) { return it.type === "taylor" && it.o.kv.label; }).forEach(function (it) {
      legend.innerHTML += '<span class="' + colorOf(it.o, "c3") + '"><i></i>' + it.o.kv.label + "</span>";
    });
    if (!legend.innerHTML) legend.style.display = "none";

    // sliders
    sliders.forEach(function (s) {
      var w = el("label", { class: "pl-slider" }, '<span>' + s.label + '</span><input type="range" min="' + s.min + '" max="' + s.max + '" step="' + s.step + '" value="' + s.value + '"><b>' + C.fmtNum(s.value) + "</b>");
      var inp = $("input", w), out = $("b", w);
      inp.addEventListener("input", function () { env[s.name] = parseFloat(inp.value); out.textContent = C.fmtNum(env[s.name]); schedule(); });
      ctrl.appendChild(w);
    });
    if (!host.hasAttribute("data-nozoom")) {
      var z = el("span", { class: "pl-zoom" }, '<button type="button" data-z="in" title="Zoom in">＋</button><button type="button" data-z="out" title="Zoom out">－</button><button type="button" data-z="home" title="Reset view">⟲</button>');
      z.addEventListener("click", function (e) {
        var k = e.target.getAttribute("data-z"); if (!k) return;
        if (k === "home") { view = { x: home.x.slice(), y: home.y.slice() }; }
        else {
          var f = k === "in" ? 0.5 : 2, cxv = (view.x[0] + view.x[1]) / 2, cyv = (view.y[0] + view.y[1]) / 2;
          var hw = (view.x[1] - view.x[0]) * f / 2, hhv = (view.y[1] - view.y[0]) * f / 2;
          view = { x: [cxv - hw, cxv + hw], y: [cyv - hhv, cyv + hhv] };
        }
        schedule();
      });
      ctrl.appendChild(z);
    }
    if (!ctrl.children.length) ctrl.style.display = "none";

    var pending = false;
    function schedule() { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; render(); }); }

    function colorOf(o, d) { var c = o.cls.filter(function (x) { return /^c[1-6]$/.test(x); })[0]; return c || d; }
    function styleCls(o, d) { return o.cls.filter(function (x) { return CLS_OK.test(x); }).join(" ") || d; }
    function sx(x) { return (x - view.x[0]) / (view.x[1] - view.x[0]) * W; }
    function sy(y) { return H - (y - view.y[0]) / (view.y[1] - view.y[0]) * H; }
    function clampY(v) { var r = (view.y[1] - view.y[0]); return Math.max(view.y[0] - 3 * r, Math.min(view.y[1] + 3 * r, v)); }
    function r2(v) { return Math.round(v * 100) / 100; }
    function f(name) { var F = funcs[name]; return function (x) { return F.fn(x, env); }; }
    function lbl(x, y, text, cls, dx, dy) {
      return '<text class="pl-lbl ' + (cls || "") + '" x="' + r2(sx(x) + (dx == null ? 6 : dx)) + '" y="' + r2(sy(y) + (dy == null ? -7 : dy)) + '">' + esc(text) + "</text>";
    }

    function curvePath(fn, a, b) {
      var N = Math.max(400, Math.round(W * 2)), d = "", pen = false, prev = null;
      a = Math.max(a, view.x[0]); b = Math.min(b, view.x[1]);
      if (!(b > a)) return "";
      for (var i = 0; i <= N; i++) {
        var x = a + (b - a) * i / N, y = fn(x);
        if (!isFinite(y)) { pen = false; prev = null; continue; }
        var X = sx(x), Y = sy(clampY(y));
        if (prev && pen) {
          var jump = Math.abs(Y - prev.Y) > 6;
          if (jump) {
            var xm = (prev.x + x) / 2, ym = fn(xm);
            var mid = (isFinite(ym) ? ym : NaN), lo = Math.min(prev.y, y), hi = Math.max(prev.y, y), span = hi - lo;
            var cont = isFinite(mid) && mid > lo + 0.05 * span && mid < hi - 0.05 * span;
            if (!cont && Math.abs(Y - prev.Y) > 1.5 * H) cont = false;
            if (!cont && span > 0 && isFinite(mid)) { pen = false; }
          }
        }
        d += (pen ? "L" : "M") + r2(X) + "," + r2(Y);
        pen = true; prev = { x: x, y: y, Y: Y };
      }
      return d;
    }

    function render() {
      var out = [], reads = [], limits = [];
      // grid + axes
      var xs = view.x, ys = view.y;
      var stepX, labX;
      if (piTicks) {
        var span = (xs[1] - xs[0]) / Math.PI, den = span <= 3 ? 4 : span <= 7 ? 2 : 1;
        stepX = Math.PI / den; labX = function (v) { return piLabel(Math.round(v / stepX), den); };
      } else { stepX = niceStep(xs[1] - xs[0]); labX = function (v) { return C.fmtNum(Math.round(v / stepX) * stepX); }; }
      var stepY = niceStep(ys[1] - ys[0], 7);
      var ax = Math.min(Math.max(sy(0), 0), H), ay = Math.min(Math.max(sx(0), 0), W), ticks = [];
      for (var gx = Math.ceil(xs[0] / stepX) * stepX; gx <= xs[1] + 1e-9; gx += stepX) {
        var X = r2(sx(gx)); out.push('<line class="pl-grid" x1="' + X + '" y1="0" x2="' + X + '" y2="' + H + '"/>');
        if (Math.abs(gx) > stepX / 2) ticks.push('<text class="pl-tick" x="' + (X + 3) + '" y="' + Math.min(H - 4, Math.max(13, ax + 13)) + '">' + labX(gx) + "</text>");
      }
      for (var gy = Math.ceil(ys[0] / stepY) * stepY; gy <= ys[1] + 1e-9; gy += stepY) {
        var Y = r2(sy(gy)); out.push('<line class="pl-grid" x1="0" y1="' + Y + '" x2="' + W + '" y2="' + Y + '"/>');
        if (Math.abs(gy) > stepY / 2) ticks.push('<text class="pl-tick" x="' + Math.min(W - 30, Math.max(3, ay + 4)) + '" y="' + (Y - 3) + '">' + C.fmtNum(Math.round(gy / stepY) * stepY) + "</text>");
      }
      out.push('<line class="pl-axis" x1="0" y1="' + r2(ax) + '" x2="' + W + '" y2="' + r2(ax) + '"/><line class="pl-axis" x1="' + r2(ay) + '" y1="0" x2="' + r2(ay) + '" y2="' + H + '"/>');
      ticks.push('<text class="pl-tick" x="' + (W - 10) + '" y="' + Math.min(H - 4, Math.max(13, ax - 5)) + '">x</text><text class="pl-tick" x="' + Math.min(W - 12, ay + 5) + '" y="11">y</text>');

      var layer = { under: [], curves: [], lines: [], pts: [], labels: [] };
      items.forEach(function (it) {
        try { draw(it, layer, reads, limits); } catch (e) { reads.push('<span class="w-err">' + esc(it.line) + " → " + esc(e.message) + "</span>"); }
      });
      out = out.concat(layer.under, layer.curves, layer.lines, ticks, layer.pts, layer.labels);
      out.push('<g class="pl-overlay"></g>');
      svg.innerHTML = out.join("");
      read.innerHTML = reads.join("");
      read.style.display = reads.length ? "" : "none";
      limBox.innerHTML = limits.join("");
      typeset(read);
    }

    function draw(it, L, reads, limits) {
      var o = it.o, col, a, b, fn;
      switch (it.type) {
        case "fn":
          if (o.cls.indexOf("hide") >= 0) return;
          var lo = it.dom ? it.dom[0](env) : -Infinity, hi = it.dom ? it.dom[1](env) : Infinity;
          L.curves.push('<path class="pl-curve ' + styleCls(o, "c1") + '" d="' + curvePath(f(it.name), lo, hi) + '"/>');
          return;
        case "pt": case "open":
          var x = it.x(env), y = it.y(env);
          if (!isFinite(x) || !isFinite(y)) return;
          L.pts.push('<circle class="' + (it.type === "open" ? "pl-hole " : "pl-pt ") + colorOf(o, "c5") + '" cx="' + r2(sx(x)) + '" cy="' + r2(sy(y)) + '" r="' + (it.type === "open" ? 5 : 5.5) + '"/>');
          if (o.kv.label) L.labels.push(lbl(x, y, o.kv.label, colorOf(o, "")));
          return;
        case "vline":
          var vx = it.v(env); L.lines.push('<line class="pl-curve thin ' + styleCls(o, "muted dash") + '" x1="' + r2(sx(vx)) + '" y1="0" x2="' + r2(sx(vx)) + '" y2="' + H + '"/>');
          if (o.kv.label) L.labels.push('<text class="pl-lbl ' + colorOf(o, "") + '" x="' + r2(sx(vx) + 5) + '" y="16">' + esc(o.kv.label) + "</text>");
          return;
        case "hline":
          var hy = it.v(env); L.lines.push('<line class="pl-curve thin ' + styleCls(o, "muted dash") + '" x1="0" y1="' + r2(sy(hy)) + '" x2="' + W + '" y2="' + r2(sy(hy)) + '"/>');
          if (o.kv.label) L.labels.push('<text class="pl-lbl ' + colorOf(o, "") + '" x="6" y="' + r2(sy(hy) - 6) + '">' + esc(o.kv.label) + "</text>");
          return;
        case "band":
          a = it.a(env); b = it.b(env);
          L.under.push('<rect class="pl-area ' + colorOf(o, "c3") + '" style="opacity:.12" x="' + r2(sx(Math.min(a, b))) + '" y="0" width="' + r2(Math.abs(sx(b) - sx(a))) + '" height="' + H + '"/>');
          return;
        case "tangent":
          fn = f(it.f); a = it.at(env);
          var y0 = fn(a), m = C.numDeriv(fn, a);
          if (!isFinite(y0) || !isFinite(m)) { reads.push("<span>tangent at x = " + C.fmtNum(a) + ": <b>no finite slope</b></span>"); return; }
          L.lines.push('<line class="pl-curve ' + styleCls(o, "c3") + '" x1="0" y1="' + r2(sy(clampY(y0 + m * (view.x[0] - a)))) + '" x2="' + W + '" y2="' + r2(sy(clampY(y0 + m * (view.x[1] - a)))) + '"/>');
          L.pts.push('<circle class="pl-pt ' + colorOf(o, "c3") + '" cx="' + r2(sx(a)) + '" cy="' + r2(sy(y0)) + '" r="4.5"/>');
          if (!o.cls.includes("noread")) reads.push("<span>" + (o.kv.label ? esc(o.kv.label) + " · " : "") + "slope " + it.f + "′(" + C.fmtNum(a) + ") = <b>" + C.fmtNum(m) + "</b></span>");
          return;
        case "secant":
          fn = f(it.f); a = it.a(env); b = it.b(env);
          var fa = fn(a), fb = fn(b), s = (fb - fa) / (b - a);
          L.lines.push('<line class="pl-curve ' + styleCls(o, "c4") + '" x1="0" y1="' + r2(sy(clampY(fa + s * (view.x[0] - a)))) + '" x2="' + W + '" y2="' + r2(sy(clampY(fa + s * (view.x[1] - a)))) + '"/>');
          L.pts.push('<circle class="pl-pt ' + colorOf(o, "c4") + '" cx="' + r2(sx(a)) + '" cy="' + r2(sy(fa)) + '" r="4.5"/><circle class="pl-pt ' + colorOf(o, "c4") + '" cx="' + r2(sx(b)) + '" cy="' + r2(sy(fb)) + '" r="4.5"/>');
          if (!o.cls.includes("noread")) reads.push("<span>" + (o.kv.label ? esc(o.kv.label) + " · " : "") + "secant slope [f(" + C.fmtNum(b) + ") − f(" + C.fmtNum(a) + ")]/(" + C.fmtNum(b) + " − " + C.fmtNum(a) + ") = <b>" + C.fmtNum(s) + "</b></span>");
          return;
        case "area": case "between":
          fn = f(it.f); var g = it.type === "between" ? f(it.g) : function () { return 0; };
          a = it.a(env); b = it.b(env);
          var lo2 = Math.min(a, b), hi2 = Math.max(a, b), N = 300, pos = "", neg = "";
          var top = [], bot = [];
          for (var i = 0; i <= N; i++) { var xx = lo2 + (hi2 - lo2) * i / N, y1 = fn(xx), y2 = g(xx); if (!isFinite(y1) || !isFinite(y2)) continue; top.push([xx, y1]); bot.push([xx, y2]); }
          var signed = !o.cls.some(function (c) { return /^c[1-6]$/.test(c); }) && it.type === "area";
          function poly(sel) {
            var pts = top.map(function (p, k) { return [p[0], sel(p[1], bot[k][1])]; }).concat(bot.slice().reverse().map(function (p) { return [p[0], p[1]]; }));
            return pts.map(function (p, k) { return (k ? "L" : "M") + r2(sx(p[0])) + "," + r2(sy(clampY(p[1]))); }).join("") + "Z";
          }
          if (signed) {
            L.under.push('<path class="pl-area c2" d="' + poly(function (y1, y2) { return Math.max(y1, y2); }) + '"/>');
            L.under.push('<path class="pl-area neg" d="' + poly(function (y1, y2) { return Math.min(y1, y2); }) + '"/>');
          } else L.under.push('<path class="pl-area ' + colorOf(o, "c2") + '" d="' + poly(function (y1) { return y1; }) + '"/>');
          if (!o.cls.includes("noread")) {
            var I = C.integrate(function (t) { return fn(t) - g(t); }, a, b), Ab = C.integrate(function (t) { return Math.abs(fn(t) - g(t)); }, lo2, hi2);
            var nm = it.type === "between" ? it.f + " − " + it.g : it.f;
            var txt = (o.kv.label ? esc(o.kv.label) + " · " : "") + "∫<sub>" + C.fmtNum(a) + "</sub><sup>" + C.fmtNum(b) + "</sup> (" + nm + ") dx = <b>" + C.fmtNice(I) + "</b>";
            if (Math.abs(Math.abs(I) - Ab) > 1e-7) txt += " · area ∫|" + nm + "| = <b>" + C.fmtNice(Ab) + "</b>";
            reads.push("<span>" + txt + "</span>");
          }
          return;
        case "riemann":
          fn = f(it.f); a = it.a(env); b = it.b(env);
          var n = Math.max(1, Math.round(it.n(env))), h = (b - a) / n, sum = 0, mode = it.mode;
          for (var k = 0; k < n; k++) {
            var xl = a + k * h, xr = xl + h, hgt;
            if (mode === "trap") {
              var yl = fn(xl), yr = fn(xr); sum += (yl + yr) / 2 * h;
              if (!isFinite(yl) || !isFinite(yr)) continue;
              L.under.push('<path class="pl-rect ' + colorOf(o, "") + '" d="M' + r2(sx(xl)) + "," + r2(sy(0)) + "L" + r2(sx(xl)) + "," + r2(sy(clampY(yl))) + "L" + r2(sx(xr)) + "," + r2(sy(clampY(yr))) + "L" + r2(sx(xr)) + "," + r2(sy(0)) + 'Z"/>');
              continue;
            }
            var xs2 = mode === "right" ? xr : mode === "mid" ? (xl + xr) / 2 : xl;
            hgt = fn(xs2); sum += hgt * h;
            if (!isFinite(hgt)) continue;
            var yt = sy(clampY(Math.max(hgt, 0))), yb = sy(clampY(Math.min(hgt, 0)));
            L.under.push('<rect class="pl-rect ' + colorOf(o, "") + '" x="' + r2(sx(Math.min(xl, xr))) + '" y="' + r2(Math.min(yt, yb)) + '" width="' + r2(Math.abs(sx(xr) - sx(xl))) + '" height="' + r2(Math.abs(yb - yt)) + '"/>');
          }
          var exact = C.integrate(fn, a, b);
          reads.push("<span>" + ({ left: "left", right: "right", mid: "midpoint", trap: "trapezoid" }[mode] || mode) + " sum, n = " + n + ": <b>" + C.fmtNum(sum, 5) + "</b></span><span>∫ = <b>" + C.fmtNum(exact, 5) + "</b></span><span>error = <b>" + C.fmtNum(sum - exact, 5) + "</b></span>");
          return;
        case "critical":
          fn = f(it.f);
          C.findExtrema(fn, view.x[0], view.x[1]).forEach(function (e) {
            var c2 = e.type === "max" ? "c5" : "c2";
            L.pts.push('<circle class="pl-pt ' + c2 + '" cx="' + r2(sx(e.x)) + '" cy="' + r2(sy(e.y)) + '" r="5.5"/>');
            if (!o.cls.includes("nolabel")) L.labels.push(lbl(e.x, e.y, (e.type === "max" ? "max " : "min ") + "(" + C.fmtNice(e.x) + ", " + C.fmtNice(e.y) + ")", c2, -30, e.type === "max" ? -10 : 20));
          });
          return;
        case "roots":
          fn = f(it.f);
          C.findRoots(fn, view.x[0], view.x[1]).forEach(function (r) {
            L.pts.push('<circle class="pl-pt ' + colorOf(o, "c6") + '" cx="' + r2(sx(r)) + '" cy="' + r2(sy(0)) + '" r="5"/>');
            if (!o.cls.includes("nolabel")) L.labels.push(lbl(r, 0, C.fmtNice(r), colorOf(o, "c6"), 4, 16));
          });
          return;
        case "inflect":
          fn = f(it.f);
          C.findInflections(fn, view.x[0], view.x[1]).forEach(function (p) {
            L.pts.push('<circle class="pl-hole ' + colorOf(o, "c4") + '" cx="' + r2(sx(p.x)) + '" cy="' + r2(sy(p.y)) + '" r="5.5"/>');
            if (!o.cls.includes("nolabel")) L.labels.push(lbl(p.x, p.y, "inflection (" + C.fmtNice(p.x) + ", " + C.fmtNice(p.y) + ")", colorOf(o, "c4"), 8, 16));
          });
          return;
        case "taylor":
          a = it.at(env); var deg = Math.max(0, Math.round(it.n(env)));
          var co = C.taylorAst({ k: "call", f: it.f, d: 0, args: [{ k: "var", n: "x" }] }, { vars: V, funcs: funcs, consts: {}, param: "x", env: env }, a, deg + 1);
          var P = function (x) { var s = 0, t = 1; for (var j = 0; j < co.length; j++) { s += co[j] * t; t *= (x - a); } return s; };
          L.curves.push('<path class="pl-curve ' + styleCls(o, "c3 dash") + '" d="' + curvePath(P, -Infinity, Infinity) + '"/>');
          if (!o.cls.includes("noread")) reads.push("<span>T<sub>" + deg + "</sub>(x) about " + C.fmtNum(a) + " = <b>" + esc(seriesText(co, a)) + "</b></span>");
          return;
        case "seq":
          var n0 = Math.round(it.n0(env)), n1 = Math.round(it.n1(env));
          for (var q = n0; q <= n1; q++) {
            var e = {}; for (var kk in env) e[kk] = env[kk]; e.n = q;
            var v = it.e(e); if (!isFinite(v)) continue;
            L.pts.push('<circle class="pl-pt ' + colorOf(o, "c1") + '" cx="' + r2(sx(q)) + '" cy="' + r2(sy(clampY(v))) + '" r="3.6"/>');
          }
          return;
        case "curve":
          var t0 = it.t0(env), t1 = it.t1(env), d = "", pen = false;
          for (var z = 0; z <= 600; z++) {
            var tt = t0 + (t1 - t0) * z / 600, ee = {}; for (var k2 in env) ee[k2] = env[k2]; ee.t = tt;
            var px = it.x(ee), py = it.y(ee);
            if (!isFinite(px) || !isFinite(py)) { pen = false; continue; }
            d += (pen ? "L" : "M") + r2(sx(px)) + "," + r2(sy(clampY(py))); pen = true;
          }
          L.curves.push('<path class="pl-curve ' + styleCls(o, "c1") + '" d="' + d + '"/>');
          return;
        case "seg": case "arrow":
          var p = it.p.map(function (g2) { return g2(env); });
          col = colorOf(o, it.type === "arrow" ? "c5" : "c3");
          L.lines.push('<line class="pl-curve ' + styleCls(o, col) + '" x1="' + r2(sx(p[0])) + '" y1="' + r2(sy(p[1])) + '" x2="' + r2(sx(p[2])) + '" y2="' + r2(sy(p[3])) + '"' + (it.type === "arrow" ? ' marker-end="url(#arr-' + col + ')"' : "") + "/>");
          if (o.kv.label) L.labels.push(lbl((p[0] + p[2]) / 2, (p[1] + p[3]) / 2, o.kv.label, col));
          return;
        case "text":
          L.labels.push(lbl(it.x(env), it.y(env), o.kv.label || "", colorOf(o, ""), 0, 0));
          return;
        case "show":
          var val = it.e(env);
          reads.push("<span>" + (o.kv.label ? o.kv.label + " = " : "") + "<b>" + (o.cls.includes("nice") ? C.fmtNice(val) : C.fmtNum(val)) + "</b></span>");
          return;
        case "limit":
          fn = f(it.f); a = it.at(env);
          var rows = "", hs = [1e-1, 1e-2, 1e-3, 1e-4, 1e-5, 1e-6];
          hs.forEach(function (hh) { rows += "<tr><td>" + hh.toExponential(0).replace("e-", "e−") + "</td><td>" + C.fmtNum(a - hh) + "</td><td>" + fmtL(fn(a - hh)) + "</td><td>" + C.fmtNum(a + hh) + "</td><td>" + fmtL(fn(a + hh)) + "</td></tr>"; });
          limits.push('<table><thead><tr><th>h</th><th>x = a − h</th><th>f(x) (from left)</th><th>x = a + h</th><th>f(x) (from right)</th></tr></thead><tbody>' + rows +
            '<tr><td colspan="5" style="text-align:left">at x = a = ' + C.fmtNum(a) + ": f(a) = " + fmtL(fn(a)) + "</td></tr></tbody></table>");
          return;
      }
    }
    function fmtL(v) { return isFinite(v) ? v.toPrecision(10).replace(/\.?0+$/, "").replace("-", "−") : (isNaN(v) ? "undefined" : C.fmtNum(v)); }

    // hover crosshair
    if (hoverOn) {
      svg.addEventListener("pointermove", function (ev) {
        var r = svg.getBoundingClientRect(), x = view.x[0] + (ev.clientX - r.left) / r.width * (view.x[1] - view.x[0]);
        var ov = $(".pl-overlay", svg); if (!ov) return;
        var parts = ["x = " + C.fmtNum(x, 3)], g = '<line class="pl-cross" x1="' + r2(sx(x)) + '" y1="0" x2="' + r2(sx(x)) + '" y2="' + H + '"/>';
        fnOrder.filter(function (it) { return it.o.cls.indexOf("hide") < 0; }).slice(0, 4).forEach(function (it) {
          var y = it.F.fn(x, env);
          if (it.dom && (x < it.dom[0](env) || x > it.dom[1](env))) return;
          parts.push((it.name.indexOf("_y") === 0 ? "y" : it.name + "(x)") + " = " + (isFinite(y) ? C.fmtNum(y, 3) : "undefined"));
          if (isFinite(y)) g += '<circle class="pl-pt ' + colorOf(it.o, "c1") + '" cx="' + r2(sx(x)) + '" cy="' + r2(sy(clampY(y))) + '" r="3.5"/>';
        });
        ov.innerHTML = g; hover.textContent = parts.join("   ·   ");
      });
      svg.addEventListener("pointerleave", function () { var ov = $(".pl-overlay", svg); if (ov) ov.innerHTML = ""; });
    }
    // drag to pan (mouse / pen only, so touch still scrolls the page)
    var drag = null;
    svg.addEventListener("pointerdown", function (ev) { if (ev.pointerType === "touch") return; drag = { x: ev.clientX, y: ev.clientY, v: { x: view.x.slice(), y: view.y.slice() } }; svg.setPointerCapture(ev.pointerId); });
    svg.addEventListener("pointermove", function (ev) {
      if (!drag) return;
      var r = svg.getBoundingClientRect(), dx = (ev.clientX - drag.x) / r.width * (drag.v.x[1] - drag.v.x[0]), dy = (ev.clientY - drag.y) / r.height * (drag.v.y[1] - drag.v.y[0]);
      if (Math.abs(ev.clientX - drag.x) + Math.abs(ev.clientY - drag.y) < 3) return;
      view = { x: [drag.v.x[0] - dx, drag.v.x[1] - dx], y: [drag.v.y[0] + dy, drag.v.y[1] + dy] }; schedule();
    });
    svg.addEventListener("pointerup", function () { drag = null; });
    render();
  }
  function seriesText(co, a) {
    var s = "", v = a === 0 ? "x" : "(x " + (a < 0 ? "+ " + C.fmtNum(-a) : "− " + C.fmtNum(a)) + ")";
    var sup = "⁰¹²³⁴⁵⁶⁷⁸⁹";
    co.forEach(function (c, k) {
      if (Math.abs(c) < 1e-12) return;
      var t = C.fmtNice(Math.abs(c)), neg = c < 0;
      var pw = k === 0 ? "" : k === 1 ? v : v + String(k).split("").map(function (d) { return sup[+d]; }).join("");
      var coef = k > 0 && t === "1" ? "" : t + (k > 0 && /[/√π]/.test(t) ? "·" : "");
      s += (s ? (neg ? " − " : " + ") : (neg ? "−" : "")) + coef + pw;
    });
    return s || "0";
  }

  /* ================================================================
     2. MAT2D — 2×2 linear map lab
     ================================================================ */
  var M2_PRESETS = [
    ["Symmetric", "2,1;1,2"], ["Shear", "1,1;0,1"], ["Rotation 90°", "0,-1;1,0"], ["Rotation 30°", "0.866,-0.5;0.5,0.866"],
    ["Reflection y = x", "0,1;1,0"], ["Projection on x-axis", "1,0;0,0"], ["Scaling", "2,0;0,0.5"], ["Singular", "1,2;2,4"],
    ["Defective", "2,1;0,2"], ["Negative det", "1,2;3,1"], ["Identity", "1,0;0,1"]
  ];
  function setupMat2d(host) {
    var start = host.getAttribute("data-m") || "2,1;1,2";
    var body = widgetShell(host, host.getAttribute("data-title") || "2×2 linear map lab: what A does to the plane");
    var W = 440;
    body.innerHTML =
      '<div class="m2-grid"><div><svg class="pl" viewBox="0 0 ' + W + " " + W + '" role="img" aria-label="Image of the plane under A"></svg>' +
      '<div class="pl-ctrl"><label class="pl-slider"><span>test vector angle θ</span><input type="range" min="0" max="360" step="1" value="30" data-k="th"><b>30°</b></label>' +
      '<label class="pl-slider"><span>morph I → A</span><input type="range" min="0" max="1" step="0.01" value="1" data-k="t"><b>1</b></label></div>' +
      '<div class="legend"><span><i style="background:var(--c1)"></i>image of unit square</span><span><i style="background:var(--c5)"></i>Ae₁</span><span><i style="background:var(--c2)"></i>Ae₂</span><span><i style="background:var(--c6)"></i>v</span><span><i style="background:var(--c3)"></i>Av</span><span><i style="background:var(--c4)"></i>eigen-directions</span></div></div>' +
      '<div><div class="w-row"><div class="w-field">Matrix A<div class="m2-in"><input type="text" data-i="0"><input type="text" data-i="1"><input type="text" data-i="2"><input type="text" data-i="3"></div></div></div>' +
      '<div class="m2-presets"></div><div class="m2-facts"></div></div></div>';
    var svg = $("svg", body), facts = $(".m2-facts", body), ins = $$(".m2-in input", body), pre = $(".m2-presets", body);
    var th = $('input[data-k="th"]', body), tm = $('input[data-k="t"]', body);
    M2_PRESETS.forEach(function (p) { var b = el("button", { type: "button" }, p[0]); b.addEventListener("click", function () { load(p[1]); }); pre.appendChild(b); });
    function load(s) { var v = s.split(/[;,]/); ins.forEach(function (inp, i) { inp.value = v[i].trim(); }); update(); }
    ins.forEach(function (inp) { inp.addEventListener("input", update); });
    th.addEventListener("input", function () { th.nextElementSibling.textContent = th.value + "°"; update(); });
    tm.addEventListener("input", function () { tm.nextElementSibling.textContent = tm.value; update(); });
    function r2(v) { return Math.round(v * 100) / 100; }
    function update() {
      var A;
      try { A = ins.map(function (i) { return C.Frac.parse(i.value || "0"); }); } catch (e) { facts.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; return; }
      var a = A.map(function (x) { return x.toNumber(); }), t = parseFloat(tm.value);
      var m = [(1 - t) + t * a[0], t * a[1], t * a[2], (1 - t) + t * a[3]];
      var corners = [[1, 0], [0, 1], [1, 1], [-1, 1]].map(function (p) { return [m[0] * p[0] + m[1] * p[1], m[2] * p[0] + m[3] * p[1]]; });
      var R = 3; corners.forEach(function (p) { R = Math.max(R, Math.abs(p[0]) * 1.25, Math.abs(p[1]) * 1.25); }); R = Math.min(Math.ceil(R), 12);
      var S = W / (2 * R);
      function X(x) { return r2(W / 2 + x * S); } function Y(y) { return r2(W / 2 - y * S); }
      function map(p) { return [m[0] * p[0] + m[1] * p[1], m[2] * p[0] + m[3] * p[1]]; }
      var o = [];
      for (var i = -R; i <= R; i++) {
        o.push('<line class="pl-grid" x1="' + X(i) + '" y1="0" x2="' + X(i) + '" y2="' + W + '"/><line class="pl-grid" x1="0" y1="' + Y(i) + '" x2="' + W + '" y2="' + Y(i) + '"/>');
      }
      var G = Math.max(R * 2, 6);
      for (var k = -G; k <= G; k++) {
        var p1 = map([k, -G]), p2 = map([k, G]), q1 = map([-G, k]), q2 = map([G, k]);
        o.push('<line class="pl-curve thin c1" style="opacity:.35" x1="' + X(p1[0]) + '" y1="' + Y(p1[1]) + '" x2="' + X(p2[0]) + '" y2="' + Y(p2[1]) + '"/>');
        o.push('<line class="pl-curve thin c1" style="opacity:.35" x1="' + X(q1[0]) + '" y1="' + Y(q1[1]) + '" x2="' + X(q2[0]) + '" y2="' + Y(q2[1]) + '"/>');
      }
      o.push('<line class="pl-axis" x1="0" y1="' + Y(0) + '" x2="' + W + '" y2="' + Y(0) + '"/><line class="pl-axis" x1="' + X(0) + '" y1="0" x2="' + X(0) + '" y2="' + W + '"/>');
      for (var j = -R; j < R; j++) if (j) o.push('<text class="pl-tick" x="' + (X(j) + 2) + '" y="' + (Y(0) + 12) + '">' + j + "</text>");
      o.push('<path class="pl-curve thin muted dash" d="M' + X(0) + "," + Y(0) + "L" + X(1) + "," + Y(0) + "L" + X(1) + "," + Y(1) + "L" + X(0) + "," + Y(1) + 'Z"/>');
      var e1 = map([1, 0]), e2 = map([0, 1]), e12 = map([1, 1]);
      o.push('<path class="pl-area c1" style="opacity:.3" d="M' + X(0) + "," + Y(0) + "L" + X(e1[0]) + "," + Y(e1[1]) + "L" + X(e12[0]) + "," + Y(e12[1]) + "L" + X(e2[0]) + "," + Y(e2[1]) + 'Z"/>');
      // unit circle image (ellipse)
      var d = ""; for (var s = 0; s <= 120; s++) { var ang = 2 * Math.PI * s / 120, pp = map([Math.cos(ang), Math.sin(ang)]); d += (s ? "L" : "M") + X(pp[0]) + "," + Y(pp[1]); }
      o.push('<path class="pl-curve thin c4 dot" d="' + d + '"/>');
      // eigen-directions (of the morphed matrix)
      var tr = m[0] + m[3], dt = m[0] * m[3] - m[1] * m[2], disc = tr * tr - 4 * dt, eig = [];
      if (disc >= -1e-12) {
        var sq = Math.sqrt(Math.max(0, disc));
        [(tr + sq) / 2, (tr - sq) / 2].forEach(function (l, idx) {
          if (idx === 1 && sq < 1e-9) return;
          var v = Math.abs(m[1]) > 1e-9 ? [m[1], l - m[0]] : Math.abs(m[2]) > 1e-9 ? [l - m[3], m[2]] : (idx === 0 ? (Math.abs(m[0] - l) < 1e-9 ? [1, 0] : [0, 1]) : (Math.abs(m[3] - l) < 1e-9 ? [0, 1] : [1, 0]));
          var n = Math.hypot(v[0], v[1]); v = [v[0] / n, v[1] / n]; eig.push({ l: l, v: v });
        });
        if (sq < 1e-9 && Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9) eig = [{ l: tr / 2, v: null }];
        eig.forEach(function (e) {
          if (!e.v) return;
          o.push('<line class="pl-curve thin c4 dash" x1="' + X(-R * 2 * e.v[0]) + '" y1="' + Y(-R * 2 * e.v[1]) + '" x2="' + X(R * 2 * e.v[0]) + '" y2="' + Y(R * 2 * e.v[1]) + '"/>');
          o.push('<text class="pl-lbl c4" x="' + (X(e.v[0] * R * 0.8) + 4) + '" y="' + (Y(e.v[1] * R * 0.8) - 4) + '">λ = ' + C.fmtNum(e.l, 3) + "</text>");
        });
      }
      function arrow(p, cls, label) {
        o.push('<line class="pl-curve ' + cls + '" x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(p[0]) + '" y2="' + Y(p[1]) + '" marker-end="url(#arr-' + cls + ')"/>');
        if (label) o.push('<text class="pl-lbl ' + cls + '" x="' + (X(p[0]) + 5) + '" y="' + (Y(p[1]) - 5) + '">' + label + "</text>");
      }
      arrow(e1, "c5", "Ae₁"); arrow(e2, "c2", "Ae₂");
      var tha = parseFloat(th.value) * Math.PI / 180, v = [Math.cos(tha), Math.sin(tha)], Av = map(v);
      arrow(v, "c6", "v"); arrow(Av, "c3", "Av");
      var cross = v[0] * Av[1] - v[1] * Av[0], par = Math.abs(cross) < 0.02 * Math.max(1e-9, Math.hypot(Av[0], Av[1]));
      svg.innerHTML = o.join("");

      // facts (exact for the input matrix A)
      var Mx = [[A[0], A[1]], [A[2], A[3]]], det = C.det(Mx), trc = A[0].add(A[3]);
      var ev = C.eigen(Mx), rk = C.rank(Mx);
      var ATA = C.mmul(C.transpose(Mx), Mx), A2 = C.mmul(Mx, Mx);
      function isI(Q) { return Q[0][0].eq(C.ONE) && Q[1][1].eq(C.ONE) && Q[0][1].isZero() && Q[1][0].isZero(); }
      function isZ(Q) { return Q.every(function (r) { return r.every(function (x) { return x.isZero(); }); }); }
      function same(P, Q) { return P.every(function (r, i) { return r.every(function (x, j) { return x.eq(Q[i][j]); }); }); }
      var orth = Math.abs(ATA[0][0].toNumber() - 1) < 2e-3 && Math.abs(ATA[1][1].toNumber() - 1) < 2e-3 && Math.abs(ATA[0][1].toNumber()) < 2e-3;
      var diagz = ev.values.every(function (x) { return x.root.im || x.gm === null || x.gm === x.am; });
      var real = ev.values.every(function (x) { return !x.root.im; });
      var flags = [["singular", det.isZero()], ["symmetric", A[1].eq(A[2])], ["skew-symmetric", A[0].isZero() && A[3].isZero() && A[1].eq(A[2].neg())],
        ["orthogonal", orth], ["idempotent", same(A2, Mx)], ["nilpotent", isZ(A2)], ["involutory", isI(A2)],
        ["diagonalisable (ℝ)", real && diagz], ["real eigenvalues", real]];
      var evText = ev.values.map(function (x) {
        var vec = x.vectors.length ? " → v = " + x.vectors.map(function (vv) { return "(" + vv.map(function (z) { return C.isFrac(z) ? minus(z.toString()) : C.fmtNum(z, 3); }).join(", ") + ")"; }).join(", ") : "";
        return "λ = " + minus(x.root.text) + (x.am > 1 ? " (AM " + x.am + ", GM " + (x.gm == null ? "?" : x.gm) + ")" : "") + vec;
      }).join("<br>");
      facts.innerHTML =
        '<div class="row"><b>det A (area factor)</b><span>' + minus(det.toString()) + "</span></div>" +
        '<div class="row"><b>trace A</b><span>' + minus(trc.toString()) + "</span></div>" +
        '<div class="row"><b>rank</b><span>' + rk + "</span></div>" +
        '<div class="row"><b>char. eqn</b><span>' + polyText(ev.charPoly) + " = 0</span></div>" +
        '<div class="row"><b>discriminant tr² − 4det</b><span>' + minus(trc.mul(trc).sub(det.mul(4)).toString()) + "</span></div>" +
        '<div style="margin:6px 0">' + evText + "</div>" +
        '<div>' + flags.map(function (f) { return '<span class="m2-flag' + (f[1] ? " on" : "") + '">' + f[0] + "</span>"; }).join("") + "</div>" +
        '<div class="w-note">' + (par ? '<span class="m2-eig-hit">v and Av are parallel: v is an eigenvector of the current map.</span>' : "Turn θ until Av lines up with v: that direction is an eigenvector.") +
        (t < 1 ? " Morph at t = " + t + ": det = " + C.fmtNum(m[0] * m[3] - m[1] * m[2], 3) + "." : "") +
        " Orientation " + (det.sign() < 0 ? "reversed (det &lt; 0)." : det.isZero() ? "lost: the plane collapses onto a line or a point." : "kept (det &gt; 0).") + "</div>";
    }
    load(start);
  }

  /* ================================================================
     3. MATCALC — exact matrix calculator
     ================================================================ */
  function detStepsHtml(A) {
    var n = A.length;
    if (n === 1) return "det = " + fmtEntry(A[0][0]);
    if (n === 2) return "det = (" + fmtEntry(A[0][0]) + ")(" + fmtEntry(A[1][1]) + ") − (" + fmtEntry(A[0][1]) + ")(" + fmtEntry(A[1][0]) + ") = <b>" + fmtEntry(C.det(A)) + "</b>";
    if (n === 3) {
      var parts = [], vals = [];
      for (var j = 0; j < 3; j++) {
        var mnr = C.minorMatrix(A, 0, j), md = C.det(mnr);
        parts.push((j === 1 ? "− " : j ? "+ " : "") + "(" + fmtEntry(A[0][j]) + ")·" + htmlMatrix(mnr, { det: true }));
        vals.push((j === 1 ? "− " : j ? "+ " : "") + "(" + fmtEntry(A[0][j]) + ")(" + fmtEntry(md) + ")");
      }
      return '<div class="mtx-eq">det = ' + parts.join(" ") + '</div><div class="mtx-eq">= ' + vals.join(" ") + " = <b>" + fmtEntry(C.det(A)) + "</b></div>" +
        '<div class="w-note">Cofactor expansion along row 1: signs + − + (checkerboard (−1)^(i+j)).</div>';
    }
    var R = C.rrefSteps(A, { mode: "ref" }), swaps = R.steps.filter(function (s) { return s.op === "swap"; }).length;
    return "Row-reduce to triangular form (" + R.steps.length + " operations, " + swaps + " row swap" + (swaps === 1 ? "" : "s") + "): " + htmlMatrix(R.M) +
      "<br>det = (−1)<sup>" + swaps + "</sup> × product of diagonal = <b>" + fmtEntry(C.det(A)) + "</b>";
  }
  function eigenHtml(A) {
    var ev = C.eigen(A), n = A.length, tr = C.trace(A), d = C.det(A);
    var h = '<div class="mc-line">Characteristic polynomial det(λI − A) = <b>' + polyText(ev.charPoly) + "</b></div>";
    h += '<div class="mc-line">' + tex(polyTex(ev.charPoly) + " = 0") + "</div>";
    h += '<table class="mini-tbl"><thead><tr><th>λ</th><th>≈</th><th>AM</th><th>GM</th><th>eigenvector basis</th></tr></thead><tbody>';
    var sumOK = 0, prodRe = 1, prodIm = 0, allDiag = true;
    ev.values.forEach(function (x) {
      for (var k = 0; k < x.am; k++) { var re = prodRe * x.root.re - prodIm * x.root.im, im = prodRe * x.root.im + prodIm * x.root.re; prodRe = re; prodIm = im; sumOK += x.root.re * 1; }
      if (x.gm !== null && x.gm < x.am) allDiag = false;
      h += "<tr><td>" + minus(x.root.text) + "</td><td>" + C.fmtComplex(x.root.re, x.root.im) + "</td><td>" + x.am + "</td><td>" + (x.gm == null ? (x.root.im ? "—" : "?") : x.gm) + "</td><td>" +
        (x.vectors.length ? x.vectors.map(function (v) { return "(" + v.map(function (z) { return C.isFrac(z) ? minus(z.toString()) : C.fmtNum(z, 4); }).join(", ") + ")"; }).join("<br>") : (x.root.im ? "complex" : "")) + "</td></tr>";
    });
    h += "</tbody></table>";
    var sum = ev.values.reduce(function (s, x) { return s + x.am * x.root.re; }, 0);
    h += '<div class="mc-line">Check: Σλ = ' + C.fmtNum(sum) + " = trace " + minus(tr.toString()) + " ✓ · Πλ = " + C.fmtNum(prodRe) + " = det " + minus(d.toString()) + " ✓</div>";
    var real = ev.values.every(function (x) { return !x.root.im; });
    h += '<div class="verdict-box ' + (allDiag ? "ok" : "warn") + '">' + (allDiag ? (real ? "Diagonalisable over ℝ: A = PDP⁻¹ with the eigenvectors as columns of P." : "Diagonalisable over ℂ (distinct complex eigenvalues); not over ℝ.") : "Not diagonalisable: some eigenvalue has GM &lt; AM (defective).") + "</div>";
    return h;
  }
  function setupMatcalc(host) {
    var m0 = host.getAttribute("data-m") || "1,2;3,4", b0 = host.getAttribute("data-b");
    var ops = (host.getAttribute("data-ops") || "det,rank,inv,adj,tr,T,rref,pow,eig,lu" + (b0 ? ",ab" : "")).split(",").map(function (s) { return s.trim(); });
    var body = widgetShell(host, host.getAttribute("data-title") || "Matrix calculator (exact fractions)");
    var NAMES = { det: "det A", rank: "rank", inv: "A⁻¹", adj: "adj A", tr: "trace", T: "Aᵀ", rref: "RREF", pow: "Aᵏ", eig: "eigen", lu: "LU (Doolittle)", ab: "A+B, AB, BA" };
    body.innerHTML = '<div class="mc-top"><div class="w-field">Matrix A (one row per line; entries separated by spaces or commas; fractions like 3/4 ok)<textarea spellcheck="false" data-k="A"></textarea></div>' +
      (b0 != null ? '<div class="w-field">Matrix B<textarea spellcheck="false" data-k="B"></textarea></div>' : "") + "</div>" +
      '<div class="mc-btns">' + ops.map(function (o) { return '<button class="btn ghost" type="button" data-op="' + o + '">' + NAMES[o] + "</button>"; }).join("") +
      (ops.indexOf("pow") >= 0 ? '<label class="w-field" style="flex-direction:row;align-items:center;gap:6px">k = <input type="number" value="2" style="width:64px" data-k="k"></label>' : "") + '</div><div class="mc-out"></div>';
    var taA = $('textarea[data-k="A"]', body), taB = $('textarea[data-k="B"]', body), out = $(".mc-out", body), kIn = $('input[data-k="k"]', body);
    taA.value = m0.split(";").map(function (r) { return r.split(",").map(function (x) { return x.trim(); }).join("  "); }).join("\n");
    if (taB) taB.value = b0.split(";").map(function (r) { return r.split(",").map(function (x) { return x.trim(); }).join("  "); }).join("\n");
    var current = host.getAttribute("data-show") || ops[0];
    function run(op) {
      current = op;
      $$(".mc-btns .btn", body).forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-op") === op); b.classList.toggle("ghost", b.getAttribute("data-op") !== op); });
      var A, B, h = "";
      try {
        A = C.parseMatrix(taA.value);
        if (taB) B = C.parseMatrix(taB.value);
        var n = A.length, sq = n === A[0].length;
        h += '<div class="mtx-eq"><span class="mtx-label">A =</span>' + htmlMatrix(A) + (B ? '<span class="mtx-label">B =</span>' + htmlMatrix(B) : "") + '<span class="mtx-label">(' + n + "×" + A[0].length + ")</span></div>";
        switch (op) {
          case "det": h += detStepsHtml(A); break;
          case "rank":
            var R = C.rrefSteps(A, { mode: "ref" });
            h += '<div class="mc-line">Echelon form ' + htmlMatrix(R.M, {}) + "</div><div class=\"mc-line\">Pivots (non-zero rows) = <b>rank " + R.rank + "</b> · nullity = n − rank = " + (A[0].length - R.rank) + "</div>"; break;
          case "inv":
            if (!sq) throw new Error("inverse needs a square matrix");
            var I = C.inverse(A);
            h += I ? '<div class="mtx-eq"><span class="mtx-label">A⁻¹ =</span>' + htmlMatrix(I) + '</div><div class="w-note">det A = ' + fmtEntry(C.det(A)) + "; A⁻¹ = adj(A)/det(A). Check: A·A⁻¹ = I.</div>" : '<div class="verdict-box bad">det A = 0: A is singular, no inverse.</div>'; break;
          case "adj":
            if (!sq) throw new Error("adjoint needs a square matrix");
            h += '<div class="mtx-eq"><span class="mtx-label">cofactors =</span>' + htmlMatrix(C.cofactorMatrix(A)) + '<span class="mtx-label">adj A = (cofactors)ᵀ =</span>' + htmlMatrix(C.adjugate(A)) + "</div>" +
              '<div class="w-note">A·adj A = det(A)·I = ' + fmtEntry(C.det(A)) + "·I · |adj A| = |A|ⁿ⁻¹ = " + fmtEntry(C.det(C.adjugate(A))) + "</div>"; break;
          case "tr": if (!sq) throw new Error("trace needs a square matrix"); h += "trace A = sum of diagonal = <b>" + fmtEntry(C.trace(A)) + "</b>"; break;
          case "T": h += '<div class="mtx-eq"><span class="mtx-label">Aᵀ =</span>' + htmlMatrix(C.transpose(A)) + "</div>"; break;
          case "rref":
            var RR = C.rrefSteps(A, { mode: "rref" });
            h += '<div class="mtx-eq"><span class="mtx-label">RREF =</span>' + htmlMatrix(RR.M) + "</div><div class=\"mc-line\">Operations: " + (RR.steps.map(function (s) { return '<span class="mc-op">' + esc(s.text) + "</span>"; }).join(" → ") || "none") + "</div>"; break;
          case "pow":
            var k = parseInt(kIn.value, 10) || 0;
            h += '<div class="mtx-eq"><span class="mtx-label">A<sup>' + k + "</sup> =</span>" + htmlMatrix(C.mpow(A, k)) + "</div>"; break;
          case "eig": if (!sq) throw new Error("eigenvalues need a square matrix"); h += eigenHtml(A); break;
          case "lu":
            var LU = C.luDoolittle(A);
            h += LU.fail ? '<div class="verdict-box bad">' + esc(LU.fail) + "</div>" : '<div class="mtx-eq"><span class="mtx-label">L =</span>' + htmlMatrix(LU.L) + '<span class="mtx-label">U =</span>' + htmlMatrix(LU.U) + "</div>"; break;
          case "ab":
            if (!B) throw new Error("no matrix B");
            if (A.length === B.length && A[0].length === B[0].length) h += '<div class="mtx-eq"><span class="mtx-label">A + B =</span>' + htmlMatrix(C.madd(A, B)) + "</div>";
            try { var AB = C.mmul(A, B); h += '<div class="mtx-eq"><span class="mtx-label">AB =</span>' + htmlMatrix(AB) + (AB.length === AB[0].length ? '<span class="mtx-label">tr(AB) = ' + fmtEntry(C.trace(AB)) + "</span>" : "") + "</div>"; } catch (e) { h += '<div class="mc-line">AB: ' + esc(e.message) + "</div>"; }
            try { var BA = C.mmul(B, A); h += '<div class="mtx-eq"><span class="mtx-label">BA =</span>' + htmlMatrix(BA) + (BA.length === BA[0].length ? '<span class="mtx-label">tr(BA) = ' + fmtEntry(C.trace(BA)) + "</span>" : "") + "</div>"; } catch (e) { h += '<div class="mc-line">BA: ' + esc(e.message) + "</div>"; }
            break;
        }
      } catch (e) { h += '<div class="w-err">' + esc(e.message) + "</div>"; }
      out.innerHTML = h; typeset(out);
    }
    body.addEventListener("click", function (e) { var op = e.target.getAttribute && e.target.getAttribute("data-op"); if (op) run(op); });
    [taA, taB, kIn].forEach(function (x) { if (x) x.addEventListener("change", function () { run(current); }); });
    run(current);
  }

  /* ================================================================
     4. RREF LAB — Gaussian / Gauss–Jordan stepper with verdict
     ================================================================ */
  function setupRref(host) {
    var m0 = host.getAttribute("data-m") || "1,1,1,6;1,2,3,14;1,4,9,36";
    var aug = parseInt(host.getAttribute("data-aug") || "0", 10);
    var mode = host.getAttribute("data-mode") || "rref";
    var body = widgetShell(host, host.getAttribute("data-title") || (aug ? "Row-reduction lab: solve Ax = b step by step" : "Row-reduction lab"));
    body.innerHTML = '<div class="mc-top"><div class="w-field">' + (aug ? "Augmented matrix [A | b] (last " + aug + " column" + (aug > 1 ? "s" : "") + " = right-hand side)" : "Matrix") +
      '<textarea spellcheck="false"></textarea></div><div class="w-field">Method<select data-k="mode"><option value="ref">Gaussian elimination (echelon form)</option><option value="rref">Gauss–Jordan (reduced echelon form)</option></select>' +
      '<label style="font-weight:500;margin-top:6px"><input type="checkbox" data-k="pp"> partial pivoting</label><button class="btn" type="button" data-k="go" style="margin-top:8px">Reduce</button></div></div>' +
      '<div class="step-nav"><button class="btn ghost sm" type="button" data-k="first">⏮</button><button class="btn ghost sm" type="button" data-k="prev">◀ Prev</button><button class="btn sm" type="button" data-k="next">Next ▶</button><button class="btn ghost sm" type="button" data-k="last">⏭</button><span class="pos"></span>' +
      '<label class="pos"><input type="checkbox" data-k="all"> show all steps</label></div><div class="mc-out"></div><div class="rr-verdict"></div>';
    var ta = $("textarea", body), sel = $('select[data-k="mode"]', body), pp = $('input[data-k="pp"]', body), out = $(".mc-out", body), pos = $(".step-nav .pos", body), allBox = $('input[data-k="all"]', body), verdict = $(".rr-verdict", body);
    ta.value = m0.split(";").map(function (r) { return r.split(",").map(function (x) { return x.trim(); }).join("  "); }).join("\n");
    sel.value = mode;
    var A, R, idx = 0;
    function compute() {
      try {
        A = C.parseMatrix(ta.value);
        R = C.rrefSteps(A, { mode: sel.value, pivoting: pp.checked ? "partial" : "first" });
        idx = 0; show(); verdictHtml();
      } catch (e) { out.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; verdict.innerHTML = ""; }
    }
    function stepHtml(k) {
      if (k === 0) return '<div class="mc-line"><span class="mc-op">Start</span></div>' + htmlMatrix(A, { aug: aug });
      var s = R.steps[k - 1];
      var o = { aug: aug, piv: s.piv };
      if (s.op === "add") { o.rowHl = s.i; o.rowSrc = s.j; } else o.rowHl = s.i;
      return '<div class="mc-line"><span class="mc-op">' + esc(s.text) + '</span> <span class="mc-why">' + esc(s.why) + "</span></div>" + htmlMatrix(s.M, o);
    }
    function show() {
      var total = R.steps.length;
      if (allBox.checked) {
        out.innerHTML = '<ol class="mc-steps">' + Array.from({ length: total + 1 }, function (_, k) { return "<li><div>" + stepHtml(k) + "</div></li>"; }).join("") + "</ol>";
        pos.textContent = total + " operation" + (total === 1 ? "" : "s");
      } else {
        out.innerHTML = stepHtml(idx);
        pos.textContent = "step " + idx + " of " + total;
      }
    }
    function verdictHtml() {
      var n = A[0].length - aug, M = R.M;
      var pivA = R.pivots.filter(function (p) { return p[1] < n; }).length, pivAll = R.pivots.length;
      var h = '<div class="mc-line">Pivot columns: ' + (R.pivots.map(function (p) { return "c" + (p[1] + 1); }).join(", ") || "none") + "</div>";
      if (!aug) { verdict.innerHTML = h + '<div class="verdict-box">rank = <b>' + pivAll + "</b>, nullity = " + (A[0].length - pivAll) + " (rank–nullity: " + pivAll + " + " + (A[0].length - pivAll) + " = " + A[0].length + " columns)</div>"; return; }
      h += '<div class="mc-line">rank(A) = <b>' + pivA + "</b>, rank([A | b]) = <b>" + pivAll + "</b>, unknowns n = " + n + "</div>";
      if (pivAll > pivA) { verdict.innerHTML = h + '<div class="verdict-box bad">rank(A) &lt; rank([A | b]): a row reads 0 = non-zero, so the system is <b>inconsistent: no solution</b>.</div>'; return; }
      if (aug > 1) { verdict.innerHTML = h + '<div class="verdict-box ok">Consistent for every right-hand side shown.</div>'; return; }
      var RR = sel.value === "rref" ? M : C.rrefSteps(A, { mode: "rref" }).M;
      var piv = C.rrefSteps(A, { mode: "rref" }).pivots, pc = piv.map(function (p) { return p[1]; });
      var free = []; for (var j = 0; j < n; j++) if (pc.indexOf(j) < 0) free.push(j);
      if (!free.length) {
        var sol = new Array(n); piv.forEach(function (p) { sol[p[1]] = RR[p[0]][n]; });
        verdict.innerHTML = h + '<div class="verdict-box ok">rank(A) = rank([A | b]) = n: <b>unique solution</b> x = (' + sol.map(fmtEntry).join(", ") + ").</div>";
      } else {
        var names = free.map(function (f, i) { return free.length === 1 ? "t" : "t" + (i + 1); });
        var lines = [];
        for (var j2 = 0; j2 < n; j2++) {
          var fi = free.indexOf(j2);
          if (fi >= 0) { lines.push("x" + (j2 + 1) + " = " + names[fi]); continue; }
          var row = piv.find(function (p) { return p[1] === j2; })[0], s = RR[row][n].isZero() ? "" : fmtEntry(RR[row][n]);
          free.forEach(function (f, i) {
            var c = RR[row][f]; if (c.isZero()) return;
            var neg = c.neg(), mag = (neg.abs().eq(C.ONE) ? "" : fmtEntry(neg.abs())) + names[i];
            s += s ? (neg.sign() < 0 ? " − " : " + ") + mag : (neg.sign() < 0 ? "−" : "") + mag;
          });
          lines.push("x" + (j2 + 1) + " = " + (s || "0"));
        }
        verdict.innerHTML = h + '<div class="verdict-box warn">rank(A) = rank([A | b]) = ' + pivA + " &lt; n = " + n + ": <b>infinitely many solutions</b> with " + free.length + " free parameter" + (free.length > 1 ? "s" : "") + ":<br>" + lines.join("<br>") + "</div>";
      }
    }
    body.addEventListener("click", function (e) {
      var k = e.target.getAttribute && e.target.getAttribute("data-k"); if (!k || !R) { if (k === "go") compute(); return; }
      var total = R.steps.length;
      if (k === "go") compute();
      else if (k === "next") { idx = Math.min(total, idx + 1); show(); }
      else if (k === "prev") { idx = Math.max(0, idx - 1); show(); }
      else if (k === "first") { idx = 0; show(); }
      else if (k === "last") { idx = total; show(); }
    });
    [sel, pp].forEach(function (x) { x.addEventListener("change", compute); });
    allBox.addEventListener("change", function () { if (R) show(); });
    compute();
  }

  /* ================================================================
     5. LU LAB
     ================================================================ */
  function setupLu(host) {
    var m0 = host.getAttribute("data-m") || "2,2;4,9", b0 = host.getAttribute("data-b") || "";
    var method = host.getAttribute("data-method") || "doolittle";
    var body = widgetShell(host, host.getAttribute("data-title") || "LU decomposition lab");
    body.innerHTML = '<div class="mc-top"><div class="w-field">Matrix A<textarea spellcheck="false"></textarea></div><div class="w-field">Method<select>' +
      '<option value="doolittle">Doolittle (L has 1s on the diagonal)</option><option value="crout">Crout (U has 1s on the diagonal)</option>' +
      '<option value="cholesky">Cholesky (A = LLᵀ, A symmetric positive definite)</option><option value="pivot">PA = LU (partial pivoting)</option></select>' +
      '<span style="margin-top:6px">Right-hand side b (optional, comma separated)</span><input type="text" data-k="b"><button class="btn" type="button" style="margin-top:8px">Decompose</button></div></div><div class="mc-out"></div>';
    var ta = $("textarea", body), sel = $("select", body), bIn = $('input[data-k="b"]', body), out = $(".mc-out", body);
    ta.value = m0.split(";").map(function (r) { return r.split(",").map(function (x) { return x.trim(); }).join("  "); }).join("\n");
    sel.value = method; bIn.value = b0;
    function n2(x) { return C.isFrac(x) ? minus(x.toString()) : C.fmtNum(x, 4); }
    function run() {
      var h = "";
      try {
        var A = C.parseMatrix(ta.value), m = sel.value, res;
        h += '<div class="mtx-eq"><span class="mtx-label">A =</span>' + htmlMatrix(A) + "</div>";
        if (m === "pivot") {
          res = C.luPivot(A);
          h += '<div class="lu-calc">' + res.log.map(function (l) { return "• " + esc(l.text); }).join("<br>") + "</div>";
          h += '<div class="mtx-eq"><span class="mtx-label">P =</span>' + htmlMatrix(res.P) + '<span class="mtx-label">L =</span>' + htmlMatrix(res.L) + '<span class="mtx-label">U =</span>' + htmlMatrix(res.U) + "</div>";
          h += '<div class="w-note">Check: PA = LU. det A = (sign of P) × Π uᵢᵢ.</div>';
        } else {
          res = m === "doolittle" ? C.luDoolittle(A) : m === "crout" ? C.luCrout(A) : C.cholesky(A);
          if (res.log) h += '<div class="lu-calc">' + res.log.map(function (l) { return '<span class="e">' + l.name + "</span> = " + esc(l.formula) + " = <b>" + n2(l.value) + "</b>"; }).join("<br>") + "</div>";
          if (res.fail) { out.innerHTML = h + '<div class="verdict-box bad">' + esc(res.fail) + "</div>"; return; }
          var Lm = res.L.map(function (r) { return r.map(function (x) { return C.isFrac(x) ? x : x; }); });
          h += '<div class="mtx-eq"><span class="mtx-label">L =</span>' + htmlMatrix(Lm) + '<span class="mtx-label">' + (m === "cholesky" ? "Lᵀ" : "U") + " =</span>" + htmlMatrix(res.U) + "</div>";
          var diagU = res.U.map(function (r, i) { return r[i]; }), diagL = res.L.map(function (r, i) { return r[i]; });
          if (m !== "cholesky") h += '<div class="w-note">det A = det L · det U = ' + (m === "doolittle" ? "Π uᵢᵢ = " + diagU.map(n2).join(" × ") : "Π lᵢᵢ = " + diagL.map(n2).join(" × ")) + " = " + n2(C.det(A)) + "</div>";
        }
        var bs = bIn.value.trim();
        if (bs) {
          var b = bs.split(/[,\s]+/).map(C.Frac.parse);
          if (b.length !== A.length) throw new Error("b must have " + A.length + " entries");
          var Lx = res.L, Ux = res.U, bb = b;
          if (m === "pivot") bb = C.mmul(res.P, b.map(function (x) { return [x]; })).map(function (r) { return r[0]; });
          var fs = C.forwardSub(Lx, bb), bk = C.backSub(Ux, fs.y);
          h += '<div class="mc-k">Solve Ly = ' + (m === "pivot" ? "Pb" : "b") + " (forward substitution)</div><div class=\"lu-calc\">" + fs.log.map(function (l) { return '<span class="e">' + l.name + "</span> = " + esc(l.formula) + " = <b>" + n2(l.value) + "</b>"; }).join("<br>") + "</div>";
          h += '<div class="mc-k">Solve Ux = y (back substitution, bottom row first)</div><div class="lu-calc">' + bk.log.map(function (l) { return '<span class="e">' + l.name + "</span> = " + esc(l.formula) + " = <b>" + n2(l.value) + "</b>"; }).join("<br>") + "</div>";
          h += '<div class="verdict-box ok">x = (' + bk.x.map(n2).join(", ") + ")</div>";
        }
      } catch (e) { h += '<div class="w-err">' + esc(e.message) + "</div>"; }
      out.innerHTML = h;
    }
    $("button", body).addEventListener("click", run);
    sel.addEventListener("change", run);
    run();
  }

  /* ================================================================
     6. SERIES LAB — Taylor / Laurent expansion and the limit it gives
     ================================================================ */
  function setupSeries(host) {
    var f0 = host.getAttribute("data-f") || "sin(x)/x", a0 = host.getAttribute("data-a") || "0", n0 = host.getAttribute("data-n") || "6";
    var body = widgetShell(host, host.getAttribute("data-title") || "Series lab: expand f(x) about x = a");
    body.innerHTML = '<div class="w-row"><label class="w-field" style="flex:1">f(x)<input type="text" data-k="f" style="width:100%"></label><label class="w-field">a<input type="text" data-k="a" style="width:80px"></label>' +
      '<label class="w-field">terms<input type="number" data-k="n" min="1" max="14" style="width:70px"></label><button class="btn" type="button">Expand</button></div>' +
      '<div class="w-note">Write ^ for powers, * or nothing for products (2x, x(x−1)), functions sin, cos, tan, exp, ln, sqrt, asin, atan, sinh … Examples: (1-cos(x))/x^2, (1+x)^(1/x), 1/x - 1/sin(x), (x^4-81)/(2x^2-5x-3) at 3.</div>' +
      '<div class="sl-terms"></div><div class="sl-out"></div>';
    var fi = $('input[data-k="f"]', body), ai = $('input[data-k="a"]', body), ni = $('input[data-k="n"]', body), terms = $(".sl-terms", body), outp = $(".sl-out", body);
    fi.value = f0; ai.value = a0; ni.value = n0;
    function texNum(c) {
      var r = C.ratApprox(c, 100000, 1e-12);
      if (r) return r[1] === 1 ? String(r[0]) : (r[0] < 0 ? "-" : "") + "\\tfrac{" + Math.abs(r[0]) + "}{" + r[1] + "}";
      var nice = C.fmtNice(c).replace(/−/g, "-");
      var m = /^(-?)(\d*)(π|e)(?:\/(\d+))?$/.exec(nice);
      if (m) { var sym = m[3] === "π" ? "\\pi" : "e"; return m[1] + (m[4] ? "\\tfrac{" + (m[2] || "1") + "}{" + m[4] + "}" : m[2]) + sym; }
      if (/√/.test(nice)) return nice.replace(/√(\d+)/, "\\sqrt{$1}").replace(/\/(\d+)$/, "/$1");
      if (/^ln /.test(nice)) return "\\ln " + nice.slice(3);
      return C.fmtNum(c, 6).replace(/−/g, "-");
    }
    function run() {
      try {
        var a = C.compile(ai.value, { vars: [] })({}), n = Math.max(1, Math.min(14, parseInt(ni.value, 10) || 6));
        var L = C.laurent(fi.value, {}, a, n), v = a === 0 ? "x" : "(x " + (a < 0 ? "+ " + texNum(-a) : "- " + texNum(a)) + ")";
        var t = [];
        L.c.forEach(function (c, k) {
          if (Math.abs(c) < 1e-12) return;
          var p = L.o + k, cs = texNum(Math.abs(c)), neg = c < 0;
          var pw = p === 0 ? "" : p === 1 ? v : v + "^{" + p + "}";
          var coef = p !== 0 && cs === "1" ? "" : cs;
          t.push({ neg: neg, s: coef + pw });
        });
        var s = t.map(function (q, i) { return (i ? (q.neg ? " - " : " + ") : (q.neg ? "-" : "")) + q.s; }).join("") || "0";
        terms.innerHTML = tex("f(x) = " + s + " + \\cdots", true);
        var lim;
        if (L.zero) lim = "f is identically 0 near a: the limit is 0.";
        else if (L.o > 0) lim = "Leading power is (x − a)<sup>" + L.o + "</sup>: <b>lim f = 0</b>.";
        else if (L.o === 0) lim = "Constant term c₀: <b>lim<sub>x→" + C.fmtNum(a) + "</sub> f(x) = " + C.fmtNice(L.c[0]) + "</b>.";
        else lim = "Leading term c·(x − a)<sup>" + L.o + "</sup>: f blows up. " + (L.o % 2 ? "Sign differs on the two sides (→ +∞ one side, −∞ the other): <b>the limit does not exist</b>." : "Same sign both sides: <b>f → " + (L.c[0] > 0 ? "+∞" : "−∞") + "</b> (no finite limit).");
        var tbl = "";
        if (L.o >= 0) {
          tbl = '<table class="sl-tbl"><thead><tr><th>k</th><th>coefficient cₖ</th><th>f⁽ᵏ⁾(a) = k!·cₖ</th></tr></thead><tbody>';
          for (var k = 0; k < n; k++) { var idx = k - L.o, c = idx >= 0 && idx < L.c.length ? L.c[idx] : 0; if (k - L.o >= L.c.length) break; tbl += "<tr><td>" + k + "</td><td>" + C.fmtNice(c) + "</td><td>" + C.fmtNice(c * C.factorial(k)) + "</td></tr>"; }
          tbl += "</tbody></table>";
        }
        outp.innerHTML = '<div class="verdict-box ' + (L.o >= 0 ? "ok" : "warn") + '">' + lim + "</div>" + tbl;
      } catch (e) { terms.innerHTML = ""; outp.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; }
    }
    $("button", body).addEventListener("click", run);
    [fi, ai, ni].forEach(function (x) { x.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); }); });
    run();
  }

  /* ================================================================
     7. DRILL
     ================================================================ */
  function setupDrill(host) {
    var opts = (host.getAttribute("data-options") || "").split("|").map(function (s) { return s.trim(); });
    var items = $$(".drill-item", host).map(function (d) { return { html: d.innerHTML, a: d.getAttribute("data-a"), why: d.getAttribute("data-why") || "" }; });
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(host.getAttribute("data-title") || "Drill") + '</div><div class="widget-body">' +
      '<div class="drill-card"></div><div class="choice-row"></div><div class="drill-why w-out">Pick an answer.</div>' +
      '<div class="drill-meta"><span class="dscore">Score: 0 / 0</span><span><button class="btn ghost sm" type="button" data-a="shuffle">Shuffle</button> <button class="btn sm" type="button" data-a="next">Next →</button></span></div></div>';
    var card = $(".drill-card", host), row = $(".choice-row", host), why = $(".drill-why", host), sc = $(".dscore", host);
    var order = items.map(function (_, i) { return i; }), pos = 0, score = 0, seen = 0, answered = false;
    function shuffle() { order.sort(function () { return Math.random() - 0.5; }); pos = 0; showQ(); }
    opts.forEach(function (o) {
      var b = el("button", { type: "button" }, o);
      b.setAttribute("data-v", o);
      b.addEventListener("click", function () {
        if (answered) return; answered = true; seen++;
        var it = items[order[pos]], ok = o === it.a;
        if (ok) score++;
        b.classList.add(ok ? "correct" : "wrong");
        $$("button", row).forEach(function (x) { if (x.getAttribute("data-v") === it.a) x.classList.add("correct"); });
        why.innerHTML = (ok ? '<span class="ok">✓ Correct.</span> ' : '<span class="bad">✗ Answer: ' + it.a + ".</span> ") + it.why;
        sc.textContent = "Score: " + score + " / " + seen + "  ·  item " + (pos + 1) + " of " + items.length;
        typeset(why);
      });
      row.appendChild(b);
    });
    function showQ() {
      answered = false;
      $$("button", row).forEach(function (b) { b.classList.remove("correct", "wrong"); });
      card.innerHTML = items[order[pos]].html;
      why.textContent = "Pick an answer.";
      typeset(card);
    }
    host.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-a");
      if (a === "next") { pos = (pos + 1) % items.length; showQ(); }
      if (a === "shuffle") shuffle();
    });
    typeset(row);
    if (items.length) shuffle();
  }

  /* ================================================================
     boot
     ================================================================ */
  window.EM = {
    core: C, compile: C && C.compile, typeset: typeset, tex: tex, Frac: C && C.Frac, htmlMatrix: htmlMatrix, texMatrix: texMatrix,
    polyText: polyText, polyTex: polyTex, det: C && C.det, rank: C && C.rank, rref: C && C.rref, inverse: C && C.inverse,
    charPoly: C && C.charPoly, eigen: C && C.eigen, lu: C && C.luDoolittle, taylor: C && C.taylor, fmt: C && C.fmtNum, nice: C && C.fmtNice,
    setupPlot: function (n) { safe(setupPlot, n); typeset(n); }
  };

  buildSidebar();
  buildToc();
  buildDoneToggle();
  buildPager();
  $$(".mcq").forEach(setupMcq);
  $$(".nat[data-answer]").forEach(setupNat);
  if (!C) {
    $$(".plot, .mat2d, .matcalc, .rref-lab, .lu-lab, .series-lab").forEach(function (n) { n.innerHTML = '<div class="w-err">assets/em-core.js did not load.</div>'; n.classList.add("ready"); });
  } else {
    $$(".plot").forEach(function (n) { safe(setupPlot, n); });
    $$(".mat2d").forEach(function (n) { safe(setupMat2d, n); });
    $$(".matcalc").forEach(function (n) { safe(setupMatcalc, n); });
    $$(".rref-lab").forEach(function (n) { safe(setupRref, n); });
    $$(".lu-lab").forEach(function (n) { safe(setupLu, n); });
    $$(".series-lab").forEach(function (n) { safe(setupSeries, n); });
  }
  $$(".drill").forEach(function (n) { safe(setupDrill, n); });
  if (!typeset(document.body)) mathBanner();
  document.dispatchEvent(new CustomEvent("em-ready"));
  window.addEventListener("beforeprint", function () { $$("details").forEach(function (d) { d.open = true; }); });
})();
