// Node loader: evaluates the engine files with a stub DOM and returns window.DM.
// Usage in a test file:  var DM = require("./load.js");  then use DM.eng.*
var fs = require("fs"), path = require("path");
var noop = function () {};
global.window = global.window || { addEventListener: noop, matchMedia: function () { return { matches: false }; } };
global.localStorage = { getItem: function () { return null; }, setItem: noop };
global.matchMedia = window.matchMedia;
global.requestAnimationFrame = noop;
global.document = {
  readyState: "loading",
  body: { getAttribute: function () { return "00"; }, appendChild: noop, classList: { toggle: noop, contains: function () { return false; }, remove: noop } },
  documentElement: { getAttribute: function () { return "light"; }, setAttribute: noop },
  querySelector: function () { return null; }, querySelectorAll: function () { return []; }, addEventListener: noop, getElementById: function () { return null; },
  createElement: function () { return { setAttribute: noop, appendChild: noop, classList: { add: noop } }; }
};
["dm-core.js", "dm-logic.js", "dm-sets.js", "dm-alg.js", "dm-graph.js", "dm-count.js"].forEach(function (f) {
  var p = path.join(__dirname, "..", "assets", f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
});
module.exports = window.DM;
