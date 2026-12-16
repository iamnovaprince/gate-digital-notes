// Tests for assets/cd-ir.js — run through tools/engine_test.js
var CD = require("./load.js"), T = global.__T, I = CD.eng.ir;
function texts(code) { return code.filter(function (s) { return s.k !== "label"; }).map(I.fmtStmt); }
function lst(r) { return r.listing.map(function (x) { return (x.labels.length ? x.labels.join(":") + ": " : "") + x.text; }); }

/* ---------- tac-gen ---------- */
var r = I.tacGen("a = b * -c + b * -c");
T.eq("tac fig 6.10", texts(r.code), ["t1 = minus c", "t2 = b * t1", "t3 = minus c", "t4 = b * t3", "t5 = t2 + t4", "a = t5"]);
T.eq("tac temps", r.temps, 5);
T.eq("quads", r.quads, [["minus", "c", "", "t1"], ["*", "b", "t1", "t2"], ["minus", "c", "", "t3"], ["*", "b", "t3", "t4"], ["+", "t2", "t4", "t5"], ["=", "t5", "", "a"]]);
T.eq("triples fig 6.11", r.triples, [["minus", "c", ""], ["*", "b", "(0)"], ["minus", "c", ""], ["*", "b", "(2)"], ["+", "(1)", "(3)"], ["=", "a", "(4)"]]);
T.eq("dag code", texts(r.dagCode), ["t1 = minus c", "t2 = b * t1", "t3 = t2 + t2", "a = t3"]);
T.eq("dag nodes", r.dagNodes, 7);
T.eq("dag edges", r.dagEdges, 7);
T.eq("tree nodes", r.treeNodes, 11);
T.eq("postfix", r.postfix, ["a b c minus * b c minus * + ="]);
r = I.tacGen("x = a[i][j]", { arrays: I.parseArrays("a 10 20"), width: 4 });
T.eq("array 2-D", texts(r.code), ["t1 = i * 80", "t2 = j * 4", "t3 = t1 + t2", "t4 = a[t3]", "x = t4"]);
r = I.tacGen("a[i] = b[j] + 1", { width: 4 });
T.eq("array store", texts(r.code), ["t1 = i * 4", "t2 = j * 4", "t3 = b[t2]", "t4 = t3 + 1", "a[t1] = t4"]);
T.eq("store triples", r.triples.slice(-2), [["[]=", "a", "(0)"], ["=", "(4)", "(3)"]]);
r = I.tacGen("if (a < b || c < d && e < f) x = 1; else x = 2;");
T.eq("short-circuit", lst(r), ["if a < b goto L3", "ifFalse c < d goto L1", "ifFalse e < f goto L1", "L3: x = 1", "goto L2", "L1: x = 2", "L2: "]);
r = I.tacGen("while (i < n) i = i + 1;");
T.eq("while", lst(r), ["L1: ifFalse i < n goto L2", "t1 = i + 1", "i = t1", "goto L1", "L2: "]);
r = I.tacGen("do { i = i + 1 } while (i < 10)");
T.eq("do-while", lst(r), ["L1: t1 = i + 1", "i = t1", "if i < 10 goto L1"]);
r = I.tacGen("for (i = 0; i < 10; i++) a[i] = 0;", { width: 4 });
T.eq("for loop", lst(r), ["i = 0", "L1: ifFalse i < 10 goto L2", "t1 = i * 4", "a[t1] = 0", "t2 = i + 1", "i = t2", "goto L1", "L2: "]);
T.eq("compound assign", lst(I.tacGen("s += x * 2;")), ["t1 = x * 2", "t2 = s + t1", "s = t2"]);
r = I.tacGen("x = f(a + b, c) * 2;");
T.eq("call in expression", lst(r), ["t1 = a + b", "param t1", "param c", "t2 = call f, 2", "t3 = t2 * 2", "x = t3"]);
T.eq("call quads", r.quads[3], ["call", "f", "2", "t2"]);
T.eq("call triples", r.triples.slice(1, 5), [["param", "(0)", ""], ["param", "c", ""], ["call", "f", "2"], ["*", "(3)", "2"]]);
T.eq("call statement", lst(I.tacGen("g(x); y = h();")), ["param x", "call g, 1", "t1 = call h, 0", "y = t1"]);
T.eq("call listing re-reads into blocks", I.basicBlocks(lst(I.tacGen("for (i = 0; i < n; i++) s = s + f(i);")).join("\n")).blocks.length, 3);
T.eq("while triples jump", I.tacGen("while (i < n) i = i + 1;").triples, [["<", "i", "n"], ["ifFalse", "(0)", "(5)"], ["+", "i", "1"], ["=", "i", "(2)"], ["goto", "(0)", ""]]);

