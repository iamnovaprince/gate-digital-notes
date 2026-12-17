/* =====================================================================
   GATE CSE · Digital Logic — number representation engine
   ---------------------------------------------------------------------
   All arithmetic is exact: BigInt integers and BigInt rationals {n, d}.
   DL.eng.num  (pure functions, Node-testable)
     Q(n, d) · qAdd qSub qMul qDiv qNeg qCmp qAbs qFloor qPow2 qStr qDec qSci
     parseDecimal(str) → rational (exact; "0.1", "-13.625", "1e-40", "3/7")
     parseLiteral(digits, base) · toBase(q, base, maxFrac) → {str, int, frac, rep, intSteps, fracSteps}
     convert(srcDigits, fromBase, toBase) · solveRadix(eqText) → {valid:[r…], min, identity}
     bcd/2421/excess-3 · gray(bin) · grayToBin(g) · parity(bits) · hammingEncode(data, odd) ·
     hammingCheck(code, odd) · hammingDist(a, b)
     signed: interpret(pattern, n) · encodeAll(x, n) · ranges(n) · addSub(a, b, op, n) · ones'Add · sext
     booth(M, Q, n) · bitPair(Q, n) · fixedEncode(v, m, f, signed) · fixedDecode(bits, m, f, signed)
     fmt(name | {E, F, bias, hidden, norm, special}) · fpEncode(q, fmt) · fpDecode(pattern, fmt) ·
     fpExtremes(fmt) · fpArith(a, op, b, fmt)
   Widgets: .base-conv .code-conv .signed-calc .booth-sim .fixed-calc .ieee-calc .fp-arith
   ===================================================================== */
