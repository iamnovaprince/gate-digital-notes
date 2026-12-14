// Node harness: loads assets/os.js with a stub DOM and exposes window.OSENG.
// Usage: node tools/engine_test.js   (runs the built-in checks)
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
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "os.js"), "utf8"));
var E = window.OSENG;
module.exports = E;
if (require.main === module) {
  function avg(r, k) { return r.P.reduce(function (s, p) { return s + p[k]; }, 0) / r.P.length; }
  function gantt(r) { return r.segs.map(function (g) { return (g.idle ? "idle" : g.cs ? "cs" : g.name) + ":" + g.s + "-" + g.e; }).join(" "); }
  var ok = 0, bad = 0;
  function eq(name, got, want) { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log("FAIL", name, "got", JSON.stringify(got), "want", JSON.stringify(want)); } }
  // Galvin FCFS: P1 24, P2 3, P3 3 → avg WT 17
  var g = [{ name: "P1", at: 0, bt: 24 }, { name: "P2", at: 0, bt: 3 }, { name: "P3", at: 0, bt: 3 }];
  eq("fcfs wt", avg(E.schedule(g, "fcfs"), "wt"), 17);
  eq("rr4 wt", avg(E.schedule(g, "rr", { q: 4 }), "wt"), 17 / 3);
  // Galvin SRTF: P1 0 8, P2 1 4, P3 2 9, P4 3 5 → avg WT 6.5
  var s = [{ name: "P1", at: 0, bt: 8 }, { name: "P2", at: 1, bt: 4 }, { name: "P3", at: 2, bt: 9 }, { name: "P4", at: 3, bt: 5 }];
  eq("srtf wt", avg(E.schedule(s, "srtf"), "wt"), 6.5);
  eq("srtf gantt", gantt(E.schedule(s, "srtf")), "P1:0-1 P2:1-5 P4:5-10 P1:10-17 P3:17-26");
  // Galvin SJF: P1 6, P2 8, P3 7, P4 3 all at 0 → avg WT 7
  eq("sjf wt", avg(E.schedule([{ name: "P1", at: 0, bt: 6 }, { name: "P2", at: 0, bt: 8 }, { name: "P3", at: 0, bt: 7 }, { name: "P4", at: 0, bt: 3 }], "sjf"), "wt"), 7);
  // Galvin priority: P1 10 3, P2 1 1, P3 2 4, P4 1 5, P5 5 2 → avg WT 8.2
  eq("prio wt", avg(E.schedule([{ name: "P1", at: 0, bt: 10, pr: 3 }, { name: "P2", at: 0, bt: 1, pr: 1 }, { name: "P3", at: 0, bt: 2, pr: 4 }, { name: "P4", at: 0, bt: 1, pr: 5 }, { name: "P5", at: 0, bt: 5, pr: 2 }], "prio"), "wt"), 8.2);
  // RR with arrivals: P1 0 5, P2 1 3, P3 2 1, P4 3 2, P5 4 3, q=2
  var rr = E.schedule([{ name: "P1", at: 0, bt: 5 }, { name: "P2", at: 1, bt: 3 }, { name: "P3", at: 2, bt: 1 }, { name: "P4", at: 3, bt: 2 }, { name: "P5", at: 4, bt: 3 }], "rr", { q: 2 });
  eq("rr gantt", gantt(rr), "P1:0-2 P2:2-4 P3:4-5 P1:5-7 P4:7-9 P5:9-11 P2:11-12 P1:12-13 P5:13-14");
  // LRTF: re-decides when remaining times meet; ties to lower index
  eq("lrtf tat", avg(E.schedule([{ name: "P0", at: 0, bt: 2 }, { name: "P1", at: 0, bt: 4 }, { name: "P2", at: 0, bt: 8 }], "lrtf"), "tat"), 13);
  eq("lrtf tat 2", avg(E.schedule([{ name: "P1", at: 0, bt: 4 }, { name: "P2", at: 1, bt: 3 }, { name: "P3", at: 2, bt: 1 }, { name: "P4", at: 3, bt: 2 }, { name: "P5", at: 4, bt: 5 }], "lrtf"), "tat"), 11);
  // page replacement
  var r20 = "7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1".split(" ");
  eq("fifo 15", E.pageReplace(r20, 3, "fifo").faults, 15);
  eq("opt 9", E.pageReplace(r20, 3, "opt").faults, 9);
  eq("lru 12", E.pageReplace(r20, 3, "lru").faults, 12);
  var bel = "1 2 3 4 1 2 5 1 2 3 4 5".split(" ");
  eq("belady 3", E.pageReplace(bel, 3, "fifo").faults, 9);
  eq("belady 4", E.pageReplace(bel, 4, "fifo").faults, 10);
  // disk (Galvin queue 98 183 37 122 14 124 65 67, head 53, 0..199)
  var q = [98, 183, 37, 122, 14, 124, 65, 67];
  eq("disk fcfs", E.diskSchedule(q, 53, 199, "up", "fcfs").total, 640);
  eq("disk sstf", E.diskSchedule(q, 53, 199, "up", "sstf").total, 236);
  eq("disk scan down", E.diskSchedule(q, 53, 199, "down", "scan").total, 236);
  eq("disk scan up", E.diskSchedule(q, 53, 199, "up", "scan").total, 331);
  eq("disk look up", E.diskSchedule(q, 53, 199, "up", "look").total, 299);
  eq("disk cscan up", E.diskSchedule(q, 53, 199, "up", "cscan").total, 382);
  eq("disk cscan up nojump", E.diskSchedule(q, 53, 199, "up", "cscan").noJump, 183);
  eq("disk clook up", E.diskSchedule(q, 53, 199, "up", "clook").total, 322);
  // Banker's (Galvin)
  var P = [[0,1,0,7,5,3],[2,0,0,3,2,2],[3,0,2,9,0,2],[2,1,1,2,2,2],[0,0,2,4,3,3]].map(function (a, i) {
    return { name: "P" + i, alloc: a.slice(0, 3), need: [a[3]-a[0], a[4]-a[1], a[5]-a[2]] }; });
  var sf = E.safety([3, 3, 2], P, "need");
  eq("banker safe", sf.safe, true); eq("banker seq", sf.seq, ["P1", "P3", "P0", "P2", "P4"]);
  // interleaving: two x++ as load/inc/store → x ∈ {1,2}
  var m = E.parseInter(["init x=0", "P1: r1 = x; r1 = r1 + 1; x = r1", "P2: r2 = x; r2 = r2 + 1; x = r2"]);
  var ex = E.explore(m, ["x"], 100000), outs = Array.from(ex.res.keys()).sort(), tot = 0; ex.res.forEach(function (v) { tot += v.count; });
  eq("inter outcomes", outs, ["x = 1", "x = 2"]); eq("inter count", tot, 20);
  // allocation (Galvin): first fit 212→500, 417→600, 112→288(left of 500), 426 waits
  var al = E.allocate([100, 500, 200, 300, 600], [212, 417, 112, 426], "first", false);
  eq("first fit", al.log.map(function (l) { return l.fail ? "wait" : l.hole; }), ["H2", "H5", "H2", "wait"]);
  var bf = E.allocate([100, 500, 200, 300, 600], [212, 417, 112, 426], "best", false);
  eq("best fit", bf.log.map(function (l) { return l.fail ? "wait" : l.hole; }), ["H4", "H2", "H3", "H5"]);
  var wf = E.allocate([100, 500, 200, 300, 600], [212, 417, 112, 426], "worst", false);
  eq("worst fit", wf.log.map(function (l) { return l.fail ? "wait" : l.hole; }), ["H5", "H2", "H5", "wait"]);
  console.log(ok + " passed, " + bad + " failed");
  process.exit(bad ? 1 : 0);
}
