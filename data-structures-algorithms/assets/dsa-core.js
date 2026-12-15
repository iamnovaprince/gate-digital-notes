/* =====================================================================
   GATE CSE · Programming, Data Structures & Algorithms — core
   ---------------------------------------------------------------------
   Page shell (same contract as the OS / CN / TOC notes): sidebar, on-page
   TOC, scroll-spy, pager, theme toggle, progress, MCQ / MSQ / NAT checking,
   drill widget. Shared helpers for the widget modules:
     DSA.register(cls, setupFn)    widgets are set up on DOMContentLoaded
     DSA.util                      $, $$, el, esc, fmt, nums, srcText, shell …
     DSA.treeSVG(root, opt)        draws binary / general trees as SVG
     DSA.stepper(host, n, render)  ⏮ ◀ ▶ ⏭ ⏯ step controls
   Module files: dsa-ds.js, dsa-graph.js, dsa-algo.js (see BLUEPRINT.md).
   ===================================================================== */
(function () {
  "use strict";

  var CHAPTERS = [
    { n: "00", file: "index.html",                   title: "Hub & Study Plan",              group: "Start" },
    { n: "01", file: "01-c-basics.html",             title: "C Basics",                      group: "Programming" },
    { n: "02", file: "02-c-pointers.html",           title: "Pointers, Strings & Structures", group: "Programming" },
    { n: "03", file: "03-recursion.html",            title: "Recursion",                     group: "Programming" },
    { n: "04", file: "04-arrays.html",               title: "Arrays",                        group: "Linear structures" },
    { n: "05", file: "05-stacks.html",               title: "Stacks",                        group: "Linear structures" },
    { n: "06", file: "06-queues.html",               title: "Queues",                        group: "Linear structures" },
    { n: "07", file: "07-linked-lists.html",         title: "Linked Lists",                  group: "Linear structures" },
    { n: "08", file: "08-binary-trees.html",         title: "Binary Trees",                  group: "Trees" },
    { n: "09", file: "09-bst-avl.html",              title: "BST & AVL Trees",               group: "Trees" },
    { n: "10", file: "10-heaps.html",                title: "Binary Heaps",                  group: "Trees" },
    { n: "11", file: "11-graphs.html",               title: "Graphs",                        group: "Graphs" },
    { n: "12", file: "12-asymptotics.html",          title: "Asymptotics & Recurrences",     group: "Analysis" },
    { n: "13", file: "13-searching.html",            title: "Searching & Selection",         group: "Searching & sorting" },
    { n: "14", file: "14-sorting.html",              title: "Sorting",                       group: "Searching & sorting" },
    { n: "15", file: "15-hashing.html",              title: "Hashing",                       group: "Searching & sorting" },
    { n: "16", file: "16-divide-conquer.html",       title: "Divide & Conquer",              group: "Design techniques" },
    { n: "17", file: "17-greedy.html",               title: "Greedy Algorithms",             group: "Design techniques" },
    { n: "18", file: "18-dynamic-programming.html",  title: "Dynamic Programming",           group: "Design techniques" },
    { n: "19", file: "19-graph-traversals.html",     title: "Graph Traversals",              group: "Graph algorithms" },
    { n: "20", file: "20-mst.html",                  title: "Minimum Spanning Trees",        group: "Graph algorithms" },
    { n: "21", file: "21-shortest-paths.html",       title: "Shortest Paths",                group: "Graph algorithms" },
    { n: "22", file: "22-exam-toolkit.html",         title: "Exam Toolkit & Mock Test",      group: "Revision" }
  ];

  var DONE_KEY = "dsa-done-v1";
  var THEME_KEY = "dsa-theme";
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
    var html = '<a class="brand" href="index.html"><span class="brand-mark">DSA</span>' +
      '<span class="brand-text"><b>Data Structures &amp; Algorithms</b><span>GATE CSE · deep notes</span></span></a>' +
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

  window.DSA = {
    CHAPTERS: CHAPTERS,
    register: register,
    treeSVG: treeSVG,
    stepper: stepper,
    eng: {},
    util: { $: $, $$: $$, el: el, esc: esc, fmt: fmt, nums: nums, toks: toks, srcText: srcText, shell: shell, field: field, select: select, table: table }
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
