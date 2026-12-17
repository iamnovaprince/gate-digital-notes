// Sequential engine checks against textbook values (Mano, Roth, Kohavi).
var DL = require("./load.js"), S = DL.eng.seq, B = DL.eng.bool, T = global.__T;
// characteristic equations
var jk = []; [0, 1].forEach(function (J) { [0, 1].forEach(function (K) { [0, 1].forEach(function (q) { jk.push(S.ffNext("JK", { J: J, K: K }, q)); }); }); });
T.eq("JK characteristic (JKQ = 000..111)", jk, [0, 1, 0, 0, 1, 1, 1, 0]);
T.eq("SR forbidden", S.ffNext("SR", { S: 1, R: 1 }, 0), "X");
T.eq("T toggle", [S.ffNext("T", { T: 1 }, 0), S.ffNext("T", { T: 1 }, 1)], [1, 0]);
T.eq("JK excitation 1->0", S.ffExcite("JK", 1, 0), { J: "X", K: 1 });
T.eq("SR excitation 0->0", S.ffExcite("SR", 0, 0), { S: 0, R: "X" });
// all 12 conversions: simulate source FF driven by the equations
var types = ["SR", "JK", "D", "T"], convBad = 0, convN = 0;
types.forEach(function (from) {
  types.forEach(function (to) {
    if (from === to) return;
    convN++;
    var c = S.convert(from, to), asts = {};
    Object.keys(c.eqs).forEach(function (k) { asts[k] = B.parseExpr(c.eqs[k]); });
    c.rows.forEach(function (r) {
      if (r.qn === "X") return;
      var env = { Q: r.q }; Object.keys(r.v).forEach(function (k) { env[k] = r.v[k]; });
      var v = {}; Object.keys(asts).forEach(function (k) { v[k] = B.evalAst(asts[k], env); });
      if (S.ffNext(from, v, r.q) !== r.qn) convBad++;
    });
  });
});
T.eq("12 conversions simulate correctly", [convN, convBad], [12, 0]);
T.eq("JK -> T", S.convert("JK", "T").eqs, { J: "T", K: "T" });
T.eq("JK -> D", S.convert("JK", "D").eqs, { J: "D", K: "D′" });
T.eq("D -> T", S.convert("D", "T").eqs, { D: "TQ′ + T′Q" });
T.eq("T -> JK", S.convert("T", "JK").eqs, { T: "JQ′ + KQ" });
T.eq("SR -> JK", S.convert("SR", "JK").eqs, { S: "JQ′", R: "KQ" });
// synchronous 3-bit up counter with T FFs (A = MSB)
var up = S.parseCircuit("ff A: T = B C\nff B: T = C\nff C: T = 1");
var a = S.analyse(up);
T.eq("3-bit up counter period", a.cycle.length, 8);
T.eq("3-bit up counter order", a.cycle, [0, 1, 2, 3, 4, 5, 6, 7]);
T.eq("up counter Q+ of A", a.eqs[0].text, "AB′ + AC′ + A′BC");
// mod-6 ripple counter with asynchronous clear at 110
var rip = S.parseCircuit("ff Q2: T = 1 clk = Q1 neg\nff Q1: T = 1 clk = Q0 neg\nff Q0: T = 1\nclear when Q2 Q1");
var ar = S.analyse(rip);
T.eq("mod-6 ripple cycle", ar.cycle, [0, 1, 2, 3, 4, 5]);
T.eq("mod-6 transient", ar.transients, [6]);
T.eq("mod-6 self-starting", ar.selfStarting, true);
T.eq("ripple 011 -> 100 via", S.step(rip, 3, 0).via, [2, 0]);
// plain 3-bit ripple up counter
var rip8 = S.parseCircuit("ff Q2: T = 1 clk = Q1\nff Q1: T = 1 clk = Q0\nff Q0: T = 1");
T.eq("ripple up counter", S.analyse(rip8).cycle, [0, 1, 2, 3, 4, 5, 6, 7]);
var ripd = S.parseCircuit("ff Q2: T = 1 clk = Q1 pos\nff Q1: T = 1 clk = Q0 pos\nff Q0: T = 1");
T.eq("ripple pos-edge counts down", S.analyse(ripd).cycle, [0, 7, 6, 5, 4, 3, 2, 1]);
// Mealy circuit (Mano 5.4 style): A+ = Ax + Bx, B+ = A'x, y = (A + B)x'
var me = S.parseCircuit("input x\nff A: D = A x + B x\nff B: D = A' x\nout y = (A + B) x'");
var am = S.analyse(me);
T.eq("Mano analysis next states", am.table.map(function (r) { return r.next; }), [[0, 1], [0, 3], [0, 2], [0, 2]]);
T.eq("Mano analysis outputs", am.table.map(function (r) { return r.out; }), [["0", "0"], ["1", "0"], ["1", "0"], ["1", "0"]]);
T.eq("Mealy detected", me.moore, false);
// JK lock-out counter: 2-bit with one state stuck
var lk = S.parseCircuit("ff A: D = B\nff B: D = A'B' + 0");
// Johnson / ring / LFSR
T.eq("Johnson 4-bit period", S.shiftRun("johnson", 4, {}).period, 8);
T.eq("ring 4-bit period", S.shiftRun("ring", 4, {}).period, 4);
T.eq("LFSR 4,3 period", S.shiftRun("lfsr", 4, { taps: [4, 3] }).period, 15);
T.eq("LFSR 4,2 not maximal", S.shiftRun("lfsr", 4, { taps: [4, 2] }).period < 15, true);
T.eq("poly parse", S.parseShift("poly: x^4 + x^3 + 1").taps, [4, 3]);
T.eq("SISO delay", S.shiftRun("siso", 4, { in: "1" }).rows.map(function (r) { return r.out; }), [0, 0, 0, 0, 1, 0]);
T.eq("Johnson decode 1000", S.shiftRun("johnson", 4, {}).decode[1].term, "Q1·Q2′");
// sequence detectors
T.eq("1011 Mealy overlap states", S.detector("1011", "mealy", true).states.length, 4);
T.eq("1011 Moore overlap states", S.detector("1011", "moore", true).states.length, 5);
T.eq("1011 Mealy minimal", S.detector("1011", "mealy", true).minimal, 4);
T.eq("1011 Moore minimal", S.detector("1011", "moore", true).minimal, 5);
var ov = S.runFSM(S.detector("1011", "mealy", true), null, "1011011").map(function (t) { return t.z; }).join("");
T.eq("1011 overlap run", ov, "0001001");
var nov = S.runFSM(S.detector("1011", "mealy", false), null, "1011011").map(function (t) { return t.z; }).join("");
T.eq("1011 non-overlap run", nov, "0001000");
var mo = S.runFSM(S.detector("11", "moore", false), null, "1111").map(function (t) { return t.z; }).join("");
T.eq("11 Moore non-overlap", mo, "0101");
T.eq("1111 Mealy overlap minimal", S.detector("1111", "mealy", true).minimal, 4);
// state minimisation: Mano 5th ed. section 5.7 (a..g → 5 states)
var mano = S.parseFSM("a: a/0 b/0\nb: c/0 d/0\nc: a/0 d/0\nd: e/0 f/1\ne: a/0 f/1\nf: g/0 f/1\ng: a/0 f/1");
var mr = S.minimizeFSM(mano);
T.eq("Mano minimisation count", mr.count, 5);
T.eq("Mano classes", mr.classes, [["a"], ["b"], ["c"], ["d", "f"], ["e", "g"]]);
T.eq("chart agrees", mr.cells.filter(function (c) { return c.cross == null; }).map(function (c) { return c.a + c.b; }), ["df", "eg"]);
var moore = S.parseFSM("A [0]: B C\nB [0]: D E\nC [0]: E D\nD [1]: A A\nE [1]: A A");
T.eq("Moore minimisation", S.minimizeFSM(moore).count, 3);
// counter design 0 -> 2 -> 5 -> 6 with T FFs
var cd = S.designCounter([0, 2, 5, 6], "T");
T.eq("counter design bits", cd.n, 3);
T.eq("counter design unused", cd.unused, [1, 3, 4, 7]);
var ok = [0, 2, 5, 6].every(function (s, i, arr) { return cd.designedNext(s) === arr[(i + 1) % 4]; });
T.eq("designed circuit follows sequence", ok, true);
T.eq("self-start flag matches fate", cd.selfStarting, cd.fate.every(function (f) { return f.ok; }));
var cdj = S.designCounter([0, 1, 2, 3, 4, 5, 6, 7], "JK");
T.eq("JK binary counter JA", cdj.inputs[0].eq, "BC");
var cdd = S.designCounter([0, 1, 3, 7, 6, 4], "D");
T.eq("D design follows", [0, 1, 3, 7, 6, 4].every(function (s, i, arr) { return cdd.designedNext(s) === arr[(i + 1) % 6]; }), true);
// flip-flop waveforms
var sig = S.parseWave("clk: 0101010101\nD: 0011100110");
var w = S.ffWave(sig, { types: ["D", "Dlatch"] });
T.eq("D FF samples before rising edge", w.Q.D.join(""), "0001111001");
T.eq("D latch transparent when clk = 1", w.Q.Dlatch.join(""), "0001100110");
var tw = S.ffWave(S.parseWave("clk: 01010101\nJ: 11111111\nK: 11111111"), { types: ["JK"] });
T.eq("JK toggles", tw.Q.JK.join(""), "01100110");
var srw = S.ffWave(S.parseWave("clk: 0101\nS: 1111\nR: 1111"), { types: ["SR"] });
T.eq("SR forbidden -> X", srw.Q.SR[1], "X");
var cw = S.ffWave(S.parseWave("clk: 01010101\nT: 11111111\nclr: 11110111"), { types: ["T"], active: "low" });
T.eq("active-low clear", cw.Q.T.join(""), "01100110");
