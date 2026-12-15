// Tests for assets/dsa-ds.js — run through tools/engine_test.js
var DSA = require("./load.js"), eq = __T.eq, E = DSA.eng.ds;
// sorting: all algorithms sort; known counts
var A = [5, 2, 4, 6, 1, 3];
["bubble", "selection", "insertion", "merge", "quick", "quick-hoare", "heap", "counting", "radix", "shell"].forEach(function (al) {
  eq("sorts " + al, E.sortTrace(A, al).sorted, [1, 2, 3, 4, 5, 6]);
  eq("sorts dup " + al, E.sortTrace([3, 1, 3, 0, 2, 2, 9, 1], al).sorted, [0, 1, 1, 2, 2, 3, 3, 9]);
});
eq("insertion shifts = inversions", E.sortTrace(A, "insertion").swaps, 9);
eq("bubble swaps = inversions", E.sortTrace(A, "bubble").swaps, 9);
eq("selection comps", E.sortTrace(A, "selection").comps, 15);
eq("bubble early exit sorted", E.sortTrace([1, 2, 3, 4, 5], "bubble").comps, 4);
eq("bubble pass1", E.sortTrace(A, "bubble").passes[0].a, [2, 4, 5, 1, 3, 6]);
eq("selection pass2", E.sortTrace(A, "selection").passes[1].a, [1, 2, 4, 6, 5, 3]);
eq("insertion pass3", E.sortTrace(A, "insertion").passes[2].a, [2, 4, 5, 6, 1, 3]);
// CLRS Lomuto partition 2 8 7 1 3 5 6 4 → 2 1 3 4 7 5 6 8
eq("lomuto first partition", E.sortTrace([2, 8, 7, 1, 3, 5, 6, 4], "quick").passes[0].a, [2, 1, 3, 4, 7, 5, 6, 8]);
eq("merge comps 8 sorted", E.sortTrace([1, 2, 3, 4, 5, 6, 7, 8], "merge").comps, 12);
eq("radix pass1", E.sortTrace([170, 45, 75, 90, 802, 24, 2, 66], "radix").passes[0].a, [170, 90, 802, 2, 24, 45, 75, 66]);
// BST
var b = E.bstBuild([50, 30, 70, 20, 40, 60, 80], "bst");
eq("bst pre", b.pre, [50, 30, 20, 40, 70, 60, 80]);
eq("bst post", b.post, [20, 40, 30, 60, 80, 70, 50]);
eq("bst height", b.height, 2);
var bd = E.bstBuild([50, 30, 70, 20, 40, 60, 80], "bst", [["del", 50]]);
eq("bst delete root succ", bd.pre, [60, 30, 20, 40, 70, 80]);
// AVL: insert 1..7 → perfect tree rooted 4
var av = E.bstBuild([1, 2, 3, 4, 5, 6, 7], "avl");
eq("avl 1..7 pre", av.pre, [4, 2, 1, 3, 6, 5, 7]);
var av2 = E.bstBuild([30, 20, 25], "avl");
eq("avl LR", av2.pre, [25, 20, 30]);
eq("avl LR log", av2.log.some(function (l) { return /^LR/.test(l); }), true);
var av3 = E.bstBuild([10, 20, 30, 40, 50, 25], "avl");
eq("avl classic", av3.level, [30, 20, 40, 10, 25, 50]);
// heaps
eq("floyd CLRS", E.heapBuild([4, 1, 3, 2, 16, 9, 10, 14, 8, 7], "max", "floyd").arr, [16, 14, 10, 8, 7, 9, 3, 2, 4, 1]);
eq("insert build", E.heapBuild([4, 1, 3, 2, 16, 9, 10, 14, 8, 7], "max", "insert").arr, [16, 14, 10, 8, 7, 3, 9, 1, 4, 2]);
eq("min floyd", E.heapBuild([5, 3, 8, 1, 2], "min", "floyd").arr, [1, 2, 8, 3, 5]);
eq("extract", E.heapExtract([16, 14, 10, 8, 7, 9, 3, 2, 4, 1], "max").arr, [14, 8, 10, 4, 7, 9, 3, 2, 1]);
// hashing
var hl = E.hashInsert([12, 18, 13, 2, 3, 23, 5, 15], { m: 10, method: "linear", h1: "k mod 10" });
eq("linear probing table", hl.table, [null, null, 12, 13, 2, 3, 23, 5, 18, 15]);
var hq = E.hashInsert([89, 18, 49, 58, 69], { m: 10, method: "quadratic", h1: "k mod 10" });
eq("quadratic (Weiss)", hq.table, [49, null, 58, 69, null, null, null, null, 18, 89]);
var hd = E.hashInsert([89, 18, 49, 58, 69], { m: 10, method: "double", h1: "k mod 10", h2: "7 - (k mod 7)" });
eq("double (Weiss)", hd.table, [69, null, null, 58, null, null, 49, null, 18, 89]);
var hc = E.hashInsert([15, 11, 27, 8, 12], { m: 7, method: "chain", h1: "k mod 7" });
eq("chain", hc.table, [[], [15, 8], [], [], [11], [12], [27]]);
// expressions
eq("in2post", E.in2post("a+b*(c^d-e)^(f+g*h)-i").result, "abcd^e-fgh*+^*+i-");
eq("in2post assoc", E.in2post("a-b-c").result, "ab-c-");
eq("in2post pow", E.in2post("a^b^c").result, "abc^^");
eq("in2pre", E.in2pre("(a+b)*c-d/e").result, "-*+abc/de");
eq("in2pre assoc", E.in2pre("a-b-c").result, "--abc");
eq("in2pre pow", E.in2pre("a^b^c").result, "^a^bc");
eq("eval post", E.evalFix("6 2 3 + - 3 8 2 / + * 2 ^ 3 +").value, 52);
eq("eval post compact", E.evalFix("823^/23*+51*-").value, 2);
eq("eval pre", E.evalFix("- + 7 * 4 5 + 2 0", true).value, 25);
// stack / queue
eq("stack out", E.sqRun("stack", "push 1\npush 2\npop\npush 3\npop\npop").out, [2, 3, 1]);
eq("cqueue full", E.sqRun("cqueue", "enq 1\nenq 2\nenq 3\nenq 4\nenq 5", 4).frames[4].msg.indexOf("full") >= 0, true);
eq("perm ok", E.stackPerm(4, [3, 2, 4, 1]).ok, true);
eq("perm bad", E.stackPerm(3, [3, 1, 2]).ok, false);
// trees
var t = E.fromPreIn("A B D E C F".split(" "), "D B E A F C".split(" "));
eq("pre-in post", E.trav(t, "post"), ["D", "E", "B", "F", "C", "A"]);
var t2 = E.fromPostIn("D E B F C A".split(" "), "D B E A F C".split(" "));
eq("post-in pre", E.trav(t2, "pre"), ["A", "B", "D", "E", "C", "F"]);
var t3 = E.fromLevelIn("A B C D E F".split(" "), "D B E A F C".split(" "));
eq("level-in pre", E.trav(t3, "pre"), ["A", "B", "D", "E", "C", "F"]);
eq("stats", E.treeStats(t), { nodes: 6, leaves: 3, one: 1, two: 2, height: 2 });
// array address
eq("row major", E.arrAddr(1000, 4, E.parseDims("1:10, 1:15"), [5, 7], "row").addr, 1000 + ((5 - 1) * 15 + 6) * 4);
eq("col major", E.arrAddr(1000, 4, E.parseDims("1:10, 1:15"), [5, 7], "col").addr, 1000 + ((7 - 1) * 10 + 4) * 4);
// bits
eq("bits -5", [E.bitsInfo(-5, 8).u, E.bitsInfo(-5, 8).bin], [251, "11111011"]);
eq("bits 200 signed", E.bitsInfo(200, 8).s, -56);
// recursion
var r = E.recRun("function fib(n){ if (n <= 1) return n; return fib(n-1) + fib(n-2); }", "fib(5)", ["fib"]);
eq("fib value", r.value, 5); eq("fib calls", r.calls, 15); eq("fib depth", r.maxDepth, 5);
var r2 = E.recRun("var c = 0; function f(n){ c++; if (n > 0) { f(n-1); print(n); } } function g(){ f(3); return c; }", "g()", ["f"]);
eq("static counter", r2.value, 4); eq("print order", r2.out.map(function (o) { return o.text; }), ["1", "2", "3"]);
