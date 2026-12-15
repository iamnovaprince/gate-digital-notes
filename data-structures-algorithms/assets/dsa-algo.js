/* =====================================================================
   GATE CSE · DSA notes — algorithm-design widgets (dsa-algo.js)
   ---------------------------------------------------------------------
     .dp-sim        DP tables: lcs editdist knap01 mcm coin-ways coin-min
                    lis subset rodcut obst (step fill + traceback)
     .greedy-sim    activity / jobseq / fracknap / optmerge
     .huffman-sim   Huffman tree, codes, average length
     .master-calc   extended master theorem
     .growth-plot   growth-rate comparison (log2-scale plot + table)
     .bsearch-sim   binary search variants with lo / mid / hi trace
   Pure functions: DSA.eng.algo (see BLUEPRINT.md).
   ===================================================================== */
(function () {
  "use strict";
  var DSA = window.DSA;
  var U = DSA.util, $ = U.$, $$ = U.$$, el = U.el, esc = U.esc, fmt = U.fmt, nums = U.nums, toks = U.toks;
  var INF = Infinity;

  function fail(msg) { var e = new Error(msg); e.user = true; throw e; }
  function errBox(msg) { return '<div class="w-err">' + esc(msg) + "</div>"; }
  function intList(s, what) {
    var a = toks(s).map(Number);
    if (!a.length) fail("Enter at least one number for " + what + ".");
    a.forEach(function (x) { if (!isFinite(x)) fail("“" + s + "” is not a list of numbers (" + what + ")."); });
    return a;
  }
  function rangeArr(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function grid2(r, c, v) { var g = []; for (var i = 0; i < r; i++) { var row = []; for (var j = 0; j < c; j++) row.push(v); g.push(row); } return g; }

  /* ================================================================
     PURE DP FUNCTIONS
     ================================================================ */
  function lcs(x, y) {
    x = String(x); y = String(y);
    var m = x.length, n = y.length, c = grid2(m + 1, n + 1, 0), b = grid2(m + 1, n + 1, "");
    for (var i = 1; i <= m; i++) for (var j = 1; j <= n; j++) {
      if (x[i - 1] === y[j - 1]) { c[i][j] = c[i - 1][j - 1] + 1; b[i][j] = "↖"; }
      else if (c[i - 1][j] >= c[i][j - 1]) { c[i][j] = c[i - 1][j]; b[i][j] = "↑"; }
      else { c[i][j] = c[i][j - 1]; b[i][j] = "←"; }
    }
    var path = [], s = "", i2 = m, j2 = n;
    while (i2 > 0 && j2 > 0) {
      path.push([i2, j2]);
      if (b[i2][j2] === "↖") { s = x[i2 - 1] + s; i2--; j2--; }
      else if (b[i2][j2] === "↑") i2--; else j2--;
    }
    return { len: c[m][n], table: c, arrows: b, path: path, str: s };
  }

  function editDist(x, y) {
    x = String(x); y = String(y);
    var m = x.length, n = y.length, d = grid2(m + 1, n + 1, 0);
    for (var i = 0; i <= m; i++) d[i][0] = i;
    for (var j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      var sub = d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1);
      d[i][j] = Math.min(sub, d[i - 1][j] + 1, d[i][j - 1] + 1);
    }
    var path = [], script = [];
    i = m; j = n;
    while (i > 0 || j > 0) {
      path.push([i, j]);
      if (i > 0 && j > 0 && x[i - 1] === y[j - 1] && d[i][j] === d[i - 1][j - 1]) { script.unshift("keep " + x[i - 1]); i--; j--; }
      else if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + 1) { script.unshift("replace " + x[i - 1] + " → " + y[j - 1]); i--; j--; }
      else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { script.unshift("delete " + x[i - 1]); i--; }
      else { script.unshift("insert " + y[j - 1]); j--; }
    }
    path.push([0, 0]);
    return { dist: d[m][n], table: d, path: path, script: script };
  }

  function knap01(W, items) {
    var n = items.length, K = grid2(n + 1, W + 1, 0);
    for (var i = 1; i <= n; i++) for (var w = 0; w <= W; w++) {
      K[i][w] = K[i - 1][w];
      var it = items[i - 1];
      if (it.w <= w && K[i - 1][w - it.w] + it.v > K[i][w]) K[i][w] = K[i - 1][w - it.w] + it.v;
    }
    var chosen = [], path = [], c = W;
    for (i = n; i >= 1; i--) {
      path.push([i, c]);
      if (K[i][c] !== K[i - 1][c]) { chosen.unshift(i); c -= items[i - 1].w; }
    }
    path.push([0, c]);
    return { best: K[n][W], table: K, chosen: chosen, path: path };
  }

  function mcm(p) {
    var n = p.length - 1;
    if (n < 1) fail("Give at least two dimensions (one matrix).");
    var m = grid2(n + 1, n + 1, 0), s = grid2(n + 1, n + 1, 0);
    for (var l = 2; l <= n; l++) for (var i = 1; i <= n - l + 1; i++) {
      var j = i + l - 1; m[i][j] = INF;
      for (var k = i; k < j; k++) {
        var q = m[i][k] + m[k + 1][j] + p[i - 1] * p[k] * p[j];
        if (q < m[i][j]) { m[i][j] = q; s[i][j] = k; }
      }
    }
    function par(i, j) { return i === j ? "A" + i : "(" + par(i, s[i][j]) + par(s[i][j] + 1, j) + ")"; }
    return { cost: m[1][n], m: m, s: s, paren: par(1, n), n: n };
  }

  function coinWays(coins, N) {
    var k = coins.length, T = grid2(k + 1, N + 1, 0);
    T[0][0] = 1;
    for (var i = 1; i <= k; i++) for (var v = 0; v <= N; v++)
      T[i][v] = T[i - 1][v] + (v >= coins[i - 1] ? T[i][v - coins[i - 1]] : 0);
    return { ways: T[k][N], table: T };
  }

  function coinMin(coins, N) {
    var k = coins.length, T = grid2(k + 1, N + 1, INF);
    T[0][0] = 0;
    for (var i = 1; i <= k; i++) for (var v = 0; v <= N; v++) {
      T[i][v] = T[i - 1][v];
      if (v >= coins[i - 1] && T[i][v - coins[i - 1]] + 1 < T[i][v]) T[i][v] = T[i][v - coins[i - 1]] + 1;
    }
    var used = [], path = [];
    if (T[k][N] < INF) {
      var r = k, c = N;
      while (c > 0 && r > 0) {
        path.push([r, c]);
        if (T[r][c] === T[r - 1][c]) r--;
        else { used.push(coins[r - 1]); c -= coins[r - 1]; }
      }
      path.push([r, c]);
    }
    return { min: T[k][N], table: T, used: used, path: path };
  }

  function lis(a) {
    var n = a.length, L = [], prev = [], best = 0, end = -1;
    for (var i = 0; i < n; i++) {
      L[i] = 1; prev[i] = -1;
      for (var j = 0; j < i; j++) if (a[j] < a[i] && L[j] + 1 > L[i]) { L[i] = L[j] + 1; prev[i] = j; }
      if (L[i] > best) { best = L[i]; end = i; }
    }
    var idx = [];
    for (var t = end; t >= 0; t = prev[t]) idx.unshift(t);
    return { len: best, L: L, prev: prev, idx: idx, seq: idx.map(function (q) { return a[q]; }) };
  }

  function subsetSum(a, S) {
    var n = a.length, T = grid2(n + 1, S + 1, false);
    T[0][0] = true;
    for (var i = 1; i <= n; i++) for (var s = 0; s <= S; s++)
      T[i][s] = T[i - 1][s] || (s >= a[i - 1] && T[i - 1][s - a[i - 1]]);
    var chosen = [], path = [];
    if (T[n][S]) {
      var c = S;
      for (i = n; i >= 1; i--) {
        path.push([i, c]);
        if (!T[i - 1][c]) { chosen.unshift(i); c -= a[i - 1]; }
      }
      path.push([0, c]);
    }
    return { possible: T[n][S], table: T, chosen: chosen, subset: chosen.map(function (i) { return a[i - 1]; }), path: path };
  }

  function rodCut(prices, N) {
    var r = [0], s = [0];
    for (var j = 1; j <= N; j++) {
      var q = -INF;
      for (var i = 1; i <= Math.min(j, prices.length); i++) if (prices[i - 1] + r[j - i] > q) { q = prices[i - 1] + r[j - i]; s[j] = i; }
      r[j] = q;
    }
    var cuts = [], n = N;
    while (n > 0) { cuts.push(s[n]); n -= s[n]; }
    return { best: r[N], r: r, s: s, cuts: cuts };
  }

  /* OBST with successful-search frequencies only: cost = Σ p_i · level_i (root at level 1) */
  function obst(p) {
    var n = p.length, e = grid2(n + 2, n + 2, 0), w = grid2(n + 2, n + 2, 0), root = grid2(n + 2, n + 2, 0);
    for (var l = 1; l <= n; l++) for (var i = 1; i <= n - l + 1; i++) {
      var j = i + l - 1;
      w[i][j] = w[i][j - 1] + p[j - 1];
      e[i][j] = INF;
      for (var r = i; r <= j; r++) {
        var t = e[i][r - 1] + e[r + 1][j] + w[i][j];
        if (t < e[i][j]) { e[i][j] = t; root[i][j] = r; }
      }
    }
    function tree(i, j) { if (i > j) return null; var r = root[i][j]; return { r: r, kids: [tree(i, r - 1), tree(r + 1, j)] }; }
    return { cost: n ? e[1][n] : 0, e: e, w: w, root: root, tree: tree(1, n), n: n };
  }

  /* ================================================================
     PURE GREEDY FUNCTIONS
     ================================================================ */
  function activity(list) {
    var order = list.map(function (a, i) { return { name: a.name, s: a.s, f: a.f, i: i }; });
    order.sort(function (a, b) { return a.f - b.f || a.s - b.s || a.i - b.i; });
    var last = -INF, selected = [];
    order.forEach(function (a) {
      a.lastBefore = last;
      a.sel = a.s >= last;
      if (a.sel) { last = a.f; selected.push(a.name); }
    });
    return { order: order, selected: selected, count: selected.length };
  }

  function jobSeq(jobs) {
    var order = jobs.map(function (j, i) { return { name: j.name, d: j.d, p: j.p, i: i }; });
    order.sort(function (a, b) { return b.p - a.p || a.i - b.i; });
    var D = Math.min(Math.max.apply(null, jobs.map(function (j) { return j.d; })), jobs.length);
    var slots = []; for (var t = 0; t < D; t++) slots.push(null);
    var profit = 0, steps = [];
    order.forEach(function (j) {
      var put = null;
      for (var k = Math.min(D, j.d); k >= 1; k--) if (!slots[k - 1]) { slots[k - 1] = j.name; put = k; break; }
      if (put) profit += j.p;
      steps.push({ job: j, slot: put, slots: slots.slice(), profit: profit });
    });
    return { order: order, slots: slots, profit: profit, steps: steps, D: D };
  }

  function fracKnap(W, items) {
    var order = items.map(function (it, i) { return { name: it.name, w: it.w, v: it.v, ratio: it.v / it.w, i: i }; });
    order.sort(function (a, b) { return b.ratio - a.ratio || a.i - b.i; });
    var cap = W, total = 0;
    order.forEach(function (it) {
      it.capBefore = cap;
      it.frac = cap <= 0 ? 0 : Math.min(1, cap / it.w);
      cap -= it.frac * it.w;
      total += it.frac * it.v;
      it.totalAfter = total;
    });
    return { order: order, total: total };
  }

  /* repeatedly merge the two smallest (ties: earlier-created first) */
  function mergeTwoSmallest(leaves, combine) {
    var pq = leaves.slice(), id = leaves.length, steps = [];
    function key(a, b) { return a.w - b.w || a.id - b.id; }
    while (pq.length > 1) {
      pq.sort(key);
      var before = pq.slice();
      var a = pq.shift(), b = pq.shift();
      var nd = combine(a, b, id++);
      pq.push(nd);
      steps.push({ queue: before, a: a, b: b, node: nd });
    }
    return { root: pq[0], steps: steps };
  }

  function optMerge(sizes) {
    var leaves = sizes.map(function (s, i) { return { w: s, id: i, kids: [], leaf: true }; });
    var cost = 0;
    var res = mergeTwoSmallest(leaves, function (a, b, id) { cost += a.w + b.w; return { w: a.w + b.w, id: id, kids: [a, b] }; });
    return { cost: cost, root: res.root, steps: res.steps };
  }

  function huffman(list) {
    if (!list.length) fail("Give at least one symbol:frequency pair.");
    var leaves = list.map(function (x, i) { return { w: x.f, id: i, sym: x.sym, kids: [], leaf: true }; });
    var res = list.length === 1 ? { root: leaves[0], steps: [] } :
      mergeTwoSmallest(leaves, function (a, b, id) { return { w: a.w + b.w, id: id, kids: [a, b] }; });
    var codes = {};
    (function walk(nd, code) {
      if (nd.leaf) { codes[nd.sym] = code || "0"; return; }
      walk(nd.kids[0], code + "0"); walk(nd.kids[1], code + "1");
    })(res.root, "");
    var tot = 0, sum = 0;
    var table = list.map(function (x) { var c = codes[x.sym]; tot += x.f * c.length; sum += x.f; return { sym: x.sym, f: x.f, code: c, len: c.length }; });
    var fixedLen = Math.max(1, Math.ceil(Math.log2(list.length)));
    return { root: res.root, steps: res.steps, codes: table, total: tot, sum: sum, avg: sum ? tot / sum : 0, fixedLen: fixedLen, fixed: fixedLen * sum };
  }

  /* ================================================================
     MASTER THEOREM (extended, f(n) = n^k log^p n)
     ================================================================ */
  var EPS = 1e-9;
  function isInt(x) { return Math.abs(x - Math.round(x)) < EPS; }
  function powParts(x, a, b, useLog) {
    if (Math.abs(x) < EPS) return null;
    if (isInt(x)) return Math.round(x) === 1 ? ["n", "n"] : ["n^" + Math.round(x), "n<sup>" + Math.round(x) + "</sup>"];
    if (useLog) return ["n^(log_" + fmt(b) + " " + fmt(a) + ")", "n<sup>log<sub>" + fmt(b) + "</sub>" + fmt(a) + "</sup>"];
    return ["n^" + fmt(x), "n<sup>" + fmt(x) + "</sup>"];
  }
  function logParts(q) {
    if (Math.abs(q) < EPS) return null;
    if (Math.abs(q - 1) < EPS) return ["log n", "log n"];
    return ["log^" + fmt(q) + " n", "log<sup>" + fmt(q) + "</sup> n"];
  }
  function theta(parts) {
    parts = parts.filter(Boolean);
    if (!parts.length) return ["Θ(1)", "Θ(1)"];
    return ["Θ(" + parts.map(function (x) { return x[0]; }).join(" ") + ")", "Θ(" + parts.map(function (x) { return x[1]; }).join(" ") + ")"];
  }
  function master(a, b, k, p) {
    a = +a; b = +b; k = +k; p = +(p || 0);
    var lines = [];
    if (!(a >= 1) || !(b > 1) || !isFinite(k) || !isFinite(p)) {
      return { applicable: false, lines: ["The master theorem needs a ≥ 1, b > 1 and f(n) = n^k log^p n with finite k, p."], result: "not applicable", html: "not applicable" };
    }
    var e = Math.log(a) / Math.log(b), useLog = !isInt(e);
    var eTxt = useLog ? "log_" + fmt(b) + " " + fmt(a) + " ≈ " + fmt(e) : fmt(Math.round(e));
    lines.push("log_b a = log_" + fmt(b) + " " + fmt(a) + " = " + (useLog ? "≈ " + fmt(e) : fmt(Math.round(e))) + ";  f(n) = n^" + fmt(k) + (p ? " log^" + fmt(p) + " n" : "") + ".");
    var r, cs;
    if (k < e - EPS) {
      cs = 1;
      lines.push("k = " + fmt(k) + " < log_b a = " + eTxt + " → Case 1: the leaves dominate.");
      r = theta([powParts(e, a, b, useLog)]);
    } else if (Math.abs(k - e) < EPS) {
      cs = 2;
      lines.push("k = log_b a = " + eTxt + " → Case 2 (every level costs about the same).");
      if (p > -1 + EPS) { lines.push("p = " + fmt(p) + " > −1 → multiply by log^(p+1) n."); r = theta([powParts(e, a, b, useLog), logParts(p + 1)]); }
      else if (Math.abs(p + 1) < EPS) { lines.push("p = −1 → extra factor log log n."); r = theta([powParts(e, a, b, useLog), ["log log n", "log log n"]]); }
      else { lines.push("p = " + fmt(p) + " < −1 → no extra factor."); r = theta([powParts(e, a, b, useLog)]); }
    } else {
      cs = 3;
      lines.push("k = " + fmt(k) + " > log_b a = " + eTxt + " → Case 3: the root (f(n)) dominates; regularity a·f(n/b) ≤ c·f(n) holds for polynomial f.");
      if (p >= -EPS) r = theta([powParts(k, a, b, false), logParts(p)]);
      else { lines.push("p = " + fmt(p) + " < 0 → Θ(n^k)."); r = theta([powParts(k, a, b, false)]); }
    }
    lines.push("T(n) = " + r[0]);
    return { applicable: true, e: e, caseNo: cs, lines: lines, result: r[0], html: r[1] };
  }

  /* ================================================================
     BINARY SEARCH
     ================================================================ */
  function bsearch(a, key, variant) {
    variant = variant || "classic";
    var lo = 0, hi = a.length - 1, res = variant === "lower" ? a.length : -1, steps = [], comps = 0;
    while (lo <= hi) {
      var mid = Math.floor((lo + hi) / 2), v = a[mid], st = { lo: lo, hi: hi, mid: mid, val: v };
      comps++;
      if (variant === "lower") {
        if (v >= key) { st.cmp = v + " ≥ " + key; res = mid; st.act = "ans = " + mid + ", hi = mid − 1"; hi = mid - 1; }
        else { st.cmp = v + " < " + key; st.act = "lo = mid + 1"; lo = mid + 1; }
      } else if (v === key) {
        st.cmp = v + " = " + key;
        if (variant === "classic") { st.act = "found at " + mid; res = mid; steps.push(st); break; }
        res = mid;
        if (variant === "first") { st.act = "ans = " + mid + ", hi = mid − 1 (look left)"; hi = mid - 1; }
        else { st.act = "ans = " + mid + ", lo = mid + 1 (look right)"; lo = mid + 1; }
      } else if (v < key) { st.cmp = v + " < " + key; st.act = "lo = mid + 1"; lo = mid + 1; }
      else { st.cmp = v + " > " + key; st.act = "hi = mid − 1"; hi = mid - 1; }
      steps.push(st);
    }
    return { index: res, steps: steps, comps: comps, endLo: lo, endHi: hi };
  }

  /* ================================================================
     GROWTH-PLOT EXPRESSION COMPILER
     ================================================================ */
  function fact(x) { x = Math.round(x); if (x < 0) return NaN; if (x > 170) return INF; var r = 1; for (var i = 2; i <= x; i++) r *= i; return r; }
  var FUNCS = { log2: Math.log2, lg: Math.log2, log: Math.log2, ln: Math.log, sqrt: Math.sqrt, fact: fact, exp: Math.exp };
  function compile(src) {
    var t = [], re = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(\*\*|[-+*\/^()!]))/y, m, pos = 0;
    src = String(src).trim();
    while (pos < src.length) {
      re.lastIndex = pos; m = re.exec(src);
      if (!m || m.index !== pos) fail("Cannot read “" + src.slice(pos) + "” in " + src);
      if (m[1]) t.push({ k: "num", v: parseFloat(m[1]) });
      else if (m[2]) t.push({ k: "id", v: m[2] });
      else t.push({ k: "op", v: m[3] === "**" ? "^" : m[3] });
      pos = re.lastIndex;
      while (pos < src.length && /\s/.test(src[pos])) pos++;
    }
    var i = 0;
    function peek() { return t[i]; }
    function isOp(v) { return t[i] && t[i].k === "op" && t[i].v === v; }
    function startsAtom() { var x = t[i]; return x && (x.k === "num" || x.k === "id" || (x.k === "op" && x.v === "(")); }
    function expr() {
      var f = term();
      while (isOp("+") || isOp("-")) { var o = t[i++].v, g = term(), a = f; f = o === "+" ? function (n) { return a(n) + g(n); } : function (n) { return a(n) - g(n); }; }
      return f;
    }
    function term() {
      var f = unary();
      for (;;) {
        if (isOp("*") || isOp("/")) { var o = t[i++].v, g = unary(), a = f; f = o === "*" ? mul(a, g) : function (n) { return a(n) / g(n); }; }
        else if (startsAtom()) { var g2 = unary(); f = mul(f, g2); }
        else break;
      }
      return f;
    }
    function mul(a, g) { return function (n) { return a(n) * g(n); }; }
    function unary() { if (isOp("-")) { i++; var f = unary(); return function (n) { return -f(n); }; } return power(); }
    function power() {
      var b = postfix();
      if (isOp("^")) { i++; var e = unary(); return function (n) { return Math.pow(b(n), e(n)); }; }
      return b;
    }
    function postfix() { var f = atom(); while (isOp("!")) { i++; f = (function (g) { return function (n) { return fact(g(n)); }; })(f); } return f; }
    function atom() {
      var x = peek(); if (!x) fail("Unexpected end of " + src);
      i++;
      if (x.k === "num") return function () { return x.v; };
      if (x.k === "op" && x.v === "(") { var f = expr(); if (!isOp(")")) fail("Missing ) in " + src); i++; return f; }
      if (x.k === "id") {
        if (x.v === "n") return function (n) { return n; };
        if (x.v === "e") return function () { return Math.E; };
        var fn = FUNCS[x.v]; if (!fn) fail("Unknown name “" + x.v + "” in " + src);
        if (!isOp("(")) fail(x.v + " needs parentheses, e.g. " + x.v + "(n)");
        i++; var g = expr(); if (!isOp(")")) fail("Missing ) in " + src); i++;
        return function (n) { return fn(g(n)); };
      }
      fail("Unexpected “" + x.v + "” in " + src);
    }
    var f = expr();
    if (i < t.length) fail("Unexpected “" + t[i].v + "” in " + src);
    return f;
  }

  DSA.eng.algo = {
    lcs: lcs, editDist: editDist, knap01: knap01, mcm: mcm, coinWays: coinWays, coinMin: coinMin, lis: lis,
    subsetSum: subsetSum, rodCut: rodCut, obst: obst, activity: activity, jobSeq: jobSeq, fracKnap: fracKnap,
    optMerge: optMerge, huffman: huffman, master: master, bsearch: bsearch, compile: compile
  };

  /* ================================================================
     DP WIDGET
     A spec: { grids: [{ title, rows:[lbl], cols:[lbl], val(r,c) → string|null }],
               fixed(r,c), steps: [[ [r,c], … ]], path: [[r,c]], ans: [r,c],
               explain(r,c) → html, answer: html, solution: html, extra: html }
     ================================================================ */
  var PROBS = [["lcs", "LCS"], ["editdist", "Edit distance"], ["knap01", "0/1 knapsack"], ["mcm", "Matrix-chain multiplication"],
    ["coin-ways", "Coin change: number of ways"], ["coin-min", "Coin change: minimum coins"], ["lis", "Longest increasing subsequence"],
    ["subset", "Subset sum"], ["rodcut", "Rod cutting"], ["obst", "Optimal BST"]];
  var FIELDS = {
    "lcs": [["x", "X", "ABCBDAB"], ["y", "Y", "BDCABA"]],
    "editdist": [["x", "from", "kitten"], ["y", "to", "sitting"]],
    "knap01": [["w", "W", "5"], ["items", "items w:v", "2:3 3:4 4:5 5:6"]],
    "mcm": [["dims", "dimensions p₀…pₙ", "10 20 30 40 30"]],
    "coin-ways": [["coins", "coins", "1 2 5"], ["n", "amount", "11"]],
    "coin-min": [["coins", "coins", "1 3 4"], ["n", "amount", "6"]],
    "lis": [["arr", "array", "10 9 2 5 3 7 101 18"]],
    "subset": [["arr", "set", "3 34 4 12 5 2"], ["sum", "target", "9"]],
    "rodcut": [["prices", "prices p₁…", "1 5 8 9 10 17 17 20"], ["n", "length n", "8"]],
    "obst": [["keys", "keys", "10 20 30 40"], ["p", "frequencies", "4 2 6 3"]]
  };
  function cap(x, max, what) { if (x > max) fail(what + " is limited to " + max + " in this widget (keeps the table readable)."); }
  function needInt(x, what) { if (!isFinite(x) || x < 0 || !isInt(x)) fail(what + " must be a non-negative integer."); return Math.round(x); }

  function cellKey(r, c) { return r + "," + c; }
  var BUILD = {
    "lcs": function (v) {
      var x = String(v.x).trim(), y = String(v.y).trim();
      cap(x.length, 20, "Length of X"); cap(y.length, 20, "Length of Y");
      var R = lcs(x, y), steps = [];
      for (var i = 1; i <= x.length; i++) for (var j = 1; j <= y.length; j++) steps.push([[i, j]]);
      return {
        grids: [{ title: "c[i][j] = LCS length of X[1..i], Y[1..j] (arrows: CLRS b-table)",
          rows: ["∅"].concat(x.split("").map(function (ch, i) { return (i + 1) + " " + ch; })),
          cols: ["∅"].concat(y.split("").map(function (ch, j) { return (j + 1) + " " + ch; })),
          val: function (r, c) { return (R.arrows[r][c] ? '<span class="arrow-dp">' + R.arrows[r][c] + "</span>" : "") + R.table[r][c]; } }],
        fixed: function (r, c) { return r === 0 || c === 0; }, steps: steps, path: R.path, ans: [x.length, y.length],
        explain: function (r, c) {
          if (x[r - 1] === y[c - 1]) return "x<sub>" + r + "</sub> = y<sub>" + c + "</sub> = " + esc(x[r - 1]) + " → c[" + r + "][" + c + "] = c[" + (r - 1) + "][" + (c - 1) + "] + 1 = " + R.table[r][c];
          return "x<sub>" + r + "</sub> = " + esc(x[r - 1]) + " ≠ y<sub>" + c + "</sub> = " + esc(y[c - 1]) + " → max(c[" + (r - 1) + "][" + c + "] = " + R.table[r - 1][c] + ", c[" + r + "][" + (c - 1) + "] = " + R.table[r][c - 1] + ") = " + R.table[r][c] + (R.arrows[r][c] === "↑" ? " (tie or up larger → ↑)" : "");
        },
        answer: "LCS length = <b>" + R.len + "</b>",
        solution: "One LCS (traceback prefers ↑ on ties): <b>" + (esc(R.str) || "(empty)") + "</b>"
      };
    },
    "editdist": function (v) {
      var x = String(v.x).trim(), y = String(v.y).trim();
      cap(x.length, 18, "Length of the source"); cap(y.length, 18, "Length of the target");
      var R = editDist(x, y), steps = [];
      for (var i = 1; i <= x.length; i++) for (var j = 1; j <= y.length; j++) steps.push([[i, j]]);
      return {
        grids: [{ title: "d[i][j] = edit distance between X[1..i] and Y[1..j] (insert / delete / replace cost 1)",
          rows: ["∅"].concat(x.split("").map(function (ch, i) { return (i + 1) + " " + ch; })),
          cols: ["∅"].concat(y.split("").map(function (ch, j) { return (j + 1) + " " + ch; })),
          val: function (r, c) { return String(R.table[r][c]); } }],
        fixed: function (r, c) { return r === 0 || c === 0; }, steps: steps, path: R.path, ans: [x.length, y.length],
        explain: function (r, c) {
          var d = R.table, same = x[r - 1] === y[c - 1];
          return "min( replace/keep d[" + (r - 1) + "][" + (c - 1) + "] + " + (same ? 0 : 1) + " = " + (d[r - 1][c - 1] + (same ? 0 : 1)) +
            ", delete d[" + (r - 1) + "][" + c + "] + 1 = " + (d[r - 1][c] + 1) + ", insert d[" + r + "][" + (c - 1) + "] + 1 = " + (d[r][c - 1] + 1) + " ) = " + d[r][c];
        },
        answer: "Edit distance = <b>" + R.dist + "</b>",
        solution: "Edit script: " + R.script.map(function (s) { return s.indexOf("keep") === 0 ? '<span class="muted">' + esc(s) + "</span>" : "<b>" + esc(s) + "</b>"; }).join(" · ")
      };
    },
    "knap01": function (v) {
      var W = needInt(+v.w, "W"); cap(W, 60, "W");
      var items = toks(v.items).map(function (t, i) {
        var m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(t); if (!m) fail("Items must look like weight:value, e.g. 2:3 (got “" + t + "”).");
        return { w: +m[1], v: +m[2], name: "I" + (i + 1) };
      });
      if (!items.length) fail("Give at least one item.");
      cap(items.length, 12, "Number of items");
      var R = knap01(W, items), steps = [];
      for (var i = 1; i <= items.length; i++) for (var w = 0; w <= W; w++) steps.push([[i, w]]);
      return {
        grids: [{ title: "K[i][w] = best value using items 1..i with capacity w",
          rows: ["0"].concat(items.map(function (it, i) { return (i + 1) + " (" + it.w + ", " + it.v + ")"; })),
          cols: rangeArr(W + 1).map(String),
          val: function (r, c) { return fmt(R.table[r][c]); } }],
        fixed: function (r) { return r === 0; }, steps: steps, path: R.path, ans: [items.length, W],
        explain: function (r, c) {
          var it = items[r - 1], K = R.table;
          if (it.w > c) return "item " + r + " (w = " + it.w + ") does not fit in " + c + " → K[" + r + "][" + c + "] = K[" + (r - 1) + "][" + c + "] = " + fmt(K[r][c]);
          return "max( skip: K[" + (r - 1) + "][" + c + "] = " + fmt(K[r - 1][c]) + ", take: K[" + (r - 1) + "][" + (c - it.w) + "] + " + fmt(it.v) + " = " + fmt(K[r - 1][c - it.w] + it.v) + " ) = " + fmt(K[r][c]);
        },
        answer: "Maximum value = <b>" + fmt(R.best) + "</b>",
        solution: "Items taken: <b>" + (R.chosen.length ? R.chosen.map(function (i) { return "item " + i + " (w " + items[i - 1].w + ", v " + fmt(items[i - 1].v) + ")"; }).join(", ") : "none") +
          "</b>; weight used " + R.chosen.reduce(function (s, i) { return s + items[i - 1].w; }, 0) + " of " + W + ". (Traceback: K[i][w] ≠ K[i−1][w] ⇒ item i taken.)"
      };
    },
    "mcm": function (v) {
      var p = intList(v.dims, "dimensions");
      if (p.length < 2) fail("Give at least two dimensions.");
      cap(p.length - 1, 10, "Number of matrices");
      var R = mcm(p), n = R.n, steps = [];
      for (var l = 2; l <= n; l++) for (var i = 1; i <= n - l + 1; i++) steps.push([[i, i + l - 1]]);
      var lbl = rangeArr(n).map(function (i) { return String(i + 1); });
      var pathSet = [];
      (function mark(i, j) { if (i >= j) return; pathSet.push([i, j]); mark(i, R.s[i][j]); mark(R.s[i][j] + 1, j); })(1, n);
      return {
        grids: [
          { title: "m[i][j] = minimum scalar multiplications for A" + "<sub>i</sub>…A<sub>j</sub>", rows: lbl, cols: lbl,
            val: function (r, c) { return c < r ? null : fmt(R.m[r + 1][c + 1]); } },
          { title: "s[i][j] = best split k", rows: lbl, cols: lbl,
            val: function (r, c) { return c < r ? null : c === r ? "" : String(R.s[r + 1][c + 1]); } }
        ],
        offset: 1,
        fixed: function (r, c) { return r === c; }, steps: steps.map(function (s) { return [[s[0][0] - 1, s[0][1] - 1]]; }),
        path: pathSet.map(function (q) { return [q[0] - 1, q[1] - 1]; }), ans: [0, n - 1],
        explain: function (r, c) {
          var i = r + 1, j = c + 1, parts = [];
          for (var k = i; k < j; k++) parts.push("k=" + k + ": " + fmt(R.m[i][k]) + " + " + fmt(R.m[k + 1][j]) + " + " + p[i - 1] + "·" + p[k] + "·" + p[j] + " = " + fmt(R.m[i][k] + R.m[k + 1][j] + p[i - 1] * p[k] * p[j]));
          return "m[" + i + "][" + j + "] = min{ " + parts.join(";  ") + " } = " + fmt(R.m[i][j]) + " (k = " + R.s[i][j] + ")";
        },
        answer: "Minimum cost m[1][" + n + "] = <b>" + fmt(R.cost) + "</b> scalar multiplications",
        solution: "Optimal parenthesisation: <b>" + R.paren + "</b>. Matrices: " + rangeArr(n).map(function (i) { return "A" + (i + 1) + " " + p[i] + "×" + p[i + 1]; }).join(", ")
      };
    },
    "coin-ways": function (v) {
      var coins = intList(v.coins, "coins"), N = needInt(+v.n, "Amount"); cap(N, 60, "Amount");
      coins.forEach(function (c) { if (!(c > 0) || !isInt(c)) fail("Coins must be positive integers."); });
      var R = coinWays(coins, N), steps = [];
      for (var i = 1; i <= coins.length; i++) for (var a = 0; a <= N; a++) steps.push([[i, a]]);
      return {
        grids: [{ title: "W[i][v] = number of ways to make v using the first i coin types (order does not matter)",
          rows: ["∅"].concat(coins.map(function (c) { return "+" + c; })), cols: rangeArr(N + 1).map(String),
          val: function (r, c) { return String(R.table[r][c]); } }],
        fixed: function (r) { return r === 0; }, steps: steps, path: [], ans: [coins.length, N],
        explain: function (r, c) {
          var co = coins[r - 1], T = R.table;
          return "W[" + r + "][" + c + "] = W[" + (r - 1) + "][" + c + "] (" + T[r - 1][c] + ", no coin " + co + ")" + (c >= co ? " + W[" + r + "][" + (c - co) + "] (" + T[r][c - co] + ", use one more " + co + ")" : "") + " = " + T[r][c];
        },
        answer: "Number of ways to make " + N + " = <b>" + R.ways + "</b>",
        solution: "Coins are unlimited; combinations are counted, not orderings."
      };
    },
    "coin-min": function (v) {
      var coins = intList(v.coins, "coins"), N = needInt(+v.n, "Amount"); cap(N, 60, "Amount");
      coins.forEach(function (c) { if (!(c > 0) || !isInt(c)) fail("Coins must be positive integers."); });
      var R = coinMin(coins, N), steps = [];
      for (var i = 1; i <= coins.length; i++) for (var a = 0; a <= N; a++) steps.push([[i, a]]);
      return {
        grids: [{ title: "M[i][v] = fewest coins to make v using the first i coin types (∞ = impossible)",
          rows: ["∅"].concat(coins.map(function (c) { return "+" + c; })), cols: rangeArr(N + 1).map(String),
          val: function (r, c) { return fmt(R.table[r][c]); } }],
        fixed: function (r) { return r === 0; }, steps: steps, path: R.path, ans: [coins.length, N],
        explain: function (r, c) {
          var co = coins[r - 1], T = R.table;
          return "M[" + r + "][" + c + "] = min( M[" + (r - 1) + "][" + c + "] = " + fmt(T[r - 1][c]) + (c >= co ? ", M[" + r + "][" + (c - co) + "] + 1 = " + fmt(T[r][c - co] + 1) : "") + " ) = " + fmt(T[r][c]);
        },
        answer: R.min === INF ? "Amount " + N + " <b>cannot</b> be made" : "Minimum coins for " + N + " = <b>" + R.min + "</b>",
        solution: R.min === INF ? "" : "Coins used: <b>" + R.used.join(" + ") + "</b>" + (N ? "" : " (nothing)")
      };
    },
    "lis": function (v) {
      var a = intList(v.arr, "array"); cap(a.length, 20, "Array length");
      var R = lis(a), steps = [];
      for (var i = 0; i < a.length; i++) steps.push([[1, i], [2, i]]);
      return {
        grids: [{ title: "L[i] = length of the longest increasing subsequence ending at a[i]; prev = index before it",
          rows: ["a[i]", "L[i]", "prev"], cols: rangeArr(a.length).map(String),
          val: function (r, c) { return r === 0 ? fmt(a[c]) : r === 1 ? String(R.L[c]) : (R.prev[c] < 0 ? "−" : String(R.prev[c])); } }],
        fixed: function (r) { return r === 0; }, steps: steps, path: R.idx.map(function (i) { return [1, i]; }).concat(R.idx.map(function (i) { return [0, i]; })),
        ans: [1, R.idx[R.idx.length - 1]],
        explain: function (r, c) {
          var cands = [];
          for (var j = 0; j < c; j++) if (a[j] < a[c]) cands.push("L[" + j + "]=" + R.L[j]);
          return "L[" + c + "] = 1 + max over j < " + c + " with a[j] < " + fmt(a[c]) + (cands.length ? " { " + cands.join(", ") + " }" : " (none)") + " = " + R.L[c];
        },
        answer: "LIS length = <b>" + R.len + "</b>",
        solution: "One LIS: <b>" + R.seq.map(fmt).join(", ") + "</b> (indices " + R.idx.join(", ") + "). O(n²) as shown; patience sorting gives O(n log n)."
      };
    },
    "subset": function (v) {
      var a = intList(v.arr, "set"), S = needInt(+v.sum, "Target"); cap(S, 60, "Target"); cap(a.length, 12, "Set size");
      a.forEach(function (x) { if (!(x >= 0) || !isInt(x)) fail("Elements must be non-negative integers."); });
      var R = subsetSum(a, S), steps = [];
      for (var i = 1; i <= a.length; i++) for (var s = 0; s <= S; s++) steps.push([[i, s]]);
      return {
        grids: [{ title: "T[i][s] = can some subset of the first i elements sum to s?",
          rows: ["∅"].concat(a.map(function (x, i) { return (i + 1) + " (" + x + ")"; })), cols: rangeArr(S + 1).map(String),
          val: function (r, c) { return R.table[r][c] ? "T" : "F"; } }],
        fixed: function (r) { return r === 0; }, steps: steps, path: R.path, ans: [a.length, S],
        explain: function (r, c) {
          var x = a[r - 1], T = R.table;
          return "T[" + r + "][" + c + "] = T[" + (r - 1) + "][" + c + "] (" + (T[r - 1][c] ? "T" : "F") + ")" + (c >= x ? " OR T[" + (r - 1) + "][" + (c - x) + "] (" + (T[r - 1][c - x] ? "T" : "F") + ")" : "") + " = " + (T[r][c] ? "T" : "F");
        },
        answer: "Sum " + S + " is <b>" + (R.possible ? "possible" : "not possible") + "</b>",
        solution: R.possible ? "Subset: <b>{" + R.subset.join(", ") + "}</b>" : ""
      };
    },
    "rodcut": function (v) {
      var pr = intList(v.prices, "prices"), N = needInt(+v.n, "n"); cap(N, 20, "n");
      if (N > pr.length) fail("Give a price for every length 1…" + N + " (only " + pr.length + " given).");
      var R = rodCut(pr, N), steps = [];
      for (var j = 1; j <= N; j++) steps.push([[1, j], [2, j]]);
      var path = [], rem = N;
      while (rem > 0) { path.push([1, rem]); rem -= R.s[rem]; }
      return {
        grids: [{ title: "r[j] = best revenue for a rod of length j; s[j] = size of the first piece",
          rows: ["p[j]", "r[j]", "s[j]"], cols: rangeArr(N + 1).map(String),
          val: function (r, c) { return r === 0 ? (c === 0 ? "−" : fmt(pr[c - 1])) : r === 1 ? fmt(R.r[c]) : (c === 0 ? "−" : String(R.s[c])); } }],
        fixed: function (r, c) { return r === 0 || c === 0; }, steps: steps, path: path, ans: [1, N],
        explain: function (r, c) {
          var parts = [];
          for (var i = 1; i <= c; i++) parts.push("p" + i + "+r" + (c - i) + "=" + fmt(pr[i - 1] + R.r[c - i]));
          return "r[" + c + "] = max{ " + parts.join(", ") + " } = " + fmt(R.r[c]);
        },
        answer: "Best revenue r[" + N + "] = <b>" + fmt(R.best) + "</b>",
        solution: "Cut into pieces: <b>" + R.cuts.join(" + ") + "</b>"
      };
    },
    "obst": function (v) {
      var keys = toks(v.keys), p = intList(v.p, "frequencies");
      if (keys.length !== p.length) fail("Give one frequency per key (" + keys.length + " keys, " + p.length + " frequencies).");
      cap(keys.length, 9, "Number of keys");
      var R = obst(p), n = R.n, steps = [];
      for (var l = 1; l <= n; l++) for (var i = 1; i <= n - l + 1; i++) steps.push([[i - 1, i + l - 2]]);
      var lbl = keys.map(function (k, i) { return (i + 1) + " " + k; });
      function toNode(t, d) { return t ? { label: keys[t.r - 1], sub: "p=" + p[t.r - 1], kids: [toNode(t.kids[0], d + 1), toNode(t.kids[1], d + 1)] } : null; }
      var pathSet = [];
      (function mark(i, j) { if (i > j) return; pathSet.push([i - 1, j - 1]); var r = R.root[i][j]; mark(i, r - 1); mark(r + 1, j); })(1, n);
      return {
        grids: [
          { title: "e[i][j] = minimum cost Σ p·level for keys i…j (root level 1)", rows: lbl, cols: lbl,
            val: function (r, c) { return c < r ? null : fmt(R.e[r + 1][c + 1]); } },
          { title: "root[i][j]", rows: lbl, cols: lbl, val: function (r, c) { return c < r ? null : keys[R.root[r + 1][c + 1] - 1]; } }
        ],
        fixed: function () { return false; }, steps: steps, path: pathSet, ans: [0, n - 1],
        explain: function (r, c) {
          var i = r + 1, j = c + 1, parts = [];
          for (var k = i; k <= j; k++) parts.push("root " + keys[k - 1] + ": " + fmt(R.e[i][k - 1]) + " + " + fmt(R.e[k + 1][j]) + " + w=" + fmt(R.w[i][j]) + " = " + fmt(R.e[i][k - 1] + R.e[k + 1][j] + R.w[i][j]));
          return "e[" + i + "][" + j + "] = min{ " + parts.join(";  ") + " } = " + fmt(R.e[i][j]);
        },
        answer: "Minimum cost e[1][" + n + "] = <b>" + fmt(R.cost) + "</b>" + (p.reduce(function (s, x) { return s + x; }, 0) ? " (average comparisons " + fmt(R.cost / p.reduce(function (s, x) { return s + x; }, 0)) + ")" : ""),
        solution: "Optimal tree (root[i][j] traceback):",
        extra: DSA.treeSVG(toNode(R.tree, 1), { binary: true, title: "optimal BST" })
      };
    }
  };

  function renderGrids(spec, frame, total, container, note) {
    var last = frame === total - 1, filled = {}, curSet = {}, pathSet = {};
    var nSteps = spec.groups.length;
    var upto = Math.min(frame, nSteps);
    for (var s = 0; s < upto; s++) spec.groups[s].forEach(function (q) { filled[cellKey(q[0], q[1])] = 1; });
    if (!last && frame > 0 && frame <= nSteps) spec.groups[frame - 1].forEach(function (q) { curSet[cellKey(q[0], q[1])] = 1; });
    if (last) (spec.path || []).forEach(function (q) { pathSet[cellKey(q[0], q[1])] = 1; });
    var html = "";
    spec.grids.forEach(function (g) {
      html += '<div class="w-note" style="margin-top:8px">' + g.title + '</div><div class="dp-wrap"><table class="dp"><thead><tr><th></th>' +
        g.cols.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "</tr></thead><tbody>";
      g.rows.forEach(function (rl, r) {
        html += "<tr><th>" + esc(rl) + "</th>";
        g.cols.forEach(function (cl, c) {
          var v = g.val(r, c), k = cellKey(r, c);
          if (v == null) { html += '<td class="dim"></td>'; return; }
          var shown = spec.fixed(r, c) || filled[k] || last;
          var cls = [];
          if (curSet[k]) cls.push("cur");
          if (pathSet[k]) cls.push("path");
          if (last && spec.ans && spec.ans[0] === r && spec.ans[1] === c) cls.push("ans");
          if (!shown) cls.push("dim");
          html += '<td class="' + cls.join(" ") + '">' + (shown ? v : "·") + "</td>";
        });
        html += "</tr>";
      });
      html += "</tbody></table></div>";
    });
    container.innerHTML = html;
    if (last) note.innerHTML = "Table complete. Highlighted cells: traceback / optimal choices" + (spec.path && spec.path.length ? "" : " (none for this problem)") + "; green = answer cell.";
    else if (frame === 0) note.innerHTML = "Base cases filled. Press ▶ to fill the table in computation order.";
    else {
      var g = spec.groups[frame - 1];
      note.innerHTML = g.length <= 2 && spec.explain ? spec.explain(g[0][0], g[0][1]) : "Filled " + (g.length) + " cells (one row per step for large tables).";
    }
  }

  function setupDp(host) {
    var start = host.getAttribute("data-problem") || "lcs";
    if (!FIELDS[start]) start = "lcs";
    var lock = host.hasAttribute("data-lock");
    var vals = {};
    Object.keys(FIELDS).forEach(function (pk) {
      vals[pk] = {};
      FIELDS[pk].forEach(function (f) { vals[pk][f[0]] = f[2]; });
    });
    FIELDS[start].forEach(function (f) { var a = host.getAttribute("data-" + f[0]); if (a != null) vals[start][f[0]] = a; });
    var body = U.shell(host, "Dynamic programming table");
    body.innerHTML = '<div class="w-row">' + (lock ? "" : U.field("Problem ", U.select("dp-prob", PROBS, start))) +
      '<span class="dp-fields w-row" style="margin:0"></span><button class="btn sm dp-run" type="button">Run</button></div><div class="dp-out"></div>';
    var prob = start, fieldsEl = $(".dp-fields", body), out = $(".dp-out", body);
    function drawFields() {
      fieldsEl.innerHTML = FIELDS[prob].map(function (f) {
        var long = f[0] === "items" || f[0] === "dims" || f[0] === "arr" || f[0] === "prices" || f[0] === "coins" || f[0] === "keys" || f[0] === "p";
        return U.field(f[1] + " ", '<input type="text" data-f="' + f[0] + '" value="' + esc(vals[prob][f[0]]) + '" size="' + (long ? 22 : f[0] === "x" || f[0] === "y" ? 12 : 5) + '">');
      }).join(" ");
    }
    function run() {
      $$("input[data-f]", fieldsEl).forEach(function (i) { vals[prob][i.getAttribute("data-f")] = i.value; });
      out.innerHTML = "";
      var spec;
      try { spec = BUILD[prob](vals[prob]); }
      catch (e) { out.innerHTML = errBox(e.user ? e.message : "Could not compute: " + e.message); return; }
      var groups = spec.steps;
      if (groups.length > 150) {
        var byRow = [], lastR = null;
        groups.forEach(function (g) { if (g[0][0] !== lastR) { byRow.push([]); lastR = g[0][0]; } byRow[byRow.length - 1] = byRow[byRow.length - 1].concat(g); });
        groups = byRow;
      }
      spec.groups = groups;
      var total = groups.length + 2;
      var ctrl = el("div"), grids = el("div"), note = el("div", { class: "step-note" }), res = el("div", { class: "w-out" });
      res.innerHTML = spec.answer + (spec.solution ? "<br>" + spec.solution : "") + (spec.extra || "");
      out.appendChild(ctrl); out.appendChild(note); out.appendChild(grids); out.appendChild(res);
      DSA.stepper(ctrl, total, function (f) { renderGrids(spec, f, total, grids, note); }, { start: total - 1, ms: 450 });
    }
    drawFields();
    var sel = $(".dp-prob", body);
    if (sel) sel.addEventListener("change", function () { prob = sel.value; drawFields(); run(); });
    $(".dp-run", body).addEventListener("click", run);
    fieldsEl.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    run();
  }

  /* ================================================================
     GREEDY WIDGET
     ================================================================ */
  var GREEDY_DEFAULT = {
    activity: "a1 1 4\na2 3 5\na3 0 6\na4 5 7\na5 3 9\na6 5 9\na7 6 10\na8 8 11\na9 8 12\na10 2 14\na11 12 16",
    jobseq: "J1 2 100\nJ2 1 19\nJ3 2 27\nJ4 1 25\nJ5 3 15",
    fracknap: "W 50\nI1 10 60\nI2 20 100\nI3 30 120",
    optmerge: "20 30 10 5 30"
  };
  function parseRows(lines, n, what) {
    return lines.map(function (l) {
      var f = l.split(/\s+/);
      if (f.length !== n) fail("Each " + what + " line needs " + n + " fields: “" + l + "”.");
      for (var i = 1; i < n; i++) if (!isFinite(+f[i])) fail("“" + f[i] + "” is not a number in “" + l + "”.");
      return f;
    });
  }
  function treeFromMerge(nd, leafLabel) {
    if (nd.leaf) return { label: leafLabel(nd), cls: "leaf" };
    return { label: fmt(nd.w), kids: nd.kids.map(function (k) { return treeFromMerge(k, leafLabel); }) };
  }
  function timelineSVG(order, curIdx) {
    var lo = Math.min.apply(null, order.map(function (a) { return a.s; })), hi = Math.max.apply(null, order.map(function (a) { return a.f; }));
    var W = 600, rowH = 22, L = 60, H = order.length * rowH + 30, sc = (W - L - 20) / Math.max(1, hi - lo);
    var s = '<svg class="plot-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="activity timeline">';
    for (var t = lo; t <= hi; t++) {
      var x = L + (t - lo) * sc;
      s += '<line class="grid-ln" x1="' + x + '" y1="4" x2="' + x + '" y2="' + (H - 22) + '"/>';
      if ((hi - lo) <= 30 || t % 2 === 0) s += '<text class="txt tiny mid muted" x="' + x + '" y="' + (H - 8) + '">' + t + "</text>";
    }
    order.forEach(function (a, i) {
      var y = 6 + i * rowH, cls = i > curIdx ? "box" : a.sel ? "box c2" : "box c5";
      if (i === curIdx) cls = a.sel ? "box c3" : "box c5";
      s += '<text class="txt small end" x="' + (L - 8) + '" y="' + (y + 14) + '">' + esc(a.name) + "</text>";
      s += '<rect class="' + cls + '" x="' + (L + (a.s - lo) * sc) + '" y="' + y + '" width="' + Math.max(2, (a.f - a.s) * sc) + '" height="' + (rowH - 6) + '" rx="4"' + (i > curIdx ? ' opacity="0.45"' : "") + "/>";
    });
    return s + "</svg>";
  }

  function setupGreedy(host) {
    var prob = host.getAttribute("data-problem") || "activity";
    if (!GREEDY_DEFAULT[prob]) prob = "activity";
    var src = U.srcText(host).join("\n") || GREEDY_DEFAULT[prob];
    var lock = host.hasAttribute("data-lock");
    var titles = { activity: "Activity selection (earliest finish first)", jobseq: "Job sequencing with deadlines", fracknap: "Fractional knapsack", optmerge: "Optimal merge pattern" };
    var body = U.shell(host, "Greedy: " + titles[prob]);
    body.innerHTML = '<div class="w-row">' + (lock ? "" : U.field("Problem ", U.select("g-prob", [["activity", "Activity selection"], ["jobseq", "Job sequencing"], ["fracknap", "Fractional knapsack"], ["optmerge", "Optimal merge pattern"]], prob))) +
      '<button class="btn sm g-run" type="button">Run</button></div><textarea class="code-edit g-src" spellcheck="false" style="min-height:90px"></textarea><div class="w-note g-help"></div><div class="g-out"></div>';
    var ta = $(".g-src", body), out = $(".g-out", body), help = $(".g-help", body);
    var HELP = { activity: "One activity per line: name start finish.", jobseq: "One job per line: name deadline profit (unit-time jobs).", fracknap: "First line W capacity, then one item per line: name weight value.", optmerge: "One line of file sizes (record counts)." };
    ta.value = src;
    function run() {
      out.innerHTML = ""; help.textContent = HELP[prob];
      var lines = ta.value.split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l && l.indexOf("//") !== 0; });
      try {
        if (!lines.length) fail("Nothing to run.");
        var ctrl = el("div"), view = el("div"), note = el("div", { class: "step-note" }), res = el("div", { class: "w-out" });
        out.appendChild(ctrl); out.appendChild(note); out.appendChild(view); out.appendChild(res);
        if (prob === "activity") {
          var acts = parseRows(lines, 3, "activity").map(function (f) { return { name: f[0], s: +f[1], f: +f[2] }; });
          var A = activity(acts);
          res.innerHTML = "Selected <b>" + A.count + "</b> activities: <b>" + A.selected.join(", ") + "</b>";
          DSA.stepper(ctrl, A.order.length + 1, function (f) {
            var cur = f - 1;
            view.innerHTML = timelineSVG(A.order, f === A.order.length ? A.order.length : cur) +
              U.table(["#", "activity", "start", "finish", "last finish so far", "decision"], A.order.map(function (a, i) {
                return [i + 1, esc(a.name), a.s, a.f, i <= cur || f === A.order.length ? (a.lastBefore === -INF ? "−" : a.lastBefore) : "", i <= cur || f === A.order.length ? (a.sel ? '<span class="yes">select</span>' : '<span class="no">reject (overlaps)</span>') : ""];
              }), { hl: function (i) { return i === cur; } });
            note.innerHTML = f === 0 ? "Activities sorted by finish time (ties: earlier start, then input order). Green = selected, red = rejected." :
              f === A.order.length ? "Done: " + A.count + " compatible activities." :
              esc(A.order[cur].name) + " starts at " + A.order[cur].s + (A.order[cur].sel ? " ≥ last finish " + (A.order[cur].lastBefore === -INF ? "(none)" : A.order[cur].lastBefore) + " → select it." : " < last finish " + A.order[cur].lastBefore + " → reject.");
          });
        } else if (prob === "jobseq") {
          var jobs = parseRows(lines, 3, "job").map(function (f) { return { name: f[0], d: +f[1], p: +f[2] }; });
          var J = jobSeq(jobs);
          res.innerHTML = "Total profit = <b>" + fmt(J.profit) + "</b>; schedule (slot 1…" + J.D + "): <b>" + J.slots.map(function (x) { return x || "−"; }).join(", ") + "</b>";
          DSA.stepper(ctrl, J.steps.length + 1, function (f) {
            var st = f ? J.steps[f - 1] : null, slots = st ? st.slots : J.slots.map(function () { return null; });
            view.innerHTML = '<div class="cells indexed">' + slots.map(function (x, i) { return '<span data-i="' + (i + 1) + '" class="' + (x ? (st && st.slot === i + 1 ? "hl" : "ok") : "empty") + '">' + (x ? esc(x) : "−") + "</span>"; }).join("") + "</div>" +
              U.table(["order", "job", "deadline", "profit", "slot"], J.order.map(function (j, i) {
                var s2 = J.steps[i]; return [i + 1, esc(j.name), j.d, fmt(j.p), i < f ? (s2.slot ? "slot " + s2.slot : '<span class="no">rejected</span>') : ""];
              }), { hl: function (i) { return i === f - 1; } });
            note.innerHTML = !st ? "Jobs sorted by profit (descending, ties in input order). Each job goes into the latest free slot ≤ its deadline." :
              esc(st.job.name) + " (deadline " + st.job.d + ", profit " + fmt(st.job.p) + "): " + (st.slot ? "placed in slot " + st.slot : "every slot 1…" + Math.min(J.D, st.job.d) + " is taken → rejected") + ". Profit so far " + fmt(st.profit) + ".";
          });
        } else if (prob === "fracknap") {
          var m = /^W\s+(\d+(?:\.\d+)?)$/i.exec(lines[0]);
          if (!m) fail("First line must be: W capacity (e.g. W 50).");
          var items = parseRows(lines.slice(1), 3, "item").map(function (f) { return { name: f[0], w: +f[1], v: +f[2] }; });
          if (!items.length) fail("Give at least one item.");
          var F = fracKnap(+m[1], items);
          res.innerHTML = "Maximum value = <b>" + fmt(F.total) + "</b>";
          DSA.stepper(ctrl, F.order.length + 1, function (f) {
            view.innerHTML = U.table(["order", "item", "weight", "value", "value/weight", "fraction taken", "value so far"], F.order.map(function (it, i) {
              return [i + 1, esc(it.name), fmt(it.w), fmt(it.v), fmt(it.ratio), i < f ? fmt(it.frac) : "", i < f ? fmt(it.totalAfter) : ""];
            }), { hl: function (i) { return i === f - 1; } });
            var it = F.order[f - 1];
            note.innerHTML = !it ? "Items sorted by value / weight (descending). Take whole items while they fit, then a fraction of the next." :
              esc(it.name) + ": capacity left " + fmt(it.capBefore) + (it.frac === 1 ? " ≥ " + fmt(it.w) + " → take all" : it.frac === 0 ? " → nothing left" : " < " + fmt(it.w) + " → take " + fmt(it.frac) + " of it") + ".";
          });
        } else {
          var sizes = intList(lines.join(" "), "sizes");
          if (sizes.length < 2) fail("Give at least two sizes.");
          var O = optMerge(sizes);
          res.innerHTML = "Minimum total record moves = <b>" + fmt(O.cost) + "</b> (sum of all merge results = weighted external path length)" +
            DSA.treeSVG(treeFromMerge(O.root, function (nd) { return fmt(nd.w); }), { title: "merge tree" });
          DSA.stepper(ctrl, O.steps.length + 1, function (f) {
            if (!f) { view.innerHTML = '<div class="cells">' + sizes.slice().sort(function (a, b) { return a - b; }).map(function (x) { return "<span>" + fmt(x) + "</span>"; }).join("") + "</div>"; note.innerHTML = "Always merge the two smallest files (ties: the one created / listed earlier)."; return; }
            var st = O.steps[f - 1], soFar = 0;
            for (var i = 0; i < f; i++) soFar += O.steps[i].node.w;
            view.innerHTML = '<div class="cells">' + st.queue.map(function (q) { return '<span class="' + (q === st.a || q === st.b ? "hl" : "") + '">' + fmt(q.w) + "</span>"; }).join("") + "</div>";
            note.innerHTML = "Merge " + fmt(st.a.w) + " + " + fmt(st.b.w) + " = " + fmt(st.node.w) + "; total cost so far " + fmt(soFar) + ".";
          });
        }
      } catch (e) { out.innerHTML = errBox(e.user ? e.message : "Could not compute: " + e.message); }
    }
    var sel = $(".g-prob", body);
    if (sel) sel.addEventListener("change", function () { prob = sel.value; ta.value = GREEDY_DEFAULT[prob]; run(); });
    $(".g-run", body).addEventListener("click", run);
    run();
  }

  /* ================================================================
     HUFFMAN WIDGET
     ================================================================ */
  function parseFreqs(s) {
    var out = [], seen = {};
    toks(s).forEach(function (t) {
      var m = /^(.+):(\d+(?:\.\d+)?)$/.exec(t);
      if (!m) fail("Use symbol:frequency pairs, e.g. a:45 (got “" + t + "”).");
      if (seen[m[1]]) fail("Symbol " + m[1] + " appears twice.");
      seen[m[1]] = 1; out.push({ sym: m[1], f: +m[2] });
    });
    if (!out.length) fail("Give at least one symbol:frequency pair.");
    return out;
  }
  function hufTree(nd) {
    if (nd.leaf) return { label: nd.sym, sub: fmt(nd.w), cls: "leaf" };
    return { label: fmt(nd.w), kids: [hufTree(nd.kids[0]), hufTree(nd.kids[1])] };
  }
  function setupHuffman(host) {
    var src = U.srcText(host).join(" ") || "a:45 b:13 c:12 d:16 e:9 f:5";
    var body = U.shell(host, "Huffman coding");
    body.innerHTML = '<div class="w-row">' + U.field("symbol:frequency ", '<input type="text" class="h-src" size="40">') +
      '<button class="btn sm h-run" type="button">Build</button></div><div class="h-out"></div>';
    var inp = $(".h-src", body), out = $(".h-out", body);
    inp.value = src;
    function run() {
      out.innerHTML = "";
      try {
        var H = huffman(parseFreqs(inp.value));
        var ctrl = el("div"), note = el("div", { class: "step-note" }), view = el("div"), res = el("div", { class: "w-out" });
        out.appendChild(ctrl); out.appendChild(note); out.appendChild(view); out.appendChild(res);
        var opt = { binary: true, edgeLabel: function (n, i) { return i ? "1" : "0"; }, title: "Huffman tree" };
        res.innerHTML = U.table(["symbol", "freq", "code", "length", "freq × length"], H.codes.map(function (c) { return [esc(c.sym), fmt(c.f), "<b>" + c.code + "</b>", c.len, fmt(c.f * c.len)]; })) +
          "Total bits = Σ f·len = <b>" + fmt(H.total) + "</b> (= sum of all internal-node weights) · average length = " + fmt(H.total) + " / " + fmt(H.sum) + " = <b>" + fmt(H.avg) + "</b> bits/symbol<br>" +
          "Fixed-length code: ⌈log₂ " + H.codes.length + "⌉ = " + H.fixedLen + " bits → " + fmt(H.fixed) + " bits; saving " + fmt(H.fixed - H.total) + " bits (" + fmt(H.fixed ? 100 * (H.fixed - H.total) / H.fixed : 0) + "%).";
        var n = H.steps.length;
        DSA.stepper(ctrl, n + 1, function (f) {
          if (f === n) {
            view.innerHTML = DSA.treeSVG(hufTree(H.root), opt);
            note.innerHTML = "Final tree: left edge = 0, right edge = 1. The first node taken out of the queue becomes the left child.";
            return;
          }
          var st = H.steps[f];
          view.innerHTML = '<div class="w-note">Priority queue (sorted by weight, ties by creation order):</div><div class="cells">' +
            st.queue.map(function (q) { return '<span class="' + (q === st.a || q === st.b ? "hl" : "") + '">' + (q.leaf ? esc(q.sym) + ":" : "") + fmt(q.w) + "</span>"; }).join("") + "</div>" +
            DSA.treeSVG(hufTree(st.node), opt);
          note.innerHTML = "Step " + (f + 1) + ": extract " + (st.a.leaf ? esc(st.a.sym) + " (" + fmt(st.a.w) + ")" : fmt(st.a.w)) + " → left, " + (st.b.leaf ? esc(st.b.sym) + " (" + fmt(st.b.w) + ")" : fmt(st.b.w)) + " → right, insert " + fmt(st.node.w) + ".";
        }, { start: n });
      } catch (e) { out.innerHTML = errBox(e.user ? e.message : "Could not build: " + e.message); }
    }
    $(".h-run", body).addEventListener("click", run);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    run();
  }

  /* ================================================================
     MASTER-THEOREM WIDGET
     ================================================================ */
  function setupMaster(host) {
    var a = host.getAttribute("data-a") || "2", b = host.getAttribute("data-b") || "2", k = host.getAttribute("data-k") || "1", p = host.getAttribute("data-p") || "0";
    var body = U.shell(host, "Master theorem: T(n) = a·T(n/b) + Θ(nᵏ logᵖ n)");
    function inp(c, v) { return '<input type="number" step="any" class="' + c + '" value="' + esc(v) + '" style="width:72px">'; }
    body.innerHTML = '<div class="w-row">' + U.field("a ", inp("m-a", a)) + U.field("b ", inp("m-b", b)) + U.field("k ", inp("m-k", k)) + U.field("p ", inp("m-p", p)) +
      '</div><div class="w-out m-out"></div>';
    var outEl = $(".m-out", body);
    function run() {
      var A = $(".m-a", body).value, B = $(".m-b", body).value, K = $(".m-k", body).value, P = $(".m-p", body).value;
      var R = master(A, B, K, P);
      var rec = "T(n) = " + fmt(+A) + "·T(n/" + fmt(+B) + ") + n<sup>" + fmt(+K) + "</sup>" + (+P ? " log<sup>" + fmt(+P) + "</sup> n" : "");
      outEl.innerHTML = rec + "<br>" + R.lines.slice(0, -1).map(esc).join("<br>") + (R.applicable ? '<br><span class="ok">T(n) = ' + R.html + "</span>" : '<br><span class="bad">' + esc(R.lines[0]) + "</span>");
    }
    $$("input", body).forEach(function (i) { i.addEventListener("input", run); });
    run();
  }

  /* ================================================================
     GROWTH PLOT
     ================================================================ */
  var PCOL = ["c1", "c3", "c2", "c4", "c5", "c6"];
  function bigFmt(x) {
    if (!isFinite(x)) return x > 0 ? "∞ (overflow)" : "—";
    if (Math.abs(x) >= 1e6) return x.toExponential(3).replace("e+", "×10^");
    return fmt(Math.round(x * 1000) / 1000);
  }
  function setupGrowth(host) {
    var fns = host.getAttribute("data-fns") || "log2(n); n; n*log2(n); n^2; 2^n";
    var max = host.getAttribute("data-max") || "64";
    var body = U.shell(host, "Growth-rate comparison (log₂ scale)");
    body.innerHTML = '<div class="w-row">' + U.field("functions (; separated) ", '<input type="text" class="gp-f" size="44">') +
      U.field("n up to ", '<input type="number" class="gp-n" min="4" max="1024" style="width:80px">') + '<button class="btn sm gp-run" type="button">Plot</button></div><div class="gp-out"></div>';
    $(".gp-f", body).value = fns; $(".gp-n", body).value = max;
    var out = $(".gp-out", body);
    function run() {
      try {
        var srcs = $(".gp-f", body).value.split(";").map(function (s) { return s.trim(); }).filter(Boolean);
        if (!srcs.length) fail("Give at least one function.");
        if (srcs.length > 6) fail("At most six functions.");
        var N = Math.round(+$(".gp-n", body).value);
        if (!(N >= 4 && N <= 1024)) fail("n must be between 4 and 1024.");
        var F = srcs.map(compile);
        var step = Math.max(1, Math.floor(N / 200)), xs = [];
        for (var n = 1; n <= N; n += step) xs.push(n);
        if (xs[xs.length - 1] !== N) xs.push(N);
        var series = F.map(function (f) { return xs.map(function (x) { var v = f(x); return v > 0 ? Math.log2(v) : (v === INF ? INF : NaN); }); });
        var lo = Infinity, hi = -Infinity;
        series.forEach(function (s) { s.forEach(function (y) { if (isFinite(y)) { if (y < lo) lo = y; if (y > hi) hi = y; } }); });
        if (!isFinite(lo)) fail("No function has a positive value in this range.");
        lo = Math.min(0, Math.floor(lo)); hi = Math.max(lo + 1, Math.ceil(hi));
        var W = 600, H = 320, L = 56, R = 16, T = 12, B = 34;
        function X(x) { return L + (x - 1) / Math.max(1, N - 1) * (W - L - R); }
        function Y(y) { return T + (hi - y) / (hi - lo) * (H - T - B); }
        var s = '<svg class="plot-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="growth plot">';
        var ystep = Math.max(1, Math.ceil((hi - lo) / 8));
        for (var yy = lo; yy <= hi; yy += ystep) s += '<line class="grid-ln" x1="' + L + '" y1="' + Y(yy) + '" x2="' + (W - R) + '" y2="' + Y(yy) + '"/><text class="txt tiny end muted" x="' + (L - 6) + '" y="' + (Y(yy) + 4) + '">2^' + yy + "</text>";
        var xstep = Math.max(1, Math.pow(2, Math.floor(Math.log2(N / 6))));
        for (var xx = xstep; xx <= N; xx += xstep) s += '<text class="txt tiny mid muted" x="' + X(xx) + '" y="' + (H - 14) + '">' + xx + "</text>";
        s += '<line class="axis" x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/><line class="axis" x1="' + L + '" y1="' + T + '" x2="' + L + '" y2="' + (H - B) + '"/>';
        s += '<text class="txt tiny mid muted" x="' + ((L + W) / 2) + '" y="' + (H - 2) + '">n</text>';
        series.forEach(function (ser, si) {
          var pts = [];
          ser.forEach(function (y, i) { if (isFinite(y)) pts.push(X(xs[i]).toFixed(1) + "," + Y(Math.min(y, hi)).toFixed(1)); });
          if (pts.length) s += '<polyline class="pl ' + PCOL[si] + '" points="' + pts.join(" ") + '"/>';
        });
        s += "</svg>";
        var legend = '<div class="kv-row">' + srcs.map(function (f, i) { return '<span><i class="legend-dot" style="background:var(--' + PCOL[i] + ')"></i>' + esc(f) + "</span>"; }).join("") + "</div>";
        var pts2 = []; for (var q = 2; q <= N; q *= 2) pts2.push(q);
        if (pts2[pts2.length - 1] !== N) pts2.push(N);
        var tbl = U.table(["n"].concat(srcs.map(esc)), pts2.map(function (x) { return [x].concat(F.map(function (f) { return bigFmt(f(x)); })); }));
        var notes = [];
        for (var i = 0; i + 1 < F.length; i++) {
          var prev = null, changes = [];
          for (var x = 1; x <= N; x++) {
            var a1 = F[i](x), b1 = F[i + 1](x);
            if (!isFinite(a1) || !isFinite(b1) || isNaN(a1) || isNaN(b1)) continue;
            var sg = a1 < b1 ? -1 : a1 > b1 ? 1 : 0;
            if (sg !== 0 && prev !== null && sg !== prev) changes.push(x);
            if (sg !== 0) prev = sg;
          }
          var endTxt = prev === -1 ? esc(srcs[i + 1]) + " is larger" : prev === 1 ? esc(srcs[i]) + " is larger" : "they are equal";
          notes.push("<b>" + esc(srcs[i]) + "</b> vs <b>" + esc(srcs[i + 1]) + "</b>: " + (changes.length ? "order changes at n = " + changes.join(", ") + "; " : "no crossover in 1…" + N + "; ") + "at n = " + N + " " + endTxt + ".");
        }
        out.innerHTML = s + legend + (notes.length ? '<div class="w-note">' + notes.join("<br>") + "</div>" : "") + tbl;
      } catch (e) { out.innerHTML = errBox(e.user ? e.message : "Could not plot: " + e.message); }
    }
    $(".gp-run", body).addEventListener("click", run);
    $(".gp-f", body).addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    run();
  }

  /* ================================================================
     BINARY SEARCH WIDGET
     ================================================================ */
  function setupBsearch(host) {
    var arr = host.getAttribute("data-arr") || "2 4 4 4 7 9 11 15", key = host.getAttribute("data-key") || "4", variant = host.getAttribute("data-variant") || "classic";
    var lock = host.hasAttribute("data-lock");
    var body = U.shell(host, "Binary search trace");
    body.innerHTML = '<div class="w-row">' + U.field("sorted array ", '<input type="text" class="b-arr" size="30">') + U.field("key ", '<input type="text" class="b-key" size="5">') +
      (lock ? "" : U.field("variant ", U.select("b-var", [["classic", "classic (any match)"], ["first", "first occurrence"], ["last", "last occurrence"], ["lower", "lower bound (first ≥ key)"]], variant))) +
      '<button class="btn sm b-run" type="button">Run</button></div><div class="b-out"></div>';
    $(".b-arr", body).value = arr; $(".b-key", body).value = key;
    var out = $(".b-out", body);
    function run() {
      out.innerHTML = "";
      try {
        var a = intList($(".b-arr", body).value, "array"), k = +$(".b-key", body).value;
        if (!isFinite(k)) fail("Key must be a number.");
        var vsel = $(".b-var", body); if (vsel) variant = vsel.value;
        var warn = "";
        for (var i = 1; i < a.length; i++) if (a[i] < a[i - 1]) { warn = '<div class="w-err">The array is not sorted, so binary search can give a wrong answer.</div>'; break; }
        var R = bsearch(a, k, variant);
        var ctrl = el("div"), note = el("div", { class: "step-note" }), view = el("div"), res = el("div", { class: "w-out" });
        out.innerHTML = warn; out.appendChild(ctrl); out.appendChild(note); out.appendChild(view); out.appendChild(res);
        var resTxt = variant === "lower" ? (R.index === a.length ? "no element ≥ " + fmt(k) + " (returns n = " + a.length + ")" : "first index with a[i] ≥ " + fmt(k) + " is <b>" + R.index + "</b>") :
          R.index < 0 ? fmt(k) + " <b>not found</b> (returns −1); loop ended with lo = " + R.endLo + ", hi = " + R.endHi :
          (variant === "classic" ? "found at index <b>" : variant === "first" ? "first occurrence at index <b>" : "last occurrence at index <b>") + R.index + "</b>";
        res.innerHTML = resTxt + " · key comparisons (one 3-way compare per iteration) = <b>" + R.comps + "</b> · worst case for n = " + a.length + ": ⌊log₂ n⌋ + 1 = " + (a.length ? Math.floor(Math.log2(a.length)) + 1 : 0);
        DSA.stepper(ctrl, R.steps.length + 1, function (f) {
          var st = R.steps[Math.min(f, R.steps.length - 1)];
          var done = f === R.steps.length;
          view.innerHTML = '<div class="cells indexed has-ptr">' + a.map(function (x, i) {
            var ptr = [], cls = [];
            if (!done && st) {
              if (i === st.lo) ptr.push("lo"); if (i === st.mid) ptr.push("mid"); if (i === st.hi) ptr.push("hi");
              if (i < st.lo || i > st.hi) cls.push("dim");
              if (i === st.mid) cls.push("hl");
            }
            if (done && i === R.index) cls.push("ok");
            if (ptr.length) cls.push("ptr");
            return '<span data-i="' + i + '" class="' + cls.join(" ") + '"' + (ptr.length ? ' data-ptr="' + ptr.join(",") + '"' : "") + ">" + fmt(x) + "</span>";
          }).join("") + "</div>" +
            U.table(["iter", "lo", "hi", "mid", "a[mid]", "compare", "action"], R.steps.map(function (s, i) { return [i + 1, s.lo, s.hi, s.mid, fmt(s.val), esc(s.cmp), esc(s.act)]; }), { hl: function (i) { return i === f; } });
          note.innerHTML = done ? "Loop over (lo > hi or found). " + resTxt : "Iteration " + (f + 1) + ": mid = ⌊(" + st.lo + " + " + st.hi + ")/2⌋ = " + st.mid + "; " + esc(st.cmp) + " → " + esc(st.act) + ".";
        }, { start: 0 });
      } catch (e) { out.innerHTML = errBox(e.user ? e.message : "Could not run: " + e.message); }
    }
    $(".b-run", body).addEventListener("click", run);
    var vs = $(".b-var", body); if (vs) vs.addEventListener("change", run);
    $$("input", body).forEach(function (i) { i.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); }); });
    run();
  }

  DSA.register("dp-sim", setupDp);
  DSA.register("greedy-sim", setupGreedy);
  DSA.register("huffman-sim", setupHuffman);
  DSA.register("master-calc", setupMaster);
  DSA.register("growth-plot", setupGrowth);
  DSA.register("bsearch-sim", setupBsearch);
})();
