/* =====================================================================
   GATE CSE · Theory of Computation notes — shared page behaviour + engine
   ---------------------------------------------------------------------
   Page shell (same contract as the CN notes): sidebar, on-page TOC,
   scroll-spy, pager, theme toggle, progress, MCQ / MSQ / NAT checking.

   Engine widgets (all vanilla JS, no dependencies):

   1. <div class="fa" [data-sim] [data-tests="ab,ε"] [data-list="4"] [data-size="WxH"] [data-kind="pda|tm"]>
        q0 80,100 start            state: name x,y flags
        q1 240,100 accept c2 "label"   flags: start start@top|@bottom|@left accept dead c1..c6 r=NN
        q0 -> q1 : a,b             edge: from -> to : label  [~bend] [@top|bottom|left|right] [!c1..c6] [!dash]
      </div>
      Label "ε" = ε-move. ";;" inside a label = line break. Lines starting with // are comments.

   2. <div class="nfa2dfa"> FA lines </div>        subset construction table + DFA diagram
   3. <div class="dfamin"> FA lines </div>         partition refinement + minimal DFA
   4. <div class="pda-sim"> PDA lines </div>
        start q0 | accept q2 (or: accept empty) | stack Z | input aabb | tests ab,aabb
        q0 a Z -> q0 aZ        (δ(q0,a,Z) ∋ (q0,aZ); ε allowed for input and for push)
   5. <div class="tm-sim"> TM lines </div>
        name … | start q0 | accept qa | reject qr | blank _ | input aabb | tests …
        q0 a -> q1 X R         (directions L R S)
   6. <div class="cyk-sim" data-input="baaba"> S -> AB | BC ... </div>     (CNF grammar)
   7. <div class="re-lab" data-r1="(a+b)*" data-r2="(a*b*)*" data-sigma="ab" data-n="6"></div>
   8. <div class="pcp-sim"> top bottom  (one pair per line) </div>
   9. <div class="drill" data-options="REG|CFL|Not CFL">
        <div class="drill-item" data-a="REG" data-why="reason">question html</div> …
      </div>
   ===================================================================== */
