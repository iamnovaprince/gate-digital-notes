/* =====================================================================
   GATE CSE · Engineering Mathematics notes — maths core (no DOM)
   ---------------------------------------------------------------------
   Used by assets/em.js in the browser (window.EMCore) and by
   tools/check_widgets.js in Node (module.exports).

   1. Expressions:  parse(src) → AST;  compile(src, {vars, funcs, consts})
        numbers 2, 2.5, 1e-3 · variables · pi, e · + − * / ^ (right assoc)
        implicit multiplication (2x, 3(x+1), (x+1)(x−1), 2pi, x(x−1))
        unary −, postfix ! (factorial) · comparisons < > <= >= == != · && || · c ? a : b
        functions: sin cos tan cot sec csc asin acos atan sinh cosh tanh exp ln log
                   log10 log2 sqrt cbrt abs floor ceil round sign sgn frac min max mod fact
        user functions f(u) and derivatives f'(u), f''(u)
        Unicode accepted: − × · π ² ³ √
      Real powers: (−8)^(1/3) = −2, x^(2/3) is defined for x < 0 (odd-denominator rule).
   2. Taylor-mode series:  taylor(src or ast, ctx, a, n) → coefficients of (x − a)^k
   3. Exact rationals:  Frac (BigInt)  ·  matrices of Frac
        parseMatrix, det, rank, rrefSteps, inverse, adjugate, cofactor, charPoly,
        polyRoots (exact rational + quadratic surds + numeric), eigen, nullspace,
        luDoolittle, luCrout, cholesky, luPivot, forwardSub, backSub
   4. Numeric calculus: deriv, integrate (adaptive Simpson), roots, extrema, inflections
   ===================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.EMCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ================================================================
     1. Expression language
     ================================================================ */
  var BUILTIN1 = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    cot: function (x) { return 1 / Math.tan(x); }, sec: function (x) { return 1 / Math.cos(x); },
    csc: function (x) { return 1 / Math.sin(x); },
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    exp: Math.exp, ln: Math.log, log: Math.log, log10: Math.log10, log2: Math.log2,
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil,
    round: Math.round, sign: Math.sign, sgn: Math.sign,
    frac: function (x) { return x - Math.floor(x); },
    fact: factorial
  };
  var BUILTIN2 = {
    min: Math.min, max: Math.max, atan2: Math.atan2,
    mod: function (a, b) { return a - b * Math.floor(a / b); },
    pow: powReal, root: function (x, n) { return powReal(x, 1 / n); },
    log_: function (b, x) { return Math.log(x) / Math.log(b); }
  };
  var CONSTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, inf: Infinity };

  function factorial(n) {
    if (n < 0 || Math.abs(n - Math.round(n)) > 1e-9) return NaN;
    n = Math.round(n); var r = 1; for (var i = 2; i <= n; i++) r *= i; return r;
  }
  function powReal(a, b) {
    if (a >= 0 || Number.isInteger(b)) return Math.pow(a, b);
    for (var q = 3; q <= 15; q += 2) {
      var p = b * q;
      if (Math.abs(p - Math.round(p)) < 1e-9) {
        var r = Math.pow(-a, b);
        return (Math.round(p) % 2 !== 0) ? -r : r;
      }
    }
    return NaN;
  }

  function normalizeSrc(s) {
    return String(s)
      .replace(/[−–]/g, "-").replace(/[×·⋅]/g, "*").replace(/÷/g, "/")
      .replace(/π/g, " pi ").replace(/²/g, "^2").replace(/³/g, "^3").replace(/√/g, " sqrt ")
      .replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/≠/g, "!=").replace(/′/g, "'");
  }

  function tokenize(src) {
    var s = normalizeSrc(src), toks = [], i = 0, m;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
        if (!m) throw new Error("bad number near '" + s.slice(i, i + 6) + "'");
        toks.push({ t: "num", v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        m = /^[A-Za-z_][A-Za-z_0-9]*/.exec(s.slice(i));
        toks.push({ t: "id", v: m[0] }); i += m[0].length; continue;
      }
      var two = s.substr(i, 2);
      if (["<=", ">=", "==", "!=", "&&", "||"].indexOf(two) >= 0) { toks.push({ t: "op", v: two }); i += 2; continue; }
      if ("+-*/^(),?:<>!'".indexOf(c) >= 0) { toks.push({ t: "op", v: c }); i++; continue; }
      throw new Error("unexpected character '" + c + "'");
    }
    return toks;
  }

  function parse(src) {
    var toks = tokenize(src), p = 0;
    function peek() { return toks[p]; }
    function isOp(v) { var t = toks[p]; return t && t.t === "op" && t.v === v; }
    function eat(v) { if (!isOp(v)) throw new Error("expected '" + v + "'" + (toks[p] ? " but found '" + toks[p].v + "'" : " at end")); p++; }
    function expr() { return ternary(); }
    function ternary() {
      var c = or();
      if (isOp("?")) { p++; var a = expr(); eat(":"); var b = expr(); return { k: "tern", c: c, a: a, b: b }; }
      return c;
    }
    function or() { var a = and(); while (isOp("||")) { p++; a = { k: "bin", op: "||", a: a, b: and() }; } return a; }
    function and() { var a = cmp(); while (isOp("&&")) { p++; a = { k: "bin", op: "&&", a: a, b: cmp() }; } return a; }
    function cmp() {
      var a = add(), t = peek();
      if (t && t.t === "op" && ["<", ">", "<=", ">=", "==", "!="].indexOf(t.v) >= 0) { p++; return { k: "bin", op: t.v, a: a, b: add() }; }
      return a;
    }
    function add() {
      var a = mul();
      for (;;) {
        if (isOp("+")) { p++; a = { k: "bin", op: "+", a: a, b: mul() }; }
        else if (isOp("-")) { p++; a = { k: "bin", op: "-", a: a, b: mul() }; }
        else return a;
      }
    }
    function startsPrimary() {
      var t = peek(); if (!t) return false;
      return t.t === "num" || t.t === "id" || (t.t === "op" && t.v === "(");
    }
    function mul() {
      var a = unary();
      for (;;) {
        if (isOp("*")) { p++; a = { k: "bin", op: "*", a: a, b: unary() }; }
        else if (isOp("/")) { p++; a = { k: "bin", op: "/", a: a, b: unary() }; }
        else if (startsPrimary()) { a = { k: "bin", op: "*", a: a, b: power() }; }
        else return a;
      }
    }
    function unary() {
      if (isOp("-")) { p++; return { k: "un", op: "-", a: unary() }; }
      if (isOp("+")) { p++; return unary(); }
      if (isOp("!")) { p++; return { k: "un", op: "!", a: unary() }; }
      return power();
    }
    function power() {
      var a = postfix();
      if (isOp("^")) { p++; return { k: "bin", op: "^", a: a, b: unary() }; }
      return a;
    }
    function postfix() {
      var a = primary();
      while (isOp("!") && !(toks[p + 1] && toks[p + 1].t === "op" && toks[p + 1].v === "=")) { p++; a = { k: "call", f: "fact", d: 0, args: [a] }; }
      return a;
    }
    function primary() {
      var t = peek();
      if (!t) throw new Error("unexpected end of expression");
      if (t.t === "num") { p++; return { k: "num", v: t.v }; }
      if (t.t === "op" && t.v === "(") { p++; var e = expr(); eat(")"); return e; }
      if (t.t === "id") {
        p++;
        var d = 0;
        while (isOp("'")) { p++; d++; }
        if (isOp("(") && (d > 0 || !(t.v in CONSTS) )) {
          // a call, unless it is a plain variable followed by "(" (implicit multiplication) — decided at compile time
          p++;
          var args = [];
          if (!isOp(")")) { args.push(expr()); while (isOp(",")) { p++; args.push(expr()); } }
          eat(")");
          return { k: "call", f: t.v, d: d, args: args };
        }
        if (d > 0) throw new Error(t.v + "'" + " must be followed by (…)");
        return { k: "var", n: t.v };
      }
      throw new Error("unexpected '" + t.v + "'");
    }
    var ast = expr();
    if (p < toks.length) throw new Error("unexpected '" + toks[p].v + "'");
    return ast;
  }

  /* ctx: { vars: ["x", …] (names bound in env), funcs: {name: {param, ast, fn}}, consts: {name: value} } */
  function compileAst(ast, ctx) {
    ctx = ctx || {};
    var vars = ctx.vars || ["x"], funcs = ctx.funcs || {}, consts = ctx.consts || {};
    function isVarName(n) { return vars.indexOf(n) >= 0 || (n in consts) || (n in CONSTS); }
    function c(n) {
      switch (n.k) {
        case "num": var v = n.v; return function () { return v; };
        case "var":
          if (vars.indexOf(n.n) >= 0) { var nm = n.n; return function (env) { return env[nm]; }; }
          if (n.n in consts) { var nm2 = n.n; return function () { return consts[nm2]; }; }
          if (n.n in CONSTS) { var cv = CONSTS[n.n]; return function () { return cv; }; }
          if (BUILTIN1[n.n] || BUILTIN2[n.n] || funcs[n.n]) throw new Error(n.n + " needs brackets: " + n.n + "(…)");
          throw new Error("unknown name '" + n.n + "'");
        case "un":
          var a = c(n.a);
          if (n.op === "-") return function (env) { return -a(env); };
          return function (env) { return a(env) ? 0 : 1; };
        case "tern":
          var cc = c(n.c), ca = c(n.a), cb = c(n.b);
          return function (env) { return cc(env) ? ca(env) : cb(env); };
        case "bin":
          var l = c(n.a), r = c(n.b);
          switch (n.op) {
            case "+": return function (env) { return l(env) + r(env); };
            case "-": return function (env) { return l(env) - r(env); };
            case "*": return function (env) { return l(env) * r(env); };
            case "/": return function (env) { return l(env) / r(env); };
            case "^": return function (env) { return powReal(l(env), r(env)); };
            case "<": return function (env) { return l(env) < r(env) ? 1 : 0; };
            case ">": return function (env) { return l(env) > r(env) ? 1 : 0; };
            case "<=": return function (env) { return l(env) <= r(env) ? 1 : 0; };
            case ">=": return function (env) { return l(env) >= r(env) ? 1 : 0; };
            case "==": return function (env) { return Math.abs(l(env) - r(env)) < 1e-12 ? 1 : 0; };
            case "!=": return function (env) { return Math.abs(l(env) - r(env)) >= 1e-12 ? 1 : 0; };
            case "&&": return function (env) { return (l(env) && r(env)) ? 1 : 0; };
            case "||": return function (env) { return (l(env) || r(env)) ? 1 : 0; };
          }
          throw new Error("operator " + n.op);
        case "call":
          // plain variable followed by brackets = implicit multiplication: x(x-1)
          if (n.d === 0 && isVarName(n.f) && !funcs[n.f] && n.args.length === 1) {
            return c({ k: "bin", op: "*", a: { k: "var", n: n.f }, b: n.args[0] });
          }
          var args = n.args.map(c);
          if (funcs[n.f]) {
            var F = funcs[n.f];
            if (args.length !== 1) throw new Error(n.f + "() takes one argument");
            var a0 = args[0];
            if (n.d === 0) return function (env) { return F.fn(a0(env), env); };
            if (n.d === 1) return function (env) { var u = a0(env); return numDeriv(function (t) { return F.fn(t, env); }, u); };
            if (n.d === 2) return function (env) { var u = a0(env); return numDeriv2(function (t) { return F.fn(t, env); }, u); };
            var dd = n.d;
            return function (env) {
              var u = a0(env);
              var co = taylorAst(F.ast, { vars: vars, funcs: funcs, consts: consts, param: F.param, env: env }, u, dd + 1);
              return co[dd] * factorial(dd);
            };
          }
          if (n.d > 0) throw new Error("derivative ' only works on your own functions (" + n.f + ")");
          if (BUILTIN1[n.f]) {
            if (args.length !== 1) throw new Error(n.f + "() takes one argument");
            var f1 = BUILTIN1[n.f], x1 = args[0];
            return function (env) { return f1(x1(env)); };
          }
          if (BUILTIN2[n.f]) {
            if (args.length !== 2) throw new Error(n.f + "() takes two arguments");
            var f2 = BUILTIN2[n.f], y1 = args[0], y2 = args[1];
            return function (env) { return f2(y1(env), y2(env)); };
          }
          throw new Error("unknown function '" + n.f + "'");
      }
      throw new Error("bad node");
    }
    return c(ast);
  }

  function compile(src, ctx) {
    var ast = typeof src === "string" ? parse(src) : src;
    return compileAst(ast, ctx);
  }

  /* define a user function: returns {param, ast, fn(t, env)} and registers it in ctx.funcs */
  function defineFunc(name, param, src, ctx) {
    ctx.funcs = ctx.funcs || {};
    var ast = parse(src);
    var vars = (ctx.vars || []).filter(function (v) { return v !== param; }).concat([param]);
    var F = { param: param, ast: ast, fn: null, name: name };
    ctx.funcs[name] = F; // register first so recursion-free references to itself fail clearly
    var body = compileAst(ast, { vars: vars, funcs: ctx.funcs, consts: ctx.consts });
    F.fn = function (t, env) {
      env = env || {};
      var saved = env[param], had = Object.prototype.hasOwnProperty.call(env, param);
      env[param] = t;
      var r;
      try { r = body(env); } finally { if (had) env[param] = saved; else delete env[param]; }
      return r;
    };
    return F;
  }

  function numDeriv(f, x) {
    var h = 1e-5 * Math.max(1, Math.abs(x));
    return (f(x + h) - f(x - h)) / (2 * h);
  }
  function numDeriv2(f, x) {
    var h = 1e-4 * Math.max(1, Math.abs(x));
    return (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
  }

  /* ================================================================
     2. Taylor-mode series arithmetic (arrays of coefficients, NaN = unknown)
     ================================================================ */
  var GUARD = 8;
  function sConst(c, L) { var r = new Array(L).fill(0); r[0] = c; return r; }
  function sAdd(a, b) { return a.map(function (x, i) { return x + b[i]; }); }
  function sSub(a, b) { return a.map(function (x, i) { return x - b[i]; }); }
  function sScale(a, k) { return a.map(function (x) { return x * k; }); }
  function sMul(a, b) {
    var L = a.length, r = new Array(L).fill(0);
    for (var k = 0; k < L; k++) { var s = 0; for (var j = 0; j <= k; j++) s += a[j] * b[k - j]; r[k] = s; }
    return r;
  }
  function scaleOf(a) { var m = 0; a.forEach(function (x) { if (isFinite(x)) m = Math.max(m, Math.abs(x)); }); return Math.max(1, m); }
  function valuation(a, tol) { for (var i = 0; i < a.length; i++) { if (isNaN(a[i])) return -1; if (Math.abs(a[i]) > tol) return i; } return a.length; }
  function sDiv(a, b) {
    var L = a.length, tol = 1e-11 * Math.max(scaleOf(a), scaleOf(b));
    var vb = valuation(b, tol);
    if (vb < 0 || vb >= L) throw new Error("division by a series that is zero to every computed order");
    if (vb > 0) {
      var va = valuation(a, tol);
      if (va >= 0 && va < vb) throw new Error("pole: the expression blows up at this point");
      a = a.slice(vb).concat(new Array(vb).fill(NaN));
      b = b.slice(vb).concat(new Array(vb).fill(NaN));
    }
    var q = new Array(L).fill(0), b0 = b[0];
    for (var k = 0; k < L; k++) {
      var s = a[k];
      for (var j = 1; j <= k; j++) s -= b[j] * q[k - j];
      q[k] = s / b0;
    }
    return q;
  }
  function sDeriv(a) { var L = a.length, r = new Array(L).fill(NaN); for (var k = 1; k < L; k++) r[k - 1] = k * a[k]; return r; }
  function sInteg(a, c0) { var L = a.length, r = new Array(L).fill(0); r[0] = c0; for (var k = 1; k < L; k++) r[k] = a[k - 1] / k; return r; }
  function sExp(a) {
    var L = a.length, f = new Array(L).fill(0); f[0] = Math.exp(a[0]);
    for (var k = 1; k < L; k++) { var s = 0; for (var j = 1; j <= k; j++) s += j * a[j] * f[k - j]; f[k] = s / k; }
    return f;
  }
  function sLog(a) {
    if (!(a[0] > 0)) throw new Error("ln of a non-positive value");
    var L = a.length, f = new Array(L).fill(0); f[0] = Math.log(a[0]);
    for (var k = 1; k < L; k++) { var s = 0; for (var j = 1; j < k; j++) s += j * f[j] * a[k - j]; f[k] = (a[k] - s / k) / a[0]; }
    return f;
  }
  function sSinCos(a) {
    var L = a.length, s = new Array(L).fill(0), c = new Array(L).fill(0);
    s[0] = Math.sin(a[0]); c[0] = Math.cos(a[0]);
    for (var k = 1; k < L; k++) {
      var ss = 0, cc = 0;
      for (var j = 1; j <= k; j++) { ss += j * a[j] * c[k - j]; cc += j * a[j] * s[k - j]; }
      s[k] = ss / k; c[k] = -cc / k;
    }
    return [s, c];
  }
  function sPowConst(a, p) {
    var L = a.length;
    if (Number.isInteger(p) && p >= 0) {
      var r = sConst(1, L), base = a.slice(), e = p;
      while (e > 0) { if (e & 1) r = sMul(r, base); base = sMul(base, base); e >>= 1; }
      return r;
    }
    if (Number.isInteger(p) && p < 0) return sDiv(sConst(1, L), sPowConst(a, -p));
    if (Math.abs(a[0]) < 1e-14) throw new Error("not analytic here (fractional power of 0)");
    var f = new Array(L).fill(0); f[0] = powReal(a[0], p);
    if (isNaN(f[0])) throw new Error("power undefined here");
    for (var k = 1; k < L; k++) {
      var s = 0;
      for (var j = 1; j <= k; j++) s += ((p + 1) * j - k) * a[j] * f[k - j];
      f[k] = s / (k * a[0]);
    }
    return f;
  }
  function sCompose(D, w) { // D(s) with s := w (w[0] = 0)
    var L = w.length, r = sConst(0, L);
    for (var k = D.length - 1; k >= 0; k--) { r = sMul(r, w); r[0] += D[k]; }
    return r;
  }

  /* ---- Laurent wrapper: {o: offset (power of the first coefficient, may be negative), a: coefficients} ---- */
  function shiftRight(a, s, L) { if (s <= 0) return a.slice(0, L); return new Array(s).fill(0).concat(a).slice(0, L); }
  function lNorm(A) {
    if (A.zero) return A;
    var L = A.a.length, tol = 1e-11 * scaleOf(A.a), i = 0;
    while (i < L && !isNaN(A.a[i]) && Math.abs(A.a[i]) <= tol) i++;
    if (i === 0) return A;
    if (i >= L || isNaN(A.a[i])) return { o: 0, a: new Array(L).fill(0), zero: true };
    return { o: A.o + i, a: A.a.slice(i).concat(new Array(i).fill(NaN)) };
  }
  function lConst(c, L) { return c === 0 ? { o: 0, a: new Array(L).fill(0), zero: true } : { o: 0, a: sConst(c, L) }; }
  function lAdd(A, B) {
    if (A.zero) return B; if (B.zero) return A;
    var L = A.a.length, o = Math.min(A.o, B.o);
    return lNorm({ o: o, a: sAdd(shiftRight(A.a, A.o - o, L), shiftRight(B.a, B.o - o, L)) });
  }
  function lNeg(A) { return A.zero ? A : { o: A.o, a: sScale(A.a, -1) }; }
  function lMul(A, B) { if (A.zero || B.zero) return A.zero ? A : B; return lNorm({ o: A.o + B.o, a: sMul(A.a, B.a) }); }
  function lDiv(A, B) {
    B = lNorm(B); if (B.zero) throw new Error("division by zero");
    if (A.zero) return A;
    A = lNorm(A);
    return lNorm({ o: A.o - B.o, a: sDiv(A.a, B.a) });
  }
  function toPlain(A) {
    A = lNorm(A); var L = A.a.length;
    if (A.zero) return new Array(L).fill(0);
    if (A.o < 0) throw new Error("pole of order " + (-A.o) + " here (the expression → ∞)");
    return shiftRight(A.a, A.o, L);
  }
  function pointValue(A) {
    A = lNorm(A);
    if (A.zero || A.o > 0) return 0;
    if (A.o === 0) return A.a[0];
    return A.a[0] > 0 ? Infinity : -Infinity;
  }
  function lPowConst(A, p) {
    A = lNorm(A);
    if (A.zero) { if (p > 0) return A; throw new Error("0 raised to a non-positive power"); }
    if (Number.isInteger(p)) return lNorm({ o: A.o * p, a: sPowConst(A.a, p) });
    var o2 = A.o * p;
    if (Math.abs(o2 - Math.round(o2)) > 1e-12) throw new Error("not analytic here (fractional power of 0)");
    return lNorm({ o: Math.round(o2), a: sPowConst(A.a, p) });
  }
  function plainL(a) { return lNorm({ o: 0, a: a }); }

  /* series of an AST around x = a (Laurent). sctx: {vars, funcs, consts, param, env} */
  function laurentAst(ast, sctx, a, n) {
    var L = n + GUARD, param = sctx.param || "x", env = sctx.env || {}, funcs = sctx.funcs || {}, consts = sctx.consts || {};
    var bind = {}; bind[param] = (function () { var r = sConst(a, L); r[1] = 1; return lNorm({ o: 0, a: r }); })();
    function scalarOf(name) {
      if (name in consts) return consts[name];
      if (name in CONSTS) return CONSTS[name];
      if (env && typeof env[name] === "number") return env[name];
      throw new Error("unknown name '" + name + "'");
    }
    function S(node, b) {
      switch (node.k) {
        case "num": return lConst(node.v, L);
        case "var": if (node.n in b) return b[node.n]; return lConst(scalarOf(node.n), L);
        case "un":
          var u = S(node.a, b);
          return node.op === "-" ? lNeg(u) : lConst(pointValue(u) ? 0 : 1, L);
        case "tern": return pointValue(S(node.c, b)) ? S(node.a, b) : S(node.b, b);
        case "bin":
          var A = S(node.a, b), B = S(node.b, b);
          switch (node.op) {
            case "+": return lAdd(A, B);
            case "-": return lAdd(A, lNeg(B));
            case "*": return lMul(A, B);
            case "/": return lDiv(A, B);
            case "^":
              var Bn = lNorm(B);
              var constB = Bn.zero || (Bn.o === 0 && Bn.a.slice(1).every(function (x) { return x === 0 || isNaN(x); }));
              if (constB) return lPowConst(A, Bn.zero ? 0 : Bn.a[0]);
              return plainL(sExp(toPlain(lMul(B, plainL(sLog(toPlain(A)))))));
            default:
              var x = pointValue(A), y = pointValue(B), v;
              switch (node.op) {
                case "<": v = x < y; break; case ">": v = x > y; break;
                case "<=": v = x <= y; break; case ">=": v = x >= y; break;
                case "==": v = Math.abs(x - y) < 1e-12; break; case "!=": v = Math.abs(x - y) >= 1e-12; break;
                case "&&": v = x && y; break; case "||": v = x || y; break;
              }
              return lConst(v ? 1 : 0, L);
          }
          break;
        case "call":
          var isVar = (node.f in b) || (node.f in consts) || (node.f in CONSTS) || (env && typeof env[node.f] === "number");
          if (node.d === 0 && isVar && !funcs[node.f] && node.args.length === 1) return lMul(S({ k: "var", n: node.f }, b), S(node.args[0], b));
          var args = node.args.map(function (x) { return S(x, b); });
          if (funcs[node.f]) {
            var Fn = funcs[node.f], U = args[0];
            if (node.d === 0) { var nb = {}; nb[Fn.param] = U; return S(Fn.ast, nb); }
            var d = node.d, u0 = pointValue(U);
            if (!isFinite(u0)) throw new Error("derivative evaluated at infinity");
            var T = toPlain(laurentAst(Fn.ast, { vars: sctx.vars, funcs: funcs, consts: consts, param: Fn.param, env: env }, u0, L - GUARD + d));
            for (var i = 0; i < d; i++) T = sDeriv(T);
            T = T.slice(0, L); while (T.length < L) T.push(NaN);
            var w = toPlain(lAdd(U, lConst(-u0, L)));
            return plainL(sCompose(T, w));
          }
          if (node.f === "min" || node.f === "max") {
            var p0 = pointValue(args[0]), p1 = pointValue(args[1]);
            if (Math.abs(p0 - p1) < 1e-12) throw new Error(node.f + " has a corner here");
            return (node.f === "min") === (p0 < p1) ? args[0] : args[1];
          }
          if (node.f === "pow") return S({ k: "bin", op: "^", a: node.args[0], b: node.args[1] }, b);
          return plainL(builtinSeries(node.f, args.map(toPlain)));
      }
      throw new Error("bad node");
    }
    function builtinSeries(f, args) {
      var A = args[0], sc;
      switch (f) {
        case "exp": return sExp(A);
        case "ln": case "log": return sLog(A);
        case "log10": return sScale(sLog(A), 1 / Math.LN10);
        case "log2": return sScale(sLog(A), 1 / Math.LN2);
        case "sin": return sSinCos(A)[0];
        case "cos": return sSinCos(A)[1];
        case "tan": sc = sSinCos(A); return toPlain(lDiv(plainL(sc[0]), plainL(sc[1])));
        case "cot": sc = sSinCos(A); return toPlain(lDiv(plainL(sc[1]), plainL(sc[0])));
        case "sec": sc = sSinCos(A); return toPlain(lDiv(lConst(1, L), plainL(sc[1])));
        case "csc": sc = sSinCos(A); return toPlain(lDiv(lConst(1, L), plainL(sc[0])));
        case "sinh": return sScale(sSub(sExp(A), sExp(sScale(A, -1))), 0.5);
        case "cosh": return sScale(sAdd(sExp(A), sExp(sScale(A, -1))), 0.5);
        case "tanh": var ep = sExp(A), em = sExp(sScale(A, -1)); return sDiv(sSub(ep, em), sAdd(ep, em));
        case "sqrt": return toPlain(lPowConst(plainL(A), 0.5));
        case "cbrt": return toPlain(lPowConst(plainL(A), 1 / 3));
        case "asin": case "arcsin":
          return sInteg(sMul(sDeriv(A), sPowConst(sSub(sConst(1, L), sMul(A, A)), -0.5)), Math.asin(A[0]));
        case "acos": case "arccos":
          return sScale(sInteg(sMul(sDeriv(A), sPowConst(sSub(sConst(1, L), sMul(A, A)), -0.5)), -Math.acos(A[0])), -1);
        case "atan": case "arctan":
          return sInteg(sDiv(sDeriv(A), sAdd(sConst(1, L), sMul(A, A))), Math.atan(A[0]));
        case "abs":
          if (A[0] > 1e-12) return A; if (A[0] < -1e-12) return sScale(A, -1);
          throw new Error("|u| is not differentiable where u = 0");
        case "floor": case "ceil": case "round": case "sign": case "sgn": case "frac":
          if (Math.abs(A[0] - Math.round(A[0])) < 1e-12 && f !== "sign" && f !== "sgn") throw new Error(f + " jumps at this point");
          if ((f === "sign" || f === "sgn") && Math.abs(A[0]) < 1e-12) throw new Error("sign jumps at 0");
          if (f === "frac") { var r = A.slice(); r[0] = A[0] - Math.floor(A[0]); return r; }
          return sConst(BUILTIN1[f](A[0]), L);
        case "fact":
          if (A.slice(1).some(function (x) { return x !== 0; })) throw new Error("factorial of a variable");
          return sConst(factorial(A[0]), L);
      }
      throw new Error("no series rule for " + f + "()");
    }
    return S(ast, bind);
  }
  function taylorAst(ast, sctx, a, n) {
    return toPlain(laurentAst(ast, sctx, a, n)).slice(0, n);
  }
  function taylor(src, ctx, a, n) {
    ctx = ctx || {};
    var ast = typeof src === "string" ? parse(src) : src;
    var co = taylorAst(ast, { vars: ctx.vars, funcs: ctx.funcs, consts: ctx.consts, param: ctx.param || "x", env: ctx.env }, a, n);
    if (co.some(function (x) { return isNaN(x); })) throw new Error("could not compute that many terms (cancellation); try fewer");
    return co;
  }
  /* leading behaviour: {o, c: first n coefficients} meaning f ≈ c0·(x−a)^o + c1·(x−a)^(o+1) + … */
  function laurent(src, ctx, a, n) {
    ctx = ctx || {};
    var ast = typeof src === "string" ? parse(src) : src;
    var A = lNorm(laurentAst(ast, { vars: ctx.vars, funcs: ctx.funcs, consts: ctx.consts, param: ctx.param || "x", env: ctx.env }, a, n));
    if (A.zero) return { o: 0, c: new Array(n).fill(0), zero: true };
    var c = A.a.slice(0, n);
    if (c.some(function (x) { return isNaN(x); })) throw new Error("could not compute that many terms (cancellation); try fewer");
    return { o: A.o, c: c };
  }

  /* ================================================================
     3. Exact rationals (BigInt) and matrices
     ================================================================ */
  function babs(a) { return a < 0n ? -a : a; }
  function bgcd(a, b) { a = babs(a); b = babs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function Frac(n, d) {
    if (!(this instanceof Frac)) return new Frac(n, d);
    n = BigInt(n); d = d === undefined ? 1n : BigInt(d);
    if (d === 0n) throw new Error("division by zero");
    if (d < 0n) { n = -n; d = -d; }
    var g = bgcd(n, d) || 1n;
    this.n = n / g; this.d = d / g;
  }
  Frac.prototype.add = function (o) { o = F(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); };
  Frac.prototype.sub = function (o) { o = F(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); };
  Frac.prototype.mul = function (o) { o = F(o); return new Frac(this.n * o.n, this.d * o.d); };
  Frac.prototype.div = function (o) { o = F(o); if (o.n === 0n) throw new Error("division by zero"); return new Frac(this.n * o.d, this.d * o.n); };
  Frac.prototype.neg = function () { return new Frac(-this.n, this.d); };
  Frac.prototype.inv = function () { return new Frac(this.d, this.n); };
  Frac.prototype.isZero = function () { return this.n === 0n; };
  Frac.prototype.isInt = function () { return this.d === 1n; };
  Frac.prototype.sign = function () { return this.n > 0n ? 1 : this.n < 0n ? -1 : 0; };
  Frac.prototype.cmp = function (o) { o = F(o); var x = this.n * o.d - o.n * this.d; return x > 0n ? 1 : x < 0n ? -1 : 0; };
  Frac.prototype.eq = function (o) { return this.cmp(o) === 0; };
  Frac.prototype.abs = function () { return new Frac(babs(this.n), this.d); };
  Frac.prototype.valueOf = Frac.prototype.toNumber = function () { return Number(this.n) / Number(this.d); };
  Frac.prototype.toString = function () { return this.d === 1n ? this.n.toString() : this.n.toString() + "/" + this.d.toString(); };
  Frac.prototype.toTex = function () {
    if (this.d === 1n) return this.n.toString();
    return (this.n < 0n ? "-" : "") + "\\frac{" + babs(this.n).toString() + "}{" + this.d.toString() + "}";
  };
  Frac.prototype.pow = function (k) {
    var r = new Frac(1), b = this, e = k < 0 ? -k : k;
    while (e > 0) { if (e & 1) r = r.mul(b); b = b.mul(b); e >>= 1; }
    return k < 0 ? r.inv() : r;
  };
  function F(x) {
    if (x instanceof Frac) return x;
    if (typeof x === "bigint") return new Frac(x, 1n);
    if (typeof x === "number") {
      if (Number.isInteger(x)) return new Frac(BigInt(x), 1n);
      return Frac.parse(String(x));
    }
    return Frac.parse(String(x));
  }
  Frac.parse = function (s) {
    s = String(s).trim().replace(/[−–]/g, "-");
    if (!s) throw new Error("empty entry");
    var m;
    if ((m = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(s))) return new Frac(BigInt(m[1]), BigInt(m[2]));
    if ((m = /^([+-]?)(\d*)\.(\d+)$/.exec(s))) {
      var den = 10n ** BigInt(m[3].length);
      var num = BigInt((m[2] || "0") + m[3]);
      return new Frac(m[1] === "-" ? -num : num, den);
    }
    if ((m = /^[+-]?\d+$/.exec(s))) return new Frac(BigInt(s), 1n);
    if ((m = /^([+-]?\d*\.?\d+)e([+-]?\d+)$/i.exec(s))) {
      var base = Frac.parse(m[1]), ex = parseInt(m[2], 10);
      return base.mul(new Frac(10n).pow(ex));
    }
    throw new Error("cannot read '" + s + "' as a number (use integers, decimals or a/b)");
  };
  Frac.from = F;
  var ZERO = new Frac(0n), ONE = new Frac(1n);

  function parseMatrix(text) {
    var rows = String(text).trim().split(/\s*[;\n]\s*/).filter(function (r) { return r.trim() !== ""; });
    var M = rows.map(function (r) {
      r = r.replace(/^\[|\]$/g, "");
      return r.trim().split(/\s*,\s*|\s+/).filter(Boolean).map(Frac.parse);
    });
    if (!M.length) throw new Error("empty matrix");
    var n = M[0].length;
    M.forEach(function (r, i) { if (r.length !== n) throw new Error("row " + (i + 1) + " has " + r.length + " entries, expected " + n); });
    return M;
  }
  function mclone(A) { return A.map(function (r) { return r.slice(); }); }
  function identity(n) { var I = []; for (var i = 0; i < n; i++) { I.push([]); for (var j = 0; j < n; j++) I[i].push(i === j ? ONE : ZERO); } return I; }
  function transpose(A) { return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); }); }
  function mmul(A, B) {
    if (A[0].length !== B.length) throw new Error("cannot multiply " + A.length + "×" + A[0].length + " by " + B.length + "×" + B[0].length);
    return A.map(function (r) { return B[0].map(function (_, j) { var s = ZERO; for (var k = 0; k < r.length; k++) s = s.add(r[k].mul(B[k][j])); return s; }); });
  }
  function madd(A, B) { return A.map(function (r, i) { return r.map(function (x, j) { return x.add(B[i][j]); }); }); }
  function mscale(A, k) { k = F(k); return A.map(function (r) { return r.map(function (x) { return x.mul(k); }); }); }
  function trace(A) { var s = ZERO; for (var i = 0; i < A.length; i++) s = s.add(A[i][i]); return s; }
  function isSquare(A) { return A.length === A[0].length; }
  function mpow(A, k) {
    if (!isSquare(A)) throw new Error("power needs a square matrix");
    if (k < 0) { var inv = inverse(A); if (!inv) throw new Error("singular: no negative powers"); A = inv; k = -k; }
    var R = identity(A.length), B = A;
    while (k > 0) { if (k & 1) R = mmul(R, B); B = mmul(B, B); k >>= 1; }
    return R;
  }
  function det(A) {
    if (!isSquare(A)) throw new Error("determinant needs a square matrix");
    var M = mclone(A), n = M.length, d = ONE;
    for (var c = 0; c < n; c++) {
      var p = -1;
      for (var r = c; r < n; r++) if (!M[r][c].isZero()) { p = r; break; }
      if (p < 0) return ZERO;
      if (p !== c) { var t = M[p]; M[p] = M[c]; M[c] = t; d = d.neg(); }
      d = d.mul(M[c][c]);
      for (var r2 = c + 1; r2 < n; r2++) {
        if (M[r2][c].isZero()) continue;
        var f = M[r2][c].div(M[c][c]);
        for (var k = c; k < n; k++) M[r2][k] = M[r2][k].sub(f.mul(M[c][k]));
      }
    }
    return d;
  }
  function minorMatrix(A, i, j) {
    return A.filter(function (_, r) { return r !== i; }).map(function (row) { return row.filter(function (_, c) { return c !== j; }); });
  }
  function cofactor(A, i, j) { var m = det(minorMatrix(A, i, j)); return ((i + j) % 2) ? m.neg() : m; }
  function cofactorMatrix(A) { return A.map(function (r, i) { return r.map(function (_, j) { return A.length === 1 ? ONE : cofactor(A, i, j); }); }); }
  function adjugate(A) { if (!isSquare(A)) throw new Error("adjoint needs a square matrix"); return transpose(cofactorMatrix(A)); }

  /* Row reduction with a full log of operations.
     opts: {mode: "ref" | "rref", augCols: k (pivots searched in all columns; the last k are the RHS), pivoting: "first" | "partial"} */
  function rrefSteps(A, opts) {
    opts = opts || {};
    var M = mclone(A), m = M.length, n = M[0].length, steps = [], pivots = [], r = 0;
    var mode = opts.mode || "rref", partial = opts.pivoting === "partial";
    var lastCol = opts.pivotCols != null ? opts.pivotCols : n;
    for (var c = 0; c < lastCol && r < m; c++) {
      var p = -1;
      if (partial) { var best = null; for (var i = r; i < m; i++) if (!M[i][c].isZero() && (best === null || M[i][c].abs().cmp(best) > 0)) { best = M[i][c].abs(); p = i; } }
      else for (var i2 = r; i2 < m; i2++) if (!M[i2][c].isZero()) { p = i2; break; }
      if (p < 0) continue;
      if (p !== r) {
        var t = M[p]; M[p] = M[r]; M[r] = t;
        steps.push({ op: "swap", i: r, j: p, text: "R" + (r + 1) + " ↔ R" + (p + 1), why: "bring a non-zero pivot into row " + (r + 1), M: mclone(M), piv: [r, c] });
      }
      if (mode === "rref" && !M[r][c].eq(ONE)) {
        var k = M[r][c].inv();
        M[r] = M[r].map(function (x) { return x.mul(k); });
        steps.push({ op: "scale", i: r, k: k, text: "R" + (r + 1) + " ← (" + k.toString() + ")·R" + (r + 1), why: "make the pivot 1", M: mclone(M), piv: [r, c] });
      }
      for (var i3 = (mode === "rref" ? 0 : r + 1); i3 < m; i3++) {
        if (i3 === r || M[i3][c].isZero()) continue;
        var f = M[i3][c].div(M[r][c]);
        M[i3] = M[i3].map(function (x, j) { return x.sub(f.mul(M[r][j])); });
        var fs = f.toString(), sign = f.sign() < 0 ? "+" : "−", fa = f.abs();
        steps.push({ op: "add", i: i3, j: r, k: f.neg(), text: "R" + (i3 + 1) + " ← R" + (i3 + 1) + " " + sign + " " + (fa.eq(ONE) ? "" : "(" + fa.toString() + ")") + "R" + (r + 1),
          why: "clear the entry in column " + (c + 1) + " (multiplier " + fs + ")", M: mclone(M), piv: [r, c] });
      }
      pivots.push([r, c]);
      r++;
    }
    return { M: M, steps: steps, pivots: pivots, rank: pivots.length };
  }
  function rank(A) { return rrefSteps(A, { mode: "ref" }).rank; }
  function rref(A) { return rrefSteps(A, { mode: "rref" }).M; }
  function inverse(A) {
    if (!isSquare(A)) throw new Error("inverse needs a square matrix");
    var n = A.length, I = identity(n);
    var aug = A.map(function (r, i) { return r.concat(I[i]); });
    var R = rrefSteps(aug, { mode: "rref", pivotCols: n });
    if (R.rank < n) return null;
    return R.M.map(function (r) { return r.slice(n); });
  }
  function nullspace(A) {
    var R = rrefSteps(A, { mode: "rref" }), M = R.M, n = A[0].length;
    var pivCols = R.pivots.map(function (p) { return p[1]; });
    var free = []; for (var j = 0; j < n; j++) if (pivCols.indexOf(j) < 0) free.push(j);
    return free.map(function (fj) {
      var v = new Array(n).fill(ZERO); v[fj] = ONE;
      R.pivots.forEach(function (p) { v[p[1]] = M[p[0]][fj].neg(); });
      return primitive(v);
    });
  }
  function primitive(v) { // scale a Frac vector to coprime integers with first non-zero positive
    var l = 1n; v.forEach(function (x) { l = l / bgcd(l, x.d) * x.d; });
    var ints = v.map(function (x) { return x.n * (l / x.d); });
    var g = 0n; ints.forEach(function (x) { g = bgcd(g, x); }); if (g === 0n) g = 1n;
    ints = ints.map(function (x) { return x / g; });
    var first = ints.find(function (x) { return x !== 0n; });
    if (first !== undefined && first < 0n) ints = ints.map(function (x) { return -x; });
    return ints.map(function (x) { return new Frac(x); });
  }

  /* Faddeev–LeVerrier: coefficients of det(λI − A), lowest degree first, leading 1 */
  function charPoly(A) {
    if (!isSquare(A)) throw new Error("characteristic polynomial needs a square matrix");
    var n = A.length, c = new Array(n + 1); c[n] = ONE;
    var Mk = identity(n).map(function (r) { return r.map(function () { return ZERO; }); });
    for (var k = 1; k <= n; k++) {
      Mk = madd(mmul(A, Mk), mscale(identity(n), c[n - k + 1]));
      c[n - k] = trace(mmul(A, Mk)).neg().div(new Frac(BigInt(k)));
    }
    return c;
  }

  /* --- polynomials with Frac coefficients (lowest degree first) --- */
  function polyEvalF(p, x) { var r = ZERO; for (var i = p.length - 1; i >= 0; i--) r = r.mul(x).add(p[i]); return r; }
  function polyDivRoot(p, r) { // synthetic division by (x − r), returns quotient
    var n = p.length - 1, q = new Array(n), acc = ZERO;
    for (var i = n; i >= 1; i--) { acc = acc.mul(r).add(p[i]); q[i - 1] = acc; }
    return q;
  }
  function divisors(N) {
    N = babs(N); var out = [];
    if (N === 0n) return out;
    if (N > 10000000000n) return [1n];
    for (var d = 1n; d * d <= N; d++) if (N % d === 0n) { out.push(d); if (d * d !== N) out.push(N / d); }
    return out;
  }
  function trimPoly(p) { p = p.slice(); while (p.length > 1 && p[p.length - 1].isZero()) p.pop(); return p; }
  function squareFree(N) { // N = k² m with m square-free → [k, m] (N ≥ 0)
    var k = 1n, m = N;
    for (var f = 2n; f * f <= m && f < 100000n; f++) { while (m % (f * f) === 0n) { m /= f * f; k *= f; } }
    return [k, m];
  }
  /* exact quadratic roots of a x² + b x + c (Frac) → [{re, im, tex, text}] */
  function quadRoots(a, b, c) {
    var l = 1n;[a, b, c].forEach(function (x) { l = l / bgcd(l, x.d) * x.d; });
    var A = a.n * (l / a.d), B = b.n * (l / b.d), C = c.n * (l / c.d);
    if (A < 0n) { A = -A; B = -B; C = -C; }
    var D = B * B - 4n * A * C, den = 2n * A;
    var re = Number(-B) / Number(den);
    if (D === 0n) { var r = new Frac(-B, den); return [{ re: r.toNumber(), im: 0, exact: r }, { re: r.toNumber(), im: 0, exact: r }]; }
    var neg = D < 0n, sf = squareFree(babs(D)), k = sf[0], m = sf[1];
    if (m === 1n && !neg) {
      return [new Frac(-B + k, den), new Frac(-B - k, den)].map(function (r) { return { re: r.toNumber(), im: 0, exact: r }; });
    }
    var g = bgcd(bgcd(babs(B), k), den);
    var b2 = -B / g, k2 = k / g, d2 = den / g;
    var mag = Number(k) * Math.sqrt(Number(m)) / Number(den);
    var kS = k2 === 1n ? "" : k2.toString();
    var rad = m === 1n ? kS + "i" : kS + (neg ? "i" : "") + "√" + m.toString();
    var radTex = m === 1n ? kS + "i" : kS + (neg ? "i" : "") + "\\sqrt{" + m.toString() + "}";
    function mk(sg) {
      var text, tex;
      if (b2 === 0n) { text = (sg < 0 ? "−" : "") + rad; tex = (sg < 0 ? "-" : "") + radTex; }
      else { text = b2.toString().replace("-", "−") + (sg < 0 ? " − " : " + ") + rad; tex = b2.toString() + (sg < 0 ? " - " : " + ") + radTex; }
      if (d2 !== 1n) { text = "(" + text + ")/" + d2.toString(); tex = "\\frac{" + tex + "}{" + d2.toString() + "}"; }
      return neg ? { re: re, im: sg * mag, text: text, tex: tex } : { re: re + sg * mag, im: 0, text: text, tex: tex };
    }
    return [mk(1), mk(-1)];
  }
  /* numeric complex roots (Durand–Kerner) of monic float poly (lowest first) */
  function durandKerner(coef) {
    var n = coef.length - 1, lead = coef[n];
    var c = coef.map(function (x) { return x / lead; });
    var R = [], base = [0.4, 0.9];
    var cur = [1, 0];
    for (var i = 0; i < n; i++) { R.push(cur.slice()); cur = cmul(cur, base); }
    function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
    function cdiv(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
    function pev(z) { var r = [1, 0]; for (var i = n - 1; i >= 0; i--) { r = cmul(r, z); r[0] += c[i]; } return r; }
    for (var it = 0; it < 2000; it++) {
      var delta = 0;
      for (var i2 = 0; i2 < n; i2++) {
        var num = pev(R[i2]), den = [1, 0];
        for (var j = 0; j < n; j++) if (j !== i2) den = cmul(den, [R[i2][0] - R[j][0], R[i2][1] - R[j][1]]);
        var step = cdiv(num, den);
        R[i2] = [R[i2][0] - step[0], R[i2][1] - step[1]];
        delta = Math.max(delta, Math.abs(step[0]) + Math.abs(step[1]));
      }
      if (delta < 1e-14) break;
    }
    return R.map(function (z) {
      var re = Math.abs(z[0]) < 1e-10 ? 0 : z[0], im = Math.abs(z[1]) < 1e-8 ? 0 : z[1];
      return { re: re, im: im };
    });
  }
  /* all roots of a Frac polynomial (lowest first): exact rationals first, then quadratic surds, then numeric */
  function polyRoots(p) {
    p = trimPoly(p.map(F));
    var roots = [];
    var l = 1n; p.forEach(function (x) { l = l / bgcd(l, x.d) * x.d; });
    p = p.map(function (x) { return new Frac(x.n * (l / x.d)); });
    while (p.length > 1 && p[0].isZero()) { roots.push({ re: 0, im: 0, exact: ZERO }); p = p.slice(1); }
    var changed = true;
    while (p.length > 2 && changed) {
      changed = false;
      var a0 = p[0].n, an = p[p.length - 1].n;
      var P = divisors(a0), Q = divisors(an);
      outer:
      for (var i = 0; i < P.length; i++) for (var j = 0; j < Q.length; j++) for (var s = 1; s >= -1; s -= 2) {
        var cand = new Frac(BigInt(s) * P[i], Q[j]);
        if (polyEvalF(p, cand).isZero()) { roots.push({ re: cand.toNumber(), im: 0, exact: cand }); p = polyDivRoot(p, cand); changed = true; break outer; }
      }
    }
    if (p.length === 2) { var r = p[0].neg().div(p[1]); roots.push({ re: r.toNumber(), im: 0, exact: r }); }
    else if (p.length === 3) roots = roots.concat(quadRoots(p[2], p[1], p[0]));
    else if (p.length > 3) roots = roots.concat(durandKerner(p.map(function (x) { return x.toNumber(); })));
    return groupRoots(roots);
  }
  function groupRoots(roots) {
    var out = [];
    roots.forEach(function (r) {
      var hit = out.find(function (o) { return Math.abs(o.re - r.re) < 1e-7 && Math.abs(o.im - r.im) < 1e-7; });
      if (hit) hit.mult++; else { r.mult = 1; out.push(r); }
    });
    out.sort(function (a, b) { return (b.re - a.re) || (b.im - a.im); });
    out.forEach(function (r) { r.text = r.exact ? r.exact.toString() : (r.text || fmtComplex(r.re, r.im)); r.tex = r.exact ? r.exact.toTex() : (r.tex || fmtComplex(r.re, r.im)); });
    return out;
  }
  function fmtComplex(re, im) {
    if (!im) return fmtNum(re);
    var r = Math.abs(re) < 1e-12 ? "" : fmtNum(re) + (im < 0 ? " − " : " + ");
    var i = fmtNum(Math.abs(im)); if (i === "1") i = "";
    return (r === "" && im < 0 ? "−" : "") + r + i + "i";
  }

  /* eigen-analysis: [{value (root object), am, gm, vectors: [[Frac]|[number]] }] */
  function eigen(A) {
    var cp = charPoly(A), roots = polyRoots(cp), n = A.length;
    return {
      charPoly: cp,
      values: roots.map(function (r) {
        var out = { root: r, am: r.mult, gm: null, vectors: [], exact: !!r.exact };
        if (r.exact) {
          var B = A.map(function (row, i) { return row.map(function (x, j) { return i === j ? x.sub(r.exact) : x; }); });
          out.vectors = nullspace(B); out.gm = out.vectors.length;
        } else if (!r.im) {
          var v = floatNull(A.map(function (row, i) { return row.map(function (x, j) { return x.toNumber() - (i === j ? r.re : 0); }); }));
          out.vectors = v; out.gm = v.length || null;
        }
        return out;
      })
    };
  }
  function floatNull(M) { // tolerant float null space (for irrational eigenvalues)
    M = M.map(function (r) { return r.slice(); });
    var m = M.length, n = M[0].length, piv = [], r = 0;
    var scale = 0; M.forEach(function (row) { row.forEach(function (x) { scale = Math.max(scale, Math.abs(x)); }); });
    var tol = 1e-7 * Math.max(1, scale);
    for (var c = 0; c < n && r < m; c++) {
      var p = r; for (var i = r + 1; i < m; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
      if (Math.abs(M[p][c]) < tol) continue;
      var t = M[p]; M[p] = M[r]; M[r] = t;
      var pv = M[r][c]; M[r] = M[r].map(function (x) { return x / pv; });
      for (var i2 = 0; i2 < m; i2++) if (i2 !== r) { var f = M[i2][c]; if (f) M[i2] = M[i2].map(function (x, j) { return x - f * M[r][j]; }); }
      piv.push([r, c]); r++;
    }
    var pc = piv.map(function (q) { return q[1]; }), out = [];
    for (var j = 0; j < n; j++) if (pc.indexOf(j) < 0) {
      var v = new Array(n).fill(0); v[j] = 1;
      piv.forEach(function (q) { v[q[1]] = -M[q[0]][j]; });
      var big = v.reduce(function (a, x) { return Math.abs(x) > Math.abs(a) ? x : a; }, 0);
      out.push(v.map(function (x) { return x / big; }));
    }
    return out;
  }

  /* ---------- mixed exact / float numbers (for Cholesky) ---------- */
  function isF(x) { return x instanceof Frac; }
  function nAdd(a, b) { return isF(a) && isF(b) ? a.add(b) : +a + +b; }
  function nSub(a, b) { return isF(a) && isF(b) ? a.sub(b) : +a - +b; }
  function nMul(a, b) { return isF(a) && isF(b) ? a.mul(b) : +a * +b; }
  function nDiv(a, b) { if (isF(a) && isF(b)) return a.div(b); if (+b === 0) throw new Error("division by zero"); return +a / +b; }
  function isqrt(N) { if (N < 0n) return -1n; if (N < 2n) return N; var x = BigInt(Math.floor(Math.sqrt(Number(N)))); while (x * x > N) x--; while ((x + 1n) * (x + 1n) <= N) x++; return x; }
  function nSqrt(a) {
    if (isF(a)) {
      if (a.sign() < 0) throw new Error("negative under the square root");
      var sn = isqrt(a.n), sd = isqrt(a.d);
      if (sn * sn === a.n && sd * sd === a.d) return new Frac(sn, sd);
      return Math.sqrt(a.toNumber());
    }
    if (a < 0) throw new Error("negative under the square root");
    return Math.sqrt(a);
  }
  function nZero(a) { return isF(a) ? a.isZero() : Math.abs(a) < 1e-12; }
  function nStr(a) { return isF(a) ? a.toString() : fmtNum(a, 4); }
  function nTex(a) { return isF(a) ? a.toTex() : fmtNum(a, 4); }

  /* ---------- LU decompositions with a log of each entry computation ---------- */
  function sub2(i, j) { return String(i + 1) + String(j + 1); }
  function luDoolittle(A) {
    if (!isSquare(A)) throw new Error("LU needs a square matrix");
    var n = A.length, L = identity(n), U = A.map(function (r) { return r.map(function () { return ZERO; }); }), log = [];
    for (var i = 0; i < n; i++) {
      for (var j = i; j < n; j++) {
        var s = A[i][j], terms = [];
        for (var k = 0; k < i; k++) { s = s.sub(L[i][k].mul(U[k][j])); terms.push("l" + sub2(i, k) + "·u" + sub2(k, j)); }
        U[i][j] = s;
        log.push({ name: "u" + sub2(i, j), formula: "a" + sub2(i, j) + (terms.length ? " − " + terms.join(" − ") : ""), value: s, kind: "U", i: i, j: j });
      }
      if (U[i][i].isZero() && i < n - 1) return { L: L, U: U, log: log, fail: "u" + sub2(i, i) + " = 0: a zero pivot. The leading principal minor of order " + (i + 1) + " is 0, so this matrix has no LU factorisation without row exchanges (use PA = LU)." };
      for (var r = i + 1; r < n; r++) {
        var s2 = A[r][i], t2 = [];
        for (var k2 = 0; k2 < i; k2++) { s2 = s2.sub(L[r][k2].mul(U[k2][i])); t2.push("l" + sub2(r, k2) + "·u" + sub2(k2, i)); }
        L[r][i] = s2.div(U[i][i]);
        log.push({ name: "l" + sub2(r, i), formula: "(a" + sub2(r, i) + (t2.length ? " − " + t2.join(" − ") : "") + ") / u" + sub2(i, i), value: L[r][i], kind: "L", i: r, j: i });
      }
    }
    return { L: L, U: U, log: log };
  }
  function luCrout(A) {
    if (!isSquare(A)) throw new Error("LU needs a square matrix");
    var n = A.length, U = identity(n), L = A.map(function (r) { return r.map(function () { return ZERO; }); }), log = [];
    for (var j = 0; j < n; j++) {
      for (var i = j; i < n; i++) {
        var s = A[i][j], terms = [];
        for (var k = 0; k < j; k++) { s = s.sub(L[i][k].mul(U[k][j])); terms.push("l" + sub2(i, k) + "·u" + sub2(k, j)); }
        L[i][j] = s;
        log.push({ name: "l" + sub2(i, j), formula: "a" + sub2(i, j) + (terms.length ? " − " + terms.join(" − ") : ""), value: s, kind: "L", i: i, j: j });
      }
      if (L[j][j].isZero() && j < n - 1) return { L: L, U: U, log: log, fail: "l" + sub2(j, j) + " = 0: zero pivot. A leading principal minor is 0, so Crout's method fails without row exchanges." };
      for (var c = j + 1; c < n; c++) {
        var s2 = A[j][c], t2 = [];
        for (var k2 = 0; k2 < j; k2++) { s2 = s2.sub(L[j][k2].mul(U[k2][c])); t2.push("l" + sub2(j, k2) + "·u" + sub2(k2, c)); }
        U[j][c] = s2.div(L[j][j]);
        log.push({ name: "u" + sub2(j, c), formula: "(a" + sub2(j, c) + (t2.length ? " − " + t2.join(" − ") : "") + ") / l" + sub2(j, j), value: U[j][c], kind: "U", i: j, j: c });
      }
    }
    return { L: L, U: U, log: log };
  }
  function cholesky(A) {
    if (!isSquare(A)) throw new Error("Cholesky needs a square matrix");
    var n = A.length, log = [];
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (!A[i][j].eq(A[j][i])) return { fail: "A is not symmetric (a" + sub2(i, j) + " ≠ a" + sub2(j, i) + "), so A = LLᵀ is impossible." };
    var L = A.map(function (r) { return r.map(function () { return ZERO; }); });
    for (var j2 = 0; j2 < n; j2++) {
      var s = A[j2][j2], terms = [];
      for (var k = 0; k < j2; k++) { s = nSub(s, nMul(L[j2][k], L[j2][k])); terms.push("l" + sub2(j2, k) + "²"); }
      if (isF(s) ? s.sign() <= 0 : s <= 1e-12) {
        log.push({ name: "l" + sub2(j2, j2), formula: "√(a" + sub2(j2, j2) + (terms.length ? " − " + terms.join(" − ") : "") + ")", value: s, kind: "L", i: j2, j: j2, bad: true });
        return { L: L, log: log, fail: "Radicand " + nStr(s) + " ≤ 0 at l" + sub2(j2, j2) + ": A is not positive definite, so Cholesky fails." };
      }
      L[j2][j2] = nSqrt(s);
      log.push({ name: "l" + sub2(j2, j2), formula: "√(a" + sub2(j2, j2) + (terms.length ? " − " + terms.join(" − ") : "") + ") = √(" + nStr(s) + ")", value: L[j2][j2], kind: "L", i: j2, j: j2 });
      for (var i2 = j2 + 1; i2 < n; i2++) {
        var s2 = A[i2][j2], t2 = [];
        for (var k2 = 0; k2 < j2; k2++) { s2 = nSub(s2, nMul(L[i2][k2], L[j2][k2])); t2.push("l" + sub2(i2, k2) + "·l" + sub2(j2, k2)); }
        L[i2][j2] = nDiv(s2, L[j2][j2]);
        log.push({ name: "l" + sub2(i2, j2), formula: "(a" + sub2(i2, j2) + (t2.length ? " − " + t2.join(" − ") : "") + ") / l" + sub2(j2, j2), value: L[i2][j2], kind: "L", i: i2, j: j2 });
      }
    }
    return { L: L, U: transpose(L), log: log };
  }
  function luPivot(A) { // PA = LU with partial pivoting (largest |entry|)
    var n = A.length, U = mclone(A), L = identity(n).map(function (r) { return r.map(function () { return ZERO; }); }), P = identity(n), log = [];
    for (var c = 0; c < n; c++) {
      var p = c; for (var i = c + 1; i < n; i++) if (U[i][c].abs().cmp(U[p][c].abs()) > 0) p = i;
      if (U[p][c].isZero()) { log.push({ text: "column " + (c + 1) + " has no non-zero pivot: A is singular" }); continue; }
      if (p !== c) {
        var t = U[p]; U[p] = U[c]; U[c] = t; t = P[p]; P[p] = P[c]; P[c] = t; t = L[p]; L[p] = L[c]; L[c] = t;
        log.push({ text: "swap R" + (c + 1) + " ↔ R" + (p + 1) + " (largest |pivot| in column " + (c + 1) + "), also in P and in the multipliers stored so far" });
      }
      for (var r = c + 1; r < n; r++) {
        var f = U[r][c].div(U[c][c]); L[r][c] = f;
        if (!f.isZero()) { U[r] = U[r].map(function (x, j) { return x.sub(f.mul(U[c][j])); }); log.push({ text: "l" + sub2(r, c) + " = " + f.toString() + ";  R" + (r + 1) + " ← R" + (r + 1) + " − (" + f.toString() + ")R" + (c + 1) }); }
      }
    }
    for (var d = 0; d < n; d++) L[d][d] = ONE;
    return { P: P, L: L, U: U, log: log };
  }
  function forwardSub(L, b) { // L lower, solve Ly = b (mixed numbers)
    var n = L.length, y = [], log = [];
    for (var i = 0; i < n; i++) {
      var s = b[i], t = [];
      for (var k = 0; k < i; k++) { s = nSub(s, nMul(L[i][k], y[k])); t.push("l" + sub2(i, k) + "·y" + (k + 1)); }
      y[i] = nDiv(s, L[i][i]);
      log.push({ name: "y" + (i + 1), formula: (nZero(nSub(L[i][i], ONE)) ? "" : "(") + "b" + (i + 1) + (t.length ? " − " + t.join(" − ") : "") + (nZero(nSub(L[i][i], ONE)) ? "" : ") / l" + sub2(i, i)), value: y[i] });
    }
    return { y: y, log: log };
  }
  function backSub(U, y) {
    var n = U.length, x = [], log = [];
    for (var i = n - 1; i >= 0; i--) {
      var s = y[i], t = [];
      for (var k = i + 1; k < n; k++) { s = nSub(s, nMul(U[i][k], x[k])); t.push("u" + sub2(i, k) + "·x" + (k + 1)); }
      if (nZero(U[i][i])) throw new Error("u" + sub2(i, i) + " = 0: singular, back substitution impossible");
      x[i] = nDiv(s, U[i][i]);
      log.unshift({ name: "x" + (i + 1), formula: "(y" + (i + 1) + (t.length ? " − " + t.join(" − ") : "") + ") / u" + sub2(i, i), value: x[i] });
    }
    return { x: x, log: log.reverse() };
  }

  /* ================================================================
     4. Numeric calculus and formatting
     ================================================================ */
  function fmtNum(x, dp) {
    if (x === Infinity) return "∞"; if (x === -Infinity) return "−∞";
    if (typeof x !== "number" || isNaN(x)) return "undefined";
    dp = dp == null ? 4 : dp;
    if (Math.abs(x) < 1e-12) return "0";
    if (Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x))) return String(Math.round(x)).replace(/-/g, "−");
    var s;
    if (Math.abs(x) >= 1e6 || Math.abs(x) < 1e-4) s = x.toExponential(3);
    else s = x.toFixed(dp).replace(/0+$/, "").replace(/\.$/, "");
    return s.replace(/-/g, "−");
  }
  function ratApprox(x, maxDen, tol) { // continued fractions → [p, q] or null
    maxDen = maxDen || 1000; tol = tol || 1e-9;
    if (!isFinite(x)) return null;
    var sign = x < 0 ? -1 : 1; x = Math.abs(x);
    var h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = x;
    for (var i = 0; i < 40; i++) {
      var a = Math.floor(b), h2 = a * h1 + h0, k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(x - h1 / k1) < tol * Math.max(1, x)) return [sign * h1, k1];
      if (b - a < 1e-15) break;
      b = 1 / (b - a);
    }
    return null;
  }
  function fmtNice(x) { // integers, simple fractions, multiples of π or e, √ values, else decimals
    if (!isFinite(x)) return fmtNum(x);
    var r = ratApprox(x, 5040, 1e-11);
    if (r) return r[1] === 1 ? fmtNum(r[0]) : (r[0] < 0 ? "−" : "") + Math.abs(r[0]) + "/" + r[1];
    var rp = ratApprox(x / Math.PI, 48, 1e-11);
    if (rp) return (rp[0] < 0 ? "−" : "") + (Math.abs(rp[0]) === 1 ? "" : Math.abs(rp[0])) + "π" + (rp[1] === 1 ? "" : "/" + rp[1]);
    var re = ratApprox(x / Math.E, 720, 1e-11);
    if (re) return (re[0] < 0 ? "−" : "") + (Math.abs(re[0]) === 1 ? "" : Math.abs(re[0])) + "e" + (re[1] === 1 ? "" : "/" + re[1]);
    var r2 = ratApprox(x * x, 1000, 1e-11);
    if (r2 && r2[0] > 0 && r2[0] < 100000) {
      var N = r2[0] * r2[1], D = r2[1], k = 1;
      for (var f = 2; f * f <= N; f++) while (N % (f * f) === 0) { N /= f * f; k *= f; }
      var g = (function gcd(a, b) { return b ? gcd(b, a % b) : a; })(k, D); k /= g; D /= g;
      if (N > 1) return (x < 0 ? "−" : "") + (k === 1 ? "" : k) + "√" + N + (D === 1 ? "" : "/" + D);
    }
    if (Math.abs(x) < 7) {
      var rl = ratApprox(Math.exp(x), 100, 1e-11);
      if (rl && (rl[0] !== 1 || rl[1] !== 1) && rl[0] > 0 && rl[0] <= 100) return "ln " + (rl[1] === 1 ? rl[0] : rl[0] + "/" + rl[1]);
    }
    return fmtNum(x);
  }
  function integrate(f, a, b, eps) {
    eps = eps || 1e-10;
    if (a === b) return 0;
    if (a > b) return -integrate(f, b, a, eps);
    function simpson(a, b, fa, fm, fb) { return (b - a) / 6 * (fa + 4 * fm + fb); }
    function rec(a, b, fa, fm, fb, whole, eps, depth) {
      var m = (a + b) / 2, lm = (a + m) / 2, rm = (m + b) / 2;
      var flm = f(lm), frm = f(rm);
      var left = simpson(a, m, fa, flm, fm), right = simpson(m, b, fm, frm, fb);
      if (depth <= 0 || Math.abs(left + right - whole) <= 15 * eps) return left + right + (left + right - whole) / 15;
      return rec(a, m, fa, flm, fm, left, eps / 2, depth - 1) + rec(m, b, fm, frm, fb, right, eps / 2, depth - 1);
    }
    // split into 64 panels first so kinks (|x|, floor) are handled well
    var N = 64, h = (b - a) / N, total = 0;
    for (var i = 0; i < N; i++) {
      var x0 = a + i * h, x1 = x0 + h, xm = (x0 + x1) / 2;
      var f0 = f(x0 + 1e-13 * h), fm = f(xm), f1 = f(x1 - 1e-13 * h);
      total += rec(x0, x1, f0, fm, f1, simpson(x0, x1, f0, fm, f1), eps / N, 18);
    }
    return total;
  }
  function bisect(g, a, b, it) {
    var ga = g(a);
    for (var i = 0; i < (it || 80); i++) { var m = (a + b) / 2, gm = g(m); if ((gm > 0) === (ga > 0)) { a = m; ga = gm; } else b = m; }
    return (a + b) / 2;
  }
  function findRoots(f, a, b, N) {
    N = N || 1200; var out = [], h = (b - a) / N, x0 = a, y0 = f(a);
    if (Math.abs(y0) < 1e-12) out.push(a);
    for (var i = 1; i <= N; i++) {
      var x1 = a + i * h, y1 = f(x1);
      if (isFinite(y0) && isFinite(y1)) {
        if (Math.abs(y1) < 1e-12) out.push(x1);
        else if (y0 * y1 < 0 && Math.abs(y0) > 1e-12) {
          var r = bisect(f, x0, x1);
          var fr = f(r); if (Math.abs(fr) < 1e-6 * (1 + Math.abs(y0) + Math.abs(y1))) out.push(r);
        }
      }
      x0 = x1; y0 = y1;
    }
    return dedupe(out, h * 2);
  }
  function dedupe(xs, eps) { var out = []; xs.sort(function (p, q) { return p - q; }).forEach(function (x) { if (!out.length || Math.abs(x - out[out.length - 1]) > eps) out.push(x); }); return out; }
  function golden(f, a, b, wantMax) {
    var g = (Math.sqrt(5) - 1) / 2, c = b - g * (b - a), d = a + g * (b - a);
    var s = wantMax ? -1 : 1;
    for (var i = 0; i < 90; i++) { if (s * f(c) < s * f(d)) { b = d; } else { a = c; } c = b - g * (b - a); d = a + g * (b - a); }
    return (a + b) / 2;
  }
  /* local extrema of f in [a, b] (interior), corners included */
  function findExtrema(f, a, b, N) {
    N = N || 1500; var h = (b - a) / N, ys = [], out = [];
    for (var i = 0; i <= N; i++) ys.push(f(a + i * h));
    var range = 0; ys.forEach(function (y) { if (isFinite(y)) range = Math.max(range, Math.abs(y)); });
    var flat = 1e-12 * Math.max(1, range);
    for (var j = 1; j < N; j++) {
      var y0 = ys[j - 1], y1 = ys[j], y2 = ys[j + 1];
      if (!isFinite(y0) || !isFinite(y1) || !isFinite(y2)) continue;
      // walk over plateaus
      var k = j + 1; while (k < N && Math.abs(ys[k] - y1) <= flat) k++;
      if (k > j + 1) continue;
      if (y1 > y0 + flat && y1 >= y2 - flat && y1 - y2 > flat) out.push({ x: golden(f, a + (j - 1) * h, a + (j + 1) * h, true), type: "max" });
      else if (y1 < y0 - flat && y1 <= y2 + flat && y2 - y1 > flat) out.push({ x: golden(f, a + (j - 1) * h, a + (j + 1) * h, false), type: "min" });
    }
    out.forEach(function (e) { e.y = f(e.x); var r = Math.round(e.x); if (Math.abs(e.x - r) < 1e-6) { e.x = r; e.y = f(r); } });
    return out;
  }
  function findInflections(f, a, b, N) {
    N = N || 800; var h = (b - a) / N, out = [], xs = [], ss = [], big = 0;
    function d2(x) { return numDeriv2(f, x); }
    for (var i = 1; i < N; i++) { var x = a + i * h, s = d2(x); xs.push(x); ss.push(s); if (isFinite(s)) big = Math.max(big, Math.abs(s)); }
    var tol = 1e-6 * Math.max(1, big), lastX = null, lastS = 0;
    for (var j = 0; j < xs.length; j++) {
      var sj = ss[j];
      if (!isFinite(sj)) { lastX = null; lastS = 0; continue; }
      if (Math.abs(sj) <= tol) continue;
      var sg = sj > 0 ? 1 : -1;
      if (lastX !== null && sg !== lastS && Math.abs(sj) < 1e6 * Math.max(1, big)) {
        var r = bisect(d2, lastX, xs[j], 60);
        if (Math.abs(r - Math.round(r)) < 1e-5) r = Math.round(r);
        var fr = f(r), fl = f(r - 1e-6), fh = f(r + 1e-6);
        if (isFinite(fr) && Math.abs(fh - fl) < 1e-3) out.push({ x: r, y: fr });
      }
      lastX = xs[j]; lastS = sg;
    }
    return out;
  }

  /* split a string at top-level commas (outside brackets) */
  function splitTop(s, sep) {
    sep = sep || ","; var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === "(" || ch === "[") depth++;
      else if (ch === ")" || ch === "]") depth--;
      if (ch === sep && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
    }
    out.push(cur);
    return out.map(function (x) { return x.trim(); });
  }

  return {
    parse: parse, compile: compile, compileAst: compileAst, defineFunc: defineFunc, tokenize: tokenize,
    powReal: powReal, factorial: factorial, numDeriv: numDeriv, numDeriv2: numDeriv2,
    taylor: taylor, taylorAst: taylorAst, laurent: laurent,
    Frac: Frac, F: F, ZERO: ZERO, ONE: ONE,
    parseMatrix: parseMatrix, identity: identity, transpose: transpose, mmul: mmul, madd: madd, mscale: mscale,
    trace: trace, mpow: mpow, det: det, minorMatrix: minorMatrix, cofactor: cofactor, cofactorMatrix: cofactorMatrix,
    adjugate: adjugate, rrefSteps: rrefSteps, rank: rank, rref: rref, inverse: inverse, nullspace: nullspace,
    charPoly: charPoly, polyRoots: polyRoots, quadRoots: quadRoots, durandKerner: durandKerner, eigen: eigen, floatNull: floatNull,
    luDoolittle: luDoolittle, luCrout: luCrout, cholesky: cholesky, luPivot: luPivot, forwardSub: forwardSub, backSub: backSub,
    nStr: nStr, nTex: nTex, isFrac: isF,
    fmtNum: fmtNum, fmtNice: fmtNice, fmtComplex: fmtComplex, ratApprox: ratApprox,
    integrate: integrate, findRoots: findRoots, findExtrema: findExtrema, findInflections: findInflections, bisect: bisect,
    splitTop: splitTop
  };
});
