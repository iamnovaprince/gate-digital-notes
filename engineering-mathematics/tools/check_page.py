"""Structural + maths checker for the Engineering Mathematics notes pages.

Usage:  python tools/check_page.py 01-matrices.html [more.html ...]
Checks: tag balance, duplicate ids, page skeleton, sections/h2, MCQ/NAT answer attributes,
KaTeX source lint (balanced delimiters, braces, \\begin/\\end pairs, no raw '<' inside maths,
no single-$ maths), widget presence. Exit code 1 if any ERROR is found.
Run tools/check_widgets.js as well: it compiles every plot / series / matrix widget spec.
"""
import io
import re
import sys
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr",
        "path", "circle", "line", "rect", "ellipse", "polygon", "polyline", "use", "stop"}
SKIP_TEXT = {"script", "style", "code", "pre", "textarea", "svg"}
WIDGETS = ("plot", "mat2d", "matcalc", "rref-lab", "lu-lab", "series-lab", "drill")


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.errors, self.ids = [], [], {}
        self.mcq = []
        self._mcq = None
        self.h2_in_section = {}
        self._section = None
        self.texts = []          # (line, text) outside skipped tags
        self.widgets = []
        self.figures = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id"):
            if a["id"] in self.ids:
                self.errors.append("duplicate id: " + a["id"])
            self.ids[a["id"]] = 1
        cls = (a.get("class") or "").split()
        if tag == "div":
            for w in WIDGETS:
                if w in cls:
                    self.widgets.append(w)
        if tag == "figure":
            self.figures += 1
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
        if not self.stack:
            self.errors.append("stray </%s> at line %d" % (tag, self.getpos()[0]))
            return
        if self.stack[-1] != tag:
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
        if not any(t in SKIP_TEXT for t in self.stack):
            self.texts.append((self.getpos()[0], data))


MATH_RE = re.compile(r"\\\((.*?)\\\)|\\\[(.*?)\\\]|\$\$(.*?)\$\$", re.S)


def lint_math(src, errs, warns):
    # work on the raw source with <script>, <style>, <pre>, <code>, <textarea> removed (keep line numbers)
    def blank(m):
        return re.sub(r"[^\n]", " ", m.group(0))
    body = re.sub(r"<(script|style|pre|code|textarea)\b[\s\S]*?</\1>", blank, src, flags=re.I)
    body = re.sub(r'data-(?!why)[a-z-]+="[^"]*"', blank, body)      # spec attributes are not maths (data-why is)
    # widget spec divs (plot etc.) are not maths
    body = re.sub(r'<div class="(?:plot|series-lab)[^"]*"[^>]*>[\s\S]*?</div>', blank, body)
    n_math = 0
    for m in MATH_RE.finditer(body):
        seg = m.group(1) if m.group(1) is not None else (m.group(2) if m.group(2) is not None else m.group(3))
        line = body.count("\n", 0, m.start()) + 1
        n_math += 1
        short = seg.strip().replace("\n", " ")[:70]
        if "<" in seg:
            errs.append("line %d: raw '<' (or an HTML tag) inside maths — use \\lt or &lt;, and check the delimiters: %s" % (line, short))
        depth = 0
        esc = False
        for ch in seg:
            if esc:
                esc = False
                continue
            if ch == "\\":
                esc = True
                continue
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth < 0:
                    break
        if depth != 0:
            errs.append("line %d: unbalanced braces in maths: %s" % (line, short))
        begins = re.findall(r"\\begin\{(\w+\*?)\}", seg)
        ends = re.findall(r"\\end\{(\w+\*?)\}", seg)
        if begins != list(reversed(ends)) and sorted(begins) != sorted(ends):
            errs.append("line %d: \\begin/\\end mismatch %s vs %s: %s" % (line, begins, ends, short))
        if "&" in seg.replace("&amp;", "").replace("&lt;", "").replace("&gt;", "").replace("&nbsp;", "") and not begins and "\\\\" not in seg:
            if re.search(r"&(?![a-z]+;|#\d+;)", seg):
                warns.append("line %d: '&' outside a matrix/aligned environment: %s" % (line, short))
        if re.search(r"\\(frac|sqrt|int|sum|lim)\b(?![\s{_^\[\\a-zA-Z\d])", seg):
            warns.append("line %d: suspicious command usage: %s" % (line, short))
    # leftover delimiters (an opening without a close or vice versa)
    stripped = MATH_RE.sub(lambda mm: " " * len(mm.group(0)), body)
    for tok, name in ((r"\\\(", "\\("), (r"\\\)", "\\)"), (r"\\\[", "\\["), (r"\\\]", "\\]")):
        for mm in re.finditer(tok, stripped):
            line = stripped.count("\n", 0, mm.start()) + 1
            errs.append("line %d: unpaired maths delimiter %s" % (line, name))
    text_only = re.sub(r"<[^>]+>", " ", stripped)
    singles = [mm.start() for mm in re.finditer(r"(?<!\$)\$(?!\$)", text_only)]
    if singles:
        line = text_only.count("\n", 0, singles[0]) + 1
        warns.append("%d single '$' found (first near line %d): use \\( … \\) for inline maths" % (len(singles), line))
    return n_math


def main(paths):
    bad = False
    for path in paths:
        src = io.open(path, encoding="utf-8").read()
        p = P()
        p.feed(src)
        errs = list(p.errors)
        warns = []
        for need in ('class="svg-defs"', 'id="sidebar"', 'id="toc"', 'src="assets/em.js"', 'src="assets/em-core.js"',
                     'katex.min.css', 'katex.min.js', 'auto-render.min.js', 'class="content"', "data-page=", 'href="assets/em.css"'):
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
                if len(letters) > 1 and "msq" not in cls:
                    warns.append("multi-answer question %s without class msq" % ans)
                for L in letters:
                    if not re.match(r"^[A-Z]$", L) or ord(L) - 65 >= nopt:
                        errs.append("MCQ answer %s outside %d options" % (ans, nopt))
            else:
                try:
                    vals = [float(x) for x in ans.split(",")]
                    if len(vals) == 2 and vals[0] > vals[1]:
                        errs.append("NAT range reversed: " + ans)
                except ValueError:
                    errs.append("NAT answer not numeric: " + ans)
        n_math = lint_math(src, errs, warns)
        n_q = len(p.mcq)
        n_sec = len(p.h2_in_section)
        n_svg = len(re.findall(r"<figure class=\"diagram\"", src))
        print("%s: %d KB, %d sections, %d questions, %d maths, %d figures, widgets: %s" % (
            path, len(src.encode("utf-8")) // 1024, n_sec, n_q, n_math, n_svg,
            ", ".join("%s×%d" % (w, p.widgets.count(w)) for w in WIDGETS if p.widgets.count(w)) or "none"))
        for e in errs:
            print("  ERROR:", e)
        for w in warns[:25]:
            print("  warn:", w)
        if len(warns) > 25:
            print("  … %d more warnings" % (len(warns) - 25))
        if errs:
            bad = True
        else:
            print("  OK")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1:])
