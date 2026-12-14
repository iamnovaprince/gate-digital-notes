#!/usr/bin/env node
/* Command-line maths checker built on assets/em-core.js (exact fractions for matrices).
   Use it to verify every number before writing it into a page.

   node tools/emcalc.js det     "1,2,3;4,5,6;7,8,10"
   node tools/emcalc.js rank    "1,2;2,4"
   node tools/emcalc.js inv|adj|rref|T|tr|charpoly|eig|lu|crout|chol|plu  "matrix"
   node tools/emcalc.js pow     "1,1;0,1" 10
   node tools/emcalc.js mul     "1,2;3,4" "0,1;1,0"
   node tools/emcalc.js solve   "1,1,-2;1,3,-1;2,1,-5" "4,7,7"        (LU + substitution, exact)
   node tools/emcalc.js rrefaug "1,1,1,6;1,2,3,14;1,4,9,36"            (augmented: last column = b)
   node tools/emcalc.js roots   "1,-6,11,-6"                            (polynomial, highest degree first)
   node tools/emcalc.js eval    "sin(x)/x" 0.001                         (expression at x)
   node tools/emcalc.js series  "(1+x)^(1/x)" 0 5                        (Laurent/Taylor coefficients about a)
   node tools/emcalc.js limit   "(x^4-81)/(2x^2-5x-3)" 3                 (series limit + numeric both sides)
   node tools/emcalc.js deriv   "x^x" 2                                  (f'(a), f''(a))
   node tools/emcalc.js int     "abs(x*sin(x))" 0 2pi                    (numeric definite integral)
   node tools/emcalc.js extrema "3x^4-16x^3+24x^2+37" -2 4               (local max/min, roots, inflections in [a,b])
   node tools/emcalc.js minmax  "x^3-3x^2-24x+100" -3 3                  (global max/min on a closed interval) */
