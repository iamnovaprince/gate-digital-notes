"""Assemble a chapter page from a body fragment.

Usage: python tools/assemble.py NN "Title" body.html out.html
The body fragment holds everything inside <main class="content"> (hero, radar, sections).
Head, svg defs (tools/_head.html), sidebar / toc wrappers and the five script tags are added here.
Optional: if src/NN-head.html exists it is inserted at the end of <head> (extra <style>); if src/NN-tail.html exists it is
inserted after the five engine scripts (a page-specific <script>).
"""
import io, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def main(nn, title, body_path, out_path):
    head = io.open(os.path.join(HERE, "_head.html"), encoding="utf-8").read()
    body = io.open(body_path, encoding="utf-8").read().strip("\n")
    def extra(kind):
        q = os.path.join(os.path.dirname(os.path.abspath(body_path)), "%s-%s.html" % (nn, kind))
        return io.open(q, encoding="utf-8").read().strip("\n") + "\n" if os.path.exists(q) else ""
    page = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%s · %s — GATE CSE Digital Logic</title>
<script>(function(){try{var t=localStorage.getItem('dl-theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
<link rel="stylesheet" href="assets/dl.css">
%s</head>
<body data-page="%s">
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
%s</body>
</html>
""" % (nn, title, extra("head"), nn, head.strip("\n"), body, extra("tail"))
    io.open(out_path, "w", encoding="utf-8", newline="\n").write(page)
    print("wrote", out_path)


if __name__ == "__main__":
    main(*sys.argv[1:5])
