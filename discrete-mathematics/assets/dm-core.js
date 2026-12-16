/* =====================================================================
   GATE CSE · Discrete Mathematics — core
   ---------------------------------------------------------------------
   Page shell (same contract as the OS / CN / TOC / CD / DB notes): sidebar, on-page
   TOC, scroll-spy, pager, theme toggle, progress, MCQ / MSQ / NAT checking,
   drill widget. Shared helpers for the widget modules:
     DM.register(cls, setupFn)    widgets are set up on DOMContentLoaded
     DM.util                      $, $$, el, esc, fmt, nums, srcText, shell …
     DM.treeSVG(root, opt)        draws binary / general trees as SVG
     DM.stepper(host, n, render)  ⏮ ◀ ▶ ⏭ ⏯ step controls
   Module files: dm-logic.js, dm-sets.js, dm-alg.js, dm-graph.js, dm-count.js (see BLUEPRINT.md).
   ===================================================================== */
(function () {
  "use strict";

  var CHAPTERS = [
    { n: "00", file: "index.html",                        title: "Hub & Study Plan",                    group: "Start" },
    { n: "01", file: "01-propositional-logic.html",       title: "Propositional Logic",                 group: "Logic" },
    { n: "02", file: "02-first-order-logic.html",         title: "First-Order (Predicate) Logic",       group: "Logic" },
    { n: "03", file: "03-sets-relations.html",            title: "Sets & Relations",                    group: "Sets & structures" },
    { n: "04", file: "04-functions.html",                 title: "Functions & Countability",            group: "Sets & structures" },
    { n: "05", file: "05-posets-lattices.html",           title: "Partial Orders & Lattices",           group: "Sets & structures" },
    { n: "06", file: "06-monoids-groups.html",            title: "Monoids & Groups",                    group: "Sets & structures" },
    { n: "07", file: "07-graph-basics-trees.html",        title: "Graphs: Basics, Isomorphism & Trees", group: "Graph theory" },
    { n: "08", file: "08-connectivity-euler-planar.html", title: "Connectivity, Euler, Hamilton, Planarity", group: "Graph theory" },
    { n: "09", file: "09-matching-covering.html",         title: "Matching, Covers & Independence",     group: "Graph theory" },
    { n: "10", file: "10-graph-colouring.html",           title: "Graph Colouring",                     group: "Graph theory" },
    { n: "11", file: "11-counting.html",                  title: "Counting: P&C, Pigeonhole, PIE",      group: "Combinatorics" },
    { n: "12", file: "12-recurrence-relations.html",      title: "Recurrence Relations",                group: "Combinatorics" },
    { n: "13", file: "13-generating-functions.html",      title: "Generating Functions",                group: "Combinatorics" },
    { n: "14", file: "14-exam-toolkit.html",              title: "Exam Toolkit & Mock Test",            group: "Revision" }
  ];

  var DONE_KEY = "dm-done-v1";
  var THEME_KEY = "dm-theme";
  var page = (document.body && document.body.getAttribute("data-page")) || "00";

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
  function fmt(x) {
    if (typeof x !== "number") return String(x);
    if (x === Infinity) return "∞";
    if (x === -Infinity) return "−∞";
    if (!isFinite(x)) return String(x);
    return String(Math.round(x * 10000) / 10000);
  }
  function nums(s) { return String(s || "").split(/[\s,]+/).filter(Boolean).map(Number); }
  function toks(s) { return String(s || "").split(/[\s,]+/).filter(Boolean); }
  function srcText(node) {
    return (node.textContent || "").split("\n").map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.indexOf("//") !== 0; });
  }
  /* Wraps a host div as a widget and returns its body element. Keeps the original
     body text available as host.__src (read it before calling shell). */
  function shell(host, title) {
    host.classList.add("widget");
    var t = host.getAttribute("data-title") || title;
    host.innerHTML = '<div class="widget-head">' + esc(t) + '</div><div class="widget-body"></div>';
    return $(".widget-body", host);
  }
  function field(label, inner) { return '<label class="w-field">' + label + inner + "</label>"; }
  function select(cls, options, cur) {
    return '<select class="' + cls + '">' + options.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(t) + "</option>";
    }).join("") + "</select>";
  }
  function table(head, rows, opt) {
    opt = opt || {};
    var h = '<div class="tbl-wrap"><table class="tbl dense' + (opt.cls ? " " + opt.cls : "") + '">';
    if (head) h += "<thead><tr>" + head.map(function (x) { return "<th>" + x + "</th>"; }).join("") + "</tr></thead>";
    h += "<tbody>" + rows.map(function (r, i) {
      var cls = opt.hl && opt.hl(i) ? ' class="hl"' : "";
      return "<tr" + cls + ">" + r.map(function (x) { return "<td>" + x + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
    return h;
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
    var html = '<a class="brand" href="index.html"><span class="brand-mark">DM</span>' +
      '<span class="brand-text"><b>Discrete Maths</b><span>GATE CSE · deep notes</span></span></a>' +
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

  /* static array strips: <div class="arr-strip" data-idx="0"><span>5</span>…</div> */
  function setupStrip(host) {
    var base = host.getAttribute("data-idx");
    if (base == null || host.classList.contains("indexed")) return;
    host.classList.add("indexed");
    $$(":scope > span", host).forEach(function (s, i) { s.setAttribute("data-i", +base + i); });
  }

  /* ================================================================
     DRILL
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
     TREE DRAWER
     node = { label, kids: [node|null, …], cls?, sub?, edge? }
       binary: true   → kids are [left, right]; nulls keep their side
       x positions: binary → inorder rank; general → leaf order (parents centred)
     opt: { binary, r (radius), dx, dy, maxW, edgeLabel(node, i), title }
     returns an SVG string (theme classes only).
     ================================================================ */
  function treeSVG(root, opt) {
    opt = opt || {};
    if (!root) return '<div class="w-note">(empty tree)</div>';
    var r = opt.r || 17, dx = opt.dx || (2 * r + 10), dy = opt.dy || 58;
    var nodes = [], edges = [], next = 0, maxD = 0;
    function place(n, d) {
      if (d > maxD) maxD = d;
      var me = { n: n, d: d };
      var kids = n.kids || [];
      if (opt.binary) {
        var L = kids[0], R = kids[1];
        var lp = L ? place(L, d + 1) : null;
        if (!L && R) next += 0.5;
        me.x = next++;
        if (L && !R) next += 0.5;
        var rp = R ? place(R, d + 1) : null;
        if (lp) edges.push([me, lp, 0]);
        if (rp) edges.push([me, rp, 1]);
      } else {
        var placed = kids.filter(Boolean).map(function (k, i) { var p = place(k, d + 1); edges.push([me, p, i]); return p; });
        if (!placed.length) me.x = next++;
        else me.x = (placed[0].x + placed[placed.length - 1].x) / 2;
      }
      nodes.push(me);
      return me;
    }
    place(root, 0);
    var minX = Infinity, maxX = -Infinity;
    nodes.forEach(function (p) { if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; });
    var W = (maxX - minX) * dx + 2 * r + 24, H = maxD * dy + 2 * r + 24 + (opt.extraH || 0);
    function X(p) { return 12 + r + (p.x - minX) * dx; }
    function Y(p) { return 12 + r + p.d * dy; }
    var s = '<svg class="tree-svg" viewBox="0 0 ' + Math.max(W, 60) + " " + H + '" style="max-width:' + Math.min(Math.max(W, 60) * 1.15, opt.maxW || 900) + 'px" role="img" aria-label="' + esc(opt.title || "tree") + '">';
    edges.forEach(function (e) {
      var a = e[0], b = e[1];
      s += '<line class="tedge' + (b.n.edgeCls ? " " + b.n.edgeCls : "") + '" x1="' + X(a) + '" y1="' + Y(a) + '" x2="' + X(b) + '" y2="' + Y(b) + '"/>';
      var lab = opt.edgeLabel ? opt.edgeLabel(b.n, e[2]) : null;
      if (lab != null) s += '<text class="tedge-lbl" x="' + ((X(a) + X(b)) / 2 + (e[2] ? 7 : -7)) + '" y="' + ((Y(a) + Y(b)) / 2) + '" text-anchor="' + (e[2] ? "start" : "end") + '">' + esc(lab) + "</text>";
    });
    nodes.forEach(function (p) {
      var lbl = String(p.n.label);
      var wide = lbl.length > 3;
      if (wide) s += '<rect class="tnode ' + (p.n.cls || "") + '" x="' + (X(p) - Math.max(r, lbl.length * 4 + 6)) + '" y="' + (Y(p) - r + 2) + '" width="' + 2 * Math.max(r, lbl.length * 4 + 6) + '" height="' + (2 * r - 4) + '" rx="9"/>';
      else s += '<circle class="tnode ' + (p.n.cls || "") + '" cx="' + X(p) + '" cy="' + Y(p) + '" r="' + r + '"/>';
      s += '<text class="tlabel" x="' + X(p) + '" y="' + (Y(p) + 4.5) + '">' + esc(lbl) + "</text>";
      if (p.n.sub != null) s += '<text class="tsub" x="' + X(p) + '" y="' + (Y(p) + r + 12) + '">' + esc(p.n.sub) + "</text>";
    });
    return s + "</svg>";
  }

  /* ================================================================
     STEPPER: controls for frame-by-frame widgets.
     stepper(container, count, render(i)) → { go(i), cur() }
     ================================================================ */
  function stepper(container, count, render, opt) {
    opt = opt || {};
    var bar = el("div", { class: "stepper" },
      '<button class="btn ghost sm" type="button" data-s="first" title="First step">⏮</button>' +
      '<button class="btn ghost sm" type="button" data-s="prev" title="Previous step">◀</button>' +
      '<button class="btn sm" type="button" data-s="play" title="Play / pause">▶ Play</button>' +
      '<button class="btn ghost sm" type="button" data-s="next" title="Next step">▶</button>' +
      '<button class="btn ghost sm" type="button" data-s="last" title="Last step">⏭</button>' +
      '<input type="range" min="0" value="0" aria-label="Step">' +
      '<span class="step-lbl"></span>');
    container.appendChild(bar);
    var range = $("input", bar), lbl = $(".step-lbl", bar), playB = $('[data-s="play"]', bar);
    var i = 0, timer = null;
    range.max = Math.max(0, count - 1);
    function go(k) {
      i = Math.max(0, Math.min(count - 1, k));
      range.value = i;
      lbl.textContent = "Step " + (i + 1) + " / " + count;
      render(i);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; playB.textContent = "▶ Play"; } }
    bar.addEventListener("click", function (e) {
      var s = e.target.getAttribute && e.target.getAttribute("data-s"); if (!s) return;
      if (s === "first") { stop(); go(0); }
      if (s === "prev") { stop(); go(i - 1); }
      if (s === "next") { stop(); go(i + 1); }
      if (s === "last") { stop(); go(count - 1); }
      if (s === "play") {
        if (timer) { stop(); return; }
        if (i >= count - 1) go(0);
        playB.textContent = "⏸ Pause";
        timer = setInterval(function () { if (i >= count - 1) stop(); else go(i + 1); }, opt.ms || 700);
      }
    });
    range.addEventListener("input", function () { stop(); go(+range.value); });
    go(opt.start != null ? opt.start : 0);
    return { go: go, cur: function () { return i; }, stop: stop, bar: bar };
  }

  /* ================================================================
     LAYERED GRAPH DRAWER (flow graphs, DAGs, automata)
     g = { nodes: [{ id, label ("\n" for lines), cls?, sub? }], edges: [{ from, to, label?, cls? }] }
     opt: { title, maxW, gapX, gapY, mono (default true), align: "top"|"leaves-bottom" }
     Layering: longest path from the sources over the DFS tree / forward edges;
     edges that go up (back edges) are drawn as curves on the right.
     ================================================================ */
  function graphSVG(g, opt) {
    opt = opt || {};
    var N = g.nodes.length;
    if (!N) return '<div class="w-note">(empty graph)</div>';
    var idx = {}; g.nodes.forEach(function (n, i) { idx[n.id] = i; });
    var out = g.nodes.map(function () { return []; }), inn = g.nodes.map(function () { return []; });
    var E = g.edges.filter(function (e) { return idx[e.from] != null && idx[e.to] != null; });
    E.forEach(function (e) { out[idx[e.from]].push(idx[e.to]); inn[idx[e.to]].push(idx[e.from]); });
    // DFS from sources (or node 0) to classify back edges
    var state = new Array(N).fill(0), back = {};
    function dfs(u) {
      state[u] = 1;
      out[u].forEach(function (v) { if (state[v] === 1) back[u + ">" + v] = 1; else if (!state[v]) dfs(v); });
      state[u] = 2;
    }
    var roots = []; for (var i = 0; i < N; i++) if (!inn[i].length) roots.push(i);
    if (opt.root != null && idx[opt.root] != null) roots.unshift(idx[opt.root]);
    if (!roots.length) roots.push(0);
    roots.forEach(function (r) { if (!state[r]) dfs(r); });
    for (i = 0; i < N; i++) if (!state[i]) dfs(i);
    // longest-path ranks over forward edges
    var rank = new Array(N).fill(0), changed = true, guard = 0;
    while (changed && guard++ < N + 2) {
      changed = false;
      E.forEach(function (e) {
        var a = idx[e.from], b = idx[e.to];
        if (a === b || back[a + ">" + b]) return;
        if (rank[b] < rank[a] + 1) { rank[b] = rank[a] + 1; changed = true; }
      });
    }
    var maxR = Math.max.apply(null, rank);
    var layers = []; for (i = 0; i <= maxR; i++) layers.push([]);
    for (i = 0; i < N; i++) layers[rank[i]].push(i);
    // sizes
    var mono = opt.mono !== false, cw = mono ? 7.4 : 7, lh = 15;
    var W = [], H = [], lines = [];
    g.nodes.forEach(function (n, k) {
      var L = String(n.label).split("\n"); lines.push(L);
      var w = 0; L.forEach(function (l) { if (l.length > w) w = l.length; });
      W.push(Math.max(opt.minW || 34, w * cw + 18)); H.push(Math.max(opt.minH || 30, L.length * lh + 12));
    });
    // order inside layers: barycentre sweeps
    var pos = new Array(N);
    layers.forEach(function (Ls) { Ls.forEach(function (v, j) { pos[v] = j; }); });
    for (var sweep = 0; sweep < 4; sweep++) {
      for (var r = 1; r <= maxR; r++) {
        var bmap = {};
        layers[r].forEach(function (v) {
          var ps = inn[v].filter(function (u) { return rank[u] < rank[v]; });
          bmap[v] = ps.length ? ps.reduce(function (s, u) { return s + pos[u]; }, 0) / ps.length : pos[v];
        });
        layers[r].sort(function (a, b) { return bmap[a] - bmap[b] || a - b; });
        layers[r].forEach(function (v, j) { pos[v] = j; });
      }
    }
    // x placement: sequential, then pull towards parents' centres
    var gapX = opt.gapX || 26, gapY = opt.gapY || 42;
    var X = new Array(N), Y = new Array(N);
    var rowY = 14;
    layers.forEach(function (Ls, r) {
      var h = 0; Ls.forEach(function (v) { if (H[v] > h) h = H[v]; });
      Ls.forEach(function (v) { Y[v] = rowY + h / 2; });
      Ls.__h = h; rowY += h + gapY;
    });
    var totalH = rowY - gapY + 18;   // room for a sub-label (baseline 13px below the box) and its descenders
    var widest = 0;
    layers.forEach(function (Ls) {
      var w = Ls.reduce(function (s, v) { return s + W[v]; }, 0) + gapX * (Ls.length - 1);
      if (w > widest) widest = w;
    });
    layers.forEach(function (Ls) {
      var w = Ls.reduce(function (s, v) { return s + W[v]; }, 0) + gapX * (Ls.length - 1);
      var x = 14 + (widest - w) / 2;
      Ls.forEach(function (v) { X[v] = x + W[v] / 2; x += W[v] + gapX; });
    });
    function relax(Ls, wantOf) {
      // move each node toward its wanted x keeping order and gaps
      var want = Ls.map(wantOf);
      for (var j = 0; j < Ls.length; j++) X[Ls[j]] = want[j] == null ? X[Ls[j]] : want[j];
      for (j = 1; j < Ls.length; j++) {
        var a = Ls[j - 1], b = Ls[j], min = X[a] + W[a] / 2 + gapX + W[b] / 2;
        if (X[b] < min) X[b] = min;
      }
      for (j = Ls.length - 2; j >= 0; j--) {
        var c = Ls[j], d = Ls[j + 1], max = X[d] - W[d] / 2 - gapX - W[c] / 2;
        if (X[c] > max) X[c] = max;
      }
    }
    for (var it = 0; it < 3; it++) {
      for (r = 1; r <= maxR; r++) relax(layers[r], function (v) {
        var ps = inn[v].filter(function (u) { return rank[u] < rank[v]; });
        return ps.length ? ps.reduce(function (s, u) { return s + X[u]; }, 0) / ps.length : null;
      });
      for (r = maxR - 1; r >= 0; r--) relax(layers[r], function (v) {
        var cs = out[v].filter(function (u) { return rank[u] > rank[v]; });
        return cs.length ? cs.reduce(function (s, u) { return s + X[u]; }, 0) / cs.length : null;
      });
    }
    var minX = Infinity, maxX = -Infinity;
    for (i = 0; i < N; i++) { minX = Math.min(minX, X[i] - W[i] / 2); maxX = Math.max(maxX, X[i] + W[i] / 2); }
    var shift = 14 - minX; for (i = 0; i < N; i++) X[i] += shift;
    var backCount = 0; Object.keys(back).forEach(function () { backCount++; });
    var selfCount = E.filter(function (e) { return e.from === e.to; }).length;
    var totalW = maxX - minX + 28 + (backCount || selfCount ? 40 + 14 * backCount : 0);
    var s = '<svg class="graph-svg layered" viewBox="0 0 ' + Math.round(totalW) + " " + Math.round(totalH) + '" style="max-width:' +
      Math.min(Math.round(totalW * 1.05), opt.maxW || 900) + 'px" role="img" aria-label="' + esc(opt.title || "graph") + '">';
    var labels = "", bk = 0;
    E.forEach(function (e) {
      var a = idx[e.from], b = idx[e.to], cls = "gedge" + (e.cls ? " " + e.cls : "");
      var mk = ' marker-end="url(#arr)"', lx, ly;
      if (a === b) {
        var x0 = X[a] + W[a] / 2, y0 = Y[a];
        s += '<path class="' + cls + '" d="M' + x0 + "," + (y0 - 6) + " C" + (x0 + 34) + "," + (y0 - 26) + " " + (x0 + 34) + "," + (y0 + 26) + " " + x0 + "," + (y0 + 6) + '"' + mk + "/>";
        lx = x0 + 30; ly = y0;
      } else if (rank[b] > rank[a]) {
        var x1 = X[a], y1 = Y[a] + H[a] / 2, x2 = X[b], y2 = Y[b] - H[b] / 2 - 2;
        if (e.port != null) x1 = X[a] - W[a] / 2 + W[a] * e.port;
        s += '<line class="' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"' + mk + "/>";
        lx = (x1 + x2) / 2; ly = (y1 + y2) / 2;
      } else {
        bk++;
        var xa = X[a] + W[a] / 2, ya = Y[a], xb = X[b] + W[b] / 2 + 2, yb = Y[b];
        var ox = Math.max(xa, xb) + 22 + 14 * bk;
        s += '<path class="' + cls + ' back" d="M' + xa + "," + ya + " C" + ox + "," + ya + " " + ox + "," + yb + " " + xb + "," + yb + '"' + mk + "/>";
        lx = ox - 4; ly = (ya + yb) / 2;
      }
      if (e.label != null && e.label !== "") labels += '<text class="gw" x="' + lx + '" y="' + (ly + 4) + '">' + esc(e.label) + "</text>";
    });
    g.nodes.forEach(function (n, k) {
      s += '<rect class="gbox ' + (n.cls || "") + '" x="' + (X[k] - W[k] / 2) + '" y="' + (Y[k] - H[k] / 2) + '" width="' + W[k] + '" height="' + H[k] + '" rx="' + (n.round ? H[k] / 2 : 7) + '"/>';
      var L = lines[k], y0 = Y[k] - (L.length - 1) * lh / 2 + 4.5;
      L.forEach(function (l, j) {
        var left = L.length > 1 && opt.leftAlign !== false;
        s += '<text class="gtext' + (j === 0 && n.head ? " head" : "") + '" x="' + (left ? X[k] - W[k] / 2 + 9 : X[k]) + '" y="' + (y0 + j * lh) + '"' + (left ? ' style="text-anchor:start"' : "") + ">" + esc(l) + "</text>";
      });
      if (n.sub != null && n.sub !== "") s += '<text class="gsub" x="' + X[k] + '" y="' + (Y[k] + H[k] / 2 + 13) + '">' + esc(n.sub) + "</text>";
    });
    return s + labels + "</svg>";
  }

  /* ================================================================
     WIDGET SOURCE + EDITOR
     widgetSrc(host) → raw text: <script class="dm-data" id=data-src> block (if any) + host body.
       Call it BEFORE shell() replaces the host's HTML.
     editor(body, text, run, opt) builds  [textarea][Run][Reset]  + output div and calls
       run(text, outDiv) now and on every Run (errors are caught and shown).
       opt: { rows, static (no textarea), label, extra (html placed before the buttons) }
       returns { out, ta, rerun() }.
     ================================================================ */
  function widgetSrc(host) {
    var id = host.getAttribute("data-src"), txt = "";
    if (id) {
      var blk = document.getElementById(id);
      if (blk) txt = blk.textContent.replace(/^\n+/, "") + "\n";
    }
    var own = host.__src != null ? host.__src : host.textContent;
    return (txt + own).replace(/^\s*\n/, "").replace(/\s+$/, "");
  }
  function editor(body, text, run, opt) {
    opt = opt || {};
    var lines = String(text).split("\n").length;
    var wrap = el("div", { class: "w-editor" });
    var ta = null;
    if (!opt.static) {
      wrap.innerHTML = (opt.label ? '<div class="w-note">' + opt.label + "</div>" : "") +
        '<textarea class="w-src" spellcheck="false" rows="' + Math.min(Math.max(opt.rows || lines, 2), 16) + '"></textarea>' +
        '<div class="w-btns">' + (opt.extra || "") + '<button class="btn sm" type="button" data-e="run">▶ Run</button>' +
        '<button class="btn ghost sm" type="button" data-e="reset">Reset</button></div>';
      ta = $("textarea", wrap); ta.value = text;
    }
    var out = el("div", { class: "w-result" });
    body.appendChild(wrap); body.appendChild(out);
    function go() {
      var src = ta ? ta.value : text;
      out.innerHTML = "";
      try { run(src, out); } catch (err) {
        out.innerHTML = '<div class="w-err">' + esc(err.message || String(err)) + "</div>";
        if (window.console && !err.userError) console.warn(err);
      }
    }
    wrap.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-e");
      if (a === "run") go();
      if (a === "reset") { ta.value = text; go(); }
    });
    if (ta) ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } });
    go();
    return { out: out, ta: ta, rerun: go };
  }
  /* user-facing error (shown without a console warning) */
  function uerr(msg) { var e = new Error(msg); e.userError = true; return e; }

  /* ================================================================
     SAFE EXPRESSION EVALUATOR (integers / booleans)
     DM.expr.compile(src) → { fn(env) → value, vars: [names used] }
       numbers, names (env lookup), ( ), unary - ! not ¬
       ^ (power, right assoc)  * / (exact) // or div (floor div)  % or mod (non-negative mod)
       + -   comparisons = == != <> ≠ < <= ≤ > >= ≥
       a | b  ("a divides b", b % a == 0; 0 | b only for b = 0)
       and && ∧   or || ∨   xor ⊕   implies → ->   iff ↔ <->
       functions: gcd lcm abs min max floor ceil sqrt mod pow
       cond ? a : b
     Throws Error("…") with a readable message on bad input.
     ================================================================ */
  var expr = (function () {
    var FN = {
      gcd: function (a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; },
      lcm: function (a, b) { if (!a || !b) return 0; return Math.abs(a * b) / FN.gcd(a, b); },
      abs: Math.abs, floor: Math.floor, ceil: Math.ceil, sqrt: Math.sqrt,
      min: function () { return Math.min.apply(null, arguments); },
      max: function () { return Math.max.apply(null, arguments); },
      mod: function (a, n) { return ((a % n) + n) % n; },
      pow: Math.pow
    };
    function lex(src) {
      var t = [], i = 0, s = String(src);
      var multi = ["<->", "->", "//", "==", "!=", "<>", "<=", ">=", "&&", "||"];
      while (i < s.length) {
        var c = s[i];
        if (/\s/.test(c)) { i++; continue; }
        if (/[0-9]/.test(c)) { var j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({ k: "num", v: parseFloat(s.slice(i, j)) }); i = j; continue; }
        if (/[A-Za-z_]/.test(c)) { j = i; while (j < s.length && /[A-Za-z0-9_']/.test(s[j])) j++; t.push({ k: "id", v: s.slice(i, j) }); i = j; continue; }
        var m = null;
        for (var q = 0; q < multi.length; q++) if (s.substr(i, multi[q].length) === multi[q]) { m = multi[q]; break; }
        if (m) { t.push({ k: "op", v: m }); i += m.length; continue; }
        if ("+-*/%^()=<>!|,?:¬∧∨⊕→↔≤≥≠".indexOf(c) >= 0) { t.push({ k: "op", v: c }); i++; continue; }
        throw new Error("unexpected character '" + c + "'");
      }
      return t;
    }
    var WORD = { and: "&&", or: "||", not: "!", xor: "⊕", implies: "->", iff: "<->", div: "//", mod: "%" };
    var SYM = { "∧": "&&", "∨": "||", "¬": "!", "→": "->", "↔": "<->", "≤": "<=", "≥": ">=", "≠": "!=", "<>": "!=", "==": "=" };
    function compile(src) {
      var t = lex(src).map(function (x) {
        if (x.k === "op" && SYM[x.v]) return { k: "op", v: SYM[x.v] };
        if (x.k === "id" && WORD[x.v] && !(x.v === "mod")) return { k: "op", v: WORD[x.v] };
        return x;
      });
      // "mod" as infix when between operands, as function when followed by "("
      t = t.map(function (x, i) { return (x.k === "id" && x.v === "mod" && !(t[i + 1] && t[i + 1].v === "(")) ? { k: "op", v: "%" } : x; });
      var p = 0, vars = {};
      function peek() { return t[p]; }
      function isOp(v) { return t[p] && t[p].k === "op" && t[p].v === v; }
      function eat(v) { if (!isOp(v)) throw new Error("expected '" + v + "'" + (t[p] ? " near '" + t[p].v + "'" : " at end")); p++; }
      var LEVELS = [["?"], ["<->"], ["->"], ["||", "⊕"], ["&&"], ["=", "!=", "<", "<=", ">", ">=", "|"], ["+", "-"], ["*", "/", "//", "%"]];
      function bin(op, a, b) {
        switch (op) {
          case "<->": return function (e) { return !!a(e) === !!b(e); };
          case "->": return function (e) { return !a(e) || !!b(e); };
          case "||": return function (e) { return !!a(e) || !!b(e); };
          case "⊕": return function (e) { return !!a(e) !== !!b(e); };
          case "&&": return function (e) { return !!a(e) && !!b(e); };
          case "=": return function (e) { return a(e) === b(e); };
          case "!=": return function (e) { return a(e) !== b(e); };
          case "<": return function (e) { return a(e) < b(e); };
          case "<=": return function (e) { return a(e) <= b(e); };
          case ">": return function (e) { return a(e) > b(e); };
          case ">=": return function (e) { return a(e) >= b(e); };
          case "|": return function (e) { var x = a(e), y = b(e); return x === 0 ? y === 0 : y % x === 0; };
          case "+": return function (e) { return a(e) + b(e); };
          case "-": return function (e) { return a(e) - b(e); };
          case "*": return function (e) { return a(e) * b(e); };
          case "/": return function (e) { return a(e) / b(e); };
          case "//": return function (e) { return Math.floor(a(e) / b(e)); };
          case "%": return function (e) { var n = b(e); return ((a(e) % n) + n) % n; };
        }
      }
      function level(i) {
        if (i === 0) {
          var c = level(1);
          if (isOp("?")) { p++; var x = level(0); eat(":"); var y = level(0); return function (e) { return c(e) ? x(e) : y(e); }; }
          return c;
        }
        if (i >= LEVELS.length) return unary();
        var a = level(i + 1);
        if (i === 2) { // -> right associative
          if (isOp("->")) { p++; var r = level(2); return bin("->", a, r); }
          return a;
        }
        while (t[p] && t[p].k === "op" && LEVELS[i].indexOf(t[p].v) >= 0) {
          var op = t[p++].v, b = level(i + 1); a = bin(op, a, b);
        }
        return a;
      }
      function unary() {
        if (isOp("-")) { p++; var a = unary(); return function (e) { return -a(e); }; }
        if (isOp("!")) { p++; var b = unary(); return function (e) { return !b(e); }; }
        return power();
      }
      function power() {
        var a = atom();
        if (isOp("^")) { p++; var b = unary(); return function (e) { return Math.pow(a(e), b(e)); }; }
        return a;
      }
      function atom() {
        var x = peek();
        if (!x) throw new Error("unexpected end of expression");
        if (x.k === "num") { p++; return function () { return x.v; }; }
        if (x.k === "op" && x.v === "(") { p++; var a = level(0); eat(")"); return a; }
        if (x.k === "id") {
          p++;
          if (x.v === "true" || x.v === "T") return function () { return true; };
          if (x.v === "false" || x.v === "F") return function () { return false; };
          if (isOp("(")) {
            var f = FN[x.v]; if (!f) throw new Error("unknown function " + x.v + "()");
            p++; var args = [];
            if (!isOp(")")) { args.push(level(0)); while (isOp(",")) { p++; args.push(level(0)); } }
            eat(")");
            return function (e) { return f.apply(null, args.map(function (g) { return g(e); })); };
          }
          vars[x.v] = 1;
          return function (e) { if (!(x.v in e)) throw new Error("unknown name '" + x.v + "'"); return e[x.v]; };
        }
        throw new Error("unexpected '" + x.v + "'");
      }
      var fn = level(0);
      if (p < t.length) throw new Error("unexpected '" + t[p].v + "'");
      return { fn: fn, vars: Object.keys(vars) };
    }
    return { compile: compile, FN: FN };
  })();

  /* ================================================================
     REGISTRY + BOOT
     ================================================================ */
  var registry = [];
  function register(cls, fn) { registry.push([cls, fn]); }
  function safe(fn, node) {
    try { fn(node); } catch (err) {
      node.innerHTML = '<div class="w-err">Widget error: ' + esc(err.message) + "</div>";
      if (window.console) console.error(err);
    }
    node.classList.add("ready");
  }

  window.DM = {
    CHAPTERS: CHAPTERS,
    register: register,
    treeSVG: treeSVG,
    graphSVG: graphSVG,
    stepper: stepper,
    expr: expr,
    eng: {},
    validate: {},
    util: { $: $, $$: $$, el: el, esc: esc, fmt: fmt, nums: nums, toks: toks, srcText: srcText, shell: shell, field: field, select: select, table: table,
            widgetSrc: widgetSrc, editor: editor, uerr: uerr }
  };

  function boot() {
    buildSidebar();
    buildToc();
    buildDoneToggle();
    buildPager();
    $$(".mcq").forEach(setupMcq);
    $$(".nat[data-answer]").forEach(setupNat);
    $$(".arr-strip").forEach(setupStrip);
    $$(".drill").forEach(function (n) { safe(setupDrill, n); });
    registry.forEach(function (r) { $$("." + r[0]).forEach(function (n) { safe(r[1], n); }); });
    window.addEventListener("beforeprint", function () { $$("details").forEach(function (d) { d.open = true; }); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else setTimeout(boot, 0);
})();
