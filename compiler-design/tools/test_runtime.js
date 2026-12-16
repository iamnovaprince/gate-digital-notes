// Tests for assets/cd-runtime.js (scope / parameter passing / activation trees).
var CD = require("./load.js");
var T = global.__T;
var R = CD.eng.rt;
function out(src, scope, pass, call) { var r = R.run(src, { scope: scope, pass: pass, call: call }); return r.error ? "ERR: " + r.error : r.out.join(" "); }

// ---- static vs dynamic scope
var P1 = "int x = 1;\nvoid f() { print(x); }\nvoid g() { int x = 2; f(); }\nmain() { g(); }";
T.eq("rt static basic", out(P1, "static"), "1");
T.eq("rt dynamic basic", out(P1, "dynamic"), "2");

var P2 = "int a = 1, b = 2;\nvoid f() { a = a + b; }\nvoid g() { int a = 10; f(); print(a); }\nmain() { g(); print(a); }";
T.eq("rt static modify global", out(P2, "static"), "10 3");
T.eq("rt dynamic modify caller local", out(P2, "dynamic"), "12 1");

// ---- nested functions, access links
var P3 = "int x = 10;\nvoid p() {\n  int x = 20;\n  void q() { print(x); }\n  void r() { int x = 30; q(); }\n  r();\n}\nmain() { p(); }";
T.eq("rt nested static", out(P3, "static"), "20");
T.eq("rt nested dynamic", out(P3, "dynamic"), "30");
var r3 = R.run(P3, { scope: "static" });
var callQ = r3.events.filter(function (e) { return e.type === "call" && e.name === "q"; })[0];
T.eq("rt access link of q", [callQ.callerName, callQ.accessName, callQ.depth], ["r", "p", 4]);
T.eq("rt nested max depth", r3.maxDepth, 4);

// ---- block scope
T.eq("rt block scope", out("int x = 1;\nmain() { int x = 2; { int x = 3; print(x); } print(x); }", "static"), "3 2");

// ---- swap(i, a[i]) under the four modes
var SW = "int i = 1;\nint a[3] = {5, 2, 7};\nvoid swap(int x, int y) { int t = x; x = y; y = t; }\nmain() { swap(i, a[i]); print(i, a[0], a[1], a[2]); }";
T.eq("rt swap value", out(SW, "static", "value"), "1 5 2 7");
T.eq("rt swap reference", out(SW, "static", "reference"), "2 5 1 7");
T.eq("rt swap value-result", out(SW, "static", "value-result"), "2 5 1 7");
T.eq("rt swap name", out(SW, "static", "name"), "2 5 2 1");

// ---- aliasing: p(a, a)
var AL = "int a = 1;\nvoid p(int x, int y) { x = x + 1; y = y + 10; }\nmain() { p(a, a); print(a); }";
T.eq("rt alias value", out(AL, "static", "value"), "1");
T.eq("rt alias reference", out(AL, "static", "reference"), "12");
T.eq("rt alias value-result (left-to-right copy back)", out(AL, "static", "value-result"), "11");
T.eq("rt alias name", out(AL, "static", "name"), "12");

// ---- per-parameter modes + Jensen's device
var JE = "int i;\nint a[5] = {1, 2, 3, 4, 5};\nint sum(name int k, int lo, int hi, name int e) { int s = 0; for (k = lo; k <= hi; k++) s = s + e; return s; }\nmain() { print(sum(i, 0, 4, a[i])); print(sum(i, 1, 3, a[i] * a[i])); }";
T.eq("rt Jensen", out(JE, "static", "value"), "15 29");
T.eq("rt C++ reference param", out("int v = 3;\nvoid inc(int &x) { x++; }\nmain() { inc(v); inc(v); print(v); }", "static", "value"), "5");
T.eq("rt array by address under value", out("int a[2] = {1, 2};\nvoid f(int b[]) { b[0] = 9; }\nmain() { f(a); print(a[0]); }", "static", "value"), "9");

// ---- activation trees
var FIB = "int fib(int n) { if (n <= 1) return n; return fib(n - 1) + fib(n - 2); }";
var A4 = R.activationTree(FIB, "fib(4)"), A5 = R.activationTree(FIB, "fib(5)");
T.eq("rt fib(4) calls/value/leaves", [A4.calls, A4.ret, A4.leaves, A4.maxDepth], [9, 3, 5, 4]);
T.eq("rt fib(5) calls/depth", [A5.calls, A5.maxDepth, A5.ret], [15, 5, 5]);
T.eq("rt fib(4) root label", [A4.root.label, A4.root.kids.map(function (k) { return k.label; })], ["fib(4)", ["fib(3)", "fib(2)"]]);
var UPDOWN = "void f(int n) { if (n == 0) return; print(n); f(n - 1); print(n); }\nmain() { f(3); }";
var AU = R.activationTree(UPDOWN, null);
T.eq("rt down-and-up output", AU.out.join(" "), "3 2 1 1 2 3");
T.eq("rt down-and-up depth (main counted)", [AU.maxDepth, AU.mainCounted, AU.calls], [5, true, 5]);

// ---- expressions, printf, loops
T.eq("rt C division/modulo", out("main() { print(-7 / 2, -7 % 2, 7 / 2); }"), "-3 -1 3");
T.eq("rt logic & ternary", out("main() { int a = 4; print(1 && 0 || a > 3, a > 5 ? 1 : 2, !a); }"), "1 2 0");
T.eq("rt printf", out('main() { int a = 6; printf("a = %d, b = %d\\n", a, a * 7); }'), "a = 6, b = 42");
T.eq("rt loops", out("main() { int s = 0, i; for (i = 1; i <= 10; i++) { if (i % 2) continue; s += i; } int j = 0; while (1) { j++; if (j == 3) break; } do { j--; } while (j > 0); print(s, j); }"), "30 0");
T.eq("rt no main: top-level statements", out("int x = 2;\nx = x * 5;\nprint(x);"), "10");

// ---- errors
T.eq("rt undeclared", /not declared/.test(out("main() { print(y); }")), true);
T.eq("rt step limit", /step limit/.test(R.run("main() { while (1) { } }", { maxSteps: 5000 }).error), true);
T.eq("rt by-name non-lvalue assignment", /cannot assign/.test(out("int a = 1;\nvoid f(name int x) { x = 5; }\nmain() { f(a + 1); }")), true);
T.eq("rt out of bounds", /out of bounds/.test(out("int a[2];\nmain() { a[2] = 1; }")), true);
var threw = false; try { R.parse("main() { int x = ; }"); } catch (e) { threw = /line 1/.test(e.message); }
T.eq("rt syntax error has line", threw, true);

// ---- validators
T.eq("rt validate ok", CD.validate["scope-sim"](SW, { "data-pass": "all", "data-scope": "both" }), []);
T.eq("rt validate catches runtime error", CD.validate["scope-sim"]("main() { print(q); }", {}).length > 0, true);
T.eq("rt validate act-tree", CD.validate["act-tree"](FIB, { "data-call": "fib(3)" }), []);
