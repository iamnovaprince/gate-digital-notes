// Node harness: loads assets/coa.js with a stub DOM and exposes window.COAENG.
// Usage: node tools/engine_test.js   (runs the built-in checks against textbook values)
var fs = require("fs"), path = require("path");
var noop = function () {};
global.window = { addEventListener: noop, matchMedia: function () { return { matches: false }; } };
global.localStorage = { getItem: function () { return null; }, setItem: noop };
global.matchMedia = window.matchMedia;
global.requestAnimationFrame = noop;
global.document = {
  body: { getAttribute: function () { return "00"; }, appendChild: noop, classList: { toggle: noop, contains: function () { return false; }, remove: noop } },
  documentElement: { getAttribute: function () { return "light"; }, setAttribute: noop },
  querySelector: function () { return null; }, querySelectorAll: function () { return []; }, addEventListener: noop, getElementById: function () { return null; }
};
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "coa.js"), "utf8"));
var E = window.COAENG;
module.exports = E;
if (require.main === module) {
  var ok = 0, bad = 0;
  function eq(name, got, want) { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } }
  function near(name, got, want, tol) { if (Math.abs(got - want) <= (tol || 1e-9)) ok++; else { bad++; console.log("FAIL", name, "got", got, "want", want); } }
  function hex(bits) { var h = ""; for (var i = 0; i < bits.length; i += 4) h += parseInt(bits.substr(i, 4), 2).toString(16).toUpperCase(); return h; }

  // ---- performance
  var p = E.perf([{ frac: 0.5, cpi: 1 }, { frac: 0.2, cpi: 2 }, { frac: 0.1, cpi: 2 }, { frac: 0.2, cpi: 2 }], 500e6, 1e6);
  near("cpi", p.cpi, 1.5); near("mips", p.mips, 333.3333, 1e-3); near("time", p.time, 0.003);
  near("amdahl", E.amdahl(0.4, 10), 1 / (0.6 + 0.04));
  near("amdahl 2", E.amdahl(0.8, 4), 2.5);

  // ---- expanding opcode
  var o = E.expandOpcode(16, [{ name: "2a", bits: 12, count: 15 }, { name: "1a", bits: 6, count: "max" }]);
  eq("opcode 1-addr max", o.steps[1].used, 64);
  o = E.expandOpcode(16, [{ name: "2a", bits: 12, count: 14 }, { name: "1a", bits: 6, count: 100 }, { name: "0a", bits: 0, count: "max" }]);
  eq("opcode 0-addr", o.steps[2].used, (2 * 64 - 100) * 64);

  // ---- Mano addressing-mode table
  var rows = E.addrModes({ pc: 200, len: 2, addr: 500, reg: 400, xr: 100, mem: { 399: 450, 400: 700, 500: 800, 600: 900, 702: 325, 800: 300 } });
  var tab = {}; rows.forEach(function (r) { tab[r.mode] = [r.ea, r.val]; });
  eq("immediate", tab["Immediate"], [201, 500]);
  eq("direct", tab["Direct (absolute)"], [500, 800]);
  eq("indirect", tab["Indirect"], [800, 300]);
  eq("relative", tab["Relative (PC-relative)"], [702, 325]);
  eq("indexed", tab["Indexed"], [600, 900]);
  eq("register", tab["Register"], ["—", 400]);
  eq("reg indirect", tab["Register indirect"], [400, 700]);
  eq("autoinc", tab["Auto-increment"], [400, 700]);
  eq("autodec", tab["Auto-decrement"], [399, 450]);

  // ---- integer representations
  var r = E.intRep(-37, 8);
  eq("2s -37", r.twos, "11011011"); eq("1s -37", r.ones, "11011010"); eq("sm -37", r.signmag, "10100101"); eq("excess -37", r.excess, "01011011");
  eq("interpret 1000", E.interpret("1000"), { unsigned: 8, signmag: -0, ones: -7, twos: -8, excess: 0 });

  // ---- Booth: exhaustive 5-bit, and known counts
  var allOk = true;
  for (var m = -15; m < 16; m++) for (var q = -16; q < 16; q++) if (E.booth(m, q, 5).product !== m * q) allOk = false;
  eq("booth exhaustive 5-bit (M != -2^(n-1))", allOk, true);
  eq("booth M=-16 needs n+1 bits", E.booth(-16, 3, 5).product !== -48, true);
  var bo = E.booth(7, -3, 4);
  eq("booth 7x-3", [bo.product, bo.adds, bo.subs, bo.recoded], [-21, 1, 2, [0, -1, 1, -1]]);
  bo = E.booth(3, 0x55 - 256 + 256 > 127 ? 0x55 : 0x55, 8); // 01010101: worst case
  eq("booth worst case ops", bo.adds + bo.subs, 8);
  allOk = true;
  for (m = 0; m < 32; m++) for (q = 0; q < 32; q++) if (E.shiftAdd(m, q, 5).product !== m * q) allOk = false;
  eq("shift-add exhaustive", allOk, true);
  allOk = true;
  for (var dd = 0; dd < 64; dd++) for (var dv = 1; dv < 64; dv++) {
    var a1 = E.restoringDiv(dd, dv, 6), a2 = E.nonRestoringDiv(dd, dv, 6);
    if (a1.quotient !== Math.floor(dd / dv) || a1.remainder !== dd % dv || a2.quotient !== Math.floor(dd / dv) || a2.remainder !== dd % dv) { allOk = false; }
  }
  eq("division exhaustive 6-bit", allOk, true);
  var rd = E.restoringDiv(8, 3, 4);
  eq("restoring 8/3", [rd.quotient, rd.remainder, rd.restores], [2, 2, 3]);

  // ---- IEEE 754
  eq("-6.75", hex(E.fpEncode(-6.75, 8, 23).bits), "C0D80000");
  eq("0.1 single", hex(E.fpEncode(0.1, 8, 23).bits), "3DCCCCCD");
  eq("1.0", hex(E.fpEncode(1, 8, 23).bits), "3F800000");
  eq("min denormal", hex(E.fpEncode(Math.pow(2, -149), 8, 23).bits), "00000001");
  eq("1e39 overflow", hex(E.fpEncode(1e39, 8, 23).bits), "7F800000");
  eq("0.1 double", hex(E.fpEncode(0.1, 11, 52).bits), "3FB999999999999A");
  eq("half 1", hex(E.fpEncode(1, 5, 10).bits), "3C00");
  eq("half max", hex(E.fpEncode(65504, 5, 10).bits), "7BFF");
  eq("-0", hex(E.fpEncode(-0, 8, 23).bits), "80000000");
  eq("decode C1200000", E.fpDecode("11000001001000000000000000000000", 8, 23).value, -10);
  eq("decode denormal", E.fpDecode("00000000010000000000000000000000", 8, 23).value, Math.pow(2, -127));

  // ---- control word
  var u = E.ucw([{ n: 7 }, { n: 5 }, { n: 3 }, { n: 12 }], 1024, 4, true);
  eq("ucw", [u.hor, u.ver, u.nab, u.cb], [27, 3 + 3 + 2 + 4, 10, 2]);

  // ---- memory chips
  var mc = E.memChips(E.parseOrg("64K x 16"), E.parseOrg("4K x 8"));
  eq("chips", [mc.chips, mc.rows, mc.cols, mc.addr, mc.chipAddr, mc.dec], [32, 16, 2, 16, 12, 4]);

  // ---- AMAT
  var lv = E.parseLevels("L1 1 0.9; MEM 100");
  near("amat hier", E.amat(lv, "hier").T, 11);
  near("amat sim", E.amat(lv, "sim").T, 10.9);
  near("amat 3 level", E.amat(E.parseLevels("L1 1 0.95; L2 10 0.8; MEM 100"), "hier").T, 1 + 0.05 * (10 + 0.2 * 100));

  // ---- cache split
  var c = E.cacheSplit({ addr: 32, size: 65536, block: 32, ways: 4, extra: ["valid"] });
  eq("4-way split", [c.tag, c.idx, c.off, c.sets], [18, 9, 5, 512]);
  c = E.cacheSplit({ addr: 32, size: 65536, block: 32, ways: 1 });
  eq("direct split", [c.tag, c.idx, c.off], [16, 11, 5]);
  c = E.cacheSplit({ addr: 32, size: 65536, block: 32, ways: "full", extra: ["valid", "dirty"] });
  eq("full split", [c.tag, c.idx, c.comps, c.tagDir], [27, 0, 2048, 2048 * 29]);

  // ---- cache simulator (H&P example: blocks 0 8 0 6 8, four one-block lines)
  eq("direct 0 8 0 6 8", E.cacheSim([0, 8, 0, 6, 8], 4, 1, "lru").misses, 5);
  eq("2-way 0 8 0 6 8", E.cacheSim([0, 8, 0, 6, 8], 4, 2, "lru").misses, 4);
  eq("full 0 8 0 6 8", E.cacheSim([0, 8, 0, 6, 8], 4, "full", "lru").misses, 3);
  var fs3 = E.cacheSim([1, 2, 3, 1, 4, 1], 3, "full", "fifo");
  eq("fifo vs lru", [fs3.misses, E.cacheSim([1, 2, 3, 1, 4, 1], 3, "full", "lru").misses], [5, 4]);
  var cs = E.cacheSim([0, 4, 0, 4, 1, 2, 3, 5, 0], 4, 1, "lru");
  eq("3Cs sum", cs.comp + cs.cap + cs.conf, cs.misses);

  // ---- loop miss
  eq("row-wise", E.loopMiss({ rows: 64, cols: 64, elem: 4, order: "row", cache: 1024, block: 16, ways: 1 }).misses, 1024);
  eq("col-wise", E.loopMiss({ rows: 64, cols: 64, elem: 4, order: "col", cache: 1024, block: 16, ways: 1 }).misses, 4096);
  eq("col-wise fits", E.loopMiss({ rows: 16, cols: 16, elem: 4, order: "col", cache: 1024, block: 16, ways: 1 }).misses, 64);

  // ---- I/O and pipeline calculators
  var io = E.ioCalc({ f: 1e9, rate: 2 * 1048576, unit: 4, poll: 400, intr: 500, dma: 1000, block: 4096 });
  near("io poll", io.poll, 524288 * 400 / 1e9);
  var pc = E.pipeCalc([5, 7, 10, 8, 6], 1, 100);
  eq("pipe calc", [pc.clk, pc.tp, pc.tnp], [11, 1144, 3600]);

  // ---- pipeline simulator
  var P5 = ["IF", "ID", "EX", "MEM", "WB"];
  var prog = ["LW R1, 0(R2)", "SUB R4, R1, R5", "AND R6, R1, R7", "OR R8, R1, R9"];
  eq("load-use fwd", E.pipeSim(prog, { stages: P5, fwd: true, split: true, branch: "none" }).total, 9);
  eq("load-use no fwd", E.pipeSim(prog, { stages: P5, fwd: false, split: true, branch: "none" }).total, 10);
  eq("adjacent RAW no fwd split", E.pipeSim(["ADD R1, R2, R3", "SUB R4, R1, R5"], { stages: P5, fwd: false, split: true }).total, 8);
  eq("adjacent RAW no fwd no split", E.pipeSim(["ADD R1, R2, R3", "SUB R4, R1, R5"], { stages: P5, fwd: false, split: false }).total, 9);
  eq("distance-2 RAW no fwd", E.pipeSim(["ADD R1, R2, R3", "ADD R7, R8, R9", "SUB R4, R1, R5"], { stages: P5, fwd: false, split: true }).total, 8);
  eq("distance-3 RAW no fwd", E.pipeSim(["ADD R1, R2, R3", "ADD R7, R8, R9", "ADD R10, R8, R9", "SUB R4, R1, R5"], { stages: P5, fwd: false, split: true }).total, 8);
  eq("adjacent RAW fwd", E.pipeSim(["ADD R1, R2, R3", "SUB R4, R1, R5"], { stages: P5, fwd: true, split: true }).total, 6);
  eq("load-store fwd", E.pipeSim(["LW R1, 0(R2)", "SW R1, 0(R3)"], { stages: P5, fwd: true, split: true }).total, 6);
  eq("branch EX", E.pipeSim(["BEQ R1, R2, L1", "ADD R3, R4, R5"], { stages: P5, fwd: true, split: true, branch: "EX" }).total, 8);
  eq("branch ID", E.pipeSim(["BEQ R1, R2, L1", "ADD R3, R4, R5"], { stages: P5, fwd: true, split: true, branch: "ID" }).total, 7);
  eq("mul 3 cycles", E.pipeSim(["MUL R1, R2, R3 @3", "ADD R4, R5, R6"], { stages: P5, fwd: true, split: true }).total, 8);
  eq("mul dep", E.pipeSim(["MUL R1, R2, R3 @3", "ADD R4, R1, R6"], { stages: P5, fwd: true, split: true }).total, 8);
  var d = E.pipeSim(["ADD R1, R2, R3", "SUB R2, R1, R4", "MUL R1, R5, R2"], { stages: P5, fwd: true, split: true }).deps;
  eq("deps", [d.RAW.length, d.WAR.length, d.WAW.length], [2, 2, 1]);
  eq("parse store", E.parseInstr("SW R4, 8(R1)").src, ["R1", "R4"]);
  eq("parse branch", E.parseInstr("BNEZ R3, LOOP").src, ["R3"]);

  console.log(ok + " passed, " + bad + " failed");
  process.exit(bad ? 1 : 0);
}
