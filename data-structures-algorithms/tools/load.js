// Node loader: evaluates the four engine files with a stub DOM and returns window.DSA.
// Usage in a test file:  var DSA = require("./load.js");  then use DSA.eng.*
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
["dsa-core.js", "dsa-ds.js", "dsa-graph.js", "dsa-algo.js"].forEach(function (f) {
  var p = path.join(__dirname, "..", "assets", f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
});
module.exports = window.DSA;
