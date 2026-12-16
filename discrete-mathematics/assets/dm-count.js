/* =====================================================================
   GATE CSE · Discrete Mathematics — combinatorics engine (dm-count.js)
   ---------------------------------------------------------------------
   DM.eng.count:
     Q(n, d) exact rationals (BigInt) + q* ops        qStr(q)
     fact binom perm stirling2 stirling1 bell derange catalan partitions
     partitionsK (≤ k parts) partitionsExact (= k parts) surj multinomial
     fib phi gcd lcm dfact                            (BigInt results)
     lex / parse (shared expression parser, implicit ×, n!, n!!, sum/prod)
     evalExpr(text, env?)   → Q          evalLines(text) → [{label, src, value|error}]
     recParse(text) → { name, rhs (AST), init: {n: Q}, src }
     recTerms(rec, N | [n…]) → [{ n, v: Q }]
     recSolve(text, {terms, at}) → full analysis (kind linear | dc | general)
     solveFromTerms(Q[], start) → closed form of a C-recursive sequence
     polynomial helpers: polyMul, polyStr, ratRoots, charPoly
     series: sConst sX sAdd sSub sMul sInv sDiv sPow sPowRat sExp sLog
     gfEval(text, N) → { coef: Q[], rational?: {P, Q, rec} }   gfLines(text, N)
     berlekampMassey(Q[]) → { L, C }      seqGF(Q[]) → { P, Q, L }
     ieCount(text) → { vars, n, rel, count, brute, pie, gf }
   Widgets: .comb-calc  .rec-solve  .gf-calc  .ie-count
   ===================================================================== */
