"""Structural checker for the TOC notes pages.

Usage:  python tools/check_page.py 03-regular-expressions.html [more.html ...]
Checks: tag balance, duplicate ids, page skeleton, sections/h2, MCQ/NAT answer
attributes, and that every engine widget's text parses (states, edges, rules).
Exit code 1 if any ERROR is found.
"""
import io
import re
import sys
from html.parser import HTMLParser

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
            for w in ("fa", "nfa2dfa", "dfamin", "pda-sim", "tm-sim", "cyk-sim", "pcp-sim"):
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


STATE = re.compile(r"^(\S+)\s+(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*(.*)$")
EDGE = re.compile(r"^(\S+)\s*->\s*(\S+)\s*:\s*(.*)$")


def check_fa(text, errs, where):
    states = set()
    edges = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("//"):
            continue
        m = EDGE.match(line)
        if m:
            edges.append((m.group(1), m.group(2), m.group(3)))
            if not m.group(3).strip():
                errs.append("%s: edge without label: %s" % (where, line))
            continue
        m = STATE.match(line)
        if m:
            states.add(m.group(1))
            continue
        errs.append("%s: unreadable line: %s" % (where, line))
    for f, t, _ in edges:
        for s in (f, t):
            if s not in states:
                errs.append("%s: edge uses undeclared state %s" % (where, s))
    if not states:
        errs.append("%s: no states" % where)


def check_machine(kind, text, errs, where):
    meta = {}
    rules = []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("//"):
            continue
        m = re.match(r"^(name|start|accept|reject|blank|stack|input|tests)\s+(.*)$", line, re.I)
        if m:
            meta[m.group(1).lower()] = m.group(2)
            continue
        rules.append(line)
    pat = (r"^(\S+)\s+(\S+)\s+(\S+)\s*->\s*(\S+)\s+(\S+)$" if kind == "pda-sim"
           else r"^(\S+)\s+(\S)\s*->\s*(\S+)\s+(\S)\s+([LRSlrs])$")
    for r in rules:
        if not re.match(pat, r.replace(",", " ")):
            errs.append("%s: unreadable rule: %s" % (where, r))
    if kind == "tm-sim":
        seen = {}
        for r in rules:
            m = re.match(pat, r.replace(",", " "))
            if m:
                k = (m.group(1), m.group(2))
                if k in seen:
                    errs.append("%s: TM is non-deterministic on %s" % (where, k))
                seen[k] = 1
    if not rules:
        errs.append("%s: no rules" % where)


def main(paths):
    bad = False
    for path in paths:
        src = io.open(path, encoding="utf-8").read()
        p = P()
        p.feed(src)
        errs = list(p.errors)
        warns = []
        for need in ('class="svg-defs"', 'id="sidebar"', 'id="toc"', 'src="assets/toc.js"', 'class="content"', "data-page="):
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
            if kind in ("fa", "nfa2dfa", "dfamin"):
                check_fa(text, errs, where)
            elif kind in ("pda-sim", "tm-sim"):
                check_machine(kind, text, errs, where)
        n_q = len(p.mcq)
        n_sec = len(p.h2_in_section)
        n_w = len(p.widgets) + src.count('class="re-lab"') + src.count('class="drill"') + src.count('class="widget"')
        print("%s: %d KB, %d sections, %d questions, %d widgets/diagrams" % (path, len(src.encode("utf-8")) // 1024, n_sec, n_q, n_w))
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
