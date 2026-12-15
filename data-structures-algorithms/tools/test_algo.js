// Tests for assets/dsa-algo.js (DSA.eng.algo). Run via: node tools/engine_test.js
var DSA = require("./load.js");
var eq = __T.eq;
var A = DSA.eng.algo;
if (!A) { eq("dsa-algo.js loaded", false, true); return; }

// DP
eq("lcs len", A.lcs("ABCBDAB", "BDCABA").len, 4);
eq("lcs str (CLRS tie ↑)", A.lcs("ABCBDAB", "BDCABA").str, "BCBA");
eq("edit kitten→sitting", A.editDist("kitten", "sitting").dist, 3);
eq("mcm 10 20 30 40 30", A.mcm([10, 20, 30, 40, 30]).cost, 30000);
eq("mcm 40 20 30 10 30", A.mcm([40, 20, 30, 10, 30]).cost, 26000);
eq("mcm paren CLRS", A.mcm([30, 35, 15, 5, 10, 20, 25]).paren, "((A1(A2A3))((A4A5)A6))");
eq("mcm CLRS cost", A.mcm([30, 35, 15, 5, 10, 20, 25]).cost, 15125);
var K = A.knap01(5, [{ w: 2, v: 3 }, { w: 3, v: 4 }, { w: 4, v: 5 }, { w: 5, v: 6 }]);
eq("knap01 best", K.best, 7);
eq("knap01 items", K.chosen, [1, 2]);
eq("coin ways 1 2 5 → 5", A.coinWays([1, 2, 5], 5).ways, 4);
eq("coin ways 1 2 5 → 11", A.coinWays([1, 2, 5], 11).ways, 11);
var CM = A.coinMin([1, 3, 4], 6);
eq("coin min 1 3 4 → 6", CM.min, 2);
eq("coin min used", CM.used.slice().sort(), [3, 3]);
var L = A.lis([10, 9, 2, 5, 3, 7, 101, 18]);
eq("lis len", L.len, 4);
eq("lis seq", L.seq, [2, 5, 7, 101]);
eq("rod cut CLRS n=8", A.rodCut([1, 5, 8, 9, 10, 17, 17, 20], 8).best, 22);
eq("rod cut CLRS n=4", A.rodCut([1, 5, 8, 9, 10, 17, 17, 20], 4).best, 10);
var SS = A.subsetSum([3, 34, 4, 12, 5, 2], 9);
eq("subset sum 9", SS.possible, true);
eq("subset sum 30", A.subsetSum([3, 34, 4, 12, 5, 2], 30).possible, false);
eq("subset sum subset adds", SS.subset.reduce(function (s, x) { return s + x; }, 0), 9);
// OBST: keys 10 20 30 40, freq 4 2 6 3 → cost 26 (root 30)
var O = A.obst([4, 2, 6, 3]);
eq("obst cost", O.cost, 26);
eq("obst root", O.root[1][4], 3);
eq("obst 3 keys 34 8 50", A.obst([34, 8, 50]).cost, 142);

// Greedy
var acts = [[1, 4], [3, 5], [0, 6], [5, 7], [3, 9], [5, 9], [6, 10], [8, 11], [8, 12], [2, 14], [12, 16]].map(function (x, i) { return { name: "a" + (i + 1), s: x[0], f: x[1] }; });
var AS = A.activity(acts);
eq("activity count", AS.count, 4);
eq("activity chosen", AS.selected, ["a1", "a4", "a8", "a11"]);
var J = A.jobSeq([{ name: "J1", d: 2, p: 100 }, { name: "J2", d: 1, p: 19 }, { name: "J3", d: 2, p: 27 }, { name: "J4", d: 1, p: 25 }, { name: "J5", d: 3, p: 15 }]);
eq("job profit", J.profit, 142);
eq("job slots", J.slots, ["J3", "J1", "J5"]);
eq("frac knap", A.fracKnap(50, [{ name: "a", w: 10, v: 60 }, { name: "b", w: 20, v: 100 }, { name: "c", w: 30, v: 120 }]).total, 240);
eq("opt merge", A.optMerge([20, 30, 10, 5, 30]).cost, 205);
var H = A.huffman([{ sym: "a", f: 45 }, { sym: "b", f: 13 }, { sym: "c", f: 12 }, { sym: "d", f: 16 }, { sym: "e", f: 9 }, { sym: "f", f: 5 }]);
eq("huffman total", H.total, 224);
eq("huffman avg", H.avg, 2.24);
eq("huffman codes CLRS", H.codes.map(function (c) { return c.sym + "=" + c.code; }).join(" "), "a=0 b=101 c=100 d=111 e=1101 f=1100");
eq("huffman fixed", H.fixed, 300);

// Master theorem
eq("master 2 2 1 0", A.master(2, 2, 1, 0).result, "Θ(n log n)");
eq("master 7 2 2 0", A.master(7, 2, 2, 0).result, "Θ(n^(log_2 7))");
eq("master 1 2 0 0", A.master(1, 2, 0, 0).result, "Θ(log n)");
eq("master 2 2 1 -1", A.master(2, 2, 1, -1).result, "Θ(n log log n)");
eq("master 2 2 1 1", A.master(2, 2, 1, 1).result, "Θ(n log^2 n)");
eq("master 2 2 0 0", A.master(2, 2, 0, 0).result, "Θ(n)");
eq("master 1 2 1 0", A.master(1, 2, 1, 0).result, "Θ(n)");
eq("master 4 2 2 0", A.master(4, 2, 2, 0).result, "Θ(n^2 log n)");
eq("master 3 4 1 1 (case 3)", A.master(3, 4, 1, 1).result, "Θ(n log n)");
eq("master 2 2 1 -2", A.master(2, 2, 1, -2).result, "Θ(n)");
eq("master not applicable", A.master(0.5, 2, 1, 0).applicable, false);

// Binary search
var arr = [2, 4, 4, 4, 7, 9];
eq("bsearch first", A.bsearch(arr, 4, "first").index, 1);
eq("bsearch last", A.bsearch(arr, 4, "last").index, 3);
eq("bsearch classic", A.bsearch(arr, 4, "classic").index, 2);
eq("bsearch lower 5", A.bsearch(arr, 5, "lower").index, 4);
eq("bsearch missing", A.bsearch(arr, 8, "classic").index, -1);
eq("bsearch worst comps n=7", A.bsearch([1, 2, 3, 4, 5, 6, 7], 7, "classic").comps, 3);

// expression compiler (growth plot)
eq("compile n*log2(n)", A.compile("n*log2(n)")(8), 24);
eq("compile 2^n", A.compile("2^n")(10), 1024);
eq("compile implicit", A.compile("n log2(n)")(16), 64);
eq("compile fact", A.compile("fact(5) + n!")(3), 126);
eq("compile right-assoc ^", A.compile("2^3^2")(1), 512);
