/* =====================================================================
   GATE CSE · Computer Organization & Architecture notes
   shared page behaviour + engine
   ---------------------------------------------------------------------
   Page shell (same contract as the OS / DSA notes): sidebar, on-page TOC,
   scroll-spy, pager, theme toggle, progress, MCQ / MSQ / NAT checking.

   Engine widgets (vanilla JS, no dependencies). Text formats are listed in
   BLUEPRINT.md ("Engine widgets"):
     .perf-calc    CPI / CPU time / MIPS / Amdahl
     .opcode-calc  expanding-opcode counter
     .mode-sim     addressing-mode explorer (EA + operand for every mode)
     .int-calc     integer representations (unsigned, S-M, 1's, 2's, excess)
     .arith-sim    Booth / shift-add multiplication, restoring / non-restoring division
     .ieee-calc    IEEE 754 (and custom) floating-point converter
     .ucw-calc     microprogram control-word / control-memory sizes
     .mem-chip     memory interfacing from chips
     .amat-calc    hierarchical / simultaneous average access time
     .cache-calc   cache address split + tag directory
     .cache-sim    cache simulator (direct / set-assoc / fully, LRU / FIFO, 3 Cs)
     .loop-miss    array-traversal miss counter
     .io-calc      polling / interrupt / DMA CPU overhead
     .pipe-calc    pipeline performance from stage delays
     .pipe-sim     pipeline timing simulator with hazards and forwarding
     .drill        classification drill
   ===================================================================== */