(function () {
  "use strict";
  var DM = window.DM, U = DM.util, esc = U.esc, uerr = U.uerr;

  /* ================================================================
     EXACT RATIONALS
     ================================================================ */
  function babs(a) { return a < 0n ? -a : a; }
  function bgcd(a, b) { a = babs(a); b = babs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function blcm(a, b) { if (!a || !b) return 0n; return babs(a / bgcd(a, b) * b); }
  function Q(n, d) {
    n = typeof n === "bigint" ? n : BigInt(n);
    d = d === undefined ? 1n : (typeof d === "bigint" ? d : BigInt(d));
    if (d === 0n) throw uerr("division by zero");
    if (d < 0n) { n = -n; d = -d; }
    var g = bgcd(n, d);
    if (g > 1n) { n /= g; d /= g; }
    return { n: n, d: d };
  }
  var Q0 = Q(0), Q1 = Q(1);
  function qadd(a, b) { return a.d === b.d ? Q(a.n + b.n, a.d) : Q(a.n * b.d + b.n * a.d, a.d * b.d); }
  function qsub(a, b) { return a.d === b.d ? Q(a.n - b.n, a.d) : Q(a.n * b.d - b.n * a.d, a.d * b.d); }
  function qmul(a, b) { return Q(a.n * b.n, a.d * b.d); }
  function qdiv(a, b) { if (b.n === 0n) throw uerr("division by zero"); return Q(a.n * b.d, a.d * b.n); }
  function qneg(a) { return { n: -a.n, d: a.d }; }
  function qzero(a) { return a.n === 0n; }
  function qeq(a, b) { return a.n === b.n && a.d === b.d; }
  function qcmp(a, b) { var x = a.n * b.d - b.n * a.d; return x < 0n ? -1 : x > 0n ? 1 : 0; }
  function qint(a) { return a.d === 1n; }
  function qpow(a, k) {
    if (k < 0) { if (a.n === 0n) throw uerr("0 to a negative power"); return qpow(Q(a.d, a.n), -k); }
    var e = BigInt(k);
    return Q(a.n ** e, a.d ** e);
  }
  function qnum(a) {
    // safe Number conversion for huge values
    var n = a.n, d = a.d;
    var sn = babs(n).toString().length, sd = d.toString().length;
    if (sn < 300 && sd < 300) return Number(n) / Number(d);
    var shift = Math.max(sn, sd) - 250;
    var p = 10n ** BigInt(shift > 0 ? shift : 0);
    return (Number(n / p) / Number(d / p > 0n ? d / p : 1n)) * (d / p > 0n ? 1 : Math.pow(10, shift));
  }
  function qStr(a) { return a.d === 1n ? a.n.toString() : a.n.toString() + "/" + a.d.toString(); }
  function toQ(x) { if (x && typeof x === "object" && "n" in x) return x; return Q(x); }
  function qToInt(a, what) {
    if (!qint(a)) throw uerr((what || "argument") + " must be an integer (got " + qStr(a) + ")");
    return a.n;
  }
  function smallInt(a, what, lo, hi) {
    var b = qToInt(a, what);
    if (lo != null && b < BigInt(lo)) throw uerr((what || "argument") + " must be ≥ " + lo + " (got " + b + ")");
    if (hi != null && b > BigInt(hi)) throw uerr((what || "argument") + " too large (limit " + hi + ")");
    return Number(b);
  }

  /* ================================================================
     COMBINATORIAL FUNCTIONS (BigInt)
     ================================================================ */
  var factC = [1n];
  function fact(n) {
    n = Number(n);
    if (n < 0) throw uerr("factorial of a negative number");
    if (n > 20000) throw uerr("n! limited to n ≤ 20000");
    for (var i = factC.length; i <= n; i++) factC[i] = factC[i - 1] * BigInt(i);
    return factC[n];
  }
  function dfact(n) { n = Number(n); if (n < -1) throw uerr("double factorial of n < −1"); var r = 1n; for (var i = n; i > 1; i -= 2) r *= BigInt(i); return r; }
  // generalised binomial: n any integer, k integer
  function binom(n, k) {
    n = BigInt(n); k = Number(k);
    if (k < 0) return 0n;
    if (n >= 0n && BigInt(k) > n) return 0n;
    if (n >= 0n && BigInt(k) > n / 2n) k = Number(n - BigInt(k));
    if (k > 100000) throw uerr("C(n, k) limited to k ≤ 100000");
    var num = 1n;
    for (var i = 0; i < k; i++) num *= (n - BigInt(i));
    return num / fact(k);
  }
  function perm(n, r) { n = BigInt(n); r = Number(r); if (r < 0 || BigInt(r) > n) return 0n; var p = 1n; for (var i = 0; i < r; i++) p *= (n - BigInt(i)); return p; }
  var S2 = [[1n]], S1 = [[1n]];
  function triRow(T, n, step) {
    if (n > 600) throw uerr("Stirling numbers limited to n ≤ 600");
    for (var i = T.length; i <= n; i++) {
      var prev = T[i - 1], row = [0n];
      for (var k = 1; k <= i; k++) row[k] = (k <= i - 1 ? step(i, k) * prev[k] : 0n) + prev[k - 1];
      T[i] = row;
    }
    return T[n];
  }
  function stirling2(n, k) { n = Number(n); k = Number(k); if (n < 0 || k < 0 || k > n) return n === 0 && k === 0 ? 1n : 0n; return triRow(S2, n, function (i, kk) { return BigInt(kk); })[k]; }
  function stirling1(n, k) { n = Number(n); k = Number(k); if (n < 0 || k < 0 || k > n) return n === 0 && k === 0 ? 1n : 0n; return triRow(S1, n, function (i) { return BigInt(i - 1); })[k]; }
  function bell(n) { n = Number(n); if (n < 0) throw uerr("B(n) needs n ≥ 0"); var row = triRow(S2, n, function (i, kk) { return BigInt(kk); }), s = 0n; for (var k = 0; k <= n; k++) s += row[k]; return s; }
  var DC = [1n, 0n];
  function derange(n) { n = Number(n); if (n < 0) throw uerr("D(n) needs n ≥ 0"); if (n > 20000) throw uerr("D(n) limited to n ≤ 20000"); for (var i = DC.length; i <= n; i++) DC[i] = BigInt(i - 1) * (DC[i - 1] + DC[i - 2]); return DC[n]; }
  function catalan(n) { n = Number(n); if (n < 0) throw uerr("Cat(n) needs n ≥ 0"); return binom(2 * n, n) / BigInt(n + 1); }
  // partitions of n into parts of size ≤ k  (= into at most k parts)
  function partitionsK(n, k) {
    n = Number(n); k = Number(k);
    if (n < 0 || k < 0) return 0n;
    if (n > 3000) throw uerr("partitions limited to n ≤ 3000");
    var a = new Array(n + 1).fill(0n); a[0] = 1n;
    for (var part = 1; part <= Math.min(k, n); part++) for (var s = part; s <= n; s++) a[s] += a[s - part];
    return a[n];
  }
  function partitions(n) { return partitionsK(n, n); }
  function partitionsExact(n, k) { n = Number(n); k = Number(k); if (k === 0) return n === 0 ? 1n : 0n; if (n < k) return 0n; return partitionsK(n - k, k); }
  function surj(n, k) {
    n = Number(n); k = Number(k);
    if (n < 0 || k < 0) return 0n;
    var s = 0n;
    for (var i = 0; i <= k; i++) { var t = binom(k, i) * BigInt(k - i) ** BigInt(n); s += (i % 2 ? -t : t); }
    return s;
  }
  function multinomial(n, parts) {
    var sum = parts.reduce(function (s, x) { return s + Number(x); }, 0);
    if (n == null) n = sum;
    n = Number(n);
    if (parts.some(function (x) { return Number(x) < 0; })) throw uerr("multinomial parts must be ≥ 0");
    if (sum !== n) throw uerr("multinomial: parts add to " + sum + ", not " + n);
    var r = fact(n); parts.forEach(function (x) { r /= fact(Number(x)); });
    return r;
  }
  function fib(n) {
    n = Number(n);
    if (n < 0) { var f = fib(-n); return (-n) % 2 === 0 ? -f : f; }
    function fd(k) { // fast doubling → [F(k), F(k+1)]
      if (k === 0) return [0n, 1n];
      var p = fd(Math.floor(k / 2)), a = p[0], b = p[1];
      var c = a * (2n * b - a), d = a * a + b * b;
      return k % 2 ? [d, c + d] : [c, d];
    }
    if (n > 200000) throw uerr("F(n) limited to n ≤ 200000");
    return fd(n)[0];
  }
  function factorInt(n) { // BigInt n > 0 → [[p, e]] (trial division; big cofactor kept as is)
    n = babs(BigInt(n)); var f = [];
    if (n < 2n) return f;
    var limit = 2000000n;
    for (var p = 2n; p * p <= n && p <= limit; p += (p === 2n ? 1n : 2n)) {
      if (n % p === 0n) { var e = 0; while (n % p === 0n) { n /= p; e++; } f.push([p, e]); }
    }
    if (n > 1n) f.push([n, 1]);
    return f;
  }
  function phi(n) {
    n = BigInt(n); if (n < 1n) throw uerr("φ(n) needs n ≥ 1");
    var r = n; factorInt(n).forEach(function (pe) { r = r / pe[0] * (pe[0] - 1n); });
    return r;
  }

  /* ================================================================
     EXPRESSION PARSER (shared by comb-calc, rec-solve, gf-calc)
     AST: {t:"num",v:Q} {t:"var",name} {t:"neg",a} {t:"bin",op,a,b}
          {t:"fact",a,dbl} {t:"call",name,args,semi} {t:"big",kind:"sum"|"prod",v,lo,hi,body}
     ================================================================ */
  var SUP = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
  function prep(s) {
    s = String(s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, function (m) { return "^(" + m.split("").map(function (c) { return SUP[c]; }).join("") + ")"; });
    return s.replace(/[·×∙]/g, "*").replace(/[−–]/g, "-").replace(/÷/g, "/").replace(/√/g, "sqrt").replace(/≤/g, "<=").replace(/≥/g, ">=")
      .replace(/Σ/g, "sum").replace(/Π/g, "prod");
  }
  function lex(src) {
    var s = prep(src), t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      var m = /^\d+(\.\d+)?/.exec(s.slice(i));
      if (m) { t.push({ k: "num", v: m[0] }); i += m[0].length; continue; }
      m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
      if (m) { t.push({ k: "id", v: m[0] }); i += m[0].length; continue; }
      if (s.substr(i, 2) === "..") { t.push({ k: "op", v: ".." }); i += 2; continue; }
      if (s.substr(i, 2) === "!!") { t.push({ k: "op", v: "!!" }); i += 2; continue; }
      if (s.substr(i, 2) === "**") { t.push({ k: "op", v: "^" }); i += 2; continue; }
      if ("+-*/^!(),;=%{}".indexOf(c) >= 0) { t.push({ k: "op", v: c }); i++; continue; }
      if (c === "[" || c === "]") { t.push({ k: "op", v: c === "[" ? "(" : ")" }); i++; continue; }
      throw uerr("unexpected character '" + c + "'");
    }
    return t;
  }
  function decQ(s) { var p = s.split("."); if (p.length === 1) return Q(BigInt(s)); return Q(BigInt(p[0] + p[1]), 10n ** BigInt(p[1].length)); }
  function parse(src, opt) {
    opt = opt || {};
    var callable = opt.callable || function () { return true; };
    var t = lex(src), p = 0;
    function isOp(v) { return t[p] && t[p].k === "op" && t[p].v === v; }
    function eat(v) { if (!isOp(v)) throw uerr("expected '" + v + "'" + (t[p] ? " near '" + t[p].v + "'" : " at the end")); p++; }
    function addsub() {
      var a = muldiv();
      while (isOp("+") || isOp("-")) { var op = t[p++].v; a = { t: "bin", op: op, a: a, b: muldiv() }; }
      return a;
    }
    function startsFactor() { var x = t[p]; if (!x) return false; if (x.k === "num") return true; if (x.k === "id") return x.v !== "mod"; return x.k === "op" && x.v === "("; }
    function muldiv() {
      var a = unary();
      for (;;) {
        if (isOp("*") || isOp("/") || isOp("%")) { var op = t[p++].v; a = { t: "bin", op: op, a: a, b: unary() }; }
        else if (t[p] && t[p].k === "id" && t[p].v === "mod") { p++; a = { t: "bin", op: "%", a: a, b: unary() }; }
        else if (startsFactor()) { a = { t: "bin", op: "*", a: a, b: powr() }; }
        else break;
      }
      return a;
    }
    function unary() {
      if (isOp("-")) { p++; return { t: "neg", a: unary() }; }
      if (isOp("+")) { p++; return unary(); }
      return powr();
    }
    function powr() {
      var a = postfix();
      if (isOp("^")) { p++; return { t: "bin", op: "^", a: a, b: unary() }; }
      return a;
    }
    function postfix() {
      var a = atom();
      for (;;) {
        if (isOp("!")) { p++; a = { t: "fact", a: a }; }
        else if (isOp("!!")) { p++; a = { t: "fact", a: a, dbl: true }; }
        else break;
      }
      return a;
    }
    function atom() {
      var x = t[p];
      if (!x) throw uerr("unexpected end of expression");
      if (x.k === "num") { p++; return { t: "num", v: decQ(x.v) }; }
      if (isOp("(")) { p++; var a = addsub(); eat(")"); return a; }
      if (x.k === "id") {
        p++;
        if (isOp("(") && callable(x.v)) {
          p++;
          if ((x.v === "sum" || x.v === "prod") && t[p] && t[p].k === "id" && t[p + 1] && t[p + 1].v === "=") {
            var v = t[p].v; p += 2;
            var lo = addsub(); eat(".."); var hi = addsub(); eat(",");
            var body = addsub(); eat(")");
            return { t: "big", kind: x.v, v: v, lo: lo, hi: hi, body: body };
          }
          var args = [], semi = -1;
          if (!isOp(")")) {
            args.push(addsub());
            while (isOp(",") || isOp(";")) { if (t[p].v === ";" && semi < 0) semi = args.length; p++; args.push(addsub()); }
          }
          eat(")");
          return { t: "call", name: x.v, args: args, semi: semi };
        }
        return { t: "var", name: x.v };
      }
      throw uerr("unexpected '" + x.v + "'");
    }
    var ast = addsub();
    if (p < t.length) throw uerr("unexpected '" + t[p].v + "'");
    return ast;
  }
  function astStr(a) {
    switch (a.t) {
      case "num": return qStr(a.v);
      case "var": return a.name;
      case "neg": return "−" + astStr(a.a);
      case "fact": return astStr(a.a) + (a.dbl ? "!!" : "!");
      case "call": return a.name + "(" + a.args.map(astStr).join(", ") + ")";
      case "big": return a.kind + "(" + a.v + "=" + astStr(a.lo) + ".." + astStr(a.hi) + ", " + astStr(a.body) + ")";
      case "bin": {
        var prec = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3 };
        var wrap = function (x, right) { var sx = astStr(x); if (x.t === "bin" && (prec[x.op] < prec[a.op] || (right && prec[x.op] === prec[a.op] && a.op !== "+" && a.op !== "*") || (a.op === "^" && x.t === "bin"))) return "(" + sx + ")"; if (x.t === "neg" && a.op !== "+") return "(" + sx + ")"; return sx; };
        var opS = a.op === "^" ? "^" : a.op === "*" ? "·" : " " + (a.op === "-" ? "−" : a.op) + " ";
        return wrap(a.a, false) + opS + wrap(a.b, true);
      }
    }
  }
  function hasCall(a, name) {
    if (!a || typeof a !== "object") return false;
    if (a.t === "call" && a.name === name) return true;
    return ["a", "b", "lo", "hi", "body"].some(function (k) { return a[k] && hasCall(a[k], name); }) || (a.args || []).some(function (x) { return hasCall(x, name); });
  }
  function hasVar(a, name) {
    if (!a || typeof a !== "object") return false;
    if (a.t === "var" && a.name === name) return true;
    return ["a", "b", "lo", "hi", "body"].some(function (k) { return a[k] && hasVar(a[k], name); }) || (a.args || []).some(function (x) { return hasVar(x, name); });
  }

  /* ---------------- rational evaluation ---------------- */
  var FUNCS = {
    C: [2, function (a) { return binom(qToInt(a[0], "n"), smallInt(a[1], "r", null, 100000)); }],
    binom: [2, function (a) { return binom(qToInt(a[0], "n"), smallInt(a[1], "r", null, 100000)); }],
    P: [2, function (a) { return perm(qToInt(a[0], "n"), smallInt(a[1], "r", null, 100000)); }],
    perm: [2, function (a) { return perm(qToInt(a[0], "n"), smallInt(a[1], "r", null, 100000)); }],
    S: [2, function (a) { return stirling2(smallInt(a[0], "n"), smallInt(a[1], "k")); }],
    s: [2, function (a) { return stirling1(smallInt(a[0], "n"), smallInt(a[1], "k")); }],
    B: [1, function (a) { return bell(smallInt(a[0], "n", 0, 600)); }],
    D: [1, function (a) { return derange(smallInt(a[0], "n", 0)); }],
    Cat: [1, function (a) { return catalan(smallInt(a[0], "n", 0, 20000)); }],
    p: [-1, function (a) { if (a.length === 1) return partitions(smallInt(a[0], "n")); if (a.length === 2) return partitionsK(smallInt(a[0], "n"), smallInt(a[1], "k")); throw uerr("p(n) or p(n, k)"); }],
    pk: [2, function (a) { return partitionsExact(smallInt(a[0], "n"), smallInt(a[1], "k")); }],
    surj: [2, function (a) { return surj(smallInt(a[0], "n", 0, 100000), smallInt(a[1], "k", 0, 20000)); }],
    F: [1, function (a) { return fib(smallInt(a[0], "n")); }],
    fib: [1, function (a) { return fib(smallInt(a[0], "n")); }],
    phi: [1, function (a) { return phi(qToInt(a[0], "n")); }],
    fact: [1, function (a) { return fact(smallInt(a[0], "n", 0)); }],
    df: [1, function (a) { return dfact(smallInt(a[0], "n")); }],
    gcd: [-1, function (a) { return a.reduce(function (g, x) { return bgcd(g, qToInt(x, "gcd argument")); }, 0n); }],
    lcm: [-1, function (a) { return a.reduce(function (g, x) { return blcm(g, qToInt(x, "lcm argument")); }, 1n); }],
    abs: [1, function (a) { return a[0].n < 0n ? qneg(a[0]) : a[0]; }],
    floor: [1, function (a) { var q = a[0], f = q.n / q.d; if (q.n < 0n && f * q.d !== q.n) f -= 1n; return f; }],
    ceil: [1, function (a) { var q = a[0], f = q.n / q.d; if (q.n > 0n && f * q.d !== q.n) f += 1n; return f; }],
    min: [-1, function (a) { return a.reduce(function (m, x) { return qcmp(x, m) < 0 ? x : m; }); }],
    max: [-1, function (a) { return a.reduce(function (m, x) { return qcmp(x, m) > 0 ? x : m; }); }],
    mod: [2, function (a) { var n = qToInt(a[1], "modulus"); if (!n) throw uerr("mod 0"); var r = qToInt(a[0], "mod argument") % n; if (r < 0n) r += babs(n); return r; }]
  };
  function evalQ(a, env, hook) {
    switch (a.t) {
      case "num": return a.v;
      case "var":
        if (env && a.name in env) return env[a.name];
        throw uerr("unknown name '" + a.name + "'");
      case "neg": return qneg(evalQ(a.a, env, hook));
      case "fact": {
        var v = evalQ(a.a, env, hook);
        if (a.dbl) return Q(dfact(smallInt(v, "n!!", -1, 20000)));
        return Q(fact(smallInt(v, "n!", 0, 20000)));
      }
      case "big": {
        var lo = smallInt(evalQ(a.lo, env, hook), "lower limit"), hi = smallInt(evalQ(a.hi, env, hook), "upper limit");
        if (hi - lo > 100000) throw uerr("sum/prod range too long");
        var acc = a.kind === "sum" ? Q0 : Q1, e2 = Object.assign({}, env);
        for (var i = lo; i <= hi; i++) { e2[a.v] = Q(i); var b = evalQ(a.body, e2, hook); acc = a.kind === "sum" ? qadd(acc, b) : qmul(acc, b); }
        return acc;
      }
      case "call": {
        if (hook) { var h = hook(a, env); if (h !== undefined) return h; }
        var f = FUNCS[a.name];
        if (!f) throw uerr("unknown function " + a.name + "()");
        var args = a.args.map(function (x) { return evalQ(x, env, hook); });
        if (a.name === "multi") return null;
        if (f[0] >= 0 && args.length !== f[0]) throw uerr(a.name + "() takes " + f[0] + " argument" + (f[0] > 1 ? "s" : ""));
        if (f[0] < 0 && !args.length) throw uerr(a.name + "() needs arguments");
        return toQ(f[1](args));
      }
      case "bin": {
        var x = evalQ(a.a, env, hook), y = evalQ(a.b, env, hook);
        switch (a.op) {
          case "+": return qadd(x, y);
          case "-": return qsub(x, y);
          case "*": return qmul(x, y);
          case "/": return qdiv(x, y);
          case "%": { var m = qToInt(y, "modulus"); if (!m) throw uerr("mod 0"); var r = qToInt(x, "mod operand") % m; if (r < 0n) r += babs(m); return Q(r); }
          case "^": {
            if (!qint(y)) throw uerr("non-integer power " + qStr(y));
            var k = Number(y.n);
            if (Math.abs(k) > 200000) throw uerr("exponent too large");
            if (babs(x.n) > 1n && Math.abs(k) * babs(x.n).toString(2).length > 3000000) throw uerr("power too large");
            return qpow(x, k);
          }
        }
      }
    }
    throw uerr("bad expression");
  }
  FUNCS.multi = [-1, null];
  function evalMulti(a, env, hook) {
    var args = a.args.map(function (x) { return smallInt(evalQ(x, env, hook), "multinomial argument"); });
    if (a.semi === 1) return Q(multinomial(args[0], args.slice(1)));
    var rest = args.slice(1), sum = rest.reduce(function (s, x) { return s + x; }, 0);
    if (args.length > 2 && sum === args[0]) return Q(multinomial(args[0], rest));
    return Q(multinomial(null, args));
  }
  function combHook(a, env) { if (a.name === "multi") return evalMulti(a, env, combHook); }
  var COMB_NAMES = Object.keys(FUNCS).concat(["sum", "prod"]);
  function combCallable(n) { return COMB_NAMES.indexOf(n) >= 0; }
  function evalExpr(text, env) { return evalQ(parse(text, { callable: combCallable }), env || {}, combHook); }

  // comb-calc lines: "label: expr", "n = 10" assignments, plain expressions
  function evalLines(text) {
    var env = {}, out = [];
    String(text || "").split("\n").forEach(function (raw) {
      var l = raw.trim();
      if (!l || l.indexOf("//") === 0) return;
      var label = null, m;
      var asg = /^([A-Za-z_]\w*)\s*=(?!=)(.+)$/.exec(l);
      if (asg && !combCallable(asg[1])) {
        try { env[asg[1]] = evalExpr(asg[2], env); out.push({ label: asg[1] + " =", src: asg[2].trim(), value: env[asg[1]], assign: true }); }
        catch (e) { out.push({ label: asg[1] + " =", src: asg[2].trim(), error: e.message }); }
        return;
      }
      if ((m = /^([^:]+):(.+)$/.exec(l))) { label = m[1].trim(); l = m[2].trim(); }
      try { out.push({ label: label, src: l, value: evalExpr(l, env) }); }
      catch (e) { out.push({ label: label, src: l, error: e.message }); }
    });
    return out;
  }
  // "D 0..10" or "C(10,k) k=0..10" or "Cat(n) 0..9"
  function tableSpec(spec, env) {
    var m = /^(.*?)\s+(?:([A-Za-z_]\w*)\s*=\s*)?(-?\d+)\s*\.\.\s*(-?\d+)\s*$/.exec(String(spec).trim());
    if (!m) throw uerr("data-table must look like 'D 0..10' or 'C(10,k) k=0..10'");
    var e = m[1].trim(), v = m[2], lo = +m[3], hi = +m[4];
    if (hi - lo > 200) throw uerr("table range too long");
    var src = /^[A-Za-z_]\w*$/.test(e) && combCallable(e) ? e + "(" + (v || "n") + ")" : e;
    v = v || (hasVar(parse(src, { callable: combCallable }), "k") && !hasVar(parse(src, { callable: combCallable }), "n") ? "k" : "n");
    var ast = parse(src, { callable: combCallable }), rows = [];
    for (var i = lo; i <= hi; i++) {
      var e2 = Object.assign({}, env || {}); e2[v] = Q(i);
      try { rows.push({ i: i, v: evalQ(ast, e2, combHook) }); } catch (err) { rows.push({ i: i, err: err.message }); }
    }
    return { expr: src, v: v, rows: rows };
  }

  /* ================================================================
     POLYNOMIALS over Q (arrays, index = power)
     ================================================================ */
  function ptrim(p) { p = p.slice(); while (p.length > 1 && qzero(p[p.length - 1])) p.pop(); return p; }
  function polyMul(a, b) {
    var r = []; for (var i = 0; i < a.length + b.length - 1; i++) r.push(Q0);
    a.forEach(function (x, i) { if (!qzero(x)) b.forEach(function (y, j) { r[i + j] = qadd(r[i + j], qmul(x, y)); }); });
    return ptrim(r);
  }
  function polyEval(p, x) { var r = Q0; for (var i = p.length - 1; i >= 0; i--) r = qadd(qmul(r, x), p[i]); return r; }
  // p / (x − r) exact (assumes root)
  function synth(p, r) { var n = p.length - 1, q = new Array(n); var acc = Q0; for (var i = n; i >= 1; i--) { acc = qadd(qmul(acc, r), p[i]); q[i - 1] = acc; } return q; }
  function divisors(n) {
    n = babs(n); if (n === 0n) return [];
    var f = factorInt(n), ds = [1n];
    f.forEach(function (pe) { var cur = []; ds.forEach(function (d) { var x = d; for (var e = 0; e <= pe[1]; e++) { cur.push(x); x *= pe[0]; } }); ds = cur; });
    if (ds.length > 5000) ds = ds.slice(0, 5000);
    return ds;
  }
  // rational roots with multiplicity; returns { roots: [{r: Q, m}], rest: poly, zero: multiplicity of 0 }
  function ratRoots(p) {
    p = ptrim(p);
    var zero = 0;
    while (p.length > 1 && qzero(p[0])) { p = p.slice(1); zero++; }
    var roots = [];
    if (p.length <= 1) return { roots: roots, rest: p, zero: zero };
    var den = p.reduce(function (l, c) { return blcm(l, c.d); }, 1n);
    var ip = p.map(function (c) { return c.n * (den / c.d); });
    var a0 = ip[0], an = ip[ip.length - 1];
    var cands = [], seen = {};
    divisors(a0).forEach(function (u) { divisors(an).forEach(function (v) { [Q(u, v), Q(-u, v)].forEach(function (c) { var k = qStr(c); if (!seen[k]) { seen[k] = 1; cands.push(c); } }); }); });
    cands.sort(function (x, y) { return Math.abs(qnum(x)) - Math.abs(qnum(y)) || qnum(y) - qnum(x); });
    cands.forEach(function (c) {
      var m = 0;
      while (p.length > 1 && qzero(polyEval(p, c))) { p = synth(p, c); m++; }
      if (m) roots.push({ r: c, m: m });
    });
    return { roots: roots, rest: p, zero: zero };
  }
  function polyStr(p, v, html, asc) {
    v = v || "x"; var s = "";
    for (var ii = p.length - 1; ii >= 0; ii--) {
      var i = asc ? p.length - 1 - ii : ii;
      var c = p[i]; if (qzero(c)) continue;
      var neg = c.n < 0n, a = neg ? qneg(c) : c, cs = qStr(a);
      var mono = i === 0 ? "" : i === 1 ? v : v + (html ? "<sup>" + i + "</sup>" : "^" + i);
      var body = i === 0 ? cs : (cs === "1" ? mono : (a.d !== 1n ? "(" + cs + ")" : cs) + mono);
      s += s ? (neg ? " − " : " + ") + body : (neg ? "−" : "") + body;
    }
    return s || "0";
  }
  // characteristic polynomial of a(n) = c1 a(n−1) + … + ck a(n−k):  x^k − c1 x^(k−1) − … − ck   (low → high)
  function charPoly(c) { var k = c.length, p = []; for (var i = 0; i <= k; i++) p.push(Q0); p[k] = Q1; for (var j = 1; j <= k; j++) p[k - j] = qneg(c[j - 1]); return p; }

  /* ================================================================
     FIELDS for fitting closed forms: Q, Q(√d), complex floats
     ================================================================ */
  var FQ = {
    zero: Q0, one: Q1, add: qadd, sub: qsub, mul: qmul, div: qdiv, isZero: qzero, fromQ: function (q) { return q; },
    str: qStr, num: function (a) { return [qnum(a), 0]; }, exact: true
  };
  function squarefree(n) { // BigInt n ≠ 0 → [s, d] with n = s² d, d squarefree (sign in d)
    var sign = n < 0n ? -1n : 1n, s = 1n, d = sign;
    factorInt(babs(n)).forEach(function (pe) { s *= pe[0] ** BigInt(Math.floor(pe[1] / 2)); if (pe[1] % 2) d *= pe[0]; });
    return [s, d];
  }
  function FS(d) { // elements {u, v} = u + v√d, d squarefree BigInt
    var dq = Q(d);
    function mk(u, v) { return { u: u, v: v }; }
    var F = {
      d: d, zero: mk(Q0, Q0), one: mk(Q1, Q0),
      add: function (a, b) { return mk(qadd(a.u, b.u), qadd(a.v, b.v)); },
      sub: function (a, b) { return mk(qsub(a.u, b.u), qsub(a.v, b.v)); },
      mul: function (a, b) { return mk(qadd(qmul(a.u, b.u), qmul(dq, qmul(a.v, b.v))), qadd(qmul(a.u, b.v), qmul(a.v, b.u))); },
      div: function (a, b) {
        var nrm = qsub(qmul(b.u, b.u), qmul(dq, qmul(b.v, b.v)));
        if (qzero(nrm)) throw uerr("division by zero");
        var c = mk(b.u, qneg(b.v)), t = F.mul(a, c);
        return mk(qdiv(t.u, nrm), qdiv(t.v, nrm));
      },
      isZero: function (a) { return qzero(a.u) && qzero(a.v); },
      fromQ: function (q) { return mk(q, Q0); },
      num: function (a) { var r = Math.sqrt(Math.abs(Number(d))); return d > 0n ? [qnum(a.u) + qnum(a.v) * r, 0] : [qnum(a.u), qnum(a.v) * r]; },
      str: function (a) { return surdStr(a.u, a.v, d); },
      exact: true
    };
    return F;
  }
  function surdStr(u, v, d) {
    if (qzero(v)) return qStr(u);
    var D = blcm(u.d, v.d), P = u.n * (D / u.d), S = v.n * (D / v.d);
    var rad = d === -1n ? "i" : d < 0n ? "i√" + (-d) : "√" + d;
    var sm = babs(S), sPart = (sm === 1n ? "" : sm.toString()) + rad;
    var num = P !== 0n ? P + (S < 0n ? " − " : " + ") + sPart : (S < 0n ? "−" : "") + sPart;
    if (D === 1n) return P !== 0n ? num : num;
    return (P !== 0n ? "(" + num + ")" : num) + "/" + D;
  }
  var FC = {
    zero: [0, 0], one: [1, 0],
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1]]; },
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1]]; },
    mul: function (a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; },
    div: function (a, b) { var n = b[0] * b[0] + b[1] * b[1]; if (n === 0) throw uerr("division by zero"); return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n]; },
    isZero: function (a) { return Math.abs(a[0]) < 1e-11 && Math.abs(a[1]) < 1e-11; },
    fromQ: function (q) { return [qnum(q), 0]; },
    num: function (a) { return a; },
    str: function (a) { return cStr(a); },
    exact: false
  };
  function sig(x) { if (Math.abs(x) < 1e-12) return "0"; var s = Number(x.toPrecision(7)).toString(); return s.replace(/^-/, "−"); }
  function cStr(a) {
    var re = a[0], im = a[1];
    if (Math.abs(im) < 1e-10 * Math.max(1, Math.abs(re))) return sig(re);
    if (Math.abs(re) < 1e-10) return sig(im) + "i";
    return "(" + sig(re) + (im < 0 ? " − " : " + ") + sig(Math.abs(im)) + "i)";
  }
  function fpow(F, a, k) { var r = F.one, b = a; if (k < 0) { b = F.div(F.one, a); k = -k; } while (k) { if (k & 1) r = F.mul(r, b); b = F.mul(b, b); k >>= 1; } return r; }
  function gauss(F, M, rhs) {
    var n = M.length, A = M.map(function (r, i) { return r.concat([rhs[i]]); });
    for (var c = 0; c < n; c++) {
      var piv = -1, best = -1;
      for (var r = c; r < n; r++) {
        if (F.exact) { if (!F.isZero(A[r][c])) { piv = r; break; } }
        else { var mg = Math.hypot(A[r][c][0], A[r][c][1]); if (mg > best) { best = mg; piv = r; } }
      }
      if (piv < 0 || F.isZero(A[piv][c])) throw uerr("singular system while fitting constants");
      var tmp = A[c]; A[c] = A[piv]; A[piv] = tmp;
      for (r = 0; r < n; r++) {
        if (r === c || F.isZero(A[r][c])) continue;
        var f = F.div(A[r][c], A[c][c]);
        for (var k = c; k <= n; k++) A[r][k] = F.sub(A[r][k], F.mul(f, A[c][k]));
      }
    }
    return A.map(function (r, i) { return F.div(r[n], r[i]); });
  }

  /* numeric roots (Durand–Kerner) of a Q polynomial */
  function numRoots(p) {
    var n = p.length - 1; if (n < 1) return [];
    var lead = qnum(p[n]), c = p.map(function (x) { return qnum(x) / lead; });
    var z = []; for (var i = 0; i < n; i++) z.push(FC.mul([0.4, 0.9], fpow(FC, [0.4, 0.9], i)));
    function ev(x) { var r = [1, 0]; for (var i = n - 1; i >= 0; i--) r = FC.add(FC.mul(r, x), [c[i], 0]); return r; }
    for (var it = 0; it < 500; it++) {
      var moved = 0;
      for (i = 0; i < n; i++) {
        var den = [1, 0];
        for (var j = 0; j < n; j++) if (j !== i) den = FC.mul(den, FC.sub(z[i], z[j]));
        var d = FC.div(ev(z[i]), den); z[i] = FC.sub(z[i], d); moved += Math.hypot(d[0], d[1]);
      }
      if (moved < 1e-14) break;
    }
    return z.map(function (x) { return [Math.abs(x[0]) < 1e-12 ? 0 : x[0], Math.abs(x[1]) < 1e-12 ? 0 : x[1]]; });
  }

  /* all roots of a Q polynomial, choosing the field: Q, Q(√d) or complex floats.
     returns { field, roots: [{ val, m, label, rational: Q|null }], zero, exactQuad } */
  function rootsInField(poly) {
    var rr = ratRoots(poly), rest = rr.rest, field = FQ, roots = [];
    var quad = null;
    if (rest.length - 1 === 2) {
      var a = rest[2], b = rest[1], c = rest[0];
      var disc = qsub(qmul(b, b), qmul(Q(4), qmul(a, c)));
      var pq = disc.n * disc.d, sd = squarefree(pq), s = sd[0], d = sd[1];
      // √disc = √(pq)/q = s√d / q
      field = FS(d);
      var u = qdiv(qneg(b), qmul(Q(2), a)), v = qdiv(Q(s, disc.d), qmul(Q(2), a));
      quad = [field.add(field.fromQ(u), { u: Q0, v: v }), field.sub(field.fromQ(u), { u: Q0, v: v })];
      var dStr = d === -1n ? "i" : d < 0n ? "i√" + (-d) : "√" + d;
      quad.forEach(function (q) { roots.push({ val: q, m: 1, label: field.str(q), rational: null }); });
    } else if (rest.length - 1 > 2) {
      field = FC;
      // group equal numeric roots
      var nr = numRoots(rest), groups = [];
      nr.forEach(function (z) { var g = groups.filter(function (g) { return Math.hypot(g.z[0] - z[0], g.z[1] - z[1]) < 1e-5; })[0]; if (g) g.m++; else groups.push({ z: z, m: 1 }); });
      groups.forEach(function (g) { roots.push({ val: g.z, m: g.m, label: cStr(g.z), rational: null }); });
    }
    var ratList = rr.roots.map(function (x) { return { val: field.fromQ(x.r), m: x.m, label: qStr(x.r), rational: x.r }; });
    roots = ratList.concat(roots);
    // order: by |root| descending, rational first on ties
    roots.sort(function (x, y) { var a = field.num(x.val), b = field.num(y.val); return Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]) || (b[0] - a[0]) || (b[1] - a[1]); });
    return { field: field, roots: roots, zero: rr.zero, quad: !!quad };
  }

  /* fit Σ A_{r,j} n^j r^n to terms[i] (index start + i) */
  function fitClosed(R, terms, start) {
    var F = R.field, basis = [];
    R.roots.forEach(function (rt, ri) { for (var j = 0; j < rt.m; j++) basis.push({ ri: ri, j: j }); });
    var D = basis.length;
    if (terms.length < D) throw uerr("not enough terms to fit " + D + " constants");
    function bval(b, n) { var r = R.roots[b.ri].val; return F.mul(F.fromQ(qpow(Q(n), b.j)), fpow(F, r, n)); }
    var M = [], rhs = [];
    for (var i = 0; i < D; i++) { M.push(basis.map(function (b) { return bval(b, start + i); })); rhs.push(F.fromQ(terms[i])); }
    var A = gauss(F, M, rhs);
    function at(n) { var s = F.zero; basis.forEach(function (b, k) { s = F.add(s, F.mul(A[k], bval(b, n))); }); return s; }
    return { basis: basis, A: A, at: at, field: F };
  }
  function eqVal(F, v, q) {
    if (F.exact) return F.isZero(F.sub(v, F.fromQ(q)));
    var t = qnum(q); return Math.abs(v[0] - t) <= 1e-6 * Math.max(1, Math.abs(t)) && Math.abs(v[1]) <= 1e-6 * Math.max(1, Math.abs(t));
  }
  /* pretty closed form. names: variable name (n or k) */
  function rootPow(rt, F, v) {
    if (rt.rational) {
      var r = rt.rational;
      if (qeq(r, Q1)) return "";
      if (r.d === 1n && r.n > 0n) return r.n + "^" + v;
      return "(" + qStr(r).replace("-", "−") + ")^" + v;
    }
    var lb = rt.label;
    return (/^[\w√.]+$/.test(lb) ? lb : /^\(.*\)$/.test(lb) && lb.indexOf(")") === lb.length - 1 ? lb : "(" + lb + ")") + "^" + v;
  }
  function closedStr(fit, R, v) {
    v = v || "n";
    var F = fit.field, parts = [];
    fit.basis.forEach(function (b, k) {
      var c = fit.A[k];
      if (F.isZero(c)) return;
      var rt = R.roots[b.ri], rp = rootPow(rt, F, v);
      var mono = b.j === 0 ? "" : b.j === 1 ? v : v + "^" + b.j;
      var factors = [mono, rp].filter(Boolean).join("·");
      var neg = false, cs;
      if (F === FQ) { neg = c.n < 0n; cs = qStr(neg ? qneg(c) : c); if (c.d !== 1n && factors) cs = "(" + cs + ")"; }
      else if (F.exact) {
        if (qzero(c.v)) { neg = c.u.n < 0n; cs = qStr(neg ? qneg(c.u) : c.u); if (c.u.d !== 1n && factors) cs = "(" + cs + ")"; }
        else if (qzero(c.u)) { neg = c.v.n < 0n; cs = surdStr(Q0, neg ? qneg(c.v) : c.v, F.d); if (factors && cs.indexOf("/") >= 0) cs = "(" + cs + ")"; }
        else { cs = "(" + F.str(c) + ")"; }
      } else {
        if (Math.abs(c[1]) < 1e-10 && c[0] < 0) { neg = true; cs = sig(-c[0]); } else cs = cStr(c);
      }
      var body = factors ? (cs === "1" ? factors : cs + "·" + factors) : cs;
      parts.push({ neg: neg, body: body });
    });
    if (!parts.length) return "0";
    return parts.map(function (p, i) { return i === 0 ? (p.neg ? "−" : "") + p.body : (p.neg ? " − " : " + ") + p.body; }).join("");
  }
  function supHtml(s) { return esc(s).replace(/\^(\w+|\([^()]*\))/g, function (m, e) { return "<sup>" + e.replace(/^\((.*)\)$/, "$1") + "</sup>"; }); }

  /* ================================================================
     BERLEKAMP–MASSEY over Q
     s: Q[] → { L, C: Q[] (C[0] = 1) } with Σ_{i=0..L} C[i] s[n−i] = 0 for n ≥ L
     ================================================================ */
  function berlekampMassey(s) {
    s = s.map(toQ);
    var C = [Q1], B = [Q1], L = 0, m = 1, b = Q1;
    for (var n = 0; n < s.length; n++) {
      var d = s[n];
      for (var i = 1; i <= L; i++) if (C[i]) d = qadd(d, qmul(C[i], s[n - i]));
      if (qzero(d)) { m++; continue; }
      var coef = qdiv(d, b), T = C.slice();
      var need = B.length + m;
      while (C.length < need) C.push(Q0);
      for (i = 0; i < B.length; i++) C[i + m] = qsub(C[i + m], qmul(coef, B[i]));
      if (2 * L <= n) { L = n + 1 - L; B = T; b = d; m = 1; } else m++;
    }
    C = C.slice(0, L + 1); while (C.length < L + 1) C.push(Q0);
    return { L: L, C: C };
  }
  function seqGF(s) { // rational GF P/Q from terms
    s = s.map(toQ);
    var bm = berlekampMassey(s), L = bm.L, Cq = bm.C;
    var P = [];
    for (var n = 0; n < Math.max(L, 1) && n < s.length; n++) { var v = Q0; for (var i = 0; i <= n && i < Cq.length; i++) v = qadd(v, qmul(Cq[i], s[n - i])); P.push(v); }
    if (!P.length) P.push(Q0);
    // numerator degree can reach L−1; trim
    return { P: ptrim(P), Q: ptrim(Cq), L: L, enough: 2 * L < s.length };
  }
  function recFromC(C, v) { // "a(n) = 3a(n−1) − 2a(n−2)"
    v = v || "a"; var parts = [];
    for (var i = 1; i < C.length; i++) {
      var c = qneg(C[i]); if (qzero(c)) continue;
      var neg = c.n < 0n, a = neg ? qneg(c) : c, cs = qStr(a);
      var body = (cs === "1" ? "" : (a.d !== 1n ? "(" + cs + ")" : cs)) + v + "(n−" + i + ")";
      parts.push((parts.length ? (neg ? " − " : " + ") : (neg ? "−" : "")) + body);
    }
    return v + "(n) = " + (parts.join("") || "0");
  }

  /* closed form of a sequence that satisfies a linear recurrence (from its terms) */
  function solveFromTerms(seq, start, v) {
    seq = seq.map(toQ); start = start || 0;
    var bm = berlekampMassey(seq);
    if (bm.L === 0) return { L: 0, closed: "0", bm: bm };
    if (2 * bm.L + 2 > seq.length) return null;
    var cp = []; for (var i = 0; i <= bm.L; i++) cp.push(bm.C[bm.L - i]);
    var R = rootsInField(cp), z = R.zero;
    var fit = fitClosed(R, seq.slice(z), start + z);
    var ok = true, from = start + z;
    for (i = z; i < seq.length; i++) if (!eqVal(fit.field, fit.at(start + i), seq[i])) { ok = false; break; }
    for (i = z - 1; i >= 0; i--) { if (eqVal(fit.field, fit.at(start + i), seq[i])) from = start + i; else break; }
    return { L: bm.L, C: bm.C, charPoly: cp, R: R, fit: fit, closed: closedStr(fit, R, v || "n"), ok: ok, from: from };
  }

  /* ================================================================
     RECURRENCES
     ================================================================ */
  function recParse(text) {
    var name = null, rhs = null, src = "", init = {}, extra = [];
    String(text || "").split("\n").forEach(function (raw) {
      var l = prep(raw.trim());
      if (!l || l.indexOf("//") === 0) return;
      var m = /^([A-Za-z]\w*)\s*\(\s*n\s*\)\s*=(.+)$/.exec(l);
      if (m && !name) {
        name = m[1];
        var r = m[2].replace(/,?\s*(?:for|when|if|where)?\s*n\s*(?:>=|>)\s*-?\d+\s*\.?\s*$/i, "").trim();
        src = r;
        rhs = parse(r, { callable: function (f) { return f === name || combCallable(f); } });
        return;
      }
      l.split(/[,;]/).forEach(function (piece) {
        piece = piece.trim(); if (!piece) return;
        var mi = /^([A-Za-z]\w*?)(?:\s*\(\s*(-?\d+)\s*\)|_?(\d+))\s*=\s*(.+)$/.exec(piece);
        if (!mi) { extra.push(piece); return; }
        var idx = +(mi[2] != null ? mi[2] : mi[3]);
        init[idx] = evalExpr(mi[4]);
      });
    });
    if (!name) throw uerr("write the recurrence as  a(n) = …");
    extra.forEach(function (x) { if (!/^n\s*(>=|>)/.test(x)) throw uerr("cannot read '" + x + "' (initial conditions look like a(0) = 1)"); });
    var idx = Object.keys(init).map(Number).sort(function (a, b) { return a - b; });
    if (!idx.length) throw uerr("give initial conditions, e.g. " + name + "(0) = 1");
    return { name: name, rhs: rhs, src: src, init: init, idx: idx, n0: idx[0], r0: idx[idx.length - 1] + 1 };
  }
  function recGetter(rec) {
    var memo = {}, depth = 0;
    Object.keys(rec.init).forEach(function (k) { memo[k] = rec.init[k]; });
    function hook(a, env) {
      if (a.name !== rec.name) return a.name === "multi" ? evalMulti(a, env, hook) : undefined;
      if (a.args.length !== 1) throw uerr(rec.name + "() takes one argument");
      var x = evalQ(a.args[0], env, hook);
      var f = x.n / x.d; if (x.n < 0n && f * x.d !== x.n) f -= 1n;   // floor
      return get(Number(f));
    }
    function get(n) {
      if (memo[n] !== undefined) return memo[n];
      if (n < rec.n0) throw uerr(rec.name + "(" + n + ") is needed but not defined (below the first initial condition)");
      if (++depth > 4000) { depth = 0; throw uerr("recursion too deep"); }
      var v = evalQ(rec.rhs, { n: Q(n) }, hook);
      depth--;
      if (babs(v.n).toString(2).length > 400000) throw uerr("terms grow too large");
      memo[n] = v;
      return v;
    }
    return get;
  }
  function recTerms(rec, N) {
    var get = recGetter(rec), out = [];
    if (Array.isArray(N)) { N.slice().sort(function (a, b) { return a - b; }).forEach(function (n) { out.push({ n: n, v: get(n) }); }); return out; }
    for (var n = rec.n0; n <= N; n++) out.push({ n: n, v: get(n) });
    return out;
  }
  /* linear analysis of an AST: → { coef: {shift: Q}, f: AST|null, divs: {b: Q} } ; throws {nl: reason} */
  function NL(reason) { var e = new Error(reason); e.nl = true; return e; }
  function linearize(a, name) {
    function cst(node) { // call-free → evaluate if n-free
      if (hasVar(node, "n")) return null;
      return evalQ(node, {}, combHook);
    }
    function argKind(arg) {
      var v1 = evalQ(arg, { n: Q(1000) }, combHook), v2 = evalQ(arg, { n: Q(1712) }, combHook), v3 = evalQ(arg, { n: Q(4096) }, combHook);
      var d1 = qsub(v1, Q(1000)), d2 = qsub(v2, Q(1712));
      if (qeq(d1, d2) && qint(d1) && d1.n < 0n) return { shift: Number(-d1.n) };
      if (qeq(d1, d2) && qzero(d1)) throw NL(name + "(n) on the right-hand side");
      var r1 = qdiv(Q(1000), v1), r3 = qdiv(Q(4096), v3);
      if (qeq(r1, r3) && qint(r1) && r1.n >= 2n) return { div: Number(r1.n) };
      throw NL("argument " + astStr(arg) + " is not n − k or n/b");
    }
    function L(node) {
      if (!hasCall(node, name)) return { coef: {}, f: node };
      switch (node.t) {
        case "call":
          if (node.name !== name) throw NL(node.name + "() applied to earlier terms");
          var k = argKind(node.args[0]), c = {};
          c[k.shift != null ? "s" + k.shift : "d" + k.div] = Q1;
          return { coef: c, f: null };
        case "neg": { var r = L(node.a), o = {}; Object.keys(r.coef).forEach(function (s) { o[s] = qneg(r.coef[s]); }); return { coef: o, f: r.f ? { t: "neg", a: r.f } : null }; }
        case "bin": {
          if (node.op === "+" || node.op === "-") {
            var x = L(node.a), y = L(node.b), co = Object.assign({}, x.coef);
            Object.keys(y.coef).forEach(function (s) { co[s] = node.op === "+" ? qadd(co[s] || Q0, y.coef[s]) : qsub(co[s] || Q0, y.coef[s]); });
            var f = x.f && y.f ? { t: "bin", op: node.op, a: x.f, b: y.f } : x.f ? x.f : y.f ? (node.op === "-" ? { t: "neg", a: y.f } : y.f) : null;
            return { coef: co, f: f };
          }
          if (node.op === "*" || node.op === "/") {
            var ca = hasCall(node.a, name), cb = hasCall(node.b, name);
            if (node.op === "/" && cb) throw NL("division by a term of the sequence");
            if (ca && cb) throw NL("product of terms (non-linear)");
            var lin = L(ca ? node.a : node.b), other = ca ? node.b : node.a;
            var k2 = cst(other);
            if (k2 === null) throw NL("coefficient " + astStr(other) + " depends on n (not constant-coefficient)");
            if (node.op === "/") k2 = qdiv(Q1, k2);
            var o2 = {}; Object.keys(lin.coef).forEach(function (s) { o2[s] = qmul(lin.coef[s], k2); });
            return { coef: o2, f: lin.f ? { t: "bin", op: node.op, a: ca ? lin.f : other, b: ca ? other : lin.f } : null };
          }
          throw NL("operator " + node.op + " applied to terms (non-linear)");
        }
      }
      throw NL("non-linear use of " + name + "()");
    }
    return L(a);
  }
  function lettersFor(n) { var s = "ABCDEFGHJKLMPQRSTUVWXYZ"; return n < s.length ? s[n] : "A" + n; }

  function recSolve(text, opt) {
    opt = opt || {};
    var rec = typeof text === "string" ? recParse(text) : text;
    var nterms = opt.terms || 12;
    var res = { rec: rec, kind: "general", notes: [] };
    res.terms = recTerms(rec, opt.at || (rec.n0 + nterms - 1 < rec.r0 ? rec.r0 + 3 : rec.n0 + nterms - 1));
    var lin;
    try { lin = linearize(rec.rhs, rec.name); }
    catch (e) { if (!e.nl) throw e; res.notes.push(e.message); return res; }
    var shifts = Object.keys(lin.coef).filter(function (s) { return !qzero(lin.coef[s]); });
    var hasS = shifts.some(function (s) { return s[0] === "s"; }), hasD = shifts.some(function (s) { return s[0] === "d"; });
    var fn = function (n) { return lin.f ? evalQ(lin.f, { n: Q(n) }, combHook) : Q0; };
    if (hasS && hasD) { res.notes.push("mixes n − k and n/b arguments"); return res; }
    if (hasD) {
      var bs = shifts.map(function (s) { return +s.slice(1); });
      if (bs.some(function (b) { return b !== bs[0]; })) { res.notes.push("different divisors n/b"); return res; }
      var b = bs[0], aco = lin.coef["d" + b];
      res.kind = "dc"; res.b = b; res.a = aco; res.fsrc = lin.f ? astStr(lin.f) : "0";
      var k0 = 0; while (Math.pow(b, k0) < rec.n0) k0++;
      var ks = [], get = recGetter(rec), tk = [];
      try { for (var k = k0; k < k0 + 24 && Math.pow(b, k) < 1e15; k++) { tk.push(get(Math.pow(b, k))); ks.push(k); } }
      catch (e) { res.notes.push(e.message); return res; }
      res.k0 = k0; res.tk = tk;
      var sol = solveFromTerms(tk, k0, "k");
      if (sol && sol.ok) {
        res.sub = sol;
        res.subRec = rec.name + "(" + b + "^k) = " + qStr(aco) + "·" + rec.name + "(" + b + "^(k−1)) + f(" + b + "^k)";
        // n-form
        res.nForm = nFormOf(sol, b);
      } else res.notes.push("T(" + b + "^k) does not follow a linear recurrence with constant coefficients (f(n) not polynomial / log-polynomial); see the terms.");
      res.master = masterCase(qnum(aco), b, fn);
      return res;
    }
    // linear, constant coefficient
    var k = 0, c = [];
    shifts.forEach(function (s) { k = Math.max(k, +s.slice(1)); });
    for (var i = 1; i <= k; i++) c.push(lin.coef["s" + i] || Q0);
    while (c.length && qzero(c[c.length - 1])) c.pop();
    k = c.length;
    res.kind = "linear"; res.order = k; res.c = c;
    res.homog = !lin.f;
    res.fsrc = lin.f ? astStr(lin.f) : "0";
    if (rec.idx.length < k) res.notes.push("order " + k + " needs " + k + " initial conditions; only " + rec.idx.length + " given");
    var r0 = rec.r0;
    // forcing annihilator
    var j, fv = [], fAnn = [Q1], fL = 0, fRoots = { roots: [], rest: [Q1], zero: 0 };
    if (lin.f) {
      for (i = 0; i < 40; i++) fv.push(fn(r0 + i));
      if (fv.every(qzero)) { res.homog = true; }
      else {
        var bmf = berlekampMassey(fv.slice(0, 30));
        var okf = bmf.L <= 12 && fv.every(function (x, n) { if (n < bmf.L) return true; var s = Q0; for (var j = 0; j <= bmf.L; j++) s = qadd(s, qmul(bmf.C[j], fv[n - j])); return qzero(s); });
        if (!okf) { res.notes.push("forcing term f(n) = " + res.fsrc + " is not of the form Σ c·n^j·b^n; terms only"); res.kind = "linear-terms"; res.charPoly = charPoly(c); return res; }
        fL = bmf.L; fAnn = []; for (j = 0; j <= fL; j++) fAnn.push(bmf.C[fL - j]);
        fRoots = ratRoots(fAnn);
      }
    }
    res.charPoly = charPoly(c);
    var hr = rootsInField(res.charPoly);
    res.hRoots = hr;
    // particular-solution form
    if (!res.homog) {
      res.forcing = fRoots.roots.map(function (fr) {
        var s = 0; hr.roots.forEach(function (h) { if (h.rational && qeq(h.rational, fr.r)) s = h.m; });
        return { b: fr.r, m: fr.m, s: s };
      });
      if (fRoots.rest.length > 1 || fRoots.zero) res.notes.push("forcing term has non-rational / transient components");
      res.partForm = partFormStr(res.forcing);
    }
    var full = polyMul(res.charPoly, fAnn);
    var R = rootsInField(full);
    res.R = R;
    var D = R.roots.reduce(function (s, r) { return s + r.m; }, 0);
    var start = Math.max(rec.n0, r0 - k) + R.zero;
    var need = []; for (i = 0; i < D + 12; i++) need.push(start + i);
    var get2 = recGetter(rec), vals;
    try { vals = need.map(get2); } catch (e) { res.notes.push(e.message); return res; }
    var fit;
    try { fit = fitClosed(R, vals, start); } catch (e) { res.notes.push(e.message); return res; }
    res.fit = fit;
    res.closed = closedStr(fit, R, "n");
    var ok = vals.every(function (v, t) { return eqVal(fit.field, fit.at(start + t), v); });
    var from = start;
    for (var n = start - 1; n >= rec.n0; n--) { if (eqVal(fit.field, fit.at(n), get2(n))) from = n; else break; }
    res.verified = ok; res.validFrom = from; res.checked = D + 12;
    // homogeneous / particular split
    var hBasis = [], pBasis = [];
    fit.basis.forEach(function (bb, idx) {
      var rt = R.roots[bb.ri], hm = 0;
      hr.roots.forEach(function (h) {
        var same = h.rational && rt.rational ? qeq(h.rational, rt.rational)
          : (!h.rational && !rt.rational && (function () { var x = hr.field.num(h.val), y = R.field.num(rt.val); return Math.hypot(x[0] - y[0], x[1] - y[1]) < 1e-9; })());
        if (same) hm = h.m;
      });
      if (bb.j < hm) hBasis.push(idx); else pBasis.push(idx);
    });
    res.general = generalStr(fit, R, hBasis);
    res.particular = subStr(fit, R, pBasis);
    return res;
  }
  function partFormStr(forcing) {
    var idx = 0;
    return forcing.map(function (f) {
      var poly = [];
      for (var j = 0; j < f.m; j++) poly.push("P" + (idx++) + (j ? "·n" + (j > 1 ? "^" + j : "") : ""));
      var pre = f.s ? (f.s === 1 ? "n·" : "n^" + f.s + "·") : "";
      var core = poly.length > 1 ? "(" + poly.join(" + ") + ")" : poly[0];
      var bp = qeq(f.b, Q1) ? "" : "·" + (f.b.d === 1n && f.b.n > 0n ? f.b.n + "^n" : "(" + qStr(f.b) + ")^n");
      return pre + core + bp;
    }).join(" + ");
  }
  function generalStr(fit, R, idxs) {
    var L = 0;
    return idxs.map(function (k) {
      var b = fit.basis[k], rt = R.roots[b.ri], rp = rootPow(rt, fit.field, "n");
      var mono = b.j === 0 ? "" : b.j === 1 ? "n" : "n^" + b.j;
      return lettersFor(L++) + [mono, rp].filter(Boolean).map(function (x) { return "·" + x; }).join("");
    }).join(" + ") || "0";
  }
  function subStr(fit, R, idxs) {
    var sub = { basis: idxs.map(function (k) { return fit.basis[k]; }), A: idxs.map(function (k) { return fit.A[k]; }), field: fit.field };
    return closedStr(sub, R, "n");
  }
  function nFormOf(sol, b) {
    // rewrite k-terms: n = b^k, r^k = n^log_b r, k = log_b n
    var R = sol.R, F = sol.fit.field, parts = [];
    sol.fit.basis.forEach(function (bb, i) {
      var c = sol.fit.A[i]; if (F.isZero(c)) return;
      var rt = R.roots[bb.ri], rp = "";
      if (rt.rational) {
        var r = rt.rational;
        if (!qeq(r, Q1)) {
          var e = null;
          if (r.d === 1n && r.n > 1n) { var x = 1n, t = 0; while (x < r.n) { x *= BigInt(b); t++; } if (x === r.n) e = t; }
          rp = e != null ? (e === 1 ? "n" : "n^" + e) : (r.d === 1n && r.n > 0n ? "n^(log" + subDigits(b) + " " + r.n + ")" : "(" + qStr(r) + ")^(log" + subDigits(b) + " n)");
        }
      } else rp = "(" + rt.label + ")^(log" + subDigits(b) + " n)";
      var lg = bb.j === 0 ? "" : (bb.j === 1 ? "log" + subDigits(b) + " n" : "(log" + subDigits(b) + " n)^" + bb.j);
      var neg = F === FQ && c.n < 0n, cs = F === FQ ? qStr(neg ? qneg(c) : c) : F.str(c);
      if (F === FQ && c.d !== 1n) cs = "(" + cs + ")";
      var fac = [rp, lg].filter(Boolean).join("·");
      parts.push((parts.length ? (neg ? " − " : " + ") : (neg ? "−" : "")) + (fac ? (cs === "1" ? fac : cs + "·" + fac) : cs));
    });
    return parts.join("") || "0";
  }
  function subDigits(b) { return String(b).split("").map(function (d) { return "₀₁₂₃₄₅₆₇₈₉"[+d]; }).join(""); }
  function masterCase(a, b, fn) {
    // estimate f(n) ~ n^c (log n)^k from values
    var crit = Math.log(a) / Math.log(b);
    var n1 = Math.pow(b, 12), n2 = Math.pow(b, 16), f1, f2, f3;
    try { f1 = qnum(fn(n1)); f2 = qnum(fn(n2)); f3 = qnum(fn(Math.pow(b, 20))); } catch (e) { return null; }
    if (!(f1 > 0 && f2 > 0)) return { crit: crit, note: "f(n) not positive: master theorem not applicable" };
    var c = Math.log(f2 / f1) / Math.log(n2 / n1);
    var c2 = Math.log(f3 / f2) / Math.log(Math.pow(b, 20) / n2);
    var cr = Math.round(c * 1000) / 1000;
    var logLike = Math.abs(c - c2) > 0.004; // drifting exponent → log factor
    var exact = Math.abs(c2 - crit) < 0.02 && !logLike ? "2" : (c2 < crit - 0.02 ? "1" : c2 > crit + 0.02 ? "3" : "2");
    var nc = Math.round(crit * 1000) / 1000;
    var txt;
    if (exact === "1") txt = "Case 1: f(n) = O(n^(" + nc + " − ε)) → T(n) = Θ(n^" + nc + ")";
    else if (exact === "3") txt = "Case 3: f(n) = Ω(n^(" + nc + " + ε)) (regularity holds for polynomial f) → T(n) = Θ(f(n))";
    else txt = "Case 2: f(n) = Θ(n^" + nc + (logLike ? "·log^k n" : "") + ") → T(n) = Θ(n^" + nc + "·log" + (logLike ? "^(k+1)" : "") + " n)";
    return { crit: crit, growth: cr, text: txt };
  }

  /* ================================================================
     POWER SERIES (truncated at N, arrays of Q of length N + 1)
     ================================================================ */
  function sConst(q, N) { var a = [toQ(q)]; for (var i = 1; i <= N; i++) a.push(Q0); return a; }
  function sX(N, k) { var a = sConst(0, N); k = k || 1; if (k <= N) a[k] = Q1; return a; }
  function sAdd(a, b) { return a.map(function (x, i) { return qadd(x, b[i]); }); }
  function sSub(a, b) { return a.map(function (x, i) { return qsub(x, b[i]); }); }
  function sScale(a, q) { return a.map(function (x) { return qmul(x, q); }); }
  function sMul(a, b) {
    var N = a.length - 1, r = sConst(0, N);
    for (var i = 0; i <= N; i++) { if (qzero(a[i])) continue; for (var j = 0; i + j <= N; j++) if (!qzero(b[j])) r[i + j] = qadd(r[i + j], qmul(a[i], b[j])); }
    return r;
  }
  function val(a) { for (var i = 0; i < a.length; i++) if (!qzero(a[i])) return i; return Infinity; }
  function sInv(a) {
    if (qzero(a[0])) throw uerr("1/G(x) needs a non-zero constant term");
    var N = a.length - 1, r = [qdiv(Q1, a[0])];
    for (var n = 1; n <= N; n++) { var s = Q0; for (var k = 1; k <= n; k++) if (!qzero(a[k])) s = qadd(s, qmul(a[k], r[n - k])); r.push(qneg(qdiv(s, a[0]))); }
    return r;
  }
  function shiftDown(a, v) { var N = a.length - 1, r = a.slice(v); while (r.length <= N) r.push(Q0); return r; }
  function sDiv(a, b) {
    var vb = val(b);
    if (vb === Infinity) throw uerr("division by the zero series");
    if (vb > 0) {
      var va = val(a);
      if (va < vb) throw uerr("division by x^" + vb + " leaves negative powers (Laurent series not supported)");
      a = shiftDown(a, vb); b = shiftDown(b, vb);
    }
    return sMul(a, sInv(b));
  }
  function sPowInt(a, k) {
    if (k < 0) return sPowInt(sInv(a), -k);
    var N = a.length - 1, r = sConst(1, N), b = a;
    while (k) { if (k & 1) r = sMul(r, b); k >>= 1; if (k) b = sMul(b, b); }
    return r;
  }
  function sPowRat(a, al) { // a^al, al = Q
    if (qint(al)) return sPowInt(a, Number(al.n));
    if (!qeq(a[0], Q1)) {
      if (qzero(a[0])) throw uerr("fractional power of a series with zero constant term");
      throw uerr("fractional power needs constant term 1 (got " + qStr(a[0]) + ")");
    }
    var N = a.length - 1, f = [Q1];
    for (var n = 1; n <= N; n++) {
      var s = Q0;
      for (var k = 1; k <= n; k++) if (!qzero(a[k])) s = qadd(s, qmul(qsub(qmul(qadd(al, Q1), Q(k)), Q(n)), qmul(a[k], f[n - k])));
      f.push(qdiv(s, Q(n)));
    }
    return f;
  }
  function sExp(a) {
    if (!qzero(a[0])) throw uerr("exp() needs a series with zero constant term");
    var N = a.length - 1, e = [Q1];
    for (var n = 1; n <= N; n++) { var s = Q0; for (var k = 1; k <= n; k++) if (!qzero(a[k])) s = qadd(s, qmul(Q(k), qmul(a[k], e[n - k]))); e.push(qdiv(s, Q(n))); }
    return e;
  }
  function sLog(a) {
    if (!qeq(a[0], Q1)) throw uerr("ln() needs constant term 1");
    var N = a.length - 1, d = []; for (var i = 1; i <= N; i++) d.push(qmul(a[i], Q(i))); d.push(Q0);
    var q = sMul(d, sInv(a)), r = [Q0];
    for (i = 1; i <= N; i++) r.push(qdiv(q[i - 1], Q(i)));
    return r;
  }
  function isConstSeries(a) { for (var i = 1; i < a.length; i++) if (!qzero(a[i])) return false; return true; }
  var GF_FUNCS = ["sqrt", "exp", "ln", "log", "C", "binom", "fact"];
  function evalSeries(a, N) {
    switch (a.t) {
      case "num": return sConst(a.v, N);
      case "var":
        if (a.name === "x" || a.name === "z") return sX(N);
        throw uerr("unknown name '" + a.name + "' (use x)");
      case "neg": return sScale(evalSeries(a.a, N), Q(-1));
      case "fact": { var s = evalSeries(a.a, N); if (!isConstSeries(s)) throw uerr("factorial of a non-constant"); return sConst(fact(smallInt(s[0], "n!", 0, 5000)), N); }
      case "call": {
        var args = a.args.map(function (x) { return evalSeries(x, N); });
        if (a.name === "sqrt") return sPowRat(args[0], Q(1, 2));
        if (a.name === "exp") return sExp(args[0]);
        if (a.name === "ln" || a.name === "log") return sLog(args[0]);
        if (args.every(isConstSeries)) return sConst(evalQ(a, {}, combHook), N);
        throw uerr(a.name + "() of a series is not supported");
      }
      case "big": throw uerr("sum()/prod() not supported inside a generating function");
      case "bin": {
        var x = evalSeries(a.a, N);
        if (a.op === "^") {
          var e = evalSeries(a.b, N);
          if (!isConstSeries(e)) throw uerr("exponent must be a constant");
          if (Math.abs(qnum(e[0])) > 5000) throw uerr("exponent too large");
          return sPowRat(x, e[0]);
        }
        var y = evalSeries(a.b, N);
        if (a.op === "+") return sAdd(x, y);
        if (a.op === "-") return sSub(x, y);
        if (a.op === "*") return sMul(x, y);
        if (a.op === "/") return sDiv(x, y);
        throw uerr("operator " + a.op + " not supported for series");
      }
    }
    throw uerr("bad expression");
  }
  var GUARD = 12;
  function usesIrrational(a) { if (!a || typeof a !== "object") return false; if (a.t === "call" && (a.name === "sqrt" || a.name === "exp" || a.name === "ln" || a.name === "log")) return true; if (a.t === "bin" && a.op === "^" && a.b.t !== "num" && !(a.b.t === "neg" && a.b.a.t === "num")) return true; if (a.t === "bin" && a.op === "^" && a.b.t === "num" && !qint(a.b.v)) return true; return ["a", "b"].some(function (k) { return usesIrrational(a[k]); }) || (a.args || []).some(usesIrrational); }
  function gfEval(text, N) {
    N = N == null ? 12 : N;
    if (N > 400) throw uerr("at most 400 coefficients");
    var t = String(text).trim(), m = /^seq\s*:\s*(.+)$/i.exec(t);
    if (m) {
      var seq = m[1].split(/[,\s]+/).filter(Boolean).map(function (x) { return evalExpr(x); });
      var g = seqGF(seq);
      var coef = seq.slice(0, N + 1);
      // extend with the recurrence
      while (coef.length <= N) { var n = coef.length, s = Q0; for (var j = 1; j <= g.L; j++) s = qsub(s, qmul(g.Q[j] || Q0, coef[n - j])); coef.push(g.L ? s : Q0); }
      return { seq: true, given: seq.length, coef: coef.slice(0, N + 1), rational: { P: g.P, Q: g.Q, L: g.L, enough: g.enough } };
    }
    var ast = parse(t, { callable: function (f) { return GF_FUNCS.indexOf(f) >= 0; } });
    var full = evalSeries(ast, N + GUARD);
    var res = { coef: full.slice(0, N + 1) };
    if (!usesIrrational(ast)) {
      var bm = berlekampMassey(full);
      if (2 * bm.L + 2 <= full.length) {
        var g2 = seqGF(full);
        res.rational = { P: g2.P, Q: g2.Q, L: g2.L, enough: true };
      }
    }
    return res;
  }
  function gfLines(text, N) {
    return String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l && l.indexOf("//") !== 0; })
      .map(function (l) { var lab = null, m = /^([^:=]+?):(?!\s*\d+\s*,)(.+)$/.exec(l); if (m && !/^seq$/i.test(m[1].trim())) { lab = m[1].trim(); l = m[2].trim(); } try { return { label: lab, src: l, r: gfEval(l, N) }; } catch (e) { return { label: lab, src: l, error: e.message }; } });
  }

  /* ================================================================
     INTEGER SOLUTIONS  x1 + x2 + … = n  with constraints
     ================================================================ */
  function ieParse(text) {
    var lines = String(text || "").split("\n").map(function (l) { return prep(l.trim()); }).filter(function (l) { return l && l.indexOf("//") !== 0; });
    var eq = null, cons = [];
    lines.forEach(function (l) {
      if (!eq && /[A-Za-z]\w*\s*\+/.test(l) && /(<=|>=|<|>|=)/.test(l)) { eq = l; return; }
      var depth = 0, cur = "";
      for (var i = 0; i < l.length; i++) { var c = l[i]; if (c === "{") depth++; if (c === "}") depth--; if ((c === "," || c === ";") && !depth) { cons.push(cur); cur = ""; } else cur += c; }
      cons.push(cur);
    });
    if (!eq) throw uerr("first give the equation, e.g. x1 + x2 + x3 = 10");
    var m = /^(.+?)(<=|<|>=|>|=)\s*(-?\d+)\s*$/.exec(eq);
    if (!m) throw uerr("cannot read the equation '" + eq + "'");
    var rel = m[2], n = +m[3];
    if (rel === "<") { rel = "<="; n -= 1; }
    if (rel === ">" || rel === ">=") throw uerr("only '=' and '≤' totals are supported");
    var vars = [];
    m[1].split("+").forEach(function (term) {
      term = term.trim(); var mt = /^(\d*)\s*\*?\s*([A-Za-z]\w*)$/.exec(term);
      if (!mt) throw uerr("cannot read the term '" + term + "' (use x1 + 2x2 + …)");
      if (vars.some(function (v) { return v.name === mt[2]; })) throw uerr("variable " + mt[2] + " appears twice");
      vars.push({ name: mt[2], c: mt[1] ? +mt[1] : 1, lo: 0, hi: Infinity, mods: [], set: null, not: [] });
    });
    if (!vars.length) throw uerr("no variables");
    function targets(name) {
      if (/^(all|each|every|xi|x_i)$/i.test(name) && !vars.some(function (v) { return v.name === name; })) return vars;
      var v = vars.filter(function (x) { return x.name === name; });
      if (!v.length) throw uerr("unknown variable '" + name + "'");
      return v;
    }
    cons.forEach(function (raw) {
      var c = raw.trim(); if (!c) return;
      var r;
      if ((r = /^(-?\d+)\s*(<=|<)\s*([A-Za-z]\w*)\s*(<=|<)\s*(-?\d+)$/.exec(c))) {
        targets(r[3]).forEach(function (v) { v.lo = Math.max(v.lo, +r[1] + (r[2] === "<" ? 1 : 0)); v.hi = Math.min(v.hi, +r[5] - (r[4] === "<" ? 1 : 0)); });
      } else if ((r = /^([A-Za-z]\w*)\s*(<=|<|>=|>|=|!=)\s*(-?\d+)$/.exec(c))) {
        targets(r[1]).forEach(function (v) {
          var k = +r[3];
          if (r[2] === ">=") v.lo = Math.max(v.lo, k); else if (r[2] === ">") v.lo = Math.max(v.lo, k + 1);
          else if (r[2] === "<=") v.hi = Math.min(v.hi, k); else if (r[2] === "<") v.hi = Math.min(v.hi, k - 1);
          else if (r[2] === "=") { v.lo = Math.max(v.lo, k); v.hi = Math.min(v.hi, k); }
          else v.not.push(k);
        });
      } else if ((r = /^(-?\d+)\s*(<=|<)\s*([A-Za-z]\w*)$/.exec(c))) {
        targets(r[3]).forEach(function (v) { v.lo = Math.max(v.lo, +r[1] + (r[2] === "<" ? 1 : 0)); });
      } else if ((r = /^([A-Za-z]\w*)\s+(?:is\s+)?(even|odd)$/i.exec(c))) {
        targets(r[1]).forEach(function (v) { v.mods.push([2, r[2].toLowerCase() === "even" ? 0 : 1]); });
      } else if ((r = /^([A-Za-z]\w*)\s*(?:%|mod)\s*(\d+)\s*=\s*(\d+)$/.exec(c))) {
        targets(r[1]).forEach(function (v) { v.mods.push([+r[2], +r[3] % +r[2]]); });
      } else if ((r = /^([A-Za-z]\w*)\s+(?:is\s+)?(?:a\s+)?multiple\s+of\s+(\d+)$/i.exec(c))) {
        targets(r[1]).forEach(function (v) { v.mods.push([+r[2], 0]); });
      } else if ((r = /^([A-Za-z]\w*)\s*(?:in|∈)\s*\{([^}]*)\}$/.exec(c))) {
        var set = r[2].split(/[,\s]+/).filter(Boolean).map(Number);
        if (set.some(isNaN)) throw uerr("bad set in '" + c + "'");
        targets(r[1]).forEach(function (v) { v.set = v.set ? v.set.filter(function (x) { return set.indexOf(x) >= 0; }) : set; });
      } else throw uerr("cannot read the constraint '" + c + "'");
    });
    return { vars: vars, n: n, rel: rel };
  }
  function ieCount(text) {
    var P = typeof text === "string" ? ieParse(text) : text, vars = P.vars, n = P.n;
    if (n > 20000) throw uerr("total limited to 20000");
    var sumLo = vars.reduce(function (s, v) { return s + v.c * v.lo; }, 0);
    // allowed values per variable
    vars.forEach(function (v) {
      var top = Math.floor((n - (sumLo - v.c * v.lo)) / v.c);
      var hi = Math.min(v.hi, top), vals = [];
      for (var x = v.lo; x <= hi; x++) {
        if (v.set && v.set.indexOf(x) < 0) continue;
        if (v.not.indexOf(x) >= 0) continue;
        if (v.mods.some(function (md) { return ((x % md[0]) + md[0]) % md[0] !== md[1]; })) continue;
        vals.push(x);
      }
      v.vals = vals;
    });
    // exact count by DP over the weighted sum
    var dp = new Array(n + 1).fill(0n), off = 0;
    var minS = vars.reduce(function (s, v) { return s + (v.vals.length ? v.c * v.vals[0] : 0); }, 0);
    if (minS < 0) off = -minS;
    var W = n + off;
    dp = new Array(W + 1).fill(0n); dp[off] = 1n;
    vars.forEach(function (v) {
      var nd = new Array(W + 1).fill(0n);
      for (var s = 0; s <= W; s++) if (dp[s]) v.vals.forEach(function (x) { var t = s + v.c * x; if (t >= 0 && t <= W) nd[t] += dp[s]; });
      dp = nd;
    });
    var count = 0n;
    if (P.rel === "=") count = dp[n + off];
    else for (var s = 0; s <= n + off; s++) count += dp[s];
    // brute force cross-check
    var space = vars.reduce(function (p, v) { return p * Math.max(1, v.vals.length); }, 1), brute = null, examples = [];
    if (space <= 3e6) {
      var cnt = 0, cur = [];
      (function rec(i, sum) {
        if (sum > n) return;
        if (i === vars.length) { if (P.rel === "=" ? sum === n : sum <= n) { cnt++; if (examples.length < 6) examples.push(cur.slice()); } return; }
        var v = vars[i];
        for (var k = 0; k < v.vals.length; k++) { cur[i] = v.vals[k]; rec(i + 1, sum + v.c * v.vals[k]); }
      })(0, 0);
      brute = cnt;
    }
    var res = { vars: vars, n: n, rel: P.rel, count: count, brute: brute, examples: examples };
    var facs = vars.map(gfFactor); if (P.rel === "<=") facs.push("1/(1 − x)");
    res.gf = facs.map(function (f) { return facs.length > 1 && f.indexOf("/") >= 0 ? "[" + f + "]" : f; }).join("·");
    res.pie = pieDerive(P);
    return res;
  }
  function gfFactor(v) {
    var xp = function (e) { return e === 0 ? "1" : e === 1 ? "x" : "x^" + e; };
    var c = v.c;
    if (v.set || v.not.length || v.mods.length > 1) {
      var shown = v.vals.slice(0, 5).map(function (x) { return xp(c * x); });
      return "(" + shown.join(" + ") + (v.vals.length > 5 ? " + …" : "") + ")";
    }
    if (v.mods.length === 1) {
      var md = v.mods[0], m = md[0], first = v.lo; while (((first % m) + m) % m !== md[1]) first++;
      if (v.hi === Infinity) return (first ? xp(c * first) + "/" : "1/") + "(1 − " + xp(c * m) + ")";
      var cnt = Math.floor((v.hi - first) / m) + 1;
      return (first ? xp(c * first) + "·" : "") + "(1 − " + xp(c * m * cnt) + ")/(1 − " + xp(c * m) + ")";
    }
    if (v.hi === Infinity) return (v.lo ? xp(c * v.lo) + "/" : "1/") + "(1 − " + xp(c) + ")";
    if (v.hi - v.lo <= 4) { var t = []; for (var x = v.lo; x <= v.hi; x++) t.push(xp(c * x)); return "(" + t.join(" + ") + ")"; }
    return (v.lo ? xp(c * v.lo) + "·" : "") + "(1 − " + xp(c * (v.hi - v.lo + 1)) + ")/(1 − " + xp(c) + ")";
  }
  function pieDerive(P) {
    var vars = P.vars;
    if (vars.some(function (v) { return v.c !== 1 || v.set || v.not.length || v.mods.length; })) return null;
    var k = vars.length + (P.rel === "<=" ? 1 : 0);
    var sumLo = vars.reduce(function (s, v) { return s + v.lo; }, 0), n2 = P.n - sumLo;
    var steps = [];
    if (P.rel === "<=") steps.push("Add a slack variable s ≥ 0 so the total becomes an equation in " + k + " variables.");
    if (sumLo) steps.push("Substitute y_i = x_i − (lower bound): Σ lower bounds = " + sumLo + ", so the new total is " + P.n + " − " + sumLo + " = " + n2 + ".");
    if (n2 < 0) return { steps: steps.concat(["The total is negative: no solutions."]), terms: [], total: 0n, k: k, n2: n2 };
    var ub = vars.filter(function (v) { return v.hi !== Infinity; }).map(function (v) { return { name: v.name, w: v.hi - v.lo + 1 }; });
    if (ub.some(function (u) { return u.w <= 0; })) return { steps: steps.concat(["Some upper bound is below its lower bound: no solutions."]), terms: [], total: 0n, k: k, n2: n2 };
    if (ub.length > 16) return null;
    steps.push("Without upper bounds: C(" + n2 + " + " + (k - 1) + ", " + (k - 1) + ") = C(" + (n2 + k - 1) + ", " + (k - 1) + ").");
    if (ub.length) steps.push("Upper bounds: let A_i = solutions with y_i ≥ (bound + 1). Inclusion–exclusion over " + ub.length + " bounded variable" + (ub.length > 1 ? "s" : "") + ":");
    var groups = {};
    for (var mask = 0; mask < (1 << ub.length); mask++) {
      var sz = 0, w = 0;
      for (var i = 0; i < ub.length; i++) if (mask & (1 << i)) { sz++; w += ub[i].w; }
      var m = n2 - w; if (m < 0) continue;
      var key = sz + ":" + m; groups[key] = groups[key] || { sz: sz, m: m, mult: 0 }; groups[key].mult++;
    }
    var terms = Object.keys(groups).map(function (k2) { return groups[k2]; }).sort(function (a, b) { return a.sz - b.sz || b.m - a.m; });
    var total = 0n;
    terms.forEach(function (t) { t.val = BigInt(t.mult) * binom(t.m + k - 1, k - 1); t.sign = t.sz % 2 ? -1 : 1; total += t.sign < 0 ? -t.val : t.val; t.txt = (t.mult > 1 ? t.mult + "·" : "") + "C(" + (t.m + k - 1) + ", " + (k - 1) + ")"; });
    return { steps: steps, terms: terms, total: total, k: k, n2: n2 };
  }

  DM.eng.count = {
    Q: Q, qadd: qadd, qsub: qsub, qmul: qmul, qdiv: qdiv, qneg: qneg, qpow: qpow, qeq: qeq, qStr: qStr, qnum: qnum,
    fact: fact, dfact: dfact, binom: binom, perm: perm, stirling2: stirling2, stirling1: stirling1, bell: bell, derange: derange,
    catalan: catalan, partitions: partitions, partitionsK: partitionsK, partitionsExact: partitionsExact, surj: surj,
    multinomial: multinomial, fib: fib, phi: phi, gcd: bgcd, lcm: blcm, factorInt: factorInt,
    lex: lex, parse: parse, evalExpr: evalExpr, evalLines: evalLines, tableSpec: tableSpec,
    polyMul: polyMul, polyStr: polyStr, ratRoots: ratRoots, charPoly: charPoly, rootsInField: rootsInField,
    berlekampMassey: berlekampMassey, seqGF: seqGF, recFromC: recFromC, solveFromTerms: solveFromTerms,
    recParse: recParse, recTerms: recTerms, recSolve: recSolve,
    sConst: sConst, sX: sX, sAdd: sAdd, sSub: sSub, sMul: sMul, sInv: sInv, sDiv: sDiv, sPow: sPowInt, sPowRat: sPowRat, sExp: sExp, sLog: sLog,
    gfEval: gfEval, gfLines: gfLines, ieParse: ieParse, ieCount: ieCount
  };

  /* ================================================================
     WIDGETS
     ================================================================ */
  function qHtml(q, maxLen) {
    var s = qStr(q).replace(/^-/, "−");
    maxLen = maxLen || 120;
    if (s.length > maxLen) {
      var digits = babs(q.n).toString().length;
      return '<span class="cc-num" title="' + esc(s) + '">' + esc(s.slice(0, 40)) + "…" + esc(s.slice(-12)) + "</span> <span class=\"w-note\">(" + digits + " digits)</span>";
    }
    return '<span class="cc-num">' + esc(s) + "</span>";
  }
  function approx(q) { if (q.d === 1n && babs(q.n) < 10n ** 15n) return ""; var x = qnum(q); return isFinite(x) ? "≈ " + (Math.abs(x) >= 1e6 || Math.abs(x) < 1e-3 ? x.toExponential(6) : Number(x.toPrecision(10))) : ""; }

  DM.register("comb-calc", function (host) {
    var text = U.widgetSrc(host), tbl = host.getAttribute("data-table");
    var body = U.shell(host, "Combinatorics calculator");
    U.editor(body, text, function (src, out) {
      var rows = evalLines(src), h = "";
      if (rows.length) {
        h += U.table(["", "Expression", "Value", ""], rows.map(function (r) {
          return [r.label ? "<b>" + esc(r.label) + "</b>" : "", "<code>" + esc(r.src) + "</code>",
            r.error ? '<span class="bad">' + esc(r.error) + "</span>" : qHtml(r.value), r.error ? "" : '<span class="w-note">' + approx(r.value) + "</span>"];
        }), { cls: "cc-tbl" });
      }
      if (tbl) {
        var env = {}; rows.forEach(function (r) { if (r.assign && r.value) env[r.label.replace(/\s*=$/, "")] = r.value; });
        var T = tableSpec(tbl, env);
        h += '<div class="w-section"><h5>' + esc(T.expr) + " for " + esc(T.v) + " = " + T.rows[0].i + " … " + T.rows[T.rows.length - 1].i + "</h5>" +
          '<div class="tbl-wrap"><table class="tbl dense cc-row"><tbody><tr><th>' + esc(T.v) + "</th>" + T.rows.map(function (r) { return "<td>" + r.i + "</td>"; }).join("") +
          "</tr><tr><th>value</th>" + T.rows.map(function (r) { return "<td>" + (r.err ? '<span class="bad">!</span>' : qHtml(r.v, 30)) + "</td>"; }).join("") + "</tr></tbody></table></div></div>";
      }
      if (!h) h = '<div class="w-note">Type expressions such as C(10, 3), S(5, 2), D(6), Cat(4), surj(5, 3), sum(k=0..5, C(5,k)).</div>';
      out.innerHTML = h + '<div class="w-note">Functions: C P n! n!! S s B D Cat p pk surj multi F phi gcd lcm floor ceil min max sum prod · assignments like <code>n = 10</code>.</div>';
    });
  });

  function termsRow(terms, name) {
    return '<div class="tbl-wrap"><table class="tbl dense cc-row"><tbody><tr><th>n</th>' + terms.map(function (t) { return "<td>" + t.n + "</td>"; }).join("") +
      "</tr><tr><th>" + esc(name) + "(n)</th>" + terms.map(function (t) { return "<td>" + qHtml(t.v, 24) + "</td>"; }).join("") + "</tr></tbody></table></div>";
  }
  function rootsHtml(R) {
    var parts = R.roots.map(function (r) { return "<b>" + esc(r.label.replace(/^-/, "−")) + "</b>" + (r.m > 1 ? " (multiplicity " + r.m + ")" : ""); });
    if (R.zero) parts.push("<b>0</b>" + (R.zero > 1 ? " (multiplicity " + R.zero + ")" : ""));
    return parts.join(", ");
  }
  DM.register("rec-solve", function (host) {
    var text = U.widgetSrc(host), nt = +(host.getAttribute("data-terms") || 12), at = host.getAttribute("data-at");
    var body = U.shell(host, "Recurrence solver");
    U.editor(body, text, function (src, out) {
      var r = recSolve(src, { terms: nt, at: at ? U.nums(at) : null }), rec = r.rec, nm = rec.name, h = "";
      h += '<div class="w-out">Recurrence: <code>' + esc(nm) + "(n) = " + esc(rec.src) + "</code> · initial: " +
        rec.idx.map(function (i) { return "<code>" + esc(nm) + "(" + i + ") = " + esc(qStr(rec.init[i])) + "</code>"; }).join(", ") + "</div>";
      h += '<div class="w-section"><h5>Terms</h5>' + termsRow(r.terms, nm) + "</div>";
      if (r.kind === "linear" || r.kind === "linear-terms") {
        h += '<div class="w-section"><h5>Linear, constant coefficients</h5><ul class="rec-facts">' +
          "<li>Order <b>" + r.order + "</b>, " + (r.homog ? "<b>homogeneous</b>" : "<b>non-homogeneous</b>, f(n) = <code>" + esc(r.fsrc) + "</code>") + "</li>" +
          (r.order ? "<li>Characteristic equation: <code>" + polyStr(r.charPoly, "r", true) + " = 0</code>" + (r.hRoots ? " → roots " + rootsHtml(r.hRoots) : "") + "</li>" : "") +
          (r.hRoots && r.order ? "<li>Homogeneous solution: <code>" + supHtml(r.general) + "</code></li>" : "") +
          (r.partForm ? "<li>Form of the particular solution: <code>" + supHtml(r.partForm) + "</code>" + (r.forcing.some(function (f) { return f.s; }) ? ' <span class="w-note">(extra n<sup>s</sup> because the base is a characteristic root of multiplicity s)</span>' : "") + "</li>" : "") +
          (r.particular && !r.homog ? "<li>Particular solution: <code>" + supHtml(r.particular) + "</code></li>" : "") +
          "</ul></div>";
      }
      if (r.closed) {
        h += '<div class="w-section"><h5>Closed form</h5><div class="rec-closed">' + esc(nm) + "(n) = " + supHtml(r.closed) + "</div>" +
          '<div class="verdict-row"><span class="' + (r.verified ? "yes" : "no") + '">' + (r.verified ? "✓ matches the recurrence" : "✗ check failed") + " for n = " + r.validFrom + " … " + (r.validFrom + r.checked - 1) + "</span>" +
          (r.validFrom > rec.n0 ? '<span class="no">holds for n ≥ ' + r.validFrom + " only</span>" : "") + "</div></div>";
      }
      if (r.kind === "dc") {
        h += '<div class="w-section"><h5>Divide and conquer: substitute n = ' + r.b + "<sup>k</sup></h5>";
        h += '<div class="w-out">t<sub>k</sub> = ' + esc(nm) + "(" + r.b + "<sup>k</sup>) for k = " + r.k0 + "…: " + r.tk.slice(0, 8).map(function (q) { return esc(qStr(q)); }).join(", ") + ", …</div>";
        if (r.sub) h += '<div class="rec-closed">' + esc(nm) + "(" + r.b + "<sup>k</sup>) = " + supHtml(r.sub.closed) + "</div>" +
          '<div class="rec-closed">' + esc(nm) + "(n) = " + supHtml(r.nForm) + ' <span class="w-note">(for n a power of ' + r.b + ")</span></div>";
        if (r.master) h += '<div class="w-note">Master theorem: a = ' + esc(qStr(r.a)) + ", b = " + r.b + ", n<sup>log<sub>b</sub> a</sup> = n<sup>" + (Math.round(r.master.crit * 1000) / 1000) + "</sup>. " + esc(r.master.text || r.master.note || "") + "</div>";
        h += "</div>";
      }
      if (r.notes.length) h += '<div class="w-note">' + r.notes.map(esc).join("<br>") + "</div>";
      out.innerHTML = h;
    });
  });

  function coefTable(coef, k, egf) {
    var chunks = [], per = 13;
    for (var i = 0; i < coef.length; i += per) chunks.push([i, coef.slice(i, i + per)]);
    return chunks.map(function (c) {
      var st = c[0];
      return '<div class="tbl-wrap"><table class="tbl dense cc-row"><tbody><tr><th>n</th>' + c[1].map(function (_, j) { return "<td" + (st + j === k ? ' class="hlc"' : "") + ">" + (st + j) + "</td>"; }).join("") +
        "</tr><tr><th>a<sub>n</sub></th>" + c[1].map(function (q, j) { return "<td" + (st + j === k ? ' class="hlc"' : "") + ">" + qHtml(q, 24) + "</td>"; }).join("") + "</tr>" +
        (egf ? "<tr><th>n!·a<sub>n</sub></th>" + c[1].map(function (q, j) { return "<td" + (st + j === k ? ' class="hlc"' : "") + ">" + qHtml(qmul(q, Q(fact(st + j))), 24) + "</td>"; }).join("") + "</tr>" : "") +
        "</tbody></table></div>";
    }).join("");
  }
  DM.register("gf-calc", function (host) {
    var text = U.widgetSrc(host), N = +(host.getAttribute("data-n") || 12), kk = host.getAttribute("data-k"), egf = host.getAttribute("data-egf") === "1";
    var K = kk == null ? null : +kk;
    if (K != null && K > N) N = K;
    var body = U.shell(host, "Generating-function calculator");
    U.editor(body, text, function (src, out) {
      var h = "";
      gfLines(src, N).forEach(function (L) {
        h += '<div class="w-section"><h5>' + (L.label ? esc(L.label) + ": " : "") + "<code>" + esc(L.src) + "</code></h5>";
        if (L.error) { h += '<div class="w-err">' + esc(L.error) + "</div></div>"; return; }
        var r = L.r;
        if (K != null) h += '<div class="w-out">[x<sup>' + K + "</sup>] = <span class=\"out-seq\">" + esc(qStr(r.coef[K])) + "</span>" + (egf ? " → " + K + "!·a = <b>" + esc(qStr(qmul(r.coef[K], Q(fact(K))))) + "</b>" : "") + "</div>";
        h += coefTable(r.coef, K, egf);
        if (r.rational && r.rational.L > 0 && r.rational.Q.length === 1 && !r.seq) {
          h += '<div class="w-out">A polynomial of degree ' + (r.rational.P.length - 1) + ": coefficients vanish from x<sup>" + r.rational.P.length + "</sup> on.</div>";
        } else if (r.rational && r.rational.L > 0) {
          var g = r.rational;
          h += '<div class="w-out">' + (r.seq ? "Shortest linear recurrence of the given " + r.given + " terms" + (g.enough ? "" : ' <span class="bad">(too few terms to be sure)</span>') : "Rational: the coefficients satisfy") +
            " <code>" + esc(recFromC(g.Q)) + "</code> for n ≥ " + g.L + "; G(x) = <code>" + (g.P.filter(function (c) { return !qzero(c); }).length > 1 ? "(" + polyStr(g.P, "x", true, true) + ")" : polyStr(g.P, "x", true, true)) + " / (" + polyStr(g.Q, "x", true, true) + ")</code></div>";
        }
      });
      out.innerHTML = h || '<div class="w-note">One generating function per line.</div>';
    });
  });

  DM.register("ie-count", function (host) {
    var text = U.widgetSrc(host);
    var body = U.shell(host, "Integer solutions counter");
    U.editor(body, text, function (src, out) {
      var r = ieCount(src), h = "";
      h += '<div class="w-out">Number of solutions: <span class="out-seq">' + r.count + "</span>" +
        (r.brute != null ? ' <span class="verdict-row" style="display:inline-flex"><span class="' + (BigInt(r.brute) === r.count ? "yes" : "no") + '">brute force: ' + r.brute + "</span></span>" : "") + "</div>";
      h += U.table(["Variable", "Coefficient", "Allowed values"], r.vars.map(function (v) {
        var vs = v.vals.length <= 14 ? v.vals.join(", ") : v.vals.slice(0, 10).join(", ") + ", …, " + v.vals[v.vals.length - 1];
        return ["<code>" + esc(v.name) + "</code>", v.c, (vs || '<span class="bad">none</span>') + ' <span class="w-note">(' + v.vals.length + ")</span>"];
      }));
      if (r.pie) {
        h += '<div class="w-section"><h5>Stars and bars + inclusion–exclusion</h5><ol class="steps">' + r.pie.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>";
        if (r.pie.terms.length) {
          h += '<div class="w-out pie-sum">' + r.pie.terms.map(function (t, i) { return (i ? (t.sign < 0 ? " − " : " + ") : (t.sign < 0 ? "−" : "")) + esc(t.txt); }).join("") +
            "<br>= " + r.pie.terms.map(function (t, i) { return (i ? (t.sign < 0 ? " − " : " + ") : (t.sign < 0 ? "−" : "")) + t.val; }).join("") + " = <b>" + r.pie.total + "</b></div>";
        }
        h += "</div>";
      }
      h += '<div class="w-section"><h5>Generating function</h5><div class="w-out">Answer = [x<sup>' + r.n + "</sup>] " + supHtml(r.gf) + "</div></div>";
      if (r.examples.length) h += '<div class="w-note">Examples: ' + r.examples.map(function (e) { return "(" + e.join(", ") + ")"; }).join(" ") + "</div>";
      out.innerHTML = h;
    });
  });

  /* ================================================================
     VALIDATORS (tools/check_widgets.js)
     ================================================================ */
  function srcOf(text, a) {
    var id = a && a["data-src"], blk = id && DM.__shared && DM.__shared[id];
    return ((blk ? blk.replace(/^\n+/, "") + "\n" : "") + text).trim();
  }
  DM.validate["comb-calc"] = function (text, a) {
    var errs = [];
    evalLines(srcOf(text, a)).forEach(function (r) { if (r.error) errs.push((r.label ? r.label + ": " : "") + r.src + " → " + r.error); });
    if (a["data-table"]) { try { tableSpec(a["data-table"], {}).rows.forEach(function (r) { if (r.err) errs.push("table: " + r.err); }); } catch (e) { errs.push(e.message); } }
    return errs;
  };
  DM.validate["rec-solve"] = function (text, a) {
    try {
      var r = recSolve(srcOf(text, a), { terms: +(a["data-terms"] || 12), at: a["data-at"] ? U.nums(a["data-at"]) : null });
      if (r.kind === "linear" && r.closed && !r.verified) return ["closed form does not verify"];
      return [];
    } catch (e) { return [e.message]; }
  };
  DM.validate["gf-calc"] = function (text, a) {
    var N = +(a["data-n"] || 12), K = a["data-k"] != null ? +a["data-k"] : null;
    return gfLines(srcOf(text, a), Math.max(N, K || 0)).filter(function (L) { return L.error; }).map(function (L) { return L.src + " → " + L.error; });
  };
  DM.validate["ie-count"] = function (text, a) {
    try { var r = ieCount(srcOf(text, a)); if (r.brute != null && BigInt(r.brute) !== r.count) return ["DP and brute force disagree"]; if (r.pie && r.pie.total !== r.count) return ["inclusion–exclusion disagrees with the count"]; return []; }
    catch (e) { return [e.message]; }
  };
})();
