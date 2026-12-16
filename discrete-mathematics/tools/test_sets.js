// Sets, relations, functions, posets, lattices (dm-sets.js).
var DM = require("./load.js"), S = DM.eng.sets, T = global.__T;
function cnt(n, key) { var r = S.relCounts(n).filter(function (x) { return x.key === key; })[0]; return r.v === null ? null : r.v.toString(); }
T.eq("rel all n=3", cnt(3, "all"), "512");
T.eq("rel reflexive n=3", cnt(3, "reflexive"), "64");
T.eq("rel symmetric n=3", cnt(3, "symmetric"), "64");
T.eq("rel antisymmetric n=3", cnt(3, "antisymmetric"), "216");
T.eq("rel asymmetric n=3", cnt(3, "asymmetric"), "27");
T.eq("rel equivalence n=3", cnt(3, "equivalence"), "5");
T.eq("rel partial orders n=3", cnt(3, "partialOrder"), "19");
T.eq("rel transitive n=3", cnt(3, "transitive"), "171");
T.eq("rel reflexive+symmetric n=4", cnt(4, "reflSym"), "64");
T.eq("rel partial orders n=4", cnt(4, "partialOrder"), "219");
T.eq("rel transitive n=4", cnt(4, "transitive"), "3994");
T.eq("rel equivalence n=5", cnt(5, "equivalence"), "52");
T.eq("rel neither refl nor irrefl n=2", cnt(2, "neither"), "8");
// brute force agrees with every formula for n = 0..4
[0, 1, 2, 3, 4].forEach(function (n) {
  var b = S.bruteRel(n);
  S.relCounts(n).forEach(function (r) { if (n === 0 && r.key === "neither") return; T.eq("brute rel n=" + n + " " + r.key, b[r.key].toString(), r.v.toString()); });
});
T.eq("Bell numbers", [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return S.bell(n).toString(); }), ["1", "1", "2", "5", "15", "52", "203", "877", "4140"]);
T.eq("S(5,2)", S.stirling2(5, 2).toString(), "15");
T.eq("S(6,3)", S.stirling2(6, 3).toString(), "90");
function fc(n, m, key) { return S.funcCounts(n, m).filter(function (x) { return x.key === key; })[0].v.toString(); }
T.eq("functions 3->2", fc(3, 2, "all"), "8");
T.eq("onto 4->3", fc(4, 3, "surj"), "36");
T.eq("onto 5->3", fc(5, 3, "surj"), "150");
T.eq("one-one 3->5", fc(3, 5, "inj"), "60");
T.eq("bijections 4->4", fc(4, 4, "bij"), "24");
T.eq("partial 2->3", fc(2, 3, "partial"), "16");
var bf = S.bruteFunc(5, 3);
T.eq("brute onto 5->3", bf.surj.toString(), "150");
T.eq("binary ops n=2", S.opCounts(2).map(function (x) { return x.v.toString(); }), ["16", "8", "4", "4", "4"]);
T.eq("brute ops n=3 = formulas", Object.keys(S.bruteOps(3)).map(function (k) { return S.bruteOps(3)[k].toString(); }), S.opCounts(3).map(function (x) { return x.v.toString(); }));
// relation properties
var R = S.parseRel("A = {1,2,3}\nR = {(1,1),(2,2),(3,3),(1,2),(2,1)}"), pm = S.propMap(R.rels.R);
T.eq("equivalence relation", [pm.equivalence, pm.antisymmetric, pm.partialOrder], [true, false, false]);
T.eq("classes", S.classes(R.rels.R), [[0, 1], [2]]);
var E = S.parseRel("A = {1,2,3}\nR = {}".replace("R = {}", "R: a < 0"));
var pe = S.propMap(E.rels.R);
T.eq("empty relation", [pe.reflexive, pe.irreflexive, pe.symmetric, pe.antisymmetric, pe.asymmetric, pe.transitive], [false, true, true, true, true, true]);
var dv = S.parseRel("A = 1..6\nR: a | b"), pd = S.propMap(dv.rels.R);
T.eq("divisibility is a partial order, not total", [pd.partialOrder, pd.totalOrder], [true, false]);
var cg = S.parseRel("A = 0..8\nR(x, y) := (x - y) % 3 = 0");
T.eq("congruence mod 3 classes", S.classes(cg.rels.R).length, 3);
var w = S.parseRel("A = {1,2,3,4}\nR = {(1,2),(2,3),(3,4)}");
T.eq("Warshall chain closure", S.pairsOf(S.warshall(w.rels.R).M, w.A).length, 6);
var w2 = S.parseRel("A = {a,b,c}\nR = {(a,b),(b,a),(b,c)}");
T.eq("Warshall closure with cycle", S.pairsOf(S.warshall(w2.rels.R).M, w2.A), ["(a, a)", "(a, b)", "(a, c)", "(b, a)", "(b, b)", "(b, c)"]);
var cp = S.parseRel("A = {1,2,3}\nR = {(1,2),(2,3)}\nS = {(2,1),(3,3)}");
T.eq("composition R then S", S.pairsOf(S.compose(cp.rels.R, cp.rels.S), cp.A), ["(1, 1)", "(2, 3)"]);
// posets and lattices
function P(t) { var q = S.parsePoset(t); return S.poset(q.els, q.L); }
var d30 = P("D(30)");
T.eq("D30 Boolean", [d30.isLattice, d30.distributive, d30.complemented, d30.boolean], [true, true, true, true]);
var d12 = P("D(12)");
T.eq("D12 distributive, not complemented", [d12.isLattice, d12.distributive, d12.complemented, d12.boolean], [true, true, false, false]);
T.eq("D36 not Boolean", P("D(36)").boolean, false);
var n5 = P("hasse: 0-a, a-b, b-1, 0-c, c-1");
T.eq("N5", [n5.isLattice, n5.distributive, n5.modular, n5.witness.type], [true, false, false, "N5"]);
var m3 = P("hasse: 0-a, 0-b, 0-c, a-1, b-1, c-1");
T.eq("M3", [m3.isLattice, m3.distributive, m3.modular, m3.witness.type, m3.complemented], [true, false, true, "M3", true]);
T.eq("M3 complements not unique", m3.complements[m3.els.indexOf("a")].length, 2);
T.eq("2x2 grid linear extensions", P("hasse: 0-a, 0-b, a-1, b-1").linext.toString(), "2");
T.eq("antichain of 3 linear extensions", P("A = {1,2,3}\norder: a = b").linext.toString(), "6");
T.eq("P({a,b,c}) linear extensions", P("P({a,b,c})").linext.toString(), "48");
T.eq("P({a,b,c}) height/width", [P("P({a,b,c})").height, P("P({a,b,c})").width], [4, 3]);
var nl = P("hasse: a-c, a-d, b-c, b-d");
T.eq("bowtie not a lattice", nl.isLattice, false);
T.eq("bowtie minimal/maximal", [nl.minimal.length, nl.maximal.length, nl.least, nl.greatest], [2, 2, -1, -1]);
var q = S.parsePoset("A = {2,3,4,6,12,18}\norder: a | b"), pp = S.poset(q.els, q.L);
var bd = S.bounds(pp, [q.els.indexOf("2"), q.els.indexOf("3")]);
T.eq("lub{2,3} in {2,3,4,6,12,18}", q.els[bd.lub], "6");
T.eq("glb{2,3} does not exist", bd.glb, -1);
var bd2 = S.bounds(pp, [q.els.indexOf("4"), q.els.indexOf("6")]);
T.eq("lub{4,6} = 12, glb = 2", [q.els[bd2.lub], q.els[bd2.glb]], ["12", "2"]);
T.eq("chain is distributive", P("A = 1..5\norder: a <= b").distributive, true);
T.eq("D(n) covers count D12", P("D(12)").covers.length, 7);
// functions
var f = S.parseFunc("A = {1,2,3}\nB = {a,b,c}\nf = {(1,a),(2,c),(3,b)}"), fi = S.funcInfo(f.f);
T.eq("bijection", [fi.isFunction, fi.injective, fi.surjective, fi.bijective], [true, true, true, true]);
var f2 = S.parseFunc("A = 0..6\nB = 0..6\nf(x) = (2*x + 1) % 7"), fi2 = S.funcInfo(f2.f);
T.eq("2x+1 mod 7 bijective", fi2.bijective, true);
var f3 = S.parseFunc("A = -2..2\nB = 0..4\nf(x) = x^2"), fi3 = S.funcInfo(f3.f);
T.eq("x^2 not injective, not onto", [fi3.isFunction, fi3.injective, fi3.surjective], [true, false, false]);
var f4 = S.parseFunc("A = {1,2,3}\nB = {a,b}\nf = {(1,a),(1,b),(2,a)}"), fi4 = S.funcInfo(f4.f);
T.eq("not a function", [fi4.isFunction, fi4.missing, fi4.multi], [false, ["3"], ["1"]]);
