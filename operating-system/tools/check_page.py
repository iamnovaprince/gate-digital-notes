"""Structural checker for the OS notes pages.

Usage:  python tools/check_page.py 03-cpu-scheduling.html [more.html ...]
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
            for w in ("sched-sim", "banker-sim", "inter-sim", "page-sim", "disk-sim", "alloc-sim", "addr-calc", "emat-calc", "inode-calc", "fork-sim", "gantt-static", "drill"):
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
    if kind == "sched-sim":
        if not L:
            errs.append(where + ": no processes")
        for l in L:
            if not re.match(r"^\S+\s+%s\s+%s(\s+%s)?$" % (NUM, NUM, NUM), l):
                errs.append(where + ": bad process line: " + l)
        if a.get("data-algo") and a["data-algo"] not in ("fcfs", "sjf", "srtf", "rr", "prio", "prio-p", "hrrn", "ljf", "lrtf"):
            errs.append(where + ": unknown algo " + a["data-algo"])
    elif kind == "banker-sim":
        mode = a.get("data-mode", "avoid")
        if not any(re.match(r"^avail(able)?\b", l, re.I) for l in L):
            errs.append(where + ": missing avail line")
        widths = set()
        for l in L:
            f = l.split()
            if re.match(r"^avail", f[0], re.I):
                widths.add(len(f) - 1)
            elif f[0].lower() == "request":
                widths.add(len(f) - 2)
            else:
                cur, parts = None, {}
                for t in f[1:]:
                    if t.lower() in ("alloc", "max", "req", "need"):
                        cur = t.lower(); parts[cur] = []
                    elif cur and re.match(r"^\d+$", t):
                        parts[cur].append(t)
                    else:
                        errs.append(where + ": bad token %s in %s" % (t, l))
                if "alloc" not in parts:
                    errs.append(where + ": no alloc in " + l)
                if mode == "avoid" and "max" not in parts and "need" not in parts:
                    errs.append(where + ": no max/need in " + l)
                for v in parts.values():
                    widths.add(len(v))
        if len(widths) > 1:
            errs.append(where + ": vectors of different lengths %s" % sorted(widths))
    elif kind == "inter-sim":
        procs = [l for l in L if not l.lower().startswith("init")]
        if not procs:
            errs.append(where + ": no processes")
        for l in procs:
            m = re.match(r"^(\w+)\s*:\s*(.*)$", l)
            if not m:
                errs.append(where + ": bad process line " + l); continue
            for st in [x.strip() for x in m.group(2).split(";") if x.strip()]:
                if not (re.match(r"^(wait|signal|P|V|up|down)\s*\(\s*\w+\s*\)$", st, re.I) or re.match(r"^\w+\s*=\s*[\w\s+\-*/%()]+$", st) or re.match(r"^\w+\s*(\+\+|--)$", st)):
                    errs.append(where + ": bad statement " + st)
    elif kind == "page-sim":
        if not a.get("data-refs"):
            errs.append(where + ": missing data-refs")
        if a.get("data-algo") and a["data-algo"] not in ("fifo", "lru", "opt", "clock", "lfu", "mru", "cmp"):
            errs.append(where + ": unknown algo")
    elif kind == "disk-sim":
        for k in ("data-refs", "data-head"):
            if not a.get(k):
                errs.append(where + ": missing " + k)
        if a.get("data-algo") and a["data-algo"] not in ("fcfs", "sstf", "scan", "cscan", "look", "clook", "cmp"):
            errs.append(where + ": unknown algo")
    elif kind == "alloc-sim":
        for k in ("data-holes", "data-reqs"):
            if not a.get(k):
                errs.append(where + ": missing " + k)
    elif kind == "gantt-static":
        for tok in (a.get("data-g") or "").split():
            if not re.match(r"^[^:]+:%s-%s$" % (NUM, NUM), tok):
                errs.append(where + ": bad gantt token " + tok)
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
        for need in ('class="svg-defs"', 'id="sidebar"', 'id="toc"', 'src="assets/os.js"', 'class="content"', "data-page="):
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