/* ---------- bb-cfg (Dragon book Fig 8.7 / 8.9) ---------- */
var fig87 = ["1) i = 1", "2) j = 1", "3) t1 = 10 * i", "4) t2 = t1 + j", "5) t3 = 8 * t2", "6) t4 = t3 - 88", "7) a[t4] = 0.0", "8) j = j + 1",
  "9) if j <= 10 goto (3)", "10) i = i + 1", "11) if i <= 10 goto (2)", "12) i = 1", "13) t5 = i - 1", "14) t6 = 88 * t5", "15) a[t6] = 1.0",
  "16) i = i + 1", "17) if i <= 10 goto (13)"].join("\n");
var bb = I.basicBlocks(fig87);
T.eq("leaders", bb.leaders.map(function (l) { return l.id; }), ["1", "2", "3", "10", "12", "13"]);
T.eq("blocks", bb.blocks.length, 6);
T.eq("edges", bb.edges.length, 8);
T.eq("back edges", bb.backEdges.map(function (e) { return "B" + (e[0] + 1) + "->B" + (e[1] + 1); }).sort(), ["B3->B3", "B4->B2", "B6->B6"]);
T.eq("loops", bb.loops.map(function (l) { return l.body.map(function (k) { return "B" + (k + 1); }).join(""); }).sort(), ["B2B3B4", "B3", "B6"]);
T.eq("idom B5", bb.idom[4], 3);
bb = I.basicBlocks("L1: a = b\nif a < c goto L2\nb = 1\ngoto L1\nL2: return a");
T.eq("labels blocks", bb.blocks.length, 3);
T.eq("labels edges", bb.edges.map(function (e) { return e.join(">"); }), ["0>2", "0>1", "1>0"]);

/* ---------- dag-block ---------- */
var dag = I.blockDag(I.parseBlock("a = b + c; b = a - d; c = b + c; d = a - d"));
T.eq("dag 8.10 nodes", dag.nodes.length, 6);
T.eq("dag 8.10 edges", dag.edges, 6);
T.eq("dag 8.10 b,d share", dag.cur.b === dag.cur.d, true);
T.eq("dag code all live", I.dagCode(dag, null).map(I.fmtStmt), ["a = b + c", "b = a - d", "d = b", "c = b + c"]);
T.eq("dag code live a c d", I.dagCode(dag, ["a", "c", "d"]).map(I.fmtStmt), ["a = b + c", "d = a - d", "c = d + c"]);
dag = I.blockDag(I.parseBlock("a = b + c\nc = a + d\nd = b + c\ne = d - b\na = e + b"));
T.eq("dag pyq nodes", dag.nodes.length, 8);
T.eq("dag pyq edges", dag.edges, 10);
dag = I.blockDag(I.parseBlock("x = a[i]; a[j] = y; z = a[i]"));
T.eq("array kill no reuse", dag.cur.x !== dag.cur.z, true);
T.eq("copy then reassign", I.dagCode(I.blockDag(I.parseBlock("x = y; y = a + b")), null).map(I.fmtStmt), ["t1 = a + b", "x = y", "y = t1"]);
var s = I.ssa(I.parseBlock("x = u - t; y = x * v; x = y + w; y = t - z; y = x * y"));
T.eq("ssa total", s.total, 10);
T.eq("ssa code", s.code.map(I.fmtStmt), ["x1 = u - t", "y1 = x1 * v", "x2 = y1 + w", "y2 = t - z", "y3 = x2 * y2"]);

/* ---------- opt-sim ---------- */
var blk = I.parseBlock("a = 2; b = a * 4; c = b + x; d = b + x; e = d * 1; f = c");
var o = I.optimize(blk, { live: ["e", "f"] });
T.eq("opt one round", o.code.map(I.fmtStmt), ["b = 2 * 4", "c = b + x", "d = c", "e = d", "f = c"]);
o = I.optimize(blk, { live: ["e", "f"], repeat: true });
T.eq("opt fixed point", o.code.map(I.fmtStmt), ["c = 8 + x", "e = c", "f = c"]);
o = I.optimize(I.parseBlock("x = y * 2; z = x + 0"), { passes: ["algebra"] });
T.eq("strength reduction", o.code.map(I.fmtStmt), ["x = y + y", "z = x"]);