(function () {
  "use strict";

  var CHAPTERS = [
    { n: "00", file: "index.html",                        title: "Hub & Study Plan",               group: "Start" },
    { n: "01", file: "01-basics-performance.html",        title: "Basics & Performance",           group: "Instructions" },
    { n: "02", file: "02-instruction-set.html",           title: "Instruction Set Architecture",   group: "Instructions" },
    { n: "03", file: "03-addressing-modes.html",          title: "Addressing Modes",               group: "Instructions" },
    { n: "04", file: "04-alu-integer-arithmetic.html",    title: "ALU & Integer Arithmetic",       group: "ALU" },
    { n: "05", file: "05-floating-point.html",            title: "Fixed & Floating Point",         group: "ALU" },
    { n: "06", file: "06-datapath-hardwired.html",        title: "Datapath & Hardwired Control",   group: "Control Unit" },
    { n: "07", file: "07-microprogrammed-control.html",   title: "Microprogrammed Control",        group: "Control Unit" },
    { n: "08", file: "08-memory-interfacing.html",        title: "Memory Interfacing & Hierarchy", group: "Memory" },
    { n: "09", file: "09-cache-mapping.html",             title: "Cache Mapping",                  group: "Memory" },
    { n: "10", file: "10-cache-performance.html",         title: "Cache Performance & Writes",     group: "Memory" },
    { n: "11", file: "11-io-interrupts-dma.html",         title: "I/O, Interrupts & DMA",          group: "I/O" },
    { n: "12", file: "12-pipelining.html",                title: "Instruction Pipelining",         group: "Pipelining" },
    { n: "13", file: "13-pipeline-hazards.html",          title: "Pipeline Hazards",               group: "Pipelining" },
    { n: "14", file: "14-exam-toolkit.html",              title: "Exam Toolkit & Mock Test",       group: "Revision" }
  ];
  window.COA_CHAPTERS = CHAPTERS;

  var DONE_KEY = "coa-done-v1";
  var THEME_KEY = "coa-theme";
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
    var html = '<a class="brand" href="index.html"><span class="brand-mark">COA</span>' +
      '<span class="brand-text"><b>Computer Org &amp; Arch</b><span>GATE CSE · deep notes</span></span></a>' +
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
     ENGINE helpers
     ================================================================ */
  function srcText(node) {
    return (node.textContent || "").split("\n").map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.indexOf("//") !== 0; });
  }
  function fmt(x, d) {
    if (typeof x !== "number" || !isFinite(x)) return String(x);
    var p = Math.pow(10, d == null ? 4 : d);
    return String(Math.round(x * p) / p);
  }
  function parseSize(s) {
    s = String(s == null ? "" : s).trim().toUpperCase().replace(/\s+/g, "").replace(/(BYTES?|B|WORDS?|W)$/, "");
    var m = /^([\d.]+)([KMGT]?)$/.exec(s);
    if (!m) return NaN;
    var mult = { "": 1, K: 1024, M: 1048576, G: 1073741824, T: 1099511627776 }[m[2]];
    return parseFloat(m[1]) * mult;
  }
  function parseFreq(s) {
    s = String(s == null ? "" : s).trim().toUpperCase().replace(/\s+/g, "").replace(/HZ$/, "");
    var m = /^([\d.]+(?:E[+-]?\d+)?)([KMGT]?)$/.exec(s);
    if (!m) return NaN;
    return parseFloat(m[1]) * { "": 1, K: 1e3, M: 1e6, G: 1e9, T: 1e12 }[m[2]];
  }
  function parseTime(s) { // returns ns
    s = String(s == null ? "" : s).trim().toLowerCase().replace(/\s+/g, "");
    var m = /^([\d.]+(?:e[+-]?\d+)?)(ps|ns|us|µs|ms|s)?$/.exec(s);
    if (!m) return NaN;
    return parseFloat(m[1]) * { ps: 1e-3, ns: 1, us: 1e3, "µs": 1e3, ms: 1e6, s: 1e9 }[m[2] || "ns"];
  }
  function human(bytes) {
    var u = ["B", "KB", "MB", "GB", "TB", "PB", "EB"], i = 0, x = bytes;
    while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; }
    return fmt(x) + " " + u[i];
  }
  function humanBits(bits) {
    if (bits % 8 === 0 && bits >= 8192) return fmt(bits) + " bits = " + human(bits / 8);
    return fmt(bits) + " bits";
  }
  function log2(x) { return Math.log2(x); }
  function isPow2(x) { return x > 0 && Math.abs(Math.log2(x) - Math.round(Math.log2(x))) < 1e-9; }
  function clog2(x) { return x <= 1 ? 0 : Math.ceil(Math.log2(x) - 1e-12); }
  function pow2s(n) { var e = Math.log2(n); return Math.abs(e - Math.round(e)) < 1e-9 ? "2^" + Math.round(e) : String(n); }
  function nums(s) { return String(s || "").split(/[\s,;]+/).filter(Boolean).map(function (t) { return /^0x/i.test(t) ? parseInt(t, 16) : Number(t); }); }
  function widgetShell(host, title) {
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(title) + '</div><div class="widget-body"></div>';
    return $(".widget-body", host);
  }
  function field(label, inner) { return '<label class="w-field">' + label + inner + "</label>"; }
  function inp(cls, val, extra) { return '<input type="text" class="' + cls + '" value="' + esc(val == null ? "" : val) + '"' + (extra || "") + ">"; }
  function sel(cls, opts, cur) {
    return '<select class="' + cls + '">' + opts.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? " selected" : "") + ">" + esc(t) + "</option>";
    }).join("") + "</select>";
  }
  function resGrid(items) {
    return '<div class="res-grid">' + items.map(function (it) { return "<div><small>" + it[0] + "</small><b>" + it[1] + "</b></div>"; }).join("") + "</div>";
  }
  function binStr(x, n) { // x: non-negative integer (Number < 2^53) or BigInt
    var s = (typeof x === "bigint" ? x.toString(2) : Math.floor(x).toString(2));
    while (s.length < n) s = "0" + s;
    return s.slice(-n);
  }
  function hexOfBits(b) {
    if (b.length % 4) return null;
    var h = "";
    for (var i = 0; i < b.length; i += 4) h += parseInt(b.substr(i, 4), 2).toString(16).toUpperCase();
    return h;
  }
  function group4(b) { return b.replace(/(.{4})(?=.)/g, "$1 "); }

  /* ================================================================
     1. Performance
     ================================================================ */
  function perf(mix, f, ic) {
    var tot = mix.reduce(function (s, m) { return s + m.frac; }, 0);
    var norm = Math.abs(tot - 1) > 1e-6 ? tot : 1;
    var cpi = mix.reduce(function (s, m) { return s + (m.frac / norm) * m.cpi; }, 0);
    var r = { cpi: cpi, mips: f / (cpi * 1e6), tpi: cpi / f, norm: norm };
    if (ic) r.time = ic * cpi / f;
    return r;
  }
  function amdahl(frac, s) { return 1 / ((1 - frac) + frac / s); }
  function setupPerf(host) {
    var mix = srcText(host).map(function (l) { var p = l.split(/\s+/); return { name: p[0], frac: parseFloat(p[1]), cpi: parseFloat(p[2]) }; });
    var noAm = host.getAttribute("data-amdahl") === "none", f0 = host.getAttribute("data-f") || "1GHz", ic0 = host.getAttribute("data-ic") || "1e9", am = (host.getAttribute("data-amdahl") || "0.4 10").split(/\s+/);
    var b = widgetShell(host, host.getAttribute("data-title") || "CPU performance calculator");
    b.innerHTML = '<div class="w-row">' + field("Clock", inp("p-f", f0)) + field("Instruction count", inp("p-ic", ic0)) + "</div>" +
      '<div class="w-row">' + field("Mix (class fraction CPI per line)", '<textarea class="p-mix" rows="4" style="font:13px var(--font-mono);min-width:260px">' + esc(mix.map(function (m) { return m.name + " " + m.frac + " " + m.cpi; }).join("\n")) + "</textarea>") +
      (noAm ? "" : field("Amdahl: fraction enhanced", inp("p-af", am[0])) + field("speed-up of that part", inp("p-as", am[1]))) + "</div>" +
      '<div class="p-out"></div><div class="w-out p-steps"></div>';
    function run() {
      var f = parseFreq($(".p-f", b).value), ic = parseFloat($(".p-ic", b).value);
      var m = $(".p-mix", b).value.split("\n").map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { var p = l.split(/\s+/); return { name: p[0], frac: parseFloat(p[1]), cpi: parseFloat(p[2]) }; })
        .filter(function (x) { return isFinite(x.frac) && isFinite(x.cpi); });
      if (!m.length || !isFinite(f)) { $(".p-steps", b).textContent = "Enter a clock like 2GHz and at least one mix line."; return; }
      var r = perf(m, f, ic), af = noAm ? 0 : parseFloat($(".p-af", b).value), as = noAm ? 1 : parseFloat($(".p-as", b).value);
      var S = amdahl(af, as), Smax = 1 / (1 - af);
      $(".p-out", b).innerHTML = resGrid([["Average CPI", fmt(r.cpi)], ["Time per instruction", fmt(r.tpi * 1e9) + " ns"], ["MIPS", fmt(r.mips, 2)],
        ["CPU time", isFinite(r.time) ? fmt(r.time * 1e3, 4) + " ms" : "—"]].concat(noAm ? [] : [["Amdahl speed-up", fmt(S)], ["Amdahl limit (s → ∞)", isFinite(Smax) ? fmt(Smax) : "∞"]]));
      $(".p-steps", b).innerHTML = "CPI = " + m.map(function (x) { return fmt(x.frac / r.norm) + "×" + x.cpi; }).join(" + ") + " = " + fmt(r.cpi) +
        (r.norm !== 1 ? "   (fractions normalised by their sum " + fmt(r.norm) + ")" : "") +
        "\nT = 1/f = " + fmt(1e9 / f) + " ns;  CPU time = IC × CPI × T = " + ic + " × " + fmt(r.cpi) + " × " + fmt(1e9 / f) + " ns" +
        "\nMIPS = f / (CPI × 10⁶) = " + fmt(f / 1e6) + " / " + fmt(r.cpi) + " = " + fmt(r.mips, 2) +
        (noAm ? "" : "\nAmdahl: S = 1 / ((1 − " + af + ") + " + af + "/" + as + ") = " + fmt(S));
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     2. Expanding opcode
     ================================================================ */
  function expandOpcode(len, classes) {
    var steps = [], avail = null, prevBits = null, ok = true;
    classes.forEach(function (c, i) {
      var opBits = len - c.bits;
      if (i === 0) avail = Math.pow(2, opBits);
      else avail = avail * Math.pow(2, prevBits - c.bits);
      var want = c.count === "max" ? avail : c.count;
      var left = avail - want;
      if (left < 0) ok = false;
      steps.push({ name: c.name, bits: c.bits, opBits: opBits, avail: avail, used: want, left: left, factor: i === 0 ? null : Math.pow(2, prevBits - c.bits) });
      avail = left; prevBits = c.bits;
    });
    return { steps: steps, ok: ok };
  }
  function setupOpcode(host) {
    var len0 = host.getAttribute("data-len") || "16";
    var lines = srcText(host);
    var b = widgetShell(host, host.getAttribute("data-title") || "Expanding-opcode calculator");
    b.innerHTML = '<div class="w-row">' + field("Instruction length (bits)", inp("o-len", len0)) +
      field("Classes, in order: name operand-bits count|max", '<textarea class="o-cls" rows="4" style="font:13px var(--font-mono);min-width:300px">' + esc(lines.join("\n")) + "</textarea>") + "</div>" +
      '<div class="o-out"></div><div class="w-note">Each class uses some of the opcode patterns left by the previous class; every unused pattern is extended by the operand bits that the next class no longer needs.</div>';
    function run() {
      var len = parseInt($(".o-len", b).value, 10);
      var cls = $(".o-cls", b).value.split("\n").map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
        var p = l.split(/\s+/); return { name: p[0], bits: parseInt(p[1], 10), count: /max/i.test(p[2]) ? "max" : parseInt(p[2], 10) };
      }).filter(function (c) { return isFinite(c.bits) && (c.count === "max" || isFinite(c.count)); });
      if (!cls.length || !isFinite(len)) { $(".o-out", b).innerHTML = '<div class="w-out">Enter classes.</div>'; return; }
      var r = expandOpcode(len, cls);
      var h = '<div class="w-scroll"><table class="mini-tbl"><thead><tr><th>Class</th><th>operand bits</th><th>opcode bits</th><th>patterns available</th><th>used</th><th>left over</th></tr></thead><tbody>';
      r.steps.forEach(function (s) {
        h += "<tr><td class=\"st\">" + esc(s.name) + "</td><td>" + s.bits + "</td><td>" + s.opBits + "</td><td>" + (s.factor ? "(prev left) × 2^" + log2(s.factor) + " = " : "2^" + s.opBits + " = ") + s.avail +
          "</td><td>" + s.used + "</td><td" + (s.left < 0 ? ' class="on"' : "") + ">" + s.left + "</td></tr>";
      });
      h += "</tbody></table></div>" + (r.ok ? "" : '<div class="w-out"><span class="bad">Not encodable: a class asks for more patterns than are available.</span></div>');
      $(".o-out", b).innerHTML = h;
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     3. Addressing modes (Mano-style table)
     ================================================================ */
  function addrModes(sp) {
    var M = sp.mem, rd = function (a) { return Object.prototype.hasOwnProperty.call(M, a) ? M[a] : null; };
    var next = sp.pc + (sp.len || 2), A = sp.addr, R = sp.reg;
    var rows = [];
    function row(mode, ea, val, refs, note) { rows.push({ mode: mode, ea: ea, val: val, refs: refs, note: note || "" }); }
    row("Immediate", sp.pc + (sp.len || 2) - 1, A, 0, "operand = address field itself");
    row("Direct (absolute)", A, rd(A), 1, "EA = address field");
    var ind = rd(A);
    row("Indirect", ind, ind == null ? null : rd(ind), 2, "EA = M[address field]");
    row("Relative (PC-relative)", next + A, rd(next + A), 1, "EA = PC (after fetch) + address = " + next + " + " + A);
    if (sp.xr != null) row("Indexed", sp.xr + A, rd(sp.xr + A), 1, "EA = XR + address = " + sp.xr + " + " + A);
    if (sp.br != null) row("Base register", sp.br + A, rd(sp.br + A), 1, "EA = BR + address = " + sp.br + " + " + A);
    if (R != null) {
      row("Register", "—", R, 0, "operand is in the register");
      row("Register indirect", R, rd(R), 1, "EA = register");
      row("Auto-increment", R, rd(R), 1, "EA = register, then register ← " + (R + (sp.step || 1)));
      row("Auto-decrement", R - (sp.step || 1), rd(R - (sp.step || 1)), 1, "register ← register − " + (sp.step || 1) + " first, then EA = register");
    }
    return rows;
  }
  function parseModeSpec(lines) {
    var sp = { mem: {}, reg: null };
    lines.forEach(function (l) {
      var p = l.split(/[\s=:]+/).filter(Boolean), k = p[0].toLowerCase(), v = p.slice(1).map(function (t) { return /^0x/i.test(t) ? parseInt(t, 16) : parseInt(t, 10); });
      if (k === "mem") { for (var i = 0; i + 1 < v.length; i += 2) sp.mem[v[i]] = v[i + 1]; }
      else if (k === "reg") { sp.regName = p[1]; sp.reg = v[1]; }
      else if (k === "pc" || k === "len" || k === "addr" || k === "xr" || k === "br" || k === "step") sp[k] = v[0];
    });
    return sp;
  }
  function setupModes(host) {
    var sp = parseModeSpec(srcText(host));
    var b = widgetShell(host, host.getAttribute("data-title") || "Addressing-mode explorer");
    var memTxt = Object.keys(sp.mem).map(function (a) { return a + "=" + sp.mem[a]; }).join(" ");
    b.innerHTML = '<div class="w-row">' + field("PC (instruction address)", inp("m-pc", sp.pc, ' size="6"')) + field("words in instruction", inp("m-len", sp.len || 2, ' size="3"')) +
      field("address field", inp("m-addr", sp.addr, ' size="6"')) + field((sp.regName || "R1") + " (register)", inp("m-reg", sp.reg, ' size="6"')) +
      field("XR (index)", inp("m-xr", sp.xr == null ? "" : sp.xr, ' size="6"')) + field("BR (base)", inp("m-br", sp.br == null ? "" : sp.br, ' size="6"')) + "</div>" +
      '<div class="w-row">' + field("Memory (address=value …)", inp("m-mem wide", memTxt)) + "</div><div class=\"m-out\"></div>";
    function num(c) { var v = $(c, b).value.trim(); return v === "" ? null : parseInt(v, 10); }
    function run() {
      var s = { pc: num(".m-pc"), len: num(".m-len") || 2, addr: num(".m-addr"), reg: num(".m-reg"), xr: num(".m-xr"), br: num(".m-br"), mem: {} };
      $(".m-mem", b).value.split(/\s+/).forEach(function (t) { var q = t.split("="); if (q.length === 2) s.mem[parseInt(q[0], 10)] = parseInt(q[1], 10); });
      var rows = addrModes(s);
      var h = '<div class="w-scroll"><table class="mini-tbl"><thead><tr><th>Mode</th><th>Effective address</th><th>Operand loaded</th><th>extra memory refs</th><th>how</th></tr></thead><tbody>';
      rows.forEach(function (r) { h += '<tr><td class="st">' + r.mode + "</td><td>" + r.ea + "</td><td>" + (r.val == null ? "?" : r.val) + "</td><td>" + r.refs + '</td><td style="text-align:left;font-family:var(--font-sans);font-size:12.5px">' + esc(r.note) + "</td></tr>"; });
      $(".m-out", b).innerHTML = h + '</tbody></table></div><div class="w-note">"?" = that memory word is not given. Memory refs count operand accesses only (instruction fetch not included).</div>';
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     4. Integer representations
     ================================================================ */
  function intRep(v, n) {
    var P = Math.pow(2, n), H = Math.pow(2, n - 1), r = {};
    r.unsigned = v >= 0 && v < P ? binStr(v, n) : null;
    r.signmag = Math.abs(v) < H ? (v < 0 ? "1" : "0") + binStr(Math.abs(v), n - 1) : null;
    r.ones = Math.abs(v) < H ? (v >= 0 ? binStr(v, n) : binStr(P - 1 + v, n)) : null;
    r.twos = v >= -H && v < H ? binStr((v + P) % P, n) : null;
    r.excess = v >= -H && v < H ? binStr(v + H, n) : null;
    return r;
  }
  function interpret(bits) {
    var n = bits.length, u = parseInt(bits, 2), P = Math.pow(2, n), H = Math.pow(2, n - 1), neg = bits[0] === "1";
    return { unsigned: u, signmag: neg ? -(u - H) : u, ones: neg ? -(P - 1 - u) : u, twos: neg ? u - P : u, excess: u - H };
  }
  function setupInt(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Integer representation converter");
    b.innerHTML = '<div class="w-row">' + field("Bits n", inp("i-n", host.getAttribute("data-bits") || 8, ' size="3"')) +
      field("Decimal value", inp("i-v", host.getAttribute("data-value") || "-37", ' size="8"')) + field("…or a bit pattern", inp("i-b", host.getAttribute("data-pattern") || "", ' size="18" placeholder="e.g. 11011011"')) + '</div><div class="i-out"></div>';
    function run() {
      var n = parseInt($(".i-n", b).value, 10); if (!(n >= 2 && n <= 32)) return;
      var v = parseInt($(".i-v", b).value, 10), pat = $(".i-b", b).value.replace(/\s/g, "");
      var H = Math.pow(2, n - 1), P = Math.pow(2, n);
      var h = '<div class="w-scroll"><table class="mini-tbl"><thead><tr><th>Representation</th><th>range for n = ' + n + "</th><th>" + (isFinite(v) ? v + " is stored as" : "") + "</th>" + (/^[01]+$/.test(pat) ? "<th>" + pat + " means</th>" : "") + "</tr></thead><tbody>";
      var r = isFinite(v) ? intRep(v, n) : {}, it = /^[01]+$/.test(pat) ? interpret(pat) : null;
      [["unsigned", "Unsigned", "0 … " + (P - 1)], ["signmag", "Sign–magnitude", "−" + (H - 1) + " … " + (H - 1) + " (two zeros)"], ["ones", "1's complement", "−" + (H - 1) + " … " + (H - 1) + " (two zeros)"],
       ["twos", "2's complement", "−" + H + " … " + (H - 1)], ["excess", "Excess-" + H + " (biased)", "−" + H + " … " + (H - 1)]].forEach(function (k) {
        h += '<tr><td class="st">' + k[1] + "</td><td>" + k[2] + '</td><td class="bitstr">' + (isFinite(v) ? (r[k[0]] ? group4(r[k[0]]) : '<span class="bad" style="color:var(--c5)">out of range</span>') : "") + "</td>" + (it ? "<td>" + it[k[0]] + "</td>" : "") + "</tr>";
      });
      $(".i-out", b).innerHTML = h + "</tbody></table></div>" + '<div class="w-note">2\'s complement of x = invert all bits and add 1 = 2ⁿ − |x|. Sign-extend by copying the sign bit to the left.</div>';
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     5. Arithmetic steppers: Booth, shift-add, restoring, non-restoring
     ================================================================ */
  function booth(m, q, n) {
    var P = Math.pow(2, n), mask = P - 1, sign = Math.pow(2, n - 1);
    var M = ((m % P) + P) % P, A = 0, Q = ((q % P) + P) % P, Q1 = 0, rows = [], adds = 0, subs = 0;
    rows.push({ step: 0, act: "initialise", A: A, Q: Q, Q1: Q1 });
    for (var i = 1; i <= n; i++) {
      var pair = String(Q & 1) + String(Q1), act;
      if (pair === "10") { A = (A - M + P) & mask; subs++; act = "10: A ← A − M"; rows.push({ step: i, act: act, A: A, Q: Q, Q1: Q1, sub: true }); }
      else if (pair === "01") { A = (A + M) & mask; adds++; act = "01: A ← A + M"; rows.push({ step: i, act: act, A: A, Q: Q, Q1: Q1, sub: true }); }
      else act = pair + ": no operation";
      Q1 = Q & 1;
      Q = (Q >>> 1) | ((A & 1) * sign);
      A = (A >>> 1) | (A & sign);
      rows.push({ step: i, act: (pair === "10" || pair === "01" ? "" : act + ", ") + "arithmetic shift right A,Q,Q₋₁", A: A, Q: Q, Q1: Q1 });
    }
    var prod = A * P + Q; if (A & sign) prod -= P * P;
    var rec = [], qb = ((q % P) + P) % P;
    for (var j = n - 1; j >= 0; j--) { var qi = (qb >> j) & 1, qm = j === 0 ? 0 : (qb >> (j - 1)) & 1; rec.push(qm - qi); }
    return { rows: rows, product: prod, adds: adds, subs: subs, recoded: rec, n: n };
  }
  function shiftAdd(m, q, n) {
    var P = Math.pow(2, n), mask = P - 1, C = 0, A = 0, Q = q & mask, M = m & mask, rows = [{ step: 0, act: "initialise", C: 0, A: 0, Q: Q }], adds = 0;
    for (var i = 1; i <= n; i++) {
      if (Q & 1) { var s = A + M; C = s >= P ? 1 : 0; A = s & mask; adds++; rows.push({ step: i, act: "Q₀ = 1: C,A ← A + M", C: C, A: A, Q: Q, sub: true }); }
      Q = (Q >>> 1) | ((A & 1) * Math.pow(2, n - 1)); A = (A >>> 1) | (C * Math.pow(2, n - 1)); C = 0;
      rows.push({ step: i, act: (rows[rows.length - 1].sub && rows[rows.length - 1].step === i ? "" : "Q₀ = 0: no add, ") + "shift right C,A,Q", C: C, A: A, Q: Q });
    }
    return { rows: rows, product: A * P + Q, adds: adds, n: n };
  }
  function restoringDiv(dividend, divisor, n) {
    var mask = Math.pow(2, n) - 1, A = 0, Q = dividend & mask, M = divisor, rows = [{ step: 0, act: "initialise", A: 0, Q: Q }], restores = 0;
    for (var i = 1; i <= n; i++) {
      A = 2 * A + ((Q >>> (n - 1)) & 1); Q = (Q << 1) & mask;
      rows.push({ step: i, act: "shift left A,Q", A: A, Q: Q, sub: true });
      A = A - M;
      if (A < 0) { A = A + M; restores++; rows.push({ step: i, act: "A ← A − M < 0 → Q₀ = 0, restore A ← A + M", A: A, Q: Q, sub: true }); }
      else { Q = Q | 1; rows.push({ step: i, act: "A ← A − M ≥ 0 → Q₀ = 1", A: A, Q: Q, sub: true }); }
      rows[rows.length - 1].sub = false;
    }
    return { rows: rows, quotient: Q, remainder: A, restores: restores, n: n };
  }
  function nonRestoringDiv(dividend, divisor, n) {
    var mask = Math.pow(2, n) - 1, A = 0, Q = dividend & mask, M = divisor, rows = [{ step: 0, act: "initialise", A: 0, Q: Q }], ops = 0;
    for (var i = 1; i <= n; i++) {
      var wasNeg = A < 0;
      A = 2 * A + ((Q >>> (n - 1)) & 1); Q = (Q << 1) & mask;
      if (!wasNeg) { A = A - M; rows.push({ step: i, act: "A ≥ 0: shift left, A ← A − M", A: A, Q: Q, sub: true }); }
      else { A = A + M; rows.push({ step: i, act: "A < 0: shift left, A ← A + M", A: A, Q: Q, sub: true }); }
      ops++;
      if (A >= 0) Q = Q | 1;
      rows.push({ step: i, act: "Q₀ ← " + (A >= 0 ? "1 (A ≥ 0)" : "0 (A < 0)"), A: A, Q: Q });
    }
    var fix = false;
    if (A < 0) { A = A + M; fix = true; rows.push({ step: "end", act: "A < 0: final correction A ← A + M", A: A, Q: Q }); ops++; }
    return { rows: rows, quotient: Q, remainder: A, fix: fix, ops: ops, n: n };
  }
  function setupArith(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Multiplication / division stepper");
    var op0 = host.getAttribute("data-op") || "booth";
    b.innerHTML = '<div class="w-row">' + field("Algorithm", sel("a-op", [["booth", "Booth (signed ×)"], ["shiftadd", "Shift-and-add (unsigned ×)"], ["restore", "Restoring division"], ["nonrestore", "Non-restoring division"]], op0)) +
      field("<span class=\"a-l1\">M</span>", inp("a-m", host.getAttribute("data-m") || "7", ' size="6"')) + field("<span class=\"a-l2\">Q</span>", inp("a-q", host.getAttribute("data-q") || "-3", ' size="6"')) +
      field("bits n", inp("a-n", host.getAttribute("data-bits") || "4", ' size="3"')) + '</div><div class="a-out"></div>';
    function run() {
      var op = $(".a-op", b).value, m = parseInt($(".a-m", b).value, 10), q = parseInt($(".a-q", b).value, 10), n = parseInt($(".a-n", b).value, 10);
      var div = op === "restore" || op === "nonrestore";
      $(".a-l1", b).textContent = div ? "Divisor M" : "Multiplicand M"; $(".a-l2", b).textContent = div ? "Dividend Q" : "Multiplier Q";
      if (!(n >= 2 && n <= 16) || !isFinite(m) || !isFinite(q)) { $(".a-out", b).innerHTML = '<div class="w-out">Enter integers and 2 ≤ n ≤ 16.</div>'; return; }
      var h = "", r;
      if (op === "booth") {
        var H = Math.pow(2, n - 1);
        if (m < -H || m >= H || q < -H || q >= H) { $(".a-out", b).innerHTML = '<div class="w-out"><span class="bad">M and Q must fit in ' + n + "-bit 2's complement (" + (-H) + " … " + (H - 1) + ").</span></div>"; return; }
        r = booth(m, q, n);
        h = (m === -H ? '<div class="w-out"><span class="bad">M = ' + m + ' is the one value Booth cannot handle with an n-bit A register: −M = ' + H + ' does not fit. Use n + 1 bits.</span></div>' : "") + '<div class="w-scroll"><table class="mini-tbl step-tbl"><thead><tr><th>step</th><th>A</th><th>Q</th><th>Q₋₁</th><th>action</th></tr></thead><tbody>';
        r.rows.forEach(function (x) { h += "<tr" + (x.sub ? "" : ' class="cyc"') + "><td>" + x.step + '</td><td class="reg">' + binStr(x.A, n) + '</td><td class="reg">' + binStr(x.Q, n) + "</td><td>" + x.Q1 + '</td><td class="act">' + x.act + "</td></tr>"; });
        h += "</tbody></table></div>" + resGrid([["Product A:Q (2n bits)", group4(binStr(((r.product % Math.pow(2, 2 * n)) + Math.pow(2, 2 * n)) % Math.pow(2, 2 * n), 2 * n))], ["= decimal", r.product], ["additions", r.adds], ["subtractions", r.subs],
          ["Booth-recoded Q (MSB→LSB)", r.recoded.map(function (d) { return d === 1 ? "+1" : d === -1 ? "−1" : "0"; }).join(" ")]]);
      } else if (op === "shiftadd") {
        if (m < 0 || q < 0 || m >= Math.pow(2, n) || q >= Math.pow(2, n)) { $(".a-out", b).innerHTML = '<div class="w-out"><span class="bad">Unsigned operands 0 … ' + (Math.pow(2, n) - 1) + ".</span></div>"; return; }
        r = shiftAdd(m, q, n);
        h = '<div class="w-scroll"><table class="mini-tbl step-tbl"><thead><tr><th>step</th><th>C</th><th>A</th><th>Q</th><th>action</th></tr></thead><tbody>';
        r.rows.forEach(function (x) { h += "<tr" + (x.sub ? "" : ' class="cyc"') + "><td>" + x.step + "</td><td>" + x.C + '</td><td class="reg">' + binStr(x.A, n) + '</td><td class="reg">' + binStr(x.Q, n) + '</td><td class="act">' + x.act + "</td></tr>"; });
        h += "</tbody></table></div>" + resGrid([["Product A:Q", group4(binStr(r.product, 2 * n))], ["= decimal", r.product], ["additions", r.adds]]);
      } else {
        if (m <= 0 || q < 0 || q >= Math.pow(2, n) || m >= Math.pow(2, n)) { $(".a-out", b).innerHTML = '<div class="w-out"><span class="bad">Unsigned dividend 0 … ' + (Math.pow(2, n) - 1) + " and divisor ≥ 1.</span></div>"; return; }
        r = op === "restore" ? restoringDiv(q, m, n) : nonRestoringDiv(q, m, n);
        var aw = n + 1;
        h = '<div class="w-scroll"><table class="mini-tbl step-tbl"><thead><tr><th>step</th><th>A (' + aw + ' bits)</th><th>Q</th><th>action</th></tr></thead><tbody>';
        r.rows.forEach(function (x) { h += "<tr" + (x.sub ? "" : ' class="cyc"') + "><td>" + x.step + '</td><td class="reg">' + binStr(((x.A % Math.pow(2, aw)) + Math.pow(2, aw)) % Math.pow(2, aw), aw) + " (" + x.A + ')</td><td class="reg">' + binStr(x.Q, n) + '</td><td class="act">' + x.act + "</td></tr>"; });
        h += "</tbody></table></div>" + resGrid([["Quotient Q", r.quotient + " = " + binStr(r.quotient, n)], ["Remainder A", r.remainder], op === "restore" ? ["restorations", r.restores] : ["add/sub operations", r.ops + (r.fix ? " (incl. final correction)" : "")]]);
      }
      $(".a-out", b).innerHTML = h;
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     6. IEEE 754 / custom floating point
     ================================================================ */
  function bitLenBig(x) { return x === 0n ? 0 : x.toString(2).length; }
  function fpEncode(v, E, F) {
    var bias = Math.pow(2, E - 1) - 1, emin = 1 - bias, emax = bias, EF = BigInt(F), ONE = 1n;
    var sign = (v < 0 || (v === 0 && 1 / v < 0)) ? 1 : 0, out = { sign: sign, E: E, F: F, bias: bias };
    var allOnes = (ONE << BigInt(E)) - ONE;
    if (isNaN(v)) { out.exp = allOnes; out.frac = ONE << (EF - ONE); out.kind = "NaN"; }
    else if (!isFinite(v)) { out.exp = allOnes; out.frac = 0n; out.kind = "infinity"; }
    else if (v === 0) { out.exp = 0n; out.frac = 0n; out.kind = "zero"; }
    else {
      var dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, Math.abs(v));
      var bits = dv.getBigUint64(0), de = Number((bits >> 52n) & 0x7ffn), dm = bits & ((ONE << 52n) - ONE), sig, exp2;
      if (de === 0) { sig = dm; exp2 = -1074; } else { sig = dm | (ONE << 52n); exp2 = de - 1075; }
      var L = bitLenBig(sig) - 1 + exp2, e = Math.max(L, emin), sh = exp2 - e + F, M, exact = true;
      if (sh >= 0) M = sig << BigInt(sh);
      else {
        var k = BigInt(-sh), q = sig >> k, rem = sig - (q << k), half = ONE << (k - ONE);
        if (rem !== 0n) exact = false;
        if (rem > half || (rem === half && (q & ONE) === ONE)) q += ONE;
        M = q;
      }
      if (M === (ONE << (EF + ONE))) { M = M >> ONE; e += 1; }
      out.exact = exact;
      if (e > emax) { out.exp = allOnes; out.frac = 0n; out.kind = "overflow → infinity"; }
      else if (M < (ONE << EF)) { out.exp = 0n; out.frac = M; out.kind = M === 0n ? "underflow → zero" : "denormal"; }
      else { out.exp = BigInt(e + bias); out.frac = M - (ONE << EF); out.kind = "normal"; }
    }
    out.bits = String(sign) + binStr(out.exp, E) + binStr(out.frac, F);
    out.value = fpDecode(out.bits, E, F).value;
    return out;
  }
  function fpDecode(bits, E, F) {
    var s = bits[0] === "1" ? -1 : 1, ebits = bits.substr(1, E), fbits = bits.substr(1 + E, F);
    var bias = Math.pow(2, E - 1) - 1, ef = parseInt(ebits, 2), fr = BigInt("0b" + (fbits || "0")), r = { sign: s < 0 ? 1 : 0, ef: ef, bias: bias };
    if (ef === Math.pow(2, E) - 1) { r.kind = fr === 0n ? "infinity" : "NaN"; r.value = fr === 0n ? s * Infinity : NaN; }
    else if (ef === 0) { r.kind = fr === 0n ? "zero" : "denormal"; r.value = s * Number(fr) * Math.pow(2, 1 - bias - F); r.unb = 1 - bias; }
    else { r.kind = "normal"; r.value = s * Number((1n << BigInt(F)) + fr) * Math.pow(2, ef - bias - F); r.unb = ef - bias; }
    return r;
  }
  function setupIeee(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "IEEE 754 converter");
    var f0 = host.getAttribute("data-fmt") || "single";
    b.innerHTML = '<div class="w-row">' + field("Format", sel("f-fmt", [["single", "single (1/8/23)"], ["double", "double (1/11/52)"], ["half", "half (1/5/10)"], ["custom", "custom"]], f0)) +
      field("exp bits", inp("f-e", host.getAttribute("data-e") || "8", ' size="3"')) + field("fraction bits", inp("f-f", host.getAttribute("data-f") || "23", ' size="3"')) +
      field("Decimal value or 0x-hex pattern", inp("f-v", host.getAttribute("data-value") || "-6.75", ' size="22"')) + '</div><div class="f-out"></div>';
    function run() {
      var fmtv = $(".f-fmt", b).value;
      if (fmtv !== "custom") { var ef = { single: [8, 23], double: [11, 52], half: [5, 10] }[fmtv]; $(".f-e", b).value = ef[0]; $(".f-f", b).value = ef[1]; }
      var E = parseInt($(".f-e", b).value, 10), F = parseInt($(".f-f", b).value, 10), raw = $(".f-v", b).value.trim();
      if (!(E >= 2 && E <= 11 && F >= 1 && F <= 52)) { $(".f-out", b).innerHTML = '<div class="w-out">2 ≤ exponent bits ≤ 11, 1 ≤ fraction bits ≤ 52.</div>'; return; }
      var bits, enc = null;
      if (/^0x[0-9a-f]+$/i.test(raw)) {
        bits = binStr(BigInt(raw), 1 + E + F);
      } else {
        var v = Number(raw); if (raw === "" || (isNaN(v) && !/nan/i.test(raw))) { $(".f-out", b).innerHTML = '<div class="w-out">Enter a number like -6.75, 0.1, 1e-40 or a hex pattern 0xC0D80000.</div>'; return; }
        enc = fpEncode(v, E, F); bits = enc.bits;
      }
      var d = fpDecode(bits, E, F), hx = hexOfBits(bits);
      var h = '<div class="w-out"><span class="bitstr"><span class="s g">' + bits[0] + '</span><span class="e g">' + bits.substr(1, E) + '</span><span class="m">' + bits.substr(1 + E) + "</span></span>" +
        "\nsign | exponent (" + E + " bits, bias " + d.bias + ") | fraction (" + F + " bits)" + (hx ? "\nhex: 0x" + hx : "") +
        "\nclass: " + (enc ? enc.kind : d.kind) + (enc && enc.kind === "normal" && enc.exact === false ? " (rounded to nearest even)" : "") +
        (d.kind === "normal" ? "\nvalue = (−1)^" + d.sign + " × 1." + bits.substr(1 + E).replace(/0+$/, "") + "₂ × 2^(" + d.ef + " − " + d.bias + ") = " + (d.sign ? "−" : "") + "1." + bits.substr(1 + E).replace(/0+$/, "") + " × 2^" + d.unb : "") +
        (d.kind === "denormal" ? "\nvalue = (−1)^" + d.sign + " × 0." + bits.substr(1 + E) + "₂ × 2^" + d.unb + "  (no hidden 1)" : "") +
        "\nstored value = " + d.value + "</div>";
      var bias = Math.pow(2, E - 1) - 1;
      h += resGrid([["largest normal", fmtSci((2 - Math.pow(2, -F)) * Math.pow(2, bias))], ["smallest normal", fmtSci(Math.pow(2, 1 - bias)) + " = 2^" + (1 - bias)],
        ["smallest denormal", fmtSci(Math.pow(2, 1 - bias - F)) + " = 2^" + (1 - bias - F)], ["machine ε (gap after 1)", "2^−" + F]]);
      $(".f-out", b).innerHTML = h;
    }
    function fmtSci(x) { return x === 0 ? "0" : x.toExponential(4); }
    b.addEventListener("input", run); b.addEventListener("change", run); run();
  }

  /* ================================================================
     7. Control word / control memory
     ================================================================ */
  function ucw(groups, words, cond, none) {
    var hor = 0, ver = 0, det = [];
    groups.forEach(function (g) { var w = clog2(none ? g.n + 1 : g.n); hor += g.n; ver += w; det.push({ name: g.name, n: g.n, w: w }); });
    var nab = words ? clog2(words) : 0, cb = cond ? clog2(cond) : 0;
    return { hor: hor, ver: ver, det: det, nab: nab, cb: cb, horW: hor + nab + cb, verW: ver + nab + cb, words: words };
  }
  function setupUcw(host) {
    var lines = srcText(host);
    var b = widgetShell(host, host.getAttribute("data-title") || "Control-word / control-memory calculator");
    b.innerHTML = '<div class="w-row">' + field("Groups of mutually exclusive signals (name count)", '<textarea class="u-g" rows="4" style="font:13px var(--font-mono);min-width:240px">' + esc(lines.join("\n")) + "</textarea>") +
      field("Control-memory words", inp("u-w", host.getAttribute("data-words") || "", ' size="7"')) + field("Branch conditions to select", inp("u-c", host.getAttribute("data-cond") || "", ' size="4"')) +
      field("Encode \"no signal\"?", sel("u-n", [["yes", "yes: ⌈log₂(n+1)⌉"], ["no", "no: ⌈log₂ n⌉"]], host.getAttribute("data-none") === "no" ? "no" : "yes")) + '</div><div class="u-out"></div>';
    function run() {
      var g = $(".u-g", b).value.split("\n").map(function (l) { return l.trim().split(/\s+/); }).filter(function (p) { return p.length >= 2 && isFinite(parseInt(p[p.length - 1], 10)); })
        .map(function (p) { return { name: p.slice(0, -1).join(" "), n: parseInt(p[p.length - 1], 10) }; });
      var w = parseInt($(".u-w", b).value, 10) || 0, c = parseInt($(".u-c", b).value, 10) || 0, r = ucw(g, w, c, $(".u-n", b).value === "yes");
      var h = '<div class="w-scroll"><table class="mini-tbl"><thead><tr><th>Field</th><th>signals</th><th>horizontal bits</th><th>vertical (encoded) bits</th></tr></thead><tbody>';
      r.det.forEach(function (d) { h += '<tr><td class="st">' + esc(d.name) + "</td><td>" + d.n + "</td><td>" + d.n + "</td><td>" + d.w + "</td></tr>"; });
      if (r.cb) h += '<tr><td class="st">condition select</td><td>' + c + "</td><td>" + r.cb + "</td><td>" + r.cb + "</td></tr>";
      if (r.nab) h += '<tr><td class="st">next address</td><td>' + w + " words</td><td>" + r.nab + "</td><td>" + r.nab + "</td></tr>";
      h += '<tr><td class="st">total width</td><td></td><td><b>' + r.horW + "</b></td><td><b>" + r.verW + "</b></td></tr></tbody></table></div>";
      if (w) h += resGrid([["CM size, horizontal", humanBits(w * r.horW)], ["CM size, vertical", humanBits(w * r.verW)], ["saving", fmt(100 * (1 - r.verW / r.horW), 2) + " %"]]);
      $(".u-out", b).innerHTML = h;
    }
    b.addEventListener("input", run); b.addEventListener("change", run); run();
  }

  /* ================================================================
     8. Memory chips
     ================================================================ */
  function parseOrg(s) { var p = String(s).toUpperCase().split(/\s*[X×*]\s*/); return { words: parseSize(p[0]), width: parseInt(p[1], 10) }; }
  function memChips(mem, chip) {
    var rows = mem.words / chip.words, cols = mem.width / chip.width;
    var r = { rows: rows, cols: cols, chips: rows * cols, addr: log2(mem.words), chipAddr: log2(chip.words), dec: log2(rows), ok: Number.isInteger(rows) && Number.isInteger(cols) };
    r.map = [];
    for (var i = 0; i < Math.min(rows, 16); i++) r.map.push([i * chip.words, (i + 1) * chip.words - 1]);
    return r;
  }
  function setupMemChip(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Memory interfacing calculator");
    b.innerHTML = '<div class="w-row">' + field("Memory to build (words × bits)", inp("c-m", host.getAttribute("data-mem") || "64K x 16")) + field("Chip available", inp("c-c", host.getAttribute("data-chip") || "4K x 8")) + '</div><div class="c-out"></div>';
    function run() {
      var M = parseOrg($(".c-m", b).value), C = parseOrg($(".c-c", b).value);
      if (!(M.words > 0 && C.words > 0 && M.width > 0 && C.width > 0)) { $(".c-out", b).innerHTML = '<div class="w-out">Use the form 64K x 16.</div>'; return; }
      var r = memChips(M, C), w = Math.max(4, Math.ceil(r.addr / 4));
      var h = resGrid([["chips needed", r.chips + " = " + r.rows + " rows × " + r.cols + " per row"], ["address lines (memory)", fmt(r.addr)], ["address lines per chip", fmt(r.chipAddr)],
        ["lines to decoder", fmt(r.dec) + (r.dec >= 1 ? " → " + r.dec + "×" + r.rows + " decoder" : " (no decoder)")], ["data lines", M.width]]);
      if (!r.ok) h += '<div class="w-out"><span class="bad">Sizes do not divide evenly: chips cannot tile this memory exactly.</span></div>';
      else {
        h += '<div class="w-scroll"><table class="mini-tbl"><thead><tr><th>row (chip select)</th><th>word addresses</th><th>hex</th></tr></thead><tbody>';
        r.map.forEach(function (m, i) { h += "<tr><td>" + i + "</td><td>" + m[0] + " – " + m[1] + "</td><td>" + m[0].toString(16).toUpperCase().padStart(w, "0") + " – " + m[1].toString(16).toUpperCase().padStart(w, "0") + "</td></tr>"; });
        h += "</tbody></table></div>" + (r.rows > 16 ? '<div class="w-note">First 16 rows shown.</div>' : "") +
          '<div class="w-note">The low ' + fmt(r.chipAddr) + " address lines go to every chip; the high " + fmt(r.dec) + " lines feed the decoder, whose outputs drive the chip-select of one row. All " + r.cols + " chips of a row share the select and supply different data bits.</div>";
      }
      $(".c-out", b).innerHTML = h;
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     9. AMAT
     ================================================================ */
  function parseLevels(s) {
    return String(s).split(";").map(function (x) { return x.trim().split(/\s+/); }).filter(function (p) { return p.length >= 2; })
      .map(function (p) { return { name: p[0], t: parseTime(p[1]), h: p.length > 2 ? parseFloat(p[2]) : 1 }; });
  }
  function amat(levels, mode) {
    var T = 0, reach = 1, terms = [];
    levels.forEach(function (L, i) {
      var h = i === levels.length - 1 ? 1 : L.h;
      if (mode === "sim") { T += reach * h * L.t; terms.push({ reach: reach, h: h, t: L.t }); }
      else { T += reach * L.t; terms.push({ reach: reach, t: L.t }); }
      reach *= (1 - h);
    });
    return { T: T, terms: terms };
  }
  function setupAmat(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Average memory access time");
    var lv = parseLevels(host.getAttribute("data-levels") || "L1 2 0.9; L2 10 0.95; MEM 100 1");
    var h = '<div class="w-row">' + field("Access model", sel("am-mode", [["hier", "hierarchical (look-through: miss pays upper level too)"], ["sim", "simultaneous (look-aside / parallel)"]], host.getAttribute("data-mode") || "hier")) + "</div>";
    lv.forEach(function (L, i) {
      h += '<div class="w-row am-lv">' + field("Level", inp("am-n", L.name, ' size="5"')) + field("access time (ns)", inp("am-t", fmt(L.t), ' size="6"')) +
        (i < lv.length - 1 ? field("hit ratio (local)", inp("am-h", L.h, ' size="6"')) : '<span class="w-note">last level: always hits</span>') + "</div>";
    });
    b.innerHTML = h + '<div class="w-out am-out"></div>';
    function run() {
      var levels = $$(".am-lv", b).map(function (r) { var h2 = $(".am-h", r); return { name: $(".am-n", r).value, t: parseFloat($(".am-t", r).value), h: h2 ? parseFloat(h2.value) : 1 }; });
      var mode = $(".am-mode", b).value, r = amat(levels, mode);
      var expr = r.terms.map(function (t, i) { var miss = levels.slice(0, i).map(function (L) { return "(1 − " + L.h + ")"; }).join("·"); return (miss ? miss + "·" : "") + (mode === "sim" ? (i < levels.length - 1 ? levels[i].h + "·" : "") : "") + fmt(t.t); });
      var gl = 1; levels.slice(0, -1).forEach(function (L) { gl *= 1 - L.h; });
      $(".am-out", b).innerHTML = "T = " + expr.join(" + ") + "\n  = <span class=\"hl\">" + fmt(r.T) + " ns</span>" +
        "\nfraction of accesses reaching " + levels[levels.length - 1].name + " = " + fmt(gl, 6) +
        (mode === "hier" ? "\n(hierarchical: an access that misses in a level has already spent that level's time)" : "\n(simultaneous: all levels start together; an access costs only the time of the level that serves it)");
    }
    b.addEventListener("input", run); b.addEventListener("change", run); run();
  }

  /* ================================================================
     10. Cache address split
     ================================================================ */
  function cacheSplit(o) {
    var unit = o.word || 1, lines = o.size / o.block, full = o.ways === "full" || o.ways === 0, k = full ? lines : o.ways, sets = lines / k;
    var off = log2(o.block / unit), idx = log2(sets), tag = o.addr - idx - off;
    var extra = 0, ex = o.extra || [];
    if (ex.indexOf("valid") >= 0) extra += 1;
    if (ex.indexOf("dirty") >= 0) extra += 1;
    if (ex.indexOf("lru") >= 0) extra += clog2(k);
    return { lines: lines, sets: sets, k: k, off: off, idx: idx, tag: tag, extra: extra, tagDir: lines * (tag + extra), comps: k, compBits: tag, memBlocks: Math.pow(2, o.addr) / (o.block / unit), perSet: Math.pow(2, tag), full: full };
  }
  function setupCacheCalc(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Cache address split & tag directory");
    var ex = (host.getAttribute("data-extra") || "valid").split(/\s+/);
    b.innerHTML = '<div class="w-row">' + field("Address bits", inp("k-a", host.getAttribute("data-addr") || "32", ' size="4"')) + field("Cache data size", inp("k-s", host.getAttribute("data-size") || "64K", ' size="6"')) +
      field("Block size (bytes)", inp("k-b", host.getAttribute("data-block") || "32", ' size="5"')) + field("Associativity", sel("k-w", [["1", "direct-mapped"], ["2", "2-way"], ["4", "4-way"], ["8", "8-way"], ["16", "16-way"], ["full", "fully associative"]], host.getAttribute("data-ways") || "1")) +
      field("Addressable unit (bytes)", inp("k-u", host.getAttribute("data-word") || "1", ' size="3"')) + "</div>" +
      '<div class="w-row"><label class="w-field">Extra bits per line<span><label><input type="checkbox" class="k-v"' + (ex.indexOf("valid") >= 0 ? " checked" : "") + '> valid</label> <label><input type="checkbox" class="k-d"' + (ex.indexOf("dirty") >= 0 ? " checked" : "") + '> dirty</label> <label><input type="checkbox" class="k-l"' + (ex.indexOf("lru") >= 0 ? " checked" : "") + "> LRU (log₂ k)</label></span></label></div><div class=\"k-out\"></div>";
    function run() {
      var o = { addr: parseInt($(".k-a", b).value, 10), size: parseSize($(".k-s", b).value), block: parseSize($(".k-b", b).value), ways: $(".k-w", b).value === "full" ? "full" : parseInt($(".k-w", b).value, 10), word: parseInt($(".k-u", b).value, 10) || 1,
        extra: [$(".k-v", b).checked ? "valid" : "", $(".k-d", b).checked ? "dirty" : "", $(".k-l", b).checked ? "lru" : ""] };
      if (!(isPow2(o.size) && isPow2(o.block) && o.block <= o.size && o.addr > 0)) { $(".k-out", b).innerHTML = '<div class="w-out">Sizes must be powers of two and block ≤ cache.</div>'; return; }
      var r = cacheSplit(o);
      if (r.sets < 1 || !Number.isInteger(r.sets)) { $(".k-out", b).innerHTML = '<div class="w-out">Associativity exceeds the number of lines.</div>'; return; }
      var tot = r.tag + r.idx + r.off;
      var h = '<div class="bitfield"><span class="bf c1" style="--w:' + Math.max(r.tag, 3) + '">TAG<small>' + r.tag + " bits</small></span>" +
        (r.idx ? '<span class="bf c2" style="--w:' + Math.max(r.idx, 3) + '">' + (r.k === 1 ? "LINE" : "SET") + "<small>" + r.idx + " bits</small></span>" : "") +
        '<span class="bf c3" style="--w:' + Math.max(r.off, 3) + '">OFFSET<small>' + r.off + " bits</small></span></div>" +
        '<div class="bitfield-cap">' + tot + "-bit address" + (r.tag < 0 ? " — tag negative: cache larger than memory?" : "") + "</div>" +
        resGrid([["lines (blocks) in cache", pow2s(r.lines) === String(r.lines) ? r.lines : r.lines + " = " + pow2s(r.lines)], ["sets", r.full ? "1 (fully associative)" : r.sets + (r.k === 1 ? " (= lines)" : "")],
          ["ways k", r.k], ["memory blocks mapping to one " + (r.k === 1 ? "line" : "set"), pow2s(r.perSet)], ["tag + extra bits per line", r.tag + " + " + r.extra + " = " + (r.tag + r.extra)],
          ["tag directory size", humanBits(r.tagDir)], ["comparators", r.comps + " × " + r.tag + "-bit"], ["output mux", r.k > 1 ? r.k + "-to-1" : "none"]]);
      $(".k-out", b).innerHTML = h;
    }
    b.addEventListener("input", run); b.addEventListener("change", run); run();
  }

  /* ================================================================
     11. Cache simulator (+ 3 Cs)
     ================================================================ */
  function cacheSim(refs, lines, ways, policy, keepRows) {
    var k = ways === "full" ? lines : ways, S = lines / k, sets = [], t = 0, rows = [], hits = 0, seen = {}, fa = [], comp = 0, cap = 0, conf = 0;
    for (var i = 0; i < S; i++) sets.push([]);
    refs.forEach(function (blk) {
      t++;
      var s = ((blk % S) + S) % S, set = sets[s], hit = -1, ev = null, cls = "";
      for (var j = 0; j < set.length; j++) if (set[j].b === blk) { hit = j; break; }
      // fully-associative LRU of the same size, for the 3 Cs
      var fi = fa.indexOf(blk), faHit = fi >= 0;
      if (faHit) fa.splice(fi, 1); else if (fa.length >= lines) fa.shift();
      fa.push(blk);
      if (hit >= 0) { hits++; set[hit].u = t; }
      else {
        if (!seen[blk]) { cls = "compulsory"; comp++; } else if (!faHit) { cls = "capacity"; cap++; } else { cls = "conflict"; conf++; }
        if (set.length < k) set.push({ b: blk, u: t, i: t });
        else {
          var v = 0;
          for (var x = 1; x < set.length; x++) if (policy === "fifo" ? set[x].i < set[v].i : set[x].u < set[v].u) v = x;
          ev = set[v].b; set[v] = { b: blk, u: t, i: t };
        }
      }
      seen[blk] = 1;
      if (keepRows) rows.push({ blk: blk, set: s, hit: hit >= 0, ev: ev, cls: cls, snap: set.map(function (e) { return e.b; }) });
    });
    return { hits: hits, misses: refs.length - hits, rows: rows, sets: sets.map(function (st) { return st.map(function (e) { return e.b; }); }), S: S, k: k, comp: comp, cap: cap, conf: conf };
  }
  function setupCacheSim(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Cache simulator");
    var blkSz = host.getAttribute("data-block") || "";
    b.innerHTML = '<div class="w-row">' + field("Cache lines", inp("s-l", host.getAttribute("data-lines") || "8", ' size="4"')) +
      field("Associativity", sel("s-w", [["1", "direct-mapped"], ["2", "2-way"], ["4", "4-way"], ["8", "8-way"], ["full", "fully associative"]], host.getAttribute("data-ways") || "1")) +
      field("Replacement", sel("s-p", [["lru", "LRU"], ["fifo", "FIFO"]], host.getAttribute("data-policy") || "lru")) +
      field("Block size (bytes, blank = refs are block numbers)", inp("s-b", blkSz, ' size="5"')) + "</div>" +
      '<div class="w-row">' + field("Reference sequence", inp("s-r wide", host.getAttribute("data-refs") || "0 4 8 0 4 8")) + '</div><div class="s-out"></div>';
    function run() {
      var L = parseInt($(".s-l", b).value, 10), W = $(".s-w", b).value === "full" ? "full" : parseInt($(".s-w", b).value, 10), bs = parseInt($(".s-b", b).value, 10), raw = nums($(".s-r", b).value);
      if (!(L > 0) || !raw.length || raw.some(isNaN) || (W !== "full" && L % W)) { $(".s-out", b).innerHTML = '<div class="w-out">Check the inputs (lines must be a multiple of the associativity).</div>'; return; }
      var blocks = bs > 0 ? raw.map(function (a) { return Math.floor(a / bs); }) : raw;
      var r = cacheSim(blocks, L, W, $(".s-p", b).value, true);
      var h = '<div class="w-scroll"><table class="mini-tbl cache-tbl"><thead><tr><th>#</th>' + (bs > 0 ? "<th>address</th>" : "") + "<th>block</th><th>" + (r.k === 1 ? "line" : "set") + "</th><th>result</th><th>evicted</th><th>miss type</th><th>" + (r.k === 1 ? "line" : "set") + " now holds</th></tr></thead><tbody>";
      r.rows.forEach(function (x, i) {
        h += "<tr><td>" + (i + 1) + "</td>" + (bs > 0 ? "<td>" + raw[i] + "</td>" : "") + "<td>" + x.blk + "</td><td>" + (r.S === 1 ? "0" : x.set) + '</td><td class="' + (x.hit ? "hit" : "miss") + '">' + (x.hit ? "hit" : "miss") +
          '</td><td class="ev">' + (x.ev == null ? "" : x.ev) + "</td><td>" + x.cls + "</td><td>" + x.snap.join(", ") + "</td></tr>";
      });
      h += "</tbody></table></div>" + resGrid([["hits", r.hits], ["misses", r.misses], ["hit ratio", fmt(r.hits / blocks.length)], ["compulsory / capacity / conflict", r.comp + " / " + r.cap + " / " + r.conf]]);
      h += '<div class="cache-grid">' + r.sets.map(function (st, i) { return "<div class=\"cache-set\"><b>" + (r.k === 1 ? "line " : "set ") + i + "</b>" + (st.length ? st.map(function (x) { return "<span>" + x + "</span>"; }).join("") : '<span style="opacity:.4">—</span>') + "</div>"; }).join("") + "</div>";
      $(".s-out", b).innerHTML = h + '<div class="w-note">Miss types: compulsory = first reference to the block; capacity = would also miss in a fully associative LRU cache of the same size; conflict = the rest.</div>';
    }
    b.addEventListener("input", run); b.addEventListener("change", run); run();
  }

  /* ================================================================
     12. Loop miss counter
     ================================================================ */
  function loopMiss(o) {
    var refs = [], R = o.rows, C = o.cols, e = o.elem, base = o.base || 0;
    if (o.order === "col") { for (var j = 0; j < C; j++) for (var i = 0; i < R; i++) refs.push(Math.floor((base + (i * C + j) * e) / o.block)); }
    else { for (var i2 = 0; i2 < R; i2++) for (var j2 = 0; j2 < C; j2++) refs.push(Math.floor((base + (i2 * C + j2) * e) / o.block)); }
    var lines = o.cache / o.block;
    var r = cacheSim(refs, lines, o.ways === "full" ? "full" : o.ways, "lru", false);
    return { refs: refs.length, misses: r.misses, hits: r.hits, lines: lines };
  }
  function setupLoopMiss(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Array traversal miss counter");
    b.innerHTML = '<div class="w-row">' + field("rows", inp("l-r", host.getAttribute("data-rows") || "64", ' size="5"')) + field("cols", inp("l-c", host.getAttribute("data-cols") || "64", ' size="5"')) +
      field("element bytes", inp("l-e", host.getAttribute("data-elem") || "4", ' size="3"')) + field("Loop order", sel("l-o", [["row", "row-wise: for i { for j { A[i][j] } }"], ["col", "column-wise: for j { for i { A[i][j] } }"]], host.getAttribute("data-order") || "row")) + "</div>" +
      '<div class="w-row">' + field("cache size", inp("l-s", host.getAttribute("data-cache") || "1K", ' size="6"')) + field("block bytes", inp("l-b", host.getAttribute("data-block") || "16", ' size="5"')) +
      field("Associativity", sel("l-w", [["1", "direct-mapped"], ["2", "2-way"], ["4", "4-way"], ["full", "fully associative"]], host.getAttribute("data-ways") || "1")) + field("array base address", inp("l-base", host.getAttribute("data-base") || "0", ' size="6"')) + '</div><div class="l-out"></div>';
    function run() {
      var o = { rows: parseInt($(".l-r", b).value, 10), cols: parseInt($(".l-c", b).value, 10), elem: parseInt($(".l-e", b).value, 10), order: $(".l-o", b).value, cache: parseSize($(".l-s", b).value), block: parseSize($(".l-b", b).value),
        ways: $(".l-w", b).value === "full" ? "full" : parseInt($(".l-w", b).value, 10), base: parseInt($(".l-base", b).value, 10) || 0 };
      if (!(o.rows > 0 && o.cols > 0 && o.elem > 0 && isPow2(o.cache) && isPow2(o.block)) || o.rows * o.cols > 4e6) { $(".l-out", b).innerHTML = '<div class="w-out">Check the inputs (at most 4 million elements; sizes powers of two).</div>'; return; }
      var r = loopMiss(o), arr = o.rows * o.cols * o.elem;
      $(".l-out", b).innerHTML = resGrid([["accesses", r.refs], ["misses", r.misses], ["hits", r.hits], ["miss ratio", fmt(r.misses / r.refs, 6)], ["array size", human(arr)], ["blocks in array", fmt(arr / o.block)], ["cache lines", r.lines]]) +
        '<div class="w-note">Row-major storage: A[i][j] is at base + (i·cols + j)·element. Cache starts empty, LRU replacement.</div>';
    }
    b.addEventListener("input", run); b.addEventListener("change", run); run();
  }

  /* ================================================================
     13. I/O overhead
     ================================================================ */
  function ioCalc(o) {
    var xfers = o.rate / o.unit;
    return { xfers: xfers, poll: xfers * o.poll / o.f, intr: xfers * o.intr / o.f, dmaBlocks: o.rate / o.block, dma: (o.rate / o.block) * o.dma / o.f };
  }
  function setupIo(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Polling vs interrupt vs DMA overhead");
    function g(k, d) { return host.getAttribute("data-" + k) || d; }
    b.innerHTML = '<div class="w-row">' + field("CPU clock", inp("io-f", g("f", "1GHz"), ' size="7"')) + field("device rate (bytes/s)", inp("io-r", g("rate", "2MB"), ' size="7"')) +
      field("bytes per poll / interrupt", inp("io-u", g("unit", "4"), ' size="4"')) + "</div>" +
      '<div class="w-row">' + field("cycles per poll", inp("io-p", g("poll", "400"), ' size="6"')) + field("cycles per interrupt", inp("io-i", g("intr", "500"), ' size="6"')) +
      field("DMA cycles per block (setup + done intr)", inp("io-d", g("dma", "1000"), ' size="6"')) + field("DMA block bytes", inp("io-b", g("block", "4K"), ' size="6"')) + '</div><div class="io-out"></div>';
    function run() {
      var o = { f: parseFreq($(".io-f", b).value), rate: parseSize($(".io-r", b).value), unit: parseSize($(".io-u", b).value), poll: parseFloat($(".io-p", b).value), intr: parseFloat($(".io-i", b).value), dma: parseFloat($(".io-d", b).value), block: parseSize($(".io-b", b).value) };
      var r = ioCalc(o);
      $(".io-out", b).innerHTML = resGrid([["transfers per second", fmt(r.xfers, 2)], ["polling: CPU fraction", fmt(100 * r.poll, 4) + " %"], ["interrupts: CPU fraction", fmt(100 * r.intr, 4) + " %"], ["DMA blocks per second", fmt(r.dmaBlocks, 4)], ["DMA: CPU fraction", fmt(100 * r.dma, 4) + " %"]]) +
        '<div class="w-out">fraction = (events per second × cycles per event) / clock rate\npolling: ' + fmt(r.xfers, 2) + " × " + o.poll + " / " + o.f + "\ninterrupt: " + fmt(r.xfers, 2) + " × " + o.intr + " / " + o.f + "\nDMA: " + fmt(r.dmaBlocks, 4) + " × " + o.dma + " / " + o.f + "</div>";
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     14. Pipeline performance calculator
     ================================================================ */
  function pipeCalc(d, latch, n) {
    var k = d.length, mx = Math.max.apply(null, d), sum = d.reduce(function (s, x) { return s + x; }, 0), clk = mx + latch;
    var tp = (k + n - 1) * clk, tnp = n * sum;
    return { k: k, clk: clk, sum: sum, tp: tp, tnp: tnp, speedup: tnp / tp, limit: sum / clk, thr: n / tp, eff: (tnp / tp) / k };
  }
  function setupPipeCalc(host) {
    var b = widgetShell(host, host.getAttribute("data-title") || "Pipeline performance calculator");
    b.innerHTML = '<div class="w-row">' + field("Stage delays (ns)", inp("pc-d", host.getAttribute("data-stages") || "5 7 10 8 6", ' size="20"')) + field("Latch delay (ns)", inp("pc-l", host.getAttribute("data-latch") || "1", ' size="4"')) +
      field("Instructions n", inp("pc-n", host.getAttribute("data-n") || "100", ' size="7"')) + '</div><div class="pc-out"></div>';
    function run() {
      var d = nums($(".pc-d", b).value), L = parseFloat($(".pc-l", b).value) || 0, n = parseInt($(".pc-n", b).value, 10);
      if (!d.length || d.some(isNaN) || !(n > 0)) return;
      var r = pipeCalc(d, L, n);
      $(".pc-out", b).innerHTML = resGrid([["stages k", r.k], ["clock = max + latch", fmt(r.clk) + " ns"], ["pipelined time (k+n−1)·clk", fmt(r.tp) + " ns"], ["non-pipelined n·Σd", fmt(r.tnp) + " ns"],
        ["speed-up", fmt(r.speedup)], ["limit n → ∞ (Σd / clk)", fmt(r.limit)], ["throughput", fmt(r.thr * 1000, 4) + " instr/µs"], ["efficiency S/k", fmt(r.eff)]]) +
        '<div class="w-note">Non-pipelined time uses Σ stage delays with no latch (the usual GATE convention). Change it if a question says the non-pipelined machine also has the latch.</div>';
    }
    b.addEventListener("input", run); run();
  }

  /* ================================================================
     15. Pipeline timing simulator
     ================================================================ */
  var REGRX = /^(\$?[a-z]{1,3}\d{1,2}|\$[a-z]+\d?)$/i;
  function parseInstr(line) {
    var m = /@(\d+)\s*$/.exec(line), lat = m ? parseInt(m[1], 10) : 1;
    var txt = line.replace(/@\d+\s*$/, "").replace(/^\s*\w+\s*:\s*(?=[a-z])/i, "").trim();
    var sp = txt.split(/\s+/), op = sp[0].toUpperCase(), rest = txt.slice(sp[0].length).trim();
    var ops = rest ? rest.split(/\s*,\s*/) : [];
    var ins = { text: txt, op: op, dst: null, src: [], kind: "alu", lat: lat, storeData: null };
    function regOf(t) { t = (t || "").trim(); var mm = /\(\s*([^)\s]+)\s*\)/.exec(t); if (mm) return REGRX.test(mm[1]) ? mm[1].toUpperCase() : null; return REGRX.test(t) ? t.toUpperCase() : null; }
    if (/^(NOP|HALT)$/.test(op)) ins.kind = "nop";
    else if (/^(LW|LD|LOAD|LB|LH|LBU|LHU|LDR|L\.D|L\.S|LWC1|MOVM)$/.test(op)) { ins.kind = "load"; ins.dst = regOf(ops[0]); var bb = regOf(ops[1]); if (bb) ins.src.push(bb); }
    else if (/^(SW|ST|STORE|SB|SH|STR|S\.D|S\.S|SWC1)$/.test(op)) { ins.kind = "store"; ins.storeData = regOf(ops[0]); var bs = regOf(ops[1]); if (bs) ins.src.push(bs); if (ins.storeData) ins.src.push(ins.storeData); }
    else if (/^(J|JMP|JUMP|JAL|CALL|RET)$/.test(op)) { ins.kind = "branch"; }
    else if (/^(JR|JALR)$/.test(op)) { ins.kind = "branch"; ops.forEach(function (o) { var r = regOf(o); if (r) ins.src.push(r); }); }
    else if (/^B/.test(op)) { ins.kind = "branch"; ops.slice(0, Math.max(ops.length - 1, 0)).forEach(function (o) { var r = regOf(o); if (r) ins.src.push(r); }); }
    else { ins.dst = regOf(ops[0]); ops.slice(1).forEach(function (o) { var r = regOf(o); if (r) ins.src.push(r); }); }
    return ins;
  }
  function pipeSim(lines, cfg) {
    var st = cfg.stages, S = st.length, ix = {};
    st.forEach(function (s, i) { ix[s.toUpperCase()] = i; });
    function at(name, dflt) { var k = name ? ix[String(name).toUpperCase()] : undefined; return k === undefined ? dflt : k; }
    var RD = at(cfg.read, at("ID", Math.min(1, S - 1))), USE = at(cfg.use, at("EX", Math.min(2, S - 1))), MEM = at(cfg.mem, at("MEM", USE)), WB = at(cfg.wb, S - 1);
    var BR = cfg.branch && String(cfg.branch).toLowerCase() !== "none" ? at(cfg.branch, USE) : -1;
    var I = lines.map(parseInstr), start = [], dur = [], lastW = {}, prodOf = [], notes = [];
    function leave(i, s) { return s < S - 1 ? start[i][s + 1] : start[i][s] + dur[i][s]; }
    function endOf(i, s) { return start[i][s] + dur[i][s] - 1; }
    I.forEach(function (ins, i) {
      dur[i] = st.map(function (_, s) { return s === USE ? ins.lat : 1; });
      start[i] = [];
      var prods = ins.src.map(function (r) { return { r: r, p: lastW[r] }; }).filter(function (x) { return x.p !== undefined; });
      prodOf[i] = prods;
      for (var s = 0; s < S; s++) {
        var t = s === 0 ? (i === 0 ? 1 : 1) : start[i][s - 1] + dur[i][s - 1];
        if (i > 0) t = Math.max(t, leave(i - 1, s));
        if (s === 0 && i > 0 && BR >= 0 && I[i - 1].kind === "branch") t = Math.max(t, leave(i - 1, BR));
        prods.forEach(function (x) {
          var p = x.p, pk = I[p].kind;
          if (cfg.fwd) {
            var need = (ins.kind === "store" && x.r === ins.storeData && ins.src.indexOf(x.r) === ins.src.lastIndexOf(x.r)) ? MEM : (ins.kind === "branch" && BR >= 0 ? Math.min(BR, USE) : USE);
            if (ins.kind === "branch" && BR >= 0 && BR < USE) need = BR;
            var ready = pk === "load" ? endOf(p, MEM) : endOf(p, USE);
            if (ins.kind === "branch" && BR >= 0 && BR < USE && need === BR) { if (s === BR + 1) t = Math.max(t, ready + 2); }
            else if (s === need) t = Math.max(t, ready + 1);
            // the operand can always be read from the register file once written
          } else {
            if (s === RD + 1) t = Math.max(t, endOf(p, WB) + (cfg.split ? 1 : 2));
          }
        });
        start[i][s] = t;
      }
      if (ins.dst) lastW[ins.dst] = i;
    });
    var n = I.length, total = n ? leave(n - 1, S - 1) - 1 : 0, ideal = n ? S + n - 1 + I.reduce(function (a, x) { return a + x.lat - 1; }, 0) : 0;
    // dependences
    var deps = { RAW: [], WAR: [], WAW: [] };
    I.forEach(function (b2, j) {
      b2.src.forEach(function (r) { for (var i2 = j - 1; i2 >= 0; i2--) if (I[i2].dst === r) { deps.RAW.push([i2, j, r]); break; } });
      if (b2.dst) {
        for (var i3 = j - 1; i3 >= 0; i3--) { if (I[i3].dst === b2.dst) { deps.WAW.push([i3, j, b2.dst]); break; } }
        for (var i4 = j - 1; i4 >= 0; i4--) { if (I[i4].dst === b2.dst) break; if (I[i4].src.indexOf(b2.dst) >= 0) deps.WAR.push([i4, j, b2.dst]); }
      }
    });
    deps.RAW = deps.RAW.filter(function (d, k, arr) { return arr.findIndex(function (e) { return e[0] === d[0] && e[1] === d[1] && e[2] === d[2]; }) === k; });
    return { I: I, start: start, dur: dur, S: S, total: total, ideal: ideal, stalls: total - (n ? S + n - 1 : 0), extraLat: ideal - (n ? S + n - 1 : 0), deps: deps, leave: leave };
  }
  function setupPipeSim(host) {
    var lines = srcText(host);
    var b = widgetShell(host, host.getAttribute("data-title") || "Pipeline timing simulator");
    var stg = host.getAttribute("data-stages") || "IF ID EX MEM WB";
    var cfgAttr = { read: host.getAttribute("data-read"), use: host.getAttribute("data-use"), mem: host.getAttribute("data-mem"), wb: host.getAttribute("data-wb") };
    b.innerHTML = '<div class="w-row">' + field("Stages", inp("ps-st", stg, ' size="22"')) + field("Operand forwarding", sel("ps-f", [["on", "on"], ["off", "off"]], host.getAttribute("data-fwd") || "on")) +
      field("Register file write 1st half / read 2nd half", sel("ps-sp", [["on", "yes (split cycle)"], ["off", "no"]], host.getAttribute("data-split") || "on")) +
      field("Branches resolved in", inp("ps-br", host.getAttribute("data-branch") || "EX", ' size="5" title="stage name, or none"')) + "</div>" +
      '<div class="w-row">' + field("Program (destination first; @k = k-cycle " + (cfgAttr.use || "EX") + ")", '<textarea class="ps-prog" rows="' + Math.max(4, lines.length + 1) + '" style="font:13px var(--font-mono);min-width:320px">' + esc(lines.join("\n")) + "</textarea>") + "</div>" +
      '<div class="ps-out"></div>';
    function run() {
      var prog = $(".ps-prog", b).value.split("\n").map(function (l) { return l.replace(/\/\/.*$/, "").replace(/;.*$/, "").trim(); }).filter(Boolean);
      var stages = $(".ps-st", b).value.trim().split(/[\s,]+/).filter(Boolean);
      if (!prog.length || stages.length < 2) { $(".ps-out", b).innerHTML = '<div class="w-out">Enter at least one instruction and two stages.</div>'; return; }
      var r = pipeSim(prog, { stages: stages, fwd: $(".ps-f", b).value === "on", split: $(".ps-sp", b).value === "on", branch: $(".ps-br", b).value.trim() || "none", read: cfgAttr.read, use: cfgAttr.use, mem: cfgAttr.mem, wb: cfgAttr.wb });
      var h = '<div class="w-scroll"><table class="pipe-tbl"><thead><tr><th>instruction</th>';
      for (var c = 1; c <= r.total; c++) h += "<th>" + c + "</th>";
      h += "</tr></thead><tbody>";
      r.I.forEach(function (ins, i) {
        var cells = [];
        for (var s = 0; s < r.S; s++) {
          var a = r.start[i][s], lv = r.leave(i, s);
          for (var t = a; t < lv; t++) cells[t] = t < a + r.dur[i][s] ? { txt: stages[s] + (r.dur[i][s] > 1 ? (t - a + 1) : ""), cls: "s" + (s % 6) } : { txt: "–", cls: "stall", tip: "stalled in " + stages[s] };
        }
        h += '<tr><td class="ins">I' + (i + 1) + ": " + esc(ins.text) + "</td>";
        for (var c2 = 1; c2 <= r.total; c2++) { var x = cells[c2]; h += x ? '<td class="' + x.cls + '"' + (x.tip ? ' title="' + x.tip + '"' : "") + ">" + x.txt + "</td>" : "<td></td>"; }
        h += "</tr>";
      });
      h += "</tbody></table></div>";
      var dl = function (arr) { return arr.length ? arr.map(function (d) { return "I" + (d[0] + 1) + "→I" + (d[1] + 1) + " (" + d[2] + ")"; }).join(", ") : "none"; };
      h += resGrid([["total cycles", r.total], ["ideal (k + n − 1)", r.S + r.I.length - 1], ["cycles beyond k + n − 1", r.stalls + (r.extraLat ? " (incl. " + r.extraLat + " extra multi-cycle " + (cfgAttr.use || "EX") + " cycles)" : "")], ["CPI (total / n)", fmt(r.total / r.I.length)]]) +
        '<div class="w-out">RAW: ' + dl(r.deps.RAW) + "\nWAR: " + dl(r.deps.WAR) + "\nWAW: " + dl(r.deps.WAW) + "</div>" +
        '<div class="w-note">Hatched "–" cells: the instruction is held in that stage (stall/bubble). In-order pipeline, one instruction per stage. ' +
        "With forwarding an ALU result is usable in the next cycle's " + (cfgAttr.use || "EX") + ", a load result one cycle later; without forwarding the reader waits in " + (cfgAttr.read || "ID") + " until the writer's " + (cfgAttr.wb || "WB") + ". A branch blocks the next fetch until it is resolved (stall, or predict-not-taken with the branch taken).</div>";
      $(".ps-out", b).innerHTML = h;
    }
    b.addEventListener("input", run); b.addEventListener("change", run); run();
  }

  /* ================================================================
     16. Drill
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
      var bt = el("button", { type: "button" }, esc(o));
      bt.addEventListener("click", function () {
        if (answered) return; answered = true; seen++;
        var it = items[order[pos]], ok = o === it.a;
        if (ok) score++;
        bt.classList.add(ok ? "correct" : "wrong");
        $$("button", row).forEach(function (x) { if (x.textContent === it.a) x.classList.add("correct"); });
        why.innerHTML = (ok ? '<span class="ok">✓ Correct.</span> ' : '<span class="bad">✗ Answer: ' + esc(it.a) + ".</span> ") + it.why;
        sc.textContent = "Score: " + score + " / " + seen + "  ·  item " + (pos + 1) + " of " + items.length;
      });
      row.appendChild(bt);
    });
    function showQ() {
      answered = false;
      $$("button", row).forEach(function (x) { x.classList.remove("correct", "wrong"); });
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
  window.COAENG = { perf: perf, amdahl: amdahl, expandOpcode: expandOpcode, addrModes: addrModes, parseModeSpec: parseModeSpec, intRep: intRep, interpret: interpret,
    booth: booth, shiftAdd: shiftAdd, restoringDiv: restoringDiv, nonRestoringDiv: nonRestoringDiv, fpEncode: fpEncode, fpDecode: fpDecode, ucw: ucw,
    memChips: memChips, parseOrg: parseOrg, amat: amat, parseLevels: parseLevels, cacheSplit: cacheSplit, cacheSim: cacheSim, loopMiss: loopMiss, ioCalc: ioCalc,
    pipeCalc: pipeCalc, pipeSim: pipeSim, parseInstr: parseInstr, parseSize: parseSize, parseFreq: parseFreq, parseTime: parseTime };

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
  var W = { "perf-calc": setupPerf, "opcode-calc": setupOpcode, "mode-sim": setupModes, "int-calc": setupInt, "arith-sim": setupArith, "ieee-calc": setupIeee,
    "ucw-calc": setupUcw, "mem-chip": setupMemChip, "amat-calc": setupAmat, "cache-calc": setupCacheCalc, "cache-sim": setupCacheSim, "loop-miss": setupLoopMiss,
    "io-calc": setupIo, "pipe-calc": setupPipeCalc, "pipe-sim": setupPipeSim, "drill": setupDrill };
  Object.keys(W).forEach(function (k) { $$("div." + k).forEach(function (n) { safe(W[k], n); }); });
  window.addEventListener("beforeprint", function () { $$("details").forEach(function (d) { d.open = true; }); });
})();
