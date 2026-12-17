/* =====================================================================
   GATE CSE · Digital Logic — Boolean algebra & minimisation engine
   ---------------------------------------------------------------------
   DL.eng.bool  (pure functions, Node-testable)
     parseExpr(src) → AST          evalAst(ast, env) → 0/1        astVars(ast)
     toStr(ast) · dual(ast) · complement(ast) (De Morgan pushed to literals)
     parseFunction(text, vars?) → { name, vars, n, ones, dcs, zeros, tv, ast }
     qm(n, ones, dcs) → { columns, pis }        (Quine–McCluskey steps)
     minimize(n, ones, dcs, form) → { pis, useful, epis, covers, best, expr, exprs, cost }
     termStr(pat, vars) · sumStr(pat, vars) · sopStr(pats, vars) · posStr(pats, vars)
     hazards(n, ones, cover, pis) · post(tv, n) · anf(tv, n) · kmapSVG(fn, groups, opt)
   Widgets: .tt-calc  .kmap  .qm-sim   (formats in BLUEPRINT.md)
   ===================================================================== */
(function () {
  "use strict";
  var DL = window.DL, U = DL.util, esc = U.esc;

  /* ---------------- expression parser ---------------- */
  var KW = { and: "and", or: "or", not: "not", xor: "xor", xnor: "xnor", nand: "nand", nor: "nor" };
  function lex(src) {
    var s = String(src), t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[a-z]/.test(c)) {
        var j = i; while (j < s.length && /[a-z]/.test(s[j])) j++;
        var w = s.slice(i, j);
        if (KW[w] && !/[0-9A-Z_]/.test(s[j] || "")) { t.push({ k: "op", v: KW[w] }); i = j; continue; }
      }
      if (/[A-Za-z]/.test(c)) {
        j = i + 1; while (j < s.length && /[0-9]/.test(s[j])) j++;
        t.push({ k: "var", v: s.slice(i, j) }); i = j; continue;
      }
      if (c === "0" || c === "1") {
        if (/[0-9]/.test(s[i + 1] || "")) throw U.uerr("constants are 0 or 1 (found '" + s.slice(i, i + 2) + "…')");
        t.push({ k: "const", v: +c }); i++; continue;
      }
      var map = { "'": "'", "′": "'", "’": "'", "~": "not", "!": "not", "¬": "not", ".": "and", "*": "and", "·": "and", "&": "and", "∧": "and",
        "+": "or", "|": "or", "∨": "or", "^": "xor", "⊕": "xor", "⊙": "xnor", "↑": "nand", "↓": "nor", "(": "(", ")": ")" };
      if (map[c]) { t.push({ k: "op", v: map[c] }); i++; continue; }
      throw U.uerr("unexpected character '" + c + "'");
    }
    return t;
  }
  function parseExpr(src) {
    var t = lex(src), p = 0;
    function isOp(v) { return t[p] && t[p].k === "op" && t[p].v === v; }
    function startsAtom() { var x = t[p]; return x && (x.k === "var" || x.k === "const" || (x.k === "op" && (x.v === "(" || x.v === "not"))); }
    function nn() {
      var a = or();
      while (isOp("nand") || isOp("nor")) { var op = t[p++].v; a = { t: op, a: a, b: or() }; }
      return a;
    }
    function or() {
      var args = [xor()];
      while (isOp("or")) { p++; args.push(xor()); }
      return args.length > 1 ? { t: "or", args: args } : args[0];
    }
    function xor() {
      var a = and();
      while (isOp("xor") || isOp("xnor")) { var op = t[p++].v; a = { t: op, a: a, b: and() }; }
      return a;
    }
    function and() {
      var args = [un()];
      for (;;) {
        if (isOp("and")) { p++; args.push(un()); continue; }
        if (startsAtom()) { args.push(un()); continue; }
        break;
      }
      return args.length > 1 ? { t: "and", args: args } : args[0];
    }
    function un() {
      if (isOp("not")) { p++; return { t: "not", a: un() }; }
      var a = atom();
      while (isOp("'")) { p++; a = { t: "not", a: a }; }
      return a;
    }
    function atom() {
      var x = t[p];
      if (!x) throw U.uerr("unexpected end of expression");
      if (x.k === "var") { p++; return { t: "var", n: x.v }; }
      if (x.k === "const") { p++; return { t: "const", v: x.v }; }
      if (isOp("(")) { p++; var a = nn(); if (!isOp(")")) throw U.uerr("missing ')'"); p++; return a; }
      throw U.uerr("unexpected '" + x.v + "'");
    }
    if (!t.length) throw U.uerr("empty expression");
    var ast = nn();
    if (p < t.length) throw U.uerr("unexpected '" + t[p].v + "'");
    return ast;
  }
  function evalAst(a, env) {
    switch (a.t) {
      case "var": if (!(a.n in env)) throw U.uerr("unknown variable " + a.n); return env[a.n] ? 1 : 0;
      case "const": return a.v;
      case "not": return 1 - evalAst(a.a, env);
      case "and": for (var i = 0; i < a.args.length; i++) if (!evalAst(a.args[i], env)) return 0; return 1;
      case "or": for (i = 0; i < a.args.length; i++) if (evalAst(a.args[i], env)) return 1; return 0;
      case "xor": return evalAst(a.a, env) ^ evalAst(a.b, env);
      case "xnor": return 1 - (evalAst(a.a, env) ^ evalAst(a.b, env));
      case "nand": return 1 - (evalAst(a.a, env) & evalAst(a.b, env));
      case "nor": return 1 - (evalAst(a.a, env) | evalAst(a.b, env));
    }
    throw new Error("bad node " + a.t);
  }
  function astVars(a, acc) {
    acc = acc || {};
    if (a.t === "var") acc[a.n] = 1;
    else if (a.args) a.args.forEach(function (x) { astVars(x, acc); });
    else { if (a.a) astVars(a.a, acc); if (a.b) astVars(a.b, acc); }
    return acc;
  }
  function natCmp(x, y) {
    var mx = /^([A-Za-z]+)(\d*)$/.exec(x), my = /^([A-Za-z]+)(\d*)$/.exec(y);
    if (mx && my && mx[1] === my[1]) return (+mx[2] || 0) - (+my[2] || 0);
    return x < y ? -1 : x > y ? 1 : 0;
  }
  function sortVars(names) { return names.slice().sort(natCmp); }

  /* printing with minimal parentheses */
  var PREC = { nand: 1, nor: 1, or: 2, xor: 3, xnor: 3, and: 4, not: 5, var: 6, const: 6 };
  function toStr(a) {
    function wrap(x, min) { var s = toStr(x); return PREC[x.t] < min ? "(" + s + ")" : s; }
    switch (a.t) {
      case "var": return a.n;
      case "const": return String(a.v);
      case "not": return a.a.t === "var" || a.a.t === "const" ? toStr(a.a) + "′" : "(" + toStr(a.a) + ")′";
      case "and":
        var parts = a.args.map(function (x) { return wrap(x, 4); });
        var dot = parts.some(function (s) { return /^[01]/.test(s) || /^[01]$/.test(s); });
        return parts.join(dot ? "·" : "");
      case "or": return a.args.map(function (x) { return wrap(x, 3); }).join(" + ");
      case "xor": case "xnor": return wrap(a.a, 3) + (a.t === "xor" ? " ⊕ " : " ⊙ ") + wrap(a.b, 4);
      case "nand": case "nor": return wrap(a.a, 2) + (a.t === "nand" ? " ↑ " : " ↓ ") + wrap(a.b, 2);
    }
  }
  function dual(a) {
    switch (a.t) {
      case "var": return a;
      case "const": return { t: "const", v: 1 - a.v };
      case "not": return { t: "not", a: dual(a.a) };
      case "and": return { t: "or", args: a.args.map(dual) };
      case "or": return { t: "and", args: a.args.map(dual) };
      case "xor": return { t: "xnor", a: dual(a.a), b: dual(a.b) };
      case "xnor": return { t: "xor", a: dual(a.a), b: dual(a.b) };
      case "nand": return { t: "nor", a: dual(a.a), b: dual(a.b) };
      case "nor": return { t: "nand", a: dual(a.a), b: dual(a.b) };
    }
  }
  function complement(a) {
    switch (a.t) {
      case "var": return { t: "not", a: a };
      case "const": return { t: "const", v: 1 - a.v };
      case "not": return a.a;
      case "and": return { t: "or", args: a.args.map(complement) };
      case "or": return { t: "and", args: a.args.map(complement) };
      case "xor": return { t: "xnor", a: a.a, b: a.b };
      case "xnor": return { t: "xor", a: a.a, b: a.b };
      case "nand": return { t: "and", args: [a.a, a.b] };
      case "nor": return { t: "or", args: [a.a, a.b] };
    }
  }

  /* ---------------- functions (Σm / ΠM / expression / truth vector) ---------------- */
  function listNums(s) {
    return String(s).split(/[\s,]+/).filter(Boolean).map(function (x) {
      if (!/^\d+$/.test(x)) throw U.uerr("bad number '" + x + "' in a minterm list");
      return +x;
    });
  }
  function defaultNames(n) {
    return n <= 6 ? "ABCDEF".slice(0, n).split("") : Array.apply(null, Array(n)).map(function (_, i) { return "x" + (i + 1); });
  }
  function parseFunction(text, varsHint) {
    var src = String(text).trim(), name = "F", vars = varsHint && varsHint.length ? varsHint.slice() : null;
    var h = /^([A-Za-z][A-Za-z0-9]*)\s*(?:\(([^)]*)\))?\s*[=:]\s*(?![=])/.exec(src);
    if (h && !/^\s*$/.test(src.slice(h[0].length))) {
      name = h[1];
      if (h[2] != null) vars = h[2].split(/[\s,]+/).filter(Boolean);
      src = src.slice(h[0].length).trim();
    }
    var fn = { name: name, src: src };
    var tvm = /^tv\s+([01xX\-\s]+)$/.exec(src);
    var isList = /^(Σ|∑|sum|Sigma|Π|∏|prod|Pi)?\s*[mM]\s*\(/.test(src);
    var n, ones = [], dcs = [], i;
    if (tvm) {
      var bits = tvm[1].replace(/\s+/g, "");
      n = Math.round(Math.log2(bits.length));
      if (Math.pow(2, n) !== bits.length) throw U.uerr("truth vector length must be a power of 2");
      for (i = 0; i < bits.length; i++) { if (bits[i] === "1") ones.push(i); else if (/[xX\-]/.test(bits[i])) dcs.push(i); }
      vars = vars || defaultNames(n);
    } else if (isList) {
      var kind = null, rest = src, maxNum = 0;
      var re = /(Σ|∑|sum|Sigma|Π|∏|prod|Pi)?\s*(m|M|d|D|dc|X)\s*\(([^)]*)\)/g, m2, got = 0;
      var groups = { m: [], M: [], d: [] };
      while ((m2 = re.exec(src))) {
        var lab = m2[2], arr = listNums(m2[3]); got++;
        if (lab === "m") groups.m = groups.m.concat(arr);
        else if (lab === "M") groups.M = groups.M.concat(arr);
        else groups.d = groups.d.concat(arr);
        arr.forEach(function (x) { if (x > maxNum) maxNum = x; });
      }
      rest = src.replace(re, "").replace(/[+·.*,\s]/g, "");
      if (!got || rest) throw U.uerr("could not read the minterm list (use Σm(…) + d(…) or ΠM(…) · d(…))");
      if (groups.m.length && groups.M.length) throw U.uerr("give either minterms m(…) or maxterms M(…), not both");
      n = vars ? vars.length : Math.max(2, Math.ceil(Math.log2(maxNum + 1)));
      if (maxNum >= Math.pow(2, n)) throw U.uerr("term " + maxNum + " needs more than " + n + " variables");
      vars = vars || defaultNames(n);
      dcs = uniq(groups.d);
      if (groups.M.length) {
        var zs = {}; groups.M.forEach(function (x) { zs[x] = 1; });
        for (i = 0; i < Math.pow(2, n); i++) if (!zs[i] && dcs.indexOf(i) < 0) ones.push(i);
      } else ones = uniq(groups.m);
      ones.forEach(function (x) { if (dcs.indexOf(x) >= 0) throw U.uerr("term " + x + " is both a minterm and a don't-care"); });
    } else {
      var ast = parseExpr(src);
      fn.ast = ast;
      var vs = Object.keys(astVars(ast));
      if (vars) vs.forEach(function (v) { if (vars.indexOf(v) < 0) throw U.uerr("variable " + v + " is not in the variable list " + vars.join(" ")); });
      vars = vars || sortVars(vs);
      if (!vars.length) vars = ["A"];
      n = vars.length;
      if (n > 10) throw U.uerr("at most 10 variables");
      for (i = 0; i < Math.pow(2, n); i++) if (evalAst(ast, envOf(vars, i))) ones.push(i);
    }
    if (n > 10) throw U.uerr("at most 10 variables");
    fn.vars = vars; fn.n = n; fn.ones = ones.sort(num); fn.dcs = dcs.sort(num);
    var N = Math.pow(2, n), tv = [], set1 = {}, setd = {};
    ones.forEach(function (x) { set1[x] = 1; }); dcs.forEach(function (x) { setd[x] = 1; });
    fn.zeros = [];
    for (i = 0; i < N; i++) { tv.push(set1[i] ? 1 : setd[i] ? 2 : 0); if (!set1[i] && !setd[i]) fn.zeros.push(i); }
    fn.tv = tv;
    return fn;
  }
  function num(a, b) { return a - b; }
  function uniq(a) { var s = {}, r = []; a.forEach(function (x) { if (!s[x]) { s[x] = 1; r.push(x); } }); return r.sort(num); }
  function envOf(vars, i) {
    var e = {}, n = vars.length;
    for (var j = 0; j < n; j++) e[vars[j]] = (i >> (n - 1 - j)) & 1;
    return e;
  }
  function bin(i, n) { var s = i.toString(2); while (s.length < n) s = "0" + s; return s; }
  function popc(x) { var c = 0; while (x) { c += x & 1; x >>>= 1; } return c; }

  /* ---------------- Quine–McCluskey ---------------- */
  function ones1(p) { var c = 0; for (var i = 0; i < p.length; i++) if (p[i] === "1") c++; return c; }
  function matches(p, m) {
    var n = p.length;
    for (var i = 0; i < n; i++) { var b = (m >> (n - 1 - i)) & 1; if (p[i] !== "-" && +p[i] !== b) return false; }
    return true;
  }
  function patMinterms(p) {
    var out = [""];
    for (var i = 0; i < p.length; i++) {
      var ch = p[i], nx = [];
      out.forEach(function (s) { if (ch === "-") { nx.push(s + "0"); nx.push(s + "1"); } else nx.push(s + ch); });
      out = nx;
    }
    return out.map(function (s) { return parseInt(s, 2); }).sort(num);
  }
  function combine(a, b) {
    var d = -1;
    for (var i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      if (a[i] === "-" || b[i] === "-") return null;
      if (d >= 0) return null;
      d = i;
    }
    return d < 0 ? null : a.slice(0, d) + "-" + a.slice(d + 1);
  }
  function qm(n, ones, dcs) {
    var all = uniq(ones.concat(dcs)), isOne = {};
    ones.forEach(function (m) { isOne[m] = 1; });
    var col = all.map(function (m) { return { pat: bin(m, n), ms: [m], checked: false }; });
    var columns = [col];
    while (col.length) {
      var next = [], seen = {};
      for (var i = 0; i < col.length; i++) for (var j = i + 1; j < col.length; j++) {
        var a = col[i], b = col[j];
        if (Math.abs(ones1(a.pat) - ones1(b.pat)) !== 1) continue;
        var c = combine(a.pat, b.pat);
        if (!c) continue;
        a.checked = b.checked = true;
        if (!seen[c]) { seen[c] = { pat: c, ms: uniq(a.ms.concat(b.ms)), checked: false, from: [a.pat, b.pat] }; next.push(seen[c]); }
      }
      next.forEach(function (x) { x.ones = ones1(x.pat); });
      col.forEach(function (x) { x.ones = ones1(x.pat); });
      if (!next.length) break;
      next.sort(function (x, y) { return x.ones - y.ones || x.ms[0] - y.ms[0] || (x.pat < y.pat ? -1 : 1); });
      columns.push(next);
      col = next;
    }
    columns[0].sort(function (x, y) { return x.ones - y.ones || x.ms[0] - y.ms[0]; });
    var pis = [];
    columns.forEach(function (c) { c.forEach(function (x) { if (!x.checked) pis.push({ pat: x.pat, ms: x.ms, useful: x.ms.some(function (m) { return isOne[m]; }) }); }); });
    return { columns: columns, pis: pis };
  }
  function lits(p) { var c = 0; for (var i = 0; i < p.length; i++) if (p[i] !== "-") c++; return c; }

  /* all minimum covers: EPIs + Petrick on the rest (BigInt bit sets) */
  function minimize(n, ones, dcs, form) {
    form = form || "sop";
    var N = Math.pow(2, n);
    if (form === "pos") {
      var zeros = [], isS = {};
      ones.concat(dcs).forEach(function (m) { isS[m] = 1; });
      for (var z = 0; z < N; z++) if (!isS[z]) zeros.push(z);
      var r = minimize(n, zeros, dcs, "sop");
      r.form = "pos";
      return r;
    }
    var Q = qm(n, ones, dcs);
    var useful = Q.pis.filter(function (p) { return p.useful; });
    useful.sort(function (a, b) { return lits(a.pat) - lits(b.pat) || a.ms[0] - b.ms[0] || (a.pat < b.pat ? 1 : -1); });
    var cov = {};
    ones.forEach(function (m) { cov[m] = []; });
    useful.forEach(function (p, i) { p.ms.forEach(function (m) { if (cov[m]) cov[m].push(i); }); });
    var epi = {};
    ones.forEach(function (m) { if (cov[m].length === 1) epi[cov[m][0]] = 1; });
    var epis = Object.keys(epi).map(Number).sort(num);
    var covered = {};
    epis.forEach(function (i) { useful[i].ms.forEach(function (m) { covered[m] = 1; }); });
    var rest = ones.filter(function (m) { return !covered[m]; });
    var prods = [0n], capped = false;
    for (var k = 0; k < rest.length && !capped; k++) {
      var clause = cov[rest[k]], np = [], seenP = {};
      prods.forEach(function (p) {
        clause.forEach(function (i) {
          var q = p | (1n << BigInt(i)), key = q.toString(36);
          if (!seenP[key]) { seenP[key] = 1; np.push(q); }
        });
      });
      // absorption
      np.sort(function (a, b) { return bitCount(a) - bitCount(b); });
      var kept = [];
      np.forEach(function (q) { if (!kept.some(function (s) { return (q & s) === s; })) kept.push(q); });
      prods = kept;
      if (prods.length > 6000) capped = true;
    }
    var covers = [];
    if (capped) covers = [greedyCover(useful, rest, epis, cov)];
    else covers = prods.map(function (p) {
      var idx = epis.slice();
      for (var i = 0; i < useful.length; i++) if ((p >> BigInt(i)) & 1n) idx.push(i);
      return idx.sort(num);
    });
    function cost(c) { var l = 0; c.forEach(function (i) { l += lits(useful[i].pat); }); return [c.length, l]; }
    var best = null;
    covers.forEach(function (c) { var cc = cost(c); if (!best || cc[0] < best[0] || (cc[0] === best[0] && cc[1] < best[1])) best = cc; });
    var mins = covers.filter(function (c) { var cc = cost(c); return cc[0] === best[0] && cc[1] === best[1]; });
    var seenC = {};
    mins = mins.filter(function (c) { var key = c.join(","); if (seenC[key]) return false; seenC[key] = 1; return true; });
    var vars = defaultNames(n);
    var res = {
      form: "sop", n: n, ones: ones.slice(), dcs: dcs.slice(), qm: Q, pis: Q.pis, useful: useful, epis: epis, cov: cov,
      covers: null, coverIdx: null, cost: best || [0, 0], capped: capped
    };
    mins = mins.map(function (c) { return c.slice().sort(function (a, b) { return patCmp(useful[a].pat, useful[b].pat); }); });
    res.coverIdx = mins;
    res.covers = mins.map(function (c) { return c.map(function (i) { return useful[i].pat; }); });
    res.best = res.covers[0] || [];
    res.expr = function (vs, f) { return (f || res.form) === "pos" ? posStr(res.best, vs || vars) : sopStr(res.best, vs || vars); };
    return res;
  }
  /* textbook term order: fixed literals before dashes, plain before complemented, left to right */
  function patCmp(a, b) {
    var R = { "1": 0, "0": 1, "-": 2 };
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return R[a[i]] - R[b[i]];
    return 0;
  }
  function bitCount(x) { var c = 0; while (x) { c += Number(x & 1n); x >>= 1n; } return c; }
  function greedyCover(useful, rest, epis, cov) {
    var left = {}, idx = epis.slice();
    rest.forEach(function (m) { left[m] = 1; });
    while (Object.keys(left).length) {
      var bi = -1, bc = -1;
      useful.forEach(function (p, i) { var c = p.ms.filter(function (m) { return left[m]; }).length; if (c > bc) { bc = c; bi = i; } });
      idx.push(bi); useful[bi].ms.forEach(function (m) { delete left[m]; });
    }
    return idx.sort(num);
  }

  /* ---------------- printing implicants ---------------- */
  function termStr(p, vars) {
    var s = "", any = false;
    for (var i = 0; i < p.length; i++) if (p[i] !== "-") { s += vars[i] + (p[i] === "0" ? "′" : ""); any = true; }
    return any ? s : "1";
  }
  function sumStr(p, vars) {
    var parts = [];
    for (var i = 0; i < p.length; i++) if (p[i] !== "-") parts.push(vars[i] + (p[i] === "1" ? "′" : ""));
    return parts.length ? parts.join(" + ") : "0";
  }
  function sopStr(pats, vars) {
    if (!pats.length) return "0";
    return pats.map(function (p) { return termStr(p, vars); }).join(" + ");
  }
  function posStr(pats, vars) {
    if (!pats.length) return "1";
    if (pats.length === 1) return sumStr(pats[0], vars);
    return pats.map(function (p) { var s = sumStr(p, vars); return s.indexOf("+") >= 0 ? "(" + s + ")" : s; }).join("");
  }
  function canonSOP(ones, vars) { return ones.length ? ones.map(function (m) { return termStr(bin(m, vars.length), vars); }).join(" + ") : "0"; }
  function canonPOS(zeros, vars) {
    return zeros.length ? zeros.map(function (m) { return "(" + sumStr(bin(m, vars.length), vars) + ")"; }).join("") : "1";
  }

  /* ---------------- hazards (static-1 in SOP) ---------------- */
  function hazards(n, ones, cover, pis) {
    var out = [], fixes = {}, isOne = {};
    ones.forEach(function (m) { isOne[m] = 1; });
    ones.forEach(function (a) {
      for (var b = 0; b < n; b++) {
        var m = a ^ (1 << (n - 1 - b));
        if (m < a || !isOne[m]) continue;
        var ok = cover.some(function (p) { return matches(p, a) && matches(p, m); });
        if (ok) continue;
        var fix = (pis || []).filter(function (p) { return matches(p.pat || p, a) && matches(p.pat || p, m); })
          .map(function (p) { return p.pat || p; }).sort(function (x, y) { return lits(x) - lits(y); })[0];
        if (!fix) { fix = bin(a, n); fix = fix.slice(0, b) + "-" + fix.slice(b + 1); }
        out.push({ a: a, b: m, bit: b, fix: fix });
        fixes[fix] = 1;
      }
    });
    return { list: out, fixes: Object.keys(fixes) };
  }

  /* ---------------- Post classes, ANF ---------------- */
  function anf(tv, n) {
    var a = tv.map(function (x) { return x === 1 ? 1 : 0; });
    for (var i = 0; i < n; i++) for (var j = 0; j < a.length; j++) if (j & (1 << i)) a[j] ^= a[j ^ (1 << i)];
    return a;
  }
  function anfStr(tv, n, vars) {
    var a = anf(tv, n), parts = [];
    for (var k = 0; k < a.length; k++) if (a[k]) {
      if (k === 0) { parts.push("1"); continue; }
      var s = ""; for (var j = 0; j < n; j++) if ((k >> (n - 1 - j)) & 1) s += vars[j];
      parts.push(s);
    }
    parts.sort(function (x, y) { return (x === "1" ? -1 : y === "1" ? 1 : x.length - y.length || (x < y ? -1 : 1)); });
    return parts.length ? parts.join(" ⊕ ") : "0";
  }
  function post(tv, n) {
    var N = tv.length, f = tv.map(function (x) { return x === 1 ? 1 : 0; });
    var t0 = f[0] === 0, t1 = f[N - 1] === 1, sd = true, mono = true;
    for (var x = 0; x < N; x++) {
      if (f[(N - 1) ^ x] !== 1 - f[x]) sd = false;
      for (var b = 0; b < n; b++) if (!(x & (1 << b)) && f[x] > f[x | (1 << b)]) mono = false;
    }
    var a = anf(tv, n), lin = true;
    for (var k = 0; k < N; k++) if (a[k] && popc(k) >= 2) lin = false;
    return { t0: t0, t1: t1, selfDual: sd, monotone: mono, linear: lin };
  }

  /* ---------------- K-map drawing ---------------- */
  var GRAY = { 1: [0, 1], 2: [0, 1, 3, 2] };
  function kmapLayout(n) {
    if (n === 2) return { maps: 1, r: 1, c: 1 };
    if (n === 3) return { maps: 1, r: 1, c: 2 };
    if (n === 4) return { maps: 1, r: 2, c: 2 };
    if (n === 5) return { maps: 2, r: 2, c: 2 };
    throw U.uerr("K-maps are drawn for 2–5 variables (use the tabular method for more)");
  }
  function codeStr(g, k) { return bin(g, k); }
  function runs(pos, L) {
    if (pos.length === L) return [[0, L, false]];
    var r = [], s = pos[0], prev = pos[0];
    for (var i = 1; i <= pos.length; i++) {
      if (i < pos.length && pos[i] === prev + 1) { prev = pos[i]; continue; }
      r.push([s, prev - s + 1, false]);
      if (i < pos.length) { s = prev = pos[i]; }
    }
    if (r.length === 2 && r[0][0] === 0 && r[1][0] + r[1][1] === L) { r[0][2] = "lo"; r[1][2] = "hi"; }
    return r;
  }
  function matchBits(p, start, len, code) {
    for (var j = 0; j < len; j++) { var ch = p[start + j], b = (code >> (len - 1 - j)) & 1; if (ch !== "-" && +ch !== b) return false; }
    return true;
  }
  /* fn: {n, vars, tv}; groups: [{pat, cls}]; opt: {cell, pos (show 0-groups), clickable} */
  function kmapSVG(fn, groups, opt) {
    opt = opt || {};
    var n = fn.n, L = kmapLayout(n), vars = fn.vars, cs = opt.cell || 44;
    var off = L.maps === 2 ? 1 : 0, rv = vars.slice(off, off + L.r), cv = vars.slice(off + L.r);
    var R = GRAY[L.r], C = GRAY[L.c];
    var hx = 62, hy = 50, mapW = hx + C.length * cs, mapH = hy + R.length * cs, gap = 34, capH = L.maps === 2 ? 22 : 0;
    var W = L.maps * mapW + (L.maps - 1) * gap + 20, H = capH + mapH + 16;
    var s = '<svg class="kmap-svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" role="img" aria-label="Karnaugh map">';
    for (var mp = 0; mp < L.maps; mp++) {
      var ox = 6 + mp * (mapW + gap), oy = 4 + capH;
      if (L.maps === 2) s += '<text class="txt small bold mid" x="' + (ox + hx + C.length * cs / 2) + '" y="' + (oy - 8) + '">' + esc(vars[0]) + " = " + mp + "</text>";
      s += '<line class="ln thin" x1="' + (ox + 4) + '" y1="' + (oy + 4) + '" x2="' + (ox + hx) + '" y2="' + (oy + hy) + '"/>';
      s += '<text class="txt small bold" x="' + (ox + hx - 4) + '" y="' + (oy + 14) + '" text-anchor="end">' + esc(cv.join("")) + "</text>";
      s += '<text class="txt small bold" x="' + (ox + 4) + '" y="' + (oy + hy - 4) + '">' + esc(rv.join("")) + "</text>";
      C.forEach(function (g, j) { s += '<text class="txt mono small mid" x="' + (ox + hx + j * cs + cs / 2) + '" y="' + (oy + hy - 13) + '">' + codeStr(g, L.c) + "</text>"; });
      R.forEach(function (g, i) { s += '<text class="txt mono small end" x="' + (ox + hx - 13) + '" y="' + (oy + hy + i * cs + cs / 2 + 4) + '">' + codeStr(g, L.r) + "</text>"; });
      R.forEach(function (rg, i) {
        C.forEach(function (cg, j) {
          var m = (mp << (L.r + L.c)) | (rg << L.c) | cg, v = fn.tv[m];
          var x = ox + hx + j * cs, y = oy + hy + i * cs;
          s += '<rect class="kcell' + (v === 1 ? " one" : v === 2 ? " dc" : "") + '" data-m="' + m + '" x="' + x + '" y="' + y + '" width="' + cs + '" height="' + cs + '"' + (opt.clickable ? ' style="cursor:pointer"' : "") + "/>";
          s += '<text class="txt tiny muted" x="' + (x + 3) + '" y="' + (y + 10) + '" pointer-events="none">' + m + "</text>";
          s += '<text class="txt mono mid' + (v === 1 ? " bold c2" : v === 2 ? " bold c3" : " muted") + '" x="' + (x + cs / 2) + '" y="' + (y + cs / 2 + 6) + '" pointer-events="none">' + (v === 1 ? "1" : v === 2 ? "X" : "0") + "</text>";
        });
      });
      (groups || []).forEach(function (g, gi) {
        var p = g.pat;
        if (off && p[0] !== "-" && +p[0] !== mp) return;
        var rp = [], cp = [];
        R.forEach(function (rg, i) { if (matchBits(p, off, L.r, rg)) rp.push(i); });
        C.forEach(function (cg, j) { if (matchBits(p, off + L.r, L.c, cg)) cp.push(j); });
        var ins = 4 + (gi % 4) * 3, ext = 7;
        runs(rp, R.length).forEach(function (rr) {
          runs(cp, C.length).forEach(function (cc) {
            var x = ox + hx + cc[0] * cs + ins, y = oy + hy + rr[0] * cs + ins, w = cc[1] * cs - 2 * ins, h = rr[1] * cs - 2 * ins;
            if (cc[2] === "lo") { x -= ext + ins; w += ext + ins; } if (cc[2] === "hi") w += ext + ins;
            if (rr[2] === "lo") { y -= ext + ins; h += ext + ins; } if (rr[2] === "hi") h += ext + ins;
            s += '<rect class="kgrp ' + (g.cls || "c1") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="12" pointer-events="none"/>';
          });
        });
      });
    }
    return s + "</svg>";
  }

  /* ---------------- widget helpers ---------------- */
  var COLS = ["c1", "c2", "c4", "c5", "c6", "c3"];
  function attrVars(host) { var v = host.getAttribute("data-vars"); return v ? U.toks(v) : null; }
  function tvCell(v) { return v === 1 ? '<td class="b1">1</td>' : v === 2 ? '<td class="bx">X</td>' : '<td class="b0">0</td>'; }
  function fx(s) { return '<span class="fx">' + esc(s) + "</span>"; }
  function listStr(a) { return a.length ? a.join(", ") : "—"; }
  function sec(title, html) { return '<div class="w-section"><h5>' + title + "</h5>" + html + "</div>"; }

  function sopSummary(fn, form) {
    var r = minimize(fn.n, fn.ones, fn.dcs, form);
    var show = form === "pos" ? function (c) { return posStr(c, fn.vars); } : function (c) { return sopStr(c, fn.vars); };
    return { r: r, text: r.covers.map(show) };
  }

  /* ---------------- tt-calc ---------------- */
  function parseLines(text, varsHint) {
    var lines = U.srcText({ textContent: text });
    if (!lines.length) throw U.uerr("write one expression per line");
    var fns = lines.map(function (l, i) {
      var f = parseFunction(l, null);
      if (!/^[A-Za-z][A-Za-z0-9]*\s*(\([^)]*\))?\s*[=:]/.test(l)) f.name = lines.length > 1 ? "F" + (i + 1) : "F";
      return f;
    });
    var vars = varsHint;
    if (!vars) {
      var all = {};
      fns.forEach(function (f) { f.vars.forEach(function (v) { all[v] = 1; }); });
      vars = sortVars(Object.keys(all));
      var lists = fns.filter(function (f) { return !f.ast; });
      if (lists.length && lists.length === fns.length) vars = fns.reduce(function (a, f) { return f.vars.length > a.length ? f.vars : a; }, []);
    }
    return fns.map(function (f, i) { return parseFunction(lines[i], f.ast ? vars : (f.vars.length === vars.length ? vars : f.vars)); })
      .map(function (f, i) { f.name = fns[i].name; return f; });
  }
  function ttRun(text, out, host) {
    var show = (host.getAttribute("data-show") || "table canon equiv").split(/\s+/);
    var fns = parseLines(text, attrVars(host));
    var n = fns[0].n, vars = fns[0].vars;
    fns.forEach(function (f) { if (f.n !== n) throw U.uerr("all functions must use the same variables"); });
    var h = "";
    if (show.indexOf("table") >= 0) {
      if (n > 6) h += '<p class="w-note">Truth table hidden for more than 6 variables.</p>';
      else {
        h += '<div class="tbl-wrap"><table class="tbl tt dense"><thead><tr><th>#</th>' + vars.map(function (v) { return "<th>" + esc(v) + "</th>"; }).join("") +
          fns.map(function (f, i) { return '<th class="res" title="' + esc(f.src) + '">' + esc(f.name) + "</th>"; }).join("") + "</tr></thead><tbody>";
        for (var i = 0; i < Math.pow(2, n); i++) {
          h += '<tr><td class="muted">' + i + "</td>" + bin(i, n).split("").map(function (b) { return tvCell(+b); }).join("") +
            fns.map(function (f) { return tvCell(f.tv[i]).replace("<td", '<td style="border-left:2px solid var(--border-strong)"'); }).join("") + "</tr>";
        }
        h += "</tbody></table></div>";
      }
    }
    if (show.indexOf("canon") >= 0) {
      fns.forEach(function (f) {
        var s = sopSummary(f, "sop"), p = sopSummary(f, "pos");
        var rows = [
          ["Expression", fx(f.src)],
          ["Minterms", "Σm(" + listStr(f.ones) + ")" + (f.dcs.length ? " + d(" + f.dcs.join(", ") + ")" : "") + " · " + f.ones.length + " of " + Math.pow(2, n)],
          ["Maxterms", "ΠM(" + listStr(f.zeros) + ")" + (f.dcs.length ? " · D(" + f.dcs.join(", ") + ")" : "")]
        ];
        if (n <= 4 && !f.dcs.length) {
          rows.push(["Canonical SOP", fx(canonSOP(f.ones, vars))]);
          rows.push(["Canonical POS", fx(canonPOS(f.zeros, vars))]);
        }
        rows.push(["Minimal SOP", fx(s.text[0]) + (s.text.length > 1 ? ' <span class="muted">(' + s.text.length + " minimal forms)</span>" : "") +
          ' <span class="muted">· ' + s.r.cost[0] + " terms, " + s.r.cost[1] + " literals</span>"]);
        rows.push(["Minimal POS", fx(p.text[0]) + (p.text.length > 1 ? ' <span class="muted">(' + p.text.length + " minimal forms)</span>" : "") +
          ' <span class="muted">· ' + p.r.cost[0] + " terms, " + p.r.cost[1] + " literals</span>"]);
        h += sec("Function " + '<span class="nt">' + esc(f.name) + "</span>", U.table(null, rows));
      });
    }
    if (show.indexOf("dual") >= 0) {
      fns.forEach(function (f) {
        if (!f.ast) return;
        var d = dual(f.ast), c = complement(f.ast);
        var dtv = [], sd = true;
        for (var i = 0; i < Math.pow(2, n); i++) { dtv.push(evalAst(d, envOf(vars, i))); if (dtv[i] !== f.tv[i]) sd = false; }
        var dOnes = []; dtv.forEach(function (v, i) { if (v) dOnes.push(i); });
        h += sec("Dual and complement of " + '<span class="nt">' + esc(f.name) + "</span>", U.table(null, [
          ["Dual F<sup>d</sup> (swap + ↔ ·, 0 ↔ 1)", fx(toStr(d)) + ' <span class="muted">= Σm(' + listStr(dOnes) + ")</span>"],
          ["Complement F′ (dual + complemented literals)", fx(toStr(c)) + ' <span class="muted">= Σm(' + listStr(f.zeros) + ")</span>"],
          ["Self-dual (F<sup>d</sup> = F)?", sd ? '<span class="yes">yes</span>' : '<span class="no">no</span>']
        ]));
      });
    }
    if (show.indexOf("post") >= 0) {
      var rows = fns.map(function (f) {
        var p = post(f.tv, n);
        function yn(b) { return b ? '<span class="yes">✓</span>' : '<span class="no">✗</span>'; }
        return ['<span class="nt">' + esc(f.name) + "</span>", yn(p.t0), yn(p.t1), yn(p.selfDual), yn(p.monotone), yn(p.linear), fx(anfStr(f.tv, n, vars))];
      });
      h += sec("Post classes (a set is complete iff, for every class, some member is outside it)",
        U.table(["F", "T0 (0-preserving)", "T1 (1-preserving)", "self-dual", "monotone", "linear", "ANF (Reed–Muller)"], rows));
    }
    if (fns.length > 1 && show.indexOf("equiv") >= 0) {
      var head = [""].concat(fns.map(function (f) { return esc(f.name); }));
      var rows2 = fns.map(function (a) {
        return ['<b>' + esc(a.name) + "</b>"].concat(fns.map(function (b) {
          if (a === b) return '<span class="muted">—</span>';
          var eq = true, imp = true;
          for (var i = 0; i < a.tv.length; i++) { if (a.tv[i] !== b.tv[i]) eq = false; if (a.tv[i] === 1 && b.tv[i] === 0) imp = false; }
          return eq ? '<span class="yes">≡</span>' : imp ? "⇒ (implies)" : '<span class="no">≢</span>';
        }));
      });
      h += sec("Equivalence (row ⇒ column means: whenever the row is 1 the column is 1)", U.table(head, rows2));
    }
    out.innerHTML = h;
  }
  DL.register("tt-calc", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Truth table & canonical forms");
    U.editor(body, src, function (t, out) { ttRun(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });

  /* ---------------- K-map widget ---------------- */
  function kmapRun(text, out, host, state) {
    var fn;
    if (state.tv && state.src === text) {
      fn = state.fn; fn.tv = state.tv.slice();
      fn.ones = []; fn.dcs = []; fn.zeros = [];
      fn.tv.forEach(function (v, i) { (v === 1 ? fn.ones : v === 2 ? fn.dcs : fn.zeros).push(i); });
    } else {
      fn = parseFunction(text.split("\n").filter(function (l) { return l.trim() && l.trim().indexOf("//") !== 0; }).join(" "), attrVars(host));
      state.fn = fn; state.src = text; state.tv = null;
    }
    kmapLayout(fn.n);
    var form = host.getAttribute("data-form") || "sop";
    var show = (host.getAttribute("data-show") || "groups pis epis all").split(/\s+/);
    var clickable = host.getAttribute("data-static") !== "1";
    var h = "";
    (form === "both" ? ["sop", "pos"] : [form]).forEach(function (fm) {
      var r = minimize(fn.n, fn.ones, fn.dcs, fm), vars = fn.vars;
      var groups = r.best.map(function (p, i) { return { pat: p, cls: COLS[i % COLS.length] }; });
      var wordT = fm === "pos" ? "sum term" : "product term";
      var exprF = fm === "pos" ? function (c) { return posStr(c, vars); } : function (c) { return sopStr(c, vars); };
      var trm = fm === "pos" ? function (p) { var s = sumStr(p, vars); return "(" + s + ")"; } : function (p) { return termStr(p, vars); };
      h += '<div class="kmap-block">';
      if (form === "both") h += '<div class="kmap-cap">' + (fm === "sop" ? "SOP: group the 1s" : "POS: group the 0s") + "</div>";
      h += '<div class="kmap-fig">' + kmapSVG(fn, show.indexOf("groups") >= 0 ? groups : [], { clickable: clickable }) + "</div>";
      h += '<div class="kmap-legend">' + groups.map(function (g) {
        return '<span class="kchip ' + g.cls + '">' + esc(trm(g.pat)) + ' <small>' + (fm === "pos" ? "M" : "m") + "(" + patMinterms(g.pat).join(",") + ")</small></span>";
      }).join("") + "</div>";
      h += '<p class="kmap-ans">Minimal ' + fm.toUpperCase() + ": " + fx("F = " + exprF(r.best)) +
        ' <span class="muted">(' + r.cost[0] + " " + wordT + (r.cost[0] === 1 ? "" : "s") + ", " + r.cost[1] + " literals)</span></p>";
      if (show.indexOf("pis") >= 0) {
        var useful = r.useful, epiSet = {};
        r.epis.forEach(function (i) { epiSet[i] = 1; });
        var target = fm === "pos" ? "0-cells" : "1-cells";
        var rows = useful.map(function (p, i) {
          var mine = p.ms.filter(function (m) { return r.cov[m]; }), only = mine.filter(function (m) { return r.cov[m].length === 1; });
          return [esc(trm(p.pat)), '<span class="mono">' + p.pat + "</span>", p.ms.map(function (m) { return r.cov[m] ? String(m) : "<span class=\"muted\">" + m + "</span>"; }).join(", "),
            epiSet[i] ? '<span class="yes">essential</span> <small class="muted">(only cover of ' + only.join(", ") + ")</small>" : '<span class="muted">non-essential</span>'];
        });
        var dcOnly = r.pis.filter(function (p) { return !p.useful; });
        h += sec("Prime implicants: " + useful.length + " · essential: " + r.epis.length,
          U.table(["PI", "pattern", "cells (grey = don't care)", "status"], rows) +
          (dcOnly.length ? '<p class="w-note">' + dcOnly.length + " more prime implicant(s) cover only don't-care cells (" + dcOnly.map(function (p) { return esc(trm(p.pat)); }).join(", ") + ") and are never used, so they are not counted.</p>" : "") +
          '<p class="w-note">Covering the ' + target + ": essential PIs first, then the cheapest choice for the cells left.</p>");
      }
      if (show.indexOf("all") >= 0 && r.covers.length > 1) {
        h += sec(r.covers.length + " minimal " + fm.toUpperCase() + " forms (same cost)", "<ol>" + r.covers.map(function (c) { return "<li>" + fx("F = " + exprF(c)) + "</li>"; }).join("") + "</ol>");
      } else if (show.indexOf("all") >= 0) h += '<p class="w-note">The minimal ' + fm.toUpperCase() + " form is unique.</p>";
      if (show.indexOf("hazard") >= 0 && fm === "sop") {
        var hz = hazards(fn.n, fn.ones, r.best, r.pis);
        if (!hz.list.length) h += sec("Static-1 hazards", "<p>None: every pair of adjacent 1-cells shares a product term of the minimal cover.</p>");
        else h += sec("Static-1 hazards: " + hz.list.length, "<ul>" + hz.list.map(function (z) {
          return "<li>cells " + z.a + " ↔ " + z.b + " (only " + esc(fn.vars[z.bit]) + " changes) are in different groups → glitch possible; cover them with " + fx(termStr(z.fix, fn.vars)) + "</li>";
        }).join("") + "</ul><p>Hazard-free SOP: " + fx("F = " + sopStr(r.best.concat(hz.fixes.filter(function (p) { return r.best.indexOf(p) < 0; })), fn.vars)) + "</p>");
      }
      h += "</div>";
    });
    if (clickable) h += '<p class="w-note">Click a cell to cycle 0 → 1 → X (don\'t care) → 0; the groups and answer update.</p>';
    out.innerHTML = h;
    if (clickable) out.querySelectorAll("rect.kcell").forEach(function (rc) {
      rc.addEventListener("click", function () {
        var m = +rc.getAttribute("data-m");
        state.tv = state.tv || fn.tv.slice();
        state.tv[m] = state.tv[m] === 0 ? 1 : state.tv[m] === 1 ? 2 : 0;
        state.rerun();
      });
    });
  }
  DL.register("kmap", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Karnaugh map");
    var state = {};
    var ed = U.editor(body, src, function (t, out) { kmapRun(t, out, host, state); }, { static: host.getAttribute("data-edit") === "0" });
    state.rerun = function () { ed.rerun(); };
    if (ed.ta) ed.ta.addEventListener("input", function () { state.tv = null; });
  });

  /* ---------------- QM widget ---------------- */
  function qmRun(text, out, host) {
    var fn = parseFunction(text.split("\n").filter(function (l) { return l.trim() && l.trim().indexOf("//") !== 0; }).join(" "), attrVars(host));
    if (fn.n > 8) throw U.uerr("the step-by-step tables are limited to 8 variables");
    var r = minimize(fn.n, fn.ones, fn.dcs, "sop"), vars = fn.vars, isD = {};
    fn.dcs.forEach(function (m) { isD[m] = 1; });
    var h = '<p>Variables (MSB first): <b>' + esc(vars.join(", ")) + "</b> · minterms " + listStr(fn.ones) + (fn.dcs.length ? " · don't-cares " + fn.dcs.join(", ") : "") + "</p>";
    var stepNames = ["Step 1 · group minterms (and don't-cares) by the number of 1s"];
    r.qm.columns.forEach(function (col, ci) {
      var title = ci === 0 ? stepNames[0] : "Combination round " + ci + " · terms of size " + Math.pow(2, ci) + " (pairs differing in exactly one bit, dashes aligned)";
      var rows = [], last = null;
      col.forEach(function (x) {
        rows.push([x.ones !== last ? "<b>" + x.ones + "</b>" : "", x.ms.map(function (m) { return isD[m] ? "<i>d" + m + "</i>" : m; }).join(", "),
          '<span class="mono">' + x.pat + "</span>", x.checked ? '<span class="yes">✓</span>' : '<span class="c5 bold">PI</span>']);
        last = x.ones;
      });
      h += sec(title, U.table(["#1s", "terms", "pattern", ""], rows));
    });
    var useful = r.useful, names = useful.map(function (_, i) { return "P" + (i + 1); }), epiSet = {};
    r.epis.forEach(function (i) { epiSet[i] = 1; });
    var plist = useful.map(function (p, i) { return [names[i], '<span class="mono">' + p.pat + "</span>", fx(termStr(p.pat, vars)), p.ms.join(", "), lits(p.pat)]; });
    h += sec("Prime implicants (unchecked terms): " + useful.length + (r.pis.length > useful.length ? " (+" + (r.pis.length - useful.length) + " covering only don't-cares, dropped)" : ""),
      U.table(["", "pattern", "term", "covers", "literals"], plist));
    var head = ["PI"].concat(fn.ones.map(function (m) { return String(m); }));
    var chart = useful.map(function (p, i) {
      return [(epiSet[i] ? "★ " : "") + names[i] + " " + esc(termStr(p.pat, vars))].concat(fn.ones.map(function (m) {
        var c = p.ms.indexOf(m) >= 0;
        return c ? (r.cov[m].length === 1 ? '<b class="c5">⊗</b>' : "×") : "";
      }));
    });
    h += sec("Step 3 · prime implicant chart (columns: minterms only; ⊗ = only cover → essential ★)", U.table(head, chart));
    var covered = {};
    r.epis.forEach(function (i) { useful[i].ms.forEach(function (m) { covered[m] = 1; }); });
    var rest = fn.ones.filter(function (m) { return !covered[m]; });
    var stepsTxt = "<p>Essential PIs: " + (r.epis.length ? r.epis.map(function (i) { return names[i] + " = " + esc(termStr(useful[i].pat, vars)); }).join(", ") : "none") + ".</p>";
    if (!rest.length) stepsTxt += "<p>The essential PIs cover every minterm: the minimal cover is unique.</p>";
    else {
      stepsTxt += "<p>Minterms left after the EPIs: " + rest.join(", ") + ".</p>";
      var clauses = rest.map(function (m) { return "(" + r.cov[m].filter(function (i) { return !epiSet[i]; }).map(function (i) { return names[i]; }).join(" + ") + ")"; });
      stepsTxt += "<p>Petrick's method: cover condition " + fx(clauses.join("")) + " → multiply out, absorb, keep the cheapest products.</p>";
    }
    stepsTxt += "<p>Minimal cover" + (r.covers.length > 1 ? "s (" + r.covers.length + ")" : "") + ":</p><ol>" + r.coverIdx.map(function (c) {
      return "<li>" + c.map(function (i) { return names[i]; }).join(" + ") + " → " + fx("F = " + sopStr(c.map(function (i) { return useful[i].pat; }), vars)) + "</li>";
    }).join("") + "</ol><p class=\"muted\">Cost of each: " + r.cost[0] + " terms, " + r.cost[1] + " literals.</p>";
    h += sec("Steps 4–5 · select the cover", stepsTxt);
    out.innerHTML = h;
  }
  DL.register("qm-sim", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Tabular (Quine–McCluskey) method");
    U.editor(body, src, function (t, out) { qmRun(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });

  /* ---------------- validators (tools/check_widgets.js) ---------------- */
  function vwrap(fn) { return function (text, attrs) { try { fn(text, attrs || {}); return []; } catch (e) { return [e.message]; } }; }
  function vVars(attrs) { return attrs["data-vars"] ? U.toks(attrs["data-vars"]) : null; }
  DL.validate["tt-calc"] = vwrap(function (text, a) {
    var fns = parseLines(text, vVars(a));
    fns.forEach(function (f) { if (f.n !== fns[0].n) throw new Error("functions use different variables"); });
  });
  DL.validate.kmap = vwrap(function (text, a) {
    var f = parseFunction(U.srcText({ textContent: text }).join(" "), vVars(a));
    kmapLayout(f.n);
  });
  DL.validate["qm-sim"] = vwrap(function (text, a) {
    var f = parseFunction(U.srcText({ textContent: text }).join(" "), vVars(a));
    if (f.n > 8) throw new Error("more than 8 variables");
  });

  DL.eng.bool = {
    lex: lex, parseExpr: parseExpr, evalAst: evalAst, astVars: astVars, sortVars: sortVars, toStr: toStr, dual: dual, complement: complement,
    parseFunction: parseFunction, envOf: envOf, bin: bin, popc: popc, defaultNames: defaultNames,
    qm: qm, minimize: minimize, matches: matches, patMinterms: patMinterms, lits: lits,
    termStr: termStr, sumStr: sumStr, sopStr: sopStr, posStr: posStr, canonSOP: canonSOP, canonPOS: canonPOS,
    hazards: hazards, post: post, anf: anf, anfStr: anfStr, kmapSVG: kmapSVG, kmapLayout: kmapLayout,
    /* convenience: minimal SOP string of a function given by minterms */
    minSOP: function (vars, ones, dcs) { return sopStr(minimize(vars.length, ones, dcs || [], "sop").best, vars); },
    minPOS: function (vars, ones, dcs) { return posStr(minimize(vars.length, ones, dcs || [], "pos").best, vars); }
  };
})();
