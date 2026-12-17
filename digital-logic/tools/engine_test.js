// Runs every engine test file (test_*.js) in this folder.
// Usage: node tools/engine_test.js
var fs = require("fs"), path = require("path");
var total = { ok: 0, bad: 0 };
global.__T = {
  eq: function (name, got, want) {
    if (JSON.stringify(got) === JSON.stringify(want)) total.ok++;
    else { total.bad++; console.log("FAIL", name, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want)); }
  }
};
fs.readdirSync(__dirname).filter(function (f) { return /^test_.*\.js$/.test(f); }).sort().forEach(function (f) {
  require(path.join(__dirname, f));
});
console.log(total.ok + " passed, " + total.bad + " failed");
process.exit(total.bad ? 1 : 0);
