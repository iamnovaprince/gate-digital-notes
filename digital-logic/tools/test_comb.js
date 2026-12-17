// Combinational engine checks (full adder, NAND XOR, MUX / decoder implementation, delays, glitches, adders).
var DL = require("./load.js"), C = DL.eng.comb, B = DL.eng.bool, T = global.__T;
function ones(text, out) { var c = C.parseNetlist(text); return C.truthTable(c).ones[out || c.outputs[0]]; }
// full adder
var fa = "p = XOR(A, B)\nS = XOR(p, Cin)\ng = AND(A, B)\nh = AND(p, Cin)\nCo = OR(g, h)";
var cfa = C.parseNetlist(fa);
T.eq("FA inputs", cfa.inputs, ["A", "B", "Cin"]);
T.eq("FA outputs", cfa.outputs, ["S", "Co"]);
T.eq("FA sum", C.truthTable(cfa).ones.S, [1, 2, 4, 7]);
T.eq("FA carry", C.truthTable(cfa).ones.Co, [3, 5, 6, 7]);
// NAND-only XOR
var nx = "n1 = NAND(A, B)\nn2 = NAND(A, n1)\nn3 = NAND(B, n1)\nF = NAND(n2, n3)";
T.eq("NAND XOR", ones(nx), [1, 2]);
var A1 = C.analyse(C.parseNetlist(nx));
T.eq("NAND XOR count", A1.total, 4);
T.eq("NAND XOR levels", A1.outLevel, 3);
T.eq("NAND XOR critical", A1.critical, ["A", "n1", "n2", "F"]);
// delays / critical path of a 3-level circuit with different delays
var c3 = C.parseNetlist("delay NOT = 1\ndelay AND = 2\ndelay OR = 3\nx = NOT(A)\ny = AND(x, B)\nz = AND(C, D)\nF = OR(y, z)");
var A3 = C.analyse(c3);
T.eq("3-level delay", A3.delay, 6);
T.eq("3-level path", A3.critical, ["A", "x", "y", "F"]);
T.eq("per-gate delay override", C.analyse(C.parseNetlist("y = AND(A, B) @5\nF = OR(y, C)")).delay, 6);
// multi-input gates, implicit NOT, constants, expression nodes
T.eq("3-input NAND", ones("F = NAND(A, B, C)"), [0, 1, 2, 3, 4, 5, 6]);
T.eq("implicit NOT", ones("F = AND(A', B)"), [1]);
T.eq("expression node", ones("F = A'B + C"), [1, 2, 3, 5, 7]);
T.eq("XOR3", ones("F = XOR(A, B, C)"), [1, 2, 4, 7]);
T.eq("const input", ones("F = OR(A, 0)"), [1]);
// MUX gate: selects first = MSB
T.eq("MUX 4:1", ones("F = MUX(A, B; 0, C, C', 1)"), [3, 4, 6, 7]);
T.eq("MUX inputs order", C.parseNetlist("F = MUX(A, B; 0, C, C', 1)").inputs, ["A", "B", "C"]);
// decoder
var dc = C.parseNetlist("y0..y3 = DEC(A, B)\nF = OR(y1, y2)");
T.eq("DEC xor", C.truthTable(dc).ones.F, [1, 2]);
T.eq("DEC enable", ones("y0..y3 = DEC(E; A, B)\nF = OR(y3)\noutputs: F"), [7]);
// cycle detection
var err = ""; try { C.parseNetlist("x = AND(A, y)\ny = OR(x, B)"); } catch (e) { err = e.message; }
T.eq("loop detected", /combinational loop/.test(err), true);
// MUX implementation of Σm(1,3,5,6) with selects A B over C
var f1 = B.parseFunction("F(A,B,C) = Σm(1,3,5,6)");
var M = C.muxImpl(f1, ["A", "B"]);
T.eq("mux impl labels", M.data.map(function (d) { return d.label; }), ["C", "C", "C", "C′"]);
T.eq("mux impl verified", M.ok, true);
var M2 = C.muxImpl(f1, ["B", "C"]);
T.eq("mux impl other selects", M2.data.map(function (d) { return d.label; }), ["0", "1", "A", "A′"]);
T.eq("mux impl 2 residues", C.muxImpl(B.parseFunction("F(A,B,C,D) = Σm(0,1,5,7,10,14,15)"), ["A", "B"]).ok, true);
var f2 = B.parseFunction("F(A,B,C,D) = Σm(1,3,4,11,12,13,14,15)");
T.eq("mux 8:1 Mano", C.muxImpl(f2, ["A", "B", "C"]).data.map(function (d) { return d.label; }), ["D", "D", "D′", "0", "0", "D", "1", "1"]);
var f3 = B.parseFunction("F(A,B,C) = Σm(1,2) + d(3,7)");
var M3 = C.muxImpl(f3, ["A", "B"]);
T.eq("mux with dc", [M3.data.map(function (d) { return d.label; }), M3.ok], [["C", "1", "0", "0"], true]);
// decoder implementation
var D1 = C.decoderImpl(f1);
T.eq("decoder impl", [D1.ok, C.analyse(D1.circuit).counts["4-input OR"]], [true, 1]);
// glitch: F = AB + A'C, B = C = 1, A falls at t = 10
var g = C.parseNetlist("a1 = NOT(A)\nx = AND(A, B)\ny = AND(a1, C)\nF = OR(x, y)\nwave: A=10 B=11 C=11 step 10");
var sim = C.simulate(g);
T.eq("glitch history", sim.hist.F, [[0, 1], [12, 0], [13, 1]]);
T.eq("glitch reported", sim.glitches.length, 1);
var g2 = C.parseNetlist("a1 = NOT(A)\nx = AND(A, B)\ny = AND(a1, C)\nk = AND(B, C)\nF = OR(x, y, k)\nwave: A=10 B=11 C=11 step 10");
T.eq("consensus removes glitch", C.simulate(g2).glitches.length, 0);
// ripple adder 1011 + 0110
var R = C.adder({ mode: "ripple", n: 4, a: 11, b: 6, cin: 0 });
T.eq("ripple sum", [R.sum, R.cn], [1, 1]);
T.eq("ripple carry times", R.tC, [0, 3, 5, 7, 9]);
var R2 = C.adder({ mode: "ripple", n: 4, a: 5, b: 4, cin: 0 });
T.eq("overflow +5+4", [R2.sS, R2.v], [-7, 1]);
var R3 = C.adder({ mode: "ripple", n: 4, a: C.parseVal("-3", 4, true), b: C.parseVal("-2", 4, true), cin: 0 });
T.eq("no overflow -3-2", [R3.sS, R3.v, R3.cn], [-5, 0, 1]);
var R4 = C.adder({ mode: "sub", n: 4, a: 5, b: 7 });
T.eq("sub 5-7", [R4.sS, R4.cn, R4.v], [-2, 0, 0]);
var R5 = C.adder({ mode: "cla", n: 4, a: 11, b: 6, cin: 0 });
T.eq("CLA same sum, flat carries", [R5.sum, R5.tC], [1, [0, 3, 3, 3, 3]]);
T.eq("CLA C2 expr", R5.exprs[1], "C2 = G1 + P1G0 + P1P0C0");
// BCD 8 + 7
var bc = C.bcdAdd("8", "7");
T.eq("BCD 8+7", [bc.result, bc.bcd], ["15", "0001 0101"]);
T.eq("BCD 45+38", C.bcdAdd("45", "38").result, "83");
T.eq("BCD 99+1", C.bcdAdd("99", "1").result, "100");
T.eq("parse binary", C.parseVal("1011", 4), 11);
