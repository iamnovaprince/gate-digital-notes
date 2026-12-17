"""Build index.html (the hub) from src/hub-body.html.

Usage: python tools/assemble_hub.py
Head, hub styles, svg defs (tools/_head.html), sidebar / toc wrappers, the engine scripts
and the progress script are added here.
"""
import io, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

STYLE = """<style>
  .hub-hero { padding: 18px 0 4px; }
  .hub-hero h1 { font-size: 2.6rem; margin-bottom: .2em; }
  svg a .box { transition: stroke-width .12s; }
  svg a:hover .box { stroke-width: 2.8; }
  svg a:hover .txt.bold { text-decoration: underline; }
  .chapter-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; margin: 18px auto; }
  .ch-card {
    display: flex; flex-direction: column; gap: 6px; text-decoration: none; color: var(--text);
    background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
    padding: 14px 16px; box-shadow: var(--shadow-sm); position: relative;
  }
  .ch-card:hover { border-color: var(--accent); }
  .ch-card .ch-n { font: 700 12px var(--font-mono); color: var(--accent); letter-spacing: .06em; }
  .ch-card .ch-t { font-weight: 700; font-size: 1.04rem; line-height: 1.3; }
  .ch-card .ch-d { font-size: 13.5px; color: var(--text-muted); line-height: 1.5; }
  .ch-card .ch-foot { display: flex; gap: 6px; flex-wrap: wrap; margin-top: auto; padding-top: 4px; }
  .ch-card .ch-done { position: absolute; top: 12px; right: 14px; font-size: 13px; font-weight: 700; color: var(--c2); }
  .yield { font: 700 11px var(--font-mono); padding: 1px 8px; border-radius: 99px; }
  .y-high { background: var(--c5-soft); color: var(--c5); }
  .y-med  { background: var(--c3-soft); color: var(--c3); }
  .y-low  { background: var(--c6-soft); color: var(--c6); }
  .syl-line { font-size: 1.02rem; line-height: 2.1; }
  .syl-line a { text-decoration: none; border-bottom: 2px solid var(--accent-soft); padding: 1px 3px; border-radius: 4px; }
  .syl-line a:hover { background: var(--accent-soft); }
  .syl-line sup { font: 700 10px var(--font-mono); color: var(--text-faint); margin-left: 2px; }
</style>"""

PROGRESS = """<script>
(function () {
  var done = {}; try { done = JSON.parse(localStorage.getItem("dl-done-v1")) || {}; } catch (e) {}
  var n = 0;
  document.querySelectorAll("#chapter-cards .ch-card").forEach(function (c) {
    if (done[c.getAttribute("data-n")]) {
      n++;
      var s = document.createElement("span"); s.className = "ch-done"; s.textContent = "✓ done"; c.appendChild(s);
    }
  });
  document.getElementById("hub-progress").innerHTML = "<b>Progress</b> " + n + " / 13";
})();
</script>"""


def main():
    head = io.open(os.path.join(HERE, "_head.html"), encoding="utf-8").read().strip("\n")
    body = io.open(os.path.join(ROOT, "src", "hub-body.html"), encoding="utf-8").read().strip("\n")
    page = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Digital Logic — GATE CSE Deep Notes · Hub</title>
<script>(function(){try{var t=localStorage.getItem('dl-theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
<link rel="stylesheet" href="assets/dl.css">
%s
</head>
<body data-page="00">
%s

<div class="app">
<nav id="sidebar" aria-label="Chapters"></nav>

<main class="content">

%s
</main>

<aside id="toc" aria-label="On this page"></aside>
</div>
<script src="assets/dl-core.js"></script>
<script src="assets/dl-bool.js"></script>
<script src="assets/dl-comb.js"></script>
<script src="assets/dl-seq.js"></script>
<script src="assets/dl-num.js"></script>
%s
</body>
</html>
""" % (STYLE, head, body, PROGRESS)
    io.open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8", newline="\n").write(page)
    print("wrote index.html")


if __name__ == "__main__":
    main()
