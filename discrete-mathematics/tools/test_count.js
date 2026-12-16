// Combinatorics engine: counting functions, calculator, recurrences, generating functions, integer solutions.
var DM = require("./load.js"), C = DM.eng.count, T = global.__T;
function ev(s) { return C.qStr(C.evalExpr(s)); }
function seq(t, n) { return C.recTerms(C.recParse(t), n).map(function (x) { return C.qStr(x.v); }).join(" "); }
function solve(t) { var r = C.recSolve(t); return r.closed + (r.verified ? "" : " [unverified]"); }
function gf(t, N) { return C.gfEval(t, N).coef.map(C.qStr).join(" "); }
function ie(t) { var r = C.ieCount(t); return [String(r.count), r.brute, r.pie ? String(r.pie.total) : null]; }

// --- counting functions ---
T.eq("C(10,3)", ev("C(10,3)"), "120");
T.eq("C(52,5)", ev("C(52,5)"), "2598960");
T.eq("C(5,7)=0", ev("C(5,7)"), "0");
T.eq("C(-3,2) generalised", ev("C(-3,2)"), "6");
T.eq("P(10,3)", ev("P(10,3)"), "720");
T.eq("10!", ev("10!"), "3628800");
T.eq("0!", ev("0!"), "1");
T.eq("7!!", ev("7!!"), "105");
T.eq("D(0..8)", [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return String(C.derange(n)); }).join(" "), "1 0 1 2 9 44 265 1854 14833");
T.eq("Cat(0..9)", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return String(C.catalan(n)); }).join(" "), "1 1 2 5 14 42 132 429 1430 4862");
T.eq("Bell(0..8)", [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return String(C.bell(n)); }).join(" "), "1 1 2 5 15 52 203 877 4140");
T.eq("p(0..10)", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return String(C.partitions(n)); }).join(" "), "1 1 2 3 5 7 11 15 22 30 42");
T.eq("p(100)", String(C.partitions(100)), "190569292");
T.eq("S(5,2)", ev("S(5,2)"), "15");
T.eq("S(n,2)=2^(n-1)-1", ev("S(9,2)"), String(Math.pow(2, 8) - 1));
T.eq("S(6,5)=C(6,2)", ev("S(6,5)"), "15");
T.eq("S(7,3)", ev("S(7,3)"), "301");
T.eq("s(5,2)", ev("s(5,2)"), "50");
T.eq("s(4,1)=3!", ev("s(4,1)"), "6");
T.eq("sum s(n,k)=n!", ev("sum(k=0..6, s(6,k))"), "720");
T.eq("surj(5,3)", ev("surj(5,3)"), "150");
T.eq("surj = k!S(n,k)", ev("surj(7,4) - 4!*S(7,4)"), "0");
T.eq("surj(3,5)=0", ev("surj(3,5)"), "0");
T.eq("phi(36)", ev("phi(36)"), "12");
T.eq("phi(97)", ev("phi(97)"), "96");
T.eq("phi(1)", ev("phi(1)"), "1");
T.eq("F(30)", ev("F(30)"), "832040");
T.eq("F(0)", ev("F(0)"), "0");
T.eq("multi(6;2,2,2)", ev("multi(6;2,2,2)"), "90");
T.eq("MISSISSIPPI", ev("multi(11;1,4,4,2)"), "34650");
T.eq("multi without n", ev("multi(2,3)"), "10");
T.eq("pk(10,3) exactly 3 parts", ev("pk(10,3)"), "8");
T.eq("p(10,3) at most 3 parts", ev("p(10,3)"), "14");
T.eq("gcd/lcm", ev("gcd(84,36)") + "," + ev("lcm(4,6,10)"), "12,60");
T.eq("sum binomials", ev("sum(k=0..10, C(10,k))"), "1024");
T.eq("alternating sum", ev("sum(k=0..7, (-1)^k*C(7,k))"), "0");
T.eq("sum k C(n,k) = n 2^(n-1)", ev("sum(k=0..9, k*C(9,k))"), String(9 * 256));
T.eq("Vandermonde", ev("sum(k=0..4, C(5,k)*C(6,4-k))"), ev("C(11,4)"));
T.eq("hockey stick", ev("sum(i=3..10, C(i,3))"), ev("C(11,4)"));
T.eq("rational arithmetic", ev("2^-3 + 1/2"), "5/8");
T.eq("implicit multiplication", ev("C(5,2)C(4,1)"), "40");
T.eq("D(n) ≈ n!/e rounding", ev("D(10)"), "1334961");
T.eq("derangement recurrence", ev("D(9) - (9*D(8) - 1)"), "0");
T.eq("circular perms", ev("(6-1)!"), "120");
T.eq("necklaces 7 beads distinct", ev("6!/2"), "360");
T.eq("stars and bars", ev("C(10+4-1, 4-1)"), "286");
T.eq("perfect matchings K8", ev("7!!"), "105");
var L = C.evalLines("n = 8\nk = 3\nways: C(n,k)\nbad(1");
T.eq("assignment lines", C.qStr(L[2].value), "56");
T.eq("error line reported", !!L[3].error, true);
T.eq("table D", C.tableSpec("D 0..5").rows.map(function (r) { return C.qStr(r.v); }).join(" "), "1 0 1 2 9 44");
T.eq("table C(6,k)", C.tableSpec("C(6,k) k=0..6").rows.map(function (r) { return C.qStr(r.v); }).join(" "), "1 6 15 20 15 6 1");

