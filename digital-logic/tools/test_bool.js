// Boolean engine checks against textbook values (Mano, Roth).
var DL = require("./load.js"), B = DL.eng.bool, T = global.__T;
function fn(s, v) { return B.parseFunction(s, v); }
// parsing
T.eq("juxtaposition", fn("AB'C + A'(B+C)").ones, [1, 2, 3, 5]);
T.eq("vars sorted", fn("x2 + x10 x1").vars, ["x1", "x2", "x10"]);
T.eq("xor chain", fn("A ^ B ^ C").ones, [1, 2, 4, 7]);
T.eq("xnor", fn("A ⊙ B").ones, [0, 3]);
T.eq("nand", fn("A ↑ B").ones, [0, 1, 2]);
T.eq("nor words", fn("A nor B").ones, [0]);
T.eq("prefix not", fn("~(A+B)").ones, [0]);
T.eq("header vars", fn("F(A,B,C) = Σm(1,3,5) + d(7)").dcs, [7]);
T.eq("maxterms", fn("F(A,B,C) = ΠM(0,4,6)").ones, [1, 2, 3, 5, 7]);
T.eq("tv", fn("tv 0110").ones, [1, 2]);
T.eq("const", fn("A + 1").ones, [0, 1]);
// QM / minimisation
var r = B.minimize(3, [0, 1, 2, 5, 6, 7], [], "sop");
T.eq("cyclic PIs", r.useful.length, 6);
T.eq("cyclic EPIs", r.epis.length, 0);
T.eq("cyclic covers", r.covers.map(function (c) { return B.sopStr(c, ["A", "B", "C"]); }).sort(), ["AC + A′B′ + BC′", "AB + A′C′ + B′C"].map(function(s){return s;}).sort());
var m1 = B.minimize(4, [0, 1, 2, 8, 10, 11, 14, 15], [], "sop");
T.eq("Mano QM", B.sopStr(m1.best, ["w", "x", "y", "z"]), "wy + w′x′y′ + x′z′");
var m2 = B.minimize(4, [1, 3, 7, 11, 15], [0, 2, 5], "sop");
T.eq("Mano dc covers", m2.covers.length, 2);
T.eq("Mano dc", m2.covers.map(function (c) { return B.sopStr(c, ["w", "x", "y", "z"]); }).sort(), ["w′x′ + yz", "w′z + yz"]);
var m3 = B.minimize(4, [1, 3, 7, 11, 15], [0, 2, 5], "pos");
T.eq("Mano dc POS", B.posStr(m3.best, ["w", "x", "y", "z"]), "(w′ + y)z");
var m4 = B.minimize(4, [0, 2, 4, 5, 6, 7, 8, 10, 13, 15], [], "sop");
T.eq("4-var two covers", m4.covers.map(function (c) { return B.sopStr(c, ["A", "B", "C", "D"]); }).sort(), ["A′B + BD + B′D′", "A′D′ + BD + B′D′"]);
T.eq("parity no groups", B.minimize(3, [1, 2, 4, 7], [], "sop").cost, [4, 12]);
T.eq("all ones", B.sopStr(B.minimize(2, [0, 1, 2, 3], [], "sop").best, ["A", "B"]), "1");
T.eq("no ones", B.sopStr(B.minimize(2, [], [], "sop").best, ["A", "B"]), "0");
// dc-only PI not counted
var m5 = B.minimize(3, [0], [6, 7], "sop");
T.eq("dc-only PI dropped", [m5.pis.length, m5.useful.length], [2, 1]);
// hazards: F = AB + A'C
var hz = B.hazards(3, [1, 3, 6, 7], ["11-", "0-1"], B.minimize(3, [1, 3, 6, 7], [], "sop").pis);
T.eq("hazard fix", hz.fixes, ["-11"]);
// Post
T.eq("post nand", B.post([1, 1, 1, 0], 2), { t0: false, t1: false, selfDual: false, monotone: false, linear: false });
T.eq("post maj selfdual", B.post(fn("AB+BC+CA").tv, 3).selfDual, true);
T.eq("anf or", B.anfStr([0, 1, 1, 1], 2, ["A", "B"]), "A ⊕ B ⊕ AB");
// dual / complement printing
T.eq("dual", B.toStr(B.dual(B.parseExpr("A(B + C')"))), "A + BC′");
T.eq("complement", B.toStr(B.complement(B.parseExpr("A(B + C')"))), "A′ + B′C");
// random brute-force: minimal cost equals exhaustive search over subsets of useful PIs
var seed = 7; function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
var bad = 0;
for (var t = 0; t < 150; t++) {
  var n = 3 + (t % 2), N = 1 << n, ones = [], dcs = [];
  for (var i = 0; i < N; i++) { var x = rnd(); if (x < 0.45) ones.push(i); else if (x < 0.55) dcs.push(i); }
  var R = B.minimize(n, ones, dcs, "sop"), U = R.useful, best = null, count = 0;
  if (U.length > 16) continue;
  for (var s = 0; s < (1 << U.length); s++) {
    var cov = {}, terms = 0, lit = 0;
    for (var j = 0; j < U.length; j++) if (s >> j & 1) { terms++; lit += B.lits(U[j].pat); U[j].ms.forEach(function (m) { cov[m] = 1; }); }
    if (!ones.every(function (m) { return cov[m]; })) continue;
    var c = [terms, lit];
    if (!best || c[0] < best[0] || (c[0] === best[0] && c[1] < best[1])) { best = c; count = 1; } else if (c[0] === best[0] && c[1] === best[1]) count++;
  }
  if (!best) best = [0, 0], count = 1;
  if (best[0] !== R.cost[0] || best[1] !== R.cost[1] || count !== R.covers.length) bad++;
}
T.eq("random minimal covers vs brute force", bad, 0);