/* ---------- dfa-calc ---------- */
var g913 = "B1: i = m - 1; j = n; a = u1\nB2: i = i + 1; j = j - 1 -> B3 B4\nB3: a = u2\nB4: i = u3 -> B2 exit";
var rd = I.dataflow(g913, "reach");
function S(a) { return a.slice().sort(function (x, y) { return +x.slice(1) - +y.slice(1); }).join(","); }
T.eq("reach gen B2", S(rd.local[1].gen), "d4,d5");
T.eq("reach kill B2", S(rd.local[1].kill), "d1,d2,d7");
T.eq("reach kill B1", S(rd.local[0].kill), "d4,d5,d6,d7");
T.eq("reach OUT", rd.OUT.map(S), ["d1,d2,d3", "d3,d4,d5,d6", "d4,d5,d6", "d3,d5,d6,d7"]);
T.eq("reach IN B2", S(rd.IN[1]), "d1,d2,d3,d5,d6,d7");
var lv = I.dataflow(g913, "live");
T.eq("live IN", lv.IN.map(function (x) { return x.slice().sort().join(","); }), ["m,n,u1,u2,u3", "i,j,u2,u3", "j,u2,u3", "j,u2,u3"]);
T.eq("live use B2", lv.local[1].use.sort(), ["i", "j"]);
var av = I.dataflow("B1: x = a + b -> B2 B3\nB2: y = a + b; a = 1 -> B4\nB3: z = a + b -> B4\nB4: w = a + b", "avail");
T.eq("avail IN", av.IN.map(function (x) { return x.join(","); }), ["", "a + b", "a + b", ""]);
T.eq("avail redundant B3", av.points[2][0].redundant, true);
T.eq("avail not redundant B4", !!av.points[3][0].redundant, false);
var cp = I.dataflow("B1: if c -> B2 B3\nB2: x = 2; y = 3 -> B4\nB3: x = 3; y = 2 -> B4\nB4: z = x + y", "const");
T.eq("const non-distributive", cp.OUT[3].z, "NAC");
T.eq("const x NAC", cp.IN[3].x, "NAC");
cp = I.dataflow("B1: x = 2; y = 3 -> B2 B3\nB2: z = x + y -> B4\nB3: z = y + x -> B4\nB4: w = z * 2", "const");
T.eq("const folded", cp.OUT[3].w, "10");
var vb = I.dataflow("B1: if c -> B2 B3\nB2: x = a + b -> exit\nB3: y = a + b", "vbusy");
T.eq("vbusy B1", vb.IN[0], ["a + b"]);
var lv2 = I.dataflow("(1) i = 0\n(2) L: if i >= n goto (6)\n(3) s = s + i\n(4) i = i + 1\n(5) goto L\n(6) return s", "live");
T.eq("tac live blocks", lv2.blocks.length, 4);
T.eq("tac live IN B2", lv2.IN[1].slice().sort(), ["i", "n", "s"]);

/* ---------- reg-calc ---------- */
var rc = I.regNeedCode("B1: c = a + b; d = c * a; e = c + a; x = c * c; if x > a -> B2 B3\nB2: y = a * a -> exit\nB3: d = d * d; e = e * e");
T.eq("registers pyq", rc.registers, 4);
T.eq("registers straight (entry values count)", I.regNeedCode("t1 = a + b\nt2 = c + d\nt3 = t1 * t2", ["t3"]).registers, 4);
T.eq("registers chain", I.regNeedCode("a = b + c\nd = a * a", ["d"]).registers, 2);
T.eq("registers dead result", I.regNeedCode("x = b + c\nd = b * c", ["d"]).registers, 3);
T.eq("su mem", I.suTree("(a + b) * (c + d)", "mem").registers, 2);
T.eq("su regs", I.suTree("(a + b) * (c + d)", "regs").registers, 3);
T.eq("su chain", I.suTree("a + b + c + d", "regs").registers, 2);
T.eq("su leaf", I.suTree("a", "regs").registers, 1);

/* ---------- validators ---------- */
T.eq("validate tac ok", CD.validate["tac-gen"]("x = a + b", {}), []);
T.eq("validate tac bad", CD.validate["tac-gen"]("x = a +", {}).length > 0, true);
T.eq("validate dfa bad succ", CD.validate["dfa-calc"]("B1: a = 1 -> B9", {}).length, 1);
T.eq("validate bb ok", CD.validate["bb-cfg"](fig87, {}), []);
T.eq("ifFalse listing reads back", I.parseStmt("ifFalse i < n goto L2"), { k: "if", neg: true, a: "i", op: "<", b: "n", target: "L2" });
T.eq("jump to trailing label is exit", I.basicBlocks("i = 0\nL1: ifFalse i < n goto L2\ni = i + 1\ngoto L1\nL2:").blocks.map(function (b) { return b.exit; }), [false, true, false]);
T.eq("return expression uses", I.usesOf(I.parseStmt("return d + f")), ["d", "f"]);
T.eq("return expression prints", I.fmtStmt(I.parseStmt("return d + f")), "return d + f");
T.eq("registers live-out as string", I.regNeedCode("a = b + c\nd = a * a", "d").registers, 2);
T.eq("return expr keeps values live", I.regNeedCode("t1 = a + b\nt2 = c + d\nreturn t1 * t2").registers, 4);