// --- recurrences: terms ---
T.eq("Fibonacci terms", seq("a(n) = a(n-1) + a(n-2)\na(0) = 0, a(1) = 1", 10), "0 1 1 2 3 5 8 13 21 34 55");
T.eq("T(n)=2T(n/2)+n", C.recTerms(C.recParse("T(n) = 2T(n/2) + n\nT(1) = 1"), [1, 2, 4, 8, 16, 32]).map(function (x) { return C.qStr(x.v); }).join(" "), "1 4 12 32 80 192");
T.eq("derangement recurrence terms", seq("D(n) = (n-1)(D(n-1) + D(n-2))\nD(1) = 0, D(2) = 1", 8), "0 1 2 9 44 265 1854 14833");
T.eq("bit strings no 00", seq("a(n) = a(n-1) + a(n-2), n >= 3\na(1) = 2, a(2) = 3", 8), "2 3 5 8 13 21 34 55");
T.eq("Catalan convolution", seq("c(n) = sum(i=0..n-1, c(i)*c(n-1-i))\nc(0) = 1", 7), "1 1 2 5 14 42 132 429");
T.eq("a_0 notation", seq("a(n) = 2a(n-1)\na0 = 3", 3), "3 6 12 24");

// --- recurrences: closed forms ---
T.eq("distinct roots", solve("a(n) = 5a(n-1) - 6a(n-2)\na(0) = 1, a(1) = 4"), "2·3^n − 2^n");
T.eq("repeated root", solve("a(n) = 4a(n-1) - 4a(n-2)\na(0) = 1, a(1) = 6"), "2^n + 2·n·2^n");
T.eq("Hanoi", solve("a(n) = 2a(n-1) + 1\na(1) = 1"), "2^n − 1");
T.eq("sum 1..n", solve("a(n) = a(n-1) + n\na(0) = 0"), "(1/2)·n + (1/2)·n^2");
T.eq("sum 1..n + a0", solve("a(n) = a(n-1) + n\na(0) = 3"), "3 + (1/2)·n + (1/2)·n^2");
T.eq("forcing 2^n", solve("a(n) = 3a(n-1) + 2^n\na(0) = 1"), "3·3^n − 2·2^n");
T.eq("forcing n·2^n on root 2", solve("a(n) = 2a(n-1) + n*2^n\na(0) = 1"), "2^n + (1/2)·n·2^n + (1/2)·n^2·2^n");
T.eq("negative root", solve("a(n) = a(n-1) + 2a(n-2)\na(0) = 2, a(1) = 7"), "3·2^n − (−1)^n");
T.eq("Binet exact", solve("F(n) = F(n-1) + F(n-2)\nF(0) = 0, F(1) = 1"), "(√5/5)·((1 + √5)/2)^n − (√5/5)·((1 − √5)/2)^n");
T.eq("complex roots", solve("a(n) = -a(n-2)\na(0) = 1, a(1) = 0"), "(1/2)·i^n + (1/2)·(−i)^n");
var rp = C.recSolve("a(n) = 6a(n-1) - 9a(n-2) + 3^n\na(0) = 1, a(1) = 1");
T.eq("particular form, double root", rp.partForm, "n^2·P0·3^n");
T.eq("particular solution", rp.particular, "(1/2)·n^2·3^n");
T.eq("closed with double root forcing verified", rp.verified, true);
var rp2 = C.recSolve("a(n) = 2a(n-1) + 3^n + n\na(0) = 0");
T.eq("particular form two parts", rp2.partForm, "(P0 + P1·n) + P2·3^n");
T.eq("homogeneous char poly roots", C.recSolve("a(n) = 7a(n-1) - 10a(n-2)\na(0)=2, a(1)=1").hRoots.roots.map(function (r) { return r.label; }).join(","), "5,2");
T.eq("order 3", C.recSolve("a(n) = 6a(n-1) - 11a(n-2) + 6a(n-3)\na(0)=2, a(1)=5, a(2)=15").closed, "2·3^n − 2^n + 1");
T.eq("non-constant coefficient → general", C.recSolve("a(n) = n*a(n-1)\na(0) = 1").kind, "general");
var dc = C.recSolve("T(n) = 2T(n/2) + n\nT(1) = 1");
T.eq("divide and conquer k-form", dc.sub.closed, "2^k + k·2^k");
T.eq("divide and conquer n-form", dc.nForm, "n + n·log₂ n");
var dc2 = C.recSolve("T(n) = 7T(n/2) + n^2\nT(1) = 1");
T.eq("Strassen-like n-form", dc2.nForm, "(7/3)·n^(log₂ 7) − (4/3)·n^2");
T.eq("master case 1", /Case 1/.test(dc2.master.text), true);
T.eq("binary search master case 2", /Case 2/.test(C.recSolve("T(n) = T(n/2) + 1\nT(1) = 1").master.text), true);

