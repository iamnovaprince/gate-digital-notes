/* =====================================================================
   GATE CSE · Compiler Design — IR & optimisation engine (cd-ir.js)
   ---------------------------------------------------------------------
   Pure engine on CD.eng.ir (no DOM), widgets registered with CD.register,
   validators on CD.validate (used by tools/check_widgets.js).
     .tac-gen    C subset → syntax tree, DAG, postfix, TAC, quadruples,
                 triples, indirect triples (jumping code for control flow)
     .bb-cfg     TAC listing → leaders, basic blocks, flow graph,
                 dominators, back edges, natural loops
     .dag-block  DAG of a basic block, node/edge counts, optimised code, SSA
     .opt-sim    local optimisation passes on a basic block
     .dfa-calc   data-flow: live, reach, avail, vbusy, const
     .reg-calc   minimum registers (liveness) / Sethi–Ullman labels
   Conventions: BLUEPRINT.md ("Conventions").
   ===================================================================== */
(function () {
  "use strict";
  var D = window.CD, U = D.util;

  /* ================================================================
     SMALL HELPERS
     ================================================================ */
  function isNum(s) { return /^-?\d+(\.\d+)?$/.test(String(s)); }
  function isVar(s) { return /^[A-Za-z_]\w*$/.test(String(s)); }
  function isTemp(s) { return /^t\d+$/.test(String(s)); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function cleanLines(text) {
    return String(text || "").split("\n").map(function (l) { return l.replace(/\/\/.*$/, "").trim(); }).filter(Boolean);
  }
  function uniq(a) { var s = {}, o = []; a.forEach(function (x) { if (!s[x]) { s[x] = 1; o.push(x); } }); return o; }
  function natCmp(a, b) {
    var ma = /^(\D*)(\d+)$/.exec(a), mb = /^(\D*)(\d+)$/.exec(b);
    if (ma && mb && ma[1] === mb[1]) return +ma[2] - +mb[2];
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function fmtSet(arr) { return arr.length ? "{" + arr.slice().sort(natCmp).join(", ") + "}" : "∅"; }
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var s = {}; a.forEach(function (x) { s[x] = 1; });
    return b.every(function (x) { return s[x]; });
  }
  function union(a, b) { return uniq(a.concat(b)); }
  function minus(a, b) { var s = {}; b.forEach(function (x) { s[x] = 1; }); return a.filter(function (x) { return !s[x]; }); }
  function inter(a, b) { var s = {}; b.forEach(function (x) { s[x] = 1; }); return a.filter(function (x) { return s[x]; }); }
  function words(s) { return String(s || "").split(/[\s,]+/).filter(Boolean); }
  function evalOp(op, x, y) {
    var a = +x, b = +y, r;
    switch (op) {
      case "+": r = a + b; break;
      case "-": r = a - b; break;
      case "*": r = a * b; break;
      case "/": if (b === 0) return null; r = a / b; if (Number.isInteger(a) && Number.isInteger(b)) r = Math.trunc(r); break;
      case "%": if (b === 0) return null; r = a % b; break;
      case "<": r = a < b ? 1 : 0; break;
      case ">": r = a > b ? 1 : 0; break;
      case "<=": r = a <= b ? 1 : 0; break;
      case ">=": r = a >= b ? 1 : 0; break;
      case "==": r = a === b ? 1 : 0; break;
      case "!=": r = a !== b ? 1 : 0; break;
      case "<<": r = a << b; break;
      case ">>": r = a >> b; break;
      case "&": r = a & b; break;
      case "|": r = a | b; break;
      case "^": r = a ^ b; break;
      case "&&": r = a && b ? 1 : 0; break;
      case "||": r = a || b ? 1 : 0; break;
      default: return null;
    }
    return Math.round(r * 1e9) / 1e9;
  }
  function evalUn(op, x) { return op === "minus" ? -(+x) : op === "!" ? (+x ? 0 : 1) : null; }
  var COMMUT = { "+": 1, "*": 1, "==": 1, "!=": 1, "&": 1, "|": 1, "^": 1, "&&": 1, "||": 1 };

  /* ================================================================
     THREE-ADDRESS STATEMENTS
     kinds: bin {dst,op,a,b} · un {dst,op,a} · copy {dst,a} · load {dst,arr,idx}
            store {arr,idx,a} · goto {target} · if {neg,a,op,b,target}
            cond {a,op,b} · use {word,vars} · read {dsts} · ret {a} · opaque {dst,src}
     ================================================================ */
  var BINOPS = "<=|>=|==|!=|<<|>>|&&|\\|\\||[+\\-*/%<>&|^]";
  function parseCond(s) {
    s = s.trim().replace(/^\((.*)\)$/, "$1").trim();
    var m = new RegExp("^(\\S+?)\\s*(<=|>=|==|!=|<|>)\\s*(\\S+)$").exec(s);
    if (m) return { a: m[1], op: m[2], b: m[3] };
    if (/^\S+$/.test(s)) return { a: s, op: null, b: null };
    throw new Error("cannot read condition: " + s);
  }
  function operand(x, src) {
    if (!isVar(x) && !isNum(x)) throw new Error("bad operand '" + x + "' in: " + src);
    return x;
  }
  function parseStmt(src) {
    var s = String(src).trim().replace(/;\s*$/, "").trim(), m;
    if (!s) return null;
    if ((m = /^goto\s+\(?\s*(\w+)\s*\)?$/i.exec(s))) return { k: "goto", target: m[1] };
    if ((m = /^(iffalse|if)\b\s*(.+?)\s+goto\s+\(?\s*(\w+)\s*\)?$/i.exec(s))) {
      var c = parseCond(m[2]);
      return { k: "if", neg: m[1].toLowerCase() === "iffalse", a: c.a, op: c.op, b: c.b, target: m[3] };
    }
    if ((m = /^if\b\s*(.+)$/i.exec(s))) { var c2 = parseCond(m[1]); return { k: "cond", a: c2.a, op: c2.op, b: c2.b }; }
    if ((m = /^(return|halt|exit)\b\s*\(?\s*(\w*)\s*\)?$/i.exec(s))) return { k: "ret", word: m[1].toLowerCase(), a: m[2] || null };
    if ((m = /^(return)\s+(.+)$/i.exec(s))) {
      // return of an expression, e.g. "return d + f": every variable in it is used
      var ex = m[2].trim();
      if (!/^[\w\s.+\-*\/%<>=!&|^()]+$/.test(ex)) throw new Error("cannot read statement: " + s);
      return { k: "ret", word: "return", a: null, expr: ex, uses: uniq((ex.match(/[A-Za-z_]\w*/g) || []).filter(isVar)) };
    }
    if ((m = /^read\s*\(?\s*([\w\s,]*?)\s*\)?$/i.exec(s))) return { k: "read", dsts: words(m[1]) };
    if ((m = /^(print|use|param|write|printf)\s*\(?\s*([\w\s,]*?)\s*\)?$/i.exec(s))) return { k: "use", word: m[1], vars: words(m[2]) };
    if ((m = /^(\w+)\s*\[\s*(\w+)\s*\]\s*=\s*(\S+)$/.exec(s))) return { k: "store", arr: m[1], idx: operand(m[2], s), a: operand(m[3], s) };
    if ((m = /^(\w+)\s*:?=\s*(.+)$/.exec(s)) && isVar(m[1])) {
      var dst = m[1], rhs = m[2].trim(), r;
      if (isNum(rhs) || isVar(rhs)) return { k: "copy", dst: dst, a: rhs };
      if ((r = /^(\w+)\s*\[\s*(\w+)\s*\]$/.exec(rhs))) return { k: "load", dst: dst, arr: r[1], idx: operand(r[2], s) };
      if ((r = /^(minus|uminus|-|!|not)\s*(\w+(?:\.\d+)?)$/.exec(rhs))) return { k: "un", dst: dst, op: r[1] === "!" || r[1] === "not" ? "!" : "minus", a: operand(r[2], s) };
      if ((r = new RegExp("^(\\w+(?:\\.\\d+)?)\\s*(" + BINOPS + ")\\s*(\\w+(?:\\.\\d+)?)$").exec(rhs))) return { k: "bin", dst: dst, op: r[2], a: operand(r[1], s), b: operand(r[3], s) };
      if (/\(/.test(rhs) || /^(call|read|input)\b/i.test(rhs)) return { k: "opaque", dst: dst, src: rhs };
      throw new Error("cannot read statement: " + s);
    }
    throw new Error("cannot read statement: " + s);
  }
  function vars(list) { return list.filter(function (x) { return x != null && isVar(x); }); }
  function usesOf(st) {
    switch (st.k) {
      case "bin": return uniq(vars([st.a, st.b]));
      case "un": case "copy": return vars([st.a]);
      case "load": return vars([st.idx]);
      case "store": return uniq(vars([st.idx, st.a]));
      case "if": case "cond": return uniq(vars([st.a, st.b]));
      case "use": return uniq(vars(st.vars));
      case "ret": return st.uses ? st.uses.slice() : vars([st.a]);
      default: return [];
    }
  }
  function defsOf(st) {
    if (st.k === "read") return st.dsts.slice();
    return st.dst ? [st.dst] : [];
  }
  function exprKey(st) {
    if (st.k === "bin") return st.a + " " + st.op + " " + st.b;
    if (st.k === "un") return (st.op === "minus" ? "minus " : "!") + st.a;
    return null;
  }
  function exprVars(key) { return key.split(/\s+|!/).filter(isVar).filter(function (x) { return x !== "minus"; }); }
  function tgt(t) { return /^\d+$/.test(t) ? "(" + t + ")" : t; }
  function fmtCond(st) { return st.op ? st.a + " " + st.op + " " + st.b : st.a; }
  function fmtStmt(st) {
    switch (st.k) {
      case "bin": return st.dst + " = " + st.a + " " + st.op + " " + st.b;
      case "un": return st.dst + " = " + (st.op === "minus" ? "minus " + st.a : "!" + st.a);
      case "copy": return st.dst + " = " + st.a;
      case "load": return st.dst + " = " + st.arr + "[" + st.idx + "]";
      case "store": return st.arr + "[" + st.idx + "] = " + st.a;
      case "goto": return "goto " + tgt(st.target);
      case "if": return (st.neg ? "ifFalse " : "if ") + fmtCond(st) + " goto " + tgt(st.target);
      case "cond": return "if " + fmtCond(st);
      case "use": return st.word === "param" ? "param " + st.vars.join(", ") : st.word + "(" + st.vars.join(", ") + ")";
      case "read": return "read(" + st.dsts.join(", ") + ")";
      case "ret": return st.word + (st.expr ? " " + st.expr : st.a ? " " + st.a : "");
      case "opaque": return (st.dst ? st.dst + " = " : "") + st.src;
      case "label": return st.name + ":";
    }
    return "?";
  }
  function clone(st) { return JSON.parse(JSON.stringify(st)); }

  /* ================================================================
     1. C-SUBSET FRONT END → AST → TAC
     ================================================================ */
  function lexC(src) {
    var toks = [], re = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|(&&|\|\||==|!=|<=|>=|<<|>>|[-+*\/%<>=!()\[\]{};,])/y, m, line = 1;
    re.lastIndex = 0;
    while (re.lastIndex < src.length) {
      var at = re.lastIndex;
      m = re.exec(src);
      if (!m) throw new Error("unexpected character '" + src[at] + "' on line " + line);
      if (m[0].indexOf("\n") >= 0) line += m[0].split("\n").length - 1;
      if (m[1]) toks.push({ t: "num", v: m[1], line: line });
      else if (m[2]) toks.push({ t: /^(if|else|while|do|for)$/.test(m[2]) ? m[2] : "id", v: m[2], line: line });
      else if (m[3]) toks.push({ t: m[3], v: m[3], line: line });
    }
    toks.push({ t: "eof", v: "end of input", line: line });
    return toks;
  }
  function parseC(src) {
    var T = lexC(src), p = 0;
    function peek(k) { return T[p + (k || 0)]; }
    function err(msg) { throw new Error(msg + " (line " + peek().line + ", near '" + peek().v + "')"); }
    function eat(t) { if (peek().t !== t) err("expected '" + t + "'"); return T[p++]; }
    function acc(t) { if (peek().t === t) { p++; return true; } return false; }
    function primary() {
      var k = peek();
      if (acc("(")) { var e = expr(); eat(")"); return e; }
      if (k.t === "num") { p++; return { t: "num", v: k.v }; }
      if (k.t === "id") {
        p++;
        if (peek().t === "(") {
          p++; var args = [];
          if (!acc(")")) { do { args.push(expr()); } while (acc(",")); eat(")"); }
          return { t: "call", name: k.v, args: args };
        }
        if (peek().t === "[") {
          var idx = [];
          while (acc("[")) { idx.push(expr()); eat("]"); }
          return { t: "arr", name: k.v, idx: idx };
        }
        return { t: "id", name: k.v };
      }
      err("expected an operand");
    }
    function unary() {
      if (acc("-")) return { t: "un", op: "minus", e: unary() };
      if (acc("!")) return { t: "un", op: "!", e: unary() };
      return primary();
    }
    function binLevel(next, ops) {
      return function () {
        var l = next();
        while (ops.indexOf(peek().t) >= 0) { var op = T[p++].t; l = { t: "bin", op: op, l: l, r: next() }; }
        return l;
      };
    }
    var mul = binLevel(unary, ["*", "/", "%"]);
    var add = binLevel(mul, ["+", "-"]);
    function rel() {
      var l = add();
      if (["<", ">", "<=", ">=", "==", "!="].indexOf(peek().t) >= 0) { var op = T[p++].t; l = { t: "bin", op: op, l: l, r: add() }; }
      return l;
    }
    var and = binLevel(rel, ["&&"]);
    var or = binLevel(and, ["||"]);
    function expr() { return or(); }
    function stmt() {
      var k = peek();
      if (acc(";")) return { t: "empty" };
      if (acc("{")) { var body = []; while (!acc("}")) { if (peek().t === "eof") err("missing '}'"); body.push(stmt()); } return { t: "block", body: body }; }
      if (acc("if")) {
        eat("("); var c = expr(); eat(")");
        var th = stmt(), el = null;
        if (acc("else")) el = stmt();
        return { t: "if", c: c, th: th, el: el };
      }
      if (acc("while")) { eat("("); var c2 = expr(); eat(")"); return { t: "while", c: c2, body: stmt() }; }
      if (acc("do")) { var b = stmt(); eat("while"); eat("("); var c3 = expr(); eat(")"); acc(";"); return { t: "do", c: c3, body: b }; }
      if (acc("for")) {
        eat("(");
        var init = peek().t === ";" ? null : simple(); eat(";");
        var c4 = peek().t === ";" ? null : expr(); eat(";");
        var step = peek().t === ")" ? null : simple(); eat(")");
        return { t: "for", init: init, c: c4, step: step, body: stmt() };
      }
      if (k.t === "id") { var s1 = simple(); acc(";"); return s1; }
      err("expected a statement");
    }
    // assignment, x++ / x--, x op= e, or a call used as a statement (no trailing ';')
    function simple() {
      if (peek().t !== "id") err("expected a statement");
      var lhs = primary();
      if (lhs.t === "call") return { t: "callstmt", call: lhs };
      var a = peek().t, b = peek(1).t;
      if ((a === "+" || a === "-") && b === a) { p += 2; return { t: "assign", lhs: lhs, rhs: { t: "bin", op: a, l: lhs, r: { t: "num", v: "1" } } }; }
      if (["+", "-", "*", "/", "%"].indexOf(a) >= 0 && b === "=") { p += 2; return { t: "assign", lhs: lhs, rhs: { t: "bin", op: a, l: lhs, r: expr() } }; }
      eat("=");
      return { t: "assign", lhs: lhs, rhs: expr() };
    }
    var prog = [];
    while (peek().t !== "eof") prog.push(stmt());
    return prog.filter(function (s) { return s.t !== "empty"; });
  }
  function parseArrays(s) {
    var out = {};
    String(s || "").split(";").forEach(function (part) {
      var f = part.trim().split(/[\s,x×]+/).filter(Boolean);
      if (!f.length) return;
      out[f[0]] = f.slice(1).map(Number);
      if (out[f[0]].some(isNaN)) throw new Error("bad data-arrays entry: " + part);
    });
    return out;
  }

  function genTAC(prog, opt) {
    opt = opt || {};
    var arrays = opt.arrays || {}, W = opt.width || 4;
    var code = [], nt = 0, nl = 0;
    function temp() { return "t" + (++nt); }
    function label() { return "L" + (++nl); }
    function emit(st) { code.push(st); }
    function addr(e) {
      switch (e.t) {
        case "num": return String(e.v);
        case "id": return e.name;
        case "arr": { var off = arrOffset(e), t = temp(); emit({ k: "load", dst: t, arr: e.name, idx: off }); return t; }
        case "un": { var a = addr(e.e), t1 = temp(); emit({ k: "un", dst: t1, op: e.op, a: a }); return t1; }
        case "bin": { var x = addr(e.l), y = addr(e.r), t2 = temp(); emit({ k: "bin", dst: t2, op: e.op, a: x, b: y }); return t2; }
        case "call": return callCode(e, true);
      }
      throw new Error("bad expression");
    }
    // arguments are evaluated first, then one param each, then the call
    function callCode(e, wantValue) {
      var as = e.args.map(addr);
      as.forEach(function (a) { emit({ k: "use", word: "param", vars: [a] }); });
      var dst = wantValue ? temp() : null;
      emit({ k: "opaque", dst: dst, src: "call " + e.name + ", " + as.length });
      return dst;
    }
    function arrOffset(e) {
      var dims = arrays[e.name], n = e.idx.length;
      if (dims && dims.length && dims.length !== n) throw new Error(e.name + " is declared with " + dims.length + " dimension(s) but used with " + n);
      if (!dims && n > 1) throw new Error("declare the dimensions of " + e.name + " in data-arrays (e.g. \"" + e.name + " 10 20\")");
      var off = null;
      for (var k = 0; k < n; k++) {
        var w = W;
        if (dims) for (var j = k + 1; j < dims.length; j++) w *= dims[j];
        var a = addr(e.idx[k]), t = temp();
        emit({ k: "bin", dst: t, op: "*", a: a, b: String(w) });
        if (off === null) off = t;
        else { var t2 = temp(); emit({ k: "bin", dst: t2, op: "+", a: off, b: t }); off = t2; }
      }
      return off;
    }
    // jumping code; t / f are label names or "fall"
    function jump(e, t, f) {
      if (e.t === "bin" && e.op === "||") {
        var l1 = t === "fall" ? label() : t;
        jump(e.l, l1, "fall");
        jump(e.r, t, f);
        if (t === "fall") emit({ k: "label", name: l1 });
        return;
      }
      if (e.t === "bin" && e.op === "&&") {
        var l2 = f === "fall" ? label() : f;
        jump(e.l, "fall", l2);
        jump(e.r, t, f);
        if (f === "fall") emit({ k: "label", name: l2 });
        return;
      }
      if (e.t === "un" && e.op === "!") { jump(e.e, f, t); return; }
      var a, op = null, b = null;
      if (e.t === "bin" && ["<", ">", "<=", ">=", "==", "!="].indexOf(e.op) >= 0) { a = addr(e.l); b = addr(e.r); op = e.op; }
      else a = addr(e);
      if (t !== "fall" && f !== "fall") { emit({ k: "if", neg: false, a: a, op: op, b: b, target: t }); emit({ k: "goto", target: f }); }
      else if (t !== "fall") emit({ k: "if", neg: false, a: a, op: op, b: b, target: t });
      else if (f !== "fall") emit({ k: "if", neg: true, a: a, op: op, b: b, target: f });
    }
    function stmt(s) {
      switch (s.t) {
        case "assign":
          if (s.lhs.t === "arr") {
            var off = arrOffset(s.lhs), v = addr(s.rhs);
            emit({ k: "store", arr: s.lhs.name, idx: off, a: v });
          } else emit({ k: "copy", dst: s.lhs.name, a: addr(s.rhs) });
          return;
        case "block": s.body.forEach(stmt); return;
        case "callstmt": callCode(s.call, false); return;
        case "for": {
          if (s.init) stmt(s.init);
          var lf = label(), lo = label();
          emit({ k: "label", name: lf });
          if (s.c) jump(s.c, "fall", lo);
          stmt(s.body); if (s.step) stmt(s.step);
          emit({ k: "goto", target: lf }); emit({ k: "label", name: lo });
          return;
        }
        case "if":
          if (!s.el) { var nx = label(); jump(s.c, "fall", nx); stmt(s.th); emit({ k: "label", name: nx }); }
          else {
            var le = label(), ln = label();
            jump(s.c, "fall", le); stmt(s.th); emit({ k: "goto", target: ln });
            emit({ k: "label", name: le }); stmt(s.el); emit({ k: "label", name: ln });
          }
          return;
        case "while": {
          var lb = label(), lx = label();
          emit({ k: "label", name: lb }); jump(s.c, "fall", lx); stmt(s.body); emit({ k: "goto", target: lb }); emit({ k: "label", name: lx });
          return;
        }
        case "do": {
          var ld = label();
          emit({ k: "label", name: ld }); stmt(s.body); jump(s.c, ld, "fall");
          return;
        }
      }
    }
    prog.forEach(stmt);
    return { code: code, temps: nt, labels: nl };
  }
  function listing(code) {
    // [{num, labels:[...], text}] ; labels attached to the following instruction
    var out = [], pend = [], n = 0;
    code.forEach(function (st) {
      if (st.k === "label") { pend.push(st.name); return; }
      out.push({ num: ++n, labels: pend, text: fmtStmt(st), st: st }); pend = [];
    });
    if (pend.length) out.push({ num: null, labels: pend, text: "" });
    return out;
  }
  function quads(code) {
    var q = [];
    code.forEach(function (st) {
      switch (st.k) {
        case "bin": q.push([st.op, st.a, st.b, st.dst]); break;
        case "un": q.push([st.op, st.a, "", st.dst]); break;
        case "copy": q.push(["=", st.a, "", st.dst]); break;
        case "load": q.push(["=[]", st.arr, st.idx, st.dst]); break;
        case "store": q.push(["[]=", st.a, st.idx, st.arr]); break;
        case "goto": q.push(["goto", "", "", st.target]); break;
        case "if": q.push([(st.neg ? "ifFalse" : "if") + (st.op || ""), st.a, st.b || "", st.target]); break;
        case "use": if (st.word === "param") q.push(["param", st.vars[0], "", ""]); break;
        case "opaque": { var cm = /^call (\w+), (\d+)$/.exec(st.src); if (cm) q.push(["call", cm[1], cm[2], st.dst || ""]); break; }
      }
    });
    return q;
  }
  function triples(code) {
    // returns rows [op, arg1, arg2]; temps replaced by (k), labels by triple numbers
    var size = 0, labelAt = {};
    function count(st) {
      switch (st.k) {
        case "bin": case "un": case "load": return isTemp(st.dst) ? 1 : 2;
        case "copy": return isTemp(st.dst) ? 0 : 1;
        case "store": return 2;
        case "goto": return 1;
        case "if": return st.op ? 2 : 1;
        case "use": return st.word === "param" ? 1 : 0;
        case "opaque": return !st.dst || isTemp(st.dst) ? 1 : 2;
      }
      return 0;
    }
    code.forEach(function (st) { if (st.k === "label") labelAt[st.name] = size; else size += count(st); });
    var rows = [], ref = {};
    function A(x) { return ref[x] != null ? "(" + ref[x] + ")" : x; }
    function push(r) { rows.push(r); return rows.length - 1; }
    code.forEach(function (st) {
      var k;
      switch (st.k) {
        case "bin": k = push([st.op, A(st.a), A(st.b)]); break;
        case "un": k = push([st.op, A(st.a), ""]); break;
        case "load": k = push(["=[]", st.arr, A(st.idx)]); break;
        case "copy":
          if (isTemp(st.dst)) { ref[st.dst] = ref[st.a] != null ? ref[st.a] : null; if (ref[st.dst] == null) delete ref[st.dst]; }
          else push(["=", st.dst, A(st.a)]);
          return;
        case "store": { var s0 = push(["[]=", st.arr, A(st.idx)]); push(["=", "(" + s0 + ")", A(st.a)]); return; }
        case "goto": push(["goto", "(" + labelAt[st.target] + ")", ""]); return;
        case "if":
          if (st.op) { var c = push([st.op, A(st.a), A(st.b)]); push([st.neg ? "ifFalse" : "if", "(" + c + ")", "(" + labelAt[st.target] + ")"]); }
          else push([st.neg ? "ifFalse" : "if", A(st.a), "(" + labelAt[st.target] + ")"]);
          return;
        case "use": if (st.word === "param") push(["param", A(st.vars[0]), ""]); return;
        case "opaque": {
          var cm = /^call (\w+), (\d+)$/.exec(st.src);
          k = push(cm ? ["call", cm[1], cm[2]] : ["?", st.src, ""]);
          if (!st.dst) return;
          break;
        }
        default: return;
      }
      if (isTemp(st.dst)) ref[st.dst] = k;
      else push(["=", st.dst, "(" + k + ")"]);
    });
    return rows;
  }
  // syntax tree (for D.treeSVG) and its node count
  function astTree(s) {
    switch (s.t) {
      case "num": return { label: s.v, cls: "c2" };
      case "id": return { label: s.name, cls: "c2" };
      case "arr": {
        var n = { label: s.name, cls: "c2" };
        s.idx.forEach(function (i) { n = { label: "[ ]", kids: [n, astTree(i)] }; });
        return n;
      }
      case "un": return { label: s.op === "minus" ? "minus" : "!", kids: [astTree(s.e)] };
      case "bin": return { label: s.op, kids: [astTree(s.l), astTree(s.r)] };
      case "assign": return { label: "=", kids: [astTree(s.lhs), astTree(s.rhs)] };
      case "block": return { label: "seq", cls: "c4", kids: s.body.map(astTree) };
      case "if": return { label: s.el ? "if-else" : "if", cls: "c4", kids: [astTree(s.c), astTree(s.th)].concat(s.el ? [astTree(s.el)] : []) };
      case "while": return { label: "while", cls: "c4", kids: [astTree(s.c), astTree(s.body)] };
      case "do": return { label: "do-while", cls: "c4", kids: [astTree(s.body), astTree(s.c)] };
      case "call": return { label: s.name + "( )", kids: s.args.map(astTree) };
      case "callstmt": return astTree(s.call);
      case "for": return { label: "for", cls: "c4", kids: [s.init, s.c, s.step, s.body].filter(Boolean).map(astTree) };
    }
    return { label: "?" };
  }
  function countTree(n) { return (n.label === "seq" ? 0 : 1) + (n.kids || []).reduce(function (s, k) { return s + countTree(k); }, 0); }
  function postfix(s) {
    switch (s.t) {
      case "num": return [s.v];
      case "id": return [s.name];
      case "arr": { var o = [s.name]; s.idx.forEach(function (i) { o = o.concat(postfix(i)); }); return o.concat(["[]" + (s.idx.length > 1 ? "×" + s.idx.length : "")]); }
      case "un": return postfix(s.e).concat([s.op === "minus" ? "minus" : "!"]);
      case "bin": return postfix(s.l).concat(postfix(s.r), [s.op]);
      case "assign": return postfix(s.lhs).concat(postfix(s.rhs), ["="]);
    }
    return null;
  }
  // value-numbered DAG of one statement (expression level)
  function exprDag(s) {
    var nodes = [], key = {};
    function mk(label, kids, leaf) {
      var k = label + "(" + kids.join(",") + ")";
      if (key[k] != null) return key[k];
      nodes.push({ id: nodes.length, label: label, kids: kids, leaf: !!leaf });
      key[k] = nodes.length - 1;
      return key[k];
    }
    function walk(e) {
      switch (e.t) {
        case "num": return mk(String(e.v), [], true);
        case "id": return mk(e.name, [], true);
        case "arr": { var n = mk(e.name, [], true); e.idx.forEach(function (i) { n = mk("[ ]", [n, walk(i)]); }); return n; }
        case "un": return mk(e.op === "minus" ? "minus" : "!", [walk(e.e)]);
        case "bin": return mk(e.op, [walk(e.l), walk(e.r)]);
        case "assign": return mk("=", [walk(e.lhs), walk(e.rhs)]);
      }
      throw new Error("DAG view needs straight-line assignments");
    }
    var root = walk(s);
    var edges = nodes.reduce(function (a, n) { return a + n.kids.length; }, 0);
    return { nodes: nodes, root: root, edges: edges };
  }
  // TAC generated from the DAG (each interior node once)
  function dagTAC(s) {
    if (s.t !== "assign" || s.lhs.t !== "id") return null;
    var g = exprDag(s.rhs), nt = 0, name = {}, code = [], hasArr = false;
    (function chk(e) { if (e.t === "arr") hasArr = true; if (e.l) chk(e.l); if (e.r) chk(e.r); if (e.e) chk(e.e); })(s.rhs);
    if (hasArr) return null;
    function gen(i) {
      if (name[i] != null) return name[i];
      var n = g.nodes[i];
      if (n.leaf) return (name[i] = n.label);
      var a = n.kids.map(gen), t = "t" + (++nt);
      code.push(n.kids.length === 1 ? { k: "un", dst: t, op: n.label, a: a[0] } : { k: "bin", dst: t, op: n.label, a: a[0], b: a[1] });
      return (name[i] = t);
    }
    var r = gen(g.root);
    code.push({ k: "copy", dst: s.lhs.name, a: r });
    return code;
  }
  function tacGen(src, opt) {
    opt = opt || {};
    var prog = parseC(src);
    if (!prog.length) throw new Error("no statements");
    var g = genTAC(prog, opt);
    var straight = prog.every(function (s) { return s.t === "assign"; }) && !/"t":"call"/.test(JSON.stringify(prog));
    var tree = prog.length === 1 ? astTree(prog[0]) : { label: "seq", cls: "c4", kids: prog.map(astTree) };
    var dags = null, dagCode = null;
    if (straight) {
      dags = prog.map(exprDag);
      var dc = [], ok = true, base = 0;
      prog.forEach(function (s) {
        var c = dagTAC(s);
        if (!c) { ok = false; return; }
        // renumber temps so they continue across statements
        var map = {}, nmax = 0;
        c.forEach(function (st) { ["dst", "a", "b"].forEach(function (f) { if (isTemp(st[f])) { if (!map[st[f]]) { map[st[f]] = "t" + (base + (++nmax)); } st[f] = map[st[f]]; } }); });
        base += nmax; dc = dc.concat(c);
      });
      if (ok) dagCode = dc;
    }
    return {
      prog: prog, code: g.code, temps: g.temps, labels: g.labels, listing: listing(g.code),
      instructions: g.code.filter(function (s) { return s.k !== "label"; }).length,
      quads: quads(g.code), triples: triples(g.code), tree: tree, treeNodes: countTree(tree),
      postfix: straight ? prog.map(function (s) { return postfix(s).join(" "); }) : null,
      dags: dags, dagNodes: dags ? dags.reduce(function (a, d) { return a + d.nodes.length; }, 0) : null,
      dagEdges: dags ? dags.reduce(function (a, d) { return a + d.edges; }, 0) : null,
      dagCode: dagCode, straight: straight
    };
  }

  /* ================================================================
     2. BASIC BLOCKS, FLOW GRAPH, DOMINATORS, LOOPS
     ================================================================ */
  function parseListing(text) {
    var lines = cleanLines(text), ins = [], pendingLabels = [];
    lines.forEach(function (raw) {
      var s = raw, num = null, labels = [], m;
      if ((m = /^\(\s*(\d+)\s*\)\s*:?\s*/.exec(s)) || (m = /^(\d+)\s*[:.)]\s*/.exec(s))) { num = m[1]; s = s.slice(m[0].length); }
      while ((m = /^([A-Za-z_]\w*)\s*:(?!=)\s*/.exec(s))) { labels.push(m[1]); s = s.slice(m[0].length); }
      if (!s) { pendingLabels = pendingLabels.concat(labels); return; }
      var st = parseStmt(s);
      st.src = s;
      ins.push({ num: num, labels: pendingLabels.concat(labels), st: st });
      pendingLabels = [];
    });
    if (!ins.length) throw new Error("no instructions");
    ins.forEach(function (x, i) { x.id = x.num != null ? x.num : String(i + 1); x.index = i; });
    var where = {};
    ins.forEach(function (x, i) { where["#" + x.id] = i; x.labels.forEach(function (l) { where[l] = i; }); });
    pendingLabels.forEach(function (l) { where[l] = ins.length; }); // a label after the last instruction = exit
    ins.forEach(function (x) {
      if (x.st.k === "goto" || x.st.k === "if") {
        var t = x.st.target, i = where[t] != null ? where[t] : where["#" + t];
        if (i == null) throw new Error("jump target " + t + " not found");
        x.tgt = i;
      }
    });
    return ins;
  }
  function isJump(st) { return st.k === "goto" || st.k === "if" || st.k === "ret"; }
  function basicBlocks(text) {
    var ins = typeof text === "string" ? parseListing(text) : text;
    var lead = {}, why = {};
    function L(i, r) { if (i < ins.length) { lead[i] = 1; (why[i] = why[i] || []).push(r); } }
    L(0, "first instruction");
    ins.forEach(function (x, i) {
      if (x.tgt != null) L(x.tgt, "target of (" + x.id + ")");
      if (isJump(x.st)) L(i + 1, "follows jump (" + x.id + ")");
    });
    var starts = Object.keys(lead).map(Number).sort(function (a, b) { return a - b; });
    var blocks = starts.map(function (s, k) {
      var e = k + 1 < starts.length ? starts[k + 1] - 1 : ins.length - 1;
      return { name: "B" + (k + 1), start: s, end: e, ins: ins.slice(s, e + 1) };
    });
    var blockOf = {}; blocks.forEach(function (b, k) { for (var i = b.start; i <= b.end; i++) blockOf[i] = k; });
    var edges = [];
    function E(a, b) { if (!edges.some(function (e) { return e[0] === a && e[1] === b; })) edges.push([a, b]); }
    blocks.forEach(function (b, k) {
      var last = ins[b.end];
      b.succ = [];
      var toEnd = last.tgt != null && last.tgt >= ins.length;
      if (last.st.k === "goto") { if (!toEnd) b.succ.push(blockOf[last.tgt]); }
      else if (last.st.k === "ret") { /* exit */ }
      else {
        if (last.st.k === "if" && !toEnd) b.succ.push(blockOf[last.tgt]);
        if (k + 1 < blocks.length) b.succ.push(k + 1);
      }
      b.succ = uniq(b.succ);
      b.succ.forEach(function (s) { E(k, s); });
      b.exit = last.st.k === "ret" || toEnd || (k + 1 === blocks.length && last.st.k !== "goto");
    });
    blocks.forEach(function (b, k) { b.pred = edges.filter(function (e) { return e[1] === k; }).map(function (e) { return e[0]; }); });
    var dom = dominators(blocks);
    return {
      ins: ins, leaders: starts.map(function (i) { return { index: i, id: ins[i].id, why: why[i] }; }),
      blocks: blocks, edges: edges, dom: dom.dom, idom: dom.idom, backEdges: dom.back, loops: dom.loops
    };
  }
  function dominators(blocks) {
    var n = blocks.length, all = blocks.map(function (_, i) { return i; });
    var dom = blocks.map(function (_, i) { return i === 0 ? [0] : all.slice(); });
    var ch = true;
    while (ch) {
      ch = false;
      for (var i = 1; i < n; i++) {
        var ps = blocks[i].pred, nd;
        if (!ps.length) nd = [i];
        else { nd = dom[ps[0]].slice(); ps.slice(1).forEach(function (p) { nd = inter(nd, dom[p]); }); nd = union(nd, [i]); }
        if (!sameSet(nd, dom[i])) { dom[i] = nd; ch = true; }
      }
    }
    var idom = dom.map(function (d, i) {
      if (i === 0) return null;
      var strict = d.filter(function (x) { return x !== i; });
      // the strict dominator dominated by all others
      for (var k = 0; k < strict.length; k++) {
        var c = strict[k];
        if (strict.every(function (o) { return dom[c].indexOf(o) >= 0; })) return c;
      }
      return null;
    });
    var back = [], loops = [];
    blocks.forEach(function (b, a) {
      b.succ.forEach(function (h) {
        if (dom[a].indexOf(h) >= 0) {
          back.push([a, h]);
          var body = [h], stack = h === a ? [] : [a];
          if (h !== a) body.push(a);
          while (stack.length) {
            var m = stack.pop();
            blocks[m].pred.forEach(function (p) { if (body.indexOf(p) < 0) { body.push(p); stack.push(p); } });
          }
          loops.push({ head: h, tail: a, body: body.sort(function (x, y) { return x - y; }) });
        }
      });
    });
    return { dom: dom, idom: idom, back: back, loops: loops };
  }

  /* ================================================================
     3. DAG OF A BASIC BLOCK + optimised code + SSA
     ================================================================ */
  function parseBlock(text) {
    var out = [];
    cleanLines(text).forEach(function (l) {
      l.split(";").forEach(function (part) {
        part = part.trim().replace(/^\(?\d+\)?\s*[:.)]\s*/, "");
        if (!part) return;
        var st = parseStmt(part);
        st.src = part;
        out.push(st);
      });
    });
    if (!out.length) throw new Error("no statements");
    return out;
  }
  function blockDag(stmts, opt) {
    opt = opt || {};
    var nodes = [], leafOf = {}, cur = {}, roots = [];
    function leaf(x) {
      if (leafOf[x] != null) return leafOf[x];
      nodes.push({ id: nodes.length, op: null, leaf: isNum(x) ? x : x + "0", name: x, kids: [], labels: [], killed: false });
      return (leafOf[x] = nodes.length - 1);
    }
    function get(x) { return cur[x] != null ? cur[x] : leaf(x); }
    function find(op, kids) {
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.op !== op || n.killed || n.kids.length !== kids.length) continue;
        if (n.kids.every(function (k, j) { return k === kids[j]; })) return i;
        if (opt.commute && COMMUT[op] && kids.length === 2 && n.kids[0] === kids[1] && n.kids[1] === kids[0]) return i;
      }
      return -1;
    }
    function node(op, kids, extra) {
      var i = extra && extra.noReuse ? -1 : find(op, kids);
      if (i >= 0) return i;
      var n = { id: nodes.length, op: op, kids: kids, labels: [], killed: false };
      if (extra) for (var k in extra) n[k] = extra[k];
      nodes.push(n);
      return nodes.length - 1;
    }
    function attach(x, i) {
      if (cur[x] != null) { var o = nodes[cur[x]]; o.labels = o.labels.filter(function (y) { return y !== x; }); }
      if (leafOf[x] != null && cur[x] == null) { /* leaf keeps its x0 name */ }
      nodes[i].labels.push(x);
      cur[x] = i;
    }
    var log = [];
    stmts.forEach(function (st) {
      var i;
      switch (st.k) {
        case "bin": i = node(st.op, [get(st.a), get(st.b)]); break;
        case "un": i = node(st.op, [get(st.a)]); break;
        case "copy": i = get(st.a); break;
        case "load": i = node("=[]", [leaf(st.arr), get(st.idx)], { arr: st.arr }); break;
        case "store": {
          var arrLeaf = leaf(st.arr);
          nodes.forEach(function (n) { if (n.op === "=[]" && n.kids[0] === arrLeaf) n.killed = true; });
          i = node("[]=", [arrLeaf, get(st.idx), get(st.a)], { noReuse: true, arr: st.arr });
          roots.push(i);
          log.push({ st: fmtStmt(st), node: i, reused: false });
          return;
        }
        case "use": case "cond": case "ret": case "if": case "goto": log.push({ st: fmtStmt(st), node: null }); return;
        default: throw new Error("statement not allowed in a DAG block: " + fmtStmt(st));
      }
      var reused = i < nodes.length - 1 || st.k === "copy";
      attach(st.dst, i);
      log.push({ st: fmtStmt(st), node: i, reused: reused });
    });
    var edges = nodes.reduce(function (a, n) { return a + n.kids.length; }, 0);
    var leaves = nodes.filter(function (n) { return !n.op; }).length;
    return { nodes: nodes, edges: edges, leaves: leaves, interior: nodes.length - leaves, cur: cur, stores: roots, log: log, stmts: stmts };
  }
  function dagCode(dag, liveOut) {
    // liveOut: array of variables live after the block, or null = every assigned variable
    var nodes = dag.nodes, cur = dag.cur;
    var live = liveOut ? liveOut.slice() : Object.keys(cur);
    var finalLabels = nodes.map(function (n) { return n.labels.filter(function (x) { return cur[x] === n.id; }); });
    var need = {};
    function mark(i) { if (need[i]) return; need[i] = 1; nodes[i].kids.forEach(mark); }
    nodes.forEach(function (n, i) {
      if (finalLabels[i].some(function (x) { return live.indexOf(x) >= 0; })) mark(i);
    });
    dag.stores.forEach(mark);
    // leaves whose variable is overwritten must not be clobbered before their last use
    var name = {}, out = [], nt = 0;
    nodes.forEach(function (n, i) { if (!n.op) name[i] = n.name; });
    var order = nodes.map(function (n, i) { return i; }).filter(function (i) { return nodes[i].op && need[i]; });
    function pendingUse(leafVar, fromPos) {
      var li = nodes.findIndex(function (n) { return !n.op && n.name === leafVar; });
      if (li < 0) return false;
      for (var k = fromPos; k < order.length; k++) if (nodes[order[k]].kids.indexOf(li) >= 0) return true;
      // a live copy of the initial value (x = y with y later reassigned) is also a pending use
      return finalLabels[li].some(function (x) { return x !== leafVar && live.indexOf(x) >= 0; });
    }
    var deferred = [];
    order.forEach(function (i, pos) {
      var n = nodes[i], args = n.kids.map(function (k) { return name[k]; });
      var labs = finalLabels[i].filter(function (x) { return live.indexOf(x) >= 0; });
      var dst = null;
      for (var k = 0; k < labs.length; k++) if (!pendingUse(labs[k], pos + 1)) { dst = labs[k]; break; }
      if (n.op === "[]=") { out.push({ k: "store", arr: n.arr, idx: args[1], a: args[2] }); return; }
      if (!dst) dst = "t" + (++nt);
      if (n.op === "=[]") out.push({ k: "load", dst: dst, arr: n.arr, idx: args[1] });
      else if (n.kids.length === 1) out.push({ k: "un", dst: dst, op: n.op, a: args[0] });
      else out.push({ k: "bin", dst: dst, op: n.op, a: args[0], b: args[1] });
      name[i] = dst;
      labs.forEach(function (x) {
        if (x === dst) return;
        if (pendingUse(x, pos + 1)) deferred.push({ k: "copy", dst: x, a: dst });
        else out.push({ k: "copy", dst: x, a: dst });
      });
    });
    // live variables attached to leaves (x = y copies of initial values) or constants
    nodes.forEach(function (n, i) {
      if (n.op) return;
      finalLabels[i].forEach(function (x) { if (live.indexOf(x) >= 0 && x !== n.name) out.push({ k: "copy", dst: x, a: n.name }); });
    });
    return out.concat(deferred);
  }
  function ssa(stmts) {
    var ver = {}, origUsed = [], out = [], defs = 0;
    function useName(x) {
      if (!isVar(x)) return x;
      if (ver[x]) return x + ver[x];
      if (origUsed.indexOf(x) < 0) origUsed.push(x);
      return x;
    }
    stmts.forEach(function (st) {
      var s = clone(st);
      ["a", "b", "idx"].forEach(function (f) { if (s[f] != null) s[f] = useName(s[f]); });
      if (s.vars) s.vars = s.vars.map(useName);
      if (s.dst) { ver[s.dst] = (ver[s.dst] || 0) + 1; s.dst = s.dst + ver[s.dst]; defs++; }
      out.push(s);
    });
    return { code: out, versions: defs, originals: origUsed, total: defs + origUsed.length, perVar: ver };
  }

  /* ================================================================
     4. LOCAL OPTIMISATION PASSES
     ================================================================ */
  function replaceUses(st, fn) {
    var s = clone(st);
    ["a", "b", "idx"].forEach(function (f) { if (s[f] != null) s[f] = fn(s[f]); });
    if (s.vars) s.vars = s.vars.map(fn);
    return s;
  }
  var PASSES = {
    fold: function (code) {
      return code.map(function (st) {
        if (st.k === "bin" && isNum(st.a) && isNum(st.b)) { var v = evalOp(st.op, st.a, st.b); if (v != null) return { k: "copy", dst: st.dst, a: String(v) }; }
        if (st.k === "un" && isNum(st.a)) return { k: "copy", dst: st.dst, a: String(evalUn(st.op, st.a)) };
        return st;
      });
    },
    prop: function (code) {
      var c = {};
      return code.map(function (st) {
        var s = replaceUses(st, function (x) { return c[x] != null ? c[x] : x; });
        defsOf(s).forEach(function (d) { delete c[d]; });
        if (s.k === "copy" && isNum(s.a)) c[s.dst] = s.a;
        return s;
      });
    },
    copy: function (code) {
      var c = {};
      return code.map(function (st) {
        var s = replaceUses(st, function (x) { return c[x] != null ? c[x] : x; });
        defsOf(s).forEach(function (d) { delete c[d]; Object.keys(c).forEach(function (k) { if (c[k] === d) delete c[k]; }); });
        if (s.k === "copy" && isVar(s.a) && s.a !== s.dst) c[s.dst] = s.a;
        return s;
      });
    },
    cse: function (code) {
      var avail = {};
      return code.map(function (st) {
        var s = st, key = exprKey(st), alt = null;
        if (st.k === "bin" && COMMUT[st.op]) alt = st.b + " " + st.op + " " + st.a;
        var hit = key && (avail[key] || (alt && avail[alt]));
        if (hit) s = { k: "copy", dst: st.dst, a: hit };
        defsOf(s).forEach(function (d) {
          Object.keys(avail).forEach(function (k) { if (avail[k] === d || exprVars(k).indexOf(d) >= 0) delete avail[k]; });
        });
        if (!hit && key && exprVars(key).indexOf(st.dst) < 0) avail[key] = st.dst;
        return s;
      });
    },
    algebra: function (code) {
      return code.map(function (st) {
        if (st.k !== "bin") return st;
        var a = st.a, b = st.b, op = st.op, d = st.dst;
        function cp(x) { return { k: "copy", dst: d, a: x }; }
        if (op === "+" && b === "0") return cp(a);
        if (op === "+" && a === "0") return cp(b);
        if (op === "-" && b === "0") return cp(a);
        if (op === "-" && a === b) return cp("0");
        if (op === "*" && (b === "1")) return cp(a);
        if (op === "*" && (a === "1")) return cp(b);
        if (op === "*" && (a === "0" || b === "0")) return cp("0");
        if (op === "/" && b === "1") return cp(a);
        if (op === "*" && b === "2" && !isNum(a)) return { k: "bin", dst: d, op: "+", a: a, b: a };
        if (op === "*" && a === "2" && !isNum(b)) return { k: "bin", dst: d, op: "+", a: b, b: b };
        return st;
      });
    },
    dead: function (code, live) {
      var L = live.slice(), out = [];
      for (var i = code.length - 1; i >= 0; i--) {
        var st = code[i], ds = defsOf(st);
        var pure = st.k === "bin" || st.k === "un" || st.k === "copy" || st.k === "load";
        if (pure && ds.length && ds.every(function (x) { return L.indexOf(x) < 0; })) { out.unshift(null); continue; }
        if (st.k === "copy" && st.dst === st.a) { out.unshift(null); continue; }
        L = union(minus(L, ds), usesOf(st));
        out.unshift(st);
      }
      return out;
    }
  };
  var PASS_NAMES = { fold: "Constant folding", prop: "Constant propagation", copy: "Copy propagation", cse: "Common sub-expression elimination",
    algebra: "Algebraic simplification & strength reduction", dead: "Dead-code elimination" };
  function optimize(stmts, opt) {
    opt = opt || {};
    var passes = opt.passes || ["fold", "prop", "copy", "cse", "algebra", "dead"];
    var live = opt.live;
    if (!live) { live = []; stmts.forEach(function (s) { defsOf(s).forEach(function (d) { if (!isTemp(d)) live.push(d); }); }); live = uniq(live); }
    var code = stmts.map(clone), steps = [], rounds = opt.repeat ? 10 : 1;
    for (var r = 0; r < rounds; r++) {
      var changedRound = false;
      passes.forEach(function (p) {
        if (!PASSES[p]) throw new Error("unknown pass " + p);
        var res = PASSES[p](code, live), lines = [], next = [], changed = false;
        res.forEach(function (st, i) {
          var before = fmtStmt(code[i]);
          if (st === null) { lines.push({ text: before, status: "dead" }); changed = true; return; }
          var t = fmtStmt(st);
          lines.push({ text: t, status: t === before ? "same" : "chg", was: before });
          if (t !== before) changed = true;
          next.push(st);
        });
        steps.push({ pass: p, name: PASS_NAMES[p], round: r + 1, lines: lines, changed: changed });
        if (changed) changedRound = true;
        code = next;
      });
      if (!changedRound) break;
    }
    return { steps: steps, code: code, live: live };
  }

  /* ================================================================
     5. DATA-FLOW ANALYSES
     ================================================================ */
  function parseFlow(text) {
    var lines = cleanLines(text);
    var spec = lines.some(function (l) { return /^B\w*\s*:/.test(l); });
    var blocks = [];
    if (spec) {
      lines.forEach(function (l) {
        var m = /^(B\w*)\s*:\s*(.*)$/.exec(l);
        if (!m) throw new Error("expected 'Bk: statements -> successors': " + l);
        var body = m[2], succ = null, k = body.indexOf("->");
        if (k >= 0) { succ = words(body.slice(k + 2)); body = body.slice(0, k); }
        var stmts = body.split(";").map(function (x) { return x.trim(); }).filter(function (x) { return x && !/^(entry|exit|nop|skip)$/i.test(x); }).map(function (x) {
          var st = parseStmt(x); st.src = x; return st;
        });
        blocks.push({ name: m[1], stmts: stmts, succNames: succ });
      });
      var idx = {}; blocks.forEach(function (b, i) { idx[b.name] = i; });
      blocks.forEach(function (b, i) {
        if (b.succNames === null) b.succ = i + 1 < blocks.length ? [i + 1] : [];
        else b.succ = uniq(b.succNames.filter(function (s) { return !/^(exit|end|none|-)$/i.test(s); }).map(function (s) {
          if (idx[s] == null) throw new Error(b.name + ": unknown successor " + s);
          return idx[s];
        }));
      });
    } else {
      var bb = basicBlocks(text);
      bb.blocks.forEach(function (b) {
        blocks.push({ name: b.name, stmts: b.ins.map(function (x) { return x.st; }).filter(function (s) { return s.k !== "goto"; }), succ: b.succ.slice() });
      });
    }
    blocks.forEach(function (b, i) { b.pred = []; });
    blocks.forEach(function (b, i) { b.succ.forEach(function (s) { blocks[s].pred.push(i); }); });
    return blocks;
  }
  function snapshot(blocks, IN, OUT, fmt) { return blocks.map(function (b, i) { return { IN: fmt(IN[i]), OUT: fmt(OUT[i]) }; }); }
  function iterate(blocks, dir, init, transfer, meet, boundary, fmt, eqf) {
    // generic round-robin solver; dir "fwd" | "bwd"
    var n = blocks.length, IN = [], OUT = [];
    for (var i = 0; i < n; i++) { IN.push(init(i, "IN")); OUT.push(init(i, "OUT")); }
    var passes = [], changed = true, guard = 0;
    var order = blocks.map(function (b, k) { return k; });
    if (dir === "bwd") order.reverse();
    while (changed && guard++ < 50) {
      changed = false;
      order.forEach(function (k) {
        if (dir === "fwd") {
          var ps = blocks[k].pred, inV = ps.length ? ps.map(function (p) { return OUT[p]; }).reduce(meet) : boundary(k);
          if (k === 0 && ps.length) inV = meet(inV, boundary(k));
          var outV = transfer(k, inV);
          if (!eqf(inV, IN[k]) || !eqf(outV, OUT[k])) changed = true;
          IN[k] = inV; OUT[k] = outV;
        } else {
          var ss = blocks[k].succ, outB = ss.length ? ss.map(function (s) { return IN[s]; }).reduce(meet) : boundary(k);
          var inB = transfer(k, outB);
          if (!eqf(inB, IN[k]) || !eqf(outB, OUT[k])) changed = true;
          IN[k] = inB; OUT[k] = outB;
        }
      });
      passes.push(snapshot(blocks, IN, OUT, fmt));
    }
    return { IN: IN, OUT: OUT, passes: passes };
  }
  function allVars(blocks) {
    var v = [];
    blocks.forEach(function (b) { b.stmts.forEach(function (s) { v = v.concat(usesOf(s), defsOf(s)); }); });
    return uniq(v).sort(natCmp);
  }
  function liveness(blocks, liveOut) {
    liveOut = liveOut || [];
    var local = blocks.map(function (b) {
      var use = [], def = [];
      b.stmts.forEach(function (s) {
        usesOf(s).forEach(function (x) { if (def.indexOf(x) < 0 && use.indexOf(x) < 0) use.push(x); });
        defsOf(s).forEach(function (x) { if (use.indexOf(x) < 0 && def.indexOf(x) < 0) def.push(x); });
      });
      return { use: use, def: def };
    });
    var r = iterate(blocks, "bwd", function () { return []; },
      function (k, out) { return union(local[k].use, minus(out, local[k].def)); },
      union, function () { return liveOut.slice(); }, fmtSet, sameSet);
    var points = blocks.map(function (b, k) {
      var L = r.OUT[k].slice(), rows = [];
      for (var i = b.stmts.length - 1; i >= 0; i--) {
        var s = b.stmts[i], after = L.slice();
        L = union(minus(L, defsOf(s)), usesOf(s));
        rows.unshift({ stmt: fmtStmt(s), before: L.slice(), after: after });
      }
      return rows;
    });
    return { kind: "live", local: local, IN: r.IN, OUT: r.OUT, passes: r.passes, points: points };
  }
  function reaching(blocks) {
    var defs = [], n = 0;
    blocks.forEach(function (b, k) { b.stmts.forEach(function (s, j) { defsOf(s).forEach(function (v) { defs.push({ d: "d" + (++n), v: v, block: k, stmt: j, text: fmtStmt(s) }); }); }); });
    function defsOfVar(v) { return defs.filter(function (x) { return x.v === v; }).map(function (x) { return x.d; }); }
    var local = blocks.map(function (b, k) {
      var gen = [], kill = [];
      defs.filter(function (x) { return x.block === k; }).forEach(function (x) {
        gen = gen.filter(function (d) { return defs[+d.slice(1) - 1].v !== x.v; });
        gen.push(x.d);
        kill = union(kill, minus(defsOfVar(x.v), [x.d]));
      });
      return { gen: gen, kill: kill };
    });
    var r = iterate(blocks, "fwd", function () { return []; },
      function (k, inV) { return union(local[k].gen, minus(inV, local[k].kill)); },
      union, function () { return []; }, fmtSet, sameSet);
    var points = blocks.map(function (b, k) {
      var R = r.IN[k].slice(), rows = [];
      b.stmts.forEach(function (s, j) {
        var before = R.slice();
        defs.filter(function (x) { return x.block === k && x.stmt === j; }).forEach(function (x) { R = minus(R, defsOfVar(x.v)).concat([x.d]); });
        rows.push({ stmt: fmtStmt(s), before: before, after: R.slice(), label: defs.filter(function (x) { return x.block === k && x.stmt === j; }).map(function (x) { return x.d; }).join(",") });
      });
      return rows;
    });
    return { kind: "reach", defs: defs, local: local, IN: r.IN, OUT: r.OUT, passes: r.passes, points: points };
  }
  function exprUniverse(blocks) {
    var U0 = [];
    blocks.forEach(function (b) { b.stmts.forEach(function (s) { var k = exprKey(s); if (k && U0.indexOf(k) < 0) U0.push(k); }); });
    return U0;
  }
  function available(blocks) {
    var U0 = exprUniverse(blocks);
    var local = blocks.map(function (b) {
      var gen = [], defd = [];
      b.stmts.forEach(function (s) {
        var k = exprKey(s);
        if (k) gen = union(gen, [k]);
        defsOf(s).forEach(function (x) { defd.push(x); gen = gen.filter(function (e) { return exprVars(e).indexOf(x) < 0; }); });
      });
      var kill = minus(U0.filter(function (e) { return exprVars(e).some(function (v) { return defd.indexOf(v) >= 0; }); }), gen);
      return { gen: gen, kill: kill };
    });
    var r = iterate(blocks, "fwd", function (k, which) { return which === "OUT" && k !== 0 ? U0.slice() : []; },
      function (k, inV) { return union(local[k].gen, minus(inV, local[k].kill)); },
      inter, function () { return []; }, fmtSet, sameSet);
    var points = blocks.map(function (b, k) {
      var A = r.IN[k].slice(), rows = [];
      b.stmts.forEach(function (s) {
        var before = A.slice(), key = exprKey(s);
        if (key) A = union(A, [key]);
        defsOf(s).forEach(function (x) { A = A.filter(function (e) { return exprVars(e).indexOf(x) < 0; }); });
        rows.push({ stmt: fmtStmt(s), before: before, after: A.slice(), redundant: key && before.indexOf(key) >= 0 });
      });
      return rows;
    });
    return { kind: "avail", universe: U0, local: local, IN: r.IN, OUT: r.OUT, passes: r.passes, points: points };
  }
  function veryBusy(blocks) {
    var U0 = exprUniverse(blocks);
    var local = blocks.map(function (b) {
      var use = [], defd = [];
      b.stmts.forEach(function (s) {
        var k = exprKey(s);
        if (k && !exprVars(k).some(function (v) { return defd.indexOf(v) >= 0; })) use = union(use, [k]);
        defsOf(s).forEach(function (x) { defd.push(x); });
      });
      var kill = U0.filter(function (e) { return exprVars(e).some(function (v) { return defd.indexOf(v) >= 0; }); });
      return { use: use, kill: kill };
    });
    var r = iterate(blocks, "bwd", function (k, which) { return which === "IN" ? U0.slice() : []; },
      function (k, out) { return union(local[k].use, minus(out, local[k].kill)); },
      inter, function () { return []; }, fmtSet, sameSet);
    return { kind: "vbusy", universe: U0, local: local, IN: r.IN, OUT: r.OUT, passes: r.passes, points: null };
  }
  function cpMeet(a, b) {
    if (a === "UNDEF") return b;
    if (b === "UNDEF") return a;
    if (a === "NAC" || b === "NAC") return "NAC";
    return a === b ? a : "NAC";
  }
  function cpStmt(s, M) {
    var R = Object.assign({}, M);
    function val(x) { return isNum(x) ? String(+x) : (R[x] || "UNDEF"); }
    switch (s.k) {
      case "copy": R[s.dst] = val(s.a); break;
      case "bin": {
        var a = val(s.a), b = val(s.b);
        if (a === "NAC" || b === "NAC") R[s.dst] = "NAC";
        else if (a === "UNDEF" || b === "UNDEF") R[s.dst] = "UNDEF";
        else { var v = evalOp(s.op, a, b); R[s.dst] = v == null ? "NAC" : String(v); }
        break;
      }
      case "un": { var u = val(s.a); R[s.dst] = u === "NAC" || u === "UNDEF" ? u : String(evalUn(s.op, u)); break; }
      default: defsOf(s).forEach(function (d) { R[d] = "NAC"; });
    }
    return R;
  }
  function constProp(blocks, opt) {
    opt = opt || {};
    var V = allVars(blocks), entry = opt.entry === "nac" ? "NAC" : "UNDEF";
    function map(v) { var m = {}; V.forEach(function (x) { m[x] = v; }); return m; }
    function meetMap(a, b) { var m = {}; V.forEach(function (x) { m[x] = cpMeet(a[x], b[x]); }); return m; }
    function eqMap(a, b) { return V.every(function (x) { return a[x] === b[x]; }); }
    function fmtMap(m) { return V.map(function (x) { return x + "=" + (m[x] === "UNDEF" ? "⊤" : m[x] === "NAC" ? "⊥" : m[x]); }).join(" "); }
    var r = iterate(blocks, "fwd", function () { return map("UNDEF"); },
      function (k, inV) { var M = inV; blocks[k].stmts.forEach(function (s) { M = cpStmt(s, M); }); return M; },
      meetMap, function () { return map(entry); }, fmtMap, eqMap);
    var points = blocks.map(function (b, k) {
      var M = r.IN[k], rows = [];
      b.stmts.forEach(function (s) { var before = M; M = cpStmt(s, M); rows.push({ stmt: fmtStmt(s), before: before, after: M }); });
      return rows;
    });
    return { kind: "const", vars: V, IN: r.IN, OUT: r.OUT, passes: r.passes, points: points };
  }
  function dataflow(text, analysis, opt) {
    opt = opt || {};
    var blocks = parseFlow(text);
    var res;
    switch (analysis || "live") {
      case "live": res = liveness(blocks, opt.liveOut); break;
      case "reach": res = reaching(blocks); break;
      case "avail": res = available(blocks); break;
      case "vbusy": res = veryBusy(blocks); break;
      case "const": res = constProp(blocks, opt); break;
      default: throw new Error("unknown analysis " + analysis);
    }
    res.blocks = blocks;
    return res;
  }

  /* ================================================================
     6. REGISTER NEEDS
     ================================================================ */
  function regNeedCode(text, liveOut) {
    if (typeof liveOut === "string") liveOut = words(liveOut);
    var blocks = parseFlow(text), lv = liveness(blocks, liveOut || []), rows = [], max = 0, at = "";
    blocks.forEach(function (b, k) {
      if (blocks.length > 1) rows.push({ block: b.name, stmt: "(entry of " + b.name + ")", live: lv.IN[k], need: lv.IN[k].length });
      else rows.push({ block: b.name, stmt: "(entry)", live: lv.IN[k], need: lv.IN[k].length });
      lv.points[k].forEach(function (p, i) {
        var s = b.stmts[i], ds = defsOf(s);
        var need = Math.max(p.before.length, union(p.after, ds).length);
        rows.push({ block: b.name, stmt: p.stmt, live: p.after, need: need, deadDef: ds.some(function (d) { return p.after.indexOf(d) < 0; }) });
      });
    });
    rows.forEach(function (r) { if (r.need > max) { max = r.need; at = r.stmt; } });
    return { rows: rows, registers: max, at: at, blocks: blocks, live: lv };
  }
  function suTree(src, machine) {
    var prog = parseC("__x = " + src + ";");
    var e = prog[0].rhs, mem = machine === "mem";
    function lab(n, isLeft) {
      if (n.t === "num" || n.t === "id" || n.t === "arr") {
        var label = n.t === "arr" ? n.name + "[…]" : n.t === "num" ? n.v : n.name;
        var l = mem ? (isLeft ? 1 : 0) : 1;
        return { label: label, su: l, kids: [], cls: "c2" };
      }
      if (n.t === "un") { var k = lab(n.e, true); return { label: n.op === "minus" ? "minus" : "!", su: Math.max(1, k.su), kids: [k] }; }
      var a = lab(n.l, true), b = lab(n.r, false);
      return { label: n.op, su: a.su === b.su ? a.su + 1 : Math.max(a.su, b.su), kids: [a, b] };
    }
    var root = lab(e, true);
    (function sub(n) { n.sub = "r=" + n.su; n.kids.forEach(sub); })(root);
    return { tree: root, registers: root.su };
  }

  /* ================================================================
     ENGINE EXPORT
     ================================================================ */
  D.eng.ir = {
    parseStmt: parseStmt, fmtStmt: fmtStmt, usesOf: usesOf, defsOf: defsOf,
    parseC: parseC, tacGen: tacGen, listing: listing, quads: quads, triples: triples,
    parseListing: parseListing, basicBlocks: basicBlocks,
    parseBlock: parseBlock, blockDag: blockDag, dagCode: dagCode, ssa: ssa,
    optimize: optimize, parseFlow: parseFlow, dataflow: dataflow,
    regNeedCode: regNeedCode, suTree: suTree, parseArrays: parseArrays
  };

  /* ================================================================
     WIDGET PLUMBING
     ================================================================ */
  function srcOf(host) {
    var lines = String(host.textContent || "").replace(/\r/g, "").split("\n");
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    var ind = Infinity;
    lines.forEach(function (l) { if (l.trim()) ind = Math.min(ind, /^\s*/.exec(l)[0].length); });
    if (!isFinite(ind)) ind = 0;
    return lines.map(function (l) { return l.slice(ind); }).join("\n");
  }
  function attrsOf(host) {
    var a = {};
    for (var i = 0; i < host.attributes.length; i++) a[host.attributes[i].name] = host.attributes[i].value;
    return a;
  }
  /* ui(host, title, { controls: [{attr, label, options:[[v,t]…]}], render(text, attrs) → html }) */
  function ui(host, title, cfg) {
    var src = srcOf(host), attrs = attrsOf(host);
    var body = U.shell(host, title);
    var rows = Math.min(16, Math.max(4, src.split("\n").length + 1));
    var ctl = (cfg.controls || []).map(function (c) {
      var cur = attrs[c.attr] || c.def;
      return U.field(c.label + " ", '<select data-attr="' + c.attr + '">' + c.options.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>");
    }).join("");
    var inputs = (cfg.inputs || []).map(function (c) {
      return U.field(c.label + " ", '<input type="text" data-attr="' + c.attr + '" value="' + esc(attrs[c.attr] || "") + '" size="' + (c.size || 12) + '">');
    }).join("");
    body.innerHTML = '<textarea spellcheck="false" rows="' + rows + '" aria-label="input"></textarea>' +
      '<div class="w-row">' + ctl + inputs + '<button class="btn sm" type="button" data-run="1">Run ▶</button></div><div class="w-res"></div>';
    var ta = body.querySelector("textarea"), res = body.querySelector(".w-res");
    ta.value = src;
    function run() {
      Array.prototype.forEach.call(body.querySelectorAll("[data-attr]"), function (x) { attrs[x.getAttribute("data-attr")] = x.value; });
      try { res.innerHTML = cfg.render(ta.value, attrs); }
      catch (e) { res.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; }
    }
    body.addEventListener("click", function (e) {
      var t = e.target;
      if (t.getAttribute && t.getAttribute("data-run")) run();
      if (t.getAttribute && t.getAttribute("data-tab") != null) {
        var grp = t.closest(".w-tabgrp");
        Array.prototype.forEach.call(grp.querySelectorAll(":scope > .w-tabs > button"), function (b) { b.classList.toggle("on", b === t); });
        Array.prototype.forEach.call(grp.querySelectorAll(":scope > .w-tabpane"), function (p) { p.style.display = p.getAttribute("data-pane") === t.getAttribute("data-tab") ? "" : "none"; });
      }
    });
    body.addEventListener("change", function (e) { if (e.target.getAttribute && e.target.getAttribute("data-attr") && e.target.tagName === "SELECT") run(); });
    run();
  }
  function tabs(list) {
    // list: [[key, title, html]]
    if (!list.length) return "";
    var h = '<div class="w-tabgrp"><div class="w-tabs">';
    list.forEach(function (t, i) { h += '<button type="button" data-tab="' + t[0] + '"' + (i === 0 ? ' class="on"' : "") + ">" + esc(t[1]) + "</button>"; });
    h += "</div>";
    list.forEach(function (t, i) { h += '<div class="w-tabpane" data-pane="' + t[0] + '"' + (i ? ' style="display:none"' : "") + ">" + t[2] + "</div>"; });
    return h + "</div>";
  }
  function kv(pairs) { return '<div class="kv-row">' + pairs.map(function (p) { return "<span>" + p[0] + ": <b>" + esc(p[1]) + "</b></span>"; }).join("") + "</div>"; }
  function codeBox(lines) { return '<div class="code-out">' + lines.join("\n") + "</div>"; }
  function sec(title, html) { return '<div class="w-section"><h5>' + esc(title) + "</h5>" + html + "</div>"; }
  function mono(s) { return "<code>" + esc(s) + "</code>"; }

  /* ---------------- tac-gen ---------------- */
  function tacOpts(a) { return { arrays: parseArrays(a["data-arrays"]), width: +(a["data-width"] || 4) }; }
  function renderTac(text, a) {
    var r = tacGen(text, tacOpts(a));
    var show = words(a["data-show"] || "tree dag postfix tac quad triple indirect");
    var T = [];
    var lst = r.listing.map(function (x) {
      var lab = x.labels.length ? x.labels.join(": ") + ": " : "";
      return x.num == null ? esc(lab) : esc(("(" + x.num + ")").padEnd(5) + " " + lab + x.text);
    });
    show.forEach(function (s) {
      if (s === "tree") T.push(["tree", "Syntax tree", D.treeSVG(r.tree, { title: "syntax tree" }) + '<p class="w-note">' + r.treeNodes + " nodes (the <code>seq</code> joiner is not counted).</p>"]);
      if (s === "dag") {
        if (!r.dags) T.push(["dag", "DAG", '<p class="w-note">The DAG view is for straight-line assignments only.</p>']);
        else {
          var g = { nodes: [], edges: [] };
          r.dags.forEach(function (d, si) {
            d.nodes.forEach(function (n) { g.nodes.push({ id: si + "_" + n.id, label: n.label, cls: n.leaf ? "leaf" : "" }); });
            d.nodes.forEach(function (n) { n.kids.forEach(function (k, j) { g.edges.push({ from: si + "_" + n.id, to: si + "_" + k, label: n.kids.length > 1 && n.kids[0] === n.kids[1] ? (j ? "R" : "L") : null }); }); });
          });
          var h = D.graphSVG(g, { title: "DAG", leftAlign: false, minW: 38 });
          h += kv([["DAG nodes", r.dagNodes], ["DAG edges", r.dagEdges], ["syntax-tree nodes", r.treeNodes]]);
          if (r.dagCode) h += sec("TAC generated from the DAG", codeBox(r.dagCode.map(function (st) { return esc(fmtStmt(st)); })));
          T.push(["dag", "DAG", h]);
        }
      }
      if (s === "postfix") T.push(["postfix", "Postfix", r.postfix ? codeBox(r.postfix.map(esc)) : '<p class="w-note">Postfix is shown for straight-line assignments.</p>']);
      if (s === "tac") T.push(["tac", "Three-address code", codeBox(lst) + kv([["instructions", r.instructions], ["temporaries", r.temps], ["labels", r.labels]])]);
      if (s === "quad") T.push(["quad", "Quadruples", U.table(["#", "op", "arg1", "arg2", "result"], r.quads.map(function (q, i) { return ["(" + i + ")"].concat(q.map(esc)); }))]);
      if (s === "triple") T.push(["triple", "Triples", U.table(["#", "op", "arg1", "arg2"], r.triples.map(function (q, i) { return ["(" + i + ")"].concat(q.map(esc)); }))]);
      if (s === "indirect") T.push(["indirect", "Indirect triples", '<div class="w-split"><div>' +
        U.table(["statement", "points to"], r.triples.map(function (q, i) { return [35 + i, "(" + i + ")"]; })) + "</div><div>" +
        U.table(["#", "op", "arg1", "arg2"], r.triples.map(function (q, i) { return ["(" + i + ")"].concat(q.map(esc)); })) + "</div></div>" +
        '<p class="w-note">Reordering code = permuting the statement list on the left; the triples themselves do not move.</p>']);
    });
    return tabs(T);
  }
  D.register("tac-gen", function (host) { ui(host, "Intermediate code generator", { render: renderTac }); });
  D.validate["tac-gen"] = function (text, a) {
    var e = [];
    try { var r = tacGen(text, tacOpts(a)); if (!r.instructions) e.push("no code generated"); } catch (x) { e.push(x.message); }
    words(a["data-show"] || "").forEach(function (s) { if (["tree", "dag", "postfix", "tac", "quad", "triple", "indirect"].indexOf(s) < 0) e.push("unknown data-show item " + s); });
    return e;
  };

  /* ---------------- bb-cfg ---------------- */
  function cfgGraph(blocks, opt) {
    opt = opt || {};
    var g = { nodes: [], edges: [] };
    if (opt.entryExit) g.nodes.push({ id: "ENTRY", label: "ENTRY", cls: "entry" });
    blocks.forEach(function (b, k) {
      var lines = [b.name].concat((b.lines || []).slice(0, 14));
      g.nodes.push({ id: b.name, label: lines.join("\n"), head: true, cls: (opt.cls && opt.cls[k]) || "", sub: opt.sub ? opt.sub[k] : null });
    });
    if (opt.entryExit) g.nodes.push({ id: "EXIT", label: "EXIT", cls: "entry" });
    if (opt.entryExit && blocks.length) g.edges.push({ from: "ENTRY", to: blocks[0].name });
    blocks.forEach(function (b, k) {
      b.succ.forEach(function (s) { g.edges.push({ from: b.name, to: blocks[s].name, cls: opt.back && opt.back.some(function (e) { return e[0] === k && e[1] === s; }) ? "back" : "" }); });
      if (opt.entryExit && (b.exit || !b.succ.length)) g.edges.push({ from: b.name, to: "EXIT" });
    });
    return D.graphSVG(g, { title: "flow graph" });
  }
  function renderCfg(text, a) {
    var r = basicBlocks(text);
    var showEE = (a["data-entry-exit"] || "yes") !== "no";
    r.blocks.forEach(function (b) { b.lines = b.ins.map(function (x) { return "(" + x.id + ") " + (x.labels.length ? x.labels.join(":") + ": " : "") + fmtStmt(x.st); }); });
    var h = kv([["leaders", r.leaders.map(function (l) { return "(" + l.id + ")"; }).join(" ")], ["basic blocks", r.blocks.length], ["edges (blocks only)", r.edges.length],
      ["back edges", r.backEdges.length], ["natural loops", r.loops.length]]);
    var lead = U.table(["leader", "why"], r.leaders.map(function (l) { return ["(" + esc(l.id) + ")", esc(l.why.join("; "))]; }));
    var blk = U.table(["block", "instructions", "successors", "predecessors"], r.blocks.map(function (b) {
      return [b.name, "(" + b.ins[0].id + ")–(" + b.ins[b.ins.length - 1].id + ")", b.succ.map(function (s) { return r.blocks[s].name; }).join(", ") + (b.exit ? (b.succ.length ? ", " : "") + "EXIT" : ""), b.pred.map(function (s) { return r.blocks[s].name; }).join(", ") || "ENTRY"];
    }));
    var BN = function (i) { return r.blocks[i].name; };
    var dom = U.table(["block", "dominators", "immediate dominator"], r.blocks.map(function (b, i) {
      return [b.name, fmtSet(r.dom[i].map(BN)), r.idom[i] == null ? "—" : BN(r.idom[i])];
    }));
    var loops = r.loops.length ? U.table(["back edge", "loop header", "natural loop"], r.loops.map(function (l) { return [BN(l.tail) + " → " + BN(l.head), BN(l.head), fmtSet(l.body.map(BN))]; })) : '<p class="w-note">No back edges: the flow graph has no loops.</p>';
    return h + tabs([
      ["cfg", "Flow graph", cfgGraph(r.blocks, { entryExit: showEE, back: r.backEdges }) + '<p class="w-note">Red dashed edges are back edges. ENTRY/EXIT are drawn for reference and are not counted.</p>'],
      ["leaders", "Leaders & blocks", lead + blk],
      ["dom", "Dominators & loops", dom + loops]
    ]);
  }
  D.register("bb-cfg", function (host) { ui(host, "Basic blocks & flow graph", { render: renderCfg }); });
  D.validate["bb-cfg"] = function (text) { try { basicBlocks(text); return []; } catch (x) { return [x.message]; } };

  /* ---------------- dag-block ---------------- */
  function renderDag(text, a) {
    var st = parseBlock(text), dag = blockDag(st, { commute: a["data-commute"] === "yes" });
    var live = a["data-live"] != null && a["data-live"].trim() !== "" ? words(a["data-live"]) : null;
    var g = { nodes: [], edges: [] };
    dag.nodes.forEach(function (n) {
      var labs = n.labels.filter(function (x) { return dag.cur[x] === n.id; });
      var top = n.op ? n.op : n.leaf;
      var lines = [top]; if (labs.length) lines.push(labs.join(", "));
      g.nodes.push({ id: "n" + n.id, label: lines.join("\n"), cls: n.op ? (n.killed ? "bad" : n.op === "[]=" ? "c3" : "") : "leaf", head: !!n.op });
      n.kids.forEach(function (k, j) { g.edges.push({ from: "n" + n.id, to: "n" + k }); });
    });
    var opt = dagCode(dag, live), s = ssa(st);
    var h = kv([["nodes", dag.nodes.length], ["leaves", dag.leaves], ["interior", dag.interior], ["edges", dag.edges]]);
    var build = U.table(["statement", "DAG action"], dag.log.map(function (l) {
      if (l.node == null) return [mono(l.st), "uses only"];
      var n = dag.nodes[l.node];
      return [mono(l.st), l.reused ? "reuses node " + (n.op ? esc(n.op) + " #" + n.id : esc(n.leaf)) + " (common sub-expression / copy)" : "new node #" + n.id + " " + esc(n.op)];
    }));
    return h + tabs([
      ["dag", "DAG", D.graphSVG(g, { title: "DAG of the block", leftAlign: false, minW: 40 }) + '<p class="w-note">Green = leaves (initial values x0 / constants). Second line = identifiers attached at the end of the block. Red = node killed by an array store.</p>'],
      ["build", "Construction", build],
      ["code", "Optimised code", codeBox(opt.map(function (x) { return esc(fmtStmt(x)); })) + '<p class="w-note">Live on exit: ' + esc(live ? fmtSet(live) : "every assigned variable (set data-live to drop dead ones)") + "</p>"],
      ["ssa", "SSA", codeBox(s.code.map(function (x) { return esc(fmtStmt(x)); })) + kv([["versions defined", s.versions], ["originals used before definition", s.originals.length ? s.originals.join(", ") : "none"], ["total variables in SSA", s.total]])]
    ]);
  }
  D.register("dag-block", function (host) { ui(host, "DAG of a basic block", { render: renderDag }); });
  D.validate["dag-block"] = function (text) { try { var d = blockDag(parseBlock(text)); dagCode(d, null); return []; } catch (x) { return [x.message]; } };

  /* ---------------- opt-sim ---------------- */
  function renderOpt(text, a) {
    var st = parseBlock(text);
    var live = a["data-live"] != null && a["data-live"].trim() !== "" ? words(a["data-live"]) : null;
    var r = optimize(st, { passes: words(a["data-passes"] || "fold prop copy cse algebra dead"), live: live, repeat: a["data-repeat"] === "yes" });
    var h = sec("Input block", codeBox(st.map(function (x) { return esc(fmtStmt(x)); })));
    r.steps.forEach(function (s, i) {
      h += sec((i + 1) + ". " + s.name + (s.round > 1 ? " (round " + s.round + ")" : "") + (s.changed ? "" : " — no change"),
        codeBox(s.lines.map(function (l) {
          if (l.status === "dead") return '<span class="dead">' + esc(l.text) + "</span>";
          if (l.status === "chg") return '<span class="chg">' + esc(l.text) + '</span>   <span class="w-note">(was ' + esc(l.was) + ")</span>";
          return esc(l.text);
        })));
    });
    return h + kv([["statements before", st.length], ["after", r.code.length], ["live on exit", fmtSet(r.live)]]);
  }
  D.register("opt-sim", function (host) { ui(host, "Local optimiser", { render: renderOpt }); });
  D.validate["opt-sim"] = function (text, a) {
    try { optimize(parseBlock(text), { passes: words(a["data-passes"] || "fold prop copy cse algebra dead") }); return []; } catch (x) { return [x.message]; }
  };

  /* ---------------- dfa-calc ---------------- */
  var AN_NAMES = { live: "Live variables (backward, ∪)", reach: "Reaching definitions (forward, ∪)", avail: "Available expressions (forward, ∩)",
    vbusy: "Very busy expressions (backward, ∩)", const: "Constant propagation (forward, lattice meet)" };
  function renderDfa(text, a) {
    var an = a["data-analysis"] || "live";
    var r = dataflow(text, an, { liveOut: words(a["data-live-out"]), entry: a["data-entry"] });
    var B = r.blocks, BN = function (k) { return B[k].name; };
    var lines = B.map(function (b) { return b.stmts.map(fmtStmt); });
    var h = '<p><b>' + esc(AN_NAMES[an]) + "</b> · converged after " + r.passes.length + " pass(es) (the last pass changes nothing)</p>";
    var localTbl = "";
    if (an === "live") localTbl = U.table(["block", "use", "def"], B.map(function (b, k) { return [b.name, fmtSet(r.local[k].use), fmtSet(r.local[k].def)]; }));
    if (an === "reach") localTbl = U.table(["def", "statement", "block"], r.defs.map(function (d) { return [d.d, mono(d.text), BN(d.block)]; })) +
      U.table(["block", "gen", "kill"], B.map(function (b, k) { return [b.name, fmtSet(r.local[k].gen), fmtSet(r.local[k].kill)]; }));
    if (an === "avail") localTbl = '<p>U = ' + esc(fmtSet(r.universe)) + "</p>" + U.table(["block", "e_gen", "e_kill"], B.map(function (b, k) { return [b.name, fmtSet(r.local[k].gen), fmtSet(r.local[k].kill)]; }));
    if (an === "vbusy") localTbl = '<p>U = ' + esc(fmtSet(r.universe)) + "</p>" + U.table(["block", "use (anticipated)", "kill"], B.map(function (b, k) { return [b.name, fmtSet(r.local[k].use), fmtSet(r.local[k].kill)]; }));
    if (an === "const") localTbl = '<p class="w-note">⊤ = UNDEF, ⊥ = NAC. Entry values: ' + (a["data-entry"] === "nac" ? "NAC" : "UNDEF") + ".</p>";
    function fmtV(v) {
      if (an === "const") return r.vars.map(function (x) { return x + "=" + (v[x] === "UNDEF" ? "⊤" : v[x] === "NAC" ? "⊥" : v[x]); }).join(" ");
      return fmtSet(v);
    }
    var fin = U.table(["block", "IN", "OUT"], B.map(function (b, k) { return [b.name, esc(fmtV(r.IN[k])), esc(fmtV(r.OUT[k]))]; }));
    var iterHead = ["pass"]; B.forEach(function (b) { iterHead.push("IN[" + b.name + "]", "OUT[" + b.name + "]"); });
    var iter = U.table(iterHead, r.passes.map(function (p, i) { var row = [i + 1]; p.forEach(function (x) { row.push(esc(x.IN), esc(x.OUT)); }); return row; }));
    var pts = "";
    if (r.points) {
      var rows = [];
      B.forEach(function (b, k) {
        r.points[k].forEach(function (p) {
          if (an === "const") rows.push([b.name, mono(p.stmt), esc(fmtV(p.after))]);
          else if (an === "reach") rows.push([b.name, (p.label ? p.label + ": " : "") + mono(p.stmt), fmtSet(p.before)]);
          else if (an === "avail") rows.push([b.name, mono(p.stmt) + (p.redundant ? ' <span class="ok">redundant</span>' : ""), fmtSet(p.before)]);
          else rows.push([b.name, mono(p.stmt), fmtSet(p.before), fmtSet(p.after)]);
        });
      });
      var head = an === "const" ? ["block", "statement", "values after"] : an === "live" ? ["block", "statement", "live before", "live after"] : ["block", "statement", an === "reach" ? "reaching before" : "available before"];
      pts = U.table(head, rows);
    }
    var sub = an === "const" ? null : B.map(function (b, k) { return (an === "live" || an === "vbusy" ? "OUT " : "IN ") + fmtSet(an === "live" || an === "vbusy" ? r.OUT[k] : r.IN[k]); });
    B.forEach(function (b, k) { b.lines = lines[k]; });
    var T = [["final", "IN / OUT", localTbl + fin], ["iter", "Iterations", iter], ["cfg", "Flow graph", cfgGraph(B, { sub: sub })]];
    if (pts) T.splice(1, 0, ["pts", "Per statement", pts]);
    return h + tabs(T);
  }
  D.register("dfa-calc", function (host) {
    ui(host, "Data-flow analysis", {
      controls: [{ attr: "data-analysis", label: "analysis", def: "live", options: [["live", "liveness"], ["reach", "reaching definitions"], ["avail", "available expressions"], ["vbusy", "very busy expressions"], ["const", "constant propagation"]] }],
      inputs: [{ attr: "data-live-out", label: "live at exit", size: 10 }],
      render: renderDfa
    });
  });
  D.validate["dfa-calc"] = function (text, a) {
    try { dataflow(text, a["data-analysis"] || "live", { liveOut: words(a["data-live-out"]) }); return []; } catch (x) { return [x.message]; }
  };

  /* ---------------- reg-calc ---------------- */
  function renderReg(text, a) {
    if ((a["data-mode"] || "code") === "tree") {
      var src = cleanLines(text).join(" ");
      var mach = a["data-machine"] || "regs", r = suTree(src, mach);
      return kv([["registers needed (Sethi–Ullman)", r.registers], ["machine model", mach === "mem" ? "right operand may be in memory (right leaf = 0)" : "load/store: every leaf needs a register"]]) +
        D.treeSVG(r.tree, { title: "Sethi–Ullman labels", extraH: 14 }) +
        '<p class="w-note">Label of a node = max(l₁, l₂) if they differ, l₁ + 1 if equal. Evaluate the child with the larger label first.</p>';
    }
    var c = regNeedCode(text, words(a["data-live-out"]));
    var rows = c.rows.map(function (x) {
      return [esc(x.block), mono(x.stmt), fmtSet(x.live), x.need === c.registers ? '<b class="hl">' + x.need + "</b>" : x.need];
    });
    return kv([["minimum registers (no spill)", c.registers], ["first reached at", c.at]]) +
      U.table(["block", "statement", "live after", "registers in use"], rows) +
      '<p class="w-note">“Registers in use” at a statement = max(|live before|, |live after ∪ {target}|): a result needs a register even if it is dead.</p>';
  }
  D.register("reg-calc", function (host) {
    ui(host, "Register need calculator", {
      controls: [{ attr: "data-mode", label: "mode", def: "code", options: [["code", "code (liveness)"], ["tree", "expression tree (Sethi–Ullman)"]] },
        { attr: "data-machine", label: "machine", def: "regs", options: [["regs", "load/store (all leaves 1)"], ["mem", "memory operand (right leaf 0)"]] }],
      inputs: [{ attr: "data-live-out", label: "live at exit", size: 8 }],
      render: renderReg
    });
  });
  D.validate["reg-calc"] = function (text, a) {
    try {
      if ((a["data-mode"] || "code") === "tree") suTree(cleanLines(text).join(" "), a["data-machine"]);
      else regNeedCode(text, words(a["data-live-out"]));
      if (a["data-machine"] && ["regs", "mem"].indexOf(a["data-machine"]) < 0) return ["data-machine must be regs or mem"];
      return [];
    } catch (x) { return [x.message]; }
  };
})();
