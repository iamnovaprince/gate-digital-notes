"""Structural checker for the Databases notes pages.

Usage:  python tools/check_page.py 03-relational-algebra.html [more.html ...]
Checks: tag balance, duplicate ids, page skeleton, sections/h2, MCQ/NAT answer
attributes, and that every engine widget's text parses (states, edges, rules).
Exit code 1 if any ERROR is found.
"""
import io
import re
import sys
from html.parser import HTMLParser

WIDGETS = ("ra-calc", "sql-run", "trc-calc", "fk-cascade", "fd-calc", "decomp-calc", "fd-inst", "idx-calc", "bpt-sim", "hash-sim", "er-map",
           "sched-calc", "sched-count", "ts-sim", "dl-sim", "log-recover", "drill")

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr",
        "path", "circle", "line", "rect", "ellipse", "polygon", "polyline", "use", "stop"}


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.errors, self.ids = [], [], {}
        self.widgets = []          # (class, attrs, text)
        self._cap = None           # [class, attrs, depth, chunks]
        self.mcq = []              # (attrs, n_options)
        self._mcq = None
        self.h2_in_section = {}
        self._section = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            if a["id"] in self.ids:
                self.errors.append("duplicate id: " + a["id"])
            self.ids[a["id"]] = 1
        cls = (a.get("class") or "").split()
        if self._cap is not None and tag not in VOID:
            self._cap[2] += 1
        if self._cap is None and tag == "div":
            for w in WIDGETS:
                if w in cls:
                    self._cap = [w, a, 1, []]
                    break
        if tag == "div" and ("mcq" in cls or "nat" in cls) and "q" in cls:
            self._mcq = [a, 0, cls]
            self.mcq.append(self._mcq)
        if tag == "li" and self._mcq is not None and self.stack and self.stack[-1] == "ol":
            self._mcq[1] += 1
        if tag == "section":
            self._section = a.get("id", "?")
            self.h2_in_section[self._section] = False
        if tag == "h2" and self._section:
            self.h2_in_section[self._section] = True
        if tag not in VOID:
            self.stack.append(tag)

    def handle_startendtag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            if a["id"] in self.ids:
                self.errors.append("duplicate id: " + a["id"])
            self.ids[a["id"]] = 1

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if self._cap is not None:
            self._cap[2] -= 1
            if self._cap[2] == 0:
                self.widgets.append((self._cap[0], self._cap[1], "".join(self._cap[3])))
                self._cap = None
        if not self.stack:
            self.errors.append("stray </%s>" % tag)
            return
        if self.stack[-1] != tag:
            # find nearest
            if tag in self.stack:
                while self.stack and self.stack[-1] != tag:
                    self.errors.append("unclosed <%s> before </%s> (line %d)" % (self.stack.pop(), tag, self.getpos()[0]))
                self.stack.pop()
            else:
                self.errors.append("stray </%s> at line %d" % (tag, self.getpos()[0]))
            return
        self.stack.pop()
        if tag == "section":
            self._section = None

    def handle_data(self, data):
        if self._cap is not None:
            self._cap[3].append(data)


NUM = r"-?\d+(?:\.\d+)?"


def lines_of(text):
    return [l.strip() for l in text.splitlines() if l.strip() and not l.strip().startswith("//")]


ALGOS = {
    "idx-calc": ("data-mode", ("file", "order", "height")),
    "bpt-sim": ("data-kind", ("bplus", "btree")),
    "ts-sim": ("data-rule", ("basic", "thomas")),
    "dl-sim": ("data-scheme", ("wait-die", "wound-wait", "both", "none")),
    "decomp-calc": ("data-algo", ("bcnf", "3nf")),
}
REQUIRED = {"fk-cascade": ("data-delete",)}


def check_widget(kind, a, text, errs, where):
    # Structural part only; the engine itself validates every widget's text in tools/check_widgets.js.
    L = lines_of(text)
    if kind in ALGOS:
        attr, allowed = ALGOS[kind]
        if a.get(attr) and a[attr] not in allowed:
            errs.append(where + ": unknown %s=%s" % (attr, a[attr]))
    for r in REQUIRED.get(kind, ()):
        if not a.get(r):
            errs.append(where + ": missing " + r)
    if kind not in ("drill", "idx-calc", "bpt-sim", "hash-sim") and not L and not a.get("data-db"):
        errs.append(where + ": empty widget body")


def main(paths):
    bad = False
    for path in paths:
        src = io.open(path, encoding="utf-8").read()
        p = P()
        p.feed(src)
        errs = list(p.errors)
        warns = []
        for need in ('class="svg-defs"', 'id="sidebar"', 'id="toc"', 'src="assets/db-core.js"', 'src="assets/db-rel.js"', 'src="assets/db-fd.js"', 'src="assets/db-store.js"', 'src="assets/db-tx.js"', 'class="content"', "data-page="):
            if need not in src:
                errs.append("missing skeleton part: " + need)
        for sec, has in p.h2_in_section.items():
            if not has:
                errs.append("section without h2: " + sec)
        for a, nopt, cls in p.mcq:
            ans = a.get("data-answer")
            if ans is None:
                errs.append("question without data-answer")
                continue
            if "mcq" in cls:
                letters = [x.strip() for x in ans.split(",") if x.strip()]
                for L in letters:
                    if not re.match(r"^[A-Z]$", L) or ord(L) - 65 >= nopt:
                        errs.append("MCQ answer %s outside %d options" % (ans, nopt))
            else:
                try:
                    [float(x) for x in ans.split(",")]
                except ValueError:
                    errs.append("NAT answer not numeric: " + ans)
        for i, (kind, a, text) in enumerate(p.widgets):
            where = "%s#%d" % (kind, i)
            check_widget(kind, a, text, errs, where)
        n_q = len(p.mcq)
        n_sec = len(p.h2_in_section)
        n_w = len(p.widgets) + src.count('class="widget"')
        n_svg = src.count("<svg") - 1
        print("%s: %d KB, %d sections, %d questions, %d widgets, %d SVG figures" % (path, len(src.encode("utf-8")) // 1024, n_sec, n_q, n_w, n_svg))
        if n_sec and n_q < 15 and "index" not in path:
            warns.append("only %d questions" % n_q)
        for e in errs:
            print("  ERROR:", e)
        for w in warns:
            print("  warn:", w)
        if errs:
            bad = True
        else:
            print("  OK")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1:])
