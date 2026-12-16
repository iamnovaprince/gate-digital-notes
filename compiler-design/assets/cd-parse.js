/* =====================================================================
   GATE CSE · Compiler Design — parsing engine + widgets
   ---------------------------------------------------------------------
   Pure engine (CD.eng.parse):
     tokenizeC(src)                 C token counter (maximal munch)
     parseGrammar(text)             grammar reader (actions in braces kept)
     firstFollow(G)                 nullable / FIRST / FOLLOW (+ reasons)
     ll1(G) · ll1Parse(G, T, toks)  predictive table, conflicts, trace
     lr(G, kind)                    lr0 | slr | clr | lalr automaton + table
     lrParse(G, R, toks, opt)       shift-reduce trace, handles, tree
     leftRec(G) · leftFactor(G)     grammar transforms (with steps)
     countParses(G, toks, max)      number of parse trees (+ trees)
     opPrec(G) · opParse(G, R, toks) operator-precedence relations / trace
     sdtRun(G, toks)                SDT evaluation (annotated parse tree)
     tokenizeInput(text, G)         input string → terminals
   Widgets: .lex-count .ff-calc .ll1-calc .lr-calc .gx-calc .ambig-calc
            .op-prec .sdt-sim   (text formats in BLUEPRINT.md)
   ===================================================================== */
