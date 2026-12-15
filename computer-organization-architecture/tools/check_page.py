"""Structural checker for the COA notes pages.

Usage:  python tools/check_page.py 09-cache-mapping.html [more.html ...]
Checks: tag balance, duplicate ids, page skeleton, sections/h2, MCQ/NAT answer
attributes, and that every engine widget's text parses (states, edges, rules).
Exit code 1 if any ERROR is found.
"""
import io
import re
import sys
from html.parser import HTMLParser

WIDGETS = ("perf-calc", "opcode-calc", "mode-sim", "int-calc", "arith-sim", "ieee-calc", "ucw-calc", "mem-chip", "amat-calc",
           "cache-calc", "cache-sim", "loop-miss", "io-calc", "pipe-calc", "pipe-sim", "drill")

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


def check_widget(kind, a, text, errs, where):
    L = lines_of(text)
    if kind == "pipe-sim":
        if not L:
            errs.append(where + ": no instructions")
        for l in L:
            if not re.match(r"^(\w+\s*:\s*)?[A-Za-z][\w.]*(\s+[^@]+)?(\s*@\d+)?$", l):
                errs.append(where + ": bad instruction line: " + l)
        br = a.get("data-branch")
        st = (a.get("data-stages") or "IF ID EX MEM WB").split()
        if br and br.lower() != "none" and br not in st:
            errs.append(where + ": branch stage %s not among stages" % br)
        for k in ("data-read", "data-use", "data-mem", "data-wb"):
            if a.get(k) and a[k] not in st:
                errs.append(where + ": %s=%s not among stages" % (k, a[k]))
        if a.get("data-fwd") and a["data-fwd"] not in ("on", "off"):
            errs.append(where + ": data-fwd must be on/off")
    elif kind == "cache-sim":
        if not a.get("data-refs"):
            errs.append(where + ": missing data-refs")
        else:
            for t in a["data-refs"].replace(",", " ").split():
                if not re.match(r"^(0x[0-9a-fA-F]+|\d+)$", t):
                    errs.append(where + ": bad ref " + t)
        w = a.get("data-ways", "1")
        if w != "full" and a.get("data-lines") and int(a["data-lines"]) % int(w):
            errs.append(where + ": lines not a multiple of ways")
    elif kind == "cache-calc":
        if a.get("data-ways") and a["data-ways"] not in ("1", "2", "4", "8", "16", "full"):
            errs.append(where + ": data-ways must be 1/2/4/8/16/full")
    elif kind == "arith-sim":
        if a.get("data-op") and a["data-op"] not in ("booth", "shiftadd", "restore", "nonrestore"):
            errs.append(where + ": unknown op")
    elif kind == "ieee-calc":
        if a.get("data-fmt") and a["data-fmt"] not in ("single", "double", "half", "custom"):
            errs.append(where + ": unknown fmt")
    elif kind in ("opcode-calc",):
        for l in L:
            if not re.match(r"^\S+\s+\d+\s+(\d+|max)$", l):
                errs.append(where + ": bad class line " + l)
    elif kind == "ucw-calc":
        for l in L:
            if not re.match(r"^.+\s+\d+$", l):
                errs.append(where + ": bad group line " + l)
    elif kind == "perf-calc":
        for l in L:
            if not re.match(r"^\S+\s+%s\s+%s$" % (NUM, NUM), l):
                errs.append(where + ": bad mix line " + l)
    elif kind == "mode-sim":
        for l in L:
            if not re.match(r"^(pc|len|addr|reg|xr|br|mem|step)\b", l, re.I):
                errs.append(where + ": bad spec line " + l)
    elif kind == "amat-calc":
        for part in (a.get("data-levels") or "").split(";"):
            if part.strip() and len(part.split()) < 2:
                errs.append(where + ": bad level " + part)
    elif kind == "drill":
        if "drill-item" not in text and 'class="drill-item"' not in text:
            pass


def main(paths):
    bad = False
    for path in paths:
        src = io.open(path, encoding="utf-8").read()
        p = P()
        p.feed(src)
        errs = list(p.errors)
        warns = []
        for need in ('class="svg-defs"', 'id="sidebar"', 'id="toc"', 'src="assets/coa.js"', 'class="content"', "data-page="):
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
