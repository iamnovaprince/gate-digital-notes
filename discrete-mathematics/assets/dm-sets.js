/* =====================================================================
   GATE CSE · Discrete Mathematics — sets, relations, functions, posets (dm-sets.js)
   ---------------------------------------------------------------------
   DM.eng.sets:
     parseElems(rhs)                    "{1, 2, 3}" | "1..6" | "{}" → [labels]
     parsePairs(rhs)                    "{(1,2), (2,3)}" → [[x, y], …]
     parseRel(text)                     → { A: [labels], rels: {name: M}, order: [names], notes }
     props(M)                           → [{ key, name, ok, why }]  (reflexive … total order)
     propMap(M)                         → { reflexive: bool, … }
     reflClosure(M) / symClosure(M)     Boolean matrices
     warshall(M)                        → { M: closure, steps: [{ k, M, fresh: [[i,j]] }] }
     classes(M)                         → [[indices]] when M is an equivalence, else null
     compose(R, S)                      R then S: {(a,c) | ∃b (a,b)∈R, (b,c)∈S}  (Rosen writes S∘R)
     inverse(M)
     relCounts(n) / bruteRel(n)         counting table (BigInt) and brute-force verification (n ≤ 4)
     funcCounts(n, m) / bruteFunc(n,m)  |A| = n, |B| = m
     opCounts(n) / bruteOps(n)          binary operations on an n-set (n ≤ 3 brute)
     bell(n), stirling2(n, k), fact(n)  BigInt
     parsePoset(text)                   → { els, L (L[i][j] ⇔ i ≤ j), note }
     poset(els, L)                      → analysis object (covers, ranks, minimal, maximal, least, greatest,
                                          isLattice, failPair, join, meet, distributive, failTriple, modular,
                                          sublattice witness N5 / M3, complements, complemented, boolean,
                                          height, chain, width, antichain, linext)
     bounds(P, S)                       → { upper, lower, lub, glb }  (indices; lub/glb −1 if none)
     hasseSVG(labels, covers, opt)      covers = [[lo, hi]]; opt.cls = { idx: "c3" }
     parseFunc(text) / funcInfo(F)      function analysis
   Widgets: .rel-calc, .set-count, .poset, .func-calc
   ===================================================================== */