(function () {
  "use strict";
  var D = window.CD, U = D.util, esc = U.esc;
  var EPS = "ε", END = "$";
  var EPS_WORDS = { "ε": 1, "eps": 1, "epsilon": 1, "λ": 1, "''": 1, '""': 1, "#eps": 1 };

  /* ================================================================
     C TOKENIZER (token counting)
     ================================================================ */
  var C_KW = ("auto break case char const continue default do double else enum extern float for goto if inline int long register " +
    "restrict return short signed sizeof static struct switch typedef union unsigned void volatile while _Bool main_never").split(" ");
  var KW = {}; C_KW.forEach(function (k) { KW[k] = 1; });
  var C_OPS = ["...", "<<=", ">>=", "->", "++", "--", "<<", ">>", "<=", ">=", "==", "!=", "&&", "||", "*=", "/=", "%=", "+=", "-=",
    "&=", "^=", "|=", "##", "+", "-", "*", "/", "%", "<", ">", "=", "!", "~", "&", "|", "^", "?", ":", ".", "#"];
  var C_PUNCT = { ";": 1, ",": 1, "(": 1, ")": 1, "{": 1, "}": 1, "[": 1, "]": 1 };

  function tokenizeC(src) {
    var toks = [], errors = [], notes = [], i = 0, line = 1, n = src.length, atLineStart = true;
    function push(text, cls) { toks.push({ text: text, cls: cls, line: line }); atLineStart = false; }
    while (i < n) {
      var c = src[i];
      if (c === "\n") { line++; i++; atLineStart = true; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === "#" && atLineStart) { // preprocessor line
        var e = src.indexOf("\n", i); if (e < 0) e = n;
        notes.push("Line " + line + ": preprocessor directive <code>" + esc(src.slice(i, e).trim()) + "</code> is handled before lexical analysis (not counted).");
        i = e; continue;
      }
      if (c === "/" && src[i + 1] === "/") { var e2 = src.indexOf("\n", i); i = e2 < 0 ? n : e2; notes.push("Line " + line + ": // comment removed."); continue; }
      if (c === "/" && src[i + 1] === "*") {
        var e3 = src.indexOf("*/", i + 2);
        if (e3 < 0) { errors.push("Line " + line + ": unterminated comment /* … (lexical error)"); push(src.slice(i, i + 2) + "…", "err"); break; }
        var body = src.slice(i, e3 + 2); line += (body.match(/\n/g) || []).length; i = e3 + 2;
        notes.push("Comment " + esc(body.length > 30 ? body.slice(0, 27) + "…*/" : body) + " removed."); continue;
      }
      if (c === '"') {
        var j = i + 1, ok = false;
        while (j < n) { if (src[j] === "\\") { j += 2; continue; } if (src[j] === '"') { ok = true; break; } if (src[j] === "\n") break; j++; }
        if (!ok) { errors.push("Line " + line + ": unterminated string literal (lexical error)"); push(src.slice(i, j), "err"); i = j; continue; }
        push(src.slice(i, j + 1), "str"); i = j + 1; continue;
      }
      if (c === "'") {
        var k = i + 1, ok2 = false;
        while (k < n) { if (src[k] === "\\") { k += 2; continue; } if (src[k] === "'") { ok2 = true; break; } if (src[k] === "\n") break; k++; }
        if (!ok2) { errors.push("Line " + line + ": unterminated character constant (lexical error)"); push(src.slice(i, k), "err"); i = k; continue; }
        var lit = src.slice(i, k + 1);
        if (lit === "''") errors.push("Line " + line + ": empty character constant '' (lexical error)");
        push(lit, lit === "''" ? "err" : "num"); i = k + 1; continue;
      }
      var m = /^(0[xX][0-9a-fA-F]+|\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)[uUlLfF]*/.exec(src.slice(i));
      if (m) {
        var after = src.slice(i + m[0].length);
        var bad = /^[A-Za-z_]\w*/.exec(after);
        if (bad) {
          errors.push("Line " + line + ": <code>" + esc(m[0] + bad[0]) + "</code> is a malformed number / invalid suffix (lexical error: an identifier cannot start with a digit)");
          push(m[0] + bad[0], "err"); i += m[0].length + bad[0].length; continue;
        }
        push(m[0], "num"); i += m[0].length; continue;
      }
      var id = /^[A-Za-z_]\w*/.exec(src.slice(i));
      if (id) { push(id[0], KW[id[0]] ? "kw" : "id"); i += id[0].length; continue; }
      if (C_PUNCT[c]) { push(c, "punct"); i++; continue; }
      var op = null;
      for (var q = 0; q < C_OPS.length; q++) if (src.substr(i, C_OPS[q].length) === C_OPS[q]) { op = C_OPS[q]; break; }
      if (op) { push(op, "op"); i += op.length; continue; }
      errors.push("Line " + line + ": illegal character <code>" + esc(c) + "</code> (lexical error)");
      push(c, "err"); i++;
    }
    var counts = {}; toks.forEach(function (t) { counts[t.cls] = (counts[t.cls] || 0) + 1; });
    return { tokens: toks, count: toks.length, counts: counts, errors: errors, notes: notes };
  }

  /* ================================================================
     GRAMMAR READER
     ================================================================ */
  function splitTop(s, ch) {
    var out = [], cur = "", depth = 0, q = null;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (q) { cur += c; if (c === q && s[i - 1] !== "\\") q = null; continue; }
      if (depth === 0 && (c === "'" || c === '"') && (i === 0 || /\s/.test(s[i - 1]))) { q = c; cur += c; continue; }
      if (c === "{") depth++;
      if (c === "}") depth = Math.max(0, depth - 1);
      if (c === ch && depth === 0) { out.push(cur); cur = ""; continue; }
      cur += c;
    }
    out.push(cur);
    return out;
  }
  function rhsItems(alt) {
    var items = [], i = 0, s = alt, n = s.length;
    while (i < n) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "{") {
        var d = 1, j = i + 1;
        while (j < n && d) { if (s[j] === "{") d++; else if (s[j] === "}") d--; j++; }
        items.push({ act: s.slice(i + 1, j - 1).trim() }); i = j; continue;
      }
      if ((c === "'" || c === '"') && s.indexOf(c, i + 1) > i + 1) {
        var e = s.indexOf(c, i + 1);
        items.push({ sym: s.slice(i + 1, e), quoted: true }); i = e + 1; continue;
      }
      var k = i; while (k < n && !/\s/.test(s[k]) && s[k] !== "{") k++;
      items.push({ sym: s.slice(i, k) }); i = k;
    }
    return items.filter(function (it) { return it.act != null || !EPS_WORDS[it.sym] || it.quoted && it.sym !== ""; })
      .filter(function (it) { return !(it.quoted && it.sym === ""); });
  }
  function parseGrammar(text) {
    var lines = String(text).split("\n").map(function (l) { return l.trim(); }).filter(function (l) { return l && l.indexOf("//") !== 0; });
    var prods = [], errors = [], lhsOrder = [], last = null;
    lines.forEach(function (l) {
      var lhs, body;
      var m = /^(\S+)\s*(->|→|::=)\s*([\s\S]*)$/.exec(l);
      if (m) { lhs = m[1]; body = m[3]; }
      else if (l[0] === "|" && last) { lhs = last; body = l.slice(1); }
      else { errors.push("Cannot read the line “" + l + "” (expected A -> α | β)"); return; }
      last = lhs;
      if (lhsOrder.indexOf(lhs) < 0) lhsOrder.push(lhs);
      splitTop(body, "|").forEach(function (alt) {
        var items = rhsItems(alt);
        prods.push({ lhs: lhs, rhs: items.filter(function (x) { return x.sym != null; }).map(function (x) { return x.sym; }), items: items });
      });
    });
    var isNT = {}; lhsOrder.forEach(function (a) { isNT[a] = 1; });
    var ts = [];
    prods.forEach(function (p, i) {
      p.id = i + 1;
      p.rhs.forEach(function (x) { if (!isNT[x] && ts.indexOf(x) < 0) ts.push(x); });
    });
    if (!prods.length) errors.push("No productions.");
    return { prods: prods, nts: lhsOrder, ts: ts, isNT: isNT, start: lhsOrder[0], errors: errors };
  }
  function prodStr(p, dot) {
    var r = p.rhs.slice();
    if (dot != null) r.splice(dot, 0, "·");
    return p.lhs + " → " + (r.length ? r.join(" ") : (dot != null ? "·" : EPS));
  }
  function grammarText(G) {
    return G.nts.map(function (A) {
      return A + " → " + G.prods.filter(function (p) { return p.lhs === A; }).map(function (p) { return p.rhs.length ? p.rhs.join(" ") : EPS; }).join(" | ");
    }).join("\n");
  }
  function mkGrammar(nts, prods) { // prods: [{lhs, rhs}]
    var txt = nts.map(function (A) {
      return A + " -> " + prods.filter(function (p) { return p.lhs === A; }).map(function (p) { return p.rhs.length ? p.rhs.join(" ") : "ε"; }).join(" | ");
    }).filter(function (l) { return !/-> $/.test(l); }).join("\n");
    return parseGrammar(txt);
  }

  /* ================================================================
     FIRST / FOLLOW
     ================================================================ */
  function firstFollow(G) {
    var nullable = {}, first = {}, follow = {};
    G.nts.forEach(function (A) { nullable[A] = false; first[A] = {}; follow[A] = {}; });
    var ch = true, guard = 0;
    while (ch && guard++ < 500) {
      ch = false;
      G.prods.forEach(function (p) {
        if (!nullable[p.lhs] && p.rhs.every(function (x) { return G.isNT[x] && nullable[x]; })) { nullable[p.lhs] = true; ch = true; }
        for (var i = 0; i < p.rhs.length; i++) {
          var X = p.rhs[i];
          if (!G.isNT[X]) { if (!first[p.lhs][X]) { first[p.lhs][X] = 1; ch = true; } break; }
          for (var a in first[X]) if (!first[p.lhs][a]) { first[p.lhs][a] = 1; ch = true; }
          if (!nullable[X]) break;
        }
      });
    }
    function firstSeq(seq, extra) {
      var set = {}, nul = true;
      for (var i = 0; i < seq.length; i++) {
        var X = seq[i];
        if (!G.isNT[X]) { set[X] = 1; nul = false; break; }
        for (var a in first[X]) set[a] = 1;
        if (!nullable[X]) { nul = false; break; }
      }
      if (nul && extra) for (var b in extra) set[b] = 1;
      return { set: set, nullable: nul };
    }
    if (G.start) follow[G.start][END] = 1;
    ch = true; guard = 0;
    while (ch && guard++ < 500) {
      ch = false;
      G.prods.forEach(function (p) {
        p.rhs.forEach(function (X, i) {
          if (!G.isNT[X]) return;
          var f = firstSeq(p.rhs.slice(i + 1));
          for (var a in f.set) if (!follow[X][a]) { follow[X][a] = 1; ch = true; }
          if (f.nullable) for (var b in follow[p.lhs]) if (!follow[X][b]) { follow[X][b] = 1; ch = true; }
        });
      });
    }
    var tIndex = {}; G.ts.forEach(function (t, i) { tIndex[t] = i; });
    function order(arr) {
      return arr.sort(function (a, b) {
        var ia = a === END ? 1e6 : a === EPS ? 1e6 + 1 : tIndex[a], ib = b === END ? 1e6 : b === EPS ? 1e6 + 1 : tIndex[b];
        return ia - ib;
      });
    }
    // reasons (one structural pass)
    var reasons = {}; G.nts.forEach(function (A) { reasons[A] = []; });
    if (G.start) reasons[G.start].push("$ ∈ FOLLOW(" + G.start + ") because " + G.start + " is the start symbol");
    G.prods.forEach(function (p) {
      p.rhs.forEach(function (X, i) {
        if (!G.isNT[X]) return;
        var rest = p.rhs.slice(i + 1), f = firstSeq(rest), fs = order(Object.keys(f.set));
        if (fs.length) reasons[X].push("FIRST(" + rest.join(" ") + ")" + (f.nullable || rest.some(function (y) { return G.isNT[y]; }) ? " − ε" : "") + " = " + setStr(fs) + "  from " + prodStr(p));
        if (f.nullable && X !== p.lhs) reasons[X].push("FOLLOW(" + p.lhs + ") because " + (rest.length ? rest.join(" ") + " ⇒* ε" : X + " is at the end") + " in " + prodStr(p));
      });
    });
    var FIRST = {}, FOLLOW = {};
    G.nts.forEach(function (A) {
      FIRST[A] = order(Object.keys(first[A]).concat(nullable[A] ? [EPS] : []));
      FOLLOW[A] = order(Object.keys(follow[A]));
    });
    return {
      nullable: nullable, FIRST: FIRST, FOLLOW: FOLLOW, reasons: reasons, order: order,
      firstSeq: function (seq, extra) { var r = firstSeq(seq, extra); return { set: order(Object.keys(r.set)), nullable: r.nullable }; },
      _first: first, _follow: follow, _firstSeq: firstSeq
    };
  }
  function setStr(arr) { return "{ " + arr.join(", ") + " }"; }

  /* ================================================================
     LL(1)
     ================================================================ */
  function ll1(G) {
    var F = firstFollow(G), cols = G.ts.concat([END]), M = {}, conflicts = [];
    G.nts.forEach(function (A) { M[A] = {}; cols.forEach(function (a) { M[A][a] = []; }); });
    G.prods.forEach(function (p) {
      var f = F._firstSeq(p.rhs);
      Object.keys(f.set).forEach(function (a) { if (M[p.lhs][a].indexOf(p.id) < 0) M[p.lhs][a].push(p.id); });
      if (f.nullable) Object.keys(F._follow[p.lhs]).forEach(function (b) { if (M[p.lhs][b].indexOf(p.id) < 0) M[p.lhs][b].push(p.id); });
    });
    var filled = 0;
    G.nts.forEach(function (A) { cols.forEach(function (a) { var c = M[A][a]; if (c.length) filled++; if (c.length > 1) conflicts.push({ nt: A, t: a, prods: c.slice() }); }); });
    // reasons why not LL(1)
    var why = [];
    G.prods.forEach(function (p) { if (p.rhs[0] === p.lhs) why.push("left recursion: " + prodStr(p)); });
    G.nts.forEach(function (A) {
      var alts = G.prods.filter(function (p) { return p.lhs === A; });
      for (var i = 0; i < alts.length; i++) for (var j = i + 1; j < alts.length; j++) {
        var a = F._firstSeq(alts[i].rhs), b = F._firstSeq(alts[j].rhs);
        var both = Object.keys(a.set).filter(function (x) { return b.set[x]; });
        if (both.length) why.push("FIRST(" + (alts[i].rhs.join(" ") || EPS) + ") ∩ FIRST(" + (alts[j].rhs.join(" ") || EPS) + ") = " + setStr(both) + " for " + A);
        if (a.nullable && b.nullable) why.push("both " + (alts[i].rhs.join(" ") || EPS) + " and " + (alts[j].rhs.join(" ") || EPS) + " derive ε");
        [[a, b, alts[j]], [b, a, alts[i]]].forEach(function (t) {
          if (t[0].nullable) {
            var c = Object.keys(t[1].set).filter(function (x) { return F._follow[A][x]; });
            if (c.length) why.push("FIRST(" + (t[2].rhs.join(" ") || EPS) + ") ∩ FOLLOW(" + A + ") = " + setStr(c) + " while the other alternative derives ε");
          }
        });
      }
    });
    return { F: F, M: M, cols: cols, conflicts: conflicts, isLL1: conflicts.length === 0, filled: filled, cells: G.nts.length * cols.length, why: why };
  }

  function tokenizeInput(text, G) {
    var terms = G.ts.slice().sort(function (a, b) { return b.length - a.length; });
    var has = {}; G.ts.forEach(function (t) { has[t] = 1; });
    var numT = ["num", "digit", "number", "int", "const", "n"].filter(function (t) { return has[t]; })[0];
    var idT = ["id", "ident", "identifier", "x", "a"].filter(function (t) { return has[t]; })[0];
    var out = [], errors = [];
    String(text || "").trim().split(/\s+/).filter(Boolean).forEach(function (chunk) {
      if (chunk === END) return;
      if (/^\w+=.+$/.test(chunk) && has[chunk.split("=")[0]]) { var kv = chunk.split("="); out.push({ t: kv[0], lex: kv.slice(1).join("=") }); return; }
      if (has[chunk]) { out.push({ t: chunk, lex: chunk }); return; }
      var i = 0;
      while (i < chunk.length) {
        var rest = chunk.slice(i), hit = null;
        for (var k = 0; k < terms.length; k++) if (rest.indexOf(terms[k]) === 0) { hit = terms[k]; break; }
        var mn = /^\d+(\.\d+)?/.exec(rest), mi = /^[A-Za-z_]\w*/.exec(rest);
        if (mn && numT && (!hit || mn[0].length > hit.length)) { out.push({ t: numT, lex: mn[0] }); i += mn[0].length; continue; }
        if (hit) { out.push({ t: hit, lex: hit }); i += hit.length; continue; }
        if (mi && idT) { out.push({ t: idT, lex: mi[0] }); i += mi[0].length; continue; }
        if (mn && idT) { out.push({ t: idT, lex: mn[0] }); i += mn[0].length; continue; }
        errors.push("“" + rest[0] + "” is not a terminal of the grammar"); i++;
      }
    });
    return { toks: out, errors: errors };
  }

  function ll1Parse(G, T, toks) {
    var stack = [END, G.start], inp = toks.concat([{ t: END, lex: END }]), ip = 0, steps = [], deriv = [G.start], matched = [];
    var ok = false, err = null, guard = 0;
    function snap(action) {
      steps.push({ stack: stack.slice().reverse().join(" "), input: inp.slice(ip).map(function (x) { return x.t; }).join(" "), action: action });
    }
    while (guard++ < 600) {
      var X = stack[stack.length - 1], a = inp[ip].t;
      if (X === END && a === END) { snap("accept"); ok = true; break; }
      if (!G.isNT[X]) {
        if (X === a) { snap("match " + a); stack.pop(); matched.push(a); ip++; continue; }
        snap("error: expected " + X); err = "terminal mismatch: stack top " + X + ", input " + a; break;
      }
      var cell = T.M[X][a] || [];
      if (!cell.length) { snap("error: M[" + X + ", " + a + "] is empty"); err = "no entry M[" + X + ", " + a + "]"; break; }
      var p = G.prods[cell[0] - 1];
      snap(prodStr(p) + (cell.length > 1 ? "  (conflict! used the first)" : ""));
      stack.pop();
      for (var i = p.rhs.length - 1; i >= 0; i--) stack.push(p.rhs[i]);
      deriv.push(matched.concat(stack.slice(1).reverse()).join(" ") || EPS);
    }
    if (guard >= 600) err = "step limit reached (left recursion or a conflict loop)";
    return { steps: steps, accepted: ok, error: err, derivation: deriv };
  }

  /* ================================================================
     LR FAMILY
     ================================================================ */
  function augment(G) {
    var S = G.start + "'";
    while (G.isNT[S] || G.ts.indexOf(S) >= 0) S += "'";
    var P = [{ lhs: S, rhs: [G.start], id: 0 }].concat(G.prods);
    var byLhs = {}; P.forEach(function (p, i) { (byLhs[p.lhs] = byLhs[p.lhs] || []).push(i); });
    return { S: S, P: P, byLhs: byLhs };
  }
  function lr(G, kind) {
    var A = augment(G), P = A.P, F = firstFollow(G), isNT = function (x) { return x === A.S || !!G.isNT[x]; };
    var one = kind === "clr" || kind === "lalr";
    function key(it) { return it[0] + "." + it[1] + (one ? "." + it[2] : ""); }
    function closure(items) {
      var res = items.slice(), seen = {};
      res.forEach(function (it) { seen[key(it)] = 1; });
      for (var i = 0; i < res.length; i++) {
        var p = P[res[i][0]], d = res[i][1], X = p.rhs[d];
        if (X == null || !isNT(X)) continue;
        var las = [null];
        if (one) {
          var extra = {}; extra[res[i][2]] = 1;
          las = Object.keys(F._firstSeq(p.rhs.slice(d + 1), extra).set);
          las = F.order(las);
        }
        (A.byLhs[X] || []).forEach(function (q) {
          las.forEach(function (la) {
            var it = one ? [q, 0, la] : [q, 0], k = key(it);
            if (!seen[k]) { seen[k] = 1; res.push(it); }
          });
        });
      }
      return res;
    }
    function kkey(items) { return items.map(key).sort().join("|"); }
    var start = one ? [[0, 0, END]] : [[0, 0]];
    var states = [{ kernel: start, items: closure(start) }], index = {}, trans = [];
    index[kkey(start)] = 0;
    for (var s = 0; s < states.length; s++) {
      trans[s] = {};
      var syms = [];
      states[s].items.forEach(function (it) { var X = P[it[0]].rhs[it[1]]; if (X != null && syms.indexOf(X) < 0) syms.push(X); });
      syms.forEach(function (X) {
        var ker = states[s].items.filter(function (it) { return P[it[0]].rhs[it[1]] === X; }).map(function (it) { return one ? [it[0], it[1] + 1, it[2]] : [it[0], it[1] + 1]; });
        var k = kkey(ker);
        if (index[k] == null) { index[k] = states.length; states.push({ kernel: ker, items: closure(ker) }); }
        trans[s][X] = index[k];
      });
    }
    var merged = null;
    if (kind === "lalr") {
      // merge states with identical cores
      var coreKey = function (st) { var seen = {}; st.items.forEach(function (it) { seen[it[0] + "." + it[1]] = 1; }); return Object.keys(seen).sort().join("|"); };
      var gIndex = {}, groups = [], map = [];
      states.forEach(function (st, i) {
        var ck = coreKey(st);
        if (gIndex[ck] == null) { gIndex[ck] = groups.length; groups.push([]); }
        groups[gIndex[ck]].push(i); map[i] = gIndex[ck];
      });
      var nst = groups.map(function (g) {
        var items = [], seen = {}, ker = [], kseen = {};
        g.forEach(function (i) {
          states[i].items.forEach(function (it) { var k = key(it); if (!seen[k]) { seen[k] = 1; items.push(it); } });
          states[i].kernel.forEach(function (it) { var k = key(it); if (!kseen[k]) { kseen[k] = 1; ker.push(it); } });
        });
        return { kernel: ker, items: items, from: g };
      });
      var ntr = groups.map(function (g) { var t = {}; Object.keys(trans[g[0]]).forEach(function (X) { t[X] = map[trans[g[0]][X]]; }); return t; });
      merged = { clrStates: states.length };
      states = nst; trans = ntr;
    }
    // table
    var terms = G.ts.concat([END]), ACTION = [], GOTO = [], conflicts = [];
    states.forEach(function (st, i) {
      var row = {}; terms.forEach(function (a) { row[a] = []; });
      function add(a, act) {
        if (!row[a]) row[a] = [];
        var k = act.t + (act.n != null ? act.n : "");
        if (!row[a].some(function (x) { return x.t + (x.n != null ? x.n : "") === k; })) row[a].push(act);
      }
      st.items.forEach(function (it) {
        var p = P[it[0]], X = p.rhs[it[1]];
        if (X != null) { if (!isNT(X)) add(X, { t: "s", n: trans[i][X] }); return; }
        if (it[0] === 0) { add(END, { t: "acc" }); return; }
        var las = kind === "lr0" ? terms : kind === "slr" ? F.FOLLOW[p.lhs] : [it[2]];
        las.forEach(function (a) { add(a, { t: "r", n: it[0] }); });
      });
      ACTION.push(row);
      var g = {}; G.nts.forEach(function (N) { if (trans[i][N] != null) g[N] = trans[i][N]; });
      GOTO.push(g);
      terms.forEach(function (a) {
        var c = row[a];
        if (c.length > 1) {
          var sh = c.filter(function (x) { return x.t === "s"; }).length, rd = c.filter(function (x) { return x.t === "r"; }).length;
          conflicts.push({ state: i, t: a, acts: c.slice(), type: sh && rd ? (rd > 1 ? "S/R + R/R" : "S/R") : "R/R" });
        }
      });
    });
    var sr = conflicts.filter(function (c) { return /S\/R/.test(c.type); }).length, rr = conflicts.filter(function (c) { return /R\/R/.test(c.type); }).length;
    var conflictStates = {}; conflicts.forEach(function (c) { conflictStates[c.state] = 1; });
    return { kind: kind, aug: A, F: F, states: states, trans: trans, ACTION: ACTION, GOTO: GOTO, terms: terms, conflicts: conflicts,
      sr: sr, rr: rr, ok: conflicts.length === 0, conflictStates: conflictStates, merged: merged, one: one };
  }
  function itemStr(R, it) {
    var p = R.aug.P[it[0]], r = p.rhs.slice(); r.splice(it[1], 0, "·");
    return p.lhs + " → " + r.join(" ");
  }
  function stateLines(R, st) { // group LR(1) items by core
    var out = [], idx = {};
    var kset = {}; st.kernel.forEach(function (it) { kset[it[0] + "." + it[1]] = 1; });
    st.items.forEach(function (it) {
      var ck = it[0] + "." + it[1];
      if (idx[ck] == null) { idx[ck] = out.length; out.push({ core: itemStr(R, it), las: [], kernel: !!kset[ck], complete: R.aug.P[it[0]].rhs.length === it[1] }); }
      if (R.one && out[idx[ck]].las.indexOf(it[2]) < 0) out[idx[ck]].las.push(it[2]);
    });
    return out.map(function (o) { return { text: o.core + (R.one ? ", " + R.F.order(o.las).join("/") : ""), kernel: o.kernel, complete: o.complete }; });
  }
  function actStr(a) { return a.t === "s" ? "s" + a.n : a.t === "r" ? "r" + a.n : "acc"; }

  function lrParse(G, R, toks, opt) {
    opt = opt || {};
    var P = R.aug.P, inp = toks.concat([{ t: END, lex: END }]), ip = 0, st = [0], sy = [], nodes = [], steps = [], forms = [];
    var ok = false, err = null, guard = 0, shifts = 0, reduces = 0, notes = [];
    function stackStr() { var s = "" + st[0]; for (var i = 0; i < sy.length; i++) s += " " + sy[i] + " " + st[i + 1]; return s; }
    function inpStr() { return inp.slice(ip).map(function (x) { return x.t; }).join(" "); }
    while (guard++ < 2000) {
      var s = st[st.length - 1], a = inp[ip].t, cell = (R.ACTION[s] || {})[a] || [];
      if (!cell.length) { steps.push({ stack: stackStr(), input: inpStr(), action: "error (blank ACTION[" + s + ", " + a + "])", err: true }); err = "no action in state " + s + " on " + a; break; }
      var act = cell[0];
      if (cell.length > 1) {
        if (opt.yacc) {
          var sh = cell.filter(function (x) { return x.t === "s"; })[0];
          act = sh || cell.filter(function (x) { return x.t === "r"; }).sort(function (x, y) { return x.n - y.n; })[0];
          notes.push("Conflict in state " + s + " on " + a + " resolved Yacc-style (" + actStr(act) + ").");
        } else notes.push("Conflict in state " + s + " on " + a + ": used " + actStr(act) + ".");
      }
      if (act.t === "acc") { steps.push({ stack: stackStr(), input: inpStr(), action: "accept", acc: true }); ok = true; break; }
      if (act.t === "s") {
        steps.push({ stack: stackStr(), input: inpStr(), action: "shift " + act.n });
        st.push(act.n); sy.push(a); nodes.push({ sym: a, lex: inp[ip].lex, term: true }); ip++; shifts++; continue;
      }
      var p = P[act.n], k = p.rhs.length;
      var form = sy.slice(), rest = inp.slice(ip, inp.length - 1).map(function (x) { return x.t; });
      forms.push({ form: form.concat(rest), hs: form.length - k, he: form.length, prod: p });
      steps.push({ stack: stackStr(), input: inpStr(), action: "reduce " + prodStr(p), handle: p.rhs.join(" ") || EPS, hs: form.length - k, he: form.length, sym: form.slice() });
      var kids = nodes.splice(nodes.length - k, k);
      st.splice(st.length - k, k); sy.splice(sy.length - k, k);
      var g = R.GOTO[st[st.length - 1]][p.lhs];
      if (g == null) { err = "no GOTO"; break; }
      st.push(g); sy.push(p.lhs); nodes.push({ sym: p.lhs, prod: p.id, kids: kids }); reduces++;
    }
    if (guard >= 2000) err = "step limit";
    var deriv = [G.start];
    for (var i = forms.length - 1; i >= 0; i--) deriv.push(forms[i].form.join(" ") || EPS);
    return { steps: steps, accepted: ok, error: err, tree: ok ? nodes[0] : null, shifts: shifts, reduces: reduces, derivation: deriv, forms: forms, notes: notes };
  }

  /* ================================================================
     GRAMMAR TRANSFORMS
     ================================================================ */
  function fresh(name, used) { var n = name + "'"; while (used[n]) n += "'"; used[n] = 1; return n; }
  function leftRec(G) {
    var used = {}; G.nts.concat(G.ts).forEach(function (x) { used[x] = 1; });
    var nts = G.nts.slice(), P = {}, steps = [], outOrder = [];
    nts.forEach(function (A) { P[A] = G.prods.filter(function (p) { return p.lhs === A; }).map(function (p) { return p.rhs.slice(); }); });
    var hasEps = G.prods.some(function (p) { return !p.rhs.length; });
    for (var i = 0; i < nts.length; i++) {
      var Ai = nts[i];
      for (var j = 0; j < i; j++) {
        var Aj = nts[j], changed = false, nw = [];
        P[Ai].forEach(function (r) {
          if (r[0] === Aj) { changed = true; P[Aj].forEach(function (d) { nw.push(d.concat(r.slice(1))); }); }
          else nw.push(r);
        });
        if (changed) { P[Ai] = nw; steps.push("Substitute " + Aj + " into " + Ai + ": " + Ai + " → " + nw.map(function (r) { return r.join(" ") || EPS; }).join(" | ")); }
      }
      var rec = P[Ai].filter(function (r) { return r[0] === Ai; }), non = P[Ai].filter(function (r) { return r[0] !== Ai; });
      outOrder.push(Ai);
      if (rec.length) {
        var A2 = fresh(Ai, used);
        P[Ai] = non.map(function (b) { return b.concat([A2]); });
        P[A2] = rec.map(function (r) { return r.slice(1).concat([A2]); }).concat([[]]);
        outOrder.push(A2);
        steps.push("Immediate left recursion in " + Ai + ": α = " + rec.map(function (r) { return r.slice(1).join(" ") || EPS; }).join(", ") +
          "; β = " + non.map(function (r) { return r.join(" ") || EPS; }).join(", ") + " ⇒ " + Ai + " → " + P[Ai].map(function (r) { return r.join(" "); }).join(" | ") +
          ",  " + A2 + " → " + P[A2].map(function (r) { return r.join(" ") || EPS; }).join(" | "));
      }
    }
    var prods = []; outOrder.forEach(function (A) { P[A].forEach(function (r) { prods.push({ lhs: A, rhs: r }); }); });
    if (!steps.length) steps.push("No left recursion found.");
    return { G: mkGrammar(outOrder, prods), steps: steps, warn: hasEps ? "The grammar has ε-productions: the algorithm is guaranteed only for grammars without ε-productions and cycles." : "" };
  }
  function leftFactor(G) {
    var used = {}; G.nts.concat(G.ts).forEach(function (x) { used[x] = 1; });
    var P = {}, order = G.nts.slice(), steps = [];
    order.forEach(function (A) { P[A] = G.prods.filter(function (p) { return p.lhs === A; }).map(function (p) { return p.rhs.slice(); }); });
    var guard = 0, again = true;
    while (again && guard++ < 50) {
      again = false;
      for (var oi = 0; oi < order.length; oi++) {
        var A = order[oi], alts = P[A], best = null;
        var groups = {};
        alts.forEach(function (r) { if (r.length) (groups[r[0]] = groups[r[0]] || []).push(r); });
        Object.keys(groups).forEach(function (f) {
          var g = groups[f]; if (g.length < 2) return;
          var k = 0; while (g.every(function (r) { return r.length > k && r[k] === g[0][k]; })) k++;
          if (!best || k > best.k) best = { k: k, g: g };
        });
        if (!best) continue;
        var pre = best.g[0].slice(0, best.k), A2 = fresh(A, used);
        P[A] = alts.filter(function (r) { return best.g.indexOf(r) < 0; });
        P[A].splice(alts.indexOf(best.g[0]), 0, pre.concat([A2]));
        P[A2] = best.g.map(function (r) { return r.slice(best.k); });
        order.splice(oi + 1, 0, A2);
        steps.push("Common prefix “" + pre.join(" ") + "” in " + A + " ⇒ " + A + " → " + P[A].map(function (r) { return r.join(" ") || EPS; }).join(" | ") +
          ",  " + A2 + " → " + P[A2].map(function (r) { return r.join(" ") || EPS; }).join(" | "));
        again = true; break;
      }
    }
    var prods = []; order.forEach(function (A) { P[A].forEach(function (r) { prods.push({ lhs: A, rhs: r }); }); });
    if (!steps.length) steps.push("No common prefixes: the grammar is already left-factored.");
    return { G: mkGrammar(order, prods), steps: steps };
  }

  /* ================================================================
     PARSE-TREE COUNTER (ambiguity)
     ================================================================ */
  function countParses(G, toks, max) {
    max = max || 4;
    var n = toks.length, F = firstFollow(G), memo = {}, busy = {}, cyclic = false, tmemo = {};
    var minLen = {};
    G.ts.forEach(function (t) { minLen[t] = 1; });
    G.nts.forEach(function (A) { minLen[A] = F.nullable[A] ? 0 : Infinity; });
    for (var it = 0; it < 50; it++) G.prods.forEach(function (p) {
      var s = p.rhs.reduce(function (acc, x) { return acc + (minLen[x] == null ? 1 : minLen[x]); }, 0);
      if (s < minLen[p.lhs]) minLen[p.lhs] = s;
    });
    function ml(x) { return minLen[x] == null ? 1 : minLen[x]; }
    function count(X, i, j) {
      if (!G.isNT[X]) return (j === i + 1 && toks[i].t === X) ? 1 : 0;
      if (j - i < ml(X)) return 0;
      var k = X + "@" + i + "@" + j;
      if (memo[k] != null) return memo[k];
      if (busy[k]) { cyclic = true; return 0; }
      busy[k] = 1;
      var total = 0;
      G.prods.forEach(function (p) { if (p.lhs === X) total += seq(p.rhs, 0, i, j); });
      busy[k] = 0; memo[k] = total;
      return total;
    }
    function seq(r, k, i, j) {
      if (k === r.length) return i === j ? 1 : 0;
      var restMin = 0; for (var q = k + 1; q < r.length; q++) restMin += ml(r[q]);
      var total = 0;
      for (var m = i + ml(r[k]); m <= j - restMin; m++) {
        var a = count(r[k], i, m); if (!a) continue;
        var b = seq(r, k + 1, m, j); if (b) total += a * b;
      }
      return total;
    }
    var total = n || G.start ? count(G.start, 0, n) : 0;
    // enumerate up to max trees
    function trees(X, i, j) {
      if (!G.isNT[X]) return [{ label: toks[i].lex === X ? X : X, leaf: true }];
      var k = X + "@" + i + "@" + j;
      if (tmemo[k]) return tmemo[k];
      tmemo[k] = [];
      var out = [];
      G.prods.forEach(function (p) {
        if (p.lhs !== X || out.length >= max) return;
        seqTrees(p.rhs, 0, i, j).forEach(function (kids) { if (out.length < max) out.push({ label: X, kids: kids.length ? kids : [{ label: EPS, leaf: true, eps: true }] }); });
      });
      tmemo[k] = out;
      return out;
    }
    function seqTrees(r, k, i, j) {
      if (k === r.length) return i === j ? [[]] : [];
      var restMin = 0; for (var q = k + 1; q < r.length; q++) restMin += ml(r[q]);
      var res = [];
      for (var m = i + ml(r[k]); m <= j - restMin && res.length < max; m++) {
        if (!count(r[k], i, m)) continue;
        var rest = seqTrees(r, k + 1, m, j); if (!rest.length) continue;
        trees(r[k], i, m).forEach(function (t) { rest.forEach(function (rs) { if (res.length < max) res.push([t].concat(rs)); }); });
      }
      return res;
    }
    var list = total ? trees(G.start, 0, n) : [];
    return { count: total, trees: list, cyclic: cyclic };
  }

  /* ================================================================
     OPERATOR PRECEDENCE
     ================================================================ */
  function opPrec(G) {
    var errs = [];
    G.prods.forEach(function (p) {
      if (!p.rhs.length) errs.push("ε-production " + prodStr(p));
      for (var i = 0; i + 1 < p.rhs.length; i++) if (G.isNT[p.rhs[i]] && G.isNT[p.rhs[i + 1]]) errs.push("adjacent nonterminals " + p.rhs[i] + " " + p.rhs[i + 1] + " in " + prodStr(p));
    });
    var LEAD = {}, TRAIL = {};
    G.nts.forEach(function (A) { LEAD[A] = {}; TRAIL[A] = {}; });
    var ch = true, g = 0;
    while (ch && g++ < 200) {
      ch = false;
      G.prods.forEach(function (p) {
        var r = p.rhs, A = p.lhs;
        function addL(a) { if (!LEAD[A][a]) { LEAD[A][a] = 1; ch = true; } }
        function addT(a) { if (!TRAIL[A][a]) { TRAIL[A][a] = 1; ch = true; } }
        if (r.length) {
          if (!G.isNT[r[0]]) addL(r[0]);
          else { Object.keys(LEAD[r[0]]).forEach(addL); if (r[1] != null && !G.isNT[r[1]]) addL(r[1]); }
          var z = r.length - 1;
          if (!G.isNT[r[z]]) addT(r[z]);
          else { Object.keys(TRAIL[r[z]]).forEach(addT); if (z > 0 && !G.isNT[r[z - 1]]) addT(r[z - 1]); }
        }
      });
    }
    var T = G.ts.concat([END]), rel = {};
    T.forEach(function (a) { rel[a] = {}; T.forEach(function (b) { rel[a][b] = []; }); });
    function put(a, b, r) { if (rel[a] && rel[a][b] && rel[a][b].indexOf(r) < 0) rel[a][b].push(r); }
    G.prods.forEach(function (p) {
      var r = p.rhs;
      for (var i = 0; i + 1 < r.length; i++) {
        var x = r[i], y = r[i + 1];
        if (!G.isNT[x] && !G.isNT[y]) put(x, y, "=");
        if (i + 2 < r.length && !G.isNT[x] && G.isNT[y] && !G.isNT[r[i + 2]]) put(x, r[i + 2], "=");
        if (!G.isNT[x] && G.isNT[y]) Object.keys(LEAD[y]).forEach(function (b) { put(x, b, "<"); });
        if (G.isNT[x] && !G.isNT[y]) Object.keys(TRAIL[x]).forEach(function (a) { put(a, y, ">"); });
      }
    });
    Object.keys(LEAD[G.start] || {}).forEach(function (b) { put(END, b, "<"); });
    Object.keys(TRAIL[G.start] || {}).forEach(function (a) { put(a, END, ">"); });
    var conflicts = [];
    T.forEach(function (a) { T.forEach(function (b) { if (rel[a][b].length > 1) conflicts.push(a + " " + b); }); });
    // precedence functions
    var funcs = null, cycle = false;
    if (!conflicts.length) {
      var nodes = [], par = {};
      T.forEach(function (a) { nodes.push("f" + a); nodes.push("g" + a); });
      nodes.forEach(function (x) { par[x] = x; });
      function find(x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }
      T.forEach(function (a) { T.forEach(function (b) { if (rel[a][b][0] === "=") par[find("f" + a)] = find("g" + b); }); });
      var adj = {};
      nodes.forEach(function (x) { adj[find(x)] = adj[find(x)] || {}; });
      T.forEach(function (a) { T.forEach(function (b) {
        var r0 = rel[a][b][0];
        if (r0 === ">") adj[find("f" + a)][find("g" + b)] = 1;
        if (r0 === "<") adj[find("g" + b)][find("f" + a)] = 1;
      }); });
      var memo = {}, onst = {};
      function lp(u) {
        if (memo[u] != null) return memo[u];
        if (onst[u]) { cycle = true; return 0; }
        onst[u] = 1; var best = 0;
        Object.keys(adj[u] || {}).forEach(function (v) { best = Math.max(best, 1 + lp(v)); });
        onst[u] = 0; memo[u] = best; return best;
      }
      var f = {}, gg = {};
      T.forEach(function (a) { f[a] = lp(find("f" + a)); gg[a] = lp(find("g" + a)); });
      if (!cycle) funcs = { f: f, g: gg };
    }
    function asArr(o) { return G.ts.filter(function (t) { return o[t]; }); }
    var L2 = {}, T2 = {}; G.nts.forEach(function (A) { L2[A] = asArr(LEAD[A]); T2[A] = asArr(TRAIL[A]); });
    return { isOpGrammar: !errs.length, errs: errs, LEADING: L2, TRAILING: T2, rel: rel, terms: T, conflicts: conflicts, funcs: funcs, cycle: cycle };
  }
  function opParse(G, R, toks) {
    var stack = [{ s: END, t: true }], inp = toks.concat([{ t: END, lex: END }]), ip = 0, steps = [], ok = false, err = null, g = 0;
    var NT = G.start || "E";
    function topT() { for (var i = stack.length - 1; i >= 0; i--) if (stack[i].t) return i; return 0; }
    function sstr() { return stack.map(function (x) { return x.s; }).join(" "); }
    while (g++ < 500) {
      var ti = topT(), a = stack[ti].s, b = inp[ip].t;
      if (a === END && b === END) { steps.push({ stack: sstr(), input: "$", rel: "", action: "accept" }); ok = true; break; }
      var r = ((R.rel[a] || {})[b] || [])[0];
      if (r === "<" || r === "=") {
        steps.push({ stack: sstr(), input: inp.slice(ip).map(function (x) { return x.t; }).join(" "), rel: a + " " + (r === "<" ? "⋖" : "≐") + " " + b, action: "shift " + b });
        stack.push({ s: b, t: true }); ip++; continue;
      }
      if (r === ">") {
        var before = sstr(), popped = [], last = null;
        while (stack.length > 1) {
          var x = stack.pop(); popped.unshift(x.s);
          if (x.t) {
            last = x.s;
            var t2 = topT(), rr = ((R.rel[stack[t2].s] || {})[last] || [])[0];
            if (rr === "<") { if (!stack[stack.length - 1].t) popped.unshift(stack.pop().s); break; }
          }
        }
        steps.push({ stack: before, input: inp.slice(ip).map(function (x) { return x.t; }).join(" "), rel: a + " ⋗ " + b, action: "reduce handle " + popped.join(" ") });
        stack.push({ s: NT, t: false }); continue;
      }
      steps.push({ stack: sstr(), input: inp.slice(ip).map(function (x) { return x.t; }).join(" "), rel: a + " ? " + b, action: "error: no relation", err: true });
      err = "no relation between " + a + " and " + b; break;
    }
    return { steps: steps, accepted: ok, error: err };
  }

  /* ================================================================
     SDT
     ================================================================ */
  function sdtRun(G, toks) {
    var R = lr(G, "lalr"), notes = [];
    if (!R.ok) {
      var R2 = lr(G, "clr");
      if (R2.ok) R = R2; else notes.push("The grammar is not LR(1) (conflicts): Yacc defaults are used to build one parse tree (shift on S/R, earlier production on R/R).");
    }
    var parse = lrParse(G, R, toks, { yacc: true });
    notes = notes.concat(parse.notes.slice(0, 3));
    if (!parse.accepted) return { ok: false, error: "Input rejected by the parser: " + parse.error, notes: notes };
    var out = [], order = [], errors = [];
    function termAttrs(lex) {
      var v = /^-?\d+(\.\d+)?$/.test(lex) ? Number(lex) : lex;
      return { lexval: v, val: v, value: v, name: lex, lexeme: lex };
    }
    function prep(node) {
      if (node.term) { node.attrs = termAttrs(node.lex); return; }
      node.attrs = {}; (node.kids || []).forEach(prep);
    }
    var root = parse.tree; prep(root);
    var cache = {};
    function compile(code, p) {
      var k = p.id + "|" + code; if (cache[k]) return cache[k];
      var syms = [p.lhs].concat(p.rhs);
      function resolve(raw) {
        if (syms.indexOf(raw) >= 0) return raw === p.lhs ? "__L" : "__S(" + JSON.stringify(raw) + ",0)";
        var m = /^(.*?)(\d+)('*)$/.exec(raw), base, idx;
        if (m && syms.indexOf(m[1] + m[3]) >= 0) { base = m[1] + m[3]; idx = +m[2]; }
        else { var m2 = /^([A-Za-z_]+)(\d+)('+)$/.exec(raw); if (m2 && syms.indexOf(m2[1] + m2[3]) >= 0) { base = m2[1] + m2[3]; idx = +m2[2]; } }
        if (base == null) return null;
        return "__S(" + JSON.stringify(base) + "," + idx + ")";
      }
      var js = code.replace(/([A-Za-z_][\w]*'*\d*'*)\.([A-Za-z_]\w*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\$\$|\$(\d+)/g, function (all, sym, attr, str, num) {
        if (str) return str;
        if (all === "$$") return "__L.val";
        if (num) return "__R(" + num + ").val";
        var r = resolve(sym);
        return r ? r + "." + attr : all;
      });
      var fn;
      try { fn = new Function("__L", "__R", "__S", "print", "printf", "Math", js + "\n;"); }
      catch (e) { throw new Error("Cannot read action { " + code + " }: " + e.message); }
      cache[k] = fn; return fn;
    }
    function print() { out.push(Array.prototype.slice.call(arguments).map(String).join(" ")); }
    function printf(fmt) { var a = Array.prototype.slice.call(arguments, 1), i = 0; out.push(String(fmt).replace(/%[dsfc]/g, function () { return String(a[i++]); }).replace(/\\n/g, "")); }
    function walk(node) {
      if (node.term) return;
      var p = G.prods[node.prod - 1], kids = node.kids || [], k = 0;
      function R1(n) { var c = kids[n - 1]; if (!c) throw new Error("$" + n + " does not exist in " + prodStr(p)); return c.attrs; }
      function S1(name, idx) {
        // idx 0: first occurrence on the right side; idx ≥ 1: idx-th occurrence on the right side
        var hit = 0;
        for (var q = 0; q < p.rhs.length; q++) if (p.rhs[q] === name) { hit++; if (idx === 0 || hit === idx) return kids[q].attrs; }
        if (name === p.lhs) return node.attrs;
        throw new Error(name + (idx || "") + " not found in " + prodStr(p));
      }
      p.items.forEach(function (it) {
        if (it.sym != null) { walk(kids[k]); k++; return; }
        order.push({ prod: prodStr(p), code: it.act });
        try { compile(it.act, p)(node.attrs, R1, S1, print, printf, Math); }
        catch (e) { errors.push(e.message + "  (in " + prodStr(p) + ")"); }
      });
    }
    walk(root);
    function attrStr(a) {
      return Object.keys(a).filter(function (k) { return a[k] !== undefined; }).map(function (k) { return k + "=" + (typeof a[k] === "object" ? JSON.stringify(a[k]) : a[k]); }).join(", ");
    }
    function toTree(node) {
      if (node.term) return { label: node.lex === node.sym ? node.sym : node.sym + " " + node.lex, cls: "leaf" };
      var kids = (node.kids || []).map(toTree);
      if (!kids.length) kids = [{ label: EPS, cls: "leaf" }];
      return { label: node.sym, kids: kids, sub: attrStr(node.attrs) };
    }
    var rootVal = root.attrs.val !== undefined ? root.attrs.val : root.attrs[Object.keys(root.attrs)[0]];
    return { ok: true, output: out, value: rootVal, attrs: root.attrs, tree: toTree(root), order: order, errors: errors, notes: notes, kind: R.kind };
  }

  D.eng.parse = { tokenizeC: tokenizeC, parseGrammar: parseGrammar, firstFollow: firstFollow, ll1: ll1, ll1Parse: ll1Parse, lr: lr, lrParse: lrParse,
    stateLines: stateLines, leftRec: leftRec, leftFactor: leftFactor, countParses: countParses, opPrec: opPrec, opParse: opParse, sdtRun: sdtRun,
    tokenizeInput: tokenizeInput, prodStr: prodStr, grammarText: grammarText };

  /* ================================================================
     VALIDATORS (tools/check_widgets.js)
     ================================================================ */
  function vGram(text) { var G = parseGrammar(text); return { G: G, errs: G.errors.slice() }; }
  function vInput(G, a, errs) { if (a["data-input"] != null) { var t = tokenizeInput(a["data-input"], G); t.errors.forEach(function (e) { errs.push("input: " + e); }); return t.toks; } return null; }
  D.validate["lex-count"] = function (text) { tokenizeC(text); return []; };
  D.validate["ff-calc"] = function (text) { var r = vGram(text); if (!r.errs.length) firstFollow(r.G); return r.errs; };
  D.validate["ll1-calc"] = function (text, a) {
    var r = vGram(text); if (r.errs.length) return r.errs;
    var T = ll1(r.G), toks = vInput(r.G, a, r.errs);
    if (toks && T.isLL1) { var p = ll1Parse(r.G, T, toks); if (!p.accepted && a["data-expect"] !== "reject") r.errs.push("input not accepted: " + p.error); }
    return r.errs;
  };
  D.validate["lr-calc"] = function (text, a) {
    var r = vGram(text); if (r.errs.length) return r.errs;
    var kind = a["data-kind"] || "slr", toks = vInput(r.G, a, r.errs);
    var R = lr(r.G, kind === "all" ? "lalr" : kind);
    if (toks && R.ok) { var p = lrParse(r.G, R, toks); if (!p.accepted && a["data-expect"] !== "reject") r.errs.push("input not accepted: " + p.error); }
    return r.errs;
  };
  D.validate["gx-calc"] = function (text) { var r = vGram(text); if (!r.errs.length) { leftRec(r.G); leftFactor(r.G); } return r.errs; };
  D.validate["ambig-calc"] = function (text, a) {
    var r = vGram(text); if (r.errs.length) return r.errs;
    var toks = vInput(r.G, a, r.errs); if (!toks) r.errs.push("missing data-input");
    else if (!countParses(r.G, toks, 1).count) r.errs.push("the input has no parse tree");
    return r.errs;
  };
  D.validate["op-prec"] = function (text, a) {
    var r = vGram(text); if (r.errs.length) return r.errs;
    var R = opPrec(r.G), toks = vInput(r.G, a, r.errs);
    if (toks && R.isOpGrammar && !R.conflicts.length) { var p = opParse(r.G, R, toks); if (!p.accepted && a["data-expect"] !== "reject") r.errs.push("input not accepted: " + p.error); }
    return r.errs;
  };
  D.validate["sdt-sim"] = function (text, a) {
    var r = vGram(text); if (r.errs.length) return r.errs;
    var toks = vInput(r.G, a, r.errs); if (!toks) return r.errs.concat(["missing data-input"]);
    var s = sdtRun(r.G, toks);
    if (!s.ok) r.errs.push(s.error); else s.errors.forEach(function (e) { r.errs.push(e); });
    return r.errs;
  };

  /* ================================================================
     WIDGET HELPERS
     ================================================================ */
  function src(host) { return U.srcText(host).join("\n"); }
  function rows(t) { return Math.min(14, Math.max(3, String(t).split("\n").length + 1)); }
  function editor(body, text, input, extra) {
    body.innerHTML = '<div class="w-row" style="align-items:flex-start">' +
      '<label class="w-field" style="flex:1 1 320px">Grammar<textarea class="g-src" rows="' + rows(text) + '" spellcheck="false">' + esc(text) + "</textarea></label>" +
      '<div style="display:flex;flex-direction:column;gap:8px">' +
      (input != null ? '<label class="w-field">Input string<input type="text" class="g-inp" value="' + esc(input) + '" size="22"></label>' : "") +
      (extra || "") + '<button class="btn sm g-run" type="button">Run ▶</button></div></div><div class="g-out"></div>';
    return { out: U.$(".g-out", body), src: U.$(".g-src", body), inp: U.$(".g-inp", body), run: U.$(".g-run", body) };
  }
  function errBox(list) { return '<div class="w-out"><span class="bad">' + list.map(esc).join("<br>") + "</span></div>"; }
  function setHtml(arr) { return '<span class="set">{ ' + arr.map(esc).join(", ") + " }</span>"; }
  function sec(title, html) { return '<div class="w-section"><h5>' + title + "</h5>" + html + "</div>"; }
  function gramPre(G) { return '<pre class="gram">' + G.prods.map(function (p) { return "<b>" + p.id + "</b>  " + esc(prodStr(p)); }).join("\n") + "</pre>"; }
  function traceTable(head, rowsArr, cls) {
    return '<div class="w-scroll"><table class="trace"><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rowsArr.map(function (r) { return "<tr" + (r.cls ? ' class="' + r.cls + '"' : "") + ">" + r.cells.map(function (c, i) { return '<td class="' + (cls[i] || "") + '">' + c + "</td>"; }).join("") + "</tr>"; }).join("") +
      "</tbody></table></div>";
  }
  function ffTables(G, F) {
    return '<div class="w-scroll"><table class="ptab"><thead><tr><th>Nonterminal</th><th>nullable</th><th>FIRST</th><th>FOLLOW</th></tr></thead><tbody>' +
      G.nts.map(function (A) {
        return '<tr><td class="st">' + esc(A) + "</td><td>" + (F.nullable[A] ? "yes" : "no") + '</td><td style="text-align:left">' + setHtml(F.FIRST[A]) + '</td><td style="text-align:left">' + setHtml(F.FOLLOW[A]) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* ---------- .lex-count ---------- */
  D.register("lex-count", function (host) {
    var text = (host.textContent || "").replace(/^\n+|\s+$/g, "").replace(/^[ \t]+/gm, function (m) { return m; });
    var lines = text.split("\n"), ind = Infinity;
    lines.forEach(function (l) { if (l.trim()) ind = Math.min(ind, /^\s*/.exec(l)[0].length); });
    if (isFinite(ind)) text = lines.map(function (l) { return l.slice(ind); }).join("\n");
    var body = U.shell(host, "Token counter (C, maximal munch)");
    body.innerHTML = '<label class="w-field">C source<textarea class="l-src" rows="' + rows(text) + '" spellcheck="false">' + esc(text) + '</textarea></label>' +
      '<button class="btn sm l-run" type="button">Count tokens ▶</button><div class="l-out"></div>';
    var NAMES = { kw: "keyword", id: "identifier", num: "constant", str: "string literal", op: "operator", punct: "punctuator", err: "lexical error" };
    function run() {
      var r = tokenizeC(U.$(".l-src", body).value), h = "";
      h += '<div class="kv-row"><span>Tokens: <b>' + r.count + "</b></span>" + Object.keys(NAMES).filter(function (k) { return r.counts[k]; }).map(function (k) { return "<span>" + NAMES[k] + ": <b>" + r.counts[k] + "</b></span>"; }).join("") + "</div>";
      h += '<div>' + r.tokens.map(function (t, i) { return '<span class="tok ' + t.cls + '" title="' + NAMES[t.cls] + '">' + esc(t.text) + "<sub>" + (i + 1) + "</sub></span>"; }).join("") + "</div>";
      h += '<div class="tok-legend">Colours: <span class="tok kw">keyword</span><span class="tok id">identifier</span><span class="tok num">constant</span><span class="tok str">string</span><span class="tok op">operator</span><span class="tok punct">punctuator</span><span class="tok err">error</span></div>';
      if (r.errors.length) h += errBox(r.errors.map(function (e) { return e.replace(/<\/?code>/g, ""); }));
      if (r.notes.length) h += '<div class="w-note">' + r.notes.join("<br>") + "</div>";
      U.$(".l-out", body).innerHTML = h;
    }
    U.$(".l-run", body).addEventListener("click", run); run();
  });

  /* ---------- .ff-calc ---------- */
  D.register("ff-calc", function (host) {
    var text = src(host), body = U.shell(host, "FIRST & FOLLOW calculator"), ed = editor(body, text, null);
    function run() {
      var G = parseGrammar(ed.src.value); if (G.errors.length) { ed.out.innerHTML = errBox(G.errors); return; }
      var F = firstFollow(G), h = sec("Productions", gramPre(G)) + sec("Sets", ffTables(G, F));
      h += sec("Where each FOLLOW entry comes from", '<ul class="w-note" style="margin:0">' + G.nts.map(function (A) {
        return "<li><b>FOLLOW(" + esc(A) + ")</b>: " + (F.reasons[A].length ? F.reasons[A].map(esc).join("; ") : "A never appears on a right side") + "</li>";
      }).join("") + "</ul>");
      ed.out.innerHTML = h;
    }
    ed.run.addEventListener("click", run); run();
  });

  /* ---------- .ll1-calc ---------- */
  function ll1TableHtml(G, T) {
    var h = '<div class="w-scroll"><table class="ptab"><thead><tr><th></th>' + T.cols.map(function (a) { return "<th>" + esc(a) + "</th>"; }).join("") + "</tr></thead><tbody>";
    G.nts.forEach(function (A) {
      h += '<tr><td class="st">' + esc(A) + "</td>" + T.cols.map(function (a) {
        var c = T.M[A][a];
        return '<td class="' + (c.length > 1 ? "conf" : "") + '">' + c.map(function (id) { return '<span title="' + esc(prodStr(G.prods[id - 1])) + '">' + esc(prodStr(G.prods[id - 1]).replace(A + " → ", A + "→")) + "</span>"; }).join("<br>") + "</td>";
      }).join("") + "</tr>";
    });
    return h + "</tbody></table></div>";
  }
  D.register("ll1-calc", function (host) {
    var text = src(host), input = host.getAttribute("data-input") || "", body = U.shell(host, "LL(1) table & predictive parser");
    var ed = editor(body, text, input);
    function run() {
      var G = parseGrammar(ed.src.value); if (G.errors.length) { ed.out.innerHTML = errBox(G.errors); return; }
      var T = ll1(G), h = "";
      h += '<div class="verdict-row"><span class="' + (T.isLL1 ? "yes" : "no") + '">' + (T.isLL1 ? "LL(1) ✓" : "not LL(1) ✗ (" + T.conflicts.length + " multiply-defined entr" + (T.conflicts.length === 1 ? "y" : "ies") + ")") +
        "</span><span>" + T.filled + " filled / " + T.cells + " cells</span></div>";
      if (!T.isLL1 && T.why.length) h += '<div class="w-note">Reasons: ' + T.why.map(esc).join("; ") + "</div>";
      h += sec("Productions", gramPre(G)) + sec("FIRST / FOLLOW", ffTables(G, T.F)) + sec("Predictive parsing table M[A, a]", ll1TableHtml(G, T));
      var tin = tokenizeInput(ed.inp.value, G);
      if (ed.inp.value.trim()) {
        if (tin.errors.length) h += errBox(tin.errors);
        else {
          var P = ll1Parse(G, T, tin.toks);
          h += sec("Parse of “" + esc(ed.inp.value) + "” (stack top on the left)", traceTable(["Stack", "Input", "Action"], P.steps.map(function (s) {
            return { cls: s.action === "accept" ? "acc" : /^error/.test(s.action) ? "err" : "", cells: [esc(s.stack), esc(s.input), esc(s.action)] };
          }), ["stk", "inp", "act"]));
          h += P.accepted ? '<div class="w-out"><span class="ok">Accepted</span> in ' + P.steps.length + " steps. Leftmost derivation: " + P.derivation.map(esc).join(" ⇒ ") + "</div>"
            : '<div class="w-out"><span class="bad">Rejected:</span> ' + esc(P.error || "") + "</div>";
        }
      }
      ed.out.innerHTML = h;
    }
    ed.run.addEventListener("click", run); run();
  });

  /* ---------- .lr-calc ---------- */
  var KNAME = { lr0: "LR(0)", slr: "SLR(1)", lalr: "LALR(1)", clr: "CLR(1)" };
  function lrTableHtml(G, R) {
    var nts = G.nts.filter(function (A) { return R.GOTO.some(function (g) { return g[A] != null; }); });
    var h = '<div class="w-scroll"><table class="ptab"><thead><tr><th rowspan="2">State</th><th class="grp" colspan="' + R.terms.length + '">ACTION</th>' +
      (nts.length ? '<th class="grp" colspan="' + nts.length + '">GOTO</th>' : "") + "</tr><tr>" +
      R.terms.map(function (a) { return "<th>" + esc(a) + "</th>"; }).join("") + nts.map(function (A) { return "<th>" + esc(A) + "</th>"; }).join("") + "</tr></thead><tbody>";
    R.ACTION.forEach(function (row, i) {
      h += '<tr><td class="st">' + i + "</td>" + R.terms.map(function (a) {
        var c = row[a];
        return '<td class="' + (c.length > 1 ? "conf" : "") + '">' + c.map(function (x) { return '<span class="' + (x.t === "s" ? "sh" : x.t === "r" ? "rd" : "ac") + '">' + actStr(x) + "</span>"; }).join(" / ") + "</td>";
      }).join("") + nts.map(function (A) { return "<td>" + (R.GOTO[i][A] != null ? R.GOTO[i][A] : "") + "</td>"; }).join("") + "</tr>";
    });
    return h + "</tbody></table></div>";
  }
  function isetsHtml(R) {
    return '<div class="isets">' + R.states.map(function (st, i) {
      var name = "I" + i + (st.from && st.from.length > 1 ? '  <span style="font-weight:400">(CLR ' + st.from.map(function (x) { return "I" + x; }).join(" ∪ ") + ")</span>" : "");
      var go = Object.keys(R.trans[i]).map(function (X) { return esc(X) + " → I" + R.trans[i][X]; }).join(" · ");
      return '<div class="iset' + (R.conflictStates[i] ? " conf" : "") + '"><b>' + name + "</b>" +
        stateLines(R, st).map(function (l) { return '<div class="' + (l.complete ? "red" : l.kernel ? "" : "cl") + '">' + esc(l.text) + "</div>"; }).join("") +
        (go ? '<span class="go">goto: ' + go + "</span>" : "") + "</div>";
    }).join("") + '</div><div class="w-note">Kernel items in normal text, closure items muted, complete items (reductions) in orange; red header = state with a conflict.</div>';
  }
  function automatonSVG(R) {
    var nodes = R.states.map(function (st, i) {
      return { id: "I" + i, label: "I" + i + "\n" + stateLines(R, st).map(function (l) { return l.text; }).join("\n"), head: true, cls: R.conflictStates[i] ? "bad" : i === 0 ? "entry" : "" };
    });
    var edges = [];
    R.trans.forEach(function (t, i) { Object.keys(t).forEach(function (X) { edges.push({ from: "I" + i, to: "I" + t[X], label: X }); }); });
    return D.graphSVG({ nodes: nodes, edges: edges }, { title: "LR automaton", maxW: 1100 });
  }
  function lrTrace(G, R, toks) {
    var P = lrParse(G, R, toks), h = "";
    h += traceTable(["Stack (top on the right)", "Input", "Action", "Handle"], P.steps.map(function (s) {
      return { cls: s.acc ? "acc" : s.err ? "err" : "", cells: [esc(s.stack), esc(s.input), esc(s.action), s.handle ? '<span class="hd">' + esc(s.handle) + "</span>" : ""] };
    }), ["stk", "inp", "act", ""]);
    if (P.accepted) {
      h += '<div class="w-out"><span class="ok">Accepted.</span> ' + P.shifts + " shifts, " + P.reduces + " reductions, " + P.steps.length + " moves.</div>";
      h += '<div class="w-note"><b>Rightmost derivation</b> (the reductions read backwards): ' + P.derivation.map(esc).join(" ⇒ ") + "</div>";
    } else h += '<div class="w-out"><span class="bad">Rejected:</span> ' + esc(P.error || "") + "</div>";
    if (P.notes.length) h += '<div class="w-note">' + P.notes.map(esc).join("<br>") + "</div>";
    return h;
  }
  function conflictList(G, R) {
    if (!R.conflicts.length) return "";
    return '<ul class="w-note" style="margin:4px 0">' + R.conflicts.map(function (c) {
      return "<li><b>" + c.type + "</b> in I" + c.state + " on <code>" + esc(c.t) + "</code>: " + c.acts.map(function (x) { return x.t === "r" ? "reduce " + esc(prodStr(G.prods[x.n - 1])) : x.t === "s" ? "shift " + x.n : "accept"; }).join(" vs ") + "</li>";
    }).join("") + "</ul>";
  }
  D.register("lr-calc", function (host) {
    var text = src(host), input = host.getAttribute("data-input") || "", kind0 = host.getAttribute("data-kind") || "slr";
    var body = U.shell(host, "LR parser generator · LR(0) / SLR(1) / LALR(1) / CLR(1)");
    var ed = editor(body, text, input, '<label class="w-field">Method' + U.select("g-kind", [["lr0", "LR(0)"], ["slr", "SLR(1)"], ["lalr", "LALR(1)"], ["clr", "CLR(1)"], ["all", "Compare all four"]], kind0) + "</label>");
    var kindSel = U.$(".g-kind", body);
    function one(G, kind) {
      var R = lr(G, kind), h = "";
      h += '<div class="verdict-row"><span class="' + (R.ok ? "yes" : "no") + '">' + KNAME[kind] + (R.ok ? " ✓ no conflicts" : " ✗ " + R.sr + " S/R, " + R.rr + " R/R conflict cell(s)") + "</span><span>" + R.states.length + " states</span>" +
        (R.merged ? "<span>merged from " + R.merged.clrStates + " CLR(1) states</span>" : "") + "</div>";
      h += conflictList(G, R);
      h += sec("Item sets", isetsHtml(R) + '<button class="btn ghost sm g-dia" type="button">Draw the automaton</button><div class="g-dia-out"></div>');
      h += sec(KNAME[kind] + " parsing table", lrTableHtml(G, R) + '<div class="w-note">sN = shift and go to N · rK = reduce by production K (numbering above; 0 is ' + esc(R.aug.S) + " → " + esc(G.start) + ") · acc = accept · blank = error.</div>");
      return { R: R, h: h };
    }
    function run() {
      var G = parseGrammar(ed.src.value); if (G.errors.length) { ed.out.innerHTML = errBox(G.errors); return; }
      var kind = kindSel.value, h = sec("Productions (0: augmented)", '<pre class="gram"><b>0</b>  ' + esc(augment(G).S + " → " + G.start) + "\n" + gramPre(G).replace(/^<pre class="gram">|<\/pre>$/g, "") + "</pre>");
      var R;
      if (kind === "all") {
        var rs = ["lr0", "slr", "lalr", "clr"].map(function (k) { return lr(G, k); });
        h += sec("Comparison", '<div class="w-scroll"><table class="ptab"><thead><tr><th>Method</th><th>states</th><th>S/R cells</th><th>R/R cells</th><th>verdict</th></tr></thead><tbody>' +
          rs.map(function (r) { return "<tr><td class=\"st\">" + KNAME[r.kind] + "</td><td>" + r.states.length + "</td><td>" + r.sr + "</td><td>" + r.rr + "</td><td>" + (r.ok ? '<span class="sh">' + KNAME[r.kind] + "</span>" : '<span class="rd">not ' + KNAME[r.kind] + "</span>") + "</td></tr>"; }).join("") + "</tbody></table></div>");
        var best = rs.filter(function (r) { return r.ok; })[0];
        h += '<div class="w-note">Strongest method needed: ' + (best ? KNAME[best.kind] : "none (the grammar is not LR(1) — ambiguous or needs more lookahead)") + ". Details below for LALR(1); switch the method to see the others.</div>";
        var o = one(G, "lalr"); h += o.h; R = o.R;
      } else { var o2 = one(G, kind); h += sec("FOLLOW sets (used by SLR)", ffTables(G, o2.R.F)) + o2.h; R = o2.R; }
      if (ed.inp.value.trim()) {
        var t = tokenizeInput(ed.inp.value, G);
        h += t.errors.length ? errBox(t.errors) : sec("Shift-reduce parse of “" + esc(ed.inp.value) + "”" + (R.ok ? "" : " (conflicts: the first action of a cell is used)"), lrTrace(G, R, t.toks));
      }
      ed.out.innerHTML = h;
      var b = U.$(".g-dia", ed.out);
      if (b) b.addEventListener("click", function () { U.$(".g-dia-out", ed.out).innerHTML = '<div class="w-scroll">' + automatonSVG(R) + "</div>"; b.remove(); });
    }
    ed.run.addEventListener("click", run); kindSel.addEventListener("change", run); run();
  });

  /* ---------- .gx-calc ---------- */
  D.register("gx-calc", function (host) {
    var text = src(host), op0 = host.getAttribute("data-op") || "both", body = U.shell(host, "Grammar transformer · left recursion & left factoring");
    var ed = editor(body, text, null, '<label class="w-field">Transform' + U.select("g-op", [["leftrec", "Remove left recursion"], ["factor", "Left factor"], ["both", "Both (recursion, then factoring)"]], op0) + "</label>");
    var opSel = U.$(".g-op", body);
    function run() {
      var G = parseGrammar(ed.src.value); if (G.errors.length) { ed.out.innerHTML = errBox(G.errors); return; }
      var op = opSel.value, h = "", cur = G;
      if (op !== "factor") { var a = leftRec(cur); h += sec("Removing left recursion", '<ol class="w-note" style="margin:0">' + a.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" + (a.warn ? '<div class="w-note">' + esc(a.warn) + "</div>" : "")); cur = a.G; }
      if (op !== "leftrec") { var b = leftFactor(cur); h += sec("Left factoring", '<ol class="w-note" style="margin:0">' + b.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>"); cur = b.G; }
      var T = ll1(cur);
      h += sec("Result", '<pre class="gram">' + esc(grammarText(cur)) + "</pre>" + '<div class="verdict-row"><span class="' + (T.isLL1 ? "yes" : "no") + '">' + (T.isLL1 ? "result is LL(1)" : "result is still not LL(1)") + "</span></div>");
      ed.out.innerHTML = h;
    }
    ed.run.addEventListener("click", run); opSel.addEventListener("change", run); run();
  });

  /* ---------- .ambig-calc ---------- */
  D.register("ambig-calc", function (host) {
    var text = src(host), input = host.getAttribute("data-input") || "", max = +(host.getAttribute("data-max") || 4), body = U.shell(host, "Parse-tree counter (ambiguity witness)");
    var ed = editor(body, text, input);
    function run() {
      var G = parseGrammar(ed.src.value); if (G.errors.length) { ed.out.innerHTML = errBox(G.errors); return; }
      var t = tokenizeInput(ed.inp.value, G); if (t.errors.length) { ed.out.innerHTML = errBox(t.errors); return; }
      var r = countParses(G, t.toks, max), h = "";
      h += '<div class="verdict-row"><span class="' + (r.count === 1 ? "yes" : "no") + '">' + r.count + " parse tree" + (r.count === 1 ? "" : "s") + "</span>" +
        (r.count > 1 ? '<span class="no">ambiguous for this string</span>' : "") + "</div>";
      if (r.cyclic) h += '<div class="w-note">The grammar has a cycle (A ⇒⁺ A): some strings have infinitely many trees; the count ignores trees that repeat a cycle.</div>';
      h += r.trees.map(function (tr, i) {
        function conv(n) { return n.leaf ? { label: n.label, cls: "leaf" } : { label: n.label, kids: n.kids.map(conv) }; }
        return sec("Tree " + (i + 1), D.treeSVG(conv(tr), { title: "parse tree " + (i + 1), maxW: 560 }));
      }).join("");
      if (r.count > r.trees.length) h += '<div class="w-note">Showing ' + r.trees.length + " of " + r.count + ".</div>";
      ed.out.innerHTML = h;
    }
    ed.run.addEventListener("click", run); run();
  });

  /* ---------- .op-prec ---------- */
  D.register("op-prec", function (host) {
    var text = src(host), input = host.getAttribute("data-input") || "", body = U.shell(host, "Operator-precedence parser");
    var ed = editor(body, text, input);
    var SYM = { "<": "⋖", "=": "≐", ">": "⋗" };
    function run() {
      var G = parseGrammar(ed.src.value); if (G.errors.length) { ed.out.innerHTML = errBox(G.errors); return; }
      var R = opPrec(G), h = "";
      h += '<div class="verdict-row"><span class="' + (R.isOpGrammar ? "yes" : "no") + '">' + (R.isOpGrammar ? "operator grammar ✓" : "not an operator grammar") + '</span><span class="' + (R.conflicts.length ? "no" : "yes") +
        '">' + (R.conflicts.length ? R.conflicts.length + " cell(s) with two relations" : "relations unique") + "</span></div>";
      if (R.errs.length) h += '<div class="w-note">' + R.errs.map(esc).join("; ") + "</div>";
      h += sec("LEADING and TRAILING", '<div class="w-scroll"><table class="ptab"><thead><tr><th></th><th>LEADING</th><th>TRAILING</th></tr></thead><tbody>' + G.nts.map(function (A) {
        return '<tr><td class="st">' + esc(A) + '</td><td style="text-align:left">' + setHtml(R.LEADING[A]) + '</td><td style="text-align:left">' + setHtml(R.TRAILING[A]) + "</td></tr>";
      }).join("") + "</tbody></table></div>");
      h += sec("Precedence relations (row ? column)", '<div class="w-scroll"><table class="ptab"><thead><tr><th></th>' + R.terms.map(function (b) { return "<th>" + esc(b) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        R.terms.map(function (a) { return '<tr><td class="st">' + esc(a) + "</td>" + R.terms.map(function (b) { var c = R.rel[a][b]; return '<td class="' + (c.length > 1 ? "conf" : "") + '">' + c.map(function (x) { return SYM[x]; }).join(" ") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>");
      if (R.funcs) h += sec("Precedence functions", '<div class="w-scroll"><table class="ptab"><thead><tr><th></th>' + R.terms.map(function (b) { return "<th>" + esc(b) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        ["f", "g"].map(function (k) { return '<tr><td class="st">' + k + "</td>" + R.terms.map(function (b) { return "<td>" + R.funcs[k][b] + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>" +
        '<div class="w-note">f(a) &lt; g(b) ⇔ a ⋖ b, f(a) &gt; g(b) ⇔ a ⋗ b (values = longest path in the precedence graph). Blank relations become comparisons too, so errors are detected later.</div>');
      else if (!R.conflicts.length) h += '<div class="w-note">No precedence functions: the precedence graph has a cycle.</div>';
      if (ed.inp.value.trim() && !R.conflicts.length) {
        var t = tokenizeInput(ed.inp.value, G);
        if (t.errors.length) h += errBox(t.errors);
        else {
          var P = opParse(G, R, t.toks);
          h += sec("Parse of “" + esc(ed.inp.value) + "”", traceTable(["Stack", "Input", "Relation", "Action"], P.steps.map(function (s) {
            return { cls: s.action === "accept" ? "acc" : s.err ? "err" : "", cells: [esc(s.stack), esc(s.input), esc(s.rel), esc(s.action)] };
          }), ["stk", "inp", "", "act"]));
        }
      }
      ed.out.innerHTML = h;
    }
    ed.run.addEventListener("click", run); run();
  });

  /* ---------- .sdt-sim ---------- */
  D.register("sdt-sim", function (host) {
    var text = src(host), input = host.getAttribute("data-input") || "", body = U.shell(host, "Syntax-directed translation simulator");
    var ed = editor(body, text, input);
    function run() {
      var G = parseGrammar(ed.src.value); if (G.errors.length) { ed.out.innerHTML = errBox(G.errors); return; }
      var t = tokenizeInput(ed.inp.value, G); if (t.errors.length) { ed.out.innerHTML = errBox(t.errors); return; }
      var r = sdtRun(G, t.toks), h = "";
      if (!r.ok) { ed.out.innerHTML = errBox([r.error]); return; }
      if (r.errors.length) h += errBox(r.errors);
      h += '<div class="kv-row">';
      if (r.output.length) h += '<span>Printed: <span class="out-seq">' + esc(r.output.join(" ")) + "</span></span>" + (r.output.every(function (x) { return x.length <= 3; }) ? "<span>joined: <b>" + esc(r.output.join("")) + "</b></span>" : "");
      if (r.value !== undefined) h += "<span>Value at the root: <b>" + esc(typeof r.value === "object" ? JSON.stringify(r.value) : r.value) + "</b></span>";
      h += "</div>";
      h += sec("Annotated parse tree", D.treeSVG(r.tree, { title: "annotated parse tree", maxW: 760 }));
      h += sec("Order in which the actions ran", '<ol class="w-note" style="margin:0">' + r.order.map(function (o) { return "<li><code>{ " + esc(o.code) + " }</code> in " + esc(o.prod) + "</li>"; }).join("") + "</ol>");
      if (r.notes.length) h += '<div class="w-note">' + r.notes.map(esc).join("<br>") + "</div>";
      h += '<div class="w-note">The tree comes from an ' + (r.kind === "clr" ? "LR(1)" : "LALR(1)") + " parse. Actions run in a left-to-right depth-first walk: an action at the end of a production runs when that production is reduced; an embedded action runs when the walk reaches it.</div>";
      ed.out.innerHTML = h;
    }
    ed.run.addEventListener("click", run); run();
  });
})();
