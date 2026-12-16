// Runs every engine widget found in the given pages through the engine's validator.
// Usage: node tools/check_widgets.js 01-propositional-logic.html [more.html ...]
// Each module registers DM.validate[cls] = function (text, attrs) -> [error strings]
// (text = the widget's textContent, attrs = { "data-x": "…" }). Exit code 1 on any error.
var fs = require("fs"), path = require("path");
var DM = require("./load.js");
var V = DM.validate || {};
function decode(s) {
  return s.replace(/<\/?[A-Za-z][^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ").replace(/&rarr;/g, "→").replace(/&epsilon;/g, "ε").replace(/&amp;/g, "&");
}
function attrsOf(s) {
  var a = {}, re = /([\w-]+)="([^"]*)"/g, m;
  while ((m = re.exec(s))) a[m[1]] = decode(m[2]);
  return a;
}
var bad = 0, total = 0;
var files = process.argv.slice(2);
if (!files.length) files = fs.readdirSync(path.join(__dirname, "..")).filter(function (f) { return /\.html$/.test(f); }).map(function (f) { return path.join(__dirname, "..", f); });
files.forEach(function (f) {
  var src = fs.readFileSync(f, "utf8");
  // shared data blocks: <script type="text/plain" class="dm-data" id="x">…</script>
  DM.__shared = {};
  var sre = /<script type="text\/plain" class="dm-data" id="([\w-]+)">([\s\S]*?)<\/script>/g, sm;
  while ((sm = sre.exec(src))) DM.__shared[sm[1]] = sm[2];
  var re = /<div class="([\w-]+)"((?:[^>"]|"[^"]*")*)>/g, m, n = 0, errs = [];
  while ((m = re.exec(src))) {
    var cls = m[1];
    if (!V[cls]) continue;
    var endAt = src.indexOf("</div>", re.lastIndex), bodyText = src.slice(re.lastIndex, endAt);
    n++; total++;
    var e;
    try { e = V[cls](decode(bodyText), attrsOf(m[2])) || []; } catch (err) { e = ["engine threw: " + err.message]; }
    var line = src.slice(0, m.index).split("\n").length;
    e.forEach(function (x) { errs.push(cls + " (line " + line + "): " + x); });
  }
  console.log(path.basename(f) + ": " + n + " engine widgets checked" + (errs.length ? "" : " · OK"));
  errs.forEach(function (x) { console.log("  ERROR: " + x); bad++; });
});
console.log(total + " widgets, " + bad + " errors");
process.exit(bad ? 1 : 0);
