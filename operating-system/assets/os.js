/* =====================================================================
   GATE CSE · Operating System notes — shared page behaviour + engine
   ---------------------------------------------------------------------
   Page shell (same contract as the CN / TOC notes): sidebar, on-page TOC,
   scroll-spy, pager, theme toggle, progress, MCQ / MSQ / NAT checking.

   Engine widgets (vanilla JS, no dependencies). Text formats are listed in
   BLUEPRINT.md ("Engine widgets"):
     .sched-sim   CPU scheduling simulator (Gantt + table)
     .page-sim    page-replacement simulator (FIFO/LRU/OPT/Clock/LFU/MRU)
     .banker-sim  Banker's safety / request / detection
     .disk-sim    disk scheduling (FCFS/SSTF/SCAN/C-SCAN/LOOK/C-LOOK)
     .alloc-sim   contiguous allocation (first/next/best/worst fit)
     .addr-calc   paging address / page-table calculator
     .emat-calc   TLB / page-fault effective access time calculator
     .inode-calc  inode max file size + accesses calculator
     .inter-sim   interleaving explorer (shared variables, semaphores)
     .fork-sim    fork() tree explorer
     .drill       classification drill
     .gantt-static  static Gantt bar
   ===================================================================== */
(function () {
  "use strict";

  var CHAPTERS = [
    { n: "00", file: "index.html",                      title: "Hub & Study Plan",              group: "Start" },
    { n: "01", file: "01-system-calls.html",            title: "OS Basics & System Calls",      group: "Processes" },
    { n: "02", file: "02-processes-threads.html",       title: "Processes & Threads",           group: "Processes" },
    { n: "03", file: "03-cpu-scheduling.html",          title: "CPU Scheduling",                group: "Processes" },
    { n: "04", file: "04-synchronization.html",         title: "Synchronization",               group: "Concurrency" },
    { n: "05", file: "05-classic-problems-ipc.html",    title: "Classic Problems & IPC",        group: "Concurrency" },
    { n: "06", file: "06-deadlock.html",                title: "Deadlock",                      group: "Concurrency" },
    { n: "07", file: "07-memory-management.html",       title: "Memory Management",             group: "Memory" },
    { n: "08", file: "08-virtual-memory.html",          title: "Virtual Memory",                group: "Memory" },
    { n: "09", file: "09-file-systems.html",            title: "File Systems",                  group: "Storage & I/O" },
    { n: "10", file: "10-io-disk-scheduling.html",      title: "I/O & Disk Scheduling",         group: "Storage & I/O" },
    { n: "11", file: "11-exam-toolkit.html",            title: "Exam Toolkit & Mock Test",      group: "Revision" }
  ];
  window.OS_CHAPTERS = CHAPTERS;

  var DONE_KEY = "os-done-v1";
  var THEME_KEY = "os-theme";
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
    var html = '<a class="brand" href="index.html"><span class="brand-mark">OS</span>' +
      '<span class="brand-text"><b>Operating System</b><span>GATE CSE · deep notes</span></span></a>' +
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

  /* ================================================================
     ENGINE helpers
     ================================================================ */
  var SVGNS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function srcText(node) {
    return (node.textContent || "").split("\n").map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.indexOf("//") !== 0; });
  }
  function fmt(x) {
    if (typeof x !== "number" || !isFinite(x)) return String(x);
    var r = Math.round(x * 10000) / 10000;
    return String(r);
  }
  function parseSize(s) {
    s = String(s || "").trim().toUpperCase().replace(/B$/, "");
    var m = /^([\d.]+)\s*([KMGT]?)$/.exec(s);
    if (!m) return NaN;
    var mult = { "": 1, K: 1024, M: 1048576, G: 1073741824, T: 1099511627776 }[m[2]];
    return parseFloat(m[1]) * mult;
  }
  function human(bytes) {
    var u = ["B", "KB", "MB", "GB", "TB", "PB", "EB"], i = 0, x = bytes;
    while (x >= 1024 && i < u.length - 1 && Math.abs(x / 1024 - Math.round(x / 1024)) < 1e-9 * x + 1e-9) { x /= 1024; i++; }
    while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; }
    return fmt(x) + " " + u[i];
  }
  function pow2(n) { var e = Math.log2(n); return Math.abs(e - Math.round(e)) < 1e-9 ? "2^" + Math.round(e) : null; }
  function nums(s) { return String(s || "").split(/[\s,]+/).filter(Boolean).map(Number); }
  function widgetShell(host, title) {
    host.classList.add("widget");
    host.innerHTML = '<div class="widget-head">' + esc(title) + '</div><div class="widget-body"></div>';
    return $(".widget-body", host);
  }
  function field(label, inner) { return '<label class="w-field">' + label + inner + "</label>"; }

  /* Gantt renderer: segs = [{name, s, e, idle?, cs?, color}] */
  function renderGantt(segs, colorOf) {
    if (!segs.length) return "";
    var t0 = segs[0].s, t1 = segs[segs.length - 1].e, span = (t1 - t0) || 1;
    var bar = "", ticks = "", seen = {};
    segs.forEach(function (g) {
      var w = 100 * (g.e - g.s) / span;
      var cls = g.idle ? "idle" : g.cs ? "cs" : (colorOf ? colorOf(g.name) : "pc0");
      bar += '<span class="' + cls + '" style="width:' + w + '%" title="' + esc(g.name + " " + fmt(g.s) + "–" + fmt(g.e)) + '">' +
        (w > 3.2 ? esc(g.idle ? "idle" : g.cs ? "cs" : g.name) : "") + "</span>";
    });
    var pts = [t0]; segs.forEach(function (g) { pts.push(g.e); });
    var lastPos = -100;
    pts.forEach(function (p) {
      if (seen[p]) return; seen[p] = 1;
      var pos = 100 * (p - t0) / span;
      if (pos - lastPos < 2.2 && p !== t1) return;
      lastPos = pos;
      ticks += '<i style="left:' + pos + '%">' + fmt(p) + "</i>";
    });
    return '<div class="w-scroll"><div class="gantt"><div class="gantt-bar">' + bar + '</div><div class="gantt-ticks">' + ticks + "</div></div></div>";
  }
  function colorMap(names) {
    var map = {};
    names.forEach(function (n, i) { map[n] = "pc" + (i % 8); });
    return function (n) { return map[n] || "pc7"; };
  }

  /* ================================================================
     1. CPU scheduling simulator
     ================================================================ */
  var ALGOS = {
    fcfs: "FCFS", sjf: "SJF (non-preemptive)", srtf: "SRTF (preemptive SJF)", rr: "Round Robin",
    prio: "Priority (non-preemptive)", "prio-p": "Priority (preemptive)", hrrn: "HRRN", ljf: "LJF (non-preemptive)", lrtf: "LRTF (preemptive)"
  };
  function schedule(procs, algo, opt) {
    opt = opt || {};
    var q = opt.q || 2, cs = opt.cs || 0, hiHigh = opt.prio === "high";
    var P = procs.map(function (p, i) { return { name: p.name, at: p.at, bt: p.bt, pr: p.pr, i: i, rem: p.bt, start: null, ct: null }; });
    var segs = [], log = [], t = 0, last = null, switches = 0, done = 0, n = P.length;
    function push(name, s, e, kind) {
      if (e - s <= 1e-12) return;
      var g = segs[segs.length - 1];
      if (g && g.name === name && !kind && !g.idle && !g.cs && Math.abs(g.e - s) < 1e-12) g.e = e;
      else segs.push({ name: name, s: s, e: e, idle: kind === "idle", cs: kind === "cs" });
    }
    function prioKey(p) { return hiHigh ? -p.pr : p.pr; }
    function better(a, b, key) { // true if a should run before b
      var ka = key(a), kb = key(b);
      if (Math.abs(ka - kb) > 1e-12) return ka < kb;
      if (a.at !== b.at) return a.at < b.at;
      return a.i < b.i;
    }
    function keyFn(p) {
      switch (algo) {
        case "fcfs": return p.at;
        case "sjf": return p.bt;
        case "srtf": return p.rem;
        case "ljf": return -p.bt;
        case "lrtf": return -p.rem;
        case "prio": case "prio-p": return prioKey(p);
        case "hrrn": return -((t - p.at + p.bt) / p.bt);
      }
      return 0;
    }
    function dispatch(p) {
      if (cs > 0 && last && last !== p) { push("cs", t, t + cs, "cs"); t += cs; }
      if (last && last !== p) switches++;
      if (p.start === null) p.start = t;
      last = p;
    }
    function readyList() { return P.filter(function (p) { return p.at <= t + 1e-12 && p.rem > 1e-12; }); }
    function nextArrival() {
      var na = Infinity; P.forEach(function (p) { if (p.rem > 1e-12 && p.at > t + 1e-12) na = Math.min(na, p.at); });
      return na;
    }
    if (algo === "rr") {
      var queue = [], inQ = {};
      var order = P.slice().sort(function (a, b) { return a.at - b.at || a.i - b.i; });
      var admitted = 0;
      function admit(upTo) { while (admitted < order.length && order[admitted].at <= upTo + 1e-12) { queue.push(order[admitted]); admitted++; } }
      admit(t);
      var guard = 0;
      while (done < n && guard++ < 100000) {
        if (!queue.length) {
          var na = order[admitted].at; push("idle", t, na, "idle"); t = na; admit(t); continue;
        }
        var p = queue.shift();
        log.push("t=" + fmt(t) + ": run " + p.name + " (rem " + fmt(p.rem) + ")  queue after pick: [" + queue.map(function (x) { return x.name; }).join(", ") + "]");
        dispatch(p);
        admit(t);
        var run = Math.min(q, p.rem);
        push(p.name, t, t + run); t += run; p.rem -= run;
        admit(t);
        if (p.rem > 1e-12) queue.push(p); else { p.ct = t; done++; }
      }
    } else {
      var preempt = algo === "srtf" || algo === "prio-p" || algo === "lrtf";
      var guard2 = 0;
      while (done < n && guard2++ < 100000) {
        var R = readyList();
        if (!R.length) { var na2 = nextArrival(); push("idle", t, na2, "idle"); t = na2; continue; }
        var best = R[0];
        R.forEach(function (p) { if (p !== best && better(p, best, keyFn)) best = p; });
        if (preempt && algo !== "lrtf" && last && last !== best && last.rem > 1e-12 && R.indexOf(last) >= 0 && Math.abs(keyFn(last) - keyFn(best)) < 1e-12) best = last;
        if (best !== last || !preempt) log.push("t=" + fmt(t) + ": run " + best.name + "  ready: [" + R.filter(function (x) { return x !== best; }).map(function (x) { return x.name; }).join(", ") + "]" +
          (algo === "hrrn" ? "  ratios: " + R.map(function (x) { return x.name + "=" + fmt((t - x.at + x.bt) / x.bt); }).join(" ") : ""));
        dispatch(best);
        var run2 = best.rem;
        if (preempt) { var na3 = nextArrival(); run2 = Math.min(run2, na3 - t); }
        if (algo === "lrtf") {
          // LRTF must re-decide whenever the running job's remaining time falls to another's:
          // run until it equals the largest other remaining time, then go one unit at a time (ties → earlier arrival / lower index).
          var M = -Infinity; R.forEach(function (x) { if (x !== best) M = Math.max(M, x.rem); });
          if (M > -Infinity) run2 = Math.min(run2, best.rem - M > 1e-12 ? best.rem - M : 1);
        }
        push(best.name, t, t + run2); t += run2; best.rem -= run2;
        if (best.rem <= 1e-12) { best.rem = 0; best.ct = t; done++; }
      }
    }
    P.forEach(function (p) { p.tat = p.ct - p.at; p.wt = p.tat - p.bt; p.rt = p.start - p.at; });
    var busy = 0, idle = 0, csT = 0;
    segs.forEach(function (g) { var d = g.e - g.s; if (g.idle) idle += d; else if (g.cs) csT += d; else busy += d; });
    var first = segs.length ? segs[0].s : 0;
    return { P: P, segs: segs, log: log, switches: switches, makespan: t, busy: busy, idle: idle, cst: csT, first: first };
  }
  function parseProcs(lines) {
    var out = [];
    lines.forEach(function (l) {
      var f = l.split(/[\s,]+/);
      if (f.length < 3) throw new Error("process line needs: name arrival burst [priority]: " + l);
      var p = { name: f[0], at: parseFloat(f[1]), bt: parseFloat(f[2]), pr: f.length > 3 ? parseFloat(f[3]) : 0 };
      if (isNaN(p.at) || isNaN(p.bt) || p.bt <= 0) throw new Error("bad numbers in: " + l);
      out.push(p);
    });
    if (!out.length) throw new Error("no processes");
    return out;
  }
  function setupSched(host) {
    var lines = srcText(host);
    var algo = host.getAttribute("data-algo") || "fcfs";
    var lock = host.hasAttribute("data-lock");
    var body = widgetShell(host, host.getAttribute("data-title") || "CPU scheduling simulator");
    var algoOpts = Object.keys(ALGOS).map(function (k) { return '<option value="' + k + '"' + (k === algo ? " selected" : "") + ">" + ALGOS[k] + "</option>"; }).join("");
    body.innerHTML =
      '<div class="w-split"><div>' +
      field("Processes: name arrival burst [priority]", '<textarea class="w-textarea" rows="' + Math.max(4, lines.length + 1) + '" spellcheck="false">' + esc(lines.join("\n")) + "</textarea>") +
      '</div><div><div class="w-row">' +
      (lock ? '<span class="chip c4"><b>Algorithm</b> ' + ALGOS[algo] + "</span>" : field("Algorithm", '<select class="s-algo">' + algoOpts + "</select>")) +
      field("Quantum", '<input type="number" class="s-q" min="0.5" step="0.5" style="width:70px" value="' + (host.getAttribute("data-q") || 2) + '">') +
      field("Context switch", '<input type="number" class="s-cs" min="0" step="0.5" style="width:70px" value="' + (host.getAttribute("data-cs") || 0) + '">') +
      field("Priority", '<select class="s-pr"><option value="low">lower no. = higher</option><option value="high"' + (host.getAttribute("data-prio") === "high" ? " selected" : "") + '>higher no. = higher</option></select>') +
      '</div><button class="btn s-run" type="button">Run</button> <span class="w-note">Ties: earlier arrival, then lower index. RR: a new arrival joins the queue before the preempted process.</span></div></div>' +
      '<div class="s-out"></div>';
    function run() {
      var out = $(".s-out", body);
      try {
        var procs = parseProcs($("textarea", body).value.split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l && l.indexOf("//") !== 0; }));
        var a = lock ? algo : $(".s-algo", body).value;
        var r = schedule(procs, a, { q: parseFloat($(".s-q", body).value) || 2, cs: parseFloat($(".s-cs", body).value) || 0, prio: $(".s-pr", body).value });
        var col = colorMap(procs.map(function (p) { return p.name; }));
        var showPr = a === "prio" || a === "prio-p";
        var h = '<div class="w-sub">Gantt chart · ' + ALGOS[a] + (a === "rr" ? " (q = " + fmt(parseFloat($(".s-q", body).value) || 2) + ")" : "") + "</div>" + renderGantt(r.segs, col);
        h += '<div class="tbl-wrap"><table class="mini-tbl"><thead><tr><th>Process</th><th>AT</th><th>BT</th>' + (showPr ? "<th>Prio</th>" : "") +
          "<th>CT</th><th>TAT = CT−AT</th><th>WT = TAT−BT</th><th>RT</th></tr></thead><tbody>";
        var sT = 0, sW = 0, sR = 0;
        r.P.forEach(function (p) {
          sT += p.tat; sW += p.wt; sR += p.rt;
          h += "<tr><td>" + esc(p.name) + "</td><td>" + fmt(p.at) + "</td><td>" + fmt(p.bt) + "</td>" + (showPr ? "<td>" + fmt(p.pr) + "</td>" : "") +
            "<td>" + fmt(p.ct) + "</td><td>" + fmt(p.tat) + "</td><td>" + fmt(p.wt) + "</td><td>" + fmt(p.rt) + "</td></tr>";
        });
        var n = r.P.length;
        h += '<tr><th colspan="' + (showPr ? 5 : 4) + '">Average</th><th>' + fmt(sT / n) + "</th><th>" + fmt(sW / n) + "</th><th>" + fmt(sR / n) + "</th></tr></tbody></table></div>";
        var span = r.makespan - Math.min(0, r.first);
        h += '<div class="kv"><b>Total TAT / WT</b><span>' + fmt(sT) + " / " + fmt(sW) + "</span><b>Schedule length</b><span>" + fmt(r.makespan) +
          " (idle " + fmt(r.idle) + ", switching " + fmt(r.cst) + ")</span><b>CPU utilisation</b><span>" + fmt(100 * r.busy / span) + " %</span>" +
          "<b>Throughput</b><span>" + n + " / " + fmt(r.makespan) + " = " + fmt(n / r.makespan) + " per unit</span><b>Context switches</b><span>" + r.switches + " (between different processes)</span></div>";
        h += '<details class="more"><summary>Decision log</summary><div class="w-out">' + esc(r.log.join("\n")) + "</div></details>";
        out.innerHTML = h;
      } catch (e) { out.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; }
    }
    body.addEventListener("change", run);
    $(".s-run", body).addEventListener("click", run);
    run();
  }

  /* ================================================================
     Static Gantt
     ================================================================ */
  function setupGanttStatic(host) {
    var segs = [], names = [];
    (host.getAttribute("data-g") || "").split(/\s+/).filter(Boolean).forEach(function (tok) {
      var m = /^([^:]+):([\d.]+)-([\d.]+)$/.exec(tok);
      if (!m) throw new Error("bad Gantt token " + tok);
      var nm = m[1], idle = /^idle$/i.test(nm), cs = /^cs$/i.test(nm);
      if (!idle && !cs && names.indexOf(nm) < 0) names.push(nm);
      segs.push({ name: nm, s: parseFloat(m[2]), e: parseFloat(m[3]), idle: idle, cs: cs });
    });
    names.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
    host.innerHTML = renderGantt(segs, colorMap(names));
  }

  /* ================================================================
     2. Page replacement
     ================================================================ */
  var PR_ALGOS = { fifo: "FIFO", lru: "LRU", opt: "Optimal (OPT)", clock: "Clock / second chance", lfu: "LFU", mru: "MRU" };
  function pageReplace(refs, F, algo) {
    var frames = [], meta = [], steps = [], faults = 0, ptr = 0, tick = 0;
    for (var i = 0; i < F; i++) { frames.push(null); meta.push({ load: -1, used: -1, cnt: 0, rb: 0 }); }
    refs.forEach(function (pg, idx) {
      tick++;
      var at = frames.indexOf(pg), victim = null, slot = -1;
      if (at >= 0) {
        meta[at].used = tick; meta[at].cnt++; meta[at].rb = 1;
        steps.push({ frames: frames.slice(), hit: true, slot: at, rb: meta.map(function (m) { return m.rb; }), ptr: ptr });
        return;
      }
      faults++;
      var empty = frames.indexOf(null);
      if (algo === "clock") {
        if (empty >= 0) { slot = empty; }
        else {
          var g = 0;
          while (meta[ptr].rb === 1 && g++ < 4 * F) { meta[ptr].rb = 0; ptr = (ptr + 1) % F; }
          slot = ptr;
        }
        victim = frames[slot];
        frames[slot] = pg; meta[slot] = { load: tick, used: tick, cnt: 1, rb: 1 };
        ptr = (slot + 1) % F;
      } else {
        if (empty >= 0) slot = empty;
        else {
          var best = -1, bestKey = null;
          for (var f = 0; f < F; f++) {
            var key;
            if (algo === "fifo") key = [meta[f].load];
            else if (algo === "lru") key = [meta[f].used];
            else if (algo === "mru") key = [-meta[f].used];
            else if (algo === "lfu") key = [meta[f].cnt, meta[f].load];
            else if (algo === "opt") {
              var nx = refs.indexOf(frames[f], idx + 1);
              key = [nx < 0 ? -Infinity : -nx, meta[f].load];
            }
            if (bestKey === null || cmpKey(key, bestKey) < 0) { bestKey = key; best = f; }
          }
          slot = best;
        }
        victim = frames[slot];
        frames[slot] = pg; meta[slot] = { load: tick, used: tick, cnt: 1, rb: 1 };
      }
      steps.push({ frames: frames.slice(), hit: false, slot: slot, victim: victim, rb: meta.map(function (m) { return m.rb; }), ptr: ptr });
    });
    return { steps: steps, faults: faults, hits: refs.length - faults };
  }
  function cmpKey(a, b) { for (var i = 0; i < a.length; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; }
  function setupPageSim(host) {
    var body = widgetShell(host, host.getAttribute("data-title") || "Page-replacement simulator");
    var algo = host.getAttribute("data-algo") || "fifo";
    body.innerHTML = '<div class="w-row">' +
      field("Reference string", '<input type="text" class="p-refs" style="width:min(460px,80vw)" value="' + esc(host.getAttribute("data-refs") || "7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1") + '">') +
      field("Frames", '<input type="number" class="p-f" min="1" max="12" style="width:64px" value="' + (host.getAttribute("data-frames") || 3) + '">') +
      "</div>" + '<div class="w-tabs">' + Object.keys(PR_ALGOS).map(function (k) { return '<button type="button" data-al="' + k + '"' + (k === algo ? ' class="on"' : "") + ">" + PR_ALGOS[k] + "</button>"; }).join("") +
      '<button type="button" data-al="cmp"' + (algo === "cmp" ? ' class="on"' : "") + '>Compare all</button></div><div class="p-out"></div>' +
      '<div class="w-note">Grid: columns are references, rows are frames; orange = page loaded on a fault, green = hit. OPT/LFU ties evict the page loaded earliest. Clock: a page gets reference bit 1 when loaded or referenced; superscript shows the bit, ▸ the hand.</div>';
    function run() {
      var out = $(".p-out", body);
      var refs = $(".p-refs", body).value.split(/[\s,]+/).filter(Boolean);
      var F = Math.max(1, Math.min(12, parseInt($(".p-f", body).value, 10) || 3));
      if (!refs.length) { out.innerHTML = '<div class="w-err">Enter a reference string.</div>'; return; }
      if (algo === "cmp") {
        var maxF = Math.min(Math.max(F + 3, 5), 10);
        var h = '<div class="tbl-wrap"><table class="mini-tbl"><thead><tr><th>Frames</th>';
        Object.keys(PR_ALGOS).forEach(function (k) { h += "<th>" + PR_ALGOS[k] + "</th>"; });
        h += "</tr></thead><tbody>";
        var prev = {};
        for (var f = 1; f <= maxF; f++) {
          h += "<tr><th>" + f + "</th>";
          Object.keys(PR_ALGOS).forEach(function (k) {
            var x = pageReplace(refs, f, k).faults;
            var bel = prev[k] != null && x > prev[k];
            h += '<td' + (bel ? ' style="background:var(--c5-soft);color:var(--c5);font-weight:700" title="Belady\'s anomaly: more frames, more faults"' : "") + ">" + x + (bel ? " ↑" : "") + "</td>";
            prev[k] = x;
          });
          h += "</tr>";
        }
        out.innerHTML = h + '</tbody></table></div><div class="w-note">Page faults (including the initial cold-start faults) for ' + refs.length + ' references. A red cell with ↑ is Belady\'s anomaly.</div>';
        return;
      }
      var r = pageReplace(refs, F, algo);
      var h2 = '<div class="w-scroll"><table class="pr-grid"><thead><tr><th></th>' + refs.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>";
      for (var fr = 0; fr < F; fr++) {
        h2 += "<tr><th>F" + fr + "</th>";
        r.steps.forEach(function (s) {
          var v = s.frames[fr];
          var cls = v == null ? "empty" : (!s.hit && s.slot === fr ? "new" : (s.hit && s.slot === fr ? "hitc" : ""));
          var rb = algo === "clock" && v != null ? '<span class="rb">' + s.rb[fr] + "</span>" : "";
          var hand = algo === "clock" && s.ptr === fr ? "▸" : "";
          h2 += '<td class="' + cls + '">' + hand + (v == null ? "·" : esc(v)) + rb + "</td>";
        });
        h2 += "</tr>";
      }
      h2 += '<tr class="res"><th></th>' + r.steps.map(function (s) { return '<td class="' + (s.hit ? "H" : "F") + '">' + (s.hit ? "H" : "F") + "</td>"; }).join("") + "</tr>";
      h2 += '<tr class="res"><th>out</th>' + r.steps.map(function (s) { return "<td>" + (s.victim != null ? esc(s.victim) : "") + "</td>"; }).join("") + "</tr>";
      h2 += "</tbody></table></div>";
      h2 += '<div class="kv"><b>Page faults</b><span>' + r.faults + " of " + refs.length + " (fault rate " + fmt(r.faults / refs.length) + ")</span><b>Hits</b><span>" + r.hits + " (hit ratio " + fmt(r.hits / refs.length) + ")</span>" +
        "<b>Replacements</b><span>" + Math.max(0, r.faults - Math.min(F, new Set(refs).size)) + " (faults after the frames filled)</span></div>";
      out.innerHTML = h2;
    }
    body.addEventListener("click", function (e) {
      var al = e.target.getAttribute && e.target.getAttribute("data-al");
      if (!al) return;
      algo = al; $$(".w-tabs button", body).forEach(function (b) { b.classList.toggle("on", b === e.target); }); run();
    });
    body.addEventListener("input", run);
    run();
  }

  /* ================================================================
     3. Banker's algorithm / deadlock detection
     ================================================================ */
  function parseBanker(lines, mode) {
    var avail = null, P = [], req = null;
    lines.forEach(function (l) {
      var f = l.split(/[\s,]+/);
      if (/^avail/i.test(f[0])) { avail = f.slice(1).map(Number); return; }
      if (/^request$/i.test(f[0])) { req = { name: f[1], v: f.slice(2).map(Number) }; return; }
      var p = { name: f[0] }, cur = null;
      f.slice(1).forEach(function (tok) {
        if (/^(alloc|max|req|need)$/i.test(tok)) { cur = tok.toLowerCase(); p[cur] = []; }
        else if (cur) p[cur].push(Number(tok));
      });
      if (!p.alloc) throw new Error("process line needs 'alloc …': " + l);
      P.push(p);
    });
    if (!avail) throw new Error("missing 'avail' line");
    P.forEach(function (p) {
      if (mode === "avoid") {
        if (!p.need) { if (!p.max) throw new Error(p.name + ": needs max"); p.need = p.max.map(function (m, j) { return m - p.alloc[j]; }); }
        if (!p.max) p.max = p.need.map(function (x, j) { return x + p.alloc[j]; });
      } else if (!p.req) p.req = p.alloc.map(function () { return 0; });
    });
    return { avail: avail, P: P, req: req };
  }
  function le(a, b) { for (var i = 0; i < a.length; i++) if (a[i] > b[i]) return false; return true; }
  function add(a, b) { return a.map(function (x, i) { return x + b[i]; }); }
  function safety(avail, P, key) {
    var work = avail.slice(), fin = P.map(function (p) { return key === "req" && p.alloc.every(function (x) { return x === 0; }) ? true : false; });
    var seq = [], trace = [];
    var progress = true;
    while (progress) {
      progress = false;
      for (var i = 0; i < P.length; i++) {
        if (!fin[i] && le(P[i][key], work)) {
          trace.push(P[i].name + ": " + key + " " + P[i][key].join(" ") + " ≤ work " + work.join(" ") + " → work = " + add(work, P[i].alloc).join(" "));
          work = add(work, P[i].alloc); fin[i] = true; seq.push(P[i].name); progress = true; break;
        }
      }
    }
    return { safe: fin.every(Boolean), seq: seq, fin: fin, work: work, trace: trace };
  }
  function setupBanker(host) {
    var mode = host.getAttribute("data-mode") || "avoid";
    var lines = srcText(host);
    var body = widgetShell(host, host.getAttribute("data-title") || (mode === "avoid" ? "Banker's algorithm" : "Deadlock detection (multiple instances)"));
    body.innerHTML = '<div class="w-split"><div>' +
      field(mode === "avoid" ? "avail … · Pi alloc … max … · request Pi …" : "avail … · Pi alloc … req …", '<textarea class="w-textarea" rows="' + (lines.length + 1) + '" spellcheck="false">' + esc(lines.join("\n")) + "</textarea>") +
      '<button class="btn b-run" type="button">Run</button></div><div class="b-out"></div></div>';
    function run() {
      var out = $(".b-out", body);
      try {
        var d = parseBanker($("textarea", body).value.split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x && x.indexOf("//") !== 0; }), mode);
        var key = mode === "avoid" ? "need" : "req";
        var m = d.avail.length;
        var hdr = function (lbl) { return '<th colspan="' + m + '">' + lbl + "</th>"; };
        var h = '<div class="w-scroll"><table class="mat"><thead><tr><th></th>' + hdr("Allocation") + (mode === "avoid" ? hdr("Max") + hdr("Need") : hdr("Request")) + "</tr></thead><tbody>";
        var res = safety(d.avail, d.P, key);
        d.P.forEach(function (p, i) {
          h += '<tr class="' + (res.fin[i] ? "done" : "stuck") + '"><th>' + esc(p.name) + "</th>" + p.alloc.map(function (x) { return "<td>" + x + "</td>"; }).join("") +
            (mode === "avoid" ? p.max.map(function (x) { return "<td>" + x + "</td>"; }).join("") + p.need.map(function (x) { return "<td>" + x + "</td>"; }).join("") : p.req.map(function (x) { return "<td>" + x + "</td>"; }).join("")) + "</tr>";
        });
        var tot = d.avail.slice(); d.P.forEach(function (p) { tot = add(tot, p.alloc); });
        h += "</tbody></table></div>";
        h += '<div class="kv"><b>Available</b><span>' + d.avail.join(" ") + "</span><b>Total instances</b><span>" + tot.join(" ") + " (available + Σ allocation)</span></div>";
        if (mode === "avoid") {
          h += res.safe ? '<div class="w-sub">Safe: a safe sequence exists</div><div class="seq">' + res.seq.map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("<b>→</b>") + "</div>"
            : '<div class="w-sub" style="color:var(--c5)">Unsafe: no process can finish from here</div><div class="w-out">Finished: ' + (res.seq.join(", ") || "none") + "</div>";
        } else {
          var dl = d.P.filter(function (p, i) { return !res.fin[i]; }).map(function (p) { return p.name; });
          h += dl.length ? '<div class="w-sub" style="color:var(--c5)">Deadlocked: ' + esc(dl.join(", ")) + "</div>" : '<div class="w-sub" style="color:var(--c2)">No deadlock: every process can finish</div><div class="seq">' + res.seq.map(function (s) { return "<span>" + esc(s) + "</span>"; }).join("<b>→</b>") + "</div>";
        }
        h += '<div class="w-out">' + esc(res.trace.join("\n")) + "</div>";
        if (d.req && mode === "avoid") {
          var pi = d.P.findIndex(function (p) { return p.name === d.req.name; });
          if (pi < 0) throw new Error("request names unknown process " + d.req.name);
          var p = d.P[pi], r = d.req.v, msg;
          if (!le(r, p.need)) msg = '<span class="bad">Error: request exceeds Need ' + p.need.join(" ") + "; the process broke its claim.</span>";
          else if (!le(r, d.avail)) msg = '<span class="bad">Must wait: request > Available.</span>';
          else {
            var P2 = d.P.map(function (q, j) { return j === pi ? { name: q.name, alloc: add(q.alloc, r), need: q.need.map(function (x, k) { return x - r[k]; }) } : q; });
            var av2 = d.avail.map(function (x, k) { return x - r[k]; });
            var r2 = safety(av2, P2, "need");
            msg = "Pretend to grant: Available → " + av2.join(" ") + ", " + p.name + " Allocation → " + P2[pi].alloc.join(" ") + ", Need → " + P2[pi].need.join(" ") + "\n" +
              (r2.safe ? '<span class="ok">New state is SAFE → grant now.</span> Safe sequence: ' + r2.seq.join(" → ") : '<span class="bad">New state is UNSAFE → do not grant; ' + p.name + " waits.</span>");
          }
          h += '<div class="w-sub">Request ' + esc(d.req.name) + " (" + r.join(" ") + ")</div><div class=\"w-out\">" + msg + "</div>";
        }
        out.innerHTML = h;
      } catch (e) { out.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; }
    }
    $(".b-run", body).addEventListener("click", run);
    run();
  }

  /* ================================================================
     4. Disk scheduling
     ================================================================ */
  var DISK_ALGOS = { fcfs: "FCFS", sstf: "SSTF", scan: "SCAN", cscan: "C-SCAN", look: "LOOK", clook: "C-LOOK" };
  function diskSchedule(reqs, head, max, dir, algo) {
    var path = [head], jumps = [], pending = reqs.slice();
    var up = dir !== "down";
    function asc(a, b) { return a - b; }
    if (algo === "fcfs") path = path.concat(reqs);
    else if (algo === "sstf") {
      var cur = head, goingUp = up;
      while (pending.length) {
        var bi = 0;
        for (var i = 1; i < pending.length; i++) {
          var di = Math.abs(pending[i] - cur), db = Math.abs(pending[bi] - cur);
          if (di < db || (di === db && ((goingUp && pending[i] > pending[bi]) || (!goingUp && pending[i] < pending[bi])))) bi = i;
        }
        var nx = pending.splice(bi, 1)[0];
        if (nx !== cur) goingUp = nx > cur;
        path.push(nx); cur = nx;
      }
    } else {
      var hi = pending.filter(function (x) { return x >= head; }).sort(asc);
      var lo = pending.filter(function (x) { return x < head; }).sort(asc);
      if (!up) { hi = pending.filter(function (x) { return x > head; }).sort(asc); lo = pending.filter(function (x) { return x <= head; }).sort(asc); }
      var fwd = up ? hi : lo.slice().reverse(), back = up ? lo.slice().reverse() : hi;
      var edge = up ? max : 0, far = up ? 0 : max;
      if (algo === "scan") {
        path = path.concat(fwd);
        if (back.length) { if (!fwd.length || fwd[fwd.length - 1] !== edge) path.push(edge); path = path.concat(back); }
      } else if (algo === "look") {
        path = path.concat(fwd, back);
      } else if (algo === "cscan") {
        path = path.concat(fwd);
        if (back.length) {
          var restAsc = up ? lo : hi.slice().reverse();
          if (!fwd.length || fwd[fwd.length - 1] !== edge) path.push(edge);
          jumps.push(path.length); path.push(far); path = path.concat(restAsc.filter(function (x) { return x !== far; }));
        }
      } else if (algo === "clook") {
        path = path.concat(fwd);
        if (back.length) { var rest = up ? lo : hi.slice().reverse(); jumps.push(path.length); path = path.concat(rest); }
      }
    }
    var total = 0, noJump = 0;
    for (var k = 1; k < path.length; k++) { var d = Math.abs(path[k] - path[k - 1]); total += d; if (jumps.indexOf(k) < 0) noJump += d; }
    return { path: path, total: total, noJump: noJump, jumps: jumps };
  }
  function setupDisk(host) {
    var body = widgetShell(host, host.getAttribute("data-title") || "Disk-scheduling simulator");
    var algo = host.getAttribute("data-algo") || "fcfs";
    body.innerHTML = '<div class="w-row">' +
      field("Request queue", '<input type="text" class="d-refs" style="width:min(380px,80vw)" value="' + esc(host.getAttribute("data-refs") || "98 183 37 122 14 124 65 67") + '">') +
      field("Head", '<input type="number" class="d-head" style="width:70px" value="' + (host.getAttribute("data-head") || 53) + '">') +
      field("Last cylinder", '<input type="number" class="d-max" style="width:80px" value="' + (host.getAttribute("data-max") || 199) + '">') +
      field("Direction", '<select class="d-dir"><option value="up">towards larger</option><option value="down"' + (host.getAttribute("data-dir") === "down" ? " selected" : "") + ">towards 0</option></select>") +
      "</div>" + '<div class="w-tabs">' + Object.keys(DISK_ALGOS).map(function (k) { return '<button type="button" data-al="' + k + '"' + (k === algo ? ' class="on"' : "") + ">" + DISK_ALGOS[k] + "</button>"; }).join("") +
      '<button type="button" data-al="cmp"' + (algo === "cmp" ? ' class="on"' : "") + '>Compare all</button></div><div class="d-out"></div>' +
      '<div class="w-note">SCAN / C-SCAN travel to the last cylinder (or 0); LOOK / C-LOOK turn at the last request. The dashed line is the circular return of C-SCAN / C-LOOK; totals are shown with and without it. SSTF ties go in the current direction.</div>';
    function run() {
      var out = $(".d-out", body);
      var reqs = nums($(".d-refs", body).value), head = parseFloat($(".d-head", body).value) || 0, max = parseFloat($(".d-max", body).value) || 199, dir = $(".d-dir", body).value;
      if (!reqs.length) { out.innerHTML = '<div class="w-err">Enter requests.</div>'; return; }
      if (algo === "cmp") {
        var h = '<table class="mini-tbl"><thead><tr><th>Algorithm</th><th>Total head movement</th><th>Without return jump</th><th>Service order</th></tr></thead><tbody>';
        Object.keys(DISK_ALGOS).forEach(function (k) {
          var r = diskSchedule(reqs, head, max, dir, k);
          h += "<tr><td>" + DISK_ALGOS[k] + "</td><td>" + fmt(r.total) + "</td><td>" + (r.jumps.length ? fmt(r.noJump) : "—") + '</td><td style="text-align:left">' + r.path.slice(1).join(" → ") + "</td></tr>";
        });
        out.innerHTML = h + "</tbody></table>";
        return;
      }
      var r = diskSchedule(reqs, head, max, dir, algo);
      var W = 640, rowH = 26, top = 46, H = top + rowH * (r.path.length - 1) + 20, x0 = 24, x1 = W - 34;
      var X = function (c) { return x0 + (x1 - x0) * c / max; };
      var svg = '<svg class="disk-svg" viewBox="0 0 ' + W + " " + H + '" width="100%" style="max-width:' + W + 'px">';
      svg += '<line class="ln faint" x1="' + x0 + '" y1="34" x2="' + x1 + '" y2="34"/>';
      var ticks = [0, max].concat(reqs, [head]), lastX = -100, row = 0;
      ticks.filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(function (a, b) { return a - b; }).forEach(function (c) {
        row = X(c) - lastX < 26 ? 1 - row : 0; lastX = X(c);
        svg += '<line class="ln faint" x1="' + X(c) + '" y1="30" x2="' + X(c) + '" y2="' + (H - 10) + '" stroke-dasharray="2 4"/>';
        svg += '<text class="txt tiny mid muted" x="' + X(c) + '" y="' + (row ? 26 : 13) + '">' + c + "</text>";
      });
      for (var k = 1; k < r.path.length; k++) {
        var y0 = top + rowH * (k - 1), y1 = top + rowH * k, jump = r.jumps.indexOf(k) >= 0;
        svg += '<line class="ln c1' + (jump ? " dash" : "") + '" x1="' + X(r.path[k - 1]) + '" y1="' + y0 + '" x2="' + X(r.path[k]) + '" y2="' + y1 + '" marker-end="url(#arr-c1)"/>';
      }
      r.path.forEach(function (c, i) {
        var y = top + rowH * i;
        svg += '<circle class="dotm ' + (i === 0 ? "c4" : "c1") + '" cx="' + X(c) + '" cy="' + y + '" r="4"/>';
        svg += '<text class="txt tiny" x="' + (X(c) + 7) + '" y="' + (y + 4) + '">' + c + "</text>";
      });
      svg += "</svg>";
      var moves = [];
      for (var j = 1; j < r.path.length; j++) moves.push("|" + r.path[j] + " − " + r.path[j - 1] + "| = " + fmt(Math.abs(r.path[j] - r.path[j - 1])) + (r.jumps.indexOf(j) >= 0 ? "  (return jump)" : ""));
      out.innerHTML = '<div class="w-scroll">' + svg + '</div><div class="kv"><b>Order</b><span>' + r.path.join(" → ") + "</span><b>Total head movement</b><span>" + fmt(r.total) + " cylinders" +
        (r.jumps.length ? " (" + fmt(r.noJump) + " if the return jump is not counted)" : "") + "</span><b>Average seek</b><span>" + fmt(r.total / reqs.length) + " per request</span></div>" +
        '<details class="more"><summary>Movement by movement</summary><div class="w-out">' + moves.join("\n") + "</div></details>";
    }
    body.addEventListener("click", function (e) {
      var al = e.target.getAttribute && e.target.getAttribute("data-al");
      if (!al) return;
      algo = al; $$(".w-tabs button", body).forEach(function (b) { b.classList.toggle("on", b === e.target); }); run();
    });
    body.addEventListener("input", run);
    body.addEventListener("change", run);
    run();
  }

  /* ================================================================
     5. Contiguous allocation
     ================================================================ */
  var FIT = { first: "First fit", next: "Next fit", best: "Best fit", worst: "Worst fit" };
  function allocate(holes, reqs, algo, fixed) {
    var H = holes.map(function (s, i) { return { id: "H" + (i + 1), size: s, free: s, used: [] }; });
    var ptr = 0, log = [];
    reqs.forEach(function (r, ri) {
      var name = "J" + (ri + 1), pick = -1;
      var ok = function (h) { return fixed ? (h.used.length === 0 && h.size >= r) : h.free >= r; };
      if (algo === "first") { for (var i = 0; i < H.length; i++) if (ok(H[i])) { pick = i; break; } }
      else if (algo === "next") { for (var k = 0; k < H.length; k++) { var j = (ptr + k) % H.length; if (ok(H[j])) { pick = j; break; } } }
      else {
        H.forEach(function (h, i) {
          if (!ok(h)) return;
          var v = fixed ? h.size : h.free, pv = pick < 0 ? null : (fixed ? H[pick].size : H[pick].free);
          if (pick < 0 || (algo === "best" ? v < pv : v > pv)) pick = i;
        });
      }
      if (pick < 0) { log.push({ name: name, r: r, fail: true, snap: snapshot() }); return; }
      var h = H[pick];
      h.used.push({ name: name, size: r }); h.free -= fixed ? h.free : r;
      ptr = pick;
      log.push({ name: name, r: r, hole: h.id, left: fixed ? h.size - r : h.free, snap: snapshot() });
    });
    function snapshot() { return H.map(function (h) { return { id: h.id, size: h.size, free: h.free, used: h.used.slice() }; }); }
    return { H: H, log: log };
  }
  function setupAlloc(host) {
    var body = widgetShell(host, host.getAttribute("data-title") || "Contiguous allocation: placement strategies");
    var algo = host.getAttribute("data-algo") || "first";
    var fixed = host.getAttribute("data-mode") === "fixed";
    body.innerHTML = '<div class="w-row">' +
      field("Free holes / partitions (in memory order)", '<input type="text" class="a-h" style="width:min(300px,80vw)" value="' + esc(host.getAttribute("data-holes") || "100 500 200 300 600") + '">') +
      field("Requests (in order)", '<input type="text" class="a-r" style="width:min(240px,80vw)" value="' + esc(host.getAttribute("data-reqs") || "212 417 112 426") + '">') +
      field("Partitioning", '<select class="a-m"><option value="var">variable (hole splits)</option><option value="fixed"' + (fixed ? " selected" : "") + ">fixed (one job per partition)</option></select>") +
      '</div><div class="w-tabs">' + Object.keys(FIT).map(function (k) { return '<button type="button" data-al="' + k + '"' + (k === algo ? ' class="on"' : "") + ">" + FIT[k] + "</button>"; }).join("") +
      '<button type="button" data-al="cmp"' + (algo === "cmp" ? ' class="on"' : "") + '>Compare all</button></div><div class="a-out"></div>';
    function bar(snap) {
      var tot = 0; snap.forEach(function (h) { tot += h.size; });
      return '<div class="mem-bar">' + snap.map(function (h, i) {
        var s = (i ? '<span class="sep"></span>' : "");
        h.used.forEach(function (u) { s += '<span class="used" style="width:' + (100 * u.size / tot) + '%" title="' + u.name + " " + u.size + '">' + u.name + "</span>"; });
        var fr = fixed ? (h.used.length ? 0 : h.size) : h.free;
        var waste = fixed && h.used.length ? h.size - h.used[0].size : 0;
        if (waste) s += '<span class="free" style="width:' + (100 * waste / tot) + '%;background:var(--c5-soft);color:var(--c5)" title="internal fragmentation">' + waste + "</span>";
        if (fr) s += '<span class="free" style="width:' + (100 * fr / tot) + '%">' + fr + "</span>";
        return s;
      }).join("") + "</div>";
    }
    function run() {
      fixed = $(".a-m", body).value === "fixed";
      var holes = nums($(".a-h", body).value), reqs = nums($(".a-r", body).value), out = $(".a-out", body);
      if (!holes.length || !reqs.length) { out.innerHTML = '<div class="w-err">Enter holes and requests.</div>'; return; }
      if (algo === "cmp") {
        var h = '<table class="mini-tbl"><thead><tr><th>Strategy</th>' + reqs.map(function (r, i) { return "<th>J" + (i + 1) + " (" + r + ")</th>"; }).join("") + "<th>Failed</th></tr></thead><tbody>";
        Object.keys(FIT).forEach(function (k) {
          var res = allocate(holes, reqs, k, fixed), f = 0;
          h += "<tr><td>" + FIT[k] + "</td>" + res.log.map(function (l) { if (l.fail) f++; return "<td" + (l.fail ? ' class="no"' : "") + ">" + (l.fail ? "waits" : l.hole) + "</td>"; }).join("") + "<td>" + f + "</td></tr>";
        });
        out.innerHTML = h + '</tbody></table><div class="w-note">Holes are named H1, H2, … in memory order.</div>';
        return;
      }
      var res = allocate(holes, reqs, algo, fixed);
      var html = '<div class="mem-row"><span>initial</span>' + bar(holes.map(function (s, i) { return { id: "H" + (i + 1), size: s, free: s, used: [] }; })) + "</div>";
      res.log.forEach(function (l) {
        html += '<div class="mem-row"><span>' + l.name + " " + l.r + "</span>" + bar(l.snap) + "</div>";
      });
      var txt = res.log.map(function (l) { return l.name + " (" + l.r + "): " + (l.fail ? "no hole large enough → must wait" : "placed in " + l.hole + (fixed ? ", internal fragmentation " + l.left : ", hole left " + l.left)); }).join("\n");
      var freeTot = 0; res.H.forEach(function (h) { freeTot += fixed ? (h.used.length ? 0 : h.size) : h.free; });
      out.innerHTML = html + '<div class="w-out">' + esc(txt) + "\nTotal free at the end: " + freeTot + "</div>";
    }
    body.addEventListener("click", function (e) {
      var al = e.target.getAttribute && e.target.getAttribute("data-al");
      if (!al) return;
      algo = al; $$(".w-tabs button", body).forEach(function (b) { b.classList.toggle("on", b === e.target); }); run();
    });
    body.addEventListener("input", run); body.addEventListener("change", run);
    run();
  }

  /* ================================================================
     6. Paging address calculator
     ================================================================ */
  function log2i(x) { return Math.log2(x); }
  function setupAddr(host) {
    var body = widgetShell(host, host.getAttribute("data-title") || "Paging calculator: address split and page-table size");
    body.innerHTML = '<div class="w-row">' +
      field("Virtual address bits", '<input type="number" class="c-va" style="width:80px" value="' + (host.getAttribute("data-va") || 32) + '">') +
      field("Physical address bits", '<input type="number" class="c-pa" style="width:80px" value="' + (host.getAttribute("data-pa") || 32) + '">') +
      field("Page size", '<input type="text" class="c-pg" style="width:80px" value="' + esc(host.getAttribute("data-page") || "4K") + '">') +
      field("PTE size (bytes)", '<input type="number" class="c-pte" style="width:70px" value="' + (host.getAttribute("data-pte") || 4) + '">') +
      field("Logical address (hex 0x… or decimal, optional)", '<input type="text" class="c-la" style="width:150px" value="' + esc(host.getAttribute("data-addr") || "") + '">') +
      '</div><div class="c-out"></div>';
    function run() {
      var out = $(".c-out", body);
      var va = parseInt($(".c-va", body).value, 10), pa = parseInt($(".c-pa", body).value, 10), pg = parseSize($(".c-pg", body).value), pte = parseFloat($(".c-pte", body).value);
      if (!(va > 0 && pa > 0 && pg > 0 && pte > 0)) { out.innerHTML = '<div class="w-err">Fill every field.</div>'; return; }
      var d = log2i(pg);
      if (Math.abs(d - Math.round(d)) > 1e-9) { out.innerHTML = '<div class="w-err">Page size must be a power of 2.</div>'; return; }
      d = Math.round(d);
      var p = va - d, f = pa - d;
      if (p < 0 || f < 0) { out.innerHTML = '<div class="w-err">Address bits must be at least the offset bits (' + d + ").</div>"; return; }
      var pages = Math.pow(2, p), frames = Math.pow(2, f), ptSize = pages * pte;
      var perPage = Math.floor(pg / pte), e = Math.floor(log2i(perPage));
      var levels = e > 0 ? Math.ceil(p / e) : Infinity;
      var split = [], rem = p;
      for (var L = 0; L < levels && isFinite(levels); L++) { var bits = L === 0 ? p - e * (levels - 1) : e; split.push(bits); }
      var cols = ["pc0", "pc1", "pc2", "pc3", "pc4", "pc5"];
      var h = '<div class="w-sub">Single-level split of a ' + va + '-bit virtual address</div><div class="addr-split"><span class="pc0" style="flex:' + Math.max(p, 1) + '">page number: ' + p + ' bits</span><span class="pc2" style="flex:' + Math.max(d, 1) + '">offset: ' + d + " bits</span></div>";
      h += '<div class="kv"><b>Offset bits</b><span>log₂(' + human(pg) + ") = " + d + "</span>" +
        "<b>Pages (virtual)</b><span>2^" + p + " = " + pages.toLocaleString() + "</span>" +
        "<b>Frames (physical)</b><span>2^" + f + " = " + frames.toLocaleString() + " → frame number needs " + f + " bits</span>" +
        "<b>Page-table size</b><span>2^" + p + " × " + pte + " B = " + human(ptSize) + "</span>" +
        "<b>PTEs per page</b><span>" + human(pg) + " / " + pte + " B = " + perPage + " = 2^" + e + "</span>" +
        "<b>Spare bits in a PTE</b><span>" + (pte * 8) + " − " + f + " = " + (pte * 8 - f) + " (valid, dirty, protection, …)</span>" +
        "<b>Inverted page table</b><span>" + frames.toLocaleString() + " entries (one per frame)</span></div>";
      if (isFinite(levels)) {
        h += '<div class="w-sub">Multilevel paging so that every table fits in one page: ' + levels + " level" + (levels > 1 ? "s" : "") + "</div>";
        h += '<div class="addr-split">' + split.map(function (b, i) { return '<span class="' + cols[i % 6] + '" style="flex:' + Math.max(b, 1) + '">L' + (i + 1) + ": " + b + "</span>"; }).join("") + '<span class="pc7" style="flex:' + d + '">offset: ' + d + "</span></div>";
        h += '<div class="w-note">levels = ⌈' + p + " / " + e + "⌉ = " + levels + ". The outermost table has 2^" + split[0] + " entries = " + human(Math.pow(2, split[0]) * pte) + ". Without a TLB one access costs " + (levels + 1) + " memory references.</div>";
      }
      var la = $(".c-la", body).value.trim();
      if (la) {
        var v = /^0x/i.test(la) ? parseInt(la, 16) : parseInt(la, 10);
        if (isNaN(v)) h += '<div class="w-err">Cannot read the logical address.</div>';
        else {
          var pn = Math.floor(v / pg), off = v - pn * pg;
          h += '<div class="w-out">Logical address ' + la + " = " + v + " → page " + pn + " (0x" + pn.toString(16) + "), offset " + off + " (0x" + off.toString(16) + ")\nPhysical address = frame × " + pg + " + " + off + "</div>";
        }
      }
      out.innerHTML = h;
    }
    body.addEventListener("input", run); run();
  }

  /* ================================================================
     7. EMAT calculator
     ================================================================ */
  function parseTime(s) {
    s = String(s || "").trim().toLowerCase();
    var m = /^([\d.]+)\s*(ns|us|µs|ms|s)?$/.exec(s);
    if (!m) return NaN;
    var mult = { ns: 1, us: 1e3, "µs": 1e3, ms: 1e6, s: 1e9 }[m[2] || "ns"];
    return parseFloat(m[1]) * mult;
  }
  function setupEmat(host) {
    var body = widgetShell(host, host.getAttribute("data-title") || "Effective memory access time");
    var g = function (k, d) { return host.getAttribute(k) || d; };
    body.innerHTML = '<div class="w-row">' +
      field("Memory access m (ns)", '<input type="number" class="e-m" style="width:80px" value="' + g("data-m", 100) + '">') +
      field("TLB lookup t (ns)", '<input type="number" class="e-t" style="width:70px" value="' + g("data-t", 20) + '">') +
      field("TLB hit ratio h", '<input type="number" class="e-h" step="0.01" min="0" max="1" style="width:70px" value="' + g("data-h", 0.8) + '">') +
      field("Page-table levels k", '<input type="number" class="e-k" min="1" style="width:60px" value="' + g("data-levels", 1) + '">') +
      field("Page-fault rate p", '<input type="number" class="e-p" step="any" min="0" style="width:90px" value="' + g("data-p", 0) + '">') +
      field("Fault service time", '<input type="text" class="e-pf" style="width:80px" value="' + esc(g("data-pf", "8ms")) + '">') +
      field("TLB time on a miss", '<select class="e-ser"><option value="1">counted (serial)</option><option value="0">not counted (parallel)</option></select>') +
      '</div><div class="e-out"></div>';
    function run() {
      var m = parseFloat($(".e-m", body).value), t = parseFloat($(".e-t", body).value), h = parseFloat($(".e-h", body).value), k = parseInt($(".e-k", body).value, 10),
        p = parseFloat($(".e-p", body).value) || 0, pf = parseTime($(".e-pf", body).value), ser = $(".e-ser", body).value === "1";
      var out = $(".e-out", body);
      if ([m, t, h, k].some(isNaN)) { out.innerHTML = '<div class="w-err">Fill m, t, h and k.</div>'; return; }
      var noTlb = (k + 1) * m, hit = t + m, miss = (ser ? t : 0) + (k + 1) * m, emat = h * hit + (1 - h) * miss;
      var s = "Without TLB: (k + 1)·m = " + (k + 1) + " × " + fmt(m) + " = " + fmt(noTlb) + " ns\n" +
        "TLB hit:  t + m = " + fmt(hit) + " ns\nTLB miss: " + (ser ? "t + " : "") + "(k + 1)·m = " + fmt(miss) + " ns\n" +
        "EMAT = h·hit + (1 − h)·miss = " + fmt(h) + " × " + fmt(hit) + " + " + fmt(1 - h) + " × " + fmt(miss) + " = <span class=\"hl\">" + fmt(emat) + " ns</span>\n" +
        "Slow-down over one memory access: " + fmt(100 * (emat - m) / m) + " %";
      if (p > 0 && !isNaN(pf)) {
        var eat = (1 - p) * emat + p * pf;
        s += "\n\nWith page faults: EAT = (1 − p)·EMAT + p·service = " + fmt(1 - p) + " × " + fmt(emat) + " + " + p + " × " + fmt(pf) + " = <span class=\"hl\">" + fmt(eat) + " ns</span>";
      }
      out.innerHTML = '<div class="w-out">' + s + "</div>";
    }
    body.addEventListener("input", run); body.addEventListener("change", run); run();
  }

  /* ================================================================
     8. Inode calculator
     ================================================================ */
  function setupInode(host) {
    var body = widgetShell(host, host.getAttribute("data-title") || "Inode: maximum file size and disk accesses");
    var g = function (k, d) { return host.getAttribute(k) || d; };
    body.innerHTML = '<div class="w-row">' +
      field("Block size", '<input type="text" class="i-b" style="width:80px" value="' + esc(g("data-block", "4K")) + '">') +
      field("Pointer size (bytes)", '<input type="number" class="i-p" style="width:70px" value="' + g("data-ptr", 4) + '">') +
      field("Direct", '<input type="number" class="i-d" style="width:60px" value="' + g("data-direct", 12) + '">') +
      field("Single indirect", '<input type="number" class="i-s" style="width:60px" value="' + g("data-single", 1) + '">') +
      field("Double indirect", '<input type="number" class="i-dd" style="width:60px" value="' + g("data-double", 1) + '">') +
      field("Triple indirect", '<input type="number" class="i-t" style="width:60px" value="' + g("data-triple", 1) + '">') +
      field("Byte offset to read (optional)", '<input type="text" class="i-off" style="width:120px" value="' + esc(g("data-offset", "")) + '">') +
      '</div><div class="i-out"></div>';
    function run() {
      var B = parseSize($(".i-b", body).value), p = parseFloat($(".i-p", body).value), D = parseInt($(".i-d", body).value, 10) || 0,
        S = parseInt($(".i-s", body).value, 10) || 0, DD = parseInt($(".i-dd", body).value, 10) || 0, T = parseInt($(".i-t", body).value, 10) || 0;
      var out = $(".i-out", body);
      if (!(B > 0 && p > 0)) { out.innerHTML = '<div class="w-err">Block and pointer sizes are required.</div>'; return; }
      var k = Math.floor(B / p);
      var parts = [["Direct", D, D], ["Single indirect", S, S * k], ["Double indirect", DD, DD * k * k], ["Triple indirect", T, T * k * k * k]];
      var blocks = 0; parts.forEach(function (x) { blocks += x[2]; });
      var bytes = blocks * B, cap = Math.pow(2, 8 * p) * B;
      var h = '<table class="mini-tbl"><thead><tr><th>Part</th><th>Pointers</th><th>Data blocks</th><th>Bytes</th></tr></thead><tbody>';
      parts.forEach(function (x) { h += "<tr><td>" + x[0] + "</td><td>" + x[1] + "</td><td>" + x[2].toLocaleString() + "</td><td>" + human(x[2] * B) + "</td></tr>"; });
      h += "<tr><th>Total</th><th></th><th>" + blocks.toLocaleString() + "</th><th>" + human(bytes) + "</th></tr></tbody></table>";
      h += '<div class="kv"><b>Pointers per block k</b><span>' + human(B) + " / " + p + " B = " + k + (pow2(k) ? " = " + pow2(k) : "") + "</span>" +
        "<b>Formula</b><span>(" + D + " + " + S + "k + " + DD + "k² + " + T + "k³) × B</span>" +
        "<b>Max file size</b><span>" + bytes.toLocaleString() + " B ≈ " + human(bytes) + "</span>" +
        "<b>Addressable by a " + (8 * p) + "-bit pointer</b><span>2^" + (8 * p) + " blocks × " + human(B) + " = " + human(cap) + (cap < bytes ? '  <b style="color:var(--c5)">← smaller: the real limit</b>' : "") + "</span></div>";
      var offS = $(".i-off", body).value.trim();
      if (offS) {
        var off = parseSize(offS);
        if (isNaN(off)) off = parseFloat(offS);
        var blk = Math.floor(off / B), lvl, acc;
        if (blk < D) { lvl = "direct pointer " + blk; acc = 1; }
        else if (blk < D + S * k) { lvl = "single indirect"; acc = 2; }
        else if (blk < D + S * k + DD * k * k) { lvl = "double indirect"; acc = 3; }
        else if (blk < blocks) { lvl = "triple indirect"; acc = 4; }
        else { lvl = "beyond the maximum file size"; acc = NaN; }
        h += '<div class="w-out">Offset ' + offS + " lies in logical block " + blk.toLocaleString() + " → " + lvl + (isNaN(acc) ? "" : "\nDisk accesses with the inode already in memory: " + acc + " (" + (acc - 1) + " index block" + (acc === 2 ? "" : "s") + " + 1 data block); add 1 if the inode itself must be read.") + "</div>";
      }
      out.innerHTML = h;
    }
    body.addEventListener("input", run); run();
  }

  /* ================================================================
     9. Interleaving explorer
     ================================================================ */
  function compileExpr(src) {
    if (!/^[\w\s+\-*/%()]*$/.test(src)) throw new Error("unsupported characters in expression: " + src);
    var js = src.replace(/[A-Za-z_]\w*/g, function (id) { return 'v["' + id + '"]'; });
    /* jshint evil:true */
    return new Function("v", "return Math.trunc(" + js + ");");
  }
  function parseInter(lines) {
    var init = {}, procs = [];
    lines.forEach(function (l) {
      if (/^init\b/i.test(l)) {
        l.replace(/^init\s*/i, "").split(/[\s,]+/).filter(Boolean).forEach(function (kv) {
          var m = /^(\w+)=(-?\d+)$/.exec(kv); if (!m) throw new Error("bad init: " + kv); init[m[1]] = parseInt(m[2], 10);
        });
        return;
      }
      var m = /^(\w+)\s*:\s*(.*)$/.exec(l);
      if (!m) throw new Error("process line must look like 'P1: stmt; stmt': " + l);
      var stmts = m[2].split(";").map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
        var w = /^(wait|P|down)\s*\(\s*(\w+)\s*\)$/i.exec(s);
        if (w) return { kind: "wait", v: w[2], text: s };
        var g = /^(signal|V|up)\s*\(\s*(\w+)\s*\)$/i.exec(s);
        if (g) return { kind: "signal", v: g[2], text: s };
        var a = /^(\w+)\s*=\s*(.+)$/.exec(s);
        if (a) return { kind: "assign", v: a[1], f: compileExpr(a[2]), text: s };
        var inc = /^(\w+)\s*(\+\+|--)$/.exec(s);
        if (inc) return { kind: "assign", v: inc[1], f: compileExpr(inc[1] + (inc[2] === "++" ? "+1" : "-1")), text: s };
        throw new Error("cannot read statement: " + s);
      });
      procs.push({ name: m[1], stmts: stmts });
    });
    if (!procs.length) throw new Error("no processes");
    return { init: init, procs: procs };
  }
  function explore(model, showVars, cap) {
    var memo = new Map(), names = Object.keys(model.init);
    model.procs.forEach(function (p) { p.stmts.forEach(function (s) { if (names.indexOf(s.v) < 0) names.push(s.v); }); });
    var budget = { n: 0 };
    function key(pcs, v) { return pcs.join(",") + "|" + names.map(function (n) { return v[n] || 0; }).join(","); }
    function rec(pcs, v) {
      var k = key(pcs, v);
      if (memo.has(k)) return memo.get(k);
      if (++budget.n > cap) throw new Error("state space too large (more than " + cap + " states)");
      var res = new Map(), any = false, allDone = true;
      model.procs.forEach(function (p, i) {
        if (pcs[i] >= p.stmts.length) return;
        allDone = false;
        var s = p.stmts[pcs[i]], nv = Object.assign({}, v);
        if (s.kind === "wait") { if ((nv[s.v] || 0) <= 0) return; nv[s.v] = (nv[s.v] || 0) - 1; }
        else if (s.kind === "signal") nv[s.v] = (nv[s.v] || 0) + 1;
        else nv[s.v] = s.f(nv);
        any = true;
        var np = pcs.slice(); np[i]++;
        var sub = rec(np, nv), lbl = p.name + "." + (pcs[i] + 1);
        sub.forEach(function (val, out) {
          var cur = res.get(out);
          if (cur) cur.count += val.count; else res.set(out, { count: val.count, ex: [lbl].concat(val.ex) });
        });
      });
      if (allDone) res.set(showVars.map(function (n) { return n + " = " + (v[n] || 0); }).join(", "), { count: 1, ex: [] });
      else if (!any) res.set("DEADLOCK (all remaining processes blocked)", { count: 1, ex: [] });
      memo.set(k, res);
      return res;
    }
    var start = model.procs.map(function () { return 0; }), v0 = Object.assign({}, model.init);
    return { res: rec(start, v0), states: memo.size };
  }
  function setupInter(host) {
    var lines = srcText(host);
    var body = widgetShell(host, host.getAttribute("data-title") || "Interleaving explorer: every possible schedule");
    body.innerHTML = '<div class="w-split"><div>' +
      field("init v=… then 'P1: stmt; stmt; …' (each statement is atomic)", '<textarea class="w-textarea" rows="' + (lines.length + 1) + '" spellcheck="false">' + esc(lines.join("\n")) + "</textarea>") +
      '<div class="w-row" style="margin-top:8px">' + field("Show final value of", '<input type="text" class="x-show" style="width:120px" value="' + esc(host.getAttribute("data-show") || "x") + '">') +
      '<button class="btn x-run" type="button">Explore</button></div>' +
      '<div class="w-note">Statements: v = expression, v++, wait(s) / P(s), signal(s) / V(s). wait blocks while s ≤ 0. All variables are shared, so give each process its own register names (r1, r2, …).</div></div><div class="x-out"></div></div>';
    function run() {
      var out = $(".x-out", body);
      try {
        var model = parseInter($("textarea", body).value.split("\n").map(function (x) { return x.trim(); }).filter(function (x) { return x && x.indexOf("//") !== 0; }));
        var show = $(".x-show", body).value.split(/[\s,]+/).filter(Boolean);
        var r = explore(model, show, 200000), total = 0;
        r.res.forEach(function (v) { total += v.count; });
        var h = '<div class="kv"><b>Schedules explored</b><span>' + total.toLocaleString() + "</span><b>Distinct outcomes</b><span>" + r.res.size + "</span></div>";
        h += '<table class="mini-tbl"><thead><tr><th>Outcome</th><th>Schedules</th><th style="text-align:left">One schedule that gives it</th></tr></thead><tbody>';
        Array.from(r.res.entries()).sort(function (a, b) { return a[0].localeCompare(b[0], undefined, { numeric: true }); }).forEach(function (e) {
          h += "<tr><td>" + esc(e[0]) + "</td><td>" + e[1].count.toLocaleString() + '</td><td style="text-align:left">' + esc(e[1].ex.join(" ")) + "</td></tr>";
        });
        h += '</tbody></table><div class="w-note">Pi.k = statement k of process Pi. ' + model.procs.map(function (p) { return p.name + ": " + p.stmts.map(function (s, i) { return (i + 1) + ") " + s.text; }).join("  "); }).join(" · ") + "</div>";
        out.innerHTML = h;
      } catch (e) { out.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; }
    }
    $(".x-run", body).addEventListener("click", run);
    run();
  }

  /* ================================================================
     10. Fork tree
     ================================================================ */
  function setupFork(host) {
    var body = widgetShell(host, host.getAttribute("data-title") || "fork() tree explorer");
    var n0 = parseInt(host.getAttribute("data-n") || "3", 10);
    body.innerHTML = '<div class="w-row">' + field("Number of sequential fork() calls n", '<input type="range" class="f-n" min="1" max="5" value="' + n0 + '" style="width:200px">') +
      '<span class="f-lbl chip c1"></span></div><div class="grid-2"><pre class="f-code"></pre><div class="f-kv"></div></div><div class="w-scroll f-tree"></div>';
    function run() {
      var n = parseInt($(".f-n", body).value, 10);
      $(".f-lbl", body).innerHTML = "<b>n</b> " + n;
      var code = "int main() {\n"; for (var i = 1; i <= n; i++) code += "    fork();            // F" + i + "\n"; code += '    printf("hi\\n");\n}';
      $(".f-code", body).textContent = code;
      $(".f-kv", body).innerHTML = '<div class="kv"><b>Processes at the end</b><span>2^' + n + " = " + Math.pow(2, n) + "</span><b>Child processes created</b><span>2^" + n + " − 1 = " + (Math.pow(2, n) - 1) + '</span><b>"hi" printed</b><span>' + Math.pow(2, n) + " times</span><b>Processes created by F" + n + "</b><span>2^" + (n - 1) + " = " + Math.pow(2, n - 1) + "</span></div>";
      // binary level tree: after fork k every process at level k-1 splits into (itself, new child)
      var levels = [["P0"]], cnt = 1;
      for (var k = 1; k <= n; k++) {
        var nx = [];
        levels[k - 1].forEach(function (nm) { nx.push(nm); nx.push("P" + cnt++); });
        levels.push(nx);
      }
      var leaves = Math.pow(2, n), W = Math.max(360, leaves * 44 + 20), H = n * 70 + 50;
      var X = function (k, j) { return 10 + (j + 0.5) * (W - 20) / Math.pow(2, k); }, Y = function (k) { return 22 + k * 70; };
      var s = '<svg class="fork-svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" style="max-width:100%">';
      for (var k2 = 1; k2 <= n; k2++) {
        s += '<text class="txt tiny muted" x="4" y="' + (Y(k2) - 38) + '">after F' + k2 + ": " + Math.pow(2, k2) + "</text>";
        levels[k2].forEach(function (nm, j) {
          var pj = j >> 1, isNew = j % 2 === 1;
          s += '<line class="ln ' + (isNew ? "c" + (((k2 - 1) % 6) + 1) : "faint dash") + '" x1="' + X(k2 - 1, pj) + '" y1="' + (Y(k2 - 1) + 14) + '" x2="' + X(k2, j) + '" y2="' + (Y(k2) - 14) + '"/>';
        });
      }
      levels.forEach(function (row, k3) {
        row.forEach(function (nm, j) {
          var isNew = k3 > 0 && j % 2 === 1;
          s += '<circle class="box ' + (k3 === 0 ? "c4" : isNew ? "c" + (((k3 - 1) % 6) + 1) : "plain") + '" cx="' + X(k3, j) + '" cy="' + Y(k3) + '" r="14"/><text class="txt tiny mid bold" x="' + X(k3, j) + '" y="' + (Y(k3) + 4) + '">' + nm + "</text>";
        });
      });
      s += "</svg>";
      $(".f-tree", body).innerHTML = s + '<div class="w-note">Each level is one fork() call: every process alive splits into itself (dashed line, same name) and a new child (coloured). A child created by Fk executes only the forks after Fk.</div>';
    }
    $(".f-n", body).addEventListener("input", run); run();
  }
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
  window.OSENG = { schedule: schedule, pageReplace: pageReplace, diskSchedule: diskSchedule, allocate: allocate, safety: safety, explore: explore, parseInter: parseInter };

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
  $$(".sched-sim").forEach(function (n) { safe(setupSched, n); });
  $$(".gantt-static").forEach(function (n) { safe(setupGanttStatic, n); });
  $$(".page-sim").forEach(function (n) { safe(setupPageSim, n); });
  $$(".banker-sim").forEach(function (n) { safe(setupBanker, n); });
  $$(".disk-sim").forEach(function (n) { safe(setupDisk, n); });
  $$(".alloc-sim").forEach(function (n) { safe(setupAlloc, n); });
  $$(".addr-calc").forEach(function (n) { safe(setupAddr, n); });
  $$(".emat-calc").forEach(function (n) { safe(setupEmat, n); });
  $$(".inode-calc").forEach(function (n) { safe(setupInode, n); });
  $$(".inter-sim").forEach(function (n) { safe(setupInter, n); });
  $$(".fork-sim").forEach(function (n) { safe(setupFork, n); });
  $$(".drill").forEach(function (n) { safe(setupDrill, n); });
  window.addEventListener("beforeprint", function () { $$("details").forEach(function (d) { d.open = true; }); });
})();