(function () {
  "use strict";

  var CHAPTERS = [
    { n: "00", file: "index.html",                    title: "Hub & Study Plan",              group: "Start" },
    { n: "01", file: "01-foundations.html",           title: "Strings, Languages & Hierarchy", group: "Foundations" },
    { n: "02", file: "02-finite-automata.html",       title: "Finite Automata",               group: "Regular Languages" },
    { n: "03", file: "03-regular-expressions.html",   title: "Regular Expressions & Grammars", group: "Regular Languages" },
    { n: "04", file: "04-regular-properties.html",    title: "Regular Properties & Pumping",  group: "Regular Languages" },
    { n: "05", file: "05-cfg.html",                   title: "Context-Free Grammars",         group: "Context-Free Languages" },
    { n: "06", file: "06-pda.html",                   title: "Push-Down Automata",            group: "Context-Free Languages" },
    { n: "07", file: "07-cfl-properties.html",        title: "CFL Properties & Pumping",      group: "Context-Free Languages" },
    { n: "08", file: "08-turing-machines.html",       title: "Turing Machines",               group: "Turing Machines" },
    { n: "09", file: "09-undecidability.html",        title: "Decidability & Undecidability", group: "Turing Machines" },
    { n: "10", file: "10-exam-toolkit.html",          title: "Exam Toolkit & Mock Test",      group: "Revision" }
  ];
  window.TOC_CHAPTERS = CHAPTERS;

  var DONE_KEY = "toc-done-v1";
  var THEME_KEY = "toc-theme";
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
    var html = '<a class="brand" href="index.html"><span class="brand-mark">TOC</span>' +
      '<span class="brand-text"><b>Theory of Computation</b><span>GATE CSE · deep notes</span></span></a>' +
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

  function slug(s) { return s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60); }
  function buildToc() {
    var main = $(".content"); var toc = $("#toc"); if (!main) return;
    var used = {};
    var heads = $$(".content > section > h2, .content > section > h3", main);
    heads.forEach(function (h) {
      if (!h.id) {
        var sec = h.parentElement;
        var base = (h.tagName === "H2" && sec.id && !used[sec.id]) ? null : slug(h.textContent);
        if (base !== null) { var id = base, i = 2; while (used[id] || document.getElementById(id)) id = base + "-" + i++; h.id = id; }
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
          if (ans.indexOf(letter(j)) >= 0) li.classList.add("correct");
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
      var x = parseFloat(inp.value);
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
     ENGINE: finite automata model
     ================================================================ */
  var SVGNS = "http://www.w3.org/2000/svg";
  var EPS = { "ε": 1, "eps": 1, "λ": 1 };
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function srcText(node) {
    var t = node.getAttribute("data-src");
    if (t != null) return t;
    return node.textContent;
  }

  function parseFA(src, kind) {
    var fa = { states: [], map: {}, edges: [], emap: {}, start: null, errors: [] };
    var stack = kind === "pda" || kind === "tm";
    src.split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim();
      if (!line || line.indexOf("//") === 0) return;
      var m = line.match(/^(\S+)\s*->\s*(\S+)\s*:\s*(.*)$/);
      if (m) {
        var rest = " " + m[3], o = { bend: null, pos: null, cls: [] };
        rest = rest.replace(/\s~(-?\d+(?:\.\d+)?)(?=\s|$)/g, function (_, b) { o.bend = parseFloat(b); return " "; });
        rest = rest.replace(/\s@(top|bottom|left|right)(?=\s|$)/g, function (_, p) { o.pos = p; return " "; });
        rest = rest.replace(/\s!(c[1-6]|dash)(?=\s|$)/g, function (_, c) { o.cls.push(c); return " "; });
        var label = rest.trim();
        var key = m[1] + "\u0000" + m[2];
        if (fa.emap[key]) {
          var e0 = fa.emap[key];
          e0.label += (stack || /;;/.test(label) ? ";;" : ",") + label;
          if (o.bend != null) e0.bend = o.bend; if (o.pos) e0.pos = o.pos; e0.cls = e0.cls.concat(o.cls);
        } else {
          var e = { from: m[1], to: m[2], label: label, bend: o.bend, pos: o.pos, cls: o.cls };
          fa.emap[key] = e; fa.edges.push(e);
        }
        return;
      }
      m = line.match(/^(\S+)\s+(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(.*)$/);
      if (m) {
        var s = { id: m[1], x: parseFloat(m[2]), y: parseFloat(m[3]), label: m[1], accept: false, start: false, startDir: "left", dead: false, cls: [], r: null };
        var flags = m[4].replace(/"([^"]*)"/, function (_, l) { s.label = l; return " "; });
        flags.split(/\s+/).forEach(function (f) {
          if (!f) return;
          if (f === "start") s.start = true;
          else if (/^start@/.test(f)) { s.start = true; s.startDir = f.slice(6); }
          else if (f === "accept" || f === "final") s.accept = true;
          else if (f === "dead") s.dead = true;
          else if (/^c[1-6]$/.test(f)) s.cls.push(f);
          else if (/^r=\d+/.test(f)) s.r = parseFloat(f.slice(2));
        });
        if (s.start) fa.start = s.id;
        fa.map[s.id] = s; fa.states.push(s);
        return;
      }
      fa.errors.push("Cannot read line: " + line);
    });
    fa.edges.forEach(function (e) {
      if (!fa.map[e.from]) fa.errors.push("Unknown state " + e.from);
      if (!fa.map[e.to]) fa.errors.push("Unknown state " + e.to);
    });
    if (!fa.start && fa.states.length) fa.start = fa.states[0].id;
    return fa;
  }

  function stateRadius(s) {
    if (s.r) return s.r;
    var len = s.label.length;
    if (/^[A-Za-z]+\d+$/.test(s.label)) len = Math.max(1, len - 1);
    return len <= 3 ? 21 : Math.max(21, 3.7 * len + 9);
  }

  function addStateText(g, s) {
    var t = svgEl("text", { x: s.x, y: s.y }, g);
    var m = s.label.match(/^([A-Za-z]+)(\d+|f|a|r|acc|rej)$/);
    if (m && /^\d+$/.test(m[2]) && s.label.length <= 5) {
      t.appendChild(document.createTextNode(m[1]));
      var ts = svgEl("tspan", { class: "sub", dy: "4" }, t);
      ts.textContent = m[2];
    } else {
      t.textContent = s.label;
    }
  }

  function renderFA(host, fa, kind) {
    var stack = kind === "pda" || kind === "tm";
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    fa.states.forEach(function (s) {
      s._r = stateRadius(s);
      minX = Math.min(minX, s.x - s._r); maxX = Math.max(maxX, s.x + s._r);
      minY = Math.min(minY, s.y - s._r); maxY = Math.max(maxY, s.y + s._r);
    });
    var hasLoop = { top: false, bottom: false };
    fa.edges.forEach(function (e) { if (e.from === e.to) { if ((e.pos || "top") === "top") hasLoop.top = true; if (e.pos === "bottom") hasLoop.bottom = true; } });
    var vb;
    var size = host.getAttribute("data-size");
    var vbAttr = host.getAttribute("data-vb");
    if (vbAttr) vb = vbAttr.split(/[\s,]+/).map(Number);
    else if (size) { var p = size.split("x"); vb = [0, 0, +p[0], +p[1]]; }
    else {
      var padT = hasLoop.top ? (stack ? 92 : 72) : 40, padB = hasLoop.bottom ? (stack ? 92 : 72) : 40;
      vb = [minX - 62, minY - padT, (maxX - minX) + 124, (maxY - minY) + padT + padB];
    }
    var svg = svgEl("svg", { viewBox: vb.join(" "), role: "img", "aria-label": host.getAttribute("aria-label") || "State diagram" });
    svg.style.maxWidth = Math.round(vb[2] * (+host.getAttribute("data-scale") || 1)) + "px";
    var gE = svgEl("g", {}, svg), gS = svgEl("g", {}, svg);
    var edgeEls = [], stateEls = {};

    // auto-bend opposite pairs
    fa.edges.forEach(function (e) {
      if (e.from !== e.to && e.bend == null) {
        var rev = fa.emap[e.to + "\u0000" + e.from];
        e._bend = rev ? 24 : 0;
      } else e._bend = e.bend || 0;
    });

    fa.edges.forEach(function (e) {
      var a = fa.map[e.from], b = fa.map[e.to];
      if (!a || !b) return;
      var g = svgEl("g", { class: "fa-edge " + e.cls.join(" ") }, gE);
      var lines = e.label.split(";;").map(function (x) { return x.trim(); });
      var lh = 15, maxLen = lines.reduce(function (m, x) { return Math.max(m, x.length); }, 0);
      var w = maxLen * 7.4, h = lines.length * lh;
      var lx, ly, d;
      if (a === b) {
        var pos = e.pos || "top";
        var base = { top: -90, right: 0, bottom: 90, left: 180 }[pos] * Math.PI / 180;
        var r = a._r, spread = 0.5, reach = r * 2.7 + 6;
        var s1 = { x: a.x + r * Math.cos(base - spread), y: a.y + r * Math.sin(base - spread) };
        var s2 = { x: a.x + r * Math.cos(base + spread), y: a.y + r * Math.sin(base + spread) };
        var c1 = { x: a.x + reach * Math.cos(base - 0.75), y: a.y + reach * Math.sin(base - 0.75) };
        var c2 = { x: a.x + reach * Math.cos(base + 0.75), y: a.y + reach * Math.sin(base + 0.75) };
        d = "M" + s1.x.toFixed(1) + "," + s1.y.toFixed(1) + " C" + c1.x.toFixed(1) + "," + c1.y.toFixed(1) + " " + c2.x.toFixed(1) + "," + c2.y.toFixed(1) + " " + s2.x.toFixed(1) + "," + s2.y.toFixed(1);
        var apex = r + (reach - r) * 0.75 + 2;
        var off = apex + 6 + Math.abs(Math.cos(base)) * w / 2 + Math.abs(Math.sin(base)) * h / 2;
        lx = a.x + off * Math.cos(base); ly = a.y + off * Math.sin(base);
      } else {
        var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
        var nx = dy / len, ny = -dx / len;
        var bend = e._bend;
        var cx = (a.x + b.x) / 2 + nx * bend * 2, cy = (a.y + b.y) / 2 + ny * bend * 2;
        var ua = unit(cx - a.x, cy - a.y), ub = unit(cx - b.x, cy - b.y);
        var sx = a.x + ua.x * a._r, sy = a.y + ua.y * a._r;
        var ex = b.x + ub.x * (b._r + 1), ey = b.y + ub.y * (b._r + 1);
        d = "M" + sx.toFixed(1) + "," + sy.toFixed(1) + " Q" + cx.toFixed(1) + "," + cy.toFixed(1) + " " + ex.toFixed(1) + "," + ey.toFixed(1);
        var px = 0.25 * sx + 0.5 * cx + 0.25 * ex, py = 0.25 * sy + 0.5 * cy + 0.25 * ey;
        var sgn = bend < 0 ? -1 : 1;
        var offd = 5 + Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2;
        lx = px + sgn * nx * offd; ly = py + sgn * ny * offd;
      }
      svgEl("path", { d: d, "marker-end": "url(#arr)" }, g);
      var t = svgEl("text", { class: "fa-lbl", x: lx.toFixed(1), y: (ly - (lines.length - 1) * lh / 2).toFixed(1) }, g);
      lines.forEach(function (ln, i) {
        var ts = svgEl("tspan", { x: lx.toFixed(1), dy: i === 0 ? "0" : String(lh) }, t);
        ts.textContent = ln;
      });
      e._g = g; edgeEls.push(e);
    });

    fa.states.forEach(function (s) {
      var g = svgEl("g", { class: "fa-state " + s.cls.join(" ") + (s.dead ? " dead" : "") }, gS);
      svgEl("circle", { cx: s.x, cy: s.y, r: s._r }, g);
      if (s.accept) svgEl("circle", { class: "inner", cx: s.x, cy: s.y, r: s._r - 4.5 }, g);
      addStateText(g, s);
      if (s.start) {
        var dir = s.startDir, x1, y1, x2, y2;
        if (dir === "top") { x1 = s.x; y1 = s.y - s._r - 34; x2 = s.x; y2 = s.y - s._r - 1; }
        else if (dir === "bottom") { x1 = s.x; y1 = s.y + s._r + 34; x2 = s.x; y2 = s.y + s._r + 1; }
        else { x1 = s.x - s._r - 38; y1 = s.y; x2 = s.x - s._r - 1; y2 = s.y; }
        svgEl("line", { class: "fa-start", x1: x1, y1: y1, x2: x2, y2: y2, "marker-end": "url(#arr)" }, gS);
        if (dir === "left") { var st = svgEl("text", { class: "fa-start-txt", x: x1, y: y1 - 6 }, gS); st.textContent = "start"; }
      }
      stateEls[s.id] = g;
    });
    host.insertBefore(svg, host.firstChild);
    return { svg: svg, stateEls: stateEls, edges: edgeEls };
  }
  function unit(x, y) { var l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }

  /* transition tables from the drawn FA */
  function faTables(fa) {
    var trans = {}, eps = {}, sigma = {};
    fa.states.forEach(function (s) { trans[s.id] = {}; eps[s.id] = []; });
    fa.edges.forEach(function (e) {
      e.label.split(/[,;]+/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (sym) {
        if (EPS[sym]) { if (eps[e.from].indexOf(e.to) < 0) eps[e.from].push(e.to); }
        else {
          sigma[sym] = 1;
          var row = trans[e.from] || (trans[e.from] = {});
          (row[sym] = row[sym] || []);
          if (row[sym].indexOf(e.to) < 0) row[sym].push(e.to);
        }
      });
    });
    var alpha = Object.keys(sigma).sort();
    var order = fa.states.map(function (s) { return s.id; });
    return { trans: trans, eps: eps, sigma: alpha, order: order };
  }
  function closure(set, T) {
    var out = set.slice(), stack = set.slice();
    while (stack.length) {
      var s = stack.pop();
      (T.eps[s] || []).forEach(function (t) { if (out.indexOf(t) < 0) { out.push(t); stack.push(t); } });
    }
    return sortStates(out, T.order);
  }
  function sortStates(arr, order) { return arr.slice().sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); }); }
  function move(set, sym, T) {
    var out = [];
    set.forEach(function (s) { ((T.trans[s] || {})[sym] || []).forEach(function (t) { if (out.indexOf(t) < 0) out.push(t); }); });
    return out;
  }
  function faKind(fa, T) {
    var hasEps = fa.states.some(function (s) { return T.eps[s.id].length; });
    if (hasEps) return "ε-NFA";
    var nondet = false, partial = false;
    fa.states.forEach(function (s) {
      T.sigma.forEach(function (a) {
        var n = ((T.trans[s.id] || {})[a] || []).length;
        if (n > 1) nondet = true; if (n === 0) partial = true;
      });
    });
    if (nondet) return "NFA";
    return partial ? "DFA (partial: missing moves = dead)" : "DFA";
  }
  function setName(set) { return set.length ? "{" + set.join(",") + "}" : "∅"; }
  function isAccepting(set, fa) { return set.some(function (s) { return fa.map[s] && fa.map[s].accept; }); }
  function splitInput(str) {
    str = (str || "").trim();
    if (str === "" || str === "ε") return [];
    return Array.from(str.replace(/\s+/g, ""));
  }
  function acceptsFA(fa, T, syms) {
    var cur = closure([fa.start], T);
    for (var i = 0; i < syms.length; i++) { cur = closure(move(cur, syms[i], T), T); if (!cur.length) return false; }
    return isAccepting(cur, fa);
  }
  function enumerate(sigma, maxLen, cap) {
    var out = [[]], frontier = [[]];
    for (var l = 1; l <= maxLen; l++) {
      var nf = [];
      frontier.forEach(function (w) { sigma.forEach(function (a) { nf.push(w.concat([a])); }); });
      out = out.concat(nf); frontier = nf;
      if (out.length > (cap || 5000)) break;
    }
    return out;
  }
  function showStr(syms) { return syms.length ? syms.join("") : "ε"; }

  /* ---------- FA widget (diagram + optional simulator) ---------- */
  function setupFA(host) {
    var kind = host.getAttribute("data-kind") || "fa";
    var src = srcText(host);
    host.textContent = "";
    var fa = parseFA(src, kind);
    if (fa.errors.length) { host.innerHTML = '<div class="w-err">' + esc(fa.errors.join("; ")) + "</div>"; return; }
    var R = renderFA(host, fa, kind);
    if (!host.hasAttribute("data-sim")) return;
    var T = faTables(fa);
    var ctrl = el("div", { class: "fa-ctrl" },
      '<span class="fa-kind">' + esc(faKind(fa, T)) + '</span>' +
      '<input type="text" placeholder="input (blank = ε)" aria-label="Input string">' +
      '<button class="btn sm" type="button" data-a="run">▶ Run</button>' +
      '<button class="btn ghost sm" type="button" data-a="step">Step</button>' +
      '<button class="btn ghost sm" type="button" data-a="reset">Reset</button>' +
      (host.hasAttribute("data-list") ? '<button class="btn ghost sm" type="button" data-a="list">Accepted strings ≤ ' + host.getAttribute("data-list") + '</button>' : "") +
      '<span class="fa-verdict"></span>');
    host.appendChild(ctrl);
    var tests = host.getAttribute("data-tests");
    var testBox = null;
    if (tests) {
      testBox = el("div", { class: "fa-tests" });
      tests.split(",").forEach(function (t) {
        var b = el("button", { type: "button" }, esc(t.trim() || "ε"));
        b.addEventListener("click", function () {
          inp.value = t.trim() === "ε" ? "" : t.trim(); reset();
          var ok = acceptsFA(fa, T, splitInput(inp.value));
          b.className = ok ? "ok" : "bad"; runAll(true);
        });
        testBox.appendChild(b);
      });
      host.appendChild(testBox);
    }
    var out = el("div", { class: "w-out fa-trace" }, "Type a string and press Run (animated) or Step.");
    host.appendChild(out);
    var inp = $("input", ctrl), verdict = $(".fa-verdict", ctrl);
    var syms = [], pos = 0, cur = [], trail = [], timer = null;

    function paint(usedEdges) {
      Object.keys(R.stateEls).forEach(function (id) {
        var on = cur.indexOf(id) >= 0;
        R.stateEls[id].classList.toggle("active", on);
        R.stateEls[id].classList.toggle("acc-now", on && fa.map[id].accept && pos === syms.length);
      });
      R.edges.forEach(function (e) { e._g.classList.toggle("active", !!(usedEdges && usedEdges.indexOf(e) >= 0)); });
    }
    function traceHtml() {
      var lab = function (id) { return fa.map[id] ? fa.map[id].label : id; };
      var parts = trail.map(function (t, i) {
        var nm = T.sigma.length && /DFA/.test(faKind(fa, T)) ? (t.set[0] ? lab(t.set[0]) : "dead") : setName(t.set.map(lab));
        var s = (i === trail.length - 1 ? '<span class="cur">' + esc(nm) + "</span>" : esc(nm));
        return (i ? " —" + esc(t.sym) + "→ " : "") + s;
      });
      var rem = syms.slice(pos).join("");
      return parts.join("") + (pos < syms.length ? '   <span class="k">remaining: ' + esc(rem) + "</span>" : "");
    }
    function reset() {
      if (timer) { clearInterval(timer); timer = null; }
      syms = splitInput(inp.value); pos = 0;
      cur = closure([fa.start], T);
      trail = [{ sym: "", set: cur }];
      verdict.textContent = ""; verdict.className = "fa-verdict";
      paint(); out.innerHTML = traceHtml();
      if (!syms.length) finish();
    }
    function step() {
      if (pos >= syms.length) return false;
      var a = syms[pos];
      var moved = move(cur, a, T);
      var used = R.edges.filter(function (e) {
        if (cur.indexOf(e.from) < 0 || moved.indexOf(e.to) < 0) return false;
        return e.label.split(/[,;]+/).map(function (x) { return x.trim(); }).indexOf(a) >= 0;
      });
      cur = closure(moved, T); pos++;
      trail.push({ sym: a, set: cur });
      paint(used); out.innerHTML = traceHtml();
      if (T.sigma.indexOf(a) < 0) { out.innerHTML += '\n<span class="bad">Symbol "' + esc(a) + '" is not in this machine\'s alphabet.</span>'; }
      if (!cur.length) { pos = syms.length; }
      if (pos >= syms.length) finish();
      return true;
    }
    function finish() {
      var ok = cur.length > 0 && isAccepting(cur, fa);
      verdict.textContent = ok ? "✓ Accepted" : "✗ Rejected";
      verdict.className = "fa-verdict " + (ok ? "ok" : "bad");
      paint();
      if (!cur.length) out.innerHTML += '\n<span class="bad">No move available: the machine is stuck (dead), so the string is rejected.</span>';
      else out.innerHTML += ok ? '\n<span class="ok">Input consumed and the run ends in a final state.</span>' : '\n<span class="bad">Input consumed but no current state is final.</span>';
    }
    function runAll(instant) {
      if (timer) { clearInterval(timer); timer = null; }
      if (instant) { while (step()) {} return; }
      timer = setInterval(function () { if (!step()) { clearInterval(timer); timer = null; } }, 420);
    }
    ctrl.addEventListener("click", function (ev) {
      var a = ev.target.getAttribute && ev.target.getAttribute("data-a"); if (!a) return;
      if (a === "run") { reset(); runAll(false); }
      else if (a === "step") { if (!trail.length || pos >= syms.length) reset(); else step(); }
      else if (a === "reset") reset();
      else if (a === "list") {
        var n = +host.getAttribute("data-list") || 4;
        var acc = enumerate(T.sigma, n, 20000).filter(function (w) { return acceptsFA(fa, T, w); });
        out.innerHTML = '<span class="k">L ∩ Σ^≤' + n + ' (' + acc.length + ' strings):</span> ' + esc(acc.map(showStr).join(", ") || "none");
      }
    });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { reset(); runAll(false); } });
    inp.addEventListener("input", function () { if (timer) { clearInterval(timer); timer = null; } trail = []; });
    reset();
  }

  /* ---------- auto layout for generated automata ---------- */
  function autoLayout(ids, startId, transFn, sigma) {
    var depth = {}; depth[startId] = 0;
    var q = [startId], order = [startId];
    while (q.length) {
      var s = q.shift();
      sigma.forEach(function (a) {
        var t = transFn(s, a);
        if (t != null && depth[t] == null) { depth[t] = depth[s] + 1; q.push(t); order.push(t); }
      });
    }
    ids.forEach(function (id) { if (depth[id] == null) { depth[id] = 0; order.push(id); } });
    var cols = {};
    order.forEach(function (id) { (cols[depth[id]] = cols[depth[id]] || []).push(id); });
    var maxRows = Math.max.apply(null, Object.keys(cols).map(function (k) { return cols[k].length; }));
    var pos = {};
    Object.keys(cols).forEach(function (k) {
      var col = cols[k], n = col.length;
      col.forEach(function (id, i) {
        pos[id] = { x: 80 + (+k) * 165, y: 80 + (i + (maxRows - n) / 2) * 120, col: +k };
      });
    });
    return pos;
  }
  function buildFAText(states, edges) {
    return states.map(function (s) {
      return s.id + " " + Math.round(s.x) + "," + Math.round(s.y) + (s.start ? " start" : "") + (s.accept ? " accept" : "") +
        (s.dead ? " dead" : "") + (s.label && s.label !== s.id ? ' "' + s.label + '"' : "");
    }).concat(edges.map(function (e) { return e.from + " -> " + e.to + " : " + e.label + (e.bend ? " ~" + e.bend : "") + (e.pos ? " @" + e.pos : ""); })).join("\n");
  }
  function drawGenerated(container, states, edges) {
    var holder = el("div", { class: "fa w-diagram" });
    holder.setAttribute("data-sim", "");
    holder.setAttribute("data-src", buildFAText(states, edges));
    container.appendChild(holder);
    setupFA(holder);
    holder.classList.add("ready");
  }
  function edgesFromDelta(ids, sigma, delta, pos) {
    var map = {}, list = [];
    ids.forEach(function (s) {
      sigma.forEach(function (a) {
        var t = delta(s, a); if (t == null) return;
        var k = s + "\u0000" + t;
        if (map[k]) map[k].label += "," + a;
        else { map[k] = { from: s, to: t, label: a }; list.push(map[k]); }
      });
    });
    list.forEach(function (e) {
      if (e.from === e.to) return;
      var pa = pos[e.from], pb = pos[e.to];
      var rev = map[e.to + "\u0000" + e.from];
      if (Math.abs(pa.col - pb.col) > 1 || (pa.col === pb.col && Math.abs(pa.y - pb.y) > 130)) e.bend = 38;
      else if (rev) e.bend = 22;
    });
    var used = {};
    list.forEach(function (e) {
      if (e.from === e.to) {
        var p = pos[e.from];
        e.pos = used[e.from] ? "bottom" : (p.col === 0 ? "top" : "top");
      }
    });
    return list;
  }

  /* ---------- NFA → DFA widget ---------- */
  function setupNfa2Dfa(host) {
    var src = srcText(host).replace(/^\n+|\s+$/g, "").replace(/^[ \t]+/gm, "");
    host.textContent = "";
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(host.getAttribute("data-title") || "NFA → DFA converter (subset construction)") + '</div>' +
      '<div class="widget-body"><div class="w-split"><div>' +
      '<div class="w-note">Edit the machine (one state or edge per line, same notation as the diagrams; ε allowed), then convert. Positions only matter for drawing.</div>' +
      '<textarea spellcheck="false"></textarea>' +
      '<div class="w-row" style="margin-top:8px"><button class="btn" type="button">Convert to DFA</button></div>' +
      '</div><div class="nd-out"></div></div><div class="nd-draw"></div></div>';
    var ta = $("textarea", host); ta.value = src;
    var outBox = $(".nd-out", host), draw = $(".nd-draw", host);
    function go() {
      outBox.innerHTML = ""; draw.innerHTML = "";
      var fa = parseFA(ta.value, "fa");
      if (fa.errors.length) { outBox.innerHTML = '<div class="w-err">' + esc(fa.errors.join("; ")) + "</div>"; return; }
      var T = faTables(fa);
      var startSet = closure([fa.start], T);
      var keyOf = function (set) { return setName(set); };
      var dstates = [startSet], seen = {}; seen[keyOf(startSet)] = 0;
      var dtrans = {};
      for (var i = 0; i < dstates.length && i < 64; i++) {
        var S = dstates[i], k = keyOf(S);
        dtrans[k] = {};
        T.sigma.forEach(function (a) {
          var U = closure(move(S, a, T), T), ku = keyOf(U);
          if (seen[ku] == null) { seen[ku] = dstates.length; dstates.push(U); }
          dtrans[k][a] = ku;
        });
      }
      var html = '<div class="w-note">Lazy subset construction: only subsets reachable from the start set ' + esc(keyOf(startSet)) +
        (fa.states.some(function (s) { return T.eps[s.id].length; }) ? " (the ε-closure of the start state)" : "") + '.</div>' +
        '<table class="mini-tbl"><thead><tr><th>DFA state</th>' + T.sigma.map(function (a) { return "<th>" + esc(a) + "</th>"; }).join("") + '</tr></thead><tbody>';
      dstates.forEach(function (S, idx) {
        var k = keyOf(S), acc = isAccepting(S, fa);
        html += '<tr class="' + (acc ? "acc" : "") + '"><td class="st">' + (idx === 0 ? "→ " : "") + (acc ? "* " : "") + esc(k) + "</td>" +
          T.sigma.map(function (a) { return "<td>" + esc(dtrans[k][a]) + "</td>"; }).join("") + "</tr>";
      });
      html += '</tbody></table><div class="w-note">→ start, * final (contains an NFA final state). ' + dstates.length + ' DFA states reachable out of 2^' + fa.states.length + ' = ' + Math.pow(2, fa.states.length) + ' possible subsets.' +
        (seen["∅"] != null ? " ∅ is the dead state." : "") + '</div>';
      outBox.innerHTML = html;
      var ids = dstates.map(keyOf);
      var pos = autoLayout(ids, ids[0], function (s, a) { return dtrans[s][a]; }, T.sigma);
      var states = ids.map(function (id, i) {
        return { id: "D" + i, label: id, x: pos[id].x, y: pos[id].y, start: i === 0, accept: isAccepting(dstates[i], fa), dead: id === "∅" };
      });
      var idMap = {}; ids.forEach(function (id, i) { idMap[id] = "D" + i; });
      var posD = {}; ids.forEach(function (id) { posD[idMap[id]] = pos[id]; });
      var edges = edgesFromDelta(ids.map(function (id) { return idMap[id]; }), T.sigma, function (s, a) {
        var orig = ids[+s.slice(1)]; return idMap[dtrans[orig][a]];
      }, posD);
      drawGenerated(draw, states, edges);
    }
    $("button", host).addEventListener("click", go);
    go();
  }

  /* ---------- DFA minimiser widget ---------- */
  function setupDfaMin(host) {
    var src = srcText(host).replace(/^\n+|\s+$/g, "").replace(/^[ \t]+/gm, "");
    host.textContent = "";
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(host.getAttribute("data-title") || "DFA minimiser (partition refinement)") + '</div>' +
      '<div class="widget-body"><div class="w-split"><div>' +
      '<div class="w-note">Enter a DFA. Missing moves are sent to an added dead state D. Unreachable states are removed first.</div>' +
      '<textarea spellcheck="false"></textarea>' +
      '<div class="w-row" style="margin-top:8px"><button class="btn" type="button">Minimise</button></div>' +
      '</div><div class="mn-out"></div></div><div class="mn-draw"></div></div>';
    var ta = $("textarea", host); ta.value = src;
    var outBox = $(".mn-out", host), draw = $(".mn-draw", host);
    function go() {
      outBox.innerHTML = ""; draw.innerHTML = "";
      var fa = parseFA(ta.value, "fa");
      if (fa.errors.length) { outBox.innerHTML = '<div class="w-err">' + esc(fa.errors.join("; ")) + "</div>"; return; }
      var T = faTables(fa);
      var kind = faKind(fa, T);
      if (/NFA/.test(kind)) { outBox.innerHTML = '<div class="w-err">This is an ' + kind + '. Convert it to a DFA first (subset construction).</div>'; return; }
      var Q = T.order.slice(), notes = [];
      var delta = {};
      var needDead = false;
      Q.forEach(function (s) { delta[s] = {}; T.sigma.forEach(function (a) { var t = (T.trans[s][a] || [])[0]; if (t == null) { needDead = true; t = "D"; } delta[s][a] = t; }); });
      if (needDead) { Q.push("D"); delta.D = {}; T.sigma.forEach(function (a) { delta.D[a] = "D"; }); notes.push("Added dead state D for missing moves."); }
      var acc = {}; fa.states.forEach(function (s) { acc[s.id] = s.accept; });
      // reachability
      var reach = [fa.start], qq = [fa.start];
      while (qq.length) { var s = qq.shift(); T.sigma.forEach(function (a) { var t = delta[s][a]; if (reach.indexOf(t) < 0) { reach.push(t); qq.push(t); } }); }
      var unreach = Q.filter(function (s) { return reach.indexOf(s) < 0; });
      if (unreach.length) notes.push("Removed unreachable: " + unreach.join(", ") + ".");
      Q = Q.filter(function (s) { return reach.indexOf(s) >= 0; });
      // partition refinement
      var groups = [Q.filter(function (s) { return !acc[s]; }), Q.filter(function (s) { return acc[s]; })].filter(function (g) { return g.length; });
      var rounds = [groups];
      for (var it = 0; it < 50; it++) {
        var gi = {}; groups.forEach(function (g, i) { g.forEach(function (s) { gi[s] = i; }); });
        var ng = [];
        groups.forEach(function (g) {
          var buckets = {}, keys = [];
          g.forEach(function (s) {
            var sig = T.sigma.map(function (a) { return gi[delta[s][a]]; }).join(",");
            if (!buckets[sig]) { buckets[sig] = []; keys.push(sig); }
            buckets[sig].push(s);
          });
          keys.forEach(function (k) { ng.push(buckets[k]); });
        });
        if (ng.length === groups.length) break;
        groups = ng; rounds.push(groups);
      }
      var html = notes.length ? '<div class="w-note">' + esc(notes.join(" ")) + "</div>" : "";
      html += '<table class="mini-tbl"><thead><tr><th>k</th><th>k-equivalence classes</th></tr></thead><tbody>';
      rounds.forEach(function (gs, k) {
        html += "<tr><td>P" + k + "</td><td style='text-align:left'>" + gs.map(function (g) { return "{" + g.join(",") + "}"; }).join("  ") + "</td></tr>";
      });
      html += "<tr><td>P" + rounds.length + "</td><td style='text-align:left'>same as P" + (rounds.length - 1) + " → stop</td></tr></tbody></table>";
      html += '<div class="w-note"><b>' + reach.length + "</b> reachable states → <b>" + groups.length + "</b> states in the minimal complete DFA.</div>";
      var gi2 = {}; groups.forEach(function (g, i) { g.forEach(function (s) { gi2[s] = i; }); });
      html += '<table class="mini-tbl"><thead><tr><th>min state</th>' + T.sigma.map(function (a) { return "<th>" + esc(a) + "</th>"; }).join("") + "</tr></thead><tbody>";
      var gname = function (i) { return "{" + groups[i].join(",") + "}"; };
      groups.forEach(function (g, i) {
        var isStart = g.indexOf(fa.start) >= 0, isAcc = acc[g[0]];
        html += '<tr class="' + (isAcc ? "acc" : "") + '"><td class="st">' + (isStart ? "→ " : "") + (isAcc ? "* " : "") + esc(gname(i)) + "</td>" +
          T.sigma.map(function (a) { return "<td>" + esc(gname(gi2[delta[g[0]][a]])) + "</td>"; }).join("") + "</tr>";
      });
      outBox.innerHTML = html + "</tbody></table>";
      var ids = groups.map(function (g, i) { return "M" + i; });
      var startIdx = gi2[fa.start];
      var dfn = function (s, a) { return "M" + gi2[delta[groups[+s.slice(1)][0]][a]]; };
      var pos = autoLayout(ids, "M" + startIdx, dfn, T.sigma);
      var states = groups.map(function (g, i) {
        var lab = g.length > 1 ? g.join("") : g[0];
        return { id: "M" + i, label: lab, x: pos["M" + i].x, y: pos["M" + i].y, start: i === startIdx, accept: !!acc[g[0]], dead: g.length === 1 && g[0] === "D" };
      });
      drawGenerated(draw, states, edgesFromDelta(ids, T.sigma, dfn, pos));
    }
    $("button", host).addEventListener("click", go);
    go();
  }

  /* ================================================================
     PDA simulator (nondeterministic, breadth-first search of IDs)
     ================================================================ */
  function parseMachineLines(src) {
    var cfg = { meta: {}, rules: [] };
    src.split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim();
      if (!line || line.indexOf("//") === 0) return;
      var m = line.match(/^(name|start|accept|reject|blank|stack|input|tests)\s+(.*)$/i);
      if (m) { cfg.meta[m[1].toLowerCase()] = m[2].trim(); return; }
      cfg.rules.push(line);
    });
    return cfg;
  }
  function setupPda(host) {
    var cfg = parseMachineLines(srcText(host));
    host.textContent = "";
    host.classList.add("widget");
    var start = cfg.meta.start || "q0", Z = cfg.meta.stack || "Z";
    var accRaw = (cfg.meta.accept || "").split(/[\s,]+/).filter(Boolean);
    var byEmpty = accRaw.indexOf("empty") >= 0;
    var finals = accRaw.filter(function (x) { return x !== "empty"; });
    var rules = [], errs = [];
    cfg.rules.forEach(function (r) {
      var m = r.replace(/,/g, " ").match(/^(\S+)\s+(\S+)\s+(\S+)\s*->\s*(\S+)\s+(\S+)$/);
      if (!m) { errs.push(r); return; }
      rules.push({ q: m[1], a: EPS[m[2]] ? "" : m[2], X: m[3], p: m[4], push: EPS[m[5]] ? "" : m[5] });
    });
    var title = cfg.meta.name || "PDA simulator";
    host.innerHTML = '<div class="widget-head">' + esc(title) + '</div><div class="widget-body">' +
      (errs.length ? '<div class="w-err">Could not read: ' + esc(errs.join(" | ")) + "</div>" : "") +
      '<div class="w-note">Acceptance: <b>' + (byEmpty ? "by empty stack" : "by final state " + esc(finals.join(", "))) + '</b> · start ' + esc(start) + ' · initial stack symbol ' + esc(Z) +
      ' · the leftmost symbol of a pushed string becomes the new top.</div>' +
      '<details class="more"><summary>Transition function δ (' + rules.length + ' moves)</summary><div class="pda-rules"></div></details>' +
      '<div class="w-row"><label class="w-field">Input<input type="text" class="pi" value="' + esc(cfg.meta.input || "") + '"></label>' +
      '<button class="btn" type="button" data-a="run">Search for an accepting run</button>' +
      '<button class="btn ghost" type="button" data-a="prev">◀</button><button class="btn ghost" type="button" data-a="next">▶</button>' +
      '<button class="btn ghost" type="button" data-a="play">Play</button></div>' +
      (cfg.meta.tests ? '<div class="fa-tests pt"></div>' : "") +
      '<div class="pda-view"><div class="pda-stack"></div><div><div class="tm-status ps"></div><div class="pda-input"></div></div></div>' +
      '<div class="w-out id-chain"></div></div>';
    $(".pda-rules", host).innerHTML = '<table class="mini-tbl"><thead><tr><th>state</th><th>input</th><th>pop</th><th>→ state</th><th>push</th></tr></thead><tbody>' +
      rules.map(function (r) { return "<tr><td>" + esc(r.q) + "</td><td>" + esc(r.a || "ε") + "</td><td>" + esc(r.X) + "</td><td>" + esc(r.p) + "</td><td>" + esc(r.push || "ε") + "</td></tr>"; }).join("") + "</tbody></table>";
    var inp = $(".pi", host), stackEl = $(".pda-stack", host), statusEl = $(".ps", host), inputEl = $(".pda-input", host), chain = $(".id-chain", host);
    var path = null, idx = 0, w = "", timer = null;
    function search(str) {
      w = str === "ε" ? "" : str.replace(/\s+/g, "");
      var n = w.length, cap = 3 * n + 8, maxCfg = 60000;
      var startC = { q: start, i: 0, s: Z, par: null, rule: null };
      var queue = [startC], head = 0, seen = {};
      seen[start + "|0|" + Z] = 1;
      while (head < queue.length && head < maxCfg) {
        var c = queue[head++];
        var acc = c.i === n && (byEmpty ? c.s === "" : finals.indexOf(c.q) >= 0);
        if (acc) { var p = []; for (var x = c; x; x = x.par) p.unshift(x); return { ok: true, path: p, explored: head }; }
        if (c.s === "") continue;
        var top = c.s[0];
        for (var k = 0; k < rules.length; k++) {
          var r = rules[k];
          if (r.q !== c.q || r.X !== top) continue;
          if (r.a !== "" && (c.i >= n || w[c.i] !== r.a)) continue;
          var ns = r.push + c.s.slice(1);
          if (ns.length > cap) continue;
          var ni = c.i + (r.a === "" ? 0 : 1);
          var key = r.p + "|" + ni + "|" + ns;
          if (seen[key]) continue;
          seen[key] = 1;
          queue.push({ q: r.p, i: ni, s: ns, par: c, rule: r });
        }
      }
      return { ok: false, explored: head, capped: head >= maxCfg };
    }
    function idStr(c) { return "(" + c.q + ", " + (w.slice(c.i) || "ε") + ", " + (c.s || "ε") + ")"; }
    function show() {
      if (!path) return;
      var c = path[idx];
      stackEl.innerHTML = '<div class="lbl">stack (top ↑)</div>' + (c.s ? Array.from(c.s).map(function (ch, i) { return '<div class="cell' + (i === 0 ? " top" : "") + '">' + esc(ch) + "</div>"; }).join("") : '<div class="lbl">empty</div>') + '<div class="base"></div>';
      inputEl.innerHTML = Array.from(w).map(function (ch, i) { return '<span class="' + (i < c.i ? "done" : i === c.i ? "nxt" : "") + '">' + esc(ch) + "</span>"; }).join("") + (w ? "" : "ε");
      var r = c.rule;
      statusEl.innerHTML = "step " + idx + " / " + (path.length - 1) + " · state <b>" + esc(c.q) + "</b>" +
        (r ? " · used δ(" + esc(r.q) + ", " + esc(r.a || "ε") + ", " + esc(r.X) + ") ∋ (" + esc(r.p) + ", " + esc(r.push || "ε") + ")" : " · initial ID") +
        (idx === path.length - 1 ? ' · <span class="ok">ACCEPT</span>' : "");
      $$(".id", chain).forEach(function (s, i) { s.classList.toggle("cur", i === idx); });
    }
    function run() {
      if (timer) { clearInterval(timer); timer = null; }
      var res = search(inp.value.trim());
      if (!res.ok) {
        path = null; stackEl.innerHTML = ""; inputEl.innerHTML = esc(w || "ε");
        statusEl.innerHTML = '<span class="bad">✗ Rejected</span>: no sequence of moves consumes the whole input and ' + (byEmpty ? "empties the stack" : "ends in a final state") + ".";
        chain.innerHTML = "Explored " + res.explored + " instantaneous descriptions" + (res.capped ? " (search limit reached)" : "") + ". Every branch of the nondeterministic machine died or got stuck.";
        return false;
      }
      path = res.path; idx = 0;
      chain.innerHTML = '<span class="ok">✓ Accepted.</span> One accepting computation (click an ID):\n' +
        path.map(function (c, i) { return '<span class="id" data-i="' + i + '">' + esc(idStr(c)) + "</span>"; }).join(" ⊢ ");
      show();
      return true;
    }
    host.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-a");
      if (e.target.classList && e.target.classList.contains("id")) { idx = +e.target.getAttribute("data-i"); show(); return; }
      if (!a) return;
      if (a === "run") run();
      if (a === "prev" && path) { idx = Math.max(0, idx - 1); show(); }
      if (a === "next" && path) { idx = Math.min(path.length - 1, idx + 1); show(); }
      if (a === "play") {
        if (!path && !run()) return;
        idx = 0; show();
        if (timer) clearInterval(timer);
        timer = setInterval(function () { if (idx >= path.length - 1) { clearInterval(timer); timer = null; return; } idx++; show(); }, 600);
      }
    });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    if (cfg.meta.tests) {
      var tb = $(".pt", host);
      cfg.meta.tests.split(",").forEach(function (t) {
        var b = el("button", { type: "button" }, esc(t.trim() || "ε"));
        b.addEventListener("click", function () { inp.value = t.trim(); b.className = run() ? "ok" : "bad"; });
        tb.appendChild(b);
      });
    }
    run();
  }

  /* ================================================================
     Turing machine simulator
     ================================================================ */
  function setupTm(host) {
    var cfg = parseMachineLines(srcText(host));
    host.textContent = "";
    host.classList.add("widget");
    var B = cfg.meta.blank || "_";
    var start = cfg.meta.start || "q0";
    var accepts = (cfg.meta.accept || "qa").split(/[\s,]+/).filter(Boolean);
    var rejects = (cfg.meta.reject || "").split(/[\s,]+/).filter(Boolean);
    var delta = {}, errs = [], states = [], syms = [];
    function addS(s) { if (states.indexOf(s) < 0) states.push(s); }
    function addY(y) { if (syms.indexOf(y) < 0) syms.push(y); }
    addS(start);
    cfg.rules.forEach(function (r) {
      var m = r.replace(/,/g, " ").match(/^(\S+)\s+(\S)\s*->\s*(\S+)\s+(\S)\s+([LRS])$/i);
      if (!m) { errs.push(r); return; }
      delta[m[1] + "|" + m[2]] = { p: m[3], w: m[4], d: m[5].toUpperCase() };
      addS(m[1]); addS(m[3]); addY(m[2]); addY(m[4]);
    });
    states = states.filter(function (s) { return accepts.indexOf(s) < 0 && rejects.indexOf(s) < 0; }).concat(accepts, rejects);
    syms.sort(function (a, b) { return (a === B) - (b === B) || (a < b ? -1 : a > b ? 1 : 0); });
    var show = function (c) { return c === B ? "⊔" : c; };
    host.innerHTML = '<div class="widget-head">' + esc(cfg.meta.name || "Turing machine simulator") + '</div><div class="widget-body">' +
      (errs.length ? '<div class="w-err">Could not read: ' + esc(errs.join(" | ")) + "</div>" : "") +
      '<div class="w-row"><label class="w-field">Input<input type="text" class="ti" value="' + esc(cfg.meta.input || "") + '"></label>' +
      '<button class="btn" type="button" data-a="load">Load</button>' +
      '<button class="btn ghost" type="button" data-a="step">Step</button>' +
      '<button class="btn ghost" type="button" data-a="play">Play</button>' +
      '<button class="btn ghost" type="button" data-a="end">Run to halt</button>' +
      '<label class="w-field">Speed<input type="range" min="40" max="900" value="320" class="tsp"></label></div>' +
      (cfg.meta.tests ? '<div class="fa-tests tt"></div>' : "") +
      '<div class="tm-wrap"><div class="tm-tape"></div></div><div class="tm-status"></div>' +
      '<details class="more"><summary>Transition table (blank shown as ⊔; empty cell = halt and reject)</summary><div class="tm-table" style="overflow-x:auto"></div></details></div>';
    var inp = $(".ti", host), tapeEl = $(".tm-tape", host), statusEl = $(".tm-status", host), tableEl = $(".tm-table", host), speed = $(".tsp", host);
    var tape, headPos, state, steps, halted, timer = null, lastKey = null, minUsed, maxUsed;
    function tableHtml() {
      var h = '<table class="mini-tbl"><thead><tr><th>state</th>' + syms.map(function (y) { return "<th>" + esc(show(y)) + "</th>"; }).join("") + "</tr></thead><tbody>";
      states.forEach(function (s) {
        var tag = accepts.indexOf(s) >= 0 ? " (accept)" : rejects.indexOf(s) >= 0 ? " (reject)" : s === start ? " (start)" : "";
        h += '<tr class="' + (accepts.indexOf(s) >= 0 ? "acc" : "") + '"><td class="st">' + esc(s + tag) + "</td>" + syms.map(function (y) {
          var t = delta[s + "|" + y];
          return '<td data-k="' + esc(s + "|" + y) + '">' + (t ? esc(t.p + ", " + show(t.w) + ", " + t.d) : "") + "</td>";
        }).join("") + "</tr>";
      });
      return h + "</tbody></table>";
    }
    tableEl.innerHTML = tableHtml();
    function load() {
      if (timer) { clearInterval(timer); timer = null; }
      var w = inp.value.trim(); if (w === "ε") w = "";
      tape = {}; Array.from(w).forEach(function (c, i) { tape[i] = c; });
      headPos = 0; state = start; steps = 0; halted = null; lastKey = null; minUsed = 0; maxUsed = Math.max(0, w.length - 1);
      render();
    }
    function read(i) { return tape[i] == null ? B : tape[i]; }
    function step() {
      if (halted) return false;
      if (accepts.indexOf(state) >= 0) { halted = "accept"; render(); return false; }
      if (rejects.indexOf(state) >= 0) { halted = "reject"; render(); return false; }
      var key = state + "|" + read(headPos), t = delta[key];
      if (!t) { halted = "reject-nomove"; render(); return false; }
      tape[headPos] = t.w; state = t.p; lastKey = key; steps++;
      headPos += t.d === "R" ? 1 : t.d === "L" ? -1 : 0;
      minUsed = Math.min(minUsed, headPos); maxUsed = Math.max(maxUsed, headPos);
      if (accepts.indexOf(state) >= 0) halted = "accept";
      else if (rejects.indexOf(state) >= 0) halted = "reject";
      else if (steps >= 20000) halted = "limit";
      render();
      return !halted;
    }
    function render() {
      var lo = Math.min(minUsed, headPos) - 2, hi = Math.max(maxUsed, headPos) + 3;
      if (hi - lo < 14) hi = lo + 14;
      var h = "";
      for (var i = lo; i <= hi; i++) {
        var c = read(i);
        h += '<div class="tm-cell' + (c === B ? " blank" : "") + (i === headPos ? " head" : "") + '"' + (i === headPos ? ' data-st="' + esc(state) + '"' : "") + ">" + esc(show(c)) + "</div>";
      }
      tapeEl.innerHTML = h;
      var msg = "state <b>" + esc(state) + "</b> · reading <b>" + esc(show(read(headPos))) + "</b> · steps " + steps;
      if (halted === "accept") msg += ' · <span class="ok">HALT · ACCEPT</span>';
      else if (halted === "reject") msg += ' · <span class="bad">HALT · REJECT</span>';
      else if (halted === "reject-nomove") msg += ' · <span class="bad">HALT · no move defined → REJECT</span>';
      else if (halted === "limit") msg += ' · <span class="bad">stopped after 20000 steps (may loop forever)</span>';
      statusEl.innerHTML = msg;
      $$("td[data-k]", tableEl).forEach(function (td) { td.classList.toggle("on", td.getAttribute("data-k") === (halted ? lastKey : state + "|" + read(headPos))); });
      var cur = $(".tm-cell.head", tapeEl);
      if (cur && cur.scrollIntoView && timer) { var wrap = $(".tm-wrap", host); wrap.scrollLeft = Math.max(0, cur.offsetLeft - wrap.clientWidth / 2); }
    }
    host.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-a"); if (!a) return;
      if (a === "load") load();
      if (a === "step") { if (halted) load(); else step(); }
      if (a === "end") { if (timer) { clearInterval(timer); timer = null; } if (halted) load(); while (step()) {} }
      if (a === "play") {
        if (timer) { clearInterval(timer); timer = null; return; }
        if (halted) load();
        var tickFn = function () { if (!step()) { clearInterval(timer); timer = null; } };
        timer = setInterval(tickFn, 960 - (+speed.value));
      }
    });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") load(); });
    if (cfg.meta.tests) {
      var tb = $(".tt", host);
      cfg.meta.tests.split(",").forEach(function (t) {
        var b = el("button", { type: "button" }, esc(t.trim() || "ε"));
        b.addEventListener("click", function () { inp.value = t.trim(); load(); while (step()) {} b.className = halted === "accept" ? "ok" : "bad"; });
        tb.appendChild(b);
      });
    }
    load();
  }

  /* ================================================================
     CYK
     ================================================================ */
  function setupCyk(host) {
    var src = srcText(host).replace(/^\n+|\s+$/g, "").replace(/^[ \t]+/gm, "");
    host.textContent = "";
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(host.getAttribute("data-title") || "CYK membership table (grammar must be in CNF)") + '</div><div class="widget-body">' +
      '<div class="w-split"><div><div class="w-note">Grammar in CNF (A → BC | a). Non-terminals: capital letter + optional digits/primes. First rule\'s head is the start symbol.</div><textarea spellcheck="false" style="min-height:110px"></textarea></div>' +
      '<div><div class="w-row"><label class="w-field">String<input type="text" class="ci" value="' + esc(host.getAttribute("data-input") || "") + '"></label><button class="btn" type="button">Fill table</button></div>' +
      '<div class="w-note">Cell in row ℓ, column i holds every variable that derives the substring of length ℓ starting at position i. Click a cell to see why.</div></div></div>' +
      '<div class="cyk-out" style="overflow-x:auto"></div><div class="w-out cyk-why">Click a cell.</div></div>';
    var ta = $("textarea", host); ta.value = src;
    var inp = $(".ci", host), outEl = $(".cyk-out", host), why = $(".cyk-why", host);
    function go() {
      var rules = [], errs = [], startSym = null;
      ta.value.split(/\r?\n/).forEach(function (line) {
        line = line.trim(); if (!line) return;
        var m = line.match(/^([A-Z][\d']*)\s*(?:->|→)\s*(.+)$/);
        if (!m) { errs.push(line); return; }
        if (!startSym) startSym = m[1];
        m[2].split("|").forEach(function (alt) {
          var toks = alt.trim().match(/[A-Z][\d']*|\S/g) || [];
          if (toks.length === 1 && !/^[A-Z]/.test(toks[0])) rules.push({ h: m[1], t: toks[0] });
          else if (toks.length === 2 && /^[A-Z]/.test(toks[0]) && /^[A-Z]/.test(toks[1])) rules.push({ h: m[1], b: toks[0], c: toks[1] });
          else errs.push(m[1] + " → " + alt.trim() + " (not CNF)");
        });
      });
      var w = Array.from(inp.value.trim().replace(/\s+/g, "")), n = w.length;
      if (errs.length) { outEl.innerHTML = '<div class="w-err">Problem: ' + esc(errs.join("; ")) + "</div>"; return; }
      if (!n) { outEl.innerHTML = '<div class="w-err">CYK needs a non-empty string (ε ∈ L only if S → ε is allowed separately).</div>'; return; }
      var V = [], src2 = [];
      for (var l = 1; l <= n; l++) { V[l] = []; src2[l] = []; for (var i = 0; i + l <= n; i++) { V[l][i] = []; src2[l][i] = {}; } }
      for (var i0 = 0; i0 < n; i0++) rules.forEach(function (r) { if (r.t === w[i0] && V[1][i0].indexOf(r.h) < 0) { V[1][i0].push(r.h); src2[1][i0][r.h] = [r.h + " → " + r.t]; } });
      for (var L = 2; L <= n; L++) for (var s = 0; s + L <= n; s++) for (var k = 1; k < L; k++) {
        rules.forEach(function (r) {
          if (!r.b) return;
          if (V[k][s].indexOf(r.b) >= 0 && V[L - k][s + k].indexOf(r.c) >= 0) {
            if (V[L][s].indexOf(r.h) < 0) { V[L][s].push(r.h); src2[L][s][r.h] = []; }
            src2[L][s][r.h].push(r.h + " → " + r.b + r.c + "  with " + r.b + " ⇒* \"" + w.slice(s, s + k).join("") + "\" and " + r.c + " ⇒* \"" + w.slice(s + k, s + L).join("") + "\"");
          }
        });
      }
      var html = '<div class="cyk-grid" style="grid-template-columns:40px repeat(' + n + ', minmax(62px, auto))">';
      for (var LL = n; LL >= 1; LL--) {
        html += '<div class="cyk-head">ℓ=' + LL + "</div>";
        for (var c = 0; c < n; c++) {
          if (c + LL > n) { html += "<div></div>"; continue; }
          var set = V[LL][c], top = LL === n;
          html += '<div class="cyk-cell' + (set.length ? "" : " empty") + (top ? " top " + (set.indexOf(startSym) >= 0 ? "yes" : "no") : "") + '" data-l="' + LL + '" data-i="' + c + '">' + (set.length ? esc("{" + set.join(",") + "}") : "∅") + "</div>";
        }
      }
      html += "<div></div>" + w.map(function (ch, i) { return '<div class="cyk-head">' + esc(ch) + '<br><span class="muted small">' + (i + 1) + "</span></div>"; }).join("") + "</div>";
      var okS = V[n][0].indexOf(startSym) >= 0;
      html += '<div class="tm-status">' + (okS ? '<span class="ok">✓ ' + esc(startSym) + " ∈ top cell → \"" + esc(w.join("")) + "\" ∈ L(G)</span>" : '<span class="bad">✗ ' + esc(startSym) + " ∉ top cell → \"" + esc(w.join("")) + "\" ∉ L(G)</span>") + "</div>";
      outEl.innerHTML = html;
      $$(".cyk-cell", outEl).forEach(function (cell) {
        cell.addEventListener("click", function () {
          $$(".cyk-cell", outEl).forEach(function (x) { x.classList.remove("sel"); });
          cell.classList.add("sel");
          var l = +cell.getAttribute("data-l"), i = +cell.getAttribute("data-i");
          var sub = w.slice(i, i + l).join("");
          var s = src2[l][i], keys = Object.keys(s);
          why.innerHTML = "Substring \"" + esc(sub) + "\" (positions " + (i + 1) + "–" + (i + l) + "): " +
            (keys.length ? "\n" + keys.map(function (h) { return '<span class="k">' + esc(h) + "</span>: " + esc(s[h].join(" ; ")); }).join("\n") : "no variable derives it.");
        });
      });
    }
    $("button", host).addEventListener("click", go);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    go();
  }

  /* ================================================================
     Regular-expression lab
     ================================================================ */
  function reToJs(re, sigma) {
    var out = "", bad = null;
    Array.from(re.replace(/\s+/g, "")).forEach(function (ch) {
      if (ch === "+" || ch === "|" || ch === "∪") out += "|";
      else if (ch === "*" || ch === "(" || ch === ")") out += ch;
      else if (ch === "⁺") out += "+";
      else if (ch === "ε" || ch === "λ") out += "";
      else if (ch === "∅" || ch === "φ") out += "(?!)";
      else if (ch === "·" || ch === ".") out += "";
      else if (sigma.indexOf(ch) >= 0) out += ch.replace(/[\\^$.|?*+()[\]{}]/g, "\\$&");
      else bad = ch;
    });
    if (bad) throw new Error('Symbol "' + bad + '" is not in Σ or not an operator.');
    out = out.replace(/\(\)/g, "(?:)");
    return new RegExp("^(?:" + out + ")$");
  }
  function setupReLab(host) {
    host.classList.add("widget");
    var r1 = host.getAttribute("data-r1") || "(a+b)*abb", r2 = host.getAttribute("data-r2") || "";
    host.innerHTML = '<div class="widget-head">' + esc(host.getAttribute("data-title") || "Regular-expression lab") + '</div><div class="widget-body">' +
      '<div class="w-note">Notation: + (or |) union, juxtaposition concatenation, * star, ⁺ one-or-more, ε empty string, ∅ empty set. Symbols must be in Σ.</div>' +
      '<div class="w-row"><label class="w-field" style="flex:1">R₁<input type="text" class="r1" value="' + esc(r1) + '" style="width:100%"></label>' +
      '<label class="w-field" style="flex:1">R₂ (optional, to compare)<input type="text" class="r2" value="' + esc(r2) + '" style="width:100%"></label></div>' +
      '<div class="w-row"><label class="w-field">Σ<input type="text" class="sg" value="' + esc(host.getAttribute("data-sigma") || "ab") + '" style="width:80px"></label>' +
      '<label class="w-field">max length n<input type="number" class="nn" min="0" max="14" value="' + esc(host.getAttribute("data-n") || "6") + '" style="width:80px"></label>' +
      '<button class="btn" type="button">Evaluate</button></div><div class="w-out"></div></div>';
    var out = $(".w-out", host);
    function go() {
      var sigma = Array.from($(".sg", host).value.replace(/[\s,{}]/g, ""));
      var n = Math.min(14, Math.max(0, +$(".nn", host).value || 0));
      var a = $(".r1", host).value.trim(), b = $(".r2", host).value.trim();
      try {
        var A = reToJs(a, sigma), Bx = b ? reToJs(b, sigma) : null;
        var all = enumerate(sigma, n, 40000).map(function (w) { return w.join(""); });
        var inA = all.filter(function (w) { return A.test(w); });
        var counts = [];
        for (var l = 0; l <= n; l++) counts.push(inA.filter(function (w) { return w.length === l; }).length);
        var html = '<span class="k">L(R₁) up to length ' + n + ":</span> " + inA.length + " strings. Per length 0.." + n + ": [" + counts.join(", ") + "]\n" +
          "First strings: " + esc(inA.slice(0, 40).map(function (w) { return w || "ε"; }).join(", ") || "none") + (inA.length > 40 ? ", …" : "");
        if (Bx) {
          var diff = all.filter(function (w) { return A.test(w) !== Bx.test(w); });
          html += "\n\n" + (diff.length ? '<span class="bad">✗ Not equivalent.</span> Shortest difference: "' + esc(diff[0] || "ε") + '" is ' + (A.test(diff[0]) ? "in R₁ but not R₂" : "in R₂ but not R₁") + "." :
            '<span class="ok">✓ Same language on every string up to length ' + n + ".</span> (Strong evidence, not a proof: prove with identities or by comparing minimal DFAs.)");
        }
        out.innerHTML = html;
      } catch (err) { out.innerHTML = '<span class="bad">' + esc(err.message) + "</span>"; }
    }
    $("button", host).addEventListener("click", go);
    $$("input", host).forEach(function (i) { i.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); });
    go();
  }

  /* ================================================================
     PCP solver (bounded breadth-first search)
     ================================================================ */
  function setupPcp(host) {
    var src = srcText(host).replace(/^\n+|\s+$/g, "").replace(/^[ \t]+/gm, "");
    host.textContent = "";
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(host.getAttribute("data-title") || "PCP solver (bounded search)") + '</div><div class="widget-body">' +
      '<div class="w-split"><div><div class="w-note">One domino per line: <code>top bottom</code>. Dominoes are numbered 1, 2, … in order.</div><textarea spellcheck="false" style="min-height:100px"></textarea></div>' +
      '<div><div class="w-row"><label class="w-field">max dominoes<input type="number" class="pd" value="12" min="1" max="30" style="width:80px"></label><button class="btn" type="button">Search</button></div>' +
      '<div class="w-note">PCP is undecidable, so no program can always answer. This one only searches up to a bound: "no solution found" proves nothing beyond that bound.</div></div></div>' +
      '<div class="w-out"></div></div>';
    var ta = $("textarea", host); ta.value = src;
    var out = $(".w-out", host);
    function go() {
      var pairs = ta.value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { var p = l.split(/\s+/); return [p[0] === "ε" ? "" : p[0], (p[1] || "") === "ε" ? "" : (p[1] || "")]; });
      var maxD = Math.max(1, Math.min(30, +$(".pd", host).value || 12));
      // state: overhang string with side (T = top longer, B = bottom longer)
      var queue = [], seen = {}, found = null, explored = 0;
      pairs.forEach(function (p, i) {
        var t = p[0], b = p[1];
        if (t.indexOf(b) === 0 || b.indexOf(t) === 0) {
          var side = t.length >= b.length ? "T" : "B", over = side === "T" ? t.slice(b.length) : b.slice(t.length);
          queue.push({ side: side, over: over, seq: [i + 1] });
        }
      });
      while (queue.length && !found && explored < 200000) {
        var c = queue.shift(); explored++;
        if (c.over === "") { found = c.seq; break; }
        if (c.seq.length >= maxD) continue;
        for (var i = 0; i < pairs.length; i++) {
          var t = pairs[i][0], b = pairs[i][1], top, bot;
          if (c.side === "T") { top = c.over + t; bot = b; } else { top = t; bot = c.over + b; }
          if (top.indexOf(bot) !== 0 && bot.indexOf(top) !== 0) continue;
          var side = top.length >= bot.length ? "T" : "B";
          var over = side === "T" ? top.slice(bot.length) : bot.slice(top.length);
          var key = side + ":" + over;
          if (over.length > 40) continue;
          if (seen[key] && seen[key] <= c.seq.length + 1) continue;
          seen[key] = c.seq.length + 1;
          queue.push({ side: side, over: over, seq: c.seq.concat([i + 1]) });
        }
      }
      if (found) {
        var T = found.map(function (k) { return pairs[k - 1][0]; }).join(""), Bt = found.map(function (k) { return pairs[k - 1][1]; }).join("");
        out.innerHTML = '<span class="ok">✓ Match found</span> with index sequence ' + found.join(", ") + "\n" +
          "top:    " + esc(found.map(function (k) { return pairs[k - 1][0] || "ε"; }).join(" | ")) + "  = " + esc(T) + "\n" +
          "bottom: " + esc(found.map(function (k) { return pairs[k - 1][1] || "ε"; }).join(" | ")) + "  = " + esc(Bt);
      } else {
        out.innerHTML = '<span class="bad">No match with at most ' + maxD + " dominoes</span> (" + explored + " partial matches explored)." +
          (pairs.length && pairs.every(function (p) { return p[0].length > p[1].length; }) ? "\nEvery top is longer than its bottom, so no match can exist at all." : "") +
          (pairs.length && pairs.every(function (p) { return p[0].length < p[1].length; }) ? "\nEvery bottom is longer than its top, so no match can exist at all." : "");
      }
    }
    $("button", host).addEventListener("click", go);
    go();
  }

  /* ================================================================
     Classification drill
     ================================================================ */
  function setupDrill(host) {
    var opts = (host.getAttribute("data-options") || "").split("|").map(function (s) { return s.trim(); });
    var items = $$(".drill-item", host).map(function (d) { return { html: d.innerHTML, a: d.getAttribute("data-a"), why: d.getAttribute("data-why") || "" }; });
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(host.getAttribute("data-title") || "Classification drill") + '</div><div class="widget-body">' +
      '<div class="drill-card"></div><div class="choice-row"></div><div class="drill-why w-out">Pick an answer.</div>' +
      '<div class="drill-meta"><span class="dscore">Score: 0 / 0</span><span><button class="btn ghost sm" type="button" data-a="shuffle">Shuffle</button> <button class="btn sm" type="button" data-a="next">Next →</button></span></div></div>';
    var card = $(".drill-card", host), row = $(".choice-row", host), why = $(".drill-why", host), sc = $(".dscore", host);
    var order = items.map(function (_, i) { return i; }), pos = 0, score = 0, seen = 0, answered = false;
    function shuffle() { order.sort(function () { return Math.random() - 0.5; }); pos = 0; showQ(); }
    opts.forEach(function (o) {
      var b = el("button", { type: "button" }, esc(o));
      b.addEventListener("click", function () {
        if (answered) return; answered = true; seen++;
        var it = items[order[pos]], ok = o === it.a;
        if (ok) score++;
        b.classList.add(ok ? "correct" : "wrong");
        $$("button", row).forEach(function (x) { if (x.textContent === it.a) x.classList.add("correct"); });
        why.innerHTML = (ok ? '<span class="ok">✓ Correct.</span> ' : '<span class="bad">✗ Answer: ' + esc(it.a) + ".</span> ") + it.why;
        sc.textContent = "Score: " + score + " / " + seen + "  ·  item " + (pos + 1) + " of " + items.length;
      });
      row.appendChild(b);
    });
    function showQ() {
      answered = false;
      $$("button", row).forEach(function (b) { b.classList.remove("correct", "wrong"); });
      card.innerHTML = items[order[pos]].html;
      why.textContent = "Pick an answer.";
    }
    host.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-a");
      if (a === "next") { pos = (pos + 1) % items.length; showQ(); }
      if (a === "shuffle") shuffle();
    });
    if (items.length) shuffle();
  }

  /* ================================================================
     boot
     ================================================================ */
  window.TOC = { parseFA: parseFA, faTables: faTables, closure: closure, move: move, acceptsFA: acceptsFA, enumerate: enumerate, reToJs: reToJs };

  function safe(fn, node) {
    try { fn(node); } catch (err) { node.innerHTML = '<div class="w-err">Widget error: ' + esc(err.message) + "</div>"; if (window.console) console.error(err); }
    node.classList.add("ready");
  }
  buildSidebar();
  buildToc();
  buildDoneToggle();
  buildPager();
  $$(".mcq").forEach(setupMcq);
  $$(".nat[data-answer]").forEach(setupNat);
  $$(".fa").forEach(function (n) { safe(setupFA, n); });
  $$(".nfa2dfa").forEach(function (n) { safe(setupNfa2Dfa, n); });
  $$(".dfamin").forEach(function (n) { safe(setupDfaMin, n); });
  $$(".pda-sim").forEach(function (n) { safe(setupPda, n); });
  $$(".tm-sim").forEach(function (n) { safe(setupTm, n); });
  $$(".cyk-sim").forEach(function (n) { safe(setupCyk, n); });
  $$(".re-lab").forEach(function (n) { safe(setupReLab, n); });
  $$(".pcp-sim").forEach(function (n) { safe(setupPcp, n); });
  $$(".drill").forEach(function (n) { safe(setupDrill, n); });
  window.addEventListener("beforeprint", function () { $$("details").forEach(function (d) { d.open = true; }); });
})();