(function () {
  "use strict";
  var DL = window.DL, U = DL.util, esc = U.esc;
  function uerr(m) { return U.uerr(m); }

  /* ================= exact rationals ================= */
  function babs(a) { return a < 0n ? -a : a; }
  function bgcd(a, b) { a = babs(a); b = babs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function Q(n, d) {
    n = BigInt(n); d = d === undefined ? 1n : BigInt(d);
    if (d === 0n) throw uerr("division by zero");
    if (d < 0n) { n = -n; d = -d; }
    var g = bgcd(n, d); if (g > 1n) { n /= g; d /= g; }
    return { n: n, d: d };
  }
  function qAdd(a, b) { return Q(a.n * b.d + b.n * a.d, a.d * b.d); }
  function qSub(a, b) { return Q(a.n * b.d - b.n * a.d, a.d * b.d); }
  function qMul(a, b) { return Q(a.n * b.n, a.d * b.d); }
  function qDiv(a, b) { if (b.n === 0n) throw uerr("division by zero"); return Q(a.n * b.d, a.d * b.n); }
  function qNeg(a) { return { n: -a.n, d: a.d }; }
  function qAbs(a) { return { n: babs(a.n), d: a.d }; }
  function qCmp(a, b) { var x = a.n * b.d, y = b.n * a.d; return x < y ? -1 : x > y ? 1 : 0; }
  function fdiv(n, d) { var q = n / d; if (n % d !== 0n && (n < 0n) !== (d < 0n)) q -= 1n; return q; }
  function qFloor(a) { return fdiv(a.n, a.d); }
  function qPow2(k) { k = Number(k); return k >= 0 ? Q(1n << BigInt(k)) : Q(1n, 1n << BigInt(-k)); }
  function qPow(a, k) { var r = Q(1); for (var i = 0; i < k; i++) r = qMul(r, a); return r; }
  function qInt(a) { return a.d === 1n; }
  function bitlen(n) { return n === 0n ? 0 : babs(n).toString(2).length; }
  function flog2(a) { // floor(log2 a), a > 0
    var L = bitlen(a.n) - bitlen(a.d);
    if (qCmp(a, qPow2(L)) < 0) L--;
    return L;
  }
  function qStr(a) { return a.d === 1n ? a.n.toString() : a.n.toString() + "/" + a.d.toString(); }
  /* decimal string, exact when it terminates within maxFrac digits, else cut with "…" */
  function qDec(a, maxFrac) {
    maxFrac = maxFrac == null ? 40 : maxFrac;
    var neg = a.n < 0n, n = babs(a.n), d = a.d, ip = n / d, r = n % d, s = ip.toString();
    if (r) {
      s += ".";
      for (var i = 0; i < maxFrac && r; i++) { r *= 10n; s += (r / d).toString(); r %= d; }
      if (r) s += "…";
    }
    return (neg ? "-" : "") + s;
  }
  function pow10(k) { return 10n ** BigInt(k); }
  /* scientific with sig significant digits (round half up): "1.17549435e-38" */
  function qSci(a, sig) {
    sig = sig || 9;
    if (a.n === 0n) return "0";
    var neg = a.n < 0n, x = qAbs(a);
    var E = x.n.toString().length - x.d.toString().length;
    var p10 = function (k) { return k >= 0 ? Q(pow10(k)) : Q(1n, pow10(-k)); };
    if (qCmp(x, p10(E)) < 0) E--;
    var scaled = qMul(x, p10(sig - 1 - E));
    var dig = qFloor(qAdd(scaled, Q(1n, 2n)));
    if (dig >= pow10(sig)) { dig /= 10n; E++; }
    var ds = dig.toString(), m = ds[0] + (sig > 1 ? "." + ds.slice(1) : "");
    m = m.replace(/\.?0+$/, "");
    return (neg ? "-" : "") + m + (E ? "e" + E : "");
  }
  function sciHtml(a, sig) {
    var s = qSci(a, sig), m = /^(-?[\d.]+)e(-?\d+)$/.exec(s);
    return m ? m[1] + " × 10<sup>" + m[2].replace("-", "−") + "</sup>" : s;
  }
  /* exact decimal when short, otherwise ≈ scientific */
  function niceDec(a) {
    var s = qDec(a, 90);
    if (s.indexOf("…") < 0 && s.length <= 80) return minus(s);
    return "≈ " + sciHtml(a, 10);
  }
  function parseDecimal(str) {
    var s = String(str).trim().replace(/[_\s]/g, "").replace(/^\+/, "").replace(/−/g, "-");
    var f = /^(-?\d+)\/(\d+)$/.exec(s);
    if (f) return Q(BigInt(f[1]), BigInt(f[2]));
    var m = /^(-)?(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s);
    if (!m || !((m[2] || "") + (m[3] || "")).length) throw uerr("not a decimal number: '" + str + "'");
    var digits = (m[2] || "") + (m[3] || ""), scale = (m[3] || "").length - (m[4] ? +m[4] : 0);
    var n = BigInt(digits || "0");
    var q = scale >= 0 ? Q(n, pow10(scale)) : Q(n * pow10(-scale));
    return m[1] ? qNeg(q) : q;
  }

  /* ================= bases ================= */
  var DIG = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  function digVal(c) { var v = DIG.indexOf(String(c).toUpperCase()); if (v < 0) throw uerr("bad digit '" + c + "'"); return v; }
  function parseLiteral(str, base) {
    var s = String(str).trim(), neg = false;
    if (s[0] === "-") { neg = true; s = s.slice(1); }
    if (!/^[0-9A-Za-z]*(\.[0-9A-Za-z]*)?$/.test(s) || !s.replace(".", "").length) throw uerr("bad numeral '" + str + "'");
    var parts = s.split("."), B = BigInt(base), n = 0n;
    var all = parts[0] + (parts[1] || "");
    for (var i = 0; i < all.length; i++) {
      var v = digVal(all[i]);
      if (v >= base) throw uerr("digit '" + all[i] + "' is not allowed in base " + base);
      n = n * B + BigInt(v);
    }
    var q = Q(n, B ** BigInt((parts[1] || "").length));
    return neg ? qNeg(q) : q;
  }
  /* q ≥ 0 → digits in base; fraction cut at maxFrac or repeating block detected */
  function toBase(q, base, maxFrac) {
    maxFrac = maxFrac == null ? 24 : maxFrac;
    var neg = q.n < 0n, a = qAbs(q), B = BigInt(base);
    var ip = a.n / a.d, fr = Q(a.n % a.d, a.d);
    var intSteps = [], x = ip, intDigits = "";
    if (x === 0n) intDigits = "0";
    while (x > 0n) { var qq = x / B, r = x % B; intSteps.push({ n: x, q: qq, r: Number(r) }); intDigits = DIG[Number(r)] + intDigits; x = qq; }
    var fracSteps = [], fracDigits = "", rep = -1, seen = {}, D = fr.d, p = fr.n, cut = false;
    while (p !== 0n) {
      var key = p.toString();
      if (seen[key] != null) { rep = seen[key]; break; }
      if (fracDigits.length >= maxFrac) { cut = true; break; }
      seen[key] = fracDigits.length;
      var prod = p * B, dg = prod / D, rest = prod % D;
      fracSteps.push({ x: Q(p, D), prod: Q(prod, D), digit: Number(dg), rest: Q(rest, D) });
      fracDigits += DIG[Number(dg)];
      p = rest;
    }
    var str = intDigits;
    if (fracDigits.length) str += "." + (rep >= 0 ? fracDigits.slice(0, rep) + "(" + fracDigits.slice(rep) + ")" : fracDigits + (cut ? "…" : ""));
    return { str: (neg ? "-" : "") + str, int: intDigits, frac: fracDigits, rep: rep, cut: cut, intSteps: intSteps, fracSteps: fracSteps, neg: neg };
  }
  function convert(src, from, to, maxFrac) { var q = parseLiteral(src, from); return toBase(q, to, maxFrac).str; }
  var LOG2 = { 2: 1, 4: 2, 8: 3, 16: 4, 32: 5 };
  /* grouping route between power-of-two bases */
  function groupRoute(src, from, to) {
    var kf = LOG2[from], kt = LOG2[to];
    if (!kf || !kt) return null;
    var s = String(src).replace(/^-/, ""), parts = s.split("."), ip = parts[0], fp = parts[1] || "";
    function toBits(ds) { return ds.split("").map(function (c) { var b = digVal(c).toString(2); while (b.length < kf) b = "0" + b; return b; }); }
    var ib = toBits(ip), fb = toBits(fp);
    var bitsI = ib.join("").replace(/^0+(?=.)/, ""), bitsF = fb.join("").replace(/0+$/, "");
    var gi = [], gf = [], t = bitsI;
    while (t.length % kt) t = "0" + t;
    for (var i = 0; i < t.length; i += kt) gi.push(t.slice(i, i + kt));
    var u = bitsF; while (u.length % kt) u += "0";
    for (i = 0; i < u.length; i += kt) gf.push(u.slice(i, i + kt));
    var out = gi.map(function (g) { return DIG[parseInt(g, 2)]; }).join("").replace(/^0+(?=.)/, "") + (gf.length ? "." + gf.map(function (g) { return DIG[parseInt(g, 2)]; }).join("") : "");
    return { srcGroups: ib, srcFrac: fb, gi: gi, gf: gf, result: out, kf: kf, kt: kt };
  }

  /* ---------- unknown-radix solver ---------- */
  function bsqrt(n) { if (n < 0n) return null; if (n < 2n) return n; var x = BigInt(Math.floor(Math.sqrt(Number(n)))); while (x * x > n) x--; while ((x + 1n) * (x + 1n) <= n) x++; return x; }
  function lexEq(src) {
    var s = String(src), t = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "(") {
        var m = /^\(\s*([0-9A-Za-z.]+)\s*\)\s*([0-9]+|[a-z])(?![0-9A-Za-z])/.exec(s.slice(i));
        if (m) { t.push({ k: "lit", ds: m[1], b: /^\d+$/.test(m[2]) ? +m[2] : m[2] }); i += m[0].length; continue; }
        t.push({ k: "op", v: "(" }); i++; continue;
      }
      if (/[0-9]/.test(c)) { var j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; t.push({ k: "lit", ds: s.slice(i, j), b: 10 }); i = j; continue; }
      if (s.slice(i, i + 4) === "sqrt") { t.push({ k: "op", v: "sqrt" }); i += 4; continue; }
      if (c === "√") { t.push({ k: "op", v: "sqrt" }); i++; continue; }
      if ("+-*/^)=×".indexOf(c) >= 0) { t.push({ k: "op", v: c === "×" ? "*" : c }); i++; continue; }
      if (/[a-z]/.test(c)) { t.push({ k: "var", v: c }); i++; continue; }
      throw uerr("unexpected '" + c + "' in the equation");
    }
    return t;
  }
  function parseEqSide(t) {
    var p = 0;
    function isOp(v) { return t[p] && t[p].k === "op" && t[p].v === v; }
    function add() { var a = mul(); while (isOp("+") || isOp("-")) { var o = t[p++].v, b = mul(); a = { o: o, a: a, b: b }; } return a; }
    function mul() { var a = un(); while (isOp("*") || isOp("/")) { var o = t[p++].v, b = un(); a = { o: o, a: a, b: b }; } return a; }
    function un() { if (isOp("-")) { p++; return { o: "neg", a: un() }; } return pow(); }
    function pow() { var a = atom(); if (isOp("^")) { p++; return { o: "^", a: a, b: un() }; } return a; }
    function atom() {
      var x = t[p];
      if (!x) throw uerr("unexpected end of equation");
      if (x.k === "lit") { p++; return { lit: x }; }
      if (x.k === "var") { p++; return { v: x.v }; }
      if (isOp("sqrt")) { p++; return { o: "sqrt", a: atom() }; }
      if (isOp("(")) { p++; var a = add(); if (!isOp(")")) throw uerr("missing ')'"); p++; return a; }
      throw uerr("unexpected '" + x.v + "'");
    }
    var e = add();
    if (p < t.length) throw uerr("unexpected '" + t[p].v + "'");
    return e;
  }
  function evalEq(e, r) {
    if (e.lit) { var b = typeof e.lit.b === "number" ? e.lit.b : r; return parseLiteral(e.lit.ds, b); }
    if (e.v) return Q(BigInt(r));
    switch (e.o) {
      case "+": return qAdd(evalEq(e.a, r), evalEq(e.b, r));
      case "-": return qSub(evalEq(e.a, r), evalEq(e.b, r));
      case "*": return qMul(evalEq(e.a, r), evalEq(e.b, r));
      case "/": return qDiv(evalEq(e.a, r), evalEq(e.b, r));
      case "neg": return qNeg(evalEq(e.a, r));
      case "^": var k = evalEq(e.b, r); if (!qInt(k) || k.n < 0n || k.n > 64n) throw uerr("exponent must be a small non-negative integer"); return qPow(evalEq(e.a, r), Number(k.n));
      case "sqrt": var x = evalEq(e.a, r), sn = bsqrt(x.n), sd = bsqrt(x.d);
        if (sn === null || sn * sn !== x.n || sd * sd !== x.d) return null;
        return Q(sn, sd);
    }
  }
  function litsOf(e, acc) {
    if (e.lit) acc.push(e.lit); else { if (e.a) litsOf(e.a, acc); if (e.b) litsOf(e.b, acc); }
    return acc;
  }
  function solveRadix(text) {
    var s = String(text).replace(/^\s*find\s+[a-z]\s*:\s*/, "");
    var sides = s.split("=");
    if (sides.length !== 2) throw uerr("write one equation with a single '='");
    var L = parseEqSide(lexEq(sides[0])), R = parseEqSide(lexEq(sides[1]));
    var lits = litsOf(L, []).concat(litsOf(R, [])), minR = 2, hasVar = false;
    lits.forEach(function (l) {
      var mx = 0; l.ds.replace(".", "").split("").forEach(function (c) { var v = digVal(c); if (v > mx) mx = v; });
      if (typeof l.b === "number") { if (mx >= l.b) throw uerr("(" + l.ds + ")" + l.b + " has a digit too large for base " + l.b); }
      else { hasVar = true; if (mx + 1 > minR) minR = mx + 1; }
    });
    if (!hasVar) throw uerr("no literal uses the unknown base, e.g. (121)r");
    var valid = [], rows = [];
    for (var r = minR; r <= 36; r++) {
      var a = evalEq(L, r), b = evalEq(R, r);
      var ok = a && b && qCmp(a, b) === 0;
      rows.push({ r: r, l: a, rr: b, ok: !!ok });
      if (ok) valid.push(r);
    }
    return { valid: valid, min: minR, identity: valid.length === 37 - minR, rows: rows };
  }

  /* ================= codes ================= */
  var C2421 = ["0000", "0001", "0010", "0011", "0100", "1011", "1100", "1101", "1110", "1111"];
  function pad(s, n) { s = String(s); while (s.length < n) s = "0" + s; return s; }
  function bcd(dec) { return String(dec).split("").map(function (c) { return pad((+c).toString(2), 4); }); }
  function code2421(dec) { return String(dec).split("").map(function (c) { return C2421[+c]; }); }
  function excess3(dec) { return String(dec).split("").map(function (c) { return pad((+c + 3).toString(2), 4); }); }
  function gray(b) { var g = b[0]; for (var i = 1; i < b.length; i++) g += (+b[i - 1] ^ +b[i]); return g; }
  function grayToBin(g) { var b = g[0]; for (var i = 1; i < g.length; i++) b += (+b[i - 1] ^ +g[i]); return b; }
  function parity(bits) { var c = bits.split("").filter(function (x) { return x === "1"; }).length; return { ones: c, even: c % 2, odd: 1 - c % 2 }; }
  function isPow2(i) { return (i & (i - 1)) === 0; }
  function hammingEncode(data, odd) {
    var m = data.length, p = 0;
    while ((1 << p) < m + p + 1) p++;
    var n = m + p, code = new Array(n + 1), j = 0, cover = {};
    for (var i = 1; i <= n; i++) if (!isPow2(i)) code[i] = +data[j++];
    for (var k = 0; k < p; k++) {
      var pos = 1 << k, x = 0, cov = [];
      for (i = 1; i <= n; i++) if ((i & pos) && i !== pos) { x ^= code[i]; cov.push(i); }
      code[pos] = odd ? 1 - x : x;
      cover[pos] = cov;
    }
    return { m: m, p: p, n: n, code: code.slice(1).join(""), cover: cover };
  }
  function hammingCheck(word, odd) {
    var n = word.length, bits = [null].concat(word.split("").map(Number)), syn = 0, checks = [];
    for (var pos = 1; pos <= n; pos <<= 1) {
      var x = 0, cov = [];
      for (var i = 1; i <= n; i++) if (i & pos) { x ^= bits[i]; cov.push(i); }
      var bad = odd ? x === 0 : x === 1;
      checks.push({ pos: pos, cov: cov, parity: x, bad: bad });
      if (bad) syn |= pos;
    }
    var fixed = word;
    if (syn && syn <= n) fixed = word.slice(0, syn - 1) + (word[syn - 1] === "1" ? "0" : "1") + word.slice(syn);
    var data = ""; for (i = 1; i <= n; i++) if (!isPow2(i)) data += fixed[i - 1];
    return { syndrome: syn, checks: checks, corrected: fixed, data: data, outOfRange: syn > n };
  }
  function hammingDist(a, b) {
    if (a.length !== b.length) throw uerr("words must have the same length");
    var pos = []; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) pos.push(i + 1);
    return { d: pos.length, pos: pos };
  }

  /* ================= signed integers ================= */
  function patternOf(s) {
    s = String(s).trim().replace(/_/g, "");
    var m;
    if ((m = /^0b([01]+)$/i.exec(s))) return { bits: m[1] };
    if ((m = /^0x([0-9a-f]+)$/i.exec(s))) return { bits: m[1].split("").map(function (c) { return pad(parseInt(c, 16).toString(2), 4); }).join("") };
    return null;
  }
  function interpret(bits) {
    var n = bits.length, p = BigInt("0b" + bits), N = 1n << BigInt(n), msb = bits[0] === "1", mag = BigInt("0b" + (bits.slice(1) || "0"));
    var K = 1n << BigInt(n - 1);
    var inv = (N - 1n) ^ p;
    return { n: n, unsigned: p, sm: msb ? -mag : mag, ones: msb ? -inv : p, twos: msb ? p - N : p, excess: p - K, K: K, smNegZero: msb && mag === 0n, onesNegZero: msb && inv === 0n };
  }
  function ranges(n) {
    var N = 1n << BigInt(n), H = 1n << BigInt(n - 1);
    return { unsigned: [0n, N - 1n], sm: [-(H - 1n), H - 1n], ones: [-(H - 1n), H - 1n], twos: [-H, H - 1n], excess: [-H, H - 1n] };
  }
  function bstr(x, n) { return pad((x & ((1n << BigInt(n)) - 1n)).toString(2), n); }
  function encodeAll(x, n) {
    x = BigInt(x);
    var R = ranges(n), N = 1n << BigInt(n), H = 1n << BigInt(n - 1), out = {};
    out.unsigned = x >= R.unsigned[0] && x <= R.unsigned[1] ? bstr(x, n) : null;
    out.sm = x >= R.sm[0] && x <= R.sm[1] ? (x < 0n ? "1" + bstr(-x, n - 1) : "0" + bstr(x, n - 1)) : null;
    out.ones = x >= R.ones[0] && x <= R.ones[1] ? (x < 0n ? bstr((N - 1n) ^ (-x), n) : bstr(x, n)) : null;
    out.twos = x >= R.twos[0] && x <= R.twos[1] ? bstr(((x % N) + N) % N, n) : null;
    out.excess = x >= R.excess[0] && x <= R.excess[1] ? bstr(x + H, n) : null;
    return out;
  }
  function addBits(a, b, cin) { // MSB-first strings of equal length
    var n = a.length, c = [cin], s = "";
    for (var i = n - 1, k = 0; i >= 0; i--, k++) {
      var x = +a[i], y = +b[i], ci = c[k];
      s = ((x ^ y ^ ci)) + s;
      c.push((x & y) | (x & ci) | (y & ci));
    }
    return { sum: s, carries: c }; // carries[k] = carry INTO bit k (LSB = 0), carries[n] = carry out
  }
  function invBits(b) { return b.split("").map(function (c) { return c === "1" ? "0" : "1"; }).join(""); }
  function operand(s, n) {
    var p = patternOf(s);
    if (p) {
      if (p.bits.length !== n) throw uerr("pattern " + s + " must have exactly " + n + " bits");
      return { bits: p.bits, val: interpret(p.bits).twos, pattern: true };
    }
    var q = parseDecimal(s);
    if (!qInt(q)) throw uerr("operands must be integers");
    var e = encodeAll(q.n, n);
    if (!e.twos) throw uerr(q.n + " is outside the " + n + "-bit 2's complement range");
    return { bits: e.twos, val: q.n, pattern: false };
  }
  function addSub(as, bs, op, n) {
    var A = operand(as, n), B = operand(bs, n), sub = op === "-";
    var Bx = sub ? invBits(B.bits) : B.bits, r = addBits(A.bits, Bx, sub ? 1 : 0);
    var C = r.carries[n], Cm = r.carries[n - 1], V = C ^ Cm, N = +r.sum[0], Z = /^0+$/.test(r.sum) ? 1 : 0;
    var res = interpret(r.sum).twos, trueV = sub ? A.val - B.val : A.val + B.val;
    return { A: A, B: B, Bx: Bx, op: op, sum: r.sum, carries: r.carries, C: C, Cm: Cm, V: V, N: N, Z: Z, result: res, exact: trueV, overflow: V === 1,
      unsignedOverflow: sub ? C === 0 : C === 1 };
  }
  function onesAdd(as, bs, op, n) {
    function enc(s) {
      var p = patternOf(s);
      if (p) { if (p.bits.length !== n) throw uerr("pattern must have " + n + " bits"); return { bits: p.bits, val: interpret(p.bits).ones }; }
      var q = parseDecimal(s), e = encodeAll(q.n, n);
      if (!e.ones) throw uerr(qStr(q) + " is outside the " + n + "-bit 1's complement range");
      return { bits: e.ones, val: q.n };
    }
    var A = enc(as), B = enc(bs), Bx = op === "-" ? invBits(B.bits) : B.bits;
    var r1 = addBits(A.bits, Bx, 0), cout = r1.carries[n], fin = r1.sum;
    if (cout) fin = addBits(r1.sum, pad("1", n), 0).sum;
    var sa = A.bits[0], sb = Bx[0], ov = sa === sb && fin[0] !== sa;
    return { A: A, B: B, Bx: Bx, raw: r1.sum, carry: cout, result: fin, value: interpret(fin).ones, overflow: ov, exact: op === "-" ? A.val - B.val : A.val + B.val };
  }
  function sext(bits, n) {
    if (n < bits.length) throw uerr("cannot sign-extend to fewer bits");
    var s = bits; while (s.length < n) s = bits[0] + s;
    return s;
  }

  /* ================= Booth ================= */
  function bitsNeeded(x) { x = BigInt(x); var n = 1; while (!(x >= -(1n << BigInt(n - 1)) && x <= (1n << BigInt(n - 1)) - 1n)) n++; return n; }
  function booth(M, Qv, n) {
    M = BigInt(M); Qv = BigInt(Qv);
    n = n || Math.max(bitsNeeded(M), bitsNeeded(Qv));
    var N = 1n << BigInt(n), mask = N - 1n, H = 1n << BigInt(n - 1);
    if (M < -H || M > H - 1n || Qv < -H || Qv > H - 1n) throw uerr("operands do not fit in " + n + " bits");
    var Mb = ((M % N) + N) % N, nMb = ((-M % N) + N) % N;
    var A = 0n, q = ((Qv % N) + N) % N, q1 = 0, rows = [], adds = 0, subs = 0;
    rows.push({ step: 0, pair: "", action: "initialise", A: bstr(A, n), Q: bstr(q, n), q1: q1 });
    for (var i = 1; i <= n; i++) {
      var q0 = Number(q & 1n), pair = "" + q0 + q1, act = "no operation";
      if (pair === "10") { A = (A + nMb) & mask; act = "A ← A − M"; subs++; }
      else if (pair === "01") { A = (A + Mb) & mask; act = "A ← A + M"; adds++; }
      var Aact = bstr(A, n);
      q1 = q0;
      q = (q >> 1n) | ((A & 1n) << BigInt(n - 1));
      A = (A >> 1n) | (A & H);
      rows.push({ step: i, pair: pair, action: act, Aact: Aact, A: bstr(A, n), Q: bstr(q, n), q1: q1 });
    }
    var prodBits = bstr(A, n) + bstr(q, n), P = BigInt("0b" + prodBits);
    if (prodBits[0] === "1") P -= 1n << BigInt(2 * n);
    var qb = bstr(((Qv % N) + N) % N, n), rec = [];
    for (var k = n - 1; k >= 0; k--) { var qi = +qb[n - 1 - k], qm1 = k === 0 ? 0 : +qb[n - k]; rec.push(qm1 - qi); }
    return { n: n, rows: rows, product: P, productBits: prodBits, ok: P === M * Qv, adds: adds, subs: subs, recoded: rec, warn: M === -H ? "M = −2^(n−1): −M does not fit in n bits; A − M can overflow — use n + 1 bits" : "" , Mbits: bstr(Mb, n), Qbits: qb };
  }
  function bitPair(Qv, n) {
    Qv = BigInt(Qv); n = n || bitsNeeded(Qv); if (n % 2) n++;
    var N = 1n << BigInt(n), qb = bstr(((Qv % N) + N) % N, n), groups = [];
    for (var i = 0; i < n; i += 2) {
      var b1 = +qb[n - 1 - (i + 1)], b0 = +qb[n - 1 - i], bm = i === 0 ? 0 : +qb[n - i];
      groups.push({ i: i, bits: "" + b1 + b0 + bm, digit: -2 * b1 + b0 + bm });
    }
    var sum = groups.reduce(function (s, g) { return s + BigInt(g.digit) * (4n ** BigInt(g.i / 2)); }, 0n);
    return { n: n, bits: qb, groups: groups, check: sum === Qv };
  }

  /* ================= fixed point ================= */
  function roundHalfEven(q) {
    var f = qFloor(q), r = qSub(q, Q(f)), c = qCmp(r, Q(1n, 2n));
    if (c > 0 || (c === 0 && (f & 1n))) return f + 1n;
    return f;
  }
  function fixedRange(m, f, signed) {
    var tot = m + f, den = 1n << BigInt(f);
    var lo = signed ? -(1n << BigInt(tot - 1)) : 0n, hi = signed ? (1n << BigInt(tot - 1)) - 1n : (1n << BigInt(tot)) - 1n;
    return { lo: Q(lo, den), hi: Q(hi, den), res: Q(1n, den), loI: lo, hiI: hi };
  }
  function fixedBits(code, m, f) { var s = bstr(code, m + f); return f ? s.slice(0, m) + "." + s.slice(m) : s; }
  function fixedEncode(v, m, f, signed) {
    var R = fixedRange(m, f, signed), sc = qMul(v, qPow2(f));
    function one(code, how) {
      if (code < R.loI || code > R.hiI) return { how: how, code: code, overflow: true };
      var val = Q(code, 1n << BigInt(f));
      return { how: how, code: code, bits: fixedBits(code, m, f), value: val, err: qSub(val, v) };
    }
    return { exact: qInt(sc), trunc: one(qFloor(sc), "truncate (chop: toward −∞)"), round: one(roundHalfEven(sc), "round to nearest (ties to even)"), range: R };
  }
  function fixedDecode(bits, m, f, signed) {
    if (bits.length !== m + f) throw uerr("pattern must have " + (m + f) + " bits for Q" + m + "." + f);
    var p = BigInt("0b" + bits); if (signed && bits[0] === "1") p -= 1n << BigInt(m + f);
    return Q(p, 1n << BigInt(f));
  }

  /* ================= floating point ================= */
  var FORMATS = { single: { E: 8, F: 23 }, double: { E: 11, F: 52 }, half: { E: 5, F: 10 }, bfloat16: { E: 8, F: 7 } };
  function fmt(spec) {
    if (typeof spec === "string") spec = FORMATS[spec] ? Object.assign({ name: spec }, FORMATS[spec]) : null;
    if (!spec) throw uerr("unknown format");
    var E = +spec.E, F = +spec.F;
    if (!(E >= 2 && E <= 15 && F >= 1 && F <= 112)) throw uerr("exponent bits 2–15 and fraction bits 1–112");
    var o = { name: spec.name || "custom", E: E, F: F, bias: spec.bias != null && spec.bias !== "" ? +spec.bias : (1 << (E - 1)) - 1,
      hidden: spec.hidden == null ? true : !!(+spec.hidden), norm: spec.norm || "1.f", special: spec.special == null ? true : !!(+spec.special) };
    o.p = o.hidden ? F + 1 : F;
    o.shift = o.hidden ? (o.norm === "0.1f" ? F + 1 : F) : (o.norm === "0.1f" ? F : F - 1);
    o.emin = o.special ? 1 : 0;
    o.emax = o.special ? (1 << E) - 2 : (1 << E) - 1;
    o.total = 1 + E + F;
    return o;
  }
  function fieldBits(sign, e, fbits, f) { return { s: String(sign), e: pad(e.toString(2), f.E), m: pad(fbits.toString(2), f.F) }; }
  function patHex(b, f) { var x = BigInt("0b" + b.s + b.e + b.m), h = x.toString(16).toUpperCase(); return "0x" + pad(h, Math.ceil(f.total / 4)); }
  function grs(q) { // q ≥ 0 rational: guard, round, sticky of its fractional part
    var r = qSub(q, Q(qFloor(q))), r4 = qMul(r, Q(4n)), fl = qFloor(r4);
    return { G: Number(fl >> 1n), R: Number(fl & 1n), S: qCmp(r4, Q(fl)) !== 0 ? 1 : 0 };
  }
  function scaleOf(f, e) { return (f.special && e === 0 ? 1 : e) - f.bias - f.shift; }
  function fpDecode(pattern, f) {
    var p = BigInt(pattern), total = BigInt(f.total);
    if (p < 0n || p >= (1n << total)) throw uerr("pattern has more than " + f.total + " bits");
    var fb = p & ((1n << BigInt(f.F)) - 1n), e = Number((p >> BigInt(f.F)) & ((1n << BigInt(f.E)) - 1n)), s = Number(p >> BigInt(f.E + f.F));
    var r = { sign: s, e: e, fbits: fb, bits: fieldBits(s, e, fb, f) };
    r.hex = patHex(r.bits, f);
    if (f.special && e === (1 << f.E) - 1) { r.cls = fb === 0n ? "inf" : "nan"; r.quiet = r.cls === "nan" && ((fb >> BigInt(f.F - 1)) & 1n) === 1n; return r; }
    var S;
    if (f.special && e === 0) { r.cls = fb === 0n ? "zero" : "denormal"; S = fb; }
    else if (f.hidden) { S = (1n << BigInt(f.F)) + fb; r.cls = "normal"; if (!f.special && e === 0 && fb === 0n) { r.cls = "zero"; S = 0n; r.byConvention = true; } }
    else { S = fb; r.cls = fb === 0n ? "zero" : ((fb >> BigInt(f.F - 1)) & 1n) ? "normal" : "unnormalised"; }
    r.S = S; r.k = scaleOf(f, e);
    var mag = qMul(Q(S), qPow2(r.k));
    r.value = s ? qNeg(mag) : mag;
    return r;
  }
  function fpEncode(v, f) {
    var r = { fmt: f, v: v, steps: [] };
    if (v.special) {
      var s0 = v.neg ? 1 : 0, emaxAll = (1 << f.E) - 1;
      if (!f.special && v.special !== "zero") throw uerr("this format has no ∞ / NaN encodings");
      var fb0 = v.special === "nan" ? 1n << BigInt(f.F - 1) : 0n, e0 = v.special === "zero" ? 0 : emaxAll;
      r.sign = s0; r.e = e0; r.fbits = fb0; r.cls = v.special === "zero" ? "zero" : v.special; r.bits = fieldBits(s0, e0, fb0, f); r.hex = patHex(r.bits, f);
      r.stored = v.special === "zero" ? Q(0) : null;
      return r;
    }
    var sign = v.n < 0n ? 1 : 0, a = qAbs(v);
    r.sign = sign;
    if (a.n === 0n) { r.e = 0; r.fbits = 0n; r.cls = "zero"; r.bits = fieldBits(sign, 0, 0n, f); r.hex = patHex(r.bits, f); r.stored = Q(0); r.err = Q(0); return r; }
    var L = flog2(a), k = L - (f.p - 1), e = k + f.bias + f.shift, den = false;
    r.L = L;
    if (e < f.emin) {
      if (f.special) { den = true; k = 1 - f.bias - f.shift; e = 0; }
      else { k = 0 - f.bias - f.shift; e = 0; }
    }
    var Sq = qMul(a, qPow2(-k)), g = grs(Sq), S = roundHalfEven(Sq);
    r.Sexact = Sq; r.G = g.G; r.R = g.R; r.St = g.S; r.roundUp = S !== qFloor(Sq);
    if (S === (1n << BigInt(f.p))) { S >>= 1n; k++; e++; r.renorm = true; }
    if (den && S >= (1n << BigInt(f.p - 1)) && f.hidden) { e = 1; den = false; }
    if (!f.special && e === 0 && S < (1n << BigInt(f.p - 1))) {
      r.cls = "underflow"; r.e = 0; r.fbits = 0n; r.bits = fieldBits(sign, 0, 0n, f); r.hex = patHex(r.bits, f); r.stored = Q(0); r.err = qSub(Q(0), v); r.underflow = true; return r;
    }
    if (e > f.emax) {
      r.overflow = true;
      if (f.special) { r.cls = "inf"; r.e = (1 << f.E) - 1; r.fbits = 0n; r.bits = fieldBits(sign, r.e, 0n, f); r.hex = patHex(r.bits, f); r.stored = null; return r; }
      throw uerr("overflow: the value is larger than the largest number of this format");
    }
    var fb = den || !f.hidden ? S : S - (1n << BigInt(f.F));
    if (den && S === 0n) r.cls = "zero";
    else r.cls = den ? "denormal" : "normal";
    r.e = e; r.fbits = fb; r.S = S; r.k = k; r.bits = fieldBits(sign, e, fb, f); r.hex = patHex(r.bits, f);
    var mag = qMul(Q(S), qPow2(k));
    r.stored = sign ? qNeg(mag) : mag;
    r.err = qSub(r.stored, v);
    r.ulp = qPow2(k);
    return r;
  }
  function parseFpInput(s) {
    var t = String(s).trim().toLowerCase();
    if (/^[+-]?(inf|infinity|∞)$/.test(t)) return { special: "inf", neg: t[0] === "-" };
    if (/^[+-]?nan$/.test(t)) return { special: "nan", neg: t[0] === "-" };
    if (t === "-0" || t === "-0.0") return { special: "zero", neg: true };
    return parseDecimal(s);
  }
  function fpExtremes(f) {
    function v(S, k) { return qMul(Q(S), qPow2(k)); }
    var P = BigInt(f.p), top = (1n << P) - 1n, lead = 1n << (P - 1n);
    var o = {
      maxFinite: v(top, f.emax - f.bias - f.shift),
      minNormal: v(lead, f.emin - f.bias - f.shift),
      eps: qPow2(-(f.p - 1)) // ulp(1) for any normalisation
    };
    if (f.special && f.hidden) { o.minDenormal = v(1n, 1 - f.bias - f.shift); o.maxDenormal = v((1n << BigInt(f.F)) - 1n, 1 - f.bias - f.shift); }
    var nE = BigInt(f.emax - f.emin + 1), perE = f.hidden ? (1n << BigInt(f.F)) : (1n << BigInt(f.F - 1));
    o.positiveNormals = nE * perE;
    o.finite = f.special ? 2n * ((1n << BigInt(f.E)) - 1n) * (1n << BigInt(f.F)) : null;
    o.nans = f.special ? 2n * ((1n << BigInt(f.F)) - 1n) : 0n;
    return o;
  }
  /* binary string of a dyadic rational ≥ 0 */
  function dyBin(q, maxFrac) { return toBase(q, 2, maxFrac == null ? 200 : maxFrac).str; }
  function normBin(q, p) { // "1.0101… × 2^E"
    var a = qAbs(q); if (a.n === 0n) return { mant: "0", E: 0 };
    var E = flog2(a), m = qMul(a, qPow2(-E)), s = toBase(m, 2, p).str;
    return { mant: s, E: E };
  }
  function fpArith(as, op, bs, f) {
    var A = fpEncode(parseFpInput(as), f), B = fpEncode(parseFpInput(bs), f);
    [A, B].forEach(function (x) { if (!x.stored && x.stored !== 0) throw uerr("operands must be finite numbers"); });
    var a = A.stored, b = B.stored, exact;
    if (op === "+") exact = qAdd(a, b); else if (op === "-") exact = qSub(a, b);
    else if (op === "*") exact = qMul(a, b); else if (op === "/") exact = qDiv(a, b); else throw uerr("operator must be + - * /");
    var R = fpEncode(exact, f), na = normBin(a, f.p + 2), nb = normBin(b, f.p + 2);
    var out = { A: A, B: B, op: op, exact: exact, R: R, na: na, nb: nb };
    if (op === "+" || op === "-") {
      var bb = op === "-" ? qNeg(b) : b;
      var big = qCmp(qAbs(a), qAbs(bb)) >= 0 ? a : bb, small = big === a ? bb : a;
      var nBig = normBin(big, f.p + 2), nSm = normBin(small, f.p + 2);
      out.shift = a.n === 0n || bb.n === 0n ? 0 : nBig.E - nSm.E;
      out.bigE = nBig.E;
      out.alignedSmall = small.n === 0n ? "0" : dyBin(qMul(qAbs(small), qPow2(-nBig.E)));
      out.bigSig = big.n === 0n ? "0" : dyBin(qMul(qAbs(big), qPow2(-nBig.E)));
      out.rawSum = dyBin(qMul(qAbs(exact), qPow2(-nBig.E)));
      out.effSub = (big.n < 0n) !== (small.n < 0n);
    } else if (op === "*") {
      out.sigProd = dyBin(qMul(qMul(qAbs(a), qPow2(-na.E)), qMul(qAbs(b), qPow2(-nb.E))));
      out.Esum = na.E + nb.E;
      out.biased = A.cls === "normal" && B.cls === "normal" ? { e1: A.e, e2: B.e, e: A.e + B.e - f.bias } : null;
    }
    out.err = R.stored ? qSub(R.stored, exact) : null;
    return out;
  }

  /* ================= widget helpers ================= */
  function sec(title, html) { return '<div class="w-section"><h5>' + title + "</h5>" + html + "</div>"; }
  function nt(s) { return '<span class="nt">' + esc(s) + "</span>"; }
  function mono(s) { return '<span class="mono">' + esc(s) + "</span>"; }
  function sub(s, b) { return esc(s) + "<sub>" + b + "</sub>"; }
  function lines(text) { return U.srcText({ textContent: text }); }
  function fpBitsHtml(b) { return '<span class="bits bits-wrap"><i class="s">' + b.s + '</i> <i class="e">' + b.e + '</i> <i class="m">' + b.m + "</i></span>"; }
  function repHtml(str) { return esc(str).replace(/\(([0-9A-Z]+)\)/, '<span class="ov">$1</span>'); }
  function minus(s) { return String(s).replace(/^-/, "−"); }
  function yn(b) { return b ? '<span class="yes">yes</span>' : '<span class="no">no</span>'; }

  /* ---------- base-conv ---------- */
  function parseConvLine(l) {
    var m = /^\s*(?:\(\s*(-?[0-9A-Za-z.]+)\s*\)\s*(\d+)|(-?[0-9.]+))\s*(?:->|→|to)\s*(\d+)\s*$/.exec(l);
    if (!m) throw uerr("write a conversion as (digits)base -> base, e.g. (3A.F)16 -> 8, or 255.8125 -> 2");
    var src = m[1] != null ? m[1] : m[3], from = m[2] != null ? +m[2] : 10, to = +m[4];
    [from, to].forEach(function (b) { if (b < 2 || b > 36) throw uerr("bases must be 2–36"); });
    return { src: src, from: from, to: to, q: parseLiteral(src, from) };
  }
  function baseConvRun(text, out, host) {
    var maxD = +(host.getAttribute("data-digits") || 16), h = "";
    lines(text).forEach(function (l) {
      if (/^find\s+[a-z]\s*:/.test(l)) {
        var r = solveRadix(l);
        var body = "<p>Digits force r ≥ " + r.min + ". ";
        body += r.identity ? "The equation holds for <b>every</b> base r ≥ " + r.min + " (≤ 36 checked).</p>" :
          r.valid.length ? "Solution" + (r.valid.length > 1 ? "s" : "") + ": <b>r = " + r.valid.join(", ") + "</b>.</p>" : "<b>No base</b> from " + r.min + " to 36 satisfies it.</p>";
        var show = r.rows.filter(function (x, i) { return x.ok || i < 6; }).slice(0, 10);
        body += U.table(["r", "left side (decimal)", "right side (decimal)", "equal?"], show.map(function (x) {
          return [x.r, x.l ? qStr(x.l) : "not a perfect square", x.rr ? qStr(x.rr) : "not a perfect square", x.ok ? '<span class="yes">✓</span>' : '<span class="muted">✗</span>'];
        }));
        h += sec("Unknown radix: " + nt(l.replace(/^find\s+[a-z]\s*:\s*/, "")), body);
        return;
      }
      var c = parseConvLine(l), res = toBase(c.q, c.to, maxD), body2 = "";
      body2 += '<p class="conv-ans">(' + esc(c.src) + ")<sub>" + c.from + "</sub> = <b>(" + repHtml(res.str) + ")<sub>" + c.to + "</sub></b>" +
        (res.rep >= 0 ? ' <span class="muted">(the overlined block repeats)</span>' : res.cut ? ' <span class="muted">(non-terminating; cut after ' + maxD + " digits)</span>" : "") + "</p>";
      if (c.from !== 10) {
        var s = c.src.replace(/^-/, ""), parts = s.split("."), terms = [];
        var digs = parts[0] + (parts[1] || "");
        if (digs.length <= 12) {
          parts[0].split("").forEach(function (d, i) { terms.push(digVal(d) + "×" + c.from + "<sup>" + (parts[0].length - 1 - i) + "</sup>"); });
          (parts[1] || "").split("").forEach(function (d, i) { terms.push(digVal(d) + "×" + c.from + "<sup>−" + (i + 1) + "</sup>"); });
          body2 += "<p>Expand: " + terms.join(" + ") + " = <b>" + esc(minus(qDec(c.q, 30))) + "</b><sub>10</sub>" + (c.q.d !== 1n ? ' <span class="muted">(= ' + esc(qStr(c.q)) + ")</span>" : "") + "</p>";
        } else body2 += "<p>Decimal value: " + esc(qDec(c.q, 30)) + "</p>";
      }
      var g = groupRoute(c.src, c.from, c.to);
      if (g && c.from !== c.to) {
        body2 += "<p>Both bases are powers of 2: write each base-" + c.from + " digit as " + g.kf + " bits, regroup in " + g.kt + "s from the point.</p>" +
          "<p>" + mono(g.srcGroups.join(" ") + (g.srcFrac.length ? " . " + g.srcFrac.join(" ") : "")) + " → " + mono(g.gi.join(" ") + (g.gf.length ? " . " + g.gf.join(" ") : "")) +
          " → <b>" + esc(g.result) + "</b></p>";
      }
      if (c.to !== 10 && !(g && c.from !== 10)) {
        if (res.intSteps.length) body2 += '<div class="grid-2"><div>' + "<p><b>Integer part</b>: divide by " + c.to + ", read remainders bottom-up.</p>" +
          U.table(["÷ " + c.to, "quotient", "remainder"], res.intSteps.slice(0, 24).map(function (st) { return [st.n.toString(), st.q.toString(), DIG[st.r]]; })) + "</div>";
        else body2 += "<div class=\"grid-2\"><div><p>Integer part 0.</p></div>";
        body2 += "<div>" + (res.fracSteps.length ? "<p><b>Fraction</b>: multiply by " + c.to + ", read the integer parts top-down.</p>" +
          U.table(["fraction × " + c.to, "= ", "digit"], res.fracSteps.slice(0, maxD).map(function (st) { return [esc(qDec(st.x, 12)) + " × " + c.to, esc(qDec(st.prod, 12)), DIG[st.digit]]; })) : "<p>No fractional part.</p>") + "</div></div>";
      }
      h += sec("Convert " + nt("(" + c.src + ")" + c.from + " → base " + c.to), body2);
    });
    out.innerHTML = h;
  }

  /* ---------- code-conv ---------- */
  function codeConvRun(text, out, host) {
    var show = (host.getAttribute("data-show") || "bcd 2421 ex3 gray").split(/\s+/), odd = host.getAttribute("data-parity") === "odd", h = "";
    lines(text).forEach(function (l) {
      var m, w = l.split(/\s+/);
      if ((m = /^(?:bin\s+|0b)([01]+)$/.exec(l))) {
        var b = m[1], g = gray(b), steps = ["g" + (b.length - 1) + " = b" + (b.length - 1) + " = " + b[0]];
        for (var i = 1; i < b.length; i++) steps.push("g" + (b.length - 1 - i) + " = " + b[i - 1] + " ⊕ " + b[i] + " = " + g[i]);
        h += sec("Binary → Gray " + nt(b), "<p>Gray code: <b>" + mono(g) + "</b> (decimal " + parseInt(b, 2) + ")</p><p class=\"muted\">" + steps.join(" · ") + "</p>");
      } else if ((m = /^gray\s+([01]+)$/.exec(l))) {
        var gg = m[1], bb = grayToBin(gg), st = ["b" + (gg.length - 1) + " = g" + (gg.length - 1) + " = " + gg[0]];
        for (i = 1; i < gg.length; i++) st.push("b" + (gg.length - 1 - i) + " = " + bb[i - 1] + " ⊕ " + gg[i] + " = " + bb[i]);
        h += sec("Gray → binary " + nt(gg), "<p>Binary: <b>" + mono(bb) + "</b> (decimal " + parseInt(bb, 2) + ")</p><p class=\"muted\">" + st.join(" · ") + "</p>");
      } else if ((m = /^parity\s+([01]+)$/.exec(l))) {
        var p = parity(m[1]);
        h += sec("Parity " + nt(m[1]), U.table(["", "parity bit", "codeword (bit appended)"], [["even parity", p.even, mono(m[1] + p.even)], ["odd parity", p.odd, mono(m[1] + p.odd)]]) +
          "<p class=\"muted\">" + p.ones + " ones in the data.</p>");
      } else if ((m = /^hamming\s+([01]+)$/.exec(l))) {
        var e = hammingEncode(m[1], odd), rows = [];
        for (i = 1; i <= e.n; i++) rows.push(["" + i, isPow2(i) ? "p" + i : "d", e.code[i - 1], isPow2(i) ? "XOR of positions " + e.cover[i].join(", ") : ""]);
        h += sec("Hamming encode " + nt(m[1]) + " (" + (odd ? "odd" : "even") + " parity)",
          "<p>m = " + e.m + " data bits need p = " + e.p + " check bits (2<sup>p</sup> ≥ m + p + 1): codeword length " + e.n + ".</p><p>Codeword (position 1 first): <b>" + mono(e.code) + "</b></p>" +
          U.table(["position", "role", "bit", "rule"], rows));
      } else if ((m = /^hamming\?\s+([01]+)$/.exec(l))) {
        var c = hammingCheck(m[1], odd);
        h += sec("Hamming check " + nt(m[1]), U.table(["check bit", "covers positions", "parity of group", "fails?"], c.checks.map(function (x) {
          return ["p" + x.pos, x.cov.join(", "), x.parity, x.bad ? '<span class="no">✗ (adds ' + x.pos + ")</span>" : '<span class="yes">ok</span>'];
        })) + "<p>Syndrome = <b>" + c.syndrome + "</b> → " + (c.syndrome === 0 ? "no single-bit error." : c.outOfRange ? "points outside the word: more than one error." :
          "flip bit " + c.syndrome + ": corrected word <b>" + mono(c.corrected) + "</b>.") + " Data bits: " + mono(c.data) + "</p>");
      } else if (w[0] === "dist" && w.length === 3) {
        var d = hammingDist(w[1], w[2]);
        h += sec("Hamming distance", "<p>d(" + mono(w[1]) + ", " + mono(w[2]) + ") = <b>" + d.d + "</b> (positions " + (d.pos.join(", ") || "none") + ").</p>" +
          "<p class=\"muted\">A code with minimum distance d detects d − 1 = " + Math.max(d.d - 1, 0) + " and corrects ⌊(d − 1)/2⌋ = " + Math.max(Math.floor((d.d - 1) / 2), 0) + " errors.</p>");
      } else if (/^\d+$/.test(l)) {
        var rowsD = l.split("").map(function (ch, i) { var r = [ch]; if (show.indexOf("bcd") >= 0) r.push(mono(bcd(ch)[0])); if (show.indexOf("2421") >= 0) r.push(mono(code2421(ch)[0])); if (show.indexOf("ex3") >= 0) r.push(mono(excess3(ch)[0])); return r; });
        var head = ["digit"]; if (show.indexOf("bcd") >= 0) head.push("BCD 8421"); if (show.indexOf("2421") >= 0) head.push("2421"); if (show.indexOf("ex3") >= 0) head.push("Excess-3");
        var binS = BigInt(l).toString(2), body = U.table(head, rowsD);
        body += "<p>";
        if (show.indexOf("bcd") >= 0) body += "BCD: " + mono(bcd(l).join(" ")) + " (" + 4 * l.length + " bits) · ";
        if (show.indexOf("ex3") >= 0) body += "Excess-3: " + mono(excess3(l).join(" ")) + " · ";
        body += "pure binary: " + mono(binS) + " (" + binS.length + " bits)";
        if (show.indexOf("gray") >= 0) body += " · Gray: " + mono(gray(binS));
        h += sec("Codes for " + nt(l), body + "</p>");
      } else throw uerr("unknown line '" + l + "' (use a decimal number, bin 1011, gray 1110, parity 1011, hamming 1011, hamming? 0110011, dist 1011 0110)");
    });
    out.innerHTML = h;
  }

  /* ---------- signed-calc ---------- */
  var REPS = [["unsigned", "Unsigned"], ["sm", "Sign-magnitude"], ["ones", "1's complement"], ["twos", "2's complement"], ["excess", "Excess-2<sup>n−1</sup> (biased)"]];
  function signedRun(text, out, host) {
    var n = +(host.getAttribute("data-bits") || 8), h = "";
    lines(text).forEach(function (l) {
      var m;
      if (l === "ranges") {
        var R = ranges(n);
        h += sec("Ranges for n = " + n + " bits", U.table(["representation", "min", "max", "zeros"], REPS.map(function (r) {
          return [r[1], minus(R[r[0]][0].toString()), R[r[0]][1].toString(), r[0] === "sm" || r[0] === "ones" ? "two (+0, −0)" : "one"];
        })));
      } else if ((m = /^sext\s+([01]+)\s+(\d+)$/.exec(l))) {
        var sx = sext(m[1], +m[2]);
        h += sec("Sign extension", "<p>" + mono(m[1]) + " → <b>" + mono(sx) + "</b>: copy the sign bit " + m[1][0] + " into the " + (sx.length - m[1].length) + " new positions. Value stays " +
          minus(interpret(m[1]).twos.toString()) + " (2's complement). Zero-extension would give " + mono(pad(m[1], sx.length)) + " = " + interpret(pad(m[1], sx.length)).twos + ".</p>");
      } else if ((m = /^(\S+)\s+([+\-])\s+(\S+)$/.exec(l))) {
        var r = addSub(m[1], m[3], m[2], n), cols = [];
        var carryRow = ["carry in"], aRow = ["A"], bRow = [r.op === "-" ? "B′ (inverted)" : "B"], sRow = ["sum"];
        for (var i = n - 1; i >= 0; i--) { carryRow.push(r.carries[n - 1 - i] ? '<b class="c3">' + r.carries[n - 1 - i] + "</b>" : "0"); aRow.push(r.A.bits[n - 1 - i]); bRow.push(r.Bx[n - 1 - i]); sRow.push("<b>" + r.sum[n - 1 - i] + "</b>"); }
        for (i = n - 1; i >= 0; i--) cols.push("b" + i);
        var body = "<p>A = " + minus(r.A.val.toString()) + " = " + mono(r.A.bits) + ", B = " + minus(r.B.val.toString()) + " = " + mono(r.B.bits) +
          (r.op === "-" ? "; A − B = A + B′ + 1 (carry-in 1)" : "") + ".</p>" +
          '<div class="col-add">' + U.table(["", ...cols].map(function (x) { return x; }), [carryRow, aRow, bRow, sRow]) + "</div>" +
          "<p>Result bits " + mono(r.sum) + " = <b>" + minus(r.result.toString()) + "</b> · true value " + minus(r.exact.toString()) + "</p>" +
          U.table(["flag", "value", "meaning"], [
            ["C (carry out)", r.C, r.op === "-" ? (r.C ? "no borrow (unsigned A ≥ B)" : "borrow: unsigned A < B") : (r.C ? "unsigned overflow" : "no unsigned overflow")],
            ["V = C<sub>n</sub> ⊕ C<sub>n−1</sub> = " + r.C + " ⊕ " + r.Cm, r.V, r.V ? '<span class="no">signed overflow: result is wrong</span>' : '<span class="yes">no signed overflow</span>'],
            ["N (sign)", r.N, r.N ? "result negative" : "result non-negative"], ["Z", r.Z, r.Z ? "result zero" : "non-zero"]]);
        try {
          var o = onesAdd(m[1], m[3], m[2], n);
          body += "<p class=\"muted\">1's complement: " + mono(o.A.bits) + (r.op === "-" ? " + " + mono(o.Bx) + " (B inverted)" : " + " + mono(o.Bx)) + " = " + mono(o.raw) +
            (o.carry ? ", end-around carry 1 → " + mono(o.result) : ", no end-around carry") + " = " + minus(o.value.toString()) + (o.overflow ? " (overflow)" : "") + ".</p>";
        } catch (e) { /* 1's complement range differs only at −2^(n−1) */ }
        h += sec("2's complement " + nt(l) + " in " + n + " bits", body);
      } else {
        var p = patternOf(l);
        if (p) {
          var I = interpret(p.bits), nn = p.bits.length;
          h += sec("Pattern " + nt(p.bits) + " (" + nn + " bits) read as", U.table(["representation", "value", "rule"], [
            ["Unsigned", I.unsigned.toString(), "Σ b<sub>i</sub>2<sup>i</sup>"],
            ["Sign-magnitude", (I.smNegZero ? "−0" : minus(I.sm.toString())), "sign bit + magnitude of the other " + (nn - 1) + " bits"],
            ["1's complement", (I.onesNegZero ? "−0" : minus(I.ones.toString())), p.bits[0] === "1" ? "negative: invert all bits for the magnitude" : "positive: as unsigned"],
            ["2's complement", minus(I.twos.toString()), "MSB weighs −2<sup>" + (nn - 1) + "</sup>"],
            ["Excess-" + I.K + " (biased)", minus(I.excess.toString()), "unsigned − " + I.K]]));
        } else {
          var q = parseDecimal(l);
          if (!qInt(q)) throw uerr("signed-calc takes integers (use fixed-calc for fractions)");
          var E = encodeAll(q.n, n);
          h += sec("Encode " + nt(l) + " in " + n + " bits", U.table(["representation", "bit pattern"], REPS.map(function (r) {
            return [r[1].replace("2<sup>n−1</sup>", String(1 << (n - 1))), E[r[0]] ? mono(E[r[0]]) : '<span class="muted">not representable</span>'];
          })) + (q.n < 0n && E.twos ? '<p class="muted">2\'s complement shortcut: write +' + (-q.n) + " = " + mono(encodeAll(-q.n, n).twos || "") + ", keep bits up to and including the rightmost 1, invert the rest.</p>" : ""));
        }
      }
    });
    out.innerHTML = h;
  }

  /* ---------- booth-sim ---------- */
  function readMQ(text) {
    var t = lines(text).join(" "), m = /M\s*=\s*(-?\d+)/i.exec(t), q = /Q\s*=\s*(-?\d+)/i.exec(t);
    if (!m || !q) throw uerr("write M = 13, Q = -6");
    return { M: BigInt(m[1]), Q: BigInt(q[1]) };
  }
  function boothRun(text, out, host) {
    var v = readMQ(text), n = +(host.getAttribute("data-bits") || 0) || null, r = booth(v.M, v.Q, n), h = "";
    if (r.warn) h += '<p class="w-err">' + esc(r.warn) + "</p>";
    h += "<p>n = " + r.n + " bits · M = " + minus(v.M.toString()) + " = " + mono(r.Mbits) + " · Q (multiplier) = " + minus(v.Q.toString()) + " = " + mono(r.Qbits) + "</p>";
    h += U.table(["step", "Q<sub>0</sub>Q<sub>−1</sub>", "action", "A after action", "A (after shift)", "Q", "Q<sub>−1</sub>"], r.rows.map(function (x) {
      return [x.step, x.pair || "", x.action, x.Aact ? mono(x.Aact) : "", mono(x.A), mono(x.Q), x.q1];
    }));
    h += "<p>Product A:Q = " + mono(r.productBits) + " = <b>" + minus(r.product.toString()) + "</b> " + (r.ok ? '<span class="yes">✓ = M × Q</span>' : '<span class="no">✗</span>') + "</p>";
    h += "<p>Recoded multiplier (d<sub>i</sub> = q<sub>i−1</sub> − q<sub>i</sub>, MSB first): " + mono(r.recoded.map(function (d) { return d > 0 ? "+1" : d < 0 ? "−1" : "0"; }).join(" ")) +
      " → <b>" + r.adds + "</b> addition(s), <b>" + r.subs + "</b> subtraction(s).</p>";
    if (host.getAttribute("data-mode") === "bitpair") {
      var bp = bitPair(v.Q, r.n);
      h += sec("Bit-pair (radix-4) recoding of Q = " + mono(bp.bits), U.table(["bits (q<sub>i+1</sub> q<sub>i</sub> q<sub>i−1</sub>)", "digit", "weight", "partial product"], bp.groups.map(function (g) {
        return [mono(g.bits), (g.digit > 0 ? "+" : "") + minus(String(g.digit)), "4<sup>" + g.i / 2 + "</sup>", minus((BigInt(g.digit) * v.M).toString()) + " × 4<sup>" + g.i / 2 + "</sup>"];
      })) + "<p>" + bp.groups.length + " partial products instead of " + bp.n + ".</p>");
    }
    out.innerHTML = h;
  }

  /* ---------- fixed-calc ---------- */
  function fixedFmt(host) {
    var m = /^Q?(\d+)\.(\d+)$/i.exec(host.getAttribute("data-format") || "Q4.4");
    if (!m) throw uerr("data-format must look like Q4.4");
    return { m: +m[1], f: +m[2], signed: host.getAttribute("data-signed") !== "0" };
  }
  function fixedRun(text, out, host) {
    var F = fixedFmt(host), R = fixedRange(F.m, F.f, F.signed), h = "";
    h += "<p>Q" + F.m + "." + F.f + (F.signed ? " signed (2's complement; the " + F.m + " integer bits include the sign)" : " unsigned") + ": " + (F.m + F.f) + " bits, range " +
      minus(qDec(R.lo)) + " … " + qDec(R.hi) + ", resolution 2<sup>−" + F.f + "</sup> = " + qDec(R.res) + ".</p>";
    lines(text).forEach(function (l) {
      var p = patternOf(l);
      if (p) {
        var v = fixedDecode(p.bits, F.m, F.f, F.signed);
        h += sec("Decode " + nt(p.bits), "<p>" + mono(p.bits.slice(0, F.m) + "." + p.bits.slice(F.m)) + " = <b>" + minus(qDec(v)) + "</b> (" + esc(qStr(v)) + ")</p>");
        return;
      }
      var q = parseDecimal(l), e = fixedEncode(q, F.m, F.f, F.signed);
      h += sec("Encode " + nt(l), U.table(["method", "bits", "stored value", "error"], [e.trunc, e.round].map(function (x) {
        return x.overflow ? [x.how, '<span class="no">overflow: out of range</span>', "", ""] : [x.how, mono(x.bits), minus(qDec(x.value)), x.err.n === 0n ? "0 (exact)" : minus(qDec(x.err, 20))];
      })) + (e.exact ? '<p class="muted">Exactly representable.</p>' : ""));
    });
    out.innerHTML = h;
  }

  /* ---------- ieee-calc ---------- */
  function hostFmt(host) {
    var name = host.getAttribute("data-format") || "single";
    if (name !== "custom") return fmt(name);
    return fmt({ E: host.getAttribute("data-e"), F: host.getAttribute("data-f"), bias: host.getAttribute("data-bias"), hidden: host.getAttribute("data-hidden"),
      norm: host.getAttribute("data-norm"), special: host.getAttribute("data-special") });
  }
  function fmtDesc(f) {
    return (f.name === "custom" ? "Custom" : "IEEE 754 " + f.name) + ": 1 sign | " + f.E + " exponent | " + f.F + " fraction bits, bias " + f.bias +
      ", " + (f.hidden ? "hidden bit, " : "explicit leading bit, ") + "significand " + f.norm.replace("f", "f") + (f.special ? ", e = 0 → zero/denormal, e = all 1s → ∞/NaN" : ", every exponent is normal (no ∞/NaN)");
  }
  function isPattern(s, f) {
    s = s.replace(/[\s_]/g, "");
    if (/^0x[0-9a-f]+$/i.test(s)) return BigInt(s);
    if (/^0b[01]+$/i.test(s)) return BigInt(s);
    if (/^[01]+$/.test(s) && s.length === f.total) return BigInt("0b" + s);
    return null;
  }
  function valueHtml(q) { return niceDec(q); }
  function sgn(k) { return k < 0 ? "(−" + (-k) + ")" : String(k); }
  function ieeeRun(text, out, host) {
    var f = hostFmt(host), h = "<p class=\"muted\">" + esc(fmtDesc(f)) + "</p>";
    lines(text).forEach(function (l) {
      if (l === "extremes") {
        var X = fpExtremes(f), k = f.F, rows = [
          ["Largest finite", "(2 − 2<sup>−" + k + "</sup>) × 2<sup>" + (f.emax - f.bias) + "</sup>", valueHtml(X.maxFinite), sciHtml(X.maxFinite, 8)],
          ["Smallest positive normal", "2<sup>" + minus(String(f.emin - f.bias)) + "</sup>", valueHtml(X.minNormal), sciHtml(X.minNormal, 8)]];
        if (f.norm !== "1.f" || !f.hidden) { rows[0][1] = "all-ones significand, e = " + f.emax; rows[1][1] = "e = " + f.emin + ", leading 1 only"; }
        if (X.minDenormal) {
          rows.push(["Largest denormal", "(1 − 2<sup>−" + k + "</sup>) × 2<sup>" + minus(String(1 - f.bias)) + "</sup>", valueHtml(X.maxDenormal), sciHtml(X.maxDenormal, 8)]);
          rows.push(["Smallest positive denormal", "2<sup>" + minus(String(1 - f.bias - f.shift)) + "</sup>", valueHtml(X.minDenormal), sciHtml(X.minDenormal, 8)]);
        }
        rows.push(["Machine ε (gap after 1)", "2<sup>−" + (f.p - 1) + "</sup>", valueHtml(X.eps), sciHtml(X.eps, 8)]);
        h += sec("Extremes", U.table(["quantity", "formula", "exact", "≈"], rows) + "<p class=\"muted\">Positive normal values: " + X.positiveNormals + (X.finite ? " · finite values (incl. ±0, denormals): " + X.finite + " · NaN patterns: " + X.nans : "") +
          " · precision p = " + f.p + " bits (≈ " + (f.p * Math.log10(2)).toFixed(2) + " decimal digits).</p>");
        return;
      }
      var pat = isPattern(l, f);
      if (pat !== null) {
        var d = fpDecode(pat, f), body = "<p>" + fpBitsHtml(d.bits) + " = " + mono(d.hex) + "</p>";
        body += U.table(["field", "bits", "value"], [["sign", d.bits.s, d.sign ? "negative" : "positive"], ["exponent e", d.bits.e, d.e + (d.cls === "normal" ? " → E = e − bias = " + (d.e - f.bias) : "")], ["fraction f", d.bits.m, "class: <b>" + d.cls + "</b>"]]);
        if (d.cls === "inf") body += "<p>Value: <b>" + (d.sign ? "−∞" : "+∞") + "</b></p>";
        else if (d.cls === "nan") body += "<p>Value: <b>NaN</b> (" + (d.quiet ? "quiet" : "signalling") + ")</p>";
        else {
          var sigTxt = d.cls === "denormal" ? "0." + d.bits.m : (f.hidden ? (f.norm === "0.1f" ? "0.1" + d.bits.m : "1." + d.bits.m) : d.bits.m);
          body += "<p>Value = " + (d.sign ? "−" : "+") + mono(sigTxt) + "<sub>2</sub> × 2<sup>" + minus(String(d.cls === "denormal" ? 1 - f.bias : d.e - f.bias)) + "</sup>" +
            " = " + (d.sign ? "−" : "") + d.S + " × 2<sup>" + minus(String(d.k)) + "</sup> = <b>" + valueHtml(d.value) + "</b>" + (d.byConvention ? " (all-zero pattern taken as 0 by convention)" : "") + "</p>";
        }
        h += sec("Decode " + nt(l), body);
        return;
      }
      var v = parseFpInput(l), r = fpEncode(v, f), b2 = "";
      if (!v.special && v.n !== 0n) {
        var a = qAbs(v), nb = normBin(a, f.p + 6);
        b2 += "<ol class=\"steps\">" + (nb.E >= -(f.p + 4) && nb.E <= f.p + 8 ? "<li>|x| = " + valueHtml(a) + " = " + mono(toBase(a, 2, f.p + 8).str) + "<sub>2</sub></li>" : "<li>|x| = " + valueHtml(a) + "</li>");
        b2 += "<li>Normalise: " + mono(nb.mant) + " × 2<sup>" + minus(String(nb.E)) + "</sup>" + (f.norm === "0.1f" ? " (this format writes it as 0.1… × 2<sup>" + (nb.E + 1) + "</sup>)" : "") + "</li>";
        if (r.overflow) b2 += "<li>Exponent too large → <b>overflow" + (f.special ? " to ±∞" : "") + "</b></li>";
        else if (r.underflow) b2 += "<li>Below the smallest normal number → underflow, stored as 0</li>";
        else {
          b2 += r.cls === "denormal" || (r.cls === "zero") ? "<li>E = " + minus(String(nb.E)) + " is below the normal range → denormal (e = 0, scale 2<sup>" + minus(String(1 - f.bias)) + "</sup>)</li>" :
            "<li>Biased exponent e = E + bias = " + sgn(r.e - f.bias) + " + " + f.bias + " = " + r.e + " = " + mono(r.bits.e) + "</li>";
          b2 += "<li>Fraction: keep " + f.F + " bits; guard G = " + r.G + ", round R = " + r.R + ", sticky S = " + r.St + " → " +
            (r.G === 0 ? "round down (truncate)" : (r.R || r.St) ? "round up" : "tie: round to even (" + (r.roundUp ? "up" : "down") + ")") + (r.renorm ? "; rounding carried out of the significand, exponent + 1" : "") + "</li>";
        }
        b2 += "</ol>";
      }
      b2 += "<p>" + fpBitsHtml(r.bits) + " = <b>" + mono(r.hex) + "</b> · class " + r.cls + "</p>";
      if (r.stored && r.err) {
        b2 += "<p>Stored value: " + valueHtml(r.stored) + (r.err.n === 0n ? ' <span class="yes">exact</span>' : " · error " + minus(niceDec(r.err).replace("≈ ", "≈ ")) + " (relative " + minus(qSci(qDiv(qAbs(r.err), qAbs(v)), 3)) + ")") + "</p>";
        if (r.ulp) {
          var pv = r.bits, base = BigInt("0b" + pv.s + pv.e + pv.m), up = fpDecode(base + 1n, f), dn = r.fbits > 0n || r.e > 0 ? fpDecode(base - 1n, f) : null;
          b2 += "<p class=\"muted\">ULP here = 2<sup>" + minus(String(r.k)) + "</sup> = " + valueHtml(r.ulp) + (up && up.value ? " · next larger magnitude " + valueHtml(up.value) : "") + (dn && dn.value ? " · next smaller " + valueHtml(dn.value) : "") + "</p>";
        }
      }
      h += sec("Encode " + nt(l), b2);
    });
    out.innerHTML = h;
  }

  /* ---------- fp-arith ---------- */
  function parseArith(l) {
    var m = /^\s*(\S+)\s+([+\-*\/×])\s+(\S+)\s*$/.exec(l);
    if (!m) throw uerr("write a b with spaces around the operator, e.g. 1.5 + 0.375 or 6.5 * -0.75");
    return { a: m[1], op: m[2] === "×" ? "*" : m[2], b: m[3] };
  }
  function fpArithRun(text, out, host) {
    var f = hostFmt(host), h = "<p class=\"muted\">" + esc(fmtDesc(f)) + "</p>";
    lines(text).forEach(function (l) {
      var p = parseArith(l), r = fpArith(p.a, p.op, p.b, f), body = "";
      body += U.table(["operand", "stored bits", "stored value", "normalised"], [[esc(p.a), fpBitsHtml(r.A.bits), valueHtml(r.A.stored), mono(r.na.mant) + " × 2<sup>" + minus(String(r.na.E)) + "</sup>"],
        [esc(p.b), fpBitsHtml(r.B.bits), valueHtml(r.B.stored), mono(r.nb.mant) + " × 2<sup>" + minus(String(r.nb.E)) + "</sup>"]]);
      body += '<ol class="steps">';
      if (p.op === "+" || p.op === "-") {
        body += "<li>Align: shift the smaller operand right by " + r.shift + " (exponent difference) so both use 2<sup>" + minus(String(r.bigE)) + "</sup>: " + mono(r.bigSig) + " and " + mono(r.alignedSmall) + "</li>";
        body += "<li>" + (r.effSub ? "Subtract" : "Add") + " the significands: " + mono(r.rawSum) + " × 2<sup>" + minus(String(r.bigE)) + "</sup></li>";
      } else if (p.op === "*") {
        body += "<li>Exponents add: " + sgn(r.na.E) + " + " + sgn(r.nb.E) + " = " + minus(String(r.Esum)) + (r.biased ? " (biased: " + r.biased.e1 + " + " + r.biased.e2 + " − " + f.bias + " = " + r.biased.e + ")" : "") + "</li>";
        body += "<li>Multiply the significands: " + mono(r.na.mant) + " × " + mono(r.nb.mant) + " = " + mono(r.sigProd) + "</li>";
      } else body += "<li>Divide the significands and subtract the exponents.</li>";
      var nr = normBin(r.exact, f.p + 8);
      body += "<li>Exact result " + valueHtml(r.exact) + " = " + mono(nr.mant) + " × 2<sup>" + minus(String(nr.E)) + "</sup>; normalise and round to " + f.p + " significant bits" +
        (r.R.G != null ? " (G = " + r.R.G + ", R = " + r.R.R + ", S = " + r.R.St + ")" : "") + "</li></ol>";
      body += "<p>Result " + fpBitsHtml(r.R.bits) + " = <b>" + mono(r.R.hex) + "</b> = <b>" + (r.R.stored ? valueHtml(r.R.stored) : r.R.cls) + "</b>" +
        (r.err ? (r.err.n === 0n ? ' <span class="yes">exact</span>' : " · rounding error " + minus(niceDec(r.err))) : "") + "</p>";
      h += sec(nt(l), body);
    });
    out.innerHTML = h;
  }

  /* ---------- registration ---------- */
  function reg(cls, title, run) {
    DL.register(cls, function (host) {
      var src = U.widgetSrc(host);
      var body = U.shell(host, title);
      body.classList.add("dl-num");
      U.editor(body, src, function (t, out) { run(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
    });
  }
  reg("base-conv", "Base conversion", baseConvRun);
  reg("code-conv", "Codes: BCD, excess-3, Gray, parity, Hamming", codeConvRun);
  reg("signed-calc", "Signed numbers & 2's complement arithmetic", signedRun);
  reg("booth-sim", "Booth's multiplication", boothRun);
  reg("fixed-calc", "Fixed-point encoder", fixedRun);
  reg("ieee-calc", "IEEE 754 / floating-point encoder", ieeeRun);
  reg("fp-arith", "Floating-point arithmetic", fpArithRun);

  /* ---------- validators: run the widget into a fake output node ---------- */
  function fakeHost(attrs) { return { getAttribute: function (k) { return attrs[k] != null ? attrs[k] : null; } }; }
  function vrun(run) {
    return function (text, attrs) {
      try { run(text, { innerHTML: "" }, fakeHost(attrs || {})); return []; } catch (e) { return [e.message]; }
    };
  }
  DL.validate["base-conv"] = vrun(baseConvRun);
  DL.validate["code-conv"] = vrun(codeConvRun);
  DL.validate["signed-calc"] = vrun(signedRun);
  DL.validate["booth-sim"] = vrun(boothRun);
  DL.validate["fixed-calc"] = vrun(fixedRun);
  DL.validate["ieee-calc"] = vrun(ieeeRun);
  DL.validate["fp-arith"] = vrun(fpArithRun);

  DL.eng.num = {
    Q: Q, qAdd: qAdd, qSub: qSub, qMul: qMul, qDiv: qDiv, qNeg: qNeg, qAbs: qAbs, qCmp: qCmp, qFloor: qFloor, qPow2: qPow2, qStr: qStr, qDec: qDec, qSci: qSci,
    parseDecimal: parseDecimal, parseLiteral: parseLiteral, toBase: toBase, convert: convert, groupRoute: groupRoute, solveRadix: solveRadix,
    bcd: bcd, code2421: code2421, excess3: excess3, gray: gray, grayToBin: grayToBin, parity: parity,
    hammingEncode: hammingEncode, hammingCheck: hammingCheck, hammingDist: hammingDist,
    patternOf: patternOf, interpret: interpret, ranges: ranges, encodeAll: encodeAll, addSub: addSub, onesAdd: onesAdd, sext: sext, bitsNeeded: bitsNeeded,
    booth: booth, bitPair: bitPair, fixedEncode: fixedEncode, fixedDecode: fixedDecode, fixedRange: fixedRange, roundHalfEven: roundHalfEven,
    fmt: fmt, fpEncode: fpEncode, fpDecode: fpDecode, fpExtremes: fpExtremes, fpArith: fpArith, parseFpInput: parseFpInput, normBin: normBin
  };
})();