"use strict";
const path = require("path");
const C = require(path.join(__dirname, "..", "assets", "em-core.js"));
const [, , cmd, ...args] = process.argv;
const show = M => M.map(r => "  [ " + r.map(x => (C.isFrac(x) ? x.toString() : C.nStr(x)).padStart(7)).join(" ") + " ]").join("\n");
const num = s => C.compile(s, { vars: [] })({});
const fx = s => { const f = C.compile(s, { vars: ["x"] }); return x => f({ x }); };
const nice = C.fmtNice;
try {
  switch (cmd) {
    case "det": console.log("det =", C.det(C.parseMatrix(args[0])).toString()); break;
    case "rank": console.log("rank =", C.rank(C.parseMatrix(args[0]))); break;
    case "inv": { const I = C.inverse(C.parseMatrix(args[0])); console.log(I ? show(I) : "singular"); break; }
    case "adj": console.log(show(C.adjugate(C.parseMatrix(args[0])))); break;
    case "rref": { const R = C.rrefSteps(C.parseMatrix(args[0]), { mode: "rref" }); console.log(R.steps.map(s => s.text).join("\n")); console.log(show(R.M)); console.log("rank", R.rank); break; }
    case "T": console.log(show(C.transpose(C.parseMatrix(args[0])))); break;
    case "tr": console.log("trace =", C.trace(C.parseMatrix(args[0])).toString()); break;
    case "pow": console.log(show(C.mpow(C.parseMatrix(args[0]), parseInt(args[1], 10)))); break;
    case "mul": console.log(show(C.mmul(C.parseMatrix(args[0]), C.parseMatrix(args[1])))); break;
    case "charpoly": { const c = C.charPoly(C.parseMatrix(args[0])); console.log("det(λI − A) coefficients (highest first):", c.slice().reverse().map(String).join(", ")); break; }
    case "eig": {
      const A = C.parseMatrix(args[0]), E = C.eigen(A);
      console.log("char poly (highest first):", E.charPoly.slice().reverse().map(String).join(", "));
      E.values.forEach(v => console.log("λ =", v.root.text, "≈", C.fmtComplex(v.root.re, v.root.im), " AM", v.am, " GM", v.gm, " vectors", v.vectors.map(x => "(" + x.map(z => C.isFrac(z) ? z.toString() : C.fmtNum(z)).join(", ") + ")").join(" ")));
      console.log("trace", C.trace(A).toString(), " det", C.det(A).toString());
      break;
    }
    case "lu": case "crout": case "chol": {
      const A = C.parseMatrix(args[0]), R = cmd === "lu" ? C.luDoolittle(A) : cmd === "crout" ? C.luCrout(A) : C.cholesky(A);
      (R.log || []).forEach(l => console.log(l.name, "=", l.formula, "=", C.nStr(l.value)));
      if (R.fail) console.log("FAIL:", R.fail); else { console.log("L =\n" + show(R.L)); console.log("U =\n" + show(R.U)); }
      break;
    }
    case "plu": { const R = C.luPivot(C.parseMatrix(args[0])); R.log.forEach(l => console.log(l.text)); console.log("P =\n" + show(R.P) + "\nL =\n" + show(R.L) + "\nU =\n" + show(R.U)); break; }
    case "solve": {
      const A = C.parseMatrix(args[0]), b = args[1].split(/[,\s]+/).map(C.Frac.parse), R = C.luDoolittle(A);
      if (R.fail) { console.log("FAIL:", R.fail); break; }
      const y = C.forwardSub(R.L, b), x = C.backSub(R.U, y.y);
      console.log("L =\n" + show(R.L) + "\nU =\n" + show(R.U)); console.log("y =", y.y.map(C.nStr).join(", ")); console.log("x =", x.x.map(C.nStr).join(", "));
      break;
    }
    case "rrefaug": {
      const A = C.parseMatrix(args[0]), n = A[0].length - 1, R = C.rrefSteps(A, { mode: "rref" });
      console.log(show(R.M));
      const rA = R.pivots.filter(p => p[1] < n).length, rAb = R.pivots.length;
      console.log("rank A =", rA, " rank [A|b] =", rAb, " n =", n, "→", rAb > rA ? "NO solution" : rA === n ? "UNIQUE" : "INFINITE (" + (n - rA) + " free)");
      break;
    }
    case "roots": { const c = args[0].split(/[,\s]+/).map(C.Frac.parse).reverse(); C.polyRoots(c).forEach(r => console.log(r.text, "≈", C.fmtComplex(r.re, r.im), "mult", r.mult)); break; }
    case "eval": console.log(C.compile(args[0], { vars: ["x"] })({ x: num(args[1] || "0") })); break;
    case "series": {
      const a = num(args[1] || "0"), n = parseInt(args[2] || "6", 10), L = C.laurent(args[0], {}, a, n);
      console.log("leading power", L.o); L.c.forEach((c, k) => console.log("  (x−a)^" + (L.o + k) + " :", nice(c), " (" + c + ")"));
      break;
    }
    case "limit": {
      const a = num(args[1]), f = fx(args[0]);
      try { const L = C.laurent(args[0], {}, a, 2); console.log("series:", L.o === 0 ? "limit = " + nice(L.c[0]) + " (" + L.c[0] + ")" : L.o > 0 ? "limit = 0" : "pole of order " + (-L.o) + " (leading coeff " + nice(L.c[0]) + ")"); }
      catch (e) { console.log("series failed:", e.message); }
      [1e-2, 1e-4, 1e-6].forEach(h => console.log("  f(a−" + h + ") =", f(a - h), "  f(a+" + h + ") =", f(a + h)));
      break;
    }
    case "deriv": { const a = num(args[1]); const c = C.taylor(args[0], {}, a, 3); console.log("f(a) =", nice(c[0]), " f'(a) =", nice(c[1]), " f''(a) =", nice(2 * c[2]), " [", c.join(", "), "]"); break; }
    case "int": { const v = C.integrate(fx(args[0]), num(args[1]), num(args[2])); console.log("∫ =", v, " ≈", nice(v)); break; }
    case "extrema": {
      const f = fx(args[0]), a = num(args[1]), b = num(args[2]);
      C.findExtrema(f, a, b).forEach(e => console.log("local", e.type, "at x =", nice(e.x), " f =", nice(e.y)));
      console.log("roots:", C.findRoots(f, a, b).map(nice).join(", ") || "none");
      console.log("inflections:", C.findInflections(f, a, b).map(p => "(" + nice(p.x) + ", " + nice(p.y) + ")").join(", ") || "none");
      break;
    }
    case "minmax": {
      const f = fx(args[0]), a = num(args[1]), b = num(args[2]);
      const cands = [{ x: a, why: "endpoint" }, { x: b, why: "endpoint" }].concat(C.findExtrema(f, a, b).map(e => ({ x: e.x, why: "local " + e.type })));
      cands.forEach(c => console.log("x =", nice(c.x), "(" + c.why + ")  f =", nice(f(c.x))));
      const ys = cands.map(c => f(c.x)); console.log("global max =", nice(Math.max(...ys)), " global min =", nice(Math.min(...ys)));
      break;
    }
    default: console.log("unknown command; see the header of tools/emcalc.js");
  }
} catch (e) { console.log("ERROR:", e.message); process.exit(1); }
