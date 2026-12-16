/* =====================================================================
   GATE CSE · Databases — transaction engine (db-tx.js)
   ---------------------------------------------------------------------
   DB.eng.tx:
     parse(text)              → [{ t: txn, op: "R"|"W"|"C"|"A", x: item, i: position }]
     analyse(ops)             → conflicts, precedence graph, CSR + serial orders, VSR, recoverability, 2PL feasibility
     count(txnOps)            → every interleaving of the given transactions, classified
     tsSim(ops, rule, ts)     → timestamp-ordering trace (basic / Thomas write rule)
     dlSim(lines, scheme, ts) → wait-die / wound-wait / plain waiting with a wait-for graph
     recover(lines)           → undo / redo lists and final values after a crash
   Widgets: .sched-calc, .sched-count, .ts-sim, .dl-sim, .log-recover
   ===================================================================== */
(function () {
  "use strict";
  var DB = window.DB, U = DB.util, esc = U.esc;
  function $(s, r) { return (r || document).querySelector(s); }

  /* ---------------- parsing ---------------- */
  var OPRE = /([RrWw])\s*_?\s*(\d+)\s*[\(\[]\s*([A-Za-z]\w*)\s*[\)\]]|([CcAa])\s*_?\s*(\d+)\b|(commit|abort)\s*_?\s*(\d+)/g;
  function parse(text) {
    var ops = [], m, s = String(text || "").replace(/\/\/.*$/gm, "");
    OPRE.lastIndex = 0;
    while ((m = OPRE.exec(s))) {
      if (m[1]) ops.push({ t: +m[2], op: m[1].toUpperCase(), x: m[3] });
      else if (m[4]) ops.push({ t: +m[5], op: m[4].toUpperCase() });
      else ops.push({ t: +m[7], op: m[6].toLowerCase() === "commit" ? "C" : "A" });
    }
    ops.forEach(function (o, i) { o.i = i; });
    return ops;
  }
  function opText(o) { return o.op === "C" || o.op === "A" ? o.op + o.t : o.op + o.t + "(" + o.x + ")"; }
  function txns(ops) { var s = []; ops.forEach(function (o) { if (s.indexOf(o.t) < 0) s.push(o.t); }); return s.sort(function (a, b) { return a - b; }); }

  /* ---------------- analysis ---------------- */
  function conflicts(ops) {
    var c = [];
    for (var i = 0; i < ops.length; i++) for (var j = i + 1; j < ops.length; j++) {
      var a = ops[i], b = ops[j];
      if (a.t !== b.t && a.x && a.x === b.x && (a.op === "W" || b.op === "W")) c.push([a, b]);
    }
    return c;
  }
  function graph(T, conf) {
    var E = {}, list = [];
    conf.forEach(function (p) { var k = p[0].t + ">" + p[1].t; if (!E[k]) { E[k] = [p]; list.push([p[0].t, p[1].t]); } else E[k].push(p); });
    return { edges: list, why: E };
  }
  function topoAll(T, edges, limit) {
    var res = [], indeg = {}, adj = {};
    T.forEach(function (t) { indeg[t] = 0; adj[t] = []; });
    edges.forEach(function (e) { adj[e[0]].push(e[1]); indeg[e[1]]++; });
    var cur = [], used = {};
    (function rec() {
      if (res.length >= (limit || 120)) return;
      if (cur.length === T.length) { res.push(cur.slice()); return; }
      T.forEach(function (t) {
        if (used[t] || indeg[t]) return;
        used[t] = 1; cur.push(t); adj[t].forEach(function (u) { indeg[u]--; });
        rec();
        adj[t].forEach(function (u) { indeg[u]++; }); cur.pop(); used[t] = 0;
      });
    })();
    return res;
  }
  function cycle(T, edges) {
    var adj = {}; T.forEach(function (t) { adj[t] = []; }); edges.forEach(function (e) { adj[e[0]].push(e[1]); });
    var st = {}, stack = [], found = null;
    function dfs(u) {
      st[u] = 1; stack.push(u);
      for (var k = 0; k < adj[u].length && !found; k++) {
        var v = adj[u][k];
        if (st[v] === 1) { found = stack.slice(stack.indexOf(v)).concat([v]); }
        else if (!st[v]) dfs(v);
      }
      st[u] = 2; stack.pop();
    }
    T.forEach(function (t) { if (!st[t] && !found) dfs(t); });
    return found;
  }
  function viewInfo(ops) {
    // reads-from: for each read, the last earlier write of the item by another transaction, else "init" (own earlier writes: reads own value)
    var rf = [], last = {}, finals = {};
    ops.forEach(function (o) {
      if (o.op === "R") rf.push({ r: o, from: last[o.x] ? last[o.x].t : 0 });
      if (o.op === "W") last[o.x] = o;
    });
    Object.keys(last).forEach(function (x) { finals[x] = last[x].t; });
    return { rf: rf, finals: finals };
  }
  function serialOf(ops, order) { var out = []; order.forEach(function (t) { ops.forEach(function (o) { if (o.t === t) out.push(o); }); }); return out; }
  function sig(ops) {
    var v = viewInfo(ops), cnt = {};
    // a read is identified by (txn, item, occurrence number within the txn)
    var reads = v.rf.map(function (r) { var k = r.r.t + ":" + r.r.x; cnt[k] = (cnt[k] || 0) + 1; return k + "#" + cnt[k] + "<-" + r.from; }).sort();
    return { reads: reads.join("|"), finals: JSON.stringify(Object.keys(v.finals).sort().map(function (x) { return x + "=" + v.finals[x]; })) };
  }
  function vsr(ops, T) {
    if (T.length > 7) return { skipped: true };
    var s0 = sig(ops), witness = null;
    (function perm(arr, k) {
      if (witness) return;
      if (k === arr.length) { var s = sig(serialOf(ops, arr)); if (s.reads === s0.reads && s.finals === s0.finals) witness = arr.slice(); return; }
      for (var i = k; i < arr.length; i++) { var t = arr[k]; arr[k] = arr[i]; arr[i] = t; perm(arr, k + 1); t = arr[k]; arr[k] = arr[i]; arr[i] = t; }
    })(T.slice(), 0);
    return { ok: !!witness, order: witness };
  }
  function recoverability(ops, T) {
    var end = {}, missing = [];
    ops.forEach(function (o) { if ((o.op === "C" || o.op === "A") && end[o.t] == null) end[o.t] = { op: o.op, i: o.i }; });
    T.forEach(function (t) { if (!end[t]) missing.push(t); });
    var res = { rec: true, aca: true, strict: true, why: { rec: [], aca: [], strict: [] }, missing: missing, rf: [] };
    var lastW = {};
    ops.forEach(function (o) {
      if (o.op !== "R" && o.op !== "W") return;
      var w = lastW[o.x];
      if (w && w.t !== o.t) {
        var wEnd = end[w.t], done = wEnd && wEnd.i < o.i;
        if (o.op === "R" && !(wEnd && wEnd.op === "A" && wEnd.i < o.i)) {
          res.rf.push({ reader: o.t, writer: w.t, x: o.x, at: o });
          if (!done) { res.aca = false; res.why.aca.push(opText(o) + " reads " + o.x + " written by T" + w.t + " before T" + w.t + " commits"); }
          var rEnd = end[o.t];
          if (rEnd && rEnd.op === "C") {
            if (!wEnd || wEnd.op !== "C" || wEnd.i > rEnd.i) { res.rec = false; res.why.rec.push("T" + o.t + " reads " + o.x + " from T" + w.t + " but commits " + (wEnd && wEnd.op === "C" ? "before" : "although") + " T" + w.t + (wEnd && wEnd.op === "C" ? " commits" : " does not commit")); }
          }
        }
        if (!done) { res.strict = false; res.why.strict.push(opText(o) + " touches " + o.x + " written by uncommitted T" + w.t); }
      }
      if (o.op === "W") lastW[o.x] = o;
    });
    // strictness also covers reads/writes after a write of the item that was itself not the most recent writer: handled by lastW chain
    return res;
  }
  function twoPL(ops, T) {
    // lock point LP_t; constraints from each conflicting pair (Ti before Tj on X)
    var n = ops.length, eps = 1 / (n + 2);
    var first = {}, firstW = {}, lastA = {}, wrote = {}, commit = {};
    ops.forEach(function (o) {
      if (o.op === "C" || o.op === "A") { if (commit[o.t] == null) commit[o.t] = o.i; return; }
      var k = o.t + ":" + o.x;
      if (first[k] == null) first[k] = o.i;
      if (o.op === "W" && firstW[k] == null) { firstW[k] = o.i; wrote[k] = true; }
      lastA[k] = o.i;
    });
    var lo = {}, hi = {}, pre = [], why = [], ok = true, strictOK = true, rigOK = true, sWhy = [], rWhy = [];
    var cyc0 = cycle(T, graph(T, conflicts(ops)).edges);
    if (cyc0) return { ok: false, why: ["the schedule is not conflict serializable (cycle " + cyc0.map(function (t) { return "T" + t; }).join(" → ") + "), and every 2PL schedule is"], strict: false, rigorous: false, sWhy: [], rWhy: [] };
    T.forEach(function (t) { lo[t] = -1; hi[t] = n + 1; });
    var seen = {};
    conflicts(ops).forEach(function (p) {
      var a = p[0], b = p[1], X = a.x, ki = a.t + ":" + X, kj = b.t + ":" + X;
      // lock Ti holds when a happens: X-mode if Ti has written X by then
      var iHoldsX = !!wrote[ki];
      var aj = iHoldsX ? first[kj] : firstW[kj];
      if (aj == null) aj = b.i;
      var tag = a.t + ">" + b.t + ":" + X; if (seen[tag]) return; seen[tag] = 1;
      if (lastA[ki] > aj) { ok = false; why.push("T" + a.t + " still uses " + X + " (at op " + (lastA[ki] + 1) + ") after T" + b.t + " needs a conflicting lock (op " + (aj + 1) + ")"); return; }
      hi[a.t] = Math.min(hi[a.t], aj - eps);
      lo[b.t] = Math.max(lo[b.t], lastA[ki] + eps);
      pre.push([a.t, b.t]);
      var ci = commit[a.t];
      if (wrote[ki]) { if (ci == null || ci > aj) { strictOK = false; sWhy.push("T" + a.t + " wrote " + X + " but T" + b.t + " accesses it (op " + (aj + 1) + ") before T" + a.t + (ci == null ? " commits (no commit given)" : " commits (op " + (ci + 1) + ")")); } }
      if (ci == null || ci > aj) { rigOK = false; rWhy.push("T" + b.t + " accesses " + X + " (op " + (aj + 1) + ") before T" + a.t + " commits"); }
    });
    if (!ok) return { ok: false, why: why, strict: false, rigorous: false, sWhy: why, rWhy: why };
    if (cycle(T, pre)) return { ok: false, why: ["the lock points would have to form a cycle (the schedule is not conflict serializable)"], strict: false, rigorous: false, sWhy: [], rWhy: [] };
    // propagate along LP_i < LP_j
    for (var it = 0; it < T.length + 2; it++) pre.forEach(function (e) { lo[e[1]] = Math.max(lo[e[1]], lo[e[0]] + eps); hi[e[0]] = Math.min(hi[e[0]], hi[e[1]] - eps); });
    T.forEach(function (t) { if (lo[t] > hi[t] + 1e-12) { ok = false; why.push("no lock point for T" + t + ": it must be after op " + Math.floor(lo[t] + 1) + " but before op " + Math.ceil(hi[t] + 1)); } });
    var lp = {}; T.forEach(function (t) { lp[t] = lo[t] < 0 ? Math.min(hi[t], 0) : lo[t]; });
    return { ok: ok, why: why, lp: lp, strict: ok && strictOK, rigorous: ok && rigOK, sWhy: sWhy, rWhy: rWhy };
  }
  function analyse(ops) {
    var T = txns(ops), aborted = {};
    ops.forEach(function (o) { if (o.op === "A") aborted[o.t] = 1; });
    var cops = ops.filter(function (o) { return !aborted[o.t]; }), CT = T.filter(function (t) { return !aborted[t]; });
    var conf = conflicts(cops), g = graph(CT, conf), cyc = cycle(CT, g.edges);
    var res = { T: T, ops: ops, committedT: CT, aborted: Object.keys(aborted).map(Number), conflicts: conf, graph: g, cycle: cyc, csr: !cyc };
    res.orders = cyc ? [] : topoAll(CT, g.edges, 200);
    res.vsr = cyc ? vsr(cops, CT) : { ok: true, order: res.orders[0] };
    res.blind = cops.filter(function (o) { return o.op === "W" && !cops.some(function (p) { return p.t === o.t && p.x === o.x && p.op === "R" && p.i < o.i; }); });
    res.rec = recoverability(ops, T);
    res.twopl = twoPL(cops, CT);
    res.serial = (function () { var seen = [], cur = null; for (var i = 0; i < ops.length; i++) { if (ops[i].t !== cur) { if (seen.indexOf(ops[i].t) >= 0) return false; seen.push(ops[i].t); cur = ops[i].t; } } return true; })();
    return res;
  }

  /* ---------------- counting interleavings ---------------- */
  function parseTxnLines(text) {
    var L = [];
    String(text).split("\n").forEach(function (l) {
      l = l.trim(); if (!l || l.indexOf("//") === 0) return;
      var m = /^T\s*(\d+)\s*:\s*(.*)$/i.exec(l); if (!m) throw new Error("expected 'T1: R(A) W(A) …' but got " + l);
      var t = +m[1], ops = [], re = /([RrWw])\s*[\(\[]\s*(\w+)\s*[\)\]]|\b([CcAa])\b/g, x;
      while ((x = re.exec(m[2]))) ops.push(x[1] ? { t: t, op: x[1].toUpperCase(), x: x[2] } : { t: t, op: x[3].toUpperCase() });
      L.push(ops);
    });
    return L;
  }
  function count(L, limit) {
    var total = 1, n = 0;
    L.forEach(function (ops) { n += ops.length; });
    // multinomial
    var f = function (k) { var r = 1; for (var i = 2; i <= k; i++) r *= i; return r; };
    total = f(n); L.forEach(function (ops) { total /= f(ops.length); });
    if (total > (limit || 60000)) return { total: total, tooMany: true };
    var res = { total: total, serial: 0, csr: 0, vsr: 0, rec: 0, aca: 0, strict: 0, list: [] };
    var hasEnd = L.every(function (ops) { return ops.some(function (o) { return o.op === "C" || o.op === "A"; }); });
    res.hasEnd = hasEnd;
    var idx = L.map(function () { return 0; }), cur = [];
    (function rec() {
      if (cur.length === n) {
        var ops = cur.map(function (o, i) { return { t: o.t, op: o.op, x: o.x, i: i }; });
        var a = analyse(ops), item = { s: ops.map(opText).join(" "), serial: a.serial, csr: a.csr, vsr: a.vsr.ok, rec: a.rec.rec, aca: a.rec.aca, strict: a.rec.strict };
        if (item.serial) res.serial++; if (item.csr) res.csr++; if (item.vsr) res.vsr++;
        if (hasEnd) { if (item.rec) res.rec++; if (item.aca) res.aca++; if (item.strict) res.strict++; }
        res.list.push(item);
        return;
      }
      for (var k = 0; k < L.length; k++) {
        if (idx[k] >= L[k].length) continue;
        cur.push(L[k][idx[k]]); idx[k]++;
        rec();
        idx[k]--; cur.pop();
      }
    })();
    return res;
  }

  /* ---------------- timestamp ordering ---------------- */
  function parseTS(s, T) {
    var ts = {}; T.forEach(function (t) { ts[t] = t; });
    String(s || "").split(/[\s,;]+/).forEach(function (p) { var m = /^T?(\d+)\s*=\s*(\d+)$/i.exec(p); if (m) ts[+m[1]] = +m[2]; });
    return ts;
  }
  function tsSim(ops, rule, tsStr) {
    var T = txns(ops), ts = parseTS(tsStr, T), R = {}, W = {}, dead = {}, rows = [];
    ops.forEach(function (o) {
      var row = { op: opText(o), ts: ts[o.t], act: "", note: "" };
      if (dead[o.t]) { row.act = "skip"; row.note = "T" + o.t + " was rolled back"; rows.push(row); return; }
      if (o.op === "C" || o.op === "A") { row.act = o.op === "C" ? "commit" : "abort"; if (o.op === "A") dead[o.t] = 1; rows.push(row); return; }
      var r = R[o.x] || 0, w = W[o.x] || 0;
      row.before = "R-TS(" + o.x + ")=" + r + ", W-TS(" + o.x + ")=" + w;
      if (o.op === "R") {
        if (ts[o.t] < w) { row.act = "rollback"; row.note = "TS(T" + o.t + ") = " + ts[o.t] + " < W-TS(" + o.x + ") = " + w + ": the value was already overwritten by a younger transaction"; dead[o.t] = 1; }
        else { R[o.x] = Math.max(r, ts[o.t]); row.act = "ok"; row.note = "read; R-TS(" + o.x + ") = max(" + r + ", " + ts[o.t] + ") = " + R[o.x]; }
      } else {
        if (ts[o.t] < r) { row.act = "rollback"; row.note = "TS(T" + o.t + ") = " + ts[o.t] + " < R-TS(" + o.x + ") = " + r + ": a younger transaction already read the old value"; dead[o.t] = 1; }
        else if (ts[o.t] < w) {
          if (rule === "thomas") { row.act = "ignore"; row.note = "obsolete write (TS " + ts[o.t] + " < W-TS " + w + "): Thomas write rule ignores it"; }
          else { row.act = "rollback"; row.note = "TS(T" + o.t + ") = " + ts[o.t] + " < W-TS(" + o.x + ") = " + w; dead[o.t] = 1; }
        } else { W[o.x] = ts[o.t]; row.act = "ok"; row.note = "write; W-TS(" + o.x + ") = " + ts[o.t]; }
      }
      rows.push(row);
    });
    return { rows: rows, rolled: Object.keys(dead).map(Number), ts: ts };
  }

  /* ---------------- deadlock prevention ---------------- */
  function dlSim(lines, scheme, tsStr) {
    var reqs = [];
    lines.forEach(function (l) {
      l = l.trim(); if (!l || l.indexOf("//") === 0) return;
      var m = /^T\s*(\d+)\s*:?\s*(?:req(?:uest)?s?\s+)?(S|X|U|lock-S|lock-X|unlock|commit|abort)\s*(?:\(\s*(\w+)\s*\))?\s*$/i.exec(l);
      if (!m) throw new Error("cannot read lock request: " + l);
      var op = m[2].toUpperCase().replace("LOCK-", ""); if (op === "UNLOCK") op = "U";
      reqs.push({ t: +m[1], op: op, x: m[3] || null, text: l });
    });
    var T = []; reqs.forEach(function (r) { if (T.indexOf(r.t) < 0) T.push(r.t); }); T.sort(function (a, b) { return a - b; });
    var ts = parseTS(tsStr, T), locks = {}, waiting = {}, dead = {}, rows = [], wfg = [];
    function holders(x) { return locks[x] || []; }
    function compatible(x, t, mode) { return holders(x).every(function (h) { return h.t === t || (h.mode === "S" && mode === "S"); }); }
    function release(t) { Object.keys(locks).forEach(function (x) { locks[x] = holders(x).filter(function (h) { return h.t !== t; }); }); }
    function grant(x, t, mode) { var h = holders(x).filter(function (y) { return y.t !== t; }); var mine = holders(x).filter(function (y) { return y.t === t; })[0]; h.push({ t: t, mode: mine && mine.mode === "X" ? "X" : mode }); locks[x] = h; }
    function retry() {
      Object.keys(waiting).forEach(function (t) {
        var w = waiting[t]; if (!w) return;
        if (compatible(w.x, +t, w.op)) { grant(w.x, +t, w.op); waiting[t] = null; rows.push({ req: "(resume) T" + t + " " + w.op + "(" + w.x + ")", act: "granted", note: "lock released earlier; T" + t + " stops waiting" }); }
      });
    }
    reqs.forEach(function (r) {
      var row = { req: r.text, act: "", note: "" };
      if (dead[r.t]) { row.act = "skip"; row.note = "T" + r.t + " was aborted (it restarts later with its original timestamp)"; rows.push(row); return; }
      if (waiting[r.t]) { row.act = "blocked"; row.note = "T" + r.t + " is still waiting for " + waiting[r.t].op + "(" + waiting[r.t].x + ")"; rows.push(row); return; }
      if (r.op === "COMMIT" || r.op === "ABORT") { release(r.t); row.act = r.op.toLowerCase(); row.note = "releases all locks"; rows.push(row); retry(); return; }
      if (r.op === "U") { locks[r.x] = holders(r.x).filter(function (h) { return h.t !== r.t; }); row.act = "unlock"; rows.push(row); retry(); return; }
      if (compatible(r.x, r.t, r.op)) { grant(r.x, r.t, r.op); row.act = "granted"; rows.push(row); return; }
      var hs = holders(r.x).filter(function (h) { return h.t !== r.t && !(h.mode === "S" && r.op === "S"); }).map(function (h) { return h.t; });
      var older = hs.every(function (h) { return ts[r.t] < ts[h]; });
      if (scheme === "wait-die") {
        if (older) { waiting[r.t] = r; row.act = "wait"; row.note = "T" + r.t + " (TS " + ts[r.t] + ") is older than holder(s) " + hs.map(function (h) { return "T" + h; }).join(", ") + " → waits"; hs.forEach(function (h) { wfg.push([r.t, h]); }); }
        else { dead[r.t] = 1; release(r.t); row.act = "die"; row.note = "T" + r.t + " (TS " + ts[r.t] + ") is younger than a holder → dies (aborted, restarts with the same timestamp)"; rows.push(row); retry(); return; }
      } else if (scheme === "wound-wait") {
        var younger = hs.filter(function (h) { return ts[r.t] < ts[h]; });
        if (younger.length === hs.length) {
          hs.forEach(function (h) { dead[h] = 1; release(h); waiting[h] = null; });
          grant(r.x, r.t, r.op); row.act = "wound"; row.note = "T" + r.t + " (TS " + ts[r.t] + ") is older → wounds " + hs.map(function (h) { return "T" + h; }).join(", ") + " (aborted) and gets the lock";
        } else { waiting[r.t] = r; row.act = "wait"; row.note = "T" + r.t + " is younger than holder(s) " + hs.map(function (h) { return "T" + h; }).join(", ") + " → waits"; hs.forEach(function (h) { wfg.push([r.t, h]); }); }
      } else {
        waiting[r.t] = r; row.act = "wait"; row.note = "T" + r.t + " waits for " + hs.map(function (h) { return "T" + h; }).join(", ");
        hs.forEach(function (h) { wfg.push([r.t, h]); });
      }
      rows.push(row);
    });
    var live = wfg.filter(function (e) { return waiting[e[0]] && !dead[e[0]] && !dead[e[1]]; });
    var cyc = cycle(T, live);
    return { rows: rows, wfg: live, deadlock: cyc, aborted: Object.keys(dead).map(Number), ts: ts, T: T };
  }

  /* ---------------- log-based recovery ---------------- */
  function recover(lines) {
    var recs = [], init = {};
    lines.forEach(function (l) {
      l = l.trim(); if (!l || l.indexOf("//") === 0) return;
      var m;
      if ((m = /^init\s+(.*)$/i.exec(l))) { m[1].split(/[\s,]+/).forEach(function (p) { var q = /^(\w+)\s*=\s*(-?\d+)$/.exec(p); if (q) init[q[1]] = +q[2]; }); return; }
      if (/^crash$/i.test(l)) { recs.push({ k: "crash" }); return; }
      if ((m = /^<\s*T(\d+)\s*,?\s*(start|begin|commit|abort)\s*>$/i.exec(l))) { recs.push({ k: m[2].toLowerCase() === "begin" ? "start" : m[2].toLowerCase(), t: +m[1] }); return; }
      if ((m = /^<\s*checkpoint\s*\{?([^}>]*)\}?\s*>$/i.exec(l))) { recs.push({ k: "ckpt", act: m[1].split(/[\s,]+/).filter(Boolean).map(function (x) { return +x.replace(/^T/i, ""); }) }); return; }
      if ((m = /^<\s*T(\d+)\s*,\s*(\w+)\s*,\s*(-?\d+)\s*(?:,\s*(-?\d+))?\s*>$/i.exec(l))) { recs.push(m[4] != null ? { k: "upd", t: +m[1], x: m[2], old: +m[3], nw: +m[4] } : { k: "upd", t: +m[1], x: m[2], old: null, nw: +m[3] }); return; }
      throw new Error("cannot read log record: " + l);
    });
    var crashAt = recs.findIndex(function (r) { return r.k === "crash"; }); if (crashAt < 0) crashAt = recs.length;
    var log = recs.slice(0, crashAt);
    var ck = -1; log.forEach(function (r, i) { if (r.k === "ckpt") ck = i; });
    var started = {}, done = {}, order = [];
    log.forEach(function (r, i) {
      if (r.k === "start") { started[r.t] = i; order.push(r.t); }
      if (r.k === "commit" || r.k === "abort") done[r.t] = { k: r.k, i: i };
      if (r.k === "upd" && started[r.t] == null) { started[r.t] = i; order.push(r.t); }
    });
    var relevant = order.filter(function (t) { return ck < 0 || started[t] > ck || (log[ck].act.indexOf(t) >= 0) || (done[t] && done[t].i > ck); });
    var redo = relevant.filter(function (t) { return done[t] && done[t].k === "commit" && (ck < 0 || done[t].i > ck); });
    var undo = relevant.filter(function (t) { return !done[t]; });
    var ignored = order.filter(function (t) { return redo.indexOf(t) < 0 && undo.indexOf(t) < 0; });
    // values: start from init, apply every update before the crash (immediate update), then redo + undo
    var val = Object.assign({}, init), actions = [];
    // forward pass: the database at the crash holds every update of a transaction that did not abort (immediate update;
    // updates of transactions committed before the checkpoint are already on disk). Redo transactions are re-applied explicitly.
    log.forEach(function (r) {
      if (r.k !== "upd" || (done[r.t] && done[r.t].k === "abort")) return;
      val[r.x] = r.nw;
      if (redo.indexOf(r.t) >= 0) actions.push("redo: " + r.x + " ← " + r.nw + " (T" + r.t + ")");
    });
    for (var i = log.length - 1; i >= 0; i--) { var r = log[i]; if (r.k === "upd" && undo.indexOf(r.t) >= 0 && r.old != null) { val[r.x] = r.old; actions.push("undo: " + r.x + " ← " + r.old + " (T" + r.t + ")"); } }
    return { undo: undo, redo: redo, ignored: ignored, checkpoint: ck >= 0 ? log[ck].act : null, actions: actions, values: val, records: log.length };
  }

  DB.eng.tx = { parse: parse, analyse: analyse, count: count, parseTxnLines: parseTxnLines, tsSim: tsSim, dlSim: dlSim, recover: recover, opText: opText, conflicts: conflicts };

  /* =====================================================================
     WIDGETS
     ===================================================================== */
  function yn(b) { return b ? '<span class="ok">yes</span>' : '<span class="bad">no</span>'; }
  function timeline(ops) {
    var T = txns(ops);
    return '<div class="tbl-wrap"><table class="tbl dense sched-grid"><thead><tr><th>#</th>' + T.map(function (t) { return "<th>T" + t + "</th>"; }).join("") + "</tr></thead><tbody>" +
      ops.map(function (o) { return "<tr><td class=\"muted\">" + (o.i + 1) + "</td>" + T.map(function (t) { return "<td>" + (o.t === t ? "<code>" + esc(o.op === "C" ? "commit" : o.op === "A" ? "abort" : o.op + "(" + o.x + ")") + "</code>" : "") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function precSVG(T, edges, cyc) {
    var n = T.length, R = n <= 2 ? 60 : 70 + 8 * n, cx = R + 40, cy = R + 30, pos = {};
    T.forEach(function (t, i) { var a = -Math.PI / 2 + 2 * Math.PI * i / n; pos[t] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; if (n === 2) pos[t] = [60 + 160 * i, 60]; });
    var W = n === 2 ? 280 : 2 * cx, H = n === 2 ? 120 : 2 * cy, r = 20;
    var inCyc = {}; if (cyc) for (var i = 0; i + 1 < cyc.length; i++) inCyc[cyc[i] + ">" + cyc[i + 1]] = 1;
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" style="max-width:' + Math.min(W, 520) + 'px" role="img" aria-label="precedence graph">';
    var has = {}; edges.forEach(function (e) { has[e[0] + ">" + e[1]] = 1; });
    edges.forEach(function (e) {
      var a = pos[e[0]], b = pos[e[1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / L, uy = dy / L, x1 = a[0] + ux * r, y1 = a[1] + uy * r, x2 = b[0] - ux * (r + 4), y2 = b[1] - uy * (r + 4);
      var cls = inCyc[e[0] + ">" + e[1]] ? "ln c5 thick" : "ln";
      var mk = inCyc[e[0] + ">" + e[1]] ? "url(#arr-c5)" : "url(#arr)";
      if (has[e[1] + ">" + e[0]]) { var ox = -uy * 12, oy = ux * 12; s += '<path class="' + cls + '" fill="none" d="M' + (x1 + ox) + "," + (y1 + oy) + " Q" + ((x1 + x2) / 2 + 2 * ox) + "," + ((y1 + y2) / 2 + 2 * oy) + " " + (x2 + ox) + "," + (y2 + oy) + '" marker-end="' + mk + '"/>'; }
      else s += '<line class="' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="' + mk + '"/>';
    });
    T.forEach(function (t) { s += '<circle class="box c1" cx="' + pos[t][0] + '" cy="' + pos[t][1] + '" r="' + r + '"/><text class="txt mid bold" x="' + pos[t][0] + '" y="' + (pos[t][1] + 5) + '">T' + t + "</text>"; });
    return s + "</svg>";
  }
  DB.register("sched-calc", function (host) {
    var src = host.textContent.trim(), show = (host.getAttribute("data-show") || "csr vsr rec").split(/\s+/);
    var body = U.shell(host, "Schedule analyser");
    body.innerHTML = '<textarea class="w-textarea s-src" rows="2" spellcheck="false">' + esc(src) + '</textarea><div class="w-row"><button class="btn sm run" type="button">▶ Analyse</button><span class="w-note" style="margin-left:8px">R1(A) W2(B) C1 A2 … (r1[x], w1(x), c1 also accepted)</span></div><div class="s-out w-out"></div>';
    function run() {
      var out = $(".s-out", body);
      try {
        var ops = parse($(".s-src", body).value); if (!ops.length) throw new Error("no operations found");
        var a = analyse(ops), A = function (t) { return "T" + t; }, h = timeline(ops);
        if (a.aborted.length) h += '<p class="small">Aborted transaction(s) ' + a.aborted.map(A).join(", ") + " are left out of the serializability tests (committed projection).</p>";
        if (show.indexOf("csr") >= 0) {
          h += '<div class="w-section"><h5>Conflict serializability</h5><div class="grid-2"><div>' + precSVG(a.committedT, a.graph.edges, a.cycle) + "</div><div><p class=\"small\">Conflicting pairs (" + a.conflicts.length + "): " + a.conflicts.map(function (p) { return "<code>" + esc(opText(p[0]) + " → " + opText(p[1])) + "</code>"; }).join(", ") + "</p>" +
            "<p>Edges: " + (a.graph.edges.length ? a.graph.edges.map(function (e) { return "T" + e[0] + "→T" + e[1]; }).join(", ") : "none") + "</p>" +
            "<p>Conflict serializable: " + yn(a.csr) + (a.cycle ? " — cycle " + a.cycle.map(A).join(" → ") : "") + "</p>" +
            (a.csr ? "<p>Equivalent serial order(s) (" + a.orders.length + (a.orders.length >= 200 ? "+" : "") + "): " + a.orders.slice(0, 12).map(function (o) { return o.map(A).join("→"); }).join(", ") + (a.orders.length > 12 ? ", …" : "") + "</p>" : "") + "</div></div></div>";
        }
        if (show.indexOf("vsr") >= 0) {
          h += '<div class="w-section"><h5>View serializability</h5><p>View serializable: ' + (a.vsr.skipped ? "not tested (more than 7 transactions)" : yn(a.vsr.ok) + (a.vsr.order ? " — view-equivalent to " + a.vsr.order.map(A).join("→") : "")) + "</p>" +
            "<p class=\"small\">Blind writes: " + (a.blind.length ? a.blind.map(function (o) { return "<code>" + esc(opText(o)) + "</code>"; }).join(", ") : "none") + (a.csr ? "" : a.vsr.ok ? " (VSR but not CSR always involves a blind write)" : "") + "</p></div>";
        }
        if (show.indexOf("rec") >= 0) {
          var r = a.rec;
          h += '<div class="w-section"><h5>Recoverability</h5>' + (r.missing.length ? '<p class="small">No commit/abort for ' + r.missing.map(A).join(", ") + ": treated as never committing.</p>" : "") +
            "<p class=\"small\">Reads-from: " + (r.rf.length ? r.rf.map(function (x) { return "T" + x.reader + " reads " + x.x + " from T" + x.writer; }).join("; ") : "none") + "</p><ul>" +
            "<li>Recoverable: " + yn(r.rec) + (r.why.rec.length ? " — " + esc(r.why.rec[0]) : "") + "</li>" +
            "<li>Cascadeless (ACA): " + yn(r.aca) + (r.why.aca.length ? " — " + esc(r.why.aca[0]) : "") + "</li>" +
            "<li>Strict: " + yn(r.strict) + (r.why.strict.length ? " — " + esc(r.why.strict[0]) : "") + "</li></ul></div>";
        }
        if (show.indexOf("2pl") >= 0) {
          var p = a.twopl;
          h += '<div class="w-section"><h5>Two-phase locking</h5><ul><li>Could be produced by basic 2PL: ' + yn(p.ok) + (p.ok ? "" : " — " + esc(p.why[0] || "")) + "</li>" +
            "<li>Strict 2PL (X locks held to commit): " + yn(p.strict) + (!p.strict && p.ok && p.sWhy.length ? " — " + esc(p.sWhy[0]) : "") + "</li>" +
            "<li>Rigorous 2PL (all locks held to commit): " + yn(p.rigorous) + (!p.rigorous && p.ok && p.rWhy.length ? " — " + esc(p.rWhy[0]) : "") + "</li></ul>" +
            (p.ok && p.lp ? '<p class="small">One valid choice of lock points: ' + a.committedT.map(function (t) { var v = p.lp[t]; return "T" + t + " just " + (v < 0 ? "before op 1" : "after op " + (Math.floor(v) + 1)); }).join(", ") + ". Lock-point order = equivalent serial order.</p>" : "") + "</div>";
        }
        out.innerHTML = h;
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    run();
  });
  DB.register("sched-count", function (host) {
    var src = host.textContent.trim();
    var body = U.shell(host, "Count and classify every interleaving");
    body.innerHTML = '<textarea class="w-textarea c-src" rows="' + Math.max(2, src.split("\n").length) + '" spellcheck="false">' + esc(src) + '</textarea><div class="w-row"><button class="btn sm run" type="button">▶ Enumerate</button> ' + U.field("show ", U.select("c-f", [["all", "all schedules"], ["csr", "conflict serializable"], ["ncsr", "not conflict serializable"], ["vnc", "view- but not conflict-serializable"], ["rec", "recoverable"], ["aca", "cascadeless"]], "ncsr")) + '</div><div class="c-out w-out"></div>';
    function run() {
      var out = $(".c-out", body);
      try {
        var L = parseTxnLines($(".c-src", body).value), r = count(L);
        if (r.tooMany) { out.innerHTML = "<p>Total interleavings: <b>" + r.total + "</b> (too many to list).</p>"; return; }
        var f = $(".c-f", body).value;
        var sel = r.list.filter(function (x) { return f === "all" || (f === "csr" && x.csr) || (f === "ncsr" && !x.csr) || (f === "vnc" && x.vsr && !x.csr) || (f === "rec" && x.rec) || (f === "aca" && x.aca); });
        out.innerHTML = '<div class="tbl-wrap"><table class="tbl dense"><tbody><tr><td>Total interleavings (n₁ + n₂ + …)! / (n₁! n₂! …)</td><td><b>' + r.total + "</b></td></tr><tr><td>Serial</td><td><b>" + r.serial + "</b></td></tr><tr><td>Conflict serializable (incl. serial)</td><td><b>" + r.csr + "</b></td></tr><tr><td>View serializable</td><td><b>" + r.vsr + "</b></td></tr>" +
          (r.hasEnd ? "<tr><td>Recoverable</td><td><b>" + r.rec + "</b></td></tr><tr><td>Cascadeless</td><td><b>" + r.aca + "</b></td></tr><tr><td>Strict</td><td><b>" + r.strict + "</b></td></tr>" : "<tr><td colspan=\"2\" class=\"small muted\">Add C (commit) to each transaction to count recoverable / cascadeless / strict schedules.</td></tr>") +
          "</tbody></table></div><p class=\"small\">Showing " + Math.min(sel.length, 300) + " of " + sel.length + ":</p><div class=\"code-out\">" + sel.slice(0, 300).map(function (x) { return esc(x.s) + (x.serial ? "   ← serial" : ""); }).join("\n") + "</div>";
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run); $(".c-f", body).addEventListener("change", run);
    run();
  });
  DB.register("ts-sim", function (host) {
    var src = host.textContent.trim(), rule = host.getAttribute("data-rule") || "basic", tsS = host.getAttribute("data-ts") || "";
    var body = U.shell(host, "Timestamp-ordering simulator");
    body.innerHTML = '<textarea class="w-textarea t-src" rows="2" spellcheck="false">' + esc(src) + '</textarea><div class="w-row">' + U.field("Rule ", U.select("t-r", [["basic", "basic timestamp ordering"], ["thomas", "Thomas write rule"]], rule)) + " " + U.field("Timestamps ", '<input type="text" class="t-ts" value="' + esc(tsS) + '" placeholder="T1=5 T2=10 (default TS(Ti) = i)" style="min-width:220px">') + ' <button class="btn sm run" type="button">▶ Run</button></div><div class="t-out w-out"></div>';
    function run() {
      var out = $(".t-out", body);
      try {
        var ops = parse($(".t-src", body).value), r = tsSim(ops, $(".t-r", body).value, $(".t-ts", body).value);
        out.innerHTML = "<p class=\"small\">Timestamps: " + Object.keys(r.ts).map(function (t) { return "TS(T" + t + ") = " + r.ts[t]; }).join(", ") + "</p>" +
          '<div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>#</th><th>Operation</th><th>Before</th><th>Outcome</th><th>Why</th></tr></thead><tbody>' +
          r.rows.map(function (x, i) { var cls = x.act === "rollback" ? "bad" : x.act === "ignore" ? "warn" : x.act === "skip" ? "muted" : "ok"; return "<tr><td>" + (i + 1) + "</td><td><code>" + esc(x.op) + "</code></td><td class=\"small\">" + esc(x.before || "") + '</td><td class="' + cls + '"><b>' + esc(x.act) + "</b></td><td class=\"small\">" + esc(x.note) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
          "<p>Rolled back: <b>" + (r.rolled.length ? r.rolled.map(function (t) { return "T" + t; }).join(", ") : "none") + "</b></p>";
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    run();
  });
  DB.register("dl-sim", function (host) {
    var src = host.textContent.trim(), scheme = host.getAttribute("data-scheme") || "both", tsS = host.getAttribute("data-ts") || "";
    var body = U.shell(host, "Deadlock prevention: wait-die vs wound-wait");
    body.innerHTML = '<textarea class="w-textarea d-src" rows="' + Math.min(10, src.split("\n").length + 1) + '" spellcheck="false">' + esc(src) + '</textarea><div class="w-row">' + U.field("Scheme ", U.select("d-s", [["both", "compare both"], ["wait-die", "wait-die"], ["wound-wait", "wound-wait"], ["none", "plain waiting (detect)"]], scheme)) + " " + U.field("Timestamps ", '<input type="text" class="d-ts" value="' + esc(tsS) + '" style="min-width:200px">') + ' <button class="btn sm run" type="button">▶ Run</button></div><div class="d-out w-out"></div>';
    function one(name, r) {
      return "<h5>" + esc(name) + "</h5>" + '<div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Request</th><th>Outcome</th><th>Why</th></tr></thead><tbody>' +
        r.rows.map(function (x) { var cls = /die|wound|abort/.test(x.act) ? "bad" : x.act === "wait" || x.act === "blocked" ? "warn" : "ok"; return "<tr><td><code>" + esc(x.req) + '</code></td><td class="' + cls + '"><b>' + esc(x.act) + "</b></td><td class=\"small\">" + esc(x.note) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        "<p class=\"small\">Aborted: " + (r.aborted.length ? r.aborted.map(function (t) { return "T" + t; }).join(", ") : "none") + " · wait-for edges at the end: " + (r.wfg.length ? r.wfg.map(function (e) { return "T" + e[0] + "→T" + e[1]; }).join(", ") : "none") + (r.deadlock ? ' · <span class="bad">deadlock: ' + r.deadlock.map(function (t) { return "T" + t; }).join(" → ") + "</span>" : "") + "</p>";
    }
    function run() {
      var out = $(".d-out", body);
      try {
        var lines = $(".d-src", body).value.split("\n"), s = $(".d-s", body).value, ts = $(".d-ts", body).value;
        var list = s === "both" ? ["wait-die", "wound-wait"] : [s];
        out.innerHTML = list.map(function (k) { return one(k === "none" ? "Plain waiting" : k, dlSim(lines, k, ts)); }).join("");
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    run();
  });
  DB.register("log-recover", function (host) {
    var src = host.textContent.trim();
    var body = U.shell(host, "Log-based recovery (immediate update, undo/redo)");
    body.innerHTML = '<textarea class="w-textarea l-src" rows="' + Math.min(14, src.split("\n").length + 1) + '" spellcheck="false">' + esc(src) + '</textarea><div class="w-row"><button class="btn sm run" type="button">▶ Recover</button></div><div class="l-out w-out"></div>';
    function run() {
      var out = $(".l-out", body);
      try {
        var r = recover($(".l-src", body).value.split("\n"));
        out.innerHTML = "<p>Last checkpoint: " + (r.checkpoint ? "active {" + r.checkpoint.map(function (t) { return "T" + t; }).join(", ") + "}" : "none") + "</p>" +
          "<ul><li><b>Undo list</b> (started, no commit/abort before the crash): " + (r.undo.length ? r.undo.map(function (t) { return "T" + t; }).join(", ") : "none") + "</li>" +
          "<li><b>Redo list</b> (committed after the checkpoint): " + (r.redo.length ? r.redo.map(function (t) { return "T" + t; }).join(", ") : "none") + "</li>" +
          "<li>Nothing to do: " + (r.ignored.length ? r.ignored.map(function (t) { return "T" + t; }).join(", ") : "none") + " (committed before the checkpoint, or already aborted)</li></ul>" +
          (r.actions.length ? '<div class="code-out">' + esc(r.actions.join("\n")) + "</div>" : "") +
          (Object.keys(r.values).length ? "<p>Values after recovery: " + Object.keys(r.values).map(function (x) { return x + " = " + r.values[x]; }).join(", ") + "</p>" : "");
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    run();
  });

  DB.validate["sched-calc"] = function (text) { return parse(text).length ? [] : ["no operations"]; };
  DB.validate["sched-count"] = function (text) { try { var L = parseTxnLines(text); return L.length ? [] : ["no transactions"]; } catch (e) { return [e.message]; } };
  DB.validate["ts-sim"] = function (text) { return parse(text).length ? [] : ["no operations"]; };
  DB.validate["dl-sim"] = function (text) { try { dlSim(text.split("\n"), "wait-die", ""); return []; } catch (e) { return [e.message]; } };
  DB.validate["log-recover"] = function (text) { try { recover(text.split("\n")); return []; } catch (e) { return [e.message]; } };
})();
