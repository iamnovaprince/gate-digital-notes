/* =====================================================================
   GATE CSE · Discrete Mathematics — logic module
   ---------------------------------------------------------------------
   DM.eng.logic:
     parse(text)            → AST of a propositional formula
     show(ast)              → pretty string (minimal parentheses)
     vars(ast[, list])      → variable names (alphabetical unless list given)
     evaluate(ast, env)     → boolean
     table(asts, vars)      → { vars, rows: [{ env, vals: [bool…], idx }] }   (T-first row order)
     classify(ast, vars)    → "tautology" | "contradiction" | "contingency"
     minterms(ast, vars)    → indices (1 = T, first variable = MSB)
     dnf/cnf(ast, vars)     → canonical DNF / CNF strings;  minDNF / minCNF (Quine–McCluskey)
     relate(a, b)           → "equivalent" | "a ⇒ b" | "b ⇒ a" | "neither"
     post(fn)               → { T0, T1, S, M, L, anf } for a truth function { arity, f(bits[]) }
     complete(fns)          → { complete, missing: [class…] }
     argCheck(premises, conclusion) → { valid, critical, counter, chain, fallacy, inconsistent }
     folParse(text), folShow(ast), folEval(ast, model), folValid(ast…), parseModel(text)
   Widgets: .tt-calc, .arg-check, .fc-check, .fol-eval (see BLUEPRINT.md).
   ===================================================================== */