// --- generating functions ---
T.eq("[x^10] 1/(1-x)^4", C.qStr(C.gfEval("1/(1-x)^4", 10).coef[10]), "286");
T.eq("(1+x+x^2)^3", gf("(1+x+x^2)^3", 6), "1 3 6 7 6 3 1");
T.eq("x/(1-x-x^2) Fibonacci", gf("x/(1-x-x^2)", 10), "0 1 1 2 3 5 8 13 21 34 55");
T.eq("Catalan GF", gf("(1 - sqrt(1-4x))/(2x)", 9), "1 1 2 5 14 42 132 429 1430 4862");
T.eq("x/(1-x)^2 = n", gf("x/(1-x)^2", 6), "0 1 2 3 4 5 6");
T.eq("exp(x)", gf("exp(x)", 4), "1 1 1/2 1/6 1/24");
T.eq("(1+x)^-1 alternating", gf("(1+x)^-1", 5), "1 -1 1 -1 1 -1");
T.eq("(1+x)^(1/2)", gf("(1+x)^(1/2)", 3), "1 1/2 -1/8 1/16");
T.eq("change for 10 with 1,2,5", C.qStr(C.gfEval("1/((1-x)(1-x^2)(1-x^5))", 10).coef[10]), "10");
T.eq("distinct parts = odd parts", C.qStr(C.gfEval("(1+x)(1+x^2)(1+x^3)(1+x^4)(1+x^5)(1+x^6)(1+x^7)(1+x^8)", 8).coef[8]), C.qStr(C.gfEval("1/((1-x)(1-x^3)(1-x^5)(1-x^7))", 8).coef[8]));
var sg = C.gfEval("seq: 1, 3, 9, 27", 6);
T.eq("BM 1,3,9,27 → 1/(1−3x)", C.polyStr(sg.rational.P) + " | " + C.polyStr(sg.rational.Q, "x", false, true), "1 | 1 − 3x");
T.eq("BM extends sequence", sg.coef.map(C.qStr).join(" "), "1 3 9 27 81 243 729");
var bm = C.berlekampMassey([0, 1, 1, 2, 3, 5, 8, 13].map(function (x) { return C.Q(x); }));
T.eq("BM Fibonacci length", bm.L, 2);
T.eq("rational detection recurrence", C.recFromC(C.gfEval("1/(1-x-2x^2)", 14).rational.Q), "a(n) = a(n−1) + 2a(n−2)");
T.eq("superscript input", gf("1/(1−x)²", 4), "1 2 3 4 5");

// --- integer solutions ---
T.eq("x1+x2+x3=10, xi≤4", ie("x1 + x2 + x3 = 10\nall <= 4"), ["6", 6, "6"]);
T.eq("x1+..+x4=20, x1≥2, x2≤5", ie("x1 + x2 + x3 + x4 = 20\nx1 >= 2, x2 <= 5"), ["875", 875, "875"]);
T.eq("three dice sum 10", ie("x1 + x2 + x3 = 10\n1 <= x1 <= 6\n1 <= x2 <= 6\n1 <= x3 <= 6"), ["27", 27, "27"]);
T.eq("≤ total", ie("x + y + z <= 10"), ["286", 286, "286"]);
T.eq("strict total <", ie("x + y < 5"), ["15", 15, "15"]);
T.eq("weighted coins", ie("a + 2b + 5c = 20"), ["29", 29, null]);
T.eq("parity and sets", ie("x1 + x2 + x3 = 12\n1 <= x1 <= 5\nx2 even\nx3 in {0, 3, 6, 9}"), ["9", 9, null]);
T.eq("positive solutions", ie("x1 + x2 + x3 + x4 = 12\nall >= 1"), [ev("C(11,3)"), 165, "165"]);
T.eq("multiple of", ie("x + y = 12\nx multiple of 3"), ["5", 5, null]);
T.eq("no solutions", ie("x + y = 3\nx >= 2, y >= 2"), ["0", 0, "0"]);
T.eq("ieCount pie term count", C.ieCount("x1 + x2 + x3 = 10\nall <= 4").pie.terms.map(function (t) { return t.txt; }).join(" "), "C(12, 2) 3·C(7, 2) 3·C(2, 2)");

// --- validators ---
T.eq("validate comb ok", DM.validate["comb-calc"]("C(10,3)\nD(5)", {}), []);
T.eq("validate comb error", DM.validate["comb-calc"]("C(10", {}).length, 1);
T.eq("validate rec ok", DM.validate["rec-solve"]("a(n)=2a(n-1)+1\na(0)=0", {}), []);
T.eq("validate rec missing init", DM.validate["rec-solve"]("a(n)=2a(n-1)", {}).length, 1);
T.eq("validate gf", DM.validate["gf-calc"]("1/(1-x)\n1/x", {}).length, 1);
T.eq("validate ie", DM.validate["ie-count"]("x + y = 5", {}), []);