(function () {
  "use strict";
  var DM = window.DM, U = DM.util, esc = U.esc;
  function uerr(m) { return U.uerr ? U.uerr(m) : new Error(m); }

  /* ---------------- generic parsing ---------------- */
  function splitTop(s, sep) {
    var out = [], d = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(" || c === "{" || c === "[") d++;
      if (c === ")" || c === "}" || c === "]") d--;
      if (c === sep && d === 0) { out.push(cur); cur = ""; } else cur += c;
    }
    out.push(cur);
    return out.map(function (x) { return x.trim(); }).filter(function (x) { return x !== ""; });
  }
  function stripBraces(s) {
    s = s.trim();
    if (s[0] === "{" && s[s.length - 1] === "}") return s.slice(1, -1);
    return s;
  }
  function parseElems(rhs) {
    rhs = String(rhs).trim();
    var m = /^\{?\s*(-?\d+)\s*\.\.\s*(-?\d+)\s*\}?$/.exec(rhs);
    if (m) {
      var a = +m[1], b = +m[2], o = [];
      if (b - a > 400) throw uerr("range " + rhs + " is too large (max 400 elements)");
      for (var i = a; i <= b; i++) o.push(String(i));
      return o;
    }
    if (rhs === "∅" || rhs === "{}") return [];
    if (rhs[0] !== "{") throw uerr("expected a set like {1, 2, 3} or 1..6, got '" + rhs + "'");
    var els = splitTop(stripBraces(rhs), ","), seen = {};
    return els.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
  }
  function parsePairs(rhs) {
    var body = stripBraces(String(rhs).trim());
    return splitTop(body, ",").map(function (p) {
      var m = /^\(\s*(.*)\s*\)$/.exec(p);
      if (!m) throw uerr("expected a pair like (1, 2), got '" + p + "'");
      var xy = splitTop(m[1], ",");
      if (xy.length !== 2) throw uerr("pair " + p + " must have two components");
      return xy;
    });
  }
  function val(x) { return /^-?\d+(\.\d+)?$/.test(x) ? +x : x; }
  function allNumeric(a) { return a.every(function (x) { return /^-?\d+(\.\d+)?$/.test(x); }); }
  function sortEls(a) { return allNumeric(a) ? a.slice().sort(function (x, y) { return +x - +y; }) : a; }
  function zeros(n) { var M = []; for (var i = 0; i < n; i++) { M.push([]); for (var j = 0; j < n; j++) M[i].push(false); } return M; }
  function copyM(M) { return M.map(function (r) { return r.slice(); }); }
  function ruleVars(c) {
    var v = c.vars;
    if (v.indexOf("a") >= 0 || v.indexOf("b") >= 0) return ["a", "b"];
    if (v.indexOf("x") >= 0 || v.indexOf("y") >= 0) return ["x", "y"];
    if (v.length >= 2) return [v[0], v[1]];
    return ["a", "b"];
  }
  function ruleMatrix(A, src, names) {
    var c = DM.expr.compile(src), nm = names || ruleVars(c), n = A.length, M = zeros(n);
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var env = {}; env[nm[0]] = val(A[i]); env[nm[1]] = val(A[j]);
      M[i][j] = !!c.fn(env);
    }
    return M;
  }

  /* ---------------- relation parsing ---------------- */
  function parseRel(text) {
    var lines = U.srcText({ textContent: text }), A = null, setName = "A", defs = [], order = [];
    lines.forEach(function (l) {
      var m;
      if ((m = /^([A-Za-z]\w*)\s*\(\s*(\w+)\s*,\s*(\w+)\s*\)\s*:=\s*(.+)$/.exec(l))) { defs.push({ name: m[1], rule: m[4], vars: [m[2], m[3]] }); return; }
      if ((m = /^([A-Za-z]\w*)\s*:\s*(.+)$/.exec(l))) { defs.push({ name: m[1], rule: m[2] }); return; }
      if ((m = /^([A-Za-z]\w*)\s*=\s*(.+)$/.exec(l))) {
        if (m[2].indexOf("(") >= 0) defs.push({ name: m[1], pairs: parsePairs(m[2]) });
        else if (A !== null && /^(\{\s*\}|\u2205)$/.test(m[2].trim())) defs.push({ name: m[1], pairs: [] });
        else if (A === null) { A = parseElems(m[2]); setName = m[1]; }
        else throw uerr("only one base set is allowed (" + setName + " is already given)");
        return;
      }
      throw uerr("cannot read line: " + l);
    });
    if (!defs.length) throw uerr("no relation given (write R = {(1,2), …} or R: a | b)");
    if (A === null) {
      var seen = {}, els = [];
      defs.forEach(function (d) {
        if (!d.pairs) throw uerr("a rule-based relation needs a base set, e.g. A = {1, 2, 3}");
        d.pairs.forEach(function (p) { p.forEach(function (x) { if (!seen[x]) { seen[x] = 1; els.push(x); } }); });
      });
      A = sortEls(els);
    }
    var idx = {}; A.forEach(function (x, i) { idx[x] = i; });
    var rels = {};
    defs.forEach(function (d) {
      var M;
      if (d.pairs) {
        M = zeros(A.length);
        d.pairs.forEach(function (p) {
          if (!(p[0] in idx) || !(p[1] in idx)) throw uerr(d.name + ": pair (" + p[0] + ", " + p[1] + ") uses an element outside " + setName);
          M[idx[p[0]]][idx[p[1]]] = true;
        });
      } else M = ruleMatrix(A, d.rule, d.vars);
      if (!rels[d.name]) order.push(d.name);
      rels[d.name] = M;
      if (d.rule) rels[d.name].rule = d.rule;
    });
    return { A: A, setName: setName, rels: rels, order: order };
  }

  /* ---------------- properties ---------------- */
  function propMap(M) {
    var n = M.length, r = { reflexive: true, irreflexive: true, symmetric: true, antisymmetric: true, asymmetric: true, transitive: true, total: true };
    for (var i = 0; i < n; i++) {
      if (!M[i][i]) r.reflexive = false; else { r.irreflexive = false; r.asymmetric = false; }
      for (var j = 0; j < n; j++) {
        if (M[i][j] !== M[j][i]) r.symmetric = false;
        if (i !== j && M[i][j] && M[j][i]) { r.antisymmetric = false; r.asymmetric = false; }
        if (i !== j && !M[i][j] && !M[j][i]) r.total = false;
        if (M[i][j]) for (var k = 0; k < n; k++) if (M[j][k] && !M[i][k]) r.transitive = false;
      }
    }
    r.equivalence = r.reflexive && r.symmetric && r.transitive;
    r.partialOrder = r.reflexive && r.antisymmetric && r.transitive;
    r.strictOrder = r.irreflexive && r.transitive;
    r.totalOrder = r.partialOrder && r.total;
    return r;
  }
  function props(M, A) {
    var n = M.length, L = A || M.map(function (_, i) { return String(i); }), out = [];
    function pr(i, j) { return "(" + L[i] + ", " + L[j] + ")"; }
    function find(test) { for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { var w = test(i, j); if (w) return w; } return null; }
    var w;
    w = find(function (i, j) { return i === j && !M[i][i] ? pr(i, i) + " is missing" : null; });
    out.push({ key: "reflexive", name: "Reflexive", ok: !w, why: w || "every (a, a) is present" });
    w = find(function (i, j) { return i === j && M[i][i] ? pr(i, i) + " is present" : null; });
    out.push({ key: "irreflexive", name: "Irreflexive", ok: !w, why: w || "no (a, a) is present" });
    w = find(function (i, j) { return M[i][j] && !M[j][i] ? pr(i, j) + " present but " + pr(j, i) + " missing" : null; });
    out.push({ key: "symmetric", name: "Symmetric", ok: !w, why: w || "every pair has its mirror" });
    w = find(function (i, j) { return i < j && M[i][j] && M[j][i] ? "both " + pr(i, j) + " and " + pr(j, i) : null; });
    out.push({ key: "antisymmetric", name: "Antisymmetric", ok: !w, why: w || "no two distinct elements are related both ways" });
    w = find(function (i, j) { return M[i][j] && M[j][i] ? (i === j ? pr(i, i) + " (a loop) is present" : "both " + pr(i, j) + " and " + pr(j, i)) : null; });
    out.push({ key: "asymmetric", name: "Asymmetric", ok: !w, why: w || "never both (a, b) and (b, a), no loops" });
    w = null;
    for (var i = 0; i < n && !w; i++) for (var j = 0; j < n && !w; j++) if (M[i][j]) for (var k = 0; k < n; k++) if (M[j][k] && !M[i][k]) { w = pr(i, j) + ", " + pr(j, k) + " present but " + pr(i, k) + " missing"; break; }
    out.push({ key: "transitive", name: "Transitive", ok: !w, why: w || "every two-step path has a shortcut" });
    var p = propMap(M);
    out.push({ key: "equivalence", name: "Equivalence relation", ok: p.equivalence, why: p.equivalence ? "reflexive + symmetric + transitive" : "needs reflexive, symmetric and transitive" });
    out.push({ key: "partialOrder", name: "Partial order", ok: p.partialOrder, why: p.partialOrder ? "reflexive + antisymmetric + transitive" : "needs reflexive, antisymmetric and transitive" });
    w = null;
    if (p.partialOrder) for (i = 0; i < n && !w; i++) for (j = i + 1; j < n; j++) if (!M[i][j] && !M[j][i]) { w = L[i] + " and " + L[j] + " are incomparable"; break; }
    out.push({ key: "totalOrder", name: "Total (linear) order", ok: p.totalOrder, why: p.totalOrder ? "partial order with every pair comparable" : (w || "not a partial order") });
    return out;
  }

  /* ---------------- closures, classes, composition ---------------- */
  function reflClosure(M) { var R = copyM(M); for (var i = 0; i < R.length; i++) R[i][i] = true; return R; }
  function symClosure(M) { var R = copyM(M); for (var i = 0; i < R.length; i++) for (var j = 0; j < R.length; j++) if (M[i][j]) R[j][i] = true; return R; }
  function warshall(M) {
    var W = copyM(M), n = W.length, steps = [];
    for (var k = 0; k < n; k++) {
      var fresh = [];
      for (var i = 0; i < n; i++) if (W[i][k]) for (var j = 0; j < n; j++) if (W[k][j] && !W[i][j]) { W[i][j] = true; fresh.push([i, j]); }
      steps.push({ k: k, M: copyM(W), fresh: fresh });
    }
    return { M: W, steps: steps };
  }
  function classes(M) {
    if (!propMap(M).equivalence) return null;
    var n = M.length, seen = [], out = [];
    for (var i = 0; i < n; i++) {
      if (seen[i]) continue;
      var c = [];
      for (var j = 0; j < n; j++) if (M[i][j]) { c.push(j); seen[j] = true; }
      out.push(c);
    }
    return out;
  }
  function compose(R, S) {
    var n = R.length, C = zeros(n);
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (R[i][j]) for (var k = 0; k < n; k++) if (S[j][k]) C[i][k] = true;
    return C;
  }
  function inverse(M) { var n = M.length, R = zeros(n); for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) R[j][i] = M[i][j]; return R; }
  function pairsOf(M, A) {
    var o = [];
    for (var i = 0; i < M.length; i++) for (var j = 0; j < M.length; j++) if (M[i][j]) o.push("(" + A[i] + ", " + A[j] + ")");
    return o;
  }
  function countM(M) { var c = 0; M.forEach(function (r) { r.forEach(function (x) { if (x) c++; }); }); return c; }

  /* ---------------- counting (BigInt) ---------------- */
  var B = function (x) { return BigInt(x); };
  function pw(b, e) { var r = 1n, bb = B(b); for (var i = 0; i < e; i++) r *= bb; return r; }
  function fact(n) { var r = 1n; for (var i = 2; i <= n; i++) r *= B(i); return r; }
  function stirling2(n, k) {
    var S = [[1n]];
    for (var i = 1; i <= n; i++) { S[i] = [0n]; for (var j = 1; j <= i; j++) S[i][j] = B(j) * ((S[i - 1][j]) || 0n) + (S[i - 1][j - 1] || 0n); }
    if (k < 0 || k > n) return 0n;
    return S[n][k] || 0n;
  }
  function bell(n) { var s = 0n; for (var k = 0; k <= n; k++) s += stirling2(n, k); return s; }
  var POSETS = ["1", "1", "3", "19", "219", "4231", "130023", "6129859", "431723379", "44511042511", "6611065248783"];
  var TRANS = ["1", "2", "13", "171", "3994", "154303", "9415189", "878222530", "122207703623", "24890747921947", "7307450299510288"];
  function relCounts(n) {
    var n2 = n * n, h = n * (n - 1) / 2;
    var rows = [
      { key: "all", label: "All relations on A", formula: "2^(n²)", v: pw(2, n2) },
      { key: "reflexive", label: "Reflexive", formula: "2^(n² − n)", v: pw(2, n2 - n) },
      { key: "irreflexive", label: "Irreflexive", formula: "2^(n² − n)", v: pw(2, n2 - n) },
      { key: "neither", label: "Neither reflexive nor irreflexive", formula: "2^(n²) − 2·2^(n² − n)", v: n >= 1 ? pw(2, n2) - 2n * pw(2, n2 - n) : 0n },
      { key: "symmetric", label: "Symmetric", formula: "2^(n(n+1)/2)", v: pw(2, n * (n + 1) / 2) },
      { key: "antisymmetric", label: "Antisymmetric", formula: "2^n · 3^(n(n−1)/2)", v: pw(2, n) * pw(3, h) },
      { key: "asymmetric", label: "Asymmetric", formula: "3^(n(n−1)/2)", v: pw(3, h) },
      { key: "reflSym", label: "Reflexive and symmetric", formula: "2^(n(n−1)/2)", v: pw(2, h) },
      { key: "irrSym", label: "Irreflexive and symmetric", formula: "2^(n(n−1)/2)", v: pw(2, h) },
      { key: "reflAnti", label: "Reflexive and antisymmetric", formula: "3^(n(n−1)/2)", v: pw(3, h) },
      { key: "symAnti", label: "Symmetric and antisymmetric", formula: "2^n", v: pw(2, n) },
      { key: "equivalence", label: "Equivalence relations", formula: "Bell number Bₙ", v: bell(n) },
      { key: "partialOrder", label: "Partial orders", formula: "no closed form (OEIS A001035)", v: n < POSETS.length ? BigInt(POSETS[n]) : null },
      { key: "totalOrder", label: "Total orders", formula: "n!", v: fact(n) },
      { key: "transitive", label: "Transitive relations", formula: "no closed form (OEIS A006905)", v: n < TRANS.length ? BigInt(TRANS[n]) : null }
    ];
    return rows;
  }
  function bruteRel(n) {
    if (n > 4) return null;
    var c = { all: 0, reflexive: 0, irreflexive: 0, neither: 0, symmetric: 0, antisymmetric: 0, asymmetric: 0, reflSym: 0, irrSym: 0, reflAnti: 0, symAnti: 0, equivalence: 0, partialOrder: 0, totalOrder: 0, transitive: 0 };
    var N = 1 << (n * n);
    for (var mask = 0; mask < N; mask++) {
      var M = zeros(n);
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) M[i][j] = !!(mask & (1 << (i * n + j)));
      var p = propMap(M);
      c.all++;
      if (p.reflexive) c.reflexive++;
      if (p.irreflexive) c.irreflexive++;
      if (!p.reflexive && !p.irreflexive) c.neither++;
      if (p.symmetric) c.symmetric++;
      if (p.antisymmetric) c.antisymmetric++;
      if (p.asymmetric) c.asymmetric++;
      if (p.reflexive && p.symmetric) c.reflSym++;
      if (p.irreflexive && p.symmetric) c.irrSym++;
      if (p.reflexive && p.antisymmetric) c.reflAnti++;
      if (p.symmetric && p.antisymmetric) c.symAnti++;
      if (p.equivalence) c.equivalence++;
      if (p.partialOrder) c.partialOrder++;
      if (p.totalOrder) c.totalOrder++;
      if (p.transitive) c.transitive++;
    }
    var o = {}; for (var k in c) o[k] = BigInt(c[k]);
    return o;
  }
  function funcCounts(n, m) {
    return [
      { key: "all", label: "Functions A → B", formula: "mⁿ", v: pw(m, n) },
      { key: "inj", label: "One-to-one (injective)", formula: "m!/(m − n)!  (0 if n > m)", v: n > m ? 0n : fact(m) / fact(m - n) },
      { key: "surj", label: "Onto (surjective)", formula: "Σ(−1)^i C(m,i)(m − i)ⁿ = m!·S(n, m)", v: fact(m) * stirling2(n, m) },
      { key: "bij", label: "Bijections", formula: "n! if n = m, else 0", v: n === m ? fact(n) : 0n },
      { key: "partial", label: "Partial functions A → B", formula: "(m + 1)ⁿ", v: pw(m + 1, n) },
      { key: "selfAll", label: "Functions A → A", formula: "nⁿ", v: pw(n, n) },
      { key: "selfBij", label: "Bijections A → A (permutations)", formula: "n!", v: fact(n) }
    ];
  }
  function bruteFunc(n, m) {
    var total = Math.pow(m, n);
    if (total > 300000 || Math.pow(m + 1, n) > 300000) return null;
    var c = { all: 0, inj: 0, surj: 0, bij: 0 }, f = new Array(n).fill(0);
    for (var t = 0; t < total; t++) {
      var x = t; for (var i = 0; i < n; i++) { f[i] = x % m; x = Math.floor(x / m); }
      var seen = {}, distinct = 0;
      f.forEach(function (y) { if (!seen[y]) { seen[y] = 1; distinct++; } });
      c.all++;
      if (distinct === n) c.inj++;
      if (distinct === m) c.surj++;
      if (distinct === n && n === m) c.bij++;
    }
    var o = {}; for (var k in c) o[k] = BigInt(c[k]);
    o.partial = BigInt(Math.pow(m + 1, n));
    if (Math.pow(n, n) <= 300000) {
      var sa = Math.pow(n, n), sb = 0, g = new Array(n).fill(0);
      for (t = 0; t < sa; t++) { x = t; var sn = {}, d = 0; for (i = 0; i < n; i++) { g[i] = x % n; x = Math.floor(x / n); if (!sn[g[i]]) { sn[g[i]] = 1; d++; } } if (d === n) sb++; }
      o.selfAll = BigInt(sa); o.selfBij = BigInt(sb);
    }
    return o;
  }
  function opCounts(n) {
    var n2 = n * n;
    return [
      { key: "ops", label: "Binary operations on A", formula: "n^(n²)", v: pw(n, n2) },
      { key: "comm", label: "Commutative binary operations", formula: "n^(n(n+1)/2)", v: pw(n, n * (n + 1) / 2) },
      { key: "ident", label: "Binary operations with an identity", formula: "n · n^((n−1)²)", v: B(n) * pw(n, (n - 1) * (n - 1)) },
      { key: "commIdent", label: "Commutative with an identity", formula: "n · n^(n(n−1)/2)", v: B(n) * pw(n, n * (n - 1) / 2) },
      { key: "idem", label: "Idempotent (a∗a = a for all a)", formula: "n^(n² − n)", v: pw(n, n2 - n) }
    ];
  }
  function bruteOps(n) {
    if (n > 3 || n < 1) return null;
    var N = Math.pow(n, n * n), c = { ops: 0, comm: 0, ident: 0, commIdent: 0, idem: 0 }, T = new Array(n * n);
    for (var t = 0; t < N; t++) {
      var x = t; for (var i = 0; i < n * n; i++) { T[i] = x % n; x = Math.floor(x / n); }
      var comm = true, idem = true, id = false;
      for (i = 0; i < n; i++) { if (T[i * n + i] !== i) idem = false; for (var j = 0; j < n; j++) if (T[i * n + j] !== T[j * n + i]) comm = false; }
      for (var e = 0; e < n && !id; e++) { var ok = true; for (i = 0; i < n; i++) if (T[e * n + i] !== i || T[i * n + e] !== i) { ok = false; break; } if (ok) id = true; }
      c.ops++; if (comm) c.comm++; if (id) c.ident++; if (comm && id) c.commIdent++; if (idem) c.idem++;
    }
    var o = {}; for (var k in c) o[k] = BigInt(c[k]);
    return o;
  }

  /* ---------------- posets ---------------- */
  function divisors(n) { var o = []; for (var i = 1; i <= n; i++) if (n % i === 0) o.push(String(i)); return o; }
  function parsePoset(text) {
    var lines = U.srcText({ textContent: text }), A = null, rule = null, ruleVarsN = null, pairs = null, covers = null, note = [], kind = "";
    var powerEls = null;
    lines.forEach(function (l) {
      var m;
      if ((m = /^D\s*\(?\s*(\d+)\s*\)?$/.exec(l))) {
        var nn = +m[1]; if (nn < 1 || nn > 100000) throw uerr("D(n) needs 1 ≤ n ≤ 100000");
        A = divisors(nn); rule = "a | b"; kind = "D(" + nn + ") under divisibility"; return;
      }
      if ((m = /^P\s*\(\s*(.+)\s*\)$/.exec(l))) {
        var base = /^\d+$/.test(m[1].trim()) ? (function (k) { var o = []; for (var i = 1; i <= k; i++) o.push(String(i)); return o; })(+m[1]) : parseElems(m[1]);
        if (base.length > 5) throw uerr("P(S) is limited to |S| ≤ 5 (32 elements)");
        powerEls = base; kind = "P({" + base.join(", ") + "}) under ⊆"; return;
      }
      if ((m = /^order\s*\(\s*(\w+)\s*,\s*(\w+)\s*\)\s*:=\s*(.+)$/i.exec(l))) { rule = m[3]; ruleVarsN = [m[1], m[2]]; return; }
      if ((m = /^(?:order|≤|<=)\s*:\s*(.+)$/i.exec(l))) { rule = m[1]; return; }
      if ((m = /^(?:≤|<=)?\s*pairs\s*:\s*(.+)$/i.exec(l))) { pairs = (pairs || []).concat(parsePairs(m[1])); return; }
      if ((m = /^hasse\s*:\s*(.+)$/i.exec(l))) {
        covers = (covers || []).concat(splitTop(m[1], ",").map(function (c) {
          var xy = c.split(/\s*(?:-|–|<)\s*/);
          if (xy.length !== 2 || !xy[0] || !xy[1]) throw uerr("hasse edge must look like a-b (lower-upper), got '" + c + "'");
          return xy;
        })); return;
      }
      if ((m = /^([A-Za-z]\w*)\s*=\s*(.+)$/.exec(l))) { A = parseElems(m[2]); return; }
      throw uerr("cannot read line: " + l);
    });
    var els, L, n, i, j;
    if (powerEls) {
      var k = powerEls.length, masks = [];
      for (i = 0; i < (1 << k); i++) masks.push(i);
      masks.sort(function (a, b) { return pc(a) - pc(b) || a - b; });
      els = masks.map(function (s) { if (!s) return "∅"; var o = []; for (var t = 0; t < k; t++) if (s & (1 << t)) o.push(powerEls[t]); return "{" + o.join(",") + "}"; });
      n = els.length; L = zeros(n);
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) L[i][j] = (masks[i] & masks[j]) === masks[i];
      return { els: els, L: L, note: kind };
    }
    if (pairs || covers) {
      var seen = {}; els = A ? A.slice() : [];
      els.forEach(function (x) { seen[x] = 1; });
      (pairs || []).concat(covers || []).forEach(function (p) { p.forEach(function (x) { if (!seen[x]) { if (A) throw uerr("element " + x + " is not in the set"); seen[x] = 1; els.push(x); } }); });
      if (!A) els = sortEls(els);
      var idx = {}; els.forEach(function (x, i) { idx[x] = i; });
      n = els.length; L = zeros(n);
      (pairs || []).concat(covers || []).forEach(function (p) { L[idx[p[0]]][idx[p[1]]] = true; });
      var before = countM(L);
      L = warshall(reflClosure(L)).M;
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) if (L[i][j] && L[j][i]) throw uerr("not a partial order: " + els[i] + " ≤ " + els[j] + " and " + els[j] + " ≤ " + els[i] + " (antisymmetry fails)");
      if (countM(L) > before) note.push("reflexive–transitive closure taken (" + (countM(L) - before) + " pairs added)");
      return { els: els, L: L, note: (covers ? "given by its Hasse diagram" : "given by pairs") + (note.length ? "; " + note.join("; ") : "") };
    }
    if (!A) throw uerr("give the set (A = {…}), D(n), P({…}), pairs: … or hasse: …");
    if (!rule) throw uerr("give the order, e.g. order: a | b");
    L = ruleMatrix(A, rule, ruleVarsN);
    var pm = propMap(L);
    if (!pm.partialOrder) {
      var bad = props(L, A).filter(function (p) { return ["reflexive", "antisymmetric", "transitive"].indexOf(p.key) >= 0 && !p.ok; })[0];
      throw uerr("'" + rule + "' is not a partial order on this set: not " + bad.key + " — " + bad.why);
    }
    return { els: A, L: L, note: kind || ("order: " + rule) };
  }
  function pc(m) { var c = 0; while (m) { m &= m - 1; c++; } return c; }

  function poset(els, L) {
    var n = els.length, i, j, k;
    var lt = function (a, b) { return a !== b && L[a][b]; };
    var covers = [];
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (lt(i, j)) {
      var direct = true;
      for (k = 0; k < n; k++) if (lt(i, k) && lt(k, j)) { direct = false; break; }
      if (direct) covers.push([i, j]);
    }
    // ranks: longest chain from a minimal element (topological by number of elements below)
    var below = els.map(function (_, x) { var c = 0; for (var y = 0; y < n; y++) if (lt(y, x)) c++; return c; });
    var ord = els.map(function (_, x) { return x; }).sort(function (a, b) { return below[a] - below[b]; });
    var rank = new Array(n).fill(0);
    ord.forEach(function (x) { covers.forEach(function (c) { if (c[1] === x && rank[c[0]] + 1 > rank[x]) rank[x] = rank[c[0]] + 1; }); });
    var minimal = [], maximal = [], least = -1, greatest = -1;
    for (i = 0; i < n; i++) {
      var hasBelow = false, hasAbove = false, allAbove = true, allBelow = true;
      for (j = 0; j < n; j++) { if (lt(j, i)) hasBelow = true; if (lt(i, j)) hasAbove = true; if (!L[i][j]) allAbove = false; if (!L[j][i]) allBelow = false; }
      if (!hasBelow) minimal.push(i);
      if (!hasAbove) maximal.push(i);
      if (allAbove) least = i;
      if (allBelow) greatest = i;
    }
    var P = { els: els, L: L, n: n, covers: covers, rank: rank, minimal: minimal, maximal: maximal, least: least, greatest: greatest };
    // lattice
    var join = [], meet = [], failPair = null;
    for (i = 0; i < n; i++) { join.push([]); meet.push([]); for (j = 0; j < n; j++) {
      var b = bounds(P, [i, j]); join[i][j] = b.lub; meet[i][j] = b.glb;
      if (!failPair && (b.lub < 0 || b.glb < 0)) failPair = { a: i, b: j, missing: b.lub < 0 ? "lub" : "glb", upper: b.upper, lower: b.lower };
    } }
    P.join = join; P.meet = meet; P.isLattice = n > 0 && !failPair; P.failPair = failPair;
    if (P.isLattice) {
      var ft = null, fm = null;
      for (i = 0; i < n && !ft; i++) for (j = 0; j < n && !ft; j++) for (k = 0; k < n; k++) {
        if (meet[i][join[j][k]] !== join[meet[i][j]][meet[i][k]]) { ft = [i, j, k]; break; }
      }
      for (i = 0; i < n && !fm; i++) for (j = 0; j < n && !fm; j++) for (k = 0; k < n; k++) {
        if (L[i][k] && join[i][meet[j][k]] !== meet[join[i][j]][k]) { fm = [i, j, k]; break; }
      }
      P.distributive = !ft; P.failTriple = ft; P.modular = !fm; P.failModular = fm;
      P.witness = ft ? findN5M3(P) : null;
      var z = least, o = greatest;
      P.complements = els.map(function (_, a) { var c = []; for (var x = 0; x < n; x++) if (meet[a][x] === z && join[a][x] === o) c.push(x); return c; });
      P.complemented = P.complements.every(function (c) { return c.length > 0; });
      P.boolean = P.distributive && P.complemented;
    }
    // height: longest chain
    var best = new Array(n).fill(1), prev = new Array(n).fill(-1);
    ord.forEach(function (x) { for (var y = 0; y < n; y++) if (lt(y, x) && best[y] + 1 > best[x]) { best[x] = best[y] + 1; prev[x] = y; } });
    var top = 0; for (i = 0; i < n; i++) if (best[i] > best[top]) top = i;
    var chain = []; if (n) for (var c = top; c >= 0; c = prev[c]) chain.unshift(c);
    P.height = n ? best[top] : 0; P.chain = chain;
    // width via Dilworth: n − maximum matching in the strict-order bipartite graph
    var matchR = new Array(n).fill(-1);
    function aug(u, vis) { for (var v = 0; v < n; v++) if (lt(u, v) && !vis[v]) { vis[v] = 1; if (matchR[v] < 0 || aug(matchR[v], vis)) { matchR[v] = u; return true; } } return false; }
    var mm = 0; for (i = 0; i < n; i++) if (aug(i, {})) mm++;
    P.width = n - mm;
    P.antichain = n <= 18 ? maxAntichain(P) : null;
    P.linext = n <= 20 ? linearExtensions(n, L) : null;
    return P;
  }
  function maxAntichain(P) {
    var n = P.n, best = [];
    (function rec(i, cur) {
      if (cur.length + (n - i) <= best.length) return;
      if (i === n) { if (cur.length > best.length) best = cur.slice(); return; }
      var ok = cur.every(function (x) { return !P.L[x][i] && !P.L[i][x]; });
      if (ok) { cur.push(i); rec(i + 1, cur); cur.pop(); }
      rec(i + 1, cur);
    })(0, []);
    return best;
  }
  function linearExtensions(n, L) {
    if (n === 0) return 1n;
    var pred = new Array(n).fill(0);
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (i !== j && L[j][i]) pred[i] |= (1 << j);
    var dp = new Array(1 << n).fill(0n); dp[0] = 1n;
    for (var s = 0; s < (1 << n); s++) {
      if (!dp[s]) continue;
      for (i = 0; i < n; i++) if (!(s & (1 << i)) && (pred[i] & s) === pred[i]) dp[s | (1 << i)] += dp[s];
    }
    return dp[(1 << n) - 1];
  }
  function bounds(P, S) {
    var n = P.n, L = P.L, upper = [], lower = [], i;
    for (i = 0; i < n; i++) {
      if (S.every(function (s) { return L[s][i]; })) upper.push(i);
      if (S.every(function (s) { return L[i][s]; })) lower.push(i);
    }
    var lub = -1, glb = -1;
    upper.forEach(function (u) { if (upper.every(function (v) { return L[u][v]; })) lub = u; });
    lower.forEach(function (u) { if (lower.every(function (v) { return L[v][u]; })) glb = u; });
    return { upper: upper, lower: lower, lub: lub, glb: glb };
  }
  function findN5M3(P) {
    var n = P.n, J = P.join, M = P.meet;
    if (n > 18) return null;
    var found = null;
    function closed(s) {
      for (var a = 0; a < s.length; a++) for (var b = 0; b < s.length; b++) {
        if (s.indexOf(J[s[a]][s[b]]) < 0 || s.indexOf(M[s[a]][s[b]]) < 0) return false;
      }
      return true;
    }
    (function rec(start, cur) {
      if (found) return;
      if (cur.length === 5) {
        if (!closed(cur)) return;
        var bot = -1, tp = -1;
        cur.forEach(function (x) { if (cur.every(function (y) { return P.L[x][y]; })) bot = x; if (cur.every(function (y) { return P.L[y][x]; })) tp = x; });
        var mid = cur.filter(function (x) { return x !== bot && x !== tp; });
        if (bot < 0 || tp < 0 || mid.length !== 3) return;
        var comp = 0;
        for (var a = 0; a < 3; a++) for (var b = a + 1; b < 3; b++) if (P.L[mid[a]][mid[b]] || P.L[mid[b]][mid[a]]) comp++;
        if (comp === 0) found = { type: "M3", els: cur.slice(), bottom: bot, top: tp, mid: mid };
        else if (comp === 1) found = { type: "N5", els: cur.slice(), bottom: bot, top: tp, mid: mid };
        return;
      }
      for (var i = start; i < n; i++) { cur.push(i); rec(i + 1, cur); cur.pop(); if (found) return; }
    })(0, []);
    return found;
  }

  /* ---------------- Hasse drawing ---------------- */
  function hasseSVG(labels, covers, opt) {
    opt = opt || {};
    var n = labels.length;
    if (!n) return '<div class="w-note">(empty poset)</div>';
    var lowers = labels.map(function () { return []; }), uppers = labels.map(function () { return []; });
    covers.forEach(function (c) { uppers[c[0]].push(c[1]); lowers[c[1]].push(c[0]); });
    var rank = new Array(n).fill(0), changed = true, guard = 0;
    while (changed && guard++ < n + 2) { changed = false; covers.forEach(function (c) { if (rank[c[1]] < rank[c[0]] + 1) { rank[c[1]] = rank[c[0]] + 1; changed = true; } }); }
    var maxR = Math.max.apply(null, rank), layers = [];
    for (var r = 0; r <= maxR; r++) layers.push([]);
    for (var i = 0; i < n; i++) layers[rank[i]].push(i);
    var W = labels.map(function (l) { return Math.max(30, String(l).length * 7.6 + 14); }), H = 26;
    var pos = new Array(n);
    function setPos() { layers.forEach(function (Ls) { Ls.forEach(function (v, j) { pos[v] = j; }); }); }
    setPos();
    function bary(v, nb) { var a = nb[v]; if (!a.length) return pos[v]; return a.reduce(function (s, u) { return s + pos[u] / Math.max(1, layers[rank[u]].length); }, 0) / a.length * 1000; }
    for (var sweep = 0; sweep < 6; sweep++) {
      var up = sweep % 2 === 0;
      for (var q = 1; q <= maxR; q++) {
        var rr = up ? q : maxR - q, nb = up ? lowers : uppers;
        var keys = {}; layers[rr].forEach(function (v) { keys[v] = bary(v, nb); });
        var norm = {}; layers[rr].forEach(function (v) { norm[v] = nb[v].length ? keys[v] : pos[v] / Math.max(1, layers[rr].length) * 1000; });
        layers[rr].sort(function (a, b) { return norm[a] - norm[b] || a - b; });
        layers[rr].forEach(function (v, j) { pos[v] = j; });
      }
    }
    var gapX = opt.gapX || 26, gapY = opt.gapY || 64, X = new Array(n), widest = 0;
    layers.forEach(function (Ls) { var w = Ls.reduce(function (s, v) { return s + W[v]; }, 0) + gapX * (Ls.length - 1); if (w > widest) widest = w; });
    layers.forEach(function (Ls) {
      var w = Ls.reduce(function (s, v) { return s + W[v]; }, 0) + gapX * (Ls.length - 1), x = (widest - w) / 2;
      Ls.forEach(function (v) { X[v] = x + W[v] / 2; x += W[v] + gapX; });
    });
    function relax(Ls, want) {
      for (var j = 0; j < Ls.length; j++) { var w = want(Ls[j]); if (w != null) X[Ls[j]] = (X[Ls[j]] + w) / 2; }
      for (j = 1; j < Ls.length; j++) { var a = Ls[j - 1], b = Ls[j], mn = X[a] + W[a] / 2 + gapX + W[b] / 2; if (X[b] < mn) X[b] = mn; }
    }
    for (var it = 0; it < 4; it++) {
      for (r = 1; r <= maxR; r++) relax(layers[r], function (v) { return lowers[v].length ? lowers[v].reduce(function (s, u) { return s + X[u]; }, 0) / lowers[v].length : null; });
      for (r = maxR - 1; r >= 0; r--) relax(layers[r], function (v) { return uppers[v].length ? uppers[v].reduce(function (s, u) { return s + X[u]; }, 0) / uppers[v].length : null; });
    }
    var minX = Infinity, maxX = -Infinity;
    for (i = 0; i < n; i++) { minX = Math.min(minX, X[i] - W[i] / 2); maxX = Math.max(maxX, X[i] + W[i] / 2); }
    var pad = 12;
    for (i = 0; i < n; i++) X[i] += pad - minX;
    var totalW = maxX - minX + 2 * pad, totalH = maxR * gapY + H + 2 * pad;
    function Y(v) { return pad + H / 2 + (maxR - rank[v]) * gapY; }
    var s = '<svg class="hasse-svg" viewBox="0 0 ' + Math.ceil(totalW) + " " + Math.ceil(totalH) + '" style="max-width:' + Math.min(Math.ceil(totalW * 1.15), opt.maxW || 760) + 'px" role="img" aria-label="' + esc(opt.title || "Hasse diagram") + '">';
    covers.forEach(function (c) {
      var hl = opt.edgeCls && opt.edgeCls(c[0], c[1]);
      s += '<line class="ge' + (hl ? " " + hl : "") + '" x1="' + X[c[0]].toFixed(1) + '" y1="' + (Y(c[0]) - H / 2).toFixed(1) + '" x2="' + X[c[1]].toFixed(1) + '" y2="' + (Y(c[1]) + H / 2).toFixed(1) + '"/>';
    });
    for (i = 0; i < n; i++) {
      var cls = (opt.cls && opt.cls[i]) || "";
      s += '<rect class="gv ' + cls + '" x="' + (X[i] - W[i] / 2).toFixed(1) + '" y="' + (Y(i) - H / 2).toFixed(1) + '" width="' + W[i].toFixed(1) + '" height="' + H + '" rx="13"/>';
      s += '<text class="gl" x="' + X[i].toFixed(1) + '" y="' + Y(i).toFixed(1) + '">' + esc(labels[i]) + "</text>";
    }
    return s + "</svg>";
  }

  /* ---------------- relation digraph drawing ---------------- */
  function digraphSVG(A, M, opt) {
    opt = opt || {};
    var n = A.length, r = 15, maxL = Math.max.apply(null, A.map(function (x) { return String(x).length; }).concat([1]));
    if (maxL > 2) r = Math.min(26, 8 + maxL * 3.6);
    var R = n <= 1 ? 0 : Math.max(60, (n * (2 * r + 22)) / (2 * Math.PI)), cx = R + r + 34, cy = R + r + 34;
    var P = A.map(function (_, i) { var t = -Math.PI / 2 + 2 * Math.PI * i / Math.max(n, 1); return [cx + R * Math.cos(t), cy + R * Math.sin(t)]; });
    var W = 2 * cx, H = 2 * cy;
    var s = '<svg class="rel-svg" viewBox="0 0 ' + Math.ceil(W) + " " + Math.ceil(H) + '" style="max-width:' + Math.min(Math.ceil(W * 1.1), 520) + 'px" role="img" aria-label="' + esc(opt.title || "relation digraph") + '">';
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      if (!M[i][j]) continue;
      var cls = opt.edgeCls ? opt.edgeCls(i, j) : "";
      var mk = cls && cls.indexOf("hl") >= 0 ? "url(#arr-c3)" : "url(#arr)";
      if (i === j) {
        var dx = P[i][0] - cx, dy = P[i][1] - cy, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = n === 1 ? 0 : dx / d, uy = n === 1 ? -1 : dy / d;
        var lx = P[i][0] + ux * (r + 10), ly = P[i][1] + uy * (r + 10);
        s += '<circle class="ge ' + cls + '" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="11"/>';
        continue;
      }
      var x1 = P[i][0], y1 = P[i][1], x2 = P[j][0], y2 = P[j][1], ddx = x2 - x1, ddy = y2 - y1, len = Math.sqrt(ddx * ddx + ddy * ddy);
      var ex = ddx / len, ey = ddy / len;
      if (M[j][i]) {
        var nx = -ey, ny = ex, off = 14;
        var sx = x1 + ex * r + nx * 5, sy = y1 + ey * r + ny * 5, tx = x2 - ex * (r + 2) + nx * 5, ty = y2 - ey * (r + 2) + ny * 5;
        var mx = (x1 + x2) / 2 + nx * off, my = (y1 + y2) / 2 + ny * off;
        s += '<path class="ge ' + cls + '" d="M' + sx.toFixed(1) + "," + sy.toFixed(1) + " Q" + mx.toFixed(1) + "," + my.toFixed(1) + " " + tx.toFixed(1) + "," + ty.toFixed(1) + '" marker-end="' + mk + '"/>';
      } else {
        s += '<line class="ge ' + cls + '" x1="' + (x1 + ex * r).toFixed(1) + '" y1="' + (y1 + ey * r).toFixed(1) + '" x2="' + (x2 - ex * (r + 2)).toFixed(1) + '" y2="' + (y2 - ey * (r + 2)).toFixed(1) + '" marker-end="' + mk + '"/>';
      }
    }
    for (i = 0; i < n; i++) {
      s += '<circle class="gv ' + ((opt.cls && opt.cls[i]) || "") + '" cx="' + P[i][0].toFixed(1) + '" cy="' + P[i][1].toFixed(1) + '" r="' + r + '"/>';
      s += '<text class="gl" x="' + P[i][0].toFixed(1) + '" y="' + P[i][1].toFixed(1) + '">' + esc(A[i]) + "</text>";
    }
    return s + "</svg>";
  }

  /* ---------------- HTML helpers ---------------- */
  function matHTML(M, A, opt) {
    opt = opt || {};
    var fresh = {}; (opt.fresh || []).forEach(function (p) { fresh[p[0] + "," + p[1]] = 1; });
    var h = '<div class="tbl-wrap bm-wrap"><table class="bmat">' + (opt.caption ? "<caption>" + opt.caption + "</caption>" : "") + "<thead><tr><th></th>" +
      A.map(function (x, j) { return '<th' + (opt.k === j ? ' class="kk"' : "") + ">" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>";
    M.forEach(function (row, i) {
      h += "<tr><th" + (opt.k === i ? ' class="kk"' : "") + ">" + esc(A[i]) + "</th>" + row.map(function (v, j) {
        var c = fresh[i + "," + j] ? "new" : (v ? "on" : "off");
        if (opt.k != null && (opt.k === i || opt.k === j)) c += " kk";
        return '<td class="' + c + '">' + (v ? 1 : 0) + "</td>";
      }).join("") + "</tr>";
    });
    return h + "</tbody></table></div>";
  }
  function verdicts(list) {
    return '<div class="verdict-row">' + list.map(function (p) { return '<span class="' + (p.ok ? "yes" : "no") + '" title="' + esc(p.why || "") + '">' + (p.ok ? "✓ " : "✗ ") + esc(p.name) + "</span>"; }).join("") + "</div>";
  }
  function nt(x) { return '<span class="nt">' + esc(x) + "</span>"; }
  function sec(title, html) { return '<div class="w-section"><h5>' + title + "</h5>" + html + "</div>"; }
  function setStr(arr) { return "{" + arr.join(", ") + "}"; }
  function shows(host, def) { var s = host.getAttribute("data-show"); return (s || def).split(/[\s,]+/).filter(Boolean); }

  /* ================================================================
     WIDGET: rel-calc
     ================================================================ */
  function renderRel(text, out, host) {
    var P = parseRel(text), A = P.A, show = shows(host, "matrix graph props closure classes compose"), steps = host.getAttribute("data-steps") === "1";
    var h = "";
    P.order.forEach(function (name, ri) {
      var M = P.rels[name];
      var head = "<p><b>" + esc(name) + "</b> on " + esc(P.setName) + " = " + esc(setStr(A)) + (M.rule ? " defined by <code>" + esc(M.rule) + "</code>" : "") +
        ": |" + esc(name) + "| = " + countM(M) + " pairs" + (countM(M) && countM(M) <= 40 ? " — " + esc(setStr(pairsOf(M, A))) : "") + "</p>";
      h += head;
      if (show.indexOf("matrix") >= 0 || show.indexOf("graph") >= 0) {
        h += '<div class="rel-row">' + (show.indexOf("matrix") >= 0 ? matHTML(M, A, { caption: "M<sub>" + esc(name) + "</sub>" }) : "") +
          (show.indexOf("graph") >= 0 ? '<div class="rel-fig">' + digraphSVG(A, M, { title: "digraph of " + name }) + "</div>" : "") + "</div>";
      }
      if (show.indexOf("props") >= 0) {
        var pr = props(M, A);
        h += sec("Properties of " + nt(name), verdicts(pr) + U.table(["Property", "Holds?", "Reason / witness"], pr.map(function (p) {
          return [p.name, p.ok ? '<span class="ok">yes</span>' : '<span class="bad">no</span>', esc(p.why)];
        })));
      }
      if (show.indexOf("closure") >= 0) {
        var rc = reflClosure(M), sc = symClosure(M), w = warshall(M), eqc = warshall(sc.map(function (r, i) { return r.map(function (v, j) { return v || i === j; }); })).M;
        var diff = function (X) { var o = []; X.forEach(function (r, i) { r.forEach(function (v, j) { if (v && !M[i][j]) o.push([i, j]); }); }); return o; };
        var line = function (lbl, X) { var d = diff(X); return "<li><b>" + lbl + "</b>: adds " + d.length + " pair" + (d.length === 1 ? "" : "s") + (d.length && d.length <= 30 ? " " + esc(setStr(d.map(function (p) { return "(" + A[p[0]] + ", " + A[p[1]] + ")"; }))) : "") + "</li>"; };
        var c = "<ul>" + line("Reflexive closure", rc) + line("Symmetric closure", sc) + line("Transitive closure (Warshall)", w.M) + line("Equivalence closure (smallest equivalence ⊇ " + esc(name) + ")", eqc) + "</ul>";
        c += '<div class="rel-row">' + matHTML(w.M, A, { caption: esc(name) + "<sup>+</sup> (transitive closure)", fresh: diff(w.M) }) + "</div>";
        if (steps) {
          c += '<div class="w-note">Warshall: W<sub>k</sub>[i][j] = W<sub>k−1</sub>[i][j] ∨ (W<sub>k−1</sub>[i][k] ∧ W<sub>k−1</sub>[k][j]). Orange = new in this step; the k-th row and column are marked.</div><div class="rel-row warshall">' +
            w.steps.map(function (st) { return matHTML(st.M, A, { caption: "W<sub>" + (st.k + 1) + "</sub> (k = " + esc(A[st.k]) + ", +" + st.fresh.length + ")", fresh: st.fresh, k: st.k }); }).join("") + "</div>";
        }
        h += sec("Closures of " + nt(name), c);
      }
      if (show.indexOf("classes") >= 0) {
        var cl = classes(M);
        if (cl) h += sec("Equivalence classes of " + nt(name), "<p>" + cl.length + " class" + (cl.length === 1 ? "" : "es") + " — the partition " +
          esc("{ " + cl.map(function (c) { return setStr(c.map(function (i) { return A[i]; })); }).join(", ") + " }") + "</p>" +
          '<div class="eq-classes">' + cl.map(function (c, k) { return '<span class="eq-class c' + (k % 6 + 1) + '">[' + esc(A[c[0]]) + "] = " + esc(setStr(c.map(function (i) { return A[i]; }))) + "</span>"; }).join("") + "</div>");
      }
      if (ri < P.order.length - 1) h += '<hr class="w-hr">';
    });
    if (show.indexOf("compose") >= 0 && P.order.length >= 2) {
      var Rn = P.order[0], Sn = P.order[1], R = P.rels[Rn], S = P.rels[Sn], C = compose(R, S), C2 = compose(S, R);
      h += sec("Composition and inverse", "<p>Composite <b>" + esc(Rn) + " then " + esc(Sn) + "</b> = {(a, c) | ∃b: (a, b) ∈ " + esc(Rn) + ", (b, c) ∈ " + esc(Sn) + "} (Rosen writes this " + esc(Sn) + " ∘ " + esc(Rn) + "; Boolean product M<sub>" + esc(Rn) + "</sub> ⊙ M<sub>" + esc(Sn) + "</sub>) = " + esc(setStr(pairsOf(C, A))) + "</p>" +
        "<p><b>" + esc(Sn) + " then " + esc(Rn) + "</b> = " + esc(setStr(pairsOf(C2, A))) + (JSON.stringify(C) === JSON.stringify(C2) ? " (same)" : " (different: composition is not commutative)") + "</p>" +
        '<div class="rel-row">' + matHTML(C, A, { caption: esc(Rn) + " then " + esc(Sn) }) + matHTML(C2, A, { caption: esc(Sn) + " then " + esc(Rn) }) + "</div>" +
        "<p>Inverse " + esc(Rn) + "<sup>−1</sup> = " + esc(setStr(pairsOf(inverse(R), A))) + "</p>");
    } else if (show.indexOf("compose") >= 0 && P.order.length === 1) {
      var M0 = P.rels[P.order[0]];
      h += sec("Powers and inverse", "<p>" + esc(P.order[0]) + "<sup>2</sup> = " + esc(P.order[0]) + " ∘ " + esc(P.order[0]) + " = " + esc(setStr(pairsOf(compose(M0, M0), A))) + "</p><p>" + esc(P.order[0]) + "<sup>−1</sup> = " + esc(setStr(pairsOf(inverse(M0), A))) + "</p>");
    }
    out.innerHTML = h;
  }
  DM.register("rel-calc", function (host) {
    var text = U.widgetSrc(host), body = U.shell(host, "Relation calculator");
    U.editor(body, text, function (t, out) { renderRel(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });
  function withShared(text, a) { var id = a && a["data-src"]; return id && DM.__shared && DM.__shared[id] != null ? DM.__shared[id] + "\n" + text : text; }
  DM.validate["rel-calc"] = function (text, a) {
    try { parseRel(withShared(text, a)); return []; } catch (e) { return [e.message]; }
  };

  /* ================================================================
     WIDGET: set-count
     ================================================================ */
  DM.register("set-count", function (host) {
    var n0 = +(host.getAttribute("data-n") || 3), m0 = +(host.getAttribute("data-m") || 2);
    var show = shows(host, "rel func ops");
    var body = U.shell(host, "How many relations / functions / operations?");
    body.innerHTML = '<div class="w-controls">' + U.field("n = |A|", '<input type="number" class="sc-n" min="0" max="12" value="' + n0 + '">') +
      (show.indexOf("func") >= 0 ? U.field("m = |B|", '<input type="number" class="sc-m" min="0" max="12" value="' + m0 + '">') : "") + '</div><div class="sc-out"></div>';
    var out = U.$(".sc-out", body);
    function fmtB(v) { if (v == null) return "—"; var s = v.toString(); return s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : s; }
    function rows(list, brute) {
      return list.map(function (r) {
        var chk = brute && brute[r.key] != null ? (r.v != null && brute[r.key] === r.v ? '<span class="ok">✓ ' + fmtB(brute[r.key]) + "</span>" : '<span class="bad">✗ ' + fmtB(brute[r.key]) + "</span>") : '<span class="muted">—</span>';
        return [esc(r.label), "<code>" + esc(r.formula) + "</code>", "<b>" + fmtB(r.v) + "</b>", chk];
      });
    }
    function go() {
      var n = Math.max(0, Math.min(12, +U.$(".sc-n", body).value || 0)), mEl = U.$(".sc-m", body), m = mEl ? Math.max(0, Math.min(12, +mEl.value || 0)) : m0;
      var h = "";
      if (show.indexOf("rel") >= 0) h += sec("Relations on an n-set (n = " + n + ")", U.table(["Kind", "Formula", "Count", "Brute force"], rows(relCounts(n), bruteRel(n))) + (n > 4 ? '<div class="w-note">Brute-force check runs for n ≤ 4.</div>' : ""));
      if (show.indexOf("func") >= 0) h += sec("Functions (|A| = n = " + n + ", |B| = m = " + m + ")", U.table(["Kind", "Formula", "Count", "Brute force"], rows(funcCounts(n, m), bruteFunc(n, m))));
      if (show.indexOf("ops") >= 0) h += sec("Binary operations on an n-set (n = " + n + ")", U.table(["Kind", "Formula", "Count", "Brute force"], rows(opCounts(n), bruteOps(n))) + '<div class="w-note">Brute-force check runs for n ≤ 3.</div>');
      out.innerHTML = h;
    }
    body.addEventListener("input", go);
    go();
  });

  /* ================================================================
     WIDGET: poset
     ================================================================ */
  function parseSub(s, els) {
    if (!s) return null;
    var idx = {}; els.forEach(function (x, i) { idx[x] = i; });
    var parts = splitTop(String(s).trim(), ",");
    if (parts.length === 1 && !(parts[0] in idx) && /^\{.*\}$/.test(parts[0])) parts = splitTop(parts[0].slice(1, -1), ",");
    return parts.map(function (x) {
      if (!(x in idx)) throw uerr("data-sub element " + x + " is not in the poset");
      return idx[x];
    });
  }
  function renderPoset(text, out, host) {
    var Q = parsePoset(text), els = Q.els, n = els.length;
    if (n > 40) throw uerr("poset too large to draw (" + n + " elements, max 40)");
    var P = poset(els, Q.L), sub = parseSub(host.getAttribute("data-sub"), els), show = shows(host, "hasse extremes bounds lattice tables complements chains");
    var cls = {}, b = null;
    if (sub) { b = bounds(P, sub); sub.forEach(function (i) { cls[i] = "c3"; }); if (b.lub >= 0) cls[b.lub] = "c2"; if (b.glb >= 0) cls[b.glb] = "c2"; }
    var L = function (arr) { return setStr(arr.map(function (i) { return els[i]; })); };
    var h = "<p>" + esc(Q.note) + " · " + n + " elements · " + P.covers.length + " cover relations (Hasse edges)</p>";
    if (show.indexOf("hasse") >= 0) h += '<div class="hasse-fig">' + hasseSVG(els, P.covers, { cls: cls }) + "</div>" + (sub ? '<div class="w-note">Orange = the subset S; green = its lub / glb.</div>' : "");
    if (show.indexOf("extremes") >= 0) h += sec("Extremal elements", U.table(null, [
      ["Minimal", esc(L(P.minimal))], ["Maximal", esc(L(P.maximal))],
      ["Least (minimum)", P.least >= 0 ? esc(els[P.least]) : "none"], ["Greatest (maximum)", P.greatest >= 0 ? esc(els[P.greatest]) : "none"]]));
    if (sub && show.indexOf("bounds") >= 0) h += sec("Bounds of S = " + nt(L(sub)), U.table(null, [
      ["Upper bounds", esc(L(b.upper)) || "∅"], ["Least upper bound (lub, sup)", b.lub >= 0 ? "<b>" + esc(els[b.lub]) + "</b>" : '<span class="bad">does not exist</span>'],
      ["Lower bounds", esc(L(b.lower))], ["Greatest lower bound (glb, inf)", b.glb >= 0 ? "<b>" + esc(els[b.glb]) + "</b>" : '<span class="bad">does not exist</span>']]));
    if (show.indexOf("lattice") >= 0) {
      var vs = [{ name: "Lattice", ok: P.isLattice }];
      var lh = "";
      if (!P.isLattice) {
        var f = P.failPair;
        lh = "<p>Not a lattice: the pair {" + esc(els[f.a]) + ", " + esc(els[f.b]) + "} has no " + (f.missing === "lub" ? "least upper bound (upper bounds " + esc(L(f.upper)) + ")" : "greatest lower bound (lower bounds " + esc(L(f.lower)) + ")") + ".</p>";
      } else {
        vs.push({ name: "Bounded (0 = " + els[P.least] + ", 1 = " + els[P.greatest] + ")", ok: true });
        vs.push({ name: "Distributive", ok: P.distributive });
        vs.push({ name: "Modular", ok: P.modular });
        vs.push({ name: "Complemented", ok: P.complemented });
        vs.push({ name: "Boolean algebra", ok: P.boolean });
        if (!P.distributive) {
          var t = P.failTriple;
          lh += "<p>Distributivity fails for a = " + esc(els[t[0]]) + ", b = " + esc(els[t[1]]) + ", c = " + esc(els[t[2]]) + ": a ∧ (b ∨ c) = " + esc(els[P.meet[t[0]][P.join[t[1]][t[2]]]]) +
            " but (a ∧ b) ∨ (a ∧ c) = " + esc(els[P.join[P.meet[t[0]][t[1]]][P.meet[t[0]][t[2]]]]) + ".</p>";
          if (P.witness) lh += "<p>Sublattice isomorphic to <b>" + P.witness.type + "</b>: " + esc(L(P.witness.els)) + " (bottom " + esc(els[P.witness.bottom]) + ", top " + esc(els[P.witness.top]) + ").</p>";
        }
      }
      h += sec("Lattice tests", verdicts(vs) + lh);
      if (P.isLattice && show.indexOf("tables") >= 0 && n <= 16) {
        var tb = function (T, op) { return U.table([op].concat(els.map(esc)), els.map(function (x, i) { return ["<b>" + esc(x) + "</b>"].concat(T[i].map(function (k) { return esc(els[k]); })); }), { cls: "optab" }); };
        h += sec("Join (∨ = lub) and meet (∧ = glb) tables", '<div class="rel-row">' + tb(P.join, "∨") + tb(P.meet, "∧") + "</div>");
      }
      if (P.isLattice && show.indexOf("complements") >= 0) h += sec("Complements (a ∧ b = 0, a ∨ b = 1)", U.table(["Element", "Complement(s)", "#"], els.map(function (x, i) {
        var c = P.complements[i]; return [esc(x), c.length ? esc(L(c)) : '<span class="bad">none</span>', String(c.length)];
      })));
    }
    if (show.indexOf("chains") >= 0) h += sec("Chains, antichains, linear extensions", U.table(null, [
      ["Height (longest chain)", P.height + " — e.g. " + esc(P.chain.map(function (i) { return els[i]; }).join(" < "))],
      ["Width (largest antichain)", P.width + (P.antichain ? " — e.g. " + esc(L(P.antichain)) : "")],
      ["Total order?", P.width <= 1 ? '<span class="ok">yes (a chain)</span>' : "no"],
      ["Linear extensions (topological sorts)", P.linext != null ? "<b>" + P.linext.toString() + "</b>" : "n > 20: not computed"]]) +
      '<div class="w-note">Dilworth: width = minimum number of chains covering the poset; Mirsky: height = minimum number of antichains.</div>');
    out.innerHTML = h;
  }
  DM.register("poset", function (host) {
    var text = U.widgetSrc(host), body = U.shell(host, "Poset / lattice analyser");
    U.editor(body, text, function (t, out) { renderPoset(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });
  DM.validate["poset"] = function (text, a) {
    try { var Q = parsePoset(withShared(text, a)); if (a && a["data-sub"]) parseSub(a["data-sub"], Q.els); return []; } catch (e) { return [e.message]; }
  };

  /* ================================================================
     WIDGET: func-calc
     ================================================================ */
  function parseFunc(text) {
    var lines = U.srcText({ textContent: text }), sets = {}, fns = {}, order = [];
    lines.forEach(function (l) {
      var m;
      if ((m = /^([a-z]\w*)\s*\(\s*(\w+)\s*\)\s*=\s*(.+)$/.exec(l))) { fns[m[1]] = { name: m[1], v: m[2], rule: m[3] }; order.push(m[1]); return; }
      if ((m = /^([A-Za-z]\w*)\s*=\s*(.+)$/.exec(l))) {
        if (m[2].indexOf("(") >= 0 && /^[a-z]/.test(m[1])) { fns[m[1]] = { name: m[1], pairs: parsePairs(m[2]) }; order.push(m[1]); }
        else sets[m[1]] = parseElems(m[2]);
        return;
      }
      throw uerr("cannot read line: " + l);
    });
    if (!order.length) throw uerr("no function given (f = {(1, a), …} or f(x) = …)");
    if (!sets.A) throw uerr("give the domain A = {…}");
    var fname = order[0], gname = order[1];
    function build(spec, dom) {
      var map = dom.map(function () { return []; }), idx = {}; dom.forEach(function (x, i) { idx[x] = i; });
      if (spec.pairs) spec.pairs.forEach(function (p) {
        if (!(p[0] in idx)) throw uerr(spec.name + ": (" + p[0] + ", " + p[1] + ") — " + p[0] + " is not in the domain");
        map[idx[p[0]]].push(p[1]);
      });
      else {
        var c = DM.expr.compile(spec.rule);
        dom.forEach(function (x, i) { var env = {}; env[spec.v] = val(x); var y = c.fn(env); if (typeof y === "boolean") y = y ? 1 : 0; if (typeof y === "number" && !isFinite(y)) throw uerr(spec.name + "(" + x + ") is undefined"); map[i].push(String(y)); });
      }
      return map;
    }
    var Bset = sets.B || null;
    var F = { name: fname, A: sets.A, B: Bset, map: build(fns[fname], sets.A), rule: fns[fname].rule };
    if (!F.B) { var seen = {}, b = []; F.map.forEach(function (ys) { ys.forEach(function (y) { if (!seen[y]) { seen[y] = 1; b.push(y); } }); }); F.B = sortEls(b); F.Bimplicit = true; }
    var res = { f: F };
    if (gname) {
      var G = { name: gname, A: F.B, B: sets.C || null, map: build(fns[gname], F.B), rule: fns[gname].rule };
      if (!G.B) { var s2 = {}, c2 = []; G.map.forEach(function (ys) { ys.forEach(function (y) { if (!s2[y]) { s2[y] = 1; c2.push(y); } }); }); G.B = sortEls(c2); G.Bimplicit = true; }
      res.g = G;
    }
    return res;
  }
  function funcInfo(F) {
    var A = F.A, B = F.B, inB = {}; B.forEach(function (y) { inB[y] = 1; });
    var info = { total: true, single: true, outside: [], missing: [], multi: [] };
    F.map.forEach(function (ys, i) {
      if (!ys.length) { info.total = false; info.missing.push(A[i]); }
      if (ys.length > 1) { info.single = false; info.multi.push(A[i]); }
      ys.forEach(function (y) { if (!inB[y]) info.outside.push(A[i] + " ↦ " + y); });
    });
    info.isFunction = info.total && info.single && !info.outside.length;
    var range = [], seen = {};
    F.map.forEach(function (ys) { ys.forEach(function (y) { if (!seen[y]) { seen[y] = 1; range.push(y); } }); });
    info.range = B.filter(function (y) { return seen[y]; }).concat(range.filter(function (y) { return !inB[y]; }));
    if (info.isFunction) {
      var first = {}; info.injective = true;
      F.map.forEach(function (ys, i) { var y = ys[0]; if (first[y] != null && info.injective) { info.injective = false; info.injWhy = F.name + "(" + A[first[y]] + ") = " + F.name + "(" + A[i] + ") = " + y; } if (first[y] == null) first[y] = i; });
      var miss = B.filter(function (y) { return !seen[y]; });
      info.surjective = !miss.length; info.surjWhy = miss.length ? miss.join(", ") + " ha" + (miss.length === 1 ? "s" : "ve") + " no preimage" : "";
      info.bijective = info.injective && info.surjective;
      if (info.bijective) info.inverse = B.map(function (y) { return [y, A[first[y]]]; });
    }
    return info;
  }
  function arrowSVG(cols, maps) {
    // cols: [{name, els}], maps: [{from: colIdx, map: [[targets]], name}]
    var colW = 150, rowH = 30, top = 34, nmax = Math.max.apply(null, cols.map(function (c) { return c.els.length; }).concat([1]));
    var H = top + nmax * rowH + 22, W = cols.length * colW + (cols.length - 1) * 60;
    var X = cols.map(function (_, k) { return 75 + k * (colW + 60); });
    var Y = cols.map(function (c) { var off = (nmax - c.els.length) * rowH / 2; return c.els.map(function (_, i) { return top + 16 + off + i * rowH; }); });
    var s = '<svg class="func-svg" viewBox="0 0 ' + W + " " + H + '" style="max-width:' + Math.min(W * 1.1, 640) + 'px" role="img" aria-label="arrow diagram">';
    cols.forEach(function (c, k) {
      var x = X[k];
      s += '<rect class="box c' + (k + 1) + '" x="' + (x - 48) + '" y="' + (top - 6) + '" width="96" height="' + (nmax * rowH + 12) + '" rx="40"/>';
      s += '<text class="txt mid bold" x="' + x + '" y="' + (top - 14) + '">' + esc(c.name) + "</text>";
    });
    maps.forEach(function (mp) {
      var a = mp.from, b = a + 1, idxB = {}; cols[b].els.forEach(function (y, i) { idxB[y] = i; });
      mp.map.forEach(function (ys, i) {
        ys.forEach(function (y) {
          if (!(y in idxB)) return;
          var x1 = X[a] + 22, y1 = Y[a][i], x2 = X[b] - 26, y2 = Y[b][idxB[y]];
          s += '<line class="ge' + (mp.cls ? " " + mp.cls : "") + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" marker-end="url(#arr)"/>';
        });
      });
    });
    cols.forEach(function (c, k) {
      c.els.forEach(function (e, i) {
        s += '<circle class="fdot" cx="' + (X[k] + (k === 0 ? 16 : -20)) + '" cy="' + Y[k][i] + '" r="2.6"/>';
        s += '<text class="txt mid mono small" x="' + (X[k] + (k === 0 ? -6 : 4)) + '" y="' + (Y[k][i] + 4) + '">' + esc(e) + "</text>";
      });
    });
    return s + "</svg>";
  }
  function renderFunc(text, out) {
    var R = parseFunc(text), F = R.f, I = funcInfo(F), h = "";
    var cols = [{ name: "A", els: F.A }, { name: F.Bimplicit ? "range" : "B", els: F.B }], maps = [{ from: 0, map: F.map }];
    if (R.g) { cols.push({ name: R.g.Bimplicit ? "range of " + R.g.name : "C", els: R.g.B }); maps.push({ from: 1, map: R.g.map, cls: "c4" }); }
    h += '<div class="func-fig">' + arrowSVG(cols, maps) + "</div>";
    function block(Fx, Ix, dom, cod) {
      var v = [{ name: "Function (total, single-valued, into " + cod + ")", ok: Ix.isFunction }];
      var why = [];
      if (Ix.missing.length) why.push("no image for " + Ix.missing.join(", "));
      if (Ix.multi.length) why.push("several images for " + Ix.multi.join(", "));
      if (Ix.outside.length) why.push("values outside " + cod + ": " + Ix.outside.join(", "));
      if (Ix.isFunction) {
        v.push({ name: "Injective (one-to-one)", ok: Ix.injective }, { name: "Surjective (onto)", ok: Ix.surjective }, { name: "Bijective", ok: Ix.bijective });
        if (!Ix.injective) why.push("not injective: " + Ix.injWhy);
        if (!Ix.surjective) why.push("not onto: " + Ix.surjWhy);
      }
      var x = "<p><b>" + esc(Fx.name) + "</b>: " + dom + " → " + cod + (Fx.rule ? " defined by <code>" + esc(Fx.rule) + "</code>" : "") + "</p>" + verdicts(v);
      if (why.length) x += "<ul>" + why.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul>";
      x += "<p>Range (image) = " + esc(setStr(Ix.range)) + " (" + Ix.range.length + " element" + (Ix.range.length === 1 ? "" : "s") + ")</p>";
      if (Ix.inverse) x += "<p>Inverse " + esc(Fx.name) + "<sup>−1</sup> = " + esc(setStr(Ix.inverse.map(function (p) { return "(" + p[0] + ", " + p[1] + ")"; }))) + "</p>";
      return x;
    }
    h += sec("Function " + nt(F.name), block(F, I, "A", F.Bimplicit ? "its range" : "B"));
    if (R.g) {
      var G = R.g, IG = funcInfo(G);
      h += sec("Function " + nt(G.name), block(G, IG, F.Bimplicit ? "range of " + F.name : "B", G.Bimplicit ? "its range" : "C"));
      if (I.isFunction && IG.isFunction) {
        var idxB = {}; F.B.forEach(function (y, i) { idxB[y] = i; });
        var comp = { name: G.name + "∘" + F.name, A: F.A, B: G.B, map: F.map.map(function (ys) { return G.map[idxB[ys[0]]].slice(); }) };
        var IC = funcInfo(comp);
        h += sec("Composition " + nt(comp.name) + " (apply " + nt(F.name) + " first)", U.table(["a", F.name + "(a)", comp.name + "(a)"], F.A.map(function (a, i) { return [esc(a), esc(F.map[i][0]), esc(comp.map[i][0])]; })) +
          verdicts([{ name: "Injective", ok: IC.injective }, { name: "Surjective", ok: IC.surjective }, { name: "Bijective", ok: IC.bijective }]) +
          '<div class="w-note">Facts: g∘f injective ⇒ f injective; g∘f surjective ⇒ g surjective; both injective (surjective) ⇒ g∘f injective (surjective).</div>');
      }
    }
    out.innerHTML = h;
  }
  DM.register("func-calc", function (host) {
    var text = U.widgetSrc(host), body = U.shell(host, "Function analyser");
    U.editor(body, text, function (t, out) { renderFunc(t, out); }, { static: host.getAttribute("data-static") === "1" });
  });
  DM.validate["func-calc"] = function (text, a) { try { parseFunc(withShared(text, a)); return []; } catch (e) { return [e.message]; } };

  DM.eng.sets = {
    splitTop: splitTop, parseElems: parseElems, parsePairs: parsePairs, parseRel: parseRel, ruleMatrix: ruleMatrix,
    props: props, propMap: propMap, reflClosure: reflClosure, symClosure: symClosure, warshall: warshall, classes: classes,
    compose: compose, inverse: inverse, pairsOf: pairsOf,
    relCounts: relCounts, bruteRel: bruteRel, funcCounts: funcCounts, bruteFunc: bruteFunc, opCounts: opCounts, bruteOps: bruteOps,
    bell: bell, stirling2: stirling2, fact: fact,
    parsePoset: parsePoset, poset: poset, bounds: bounds, linearExtensions: linearExtensions, hasseSVG: hasseSVG, digraphSVG: digraphSVG,
    parseFunc: parseFunc, funcInfo: funcInfo, matHTML: matHTML, withShared: withShared
  };
})();