(function () {
  "use strict";
  var DM = window.DM, U = DM.util, esc = U.esc, $ = U.$;

  /* ================================================================
     PROPOSITIONAL PARSER
     precedence (low → high): ↔ ≡ | → ← (right assoc) | ⊕ | ∨ | ∧ ↑ ↓ | ¬ (prefix), ' (postfix)
     ================================================================ */
  var SYMS = [
    ["<->", "iff"], ["<=>", "iff"], ["->", "imp"], ["=>", "imp"], ["<-", "rimp"], ["&&", "and"], ["||", "or"], ["/\\", "and"], ["\\/", "or"],
    ["¬", "not"], ["~", "not"], ["!", "not"], ["∧", "and"], ["&", "and"], ["^", "and"], ["·", "and"], ["*", "and"], ["∨", "or"], ["|", "or"], ["+", "or"],
    ["→", "imp"], ["⇒", "imp"], ["↔", "iff"], ["⇔", "iff"], ["≡", "iff"], ["←", "rimp"], ["⊕", "xor"], ["↑", "nand"], ["↓", "nor"],
    ["(", "("], [")", ")"], ["'", "prime"], ["’", "prime"]
  ];
  var WORDS = { not: "not", and: "and", or: "or", xor: "xor", implies: "imp", iff: "iff", nand: "nand", nor: "nor" };
  var CONSTS = { T: true, F: false, true: true, false: false, "1": true, "0": false, "⊤": true, "⊥": false };

  function perr(msg) { return U.uerr(msg); }

  function lex(src) {
    var s = String(src), t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "⊤" || c === "⊥") { t.push({ k: "const", v: CONSTS[c] }); i++; continue; }
      if (/[A-Za-z_]/.test(c)) {
        var j = i; while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
        var w = s.slice(i, j); i = j;
        if (WORDS[w]) t.push({ k: "op", v: WORDS[w] });
        else if (w in CONSTS) t.push({ k: "const", v: CONSTS[w] });
        else t.push({ k: "var", v: w });
        continue;
      }
      if (c === "0" || c === "1") { t.push({ k: "const", v: c === "1" }); i++; continue; }
      var m = null;
      for (var q = 0; q < SYMS.length; q++) if (s.substr(i, SYMS[q][0].length) === SYMS[q][0]) { m = SYMS[q]; break; }
      if (!m) throw perr("unexpected character '" + c + "' in “" + s.trim() + "”");
      t.push({ k: "op", v: m[1], raw: m[0] }); i += m[0].length;
    }
    return t;
  }

  function parse(src) {
    var t = lex(src), p = 0;
    if (!t.length) throw perr("empty formula");
    function is(v) { return t[p] && t[p].k === "op" && t[p].v === v; }
    function iff() { var a = imp(); while (is("iff")) { p++; a = { op: "iff", a: a, b: imp() }; } return a; }
    function imp() {
      var a = xor();
      if (is("imp")) { p++; return { op: "imp", a: a, b: imp() }; }
      if (is("rimp")) { p++; return { op: "imp", a: imp(), b: a }; }
      return a;
    }
    function xor() { var a = or(); while (is("xor")) { p++; a = { op: "xor", a: a, b: or() }; } return a; }
    function or() { var a = and(); while (is("or")) { p++; a = { op: "or", a: a, b: and() }; } return a; }
    function and() {
      var a = un();
      while (is("and") || is("nand") || is("nor")) { var o = t[p++].v; a = { op: o, a: a, b: un() }; }
      return a;
    }
    function un() {
      if (is("not")) { p++; return { op: "not", a: un() }; }
      var a = atom();
      while (is("prime")) { p++; a = { op: "not", a: a }; }
      return a;
    }
    function atom() {
      var x = t[p];
      if (!x) throw perr("formula ends too early");
      if (x.k === "var") { p++; return { op: "var", name: x.v }; }
      if (x.k === "const") { p++; return { op: "const", v: x.v }; }
      if (x.k === "op" && x.v === "(") {
        p++; var a = iff();
        if (!is(")")) throw perr("missing ')'");
        p++; return a;
      }
      throw perr("unexpected '" + (x.raw || x.v) + "'");
    }
    var r = iff();
    if (p < t.length) throw perr("unexpected '" + (t[p].raw || t[p].v) + "' (check parentheses)");
    return r;
  }

  var PREC = { iff: 1, imp: 2, xor: 3, or: 4, and: 5, nand: 5, nor: 5, not: 6, var: 7, const: 7 };
  var SYM = { iff: " ↔ ", imp: " → ", xor: " ⊕ ", or: " ∨ ", and: " ∧ ", nand: " ↑ ", nor: " ↓ " };
  var ASSOC = { and: 1, or: 1, xor: 1, iff: 1 };
  function show(n) {
    if (n.op === "var") return n.name;
    if (n.op === "const") return n.v ? "T" : "F";
    if (n.op === "not") { var s = show(n.a); return "¬" + (PREC[n.a.op] < 6 ? "(" + s + ")" : s); }
    var P = PREC[n.op];
    function side(c, right) {
      var s = show(c), cp = PREC[c.op];
      var need = cp < P || (cp === P && !(c.op === n.op && (ASSOC[n.op] || (n.op === "imp" && right))));
      if (n.op === "or" && cp === 5) need = true;   // readability: (p ∧ q) ∨ r
      return need ? "(" + s + ")" : s;
    }
    return side(n.a, false) + SYM[n.op] + side(n.b, true);
  }
  function evaluate(n, env) {
    switch (n.op) {
      case "var": if (!(n.name in env)) throw perr("no value for " + n.name); return !!env[n.name];
      case "const": return n.v;
      case "not": return !evaluate(n.a, env);
      case "and": return evaluate(n.a, env) && evaluate(n.b, env);
      case "or": return evaluate(n.a, env) || evaluate(n.b, env);
      case "imp": return !evaluate(n.a, env) || evaluate(n.b, env);
      case "iff": return evaluate(n.a, env) === evaluate(n.b, env);
      case "xor": return evaluate(n.a, env) !== evaluate(n.b, env);
      case "nand": return !(evaluate(n.a, env) && evaluate(n.b, env));
      case "nor": return !(evaluate(n.a, env) || evaluate(n.b, env));
    }
    throw perr("bad node " + n.op);
  }
  function varsOf(n, acc) {
    acc = acc || {};
    if (n.op === "var") acc[n.name] = 1;
    if (n.a) varsOf(n.a, acc);
    if (n.b) varsOf(n.b, acc);
    return acc;
  }
  function natCmp(a, b) {
    var ma = /^(.*?)(\d+)$/.exec(a), mb = /^(.*?)(\d+)$/.exec(b);
    if (ma && mb && ma[1] === mb[1]) return +ma[2] - +mb[2];
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function vars(asts, order) {
    if (!Array.isArray(asts)) asts = [asts];
    var acc = {}; asts.forEach(function (a) { varsOf(a, acc); });
    var all = Object.keys(acc).sort(natCmp);
    if (order && order.length) {
      var extra = all.filter(function (v) { return order.indexOf(v) < 0; });
      return order.concat(extra);
    }
    return all;
  }
  /* rows in T-first order: row r gives var j the value of bit (n-1-j) of (2^n-1-r) */
  function envOf(vs, r) {
    var n = vs.length, k = (1 << n) - 1 - r, env = {};
    vs.forEach(function (v, j) { env[v] = !!((k >> (n - 1 - j)) & 1); });
    return { env: env, idx: k };
  }
  function table(asts, vs) {
    if (!Array.isArray(asts)) asts = [asts];
    vs = vs || vars(asts);
    if (vs.length > 12) throw perr("too many variables (" + vs.length + "); at most 12");
    var rows = [];
    for (var r = 0; r < (1 << vs.length); r++) {
      var e = envOf(vs, r);
      rows.push({ env: e.env, idx: e.idx, vals: asts.map(function (a) { return evaluate(a, e.env); }) });
    }
    return { vars: vs, rows: rows };
  }
  function classify(a, vs) {
    var T = table([a], vs || vars(a)), t = 0;
    T.rows.forEach(function (r) { if (r.vals[0]) t++; });
    return t === T.rows.length ? "tautology" : t === 0 ? "contradiction" : "contingency";
  }
  function minterms(a, vs) {
    vs = vs || vars(a);
    return table([a], vs).rows.filter(function (r) { return r.vals[0]; }).map(function (r) { return r.idx; }).sort(function (x, y) { return x - y; });
  }
  function maxterms(a, vs) {
    vs = vs || vars(a);
    return table([a], vs).rows.filter(function (r) { return !r.vals[0]; }).map(function (r) { return r.idx; }).sort(function (x, y) { return x - y; });
  }
  function lit(v, pos) { return pos ? v : "¬" + v; }
  function dnf(a, vs) {
    vs = vs || vars(a);
    var ms = minterms(a, vs), n = vs.length;
    if (!ms.length) return "F";
    if (!n) return "T";
    return ms.map(function (m) {
      var terms = vs.map(function (v, j) { return lit(v, (m >> (n - 1 - j)) & 1); });
      return terms.length > 1 && ms.length > 1 ? "(" + terms.join(" ∧ ") + ")" : terms.join(" ∧ ");
    }).join(" ∨ ");
  }
  function cnf(a, vs) {
    vs = vs || vars(a);
    var Ms = maxterms(a, vs), n = vs.length;
    if (!Ms.length) return "T";
    if (!n) return "F";
    return Ms.map(function (m) {
      var terms = vs.map(function (v, j) { return lit(v, !((m >> (n - 1 - j)) & 1)); });
      return terms.length > 1 && Ms.length > 1 ? "(" + terms.join(" ∨ ") + ")" : terms.join(" ∨ ");
    }).join(" ∧ ");
  }

  /* Quine–McCluskey with exact minimum cover (n ≤ 8) */
  function primeImplicants(ms, n) {
    var cur = ms.map(function (m) { return { v: m, d: 0 }; }), primes = [], seen = {};
    while (cur.length) {
      var used = new Array(cur.length).fill(false), next = [], key = {};
      for (var i = 0; i < cur.length; i++) for (var j = i + 1; j < cur.length; j++) {
        var a = cur[i], b = cur[j];
        if (a.d !== b.d) continue;
        var diff = a.v ^ b.v;
        if (diff && !(diff & (diff - 1))) {
          used[i] = used[j] = true;
          var c = { v: a.v & ~diff, d: a.d | diff }, k = c.v + ":" + c.d;
          if (!key[k]) { key[k] = 1; next.push(c); }
        }
      }
      cur.forEach(function (c, i) { var k = c.v + ":" + c.d; if (!used[i] && !seen[k]) { seen[k] = 1; primes.push(c); } });
      cur = next;
    }
    return primes;
  }
  function covers(pi, m) { return (m & ~pi.d) === pi.v; }
  function minCover(ms, n) {
    if (!ms.length) return [];
    var P = primeImplicants(ms, n);
    function lits(p) { var c = 0; for (var b = 0; b < n; b++) if (!((p.d >> b) & 1)) c++; return c; }
    var best = null;
    // essential prime implicants first
    var chosen = [], left = ms.slice();
    ms.forEach(function (m) {
      var cov = P.filter(function (p) { return covers(p, m); });
      if (cov.length === 1 && chosen.indexOf(cov[0]) < 0) chosen.push(cov[0]);
    });
    left = ms.filter(function (m) { return !chosen.some(function (p) { return covers(p, m); }); });
    var rest = P.filter(function (p) { return chosen.indexOf(p) < 0 && left.some(function (m) { return covers(p, m); }); });
    if (!left.length) best = [];
    else {
      for (var size = 1; size <= rest.length && !best; size++) {
        var cand = null;
        (function rec(start, pick) {
          if (pick.length === size) {
            if (left.every(function (m) { return pick.some(function (p) { return covers(p, m); }); })) {
              var cost = pick.reduce(function (s, p) { return s + lits(p); }, 0);
              if (!cand || cost < cand.cost) cand = { pick: pick.slice(), cost: cost };
            }
            return;
          }
          for (var i = start; i < rest.length; i++) { pick.push(rest[i]); rec(i + 1, pick); pick.pop(); }
        })(0, []);
        if (cand) best = cand.pick;
      }
    }
    return chosen.concat(best || []);
  }
  function piString(p, vs, conj) {
    var n = vs.length, parts = [];
    vs.forEach(function (v, j) {
      var bit = n - 1 - j;
      if ((p.d >> bit) & 1) return;
      parts.push(conj ? lit(v, (p.v >> bit) & 1) : lit(v, !((p.v >> bit) & 1)));
    });
    return parts;
  }
  function sortPI(list, n) {
    function key(p) { var k = []; for (var j = n - 1; j >= 0; j--) k.push((p.d >> j) & 1 ? 2 : ((p.v >> j) & 1 ? 0 : 1)); return k; }
    return list.slice().sort(function (a, b) { var ka = key(a), kb = key(b); for (var i = 0; i < n; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i]; return 0; });
  }
  function minDNF(a, vs) {
    vs = vs || vars(a);
    var ms = minterms(a, vs), n = vs.length;
    if (!ms.length) return "F";
    if (ms.length === (1 << n)) return "T";
    if (n > 8) return null;
    var cov = sortPI(minCover(ms, n), n);
    return cov.map(function (p) { var l = piString(p, vs, true); return l.length > 1 && cov.length > 1 ? "(" + l.join(" ∧ ") + ")" : l.join(" ∧ "); }).join(" ∨ ");
  }
  function minCNF(a, vs) {
    vs = vs || vars(a);
    var Ms = maxterms(a, vs), n = vs.length;
    if (!Ms.length) return "T";
    if (Ms.length === (1 << n)) return "F";
    if (n > 8) return null;
    var cov = sortPI(minCover(Ms, n), n);
    return cov.map(function (p) { var l = piString(p, vs, false); return l.length > 1 && cov.length > 1 ? "(" + l.join(" ∨ ") + ")" : l.join(" ∨ "); }).join(" ∧ ");
  }
  function relate(a, b, vs) {
    vs = vs || vars([a, b]);
    var ab = true, ba = true;
    table([a, b], vs).rows.forEach(function (r) { if (r.vals[0] && !r.vals[1]) ab = false; if (r.vals[1] && !r.vals[0]) ba = false; });
    return ab && ba ? "equivalent" : ab ? "a ⇒ b" : ba ? "b ⇒ a" : "neither";
  }
  function subformulas(a) {
    var list = [], seen = {};
    (function walk(n) {
      if (n.a) walk(n.a);
      if (n.b) walk(n.b);
      if (n.op === "var" || n.op === "const") return;
      var s = show(n);
      if (!seen[s]) { seen[s] = 1; list.push(n); }
    })(a);
    return list;
  }

  /* ================================================================
     POST'S FUNCTIONAL-COMPLETENESS CLASSES
     fn = { name, arity, f(bits) } with bits[0] the first argument (0/1)
     ================================================================ */
  var BUILTIN = {
    "¬": { arity: 1, f: function (b) { return 1 - b[0]; }, name: "¬" },
    "∧": { arity: 2, f: function (b) { return b[0] & b[1]; }, name: "∧" },
    "∨": { arity: 2, f: function (b) { return b[0] | b[1]; }, name: "∨" },
    "→": { arity: 2, f: function (b) { return (1 - b[0]) | b[1]; }, name: "→" },
    "←": { arity: 2, f: function (b) { return b[0] | (1 - b[1]); }, name: "←" },
    "↔": { arity: 2, f: function (b) { return b[0] === b[1] ? 1 : 0; }, name: "↔" },
    "⊕": { arity: 2, f: function (b) { return b[0] ^ b[1]; }, name: "⊕" },
    "↑": { arity: 2, f: function (b) { return 1 - (b[0] & b[1]); }, name: "↑ (NAND)" },
    "↓": { arity: 2, f: function (b) { return 1 - (b[0] | b[1]); }, name: "↓ (NOR)" },
    "↛": { arity: 2, f: function (b) { return b[0] & (1 - b[1]); }, name: "↛ (p ∧ ¬q)" },
    "T": { arity: 0, f: function () { return 1; }, name: "T (constant 1)" },
    "F": { arity: 0, f: function () { return 0; }, name: "F (constant 0)" }
  };
  var ALIAS = { not: "¬", "~": "¬", "!": "¬", and: "∧", "&": "∧", "^": "∧", or: "∨", "|": "∨", "+": "∨", implies: "→", "->": "→", "=>": "→",
    "<-": "←", iff: "↔", "<->": "↔", "≡": "↔", xor: "⊕", nand: "↑", nor: "↓", "1": "T", "0": "F", true: "T", false: "F", "⊤": "T", "⊥": "F" };
  function bitsOf(i, k) { var b = []; for (var j = 0; j < k; j++) b.push((i >> (k - 1 - j)) & 1); return b; }
  function anf(fn) {
    var k = fn.arity, N = 1 << k, a = [];
    for (var i = 0; i < N; i++) a.push(fn.f(bitsOf(i, k)) & 1);
    for (var s = 0; s < k; s++) for (i = 0; i < N; i++) if (i & (1 << s)) a[i] ^= a[i ^ (1 << s)];
    return a; // a[mask] = coefficient of the monomial of variables in mask (bit k-1-j ↔ argument j)
  }
  function post(fn) {
    var k = fn.arity, N = 1 << k, v = [];
    for (var i = 0; i < N; i++) v.push(fn.f(bitsOf(i, k)) & 1);
    var T0 = v[0] === 0, T1 = v[N - 1] === 1, S = true, M = true;
    for (i = 0; i < N; i++) {
      if (v[i] === v[N - 1 - i]) S = false;
      for (var j = 0; j < N; j++) if ((i & j) === i && v[i] > v[j]) M = false;
    }
    var A = anf(fn), L = true;
    for (i = 0; i < N; i++) if (A[i] && (i & (i - 1))) L = false;
    if (k === 0) S = false;
    return { T0: T0, T1: T1, S: S, M: M, L: L, anf: A, vector: v };
  }
  var CLASSES = [["T0", "preserves 0 (f(0,…,0) = 0)"], ["T1", "preserves 1 (f(1,…,1) = 1)"], ["S", "self-dual (f(¬x) = ¬f(x))"],
    ["M", "monotone"], ["L", "linear (affine: XOR of variables, no AND terms)"]];
  function complete(fns) {
    var ps = fns.map(post), missing = [];
    CLASSES.forEach(function (c) { if (ps.every(function (p) { return p[c[0]]; })) missing.push(c[0]); });
    return { complete: !missing.length, missing: missing, post: ps };
  }
  function anfString(A, k, names) {
    var terms = [];
    for (var m = 0; m < A.length; m++) {
      if (!A[m]) continue;
      if (!m) { terms.push("1"); continue; }
      var t = [];
      for (var j = 0; j < k; j++) if ((m >> (k - 1 - j)) & 1) t.push(names[j]);
      terms.push(t.join(""));
    }
    terms.sort(function (a, b) { return (a === "1" ? -1 : b === "1" ? 1 : a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)); });
    return terms.length ? terms.join(" ⊕ ") : "0";
  }
  function parseConnective(line) {
    var s = line.trim(), m;
    var key = ALIAS[s] || s;
    if (BUILTIN[key]) return BUILTIN[key];
    if ((m = /^([A-Za-z_][\w]*)\s*=\s*([01]+)$/.exec(s))) {
      var vec = m[2].split("").map(Number), k = Math.log2(vec.length);
      if (k !== Math.floor(k)) throw perr("truth vector length must be a power of 2: " + m[2]);
      return { name: m[1] + " = " + m[2], arity: k, f: function (b) { var i = 0; b.forEach(function (x) { i = 2 * i + x; }); return vec[i]; } };
    }
    if ((m = /^([A-Za-z_][\w]*)\s*\(([^)]*)\)\s*(?:=|:=)\s*(.+)$/.exec(s))) {
      var args = m[2].split(",").map(function (x) { return x.trim(); }).filter(Boolean), ast = parse(m[3]);
      var extra = vars(ast).filter(function (v) { return args.indexOf(v) < 0; });
      if (extra.length) throw perr("variables " + extra.join(", ") + " are not arguments of " + m[1]);
      return { name: m[1] + "(" + args.join(", ") + ") = " + show(ast), arity: args.length, f: function (b) {
        var env = {}; args.forEach(function (a, i) { env[a] = !!b[i]; }); return evaluate(ast, env) ? 1 : 0; } };
    }
    // a formula: its variables become arguments
    var ast2 = parse(s), vs = vars(ast2);
    return { name: show(ast2), arity: vs.length, f: function (b) { var env = {}; vs.forEach(function (v, i) { env[v] = !!b[i]; }); return evaluate(ast2, env) ? 1 : 0; }, args: vs };
  }

  /* ================================================================
     ARGUMENTS: validity, critical rows, inference chain
     ================================================================ */
  function eqAst(a, b) { return show(a) === show(b); }
  function neg(a) { return a.op === "not" ? a.a : { op: "not", a: a }; }
  function argCheck(prem, concl) {
    var all = prem.concat([concl]), vs = vars(all), T = table(all, vs);
    var critical = [], counter = [], anyPrem = false;
    T.rows.forEach(function (r, i) {
      var ok = r.vals.slice(0, prem.length).every(Boolean);
      if (ok) { anyPrem = true; critical.push(i); if (!r.vals[prem.length]) counter.push(i); }
    });
    var res = { valid: !counter.length, critical: critical, counter: counter, inconsistent: !anyPrem, table: T, vars: vs };
    if (res.valid && !res.inconsistent) res.chain = chain(prem, concl);
    if (!res.valid) res.fallacy = fallacy(prem, concl);
    return res;
  }
  function fallacy(prem, c) {
    for (var i = 0; i < prem.length; i++) for (var j = 0; j < prem.length; j++) {
      var p = prem[i], q = prem[j];
      if (i === j || p.op !== "imp") continue;
      if (eqAst(q, p.b) && eqAst(c, p.a)) return "affirming the consequent (from p → q and q, concluding p)";
      if (eqAst(q, neg(p.a)) && eqAst(c, neg(p.b))) return "denying the antecedent (from p → q and ¬p, concluding ¬q)";
    }
    return null;
  }
  /* forward chaining with the standard rules; returns [{ f, rule, from:[i,j] }] ending at the conclusion, or null */
  function chain(prem, concl) {
    var known = prem.map(function (p, i) { return { f: p, rule: "premise " + (i + 1), from: [] }; });
    var keys = {}; known.forEach(function (k) { keys[show(k.f)] = 1; });
    function add(f, rule, from) {
      var s = show(f);
      if (keys[s] || s.length > 60) return false;
      keys[s] = 1; known.push({ f: f, rule: rule, from: from }); return true;
    }
    function done() {
      for (var i = 0; i < known.length; i++) if (relate(known[i].f, concl) === "equivalent" || eqAst(known[i].f, concl)) return i;
      return -1;
    }
    var hit = done();
    for (var round = 0; round < 4 && hit < 0; round++) {
      var n = known.length;
      for (var i = 0; i < n; i++) {
        var a = known[i].f;
        if (a.op === "and") { add(a.a, "simplification", [i]); add(a.b, "simplification", [i]); }
        if (a.op === "iff") { add({ op: "imp", a: a.a, b: a.b }, "biconditional elimination", [i]); add({ op: "imp", a: a.b, b: a.a }, "biconditional elimination", [i]); }
        for (var j = 0; j < n; j++) {
          if (i === j) continue;
          var b = known[j].f;
          if (a.op === "imp") {
            if (eqAst(b, a.a)) add(a.b, "modus ponens", [i, j]);
            if (eqAst(b, neg(a.b))) add(neg(a.a), "modus tollens", [i, j]);
            if (b.op === "imp" && eqAst(a.b, b.a)) add({ op: "imp", a: a.a, b: b.b }, "hypothetical syllogism", [i, j]);
          }
          if (a.op === "or") {
            if (eqAst(b, neg(a.a))) add(a.b, "disjunctive syllogism", [i, j]);
            if (eqAst(b, neg(a.b))) add(a.a, "disjunctive syllogism", [i, j]);
            if (b.op === "or") {
              if (eqAst(b.a, neg(a.a))) add({ op: "or", a: a.b, b: b.b }, "resolution", [i, j]);
              if (eqAst(b.a, neg(a.b))) add({ op: "or", a: a.a, b: b.b }, "resolution", [i, j]);
            }
          }
        }
        // constructive dilemma: (p→q) ∧ (r→s), p ∨ r ⊢ q ∨ s  — with the two implications separate
        if (a.op === "or") {
          for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) {
            var I1 = known[x].f, I2 = known[y].f;
            if (I1.op === "imp" && I2.op === "imp" && eqAst(I1.a, a.a) && eqAst(I2.a, a.b))
              add(eqAst(I1.b, I2.b) ? I1.b : { op: "or", a: I1.b, b: I2.b }, "constructive dilemma", [x, y, i]);
          }
        }
      }
      // conjunction toward a conjunctive conclusion
      if (concl.op === "and") {
        var ia = -1, ib = -1;
        known.forEach(function (k, idx) { if (eqAst(k.f, concl.a)) ia = idx; if (eqAst(k.f, concl.b)) ib = idx; });
        if (ia >= 0 && ib >= 0) add(concl, "conjunction", [ia, ib]);
      }
      // addition toward a disjunctive conclusion
      if (concl.op === "or") {
        known.forEach(function (k, idx) { if (eqAst(k.f, concl.a) || eqAst(k.f, concl.b)) add(concl, "addition", [idx]); });
      }
      hit = done();
    }
    if (hit < 0) return null;
    // keep only the steps the conclusion depends on
    var need = {}, stack = [hit];
    while (stack.length) { var k = stack.pop(); if (need[k]) continue; need[k] = 1; known[k].from.forEach(function (f) { stack.push(f); }); }
    var out = [], map = {};
    known.forEach(function (k, idx) { if (need[idx]) { map[idx] = out.length + 1; out.push({ f: show(k.f), rule: k.rule, from: k.from.map(function (f) { return f; }) }); } });
    out.forEach(function (o) { o.from = o.from.map(function (f) { return map[f]; }); });
    return out;
  }

  /* ================================================================
     FIRST-ORDER LOGIC
     Quantifiers bind tightest (Rosen): ∀x P(x) ∨ Q(x) = (∀x P(x)) ∨ Q(x).
     Atoms: Pred(t1, …) (predicate names start with an upper-case letter), or an arithmetic
     comparison over terms (x < y, x + y = 4, x | y (divides), x = c) evaluated with DM.expr.
     ================================================================ */
  var FSYMS = [
    ["<->", "iff"], ["->", "imp"], ["&&", "and"], ["||", "or"], ["|", "or"], ["¬", "not"], ["~", "not"], ["!", "not"], ["∧", "and"], ["&", "and"], ["∨", "or"],
    ["→", "imp"], ["⇒", "imp"], ["↔", "iff"], ["⇔", "iff"], ["⊕", "xor"], ["∀", "forall"], ["∃!", "exists1"], ["∃", "exists"]
  ];
  var FWORDS = { not: "not", and: "and", or: "or", implies: "imp", iff: "iff", xor: "xor", forall: "forall", exists: "exists" };
  function folLex(src) {
    var s = String(src), t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      var m = null, two0 = s.substr(i, 2);
      if (["<=", ">=", "!=", "==", "<>"].indexOf(two0) >= 0 && s.substr(i, 3) !== "<->") { t.push({ k: "ar", v: two0 }); i += 2; continue; }
      for (var q = 0; q < FSYMS.length; q++) if (s.substr(i, FSYMS[q][0].length) === FSYMS[q][0]) { m = FSYMS[q]; break; }
      if (m) { t.push({ k: "op", v: m[1], raw: m[0] }); i += m[0].length; continue; }
      if (/[A-Za-z_]/.test(c)) {
        var j = i; while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
        var w = s.slice(i, j);
        if (w === "exists" && s[j] === "!") { t.push({ k: "op", v: "exists1", raw: "exists!" }); i = j + 1; continue; }
        if (FWORDS[w]) t.push({ k: "op", v: FWORDS[w], raw: w });
        else t.push({ k: "id", v: w });
        i = j; continue;
      }
      if (/[0-9]/.test(c)) { j = i; while (j < s.length && /[0-9]/.test(s[j])) j++; t.push({ k: "num", v: s.slice(i, j) }); i = j; continue; }
      var two = s.substr(i, 2);
      if (["<=", ">=", "!=", "==", "<>", "//"].indexOf(two) >= 0) { t.push({ k: "ar", v: two }); i += 2; continue; }
      if (c === "∣") { t.push({ k: "ar", v: "|" }); i++; continue; }
      if ("()".indexOf(c) >= 0) { t.push({ k: "op", v: c }); i++; continue; }
      if (",.".indexOf(c) >= 0) { t.push({ k: "op", v: c }); i++; continue; }
      if ("+-*/%^=<>≤≥≠".indexOf(c) >= 0) { t.push({ k: "ar", v: c }); i++; continue; }
      throw perr("unexpected character '" + c + "'");
    }
    return t;
  }
  function folParse(src) {
    var t = folLex(src), p = 0;
    if (!t.length) throw perr("empty formula");
    function is(v) { return t[p] && t[p].k === "op" && t[p].v === v; }
    function iff() { var a = imp(); while (is("iff")) { p++; a = { op: "iff", a: a, b: imp() }; } return a; }
    function imp() { var a = xor(); if (is("imp")) { p++; return { op: "imp", a: a, b: imp() }; } return a; }
    function xor() { var a = or(); while (is("xor")) { p++; a = { op: "xor", a: a, b: or() }; } return a; }
    function or() { var a = and(); while (is("or")) { p++; a = { op: "or", a: a, b: and() }; } return a; }
    function and() { var a = un(); while (is("and")) { p++; a = { op: "and", a: a, b: un() }; } return a; }
    function un() {
      if (is("not")) { p++; return { op: "not", a: un() }; }
      if (is("forall") || is("exists") || is("exists1")) {
        var q = t[p++].v, vs = [];
        while (t[p] && t[p].k === "id" && !(t[p + 1] && t[p + 1].k === "op" && t[p + 1].v === "(" && /^[A-Z]/.test(t[p].v))) {
          vs.push(t[p++].v);
          if (is(",")) p++;
          else break;
        }
        if (!vs.length) throw perr("quantifier without a variable");
        if (is(".")) p++;
        var body = un();
        for (var i = vs.length - 1; i >= 0; i--) body = { op: q, v: vs[i], a: body };
        return body;
      }
      return atom();
    }
    function atom() {
      var x = t[p];
      if (!x) throw perr("formula ends too early");
      if (x.k === "op" && x.v === "(") {
        // parenthesised formula or arithmetic: try formula first
        var save = p;
        try { p++; var a = iff(); if (!is(")")) throw perr("missing ')'"); p++; if (t[p] && t[p].k === "ar") throw perr("arith"); return a; }
        catch (e) { p = save; return arith(); }
      }
      if (x.k === "id" && /^[A-Z]/.test(x.v) && t[p + 1] && t[p + 1].k === "op" && t[p + 1].v === "(") {
        p += 2; var args = [];
        if (!is(")")) { args.push(term()); while (is(",")) { p++; args.push(term()); } }
        if (!is(")")) throw perr("missing ')' after arguments of " + x.v);
        p++;
        return { op: "pred", name: x.v, args: args };
      }
      if (x.k === "id" && /^[A-Z]/.test(x.v) && !(t[p + 1] && t[p + 1].k === "ar")) { p++; return { op: "pred", name: x.v, args: [] }; }
      if (x.k === "id" && (x.v === "T" || x.v === "F")) { p++; return { op: "const", v: x.v === "T" }; }
      return arith();
    }
    function term() {
      var x = t[p];
      if (!x || (x.k !== "id" && x.k !== "num")) throw perr("expected a variable or constant as an argument");
      p++; return x.v;
    }
    function arith() {
      // collect tokens up to a logical operator / unmatched ')' / end
      var start = p, depth = 0, parts = [];
      while (t[p]) {
        var x = t[p];
        if (x.k === "op") {
          if (x.v === "(") depth++;
          else if (x.v === ")") { if (!depth) break; depth--; }
          else if (x.v === ",") { if (!depth) break; }
          else if (depth === 0) break;
          else if (["and", "or", "not", "imp", "iff", "xor"].indexOf(x.v) >= 0) {
            x = { v: { and: "&&", or: "||", not: "!", imp: "->", iff: "<->", xor: "⊕" }[x.v] };
          }
        }
        parts.push(x.v); p++;
      }
      if (p === start) throw perr("expected a formula near '" + (t[p] ? (t[p].raw || t[p].v) : "end") + "'");
      var src2 = parts.join(" ");
      var comp = DM.expr.compile(src2);
      return { op: "arith", src: src2, fn: comp.fn, vars: comp.vars };
    }
    var r = iff();
    if (p < t.length) throw perr("unexpected '" + (t[p].raw || t[p].v) + "'");
    return r;
  }
  var FPREC = { iff: 1, imp: 2, xor: 3, or: 4, and: 5, not: 6, forall: 6, exists: 6, exists1: 6, pred: 7, arith: 7, const: 7 };
  var FSYM = { iff: " ↔ ", imp: " → ", xor: " ⊕ ", or: " ∨ ", and: " ∧ " };
  function folShow(n) {
    switch (n.op) {
      case "pred": return n.name + (n.args.length ? "(" + n.args.join(", ") + ")" : "");
      case "arith": return n.src.replace(/\s+/g, " ").replace(/ ?, ?/g, ", ");
      case "const": return n.v ? "T" : "F";
      case "not": return "¬" + (FPREC[n.a.op] < 6 ? "(" + folShow(n.a) + ")" : folShow(n.a));
      case "forall": case "exists": case "exists1":
        var q = n.op === "forall" ? "∀" : n.op === "exists" ? "∃" : "∃!";
        var b = folShow(n.a);
        return q + n.v + (FPREC[n.a.op] < 6 || n.a.op === "arith" ? " (" + b + ")" : (n.a.op === "pred" ? " " : " ") + b);
    }
    var P = FPREC[n.op];
    function side(c, right) {
      var s = folShow(c), cp = FPREC[c.op];
      var need = cp < P || (cp === P && !(c.op === n.op && (ASSOC[n.op] || (n.op === "imp" && right))));
      return need ? "(" + s + ")" : s;
    }
    return side(n.a, false) + FSYM[n.op] + side(n.b, true);
  }
  function folPreds(n, acc) {
    acc = acc || {};
    if (n.op === "pred") {
      if (acc[n.name] != null && acc[n.name] !== n.args.length) throw perr("predicate " + n.name + " used with different arities");
      acc[n.name] = n.args.length;
    }
    if (n.a) folPreds(n.a, acc);
    if (n.b) folPreds(n.b, acc);
    return acc;
  }
  function folFree(n, bound, acc) {
    bound = bound || {}; acc = acc || {};
    if (n.op === "pred") n.args.forEach(function (x) { if (!/^\d/.test(x) && !bound[x]) acc[x] = 1; });
    if (n.op === "arith") n.vars.forEach(function (x) { if (!bound[x]) acc[x] = 1; });
    if (n.op === "forall" || n.op === "exists" || n.op === "exists1") {
      var b2 = {}; for (var k in bound) b2[k] = 1; b2[n.v] = 1;
      folFree(n.a, b2, acc); return acc;
    }
    if (n.a) folFree(n.a, bound, acc);
    if (n.b) folFree(n.b, bound, acc);
    return acc;
  }
  /* model = { domain: [values], preds: { name: { arity, has(tupleArray) } }, consts: { name: value } } */
  function termVal(x, env, model) {
    if (x in env) return env[x];
    if (model.consts && x in model.consts) return model.consts[x];
    if (model.domain && model.domain.indexOf(x) >= 0) return x;
    if (/^-?\d+$/.test(x)) return +x;
    throw perr("unbound variable or unknown constant '" + x + "'");
  }
  function folEval(n, model, env) {
    env = env || {};
    switch (n.op) {
      case "const": return n.v;
      case "pred":
        var P = model.preds[n.name];
        if (!P) throw perr("predicate " + n.name + " is not defined in the model");
        return P.has(n.args.map(function (a) { return termVal(a, env, model); }));
      case "arith":
        var e = {}; for (var k in model.consts || {}) e[k] = model.consts[k]; for (k in env) e[k] = env[k];
        return !!n.fn(e);
      case "not": return !folEval(n.a, model, env);
      case "and": return folEval(n.a, model, env) && folEval(n.b, model, env);
      case "or": return folEval(n.a, model, env) || folEval(n.b, model, env);
      case "imp": return !folEval(n.a, model, env) || folEval(n.b, model, env);
      case "iff": return folEval(n.a, model, env) === folEval(n.b, model, env);
      case "xor": return folEval(n.a, model, env) !== folEval(n.b, model, env);
      case "forall": case "exists": case "exists1":
        var cnt = 0, D = model.domain;
        for (var i = 0; i < D.length; i++) {
          var e2 = Object.create(null); for (k in env) e2[k] = env[k]; e2[n.v] = D[i];
          var v = folEval(n.a, model, e2);
          if (n.op === "forall" && !v) return false;
          if (n.op === "exists" && v) return true;
          if (v) cnt++;
        }
        return n.op === "forall" ? true : n.op === "exists" ? false : cnt === 1;
    }
    throw perr("bad node " + n.op);
  }
  function parseValue(s) { s = s.trim(); return /^-?\d+$/.test(s) ? +s : s.replace(/^['"]|['"]$/g, ""); }
  function splitTop(s) {
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(" || c === "{") depth++;
      if (c === ")" || c === "}") depth--;
      if (c === "," && depth === 0) { out.push(cur); cur = ""; } else cur += c;
    }
    if (cur.trim()) out.push(cur);
    return out.map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function parseDomain(s) {
    var m;
    s = s.trim();
    if ((m = /^\{?\s*(-?\d+)\s*\.\.\s*(-?\d+)\s*\}?$/.exec(s))) {
      var a = +m[1], b = +m[2], D = [];
      if (b - a > 200) throw perr("domain too large");
      for (var i = a; i <= b; i++) D.push(i);
      return D;
    }
    if (s[0] === "{" && s[s.length - 1] === "}") s = s.slice(1, -1);
    return splitTop(s).map(parseValue);
  }
  function parseModel(text) {
    var model = { domain: null, preds: {}, consts: {}, order: [] }, lines = text.split("\n");
    lines.forEach(function (raw) {
      var l = raw.replace(/\/\/.*$/, "").trim(), m;
      if (!l) return;
      if ((m = /^(?:domain|D|U)\s*=\s*(.+)$/i.exec(l))) { model.domain = parseDomain(m[1]); return; }
      if ((m = /^([A-Z]\w*)\s*\(([^)]*)\)\s*:=\s*(.+)$/.exec(l))) {
        var args = m[2].split(",").map(function (x) { return x.trim(); }), comp = DM.expr.compile(m[3]), src = m[3];
        model.preds[m[1]] = { arity: args.length, rule: src, args: args, has: function (tu) {
          var e = {}; for (var k in model.consts) e[k] = model.consts[k];
          args.forEach(function (a, i) { e[a] = tu[i]; }); return !!comp.fn(e); } };
        model.order.push(m[1]); return;
      }
      if ((m = /^([A-Z]\w*)\s*=\s*\{(.*)\}$/.exec(l))) {
        var items = splitTop(m[2]), set = {}, ar = null;
        items.forEach(function (it) {
          var tu = it[0] === "(" ? splitTop(it.slice(1, -1)).map(parseValue) : [parseValue(it)];
          if (ar == null) ar = tu.length; else if (ar !== tu.length) throw perr("mixed tuple sizes in " + m[1]);
          set[JSON.stringify(tu)] = 1;
        });
        model.preds[m[1]] = { arity: ar == null ? null : ar, set: set, has: function (tu) { return !!set[JSON.stringify(tu)]; } };
        model.order.push(m[1]); return;
      }
      if ((m = /^([a-z]\w*)\s*=\s*(\S+)$/.exec(l))) { model.consts[m[1]] = parseValue(m[2]); return; }
      throw perr("cannot read model line: " + l);
    });
    if (!model.domain || !model.domain.length) throw perr("give a non-empty domain, e.g. domain = {1, 2, 3}");
    return model;
  }
  /* countermodel search: all interpretations of the predicates over domains {0..k-1}, k = 1..maxK */
  function folSearch(asts, want, opt) {
    opt = opt || {};
    var maxK = opt.maxK || 3, preds = {};
    asts.forEach(function (a) { folPreds(a, preds); });
    var names = Object.keys(preds).sort(), consts = {};
    asts.forEach(function (a) { var f = folFree(a); for (var k in f) consts[k] = 1; });
    var cnames = Object.keys(consts).sort();
    for (var k = 1; k <= maxK; k++) {
      var D = []; for (var i = 0; i < k; i++) D.push(i);
      var sizes = names.map(function (nm) { return Math.pow(k, preds[nm]); });
      var bits = sizes.reduce(function (s, x) { return s + x; }, 0), combos = Math.pow(2, bits) * Math.pow(k, cnames.length);
      if (combos > (opt.limit || 3e6)) return { searched: k - 1, found: null, capped: true };
      var tuplesFor = names.map(function (nm) {
        var ar = preds[nm], list = [], tot = Math.pow(k, ar);
        for (var x = 0; x < tot; x++) { var tu = [], y = x; for (var j = 0; j < ar; j++) { tu.unshift(y % k); y = Math.floor(y / k); } list.push(tu); }
        return list;
      });
      var nC = Math.pow(k, cnames.length);
      for (var mask = 0; mask < Math.pow(2, bits); mask++) {
        var model = { domain: D, preds: {}, consts: {} }, off = 0;
        names.forEach(function (nm, pi) {
          var set = {}, list = tuplesFor[pi];
          for (var x = 0; x < list.length; x++) if (Math.floor(mask / Math.pow(2, off + x)) % 2) set[JSON.stringify(list[x])] = 1;
          off += list.length;
          model.preds[nm] = { arity: preds[nm], set: set, has: function (tu) { return !!set[JSON.stringify(tu)]; } };
        });
        for (var c = 0; c < nC; c++) {
          var y2 = c; cnames.forEach(function (cn) { model.consts[cn] = y2 % k; y2 = Math.floor(y2 / k); });
          var vals = asts.map(function (a) { return folEval(a, model, {}); });
          if (want(vals)) return { searched: k, found: model, preds: preds };
        }
      }
    }
    return { searched: maxK, found: null };
  }
  function modelString(m, preds) {
    var parts = ["domain {" + m.domain.join(", ") + "}"];
    Object.keys(m.preds).sort().forEach(function (nm) {
      var P = m.preds[nm], ar = preds ? preds[nm] : P.arity;
      var items = Object.keys(P.set).map(function (k) { var tu = JSON.parse(k); return ar === 1 ? String(tu[0]) : ar === 0 ? "()" : "(" + tu.join(",") + ")"; }).sort();
      parts.push(nm + (ar === 0 ? " = " + (items.length ? "T" : "F") : " = {" + items.join(", ") + "}"));
    });
    Object.keys(m.consts || {}).forEach(function (c) { parts.push(c + " = " + m.consts[c]); });
    return parts.join(" · ");
  }
  function folValid(a, opt) {
    var cm = folSearch([a], function (v) { return !v[0]; }, opt);
    var sat = folSearch([a], function (v) { return v[0]; }, opt);
    return { valid: !cm.found, counter: cm.found, satisfiable: !!sat.found, model: sat.found, upTo: cm.searched, capped: cm.capped, preds: cm.preds || sat.preds };
  }
  function folEntails(a, b, opt) {
    var cm = folSearch([a, b], function (v) { return v[0] && !v[1]; }, opt);
    return { holds: !cm.found, counter: cm.found, upTo: cm.searched, capped: cm.capped, preds: cm.preds };
  }

  DM.eng.logic = {
    parse: parse, show: show, vars: vars, evaluate: evaluate, table: table, classify: classify, minterms: minterms, maxterms: maxterms,
    dnf: dnf, cnf: cnf, minDNF: minDNF, minCNF: minCNF, relate: relate, subformulas: subformulas,
    post: post, complete: complete, parseConnective: parseConnective, BUILTIN: BUILTIN, anfString: anfString,
    argCheck: argCheck, folParse: folParse, folShow: folShow, folEval: folEval, parseModel: parseModel,
    folValid: folValid, folEntails: folEntails, folSearch: folSearch, modelString: modelString, folPreds: folPreds
  };

  /* ================================================================
     WIDGETS
     ================================================================ */
  function lines(text) { return text.split("\n").map(function (l) { return l.replace(/\/\/.*$/, "").trim(); }).filter(Boolean); }
  function tf(b) { return b ? '<td class="t">T</td>' : '<td class="f">F</td>'; }
  function verdict(items) {
    return '<div class="verdict-row">' + items.map(function (x) { return '<span class="' + (x[1] ? "yes" : "no") + '">' + esc(x[0]) + "</span>"; }).join("") + "</div>";
  }
  var CLS_NAME = { tautology: "Tautology (valid)", contradiction: "Contradiction (unsatisfiable)", contingency: "Contingency (satisfiable, not valid)" };

  function readFormulas(text) {
    return lines(text).map(function (l, i) {
      var m = /^([A-Za-z][\w ]{0,20}?)\s*:\s*(.+)$/.exec(l), name = null, src = l;
      if (m && !/[¬∧∨→↔⊕↑↓()~!&|]/.test(m[1])) { name = m[1].trim(); src = m[2]; }
      var ast = parse(src);
      return { name: name || ("F" + (i + 1)), label: name || null, ast: ast };
    });
  }

  DM.register("tt-calc", function (host) {
    var text = U.widgetSrc(host), show_ = (host.getAttribute("data-show") || "table class").split(/\s+/);
    var order = U.toks(host.getAttribute("data-vars")), steps = host.getAttribute("data-steps") === "1";
    var body = U.shell(host, "Truth-table calculator");
    U.editor(body, text, function (src, out) {
      var fs = readFormulas(src);
      if (!fs.length) throw perr("type at least one formula");
      var asts = fs.map(function (f) { return f.ast; }), vs = vars(asts, order), T = table(asts, vs), h = "";
      var subs = [];
      if (steps) {
        var seen = {};
        fs.forEach(function (f) { subformulas(f.ast).forEach(function (s) { var k = show(s); if (!seen[k] && fs.every(function (g) { return show(g.ast) !== k; })) { seen[k] = 1; subs.push(s); } }); });
      }
      if (show_.indexOf("table") >= 0 || show_.indexOf("all") >= 0) {
        if (vs.length > 6) h += '<p class="w-note">' + vs.length + " variables → " + (1 << vs.length) + " rows; the table is hidden (summary below).</p>";
        else {
          h += '<div class="tbl-wrap"><table class="tbl tt dense"><thead><tr>' + vs.map(function (v) { return "<th>" + esc(v) + "</th>"; }).join("") +
            subs.map(function (s, i) { return '<th class="' + (i === 0 ? "res" : "") + '" style="font-weight:500">' + esc(show(s)) + "</th>"; }).join("") +
            fs.map(function (f, i) { return '<th class="' + (i === 0 ? "res" : "") + '">' + esc(f.label ? f.label + ": " : "") + esc(show(f.ast)) + "</th>"; }).join("") + "</tr></thead><tbody>";
          T.rows.forEach(function (r) {
            h += "<tr>" + vs.map(function (v) { return tf(r.env[v]); }).join("") +
              subs.map(function (s, i) { var v = evaluate(s, r.env); return (v ? '<td class="t' : '<td class="f') + (i === 0 ? ' res">' : '">') + (v ? "T" : "F") + "</td>"; }).join("") +
              r.vals.map(function (v, i) { return (v ? '<td class="t' : '<td class="f') + (i === 0 ? ' res">' : '">') + "<b>" + (v ? "T" : "F") + "</b></td>"; }).join("") + "</tr>";
          });
          h += "</tbody></table></div>";
        }
      }
      if (show_.indexOf("class") >= 0 || show_.indexOf("all") >= 0) {
        h += '<div class="w-section"><h5>Classification</h5><ul class="small">' + fs.map(function (f, i) {
          var c = classify(f.ast, vs), nT = T.rows.filter(function (r) { return r.vals[i]; }).length;
          return "<li><span class=\"fx\">" + esc(show(f.ast)) + "</span>: <b class=\"" + (c === "tautology" ? "ok" : c === "contradiction" ? "bad" : "warn") + "\">" + CLS_NAME[c] +
            "</b> — true in " + nT + " of " + T.rows.length + " rows</li>";
        }).join("") + "</ul></div>";
      }
      if (show_.indexOf("dnf") >= 0 || show_.indexOf("cnf") >= 0 || show_.indexOf("all") >= 0) {
        h += '<div class="w-section"><h5>Normal forms (variable order ' + esc(vs.join(", ")) + ', 1 = T, first variable = most significant bit)</h5>';
        fs.forEach(function (f) {
          var mi = minterms(f.ast, vs), Ma = maxterms(f.ast, vs);
          h += '<p><span class="fx">' + esc(show(f.ast)) + "</span><br>Σm(" + mi.join(", ") + ") = ΠM(" + Ma.join(", ") + ")</p><ul class=\"small\">";
          if (show_.indexOf("dnf") >= 0 || show_.indexOf("all") >= 0) {
            h += "<li>Canonical DNF: <span class=\"fx\" style=\"white-space:normal\">" + esc(dnf(f.ast, vs)) + "</span></li>";
            var md = minDNF(f.ast, vs); if (md) h += "<li>Minimal DNF: <span class=\"fx\">" + esc(md) + "</span></li>";
          }
          if (show_.indexOf("cnf") >= 0 || show_.indexOf("all") >= 0) {
            h += "<li>Canonical CNF: <span class=\"fx\" style=\"white-space:normal\">" + esc(cnf(f.ast, vs)) + "</span></li>";
            var mc = minCNF(f.ast, vs); if (mc) h += "<li>Minimal CNF: <span class=\"fx\">" + esc(mc) + "</span></li>";
          }
          h += "</ul>";
        });
        h += "</div>";
      }
      if (fs.length > 1 && (show_.indexOf("equiv") >= 0 || show_.indexOf("all") >= 0)) {
        h += '<div class="w-section"><h5>Equivalence and implication</h5><div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>row ⇒ column</th>' +
          fs.map(function (f) { return "<th>" + esc(f.label || f.name) + "</th>"; }).join("") + "</tr></thead><tbody>";
        fs.forEach(function (a) {
          h += "<tr><th>" + esc(a.label || a.name) + "</th>" + fs.map(function (b) {
            if (a === b) return '<td class="muted">—</td>';
            var r = relate(a.ast, b.ast, vs);
            return r === "equivalent" ? '<td class="ok">≡</td>' : r === "a ⇒ b" ? '<td class="ok">⇒</td>' : '<td class="bad">✗</td>';
          }).join("") + "</tr>";
        });
        h += '</tbody></table></div><p class="w-note">≡ equivalent · ⇒ the row formula implies the column formula (row → column is a tautology) · ✗ no implication.</p>';
        if (fs.length === 2) h += "<p>Verdict: <b>" + esc({ "equivalent": "the two formulas are logically equivalent", "a ⇒ b": "the first implies the second, not conversely", "b ⇒ a": "the second implies the first, not conversely", "neither": "neither implies the other" }[relate(fs[0].ast, fs[1].ast, vs)]) + "</b>.</p>";
        h += "</div>";
      }
      out.innerHTML = h;
    }, { label: "One formula per line (optionally <code>name: formula</code>). Operators: ¬ ~ !, ∧ &amp; and, ∨ | or, → -&gt;, ↔ &lt;-&gt;, ⊕ xor, ↑ nand, ↓ nor, constants T F. → is right-associative." });
  });

  DM.register("arg-check", function (host) {
    var text = U.widgetSrc(host), body = U.shell(host, "Argument validity checker");
    U.editor(body, text, function (src, out) {
      var L = lines(src), prem = [], concl = null;
      L.forEach(function (l) {
        var m = /^(?:∴|therefore|\|-|⊢|hence|so)\s*(.+)$/i.exec(l);
        if (m) concl = parse(m[1]);
        else if (/^-{3,}$/.test(l)) concl = concl;
        else prem.push(parse(l.replace(/^P?\d+[.:)]\s*/, "")));
      });
      if (!concl) throw perr("write the conclusion on a line starting with ∴ (or 'therefore')");
      if (!prem.length) throw perr("give at least one premise");
      var r = argCheck(prem, concl), T = r.table, vs = r.vars, h = "";
      h += verdict([[r.valid ? "VALID argument" : "INVALID argument", r.valid], [r.inconsistent ? "premises inconsistent" : "premises consistent", !r.inconsistent]]);
      if (vs.length <= 6) {
        h += '<div class="tbl-wrap"><table class="tbl tt dense"><thead><tr>' + vs.map(function (v) { return "<th>" + esc(v) + "</th>"; }).join("") +
          prem.map(function (p, i) { return '<th class="' + (i === 0 ? "res" : "") + '">P' + (i + 1) + ": " + esc(show(p)) + "</th>"; }).join("") +
          '<th class="res">∴ ' + esc(show(concl)) + "</th></tr></thead><tbody>";
        T.rows.forEach(function (row, i) {
          var crit = r.critical.indexOf(i) >= 0, bad = r.counter.indexOf(i) >= 0;
          h += "<tr" + (bad ? ' class="hl" title="counterexample"' : crit ? ' title="critical row"' : "") + ">" + vs.map(function (v) { return tf(row.env[v]); }).join("") +
            row.vals.map(function (v, j) { return (v ? '<td class="t' : '<td class="f') + (j === 0 || j === prem.length ? ' res">' : '">') + (v ? "T" : "F") + "</td>"; }).join("") +
            "</tr>";
        });
        h += "</tbody></table></div>";
      }
      h += '<p class="small">Critical rows (all premises true): ' + (r.critical.length ? r.critical.map(function (i) { return "row " + (i + 1); }).join(", ") : "none") +
        (r.counter.length ? ' · <span class="bad">counterexample rows (premises T, conclusion F, highlighted): ' + r.counter.map(function (i) { return "row " + (i + 1) + " (" + vs.map(function (v) { return v + "=" + (T.rows[i].env[v] ? "T" : "F"); }).join(", ") + ")"; }).join("; ") + "</span>" : "") + "</p>";
      if (r.inconsistent) h += '<p class="w-note">The premises can never all be true, so the argument is vacuously valid (anything follows from inconsistent premises).</p>';
      if (r.fallacy) h += '<p class="bad">This is the fallacy of ' + esc(r.fallacy) + ".</p>";
      if (r.chain) {
        h += '<div class="w-section"><h5>A derivation with the rules of inference</h5><ol class="steps">' + r.chain.map(function (s) {
          return "<li><span class=\"fx\">" + esc(s.f) + "</span> — " + esc(s.rule) + (s.from.length ? " (" + s.from.join(", ") + ")" : "") + "</li>";
        }).join("") + "</ol></div>";
      } else if (r.valid && !r.inconsistent) h += '<p class="w-note">Valid by the truth table; no short chain of the standard rules was found automatically (try proof by contradiction or resolution).</p>';
      out.innerHTML = h;
    }, { label: "Premises one per line, then the conclusion on a line starting with <code>∴</code> or <code>therefore</code>." });
  });

  DM.register("fc-check", function (host) {
    var text = U.widgetSrc(host), body = U.shell(host, "Functional completeness (Post's criterion)");
    U.editor(body, text, function (src, out) {
      var L = lines(src);
      if (!L.length) throw perr("list at least one connective");
      var fns = L.map(parseConnective), r = complete(fns), h = "";
      h += '<div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>connective</th><th>arity</th><th>T0<br><span class="small">preserves 0</span></th><th>T1<br><span class="small">preserves 1</span></th><th>S<br><span class="small">self-dual</span></th><th>M<br><span class="small">monotone</span></th><th>L<br><span class="small">linear</span></th><th>ANF (Zhegalkin)</th></tr></thead><tbody>';
      fns.forEach(function (f, i) {
        var p = r.post[i], names = f.args || (f.arity === 1 ? ["x"] : ["x", "y", "z", "w", "u", "v"].slice(0, f.arity));
        h += "<tr><td><b>" + esc(f.name) + "</b></td><td>" + f.arity + "</td>" + ["T0", "T1", "S", "M", "L"].map(function (c) { return p[c] ? '<td class="ok">yes</td>' : '<td class="bad">no</td>'; }).join("") +
          "<td><code>" + esc(anfString(p.anf, f.arity, names)) + "</code></td></tr>";
      });
      h += '<tr><td colspan="2"><b>whole set inside the class?</b></td>' + ["T0", "T1", "S", "M", "L"].map(function (c) { var inside = r.missing.indexOf(c) >= 0; return inside ? '<td class="bad"><b>all yes</b></td>' : '<td class="ok">escapes</td>'; }).join("") + "<td></td></tr>";
      h += "</tbody></table></div>";
      h += verdict([[r.complete ? "Functionally complete" : "NOT functionally complete", r.complete]]);
      h += r.complete ? '<p class="small">For each of the five Post classes some connective lies outside it, so every Boolean function can be built.</p>'
        : '<p class="small">Every connective lies in ' + r.missing.map(function (c) { return "<b>" + c + "</b> (" + esc(CLASSES.filter(function (x) { return x[0] === c; })[0][1]) + ")"; }).join(" and ") +
          ", and that class is closed under composition, so functions outside it (for example " + esc({ T0: "the constant T or ¬", T1: "the constant F or ¬", S: "∧ or a constant", M: "¬", L: "∧" }[r.missing[0]]) + ") cannot be built.</p>";
      out.innerHTML = h;
    }, { label: "One connective per line: <code>¬ ∧ ∨ → ↔ ⊕ ↑ ↓ T F</code> (or words), a definition <code>f(x, y) = x ∧ ¬y</code>, or a truth vector <code>g = 0110</code> (outputs for inputs 00, 01, 10, 11)." });
  });

  function tupleStr(tu) { return tu.length === 1 ? String(tu[0]) : "(" + tu.join(", ") + ")"; }
  function predicateTable(model) {
    var h = "";
    model.order.forEach(function (nm) {
      var P = model.preds[nm];
      if (P.rule) { h += "<li><b>" + esc(nm) + "(" + esc(P.args.join(", ")) + ")</b> := <code>" + esc(P.rule) + "</code></li>"; return; }
      h += "<li><b>" + esc(nm) + "</b> = {" + esc(Object.keys(P.set).map(function (k) { return tupleStr(JSON.parse(k)); }).join(", ")) + "}</li>";
    });
    return h;
  }
  function expandTop(ast, model) {
    var n = ast, env = {};
    if (!(n.op === "forall" || n.op === "exists" || n.op === "exists1")) return "";
    var rows = model.domain.map(function (d) {
      var e = {}; e[n.v] = d;
      var v = folEval(n.a, model, e), extra = "";
      var inner = n.a;
      if (inner.op === "forall" || inner.op === "exists" || inner.op === "exists1") {
        var good = [], bad = [];
        model.domain.forEach(function (d2) { var e2 = {}; e2[n.v] = d; e2[inner.v] = d2; (folEval(inner.a, model, e2) ? good : bad).push(d2); });
        extra = inner.op === "forall" ? (bad.length ? "fails for " + inner.v + " = " + bad.join(", ") : "holds for every " + inner.v)
          : good.length ? "witness " + inner.v + " = " + good.join(", ") : "no " + inner.v + " works";
      }
      return "<tr><td>" + esc(n.v + " = " + d) + "</td>" + tf(v) + "<td class=\"small\">" + esc(extra) + "</td></tr>";
    });
    return '<div class="tbl-wrap"><table class="tbl tt dense"><thead><tr><th>' + esc(n.v) + '</th><th>body: ' + esc(folShow(n.a)) + '</th><th>inner quantifier</th></tr></thead><tbody>' + rows.join("") + "</tbody></table></div>";
  }

  DM.register("fol-eval", function (host) {
    var text = U.widgetSrc(host), mode = host.getAttribute("data-mode") || "eval";
    var body = U.shell(host, mode === "valid" ? "First-order validity: countermodel search" : "First-order model checker");
    U.editor(body, text, function (src, out) {
      var h = "";
      if (mode === "valid") {
        lines(src).forEach(function (l) {
          var m;
          if ((m = /^(.+?)\s*(?:⊢|\|-)\s*(.+)$/.exec(l))) {
            var A = folParse(m[1]), B = folParse(m[2]), r = folEntails(A, B);
            h += '<div class="w-section"><p><span class="fx">' + esc(folShow(A)) + "</span> ⊢ <span class=\"fx\">" + esc(folShow(B)) + "</span></p>" +
              verdict([[r.holds ? "no countermodel up to size " + r.upTo + (r.capped ? " (search capped)" : "") : "does NOT follow", r.holds]]) +
              (r.counter ? '<p class="small">Countermodel (first true, second false): ' + esc(modelString(r.counter, r.preds)) + "</p>" : "") + "</div>";
          } else if ((m = /^(.+?)\s*(?:≡|===)\s*(.+)$/.exec(l))) {
            var A2 = folParse(m[1]), B2 = folParse(m[2]), r1 = folEntails(A2, B2), r2 = folEntails(B2, A2);
            h += '<div class="w-section"><p><span class="fx">' + esc(folShow(A2)) + "</span> ≡ <span class=\"fx\">" + esc(folShow(B2)) + "</span> ?</p>" +
              verdict([["left ⇒ right: " + (r1.holds ? "no countermodel" : "fails"), r1.holds], ["right ⇒ left: " + (r2.holds ? "no countermodel" : "fails"), r2.holds]]) +
              (r1.counter ? '<p class="small">Left true, right false in: ' + esc(modelString(r1.counter, r1.preds)) + "</p>" : "") +
              (r2.counter ? '<p class="small">Right true, left false in: ' + esc(modelString(r2.counter, r2.preds)) + "</p>" : "") + "</div>";
          } else {
            var F = folParse(l), v = folValid(F);
            h += '<div class="w-section"><p><span class="fx">' + esc(folShow(F)) + "</span></p>" +
              verdict([[v.valid ? "no countermodel up to size " + v.upTo + (v.capped ? " (search capped)" : "") : "NOT valid", v.valid], [v.satisfiable ? "satisfiable" : "unsatisfiable (no model up to size " + v.upTo + ")", v.satisfiable]]) +
              (v.counter ? '<p class="small">Countermodel (formula false): ' + esc(modelString(v.counter, v.preds)) + "</p>" : "") +
              (v.valid && v.model ? '<p class="small">Every interpretation tried makes it true (e.g. ' + esc(modelString(v.model, v.preds)) + ").</p>" : "") + "</div>";
          }
        });
        h += '<p class="w-note">The search tries every interpretation of the predicate symbols over domains {0}, {0, 1}, {0, 1, 2}. A countermodel proves the formula is not valid; finding none is strong evidence of validity for the usual GATE formulas (one or two quantified variables), not a proof.</p>';
        out.innerHTML = h; return;
      }
      var parts = src.split(/^\s*-{3,}\s*$/m);
      if (parts.length < 2) throw perr("write the model, then a line ---, then the formulas");
      var model = parseModel(parts[0]);
      h += '<p class="small">Domain = {' + esc(model.domain.join(", ")) + "}</p><ul class=\"small\">" + predicateTable(model) + "</ul>";
      lines(parts.slice(1).join("\n")).forEach(function (l) {
        var F = folParse(l), free = Object.keys(folFree(F)).filter(function (x) { return !(x in model.consts) && model.domain.indexOf(x) < 0; });
        if (free.length) throw perr("free variable(s) " + free.join(", ") + " in " + folShow(F) + " — quantify them or give them a value");
        var v = folEval(F, model, {});
        h += '<div class="w-section"><p><span class="fx">' + esc(folShow(F)) + "</span> is <b class=\"" + (v ? "ok" : "bad") + "\">" + (v ? "TRUE" : "FALSE") + "</b> in this model.</p>" + expandTop(F, model) + "</div>";
      });
      out.innerHTML = h;
    }, { label: mode === "valid" ? "One formula per line; <code>A ⊢ B</code> tests entailment, <code>A ≡ B</code> equivalence. Predicates start with a capital letter; quantifiers <code>∀x</code> / <code>forall x</code>, <code>∃x</code> / <code>exists x</code>; quantifiers bind tighter than connectives." :
      "Model: <code>domain = {1, 2, 3}</code> or <code>domain = 1..5</code>; predicates <code>P = {1, 3}</code>, <code>L = {(1,2), (2,3)}</code> or rules <code>L(x, y) := x &lt; y</code>; then <code>---</code> and one formula per line. Arithmetic atoms like <code>x + y = 4</code>, <code>x ∣ y</code> (divides, the symbol ∣) are allowed; <code>|</code> means ∨." });
  });

  /* ================================================================
     VALIDATORS
     ================================================================ */
  function vwrap(fn) { return function (text, a) { try { return fn(text, a || {}) || []; } catch (e) { return [e.message]; } }; }
  DM.validate["tt-calc"] = vwrap(function (text) { var L = lines(text); if (!L.length) return ["no formula"]; readFormulas(text); });
  DM.validate["arg-check"] = vwrap(function (text) {
    var L = lines(text), c = 0, err = [];
    L.forEach(function (l) { var m = /^(?:∴|therefore|\|-|⊢|hence|so)\s*(.+)$/i.exec(l); if (m) { c++; parse(m[1]); } else parse(l.replace(/^P?\d+[.:)]\s*/, "")); });
    if (!c) err.push("no conclusion line (∴ …)");
    return err;
  });
  DM.validate["fc-check"] = vwrap(function (text) { lines(text).forEach(parseConnective); });
  DM.validate["fol-eval"] = vwrap(function (text, a) {
    if ((a["data-mode"] || "eval") === "valid") {
      lines(text).forEach(function (l) { l.split(/⊢|\|-|≡|===/).forEach(function (x) { folParse(x); }); });
      return;
    }
    var parts = text.split(/^\s*-{3,}\s*$/m);
    if (parts.length < 2) return ["missing --- between model and formulas"];
    var model = parseModel(parts[0]), err = [];
    lines(parts.slice(1).join("\n")).forEach(function (l) { var F = folParse(l); folEval(F, model, {}); });
    return err;
  });
})();
