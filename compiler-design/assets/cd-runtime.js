/* =====================================================================
   GATE CSE · Compiler Design — runtime-environment engine
   ---------------------------------------------------------------------
   A small interpreter for a C-like mini language, used to show
     · static (lexical) vs dynamic scoping
     · parameter passing: value, reference, value-result, name
     · activation records (control link, access link) and activation trees
   Widgets:
     .scope-sim   data-scope="static|dynamic|both"  data-pass="value|reference|value-result|name|all"
     .act-tree    data-call="fib(4)"   (expression evaluated after globals; else main())
   Engine API: CD.eng.rt (see the bottom of this file).
   ===================================================================== */
(function () {
  "use strict";
  var D = window.CD, U = D.util;

  var TYPES = { int: 1, void: 1, float: 1, double: 1, char: 1, long: 1, short: 1, unsigned: 1, signed: 1, static: 1, const: 1, auto: 1, register: 1, extern: 1, bool: 1 };
  var MODEWORDS = { ref: "reference", name: "name", valres: "value-result", val: "value", value: "value", byref: "reference", byname: "name" };
  var PASSES = ["value", "reference", "value-result", "name"];

  function RtError(msg, line) { var e = new Error(msg + (line ? " (line " + line + ")" : "")); e.rt = true; return e; }

  /* ================================================================
     LEXER
     ================================================================ */
  var OPS = ["<<=", ">>=", "++", "--", "+=", "-=", "*=", "/=", "%=", "==", "!=", "<=", ">=", "&&", "||", "<<", ">>", "->",
    "+", "-", "*", "/", "%", "=", "<", ">", "!", "&", "|", "^", "~", "(", ")", "{", "}", "[", "]", ";", ",", "?", ":", "."];
  function lex(src) {
    var t = [], i = 0, line = 1, n = src.length;
    while (i < n) {
      var c = src[i];
      if (c === "\n") { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
      if (c === "/" && src[i + 1] === "*") {
        var e = src.indexOf("*/", i + 2); if (e < 0) throw RtError("unterminated comment", line);
        line += (src.slice(i, e).match(/\n/g) || []).length; i = e + 2; continue;
      }
      if (c === "#" ) { while (i < n && src[i] !== "\n") i++; continue; }   // preprocessor lines ignored
      if (/[0-9]/.test(c)) {
        var m = /^(0x[0-9a-fA-F]+|\d+(\.\d+)?)/.exec(src.slice(i));
        t.push({ t: "num", v: m[1].indexOf("x") > 0 || m[1].indexOf("X") > 0 ? parseInt(m[1], 16) : Math.trunc(parseFloat(m[1])), line: line }); i += m[1].length; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var w = /^[A-Za-z_]\w*/.exec(src.slice(i))[0];
        t.push({ t: "id", v: w, line: line }); i += w.length; continue;
      }
      if (c === '"') {
        var j = i + 1, s = "";
        while (j < n && src[j] !== '"') {
          if (src[j] === "\\") { var x = src[j + 1]; s += x === "n" ? "\n" : x === "t" ? "\t" : x; j += 2; }
          else { if (src[j] === "\n") throw RtError("unterminated string", line); s += src[j++]; }
        }
        if (j >= n) throw RtError("unterminated string", line);
        t.push({ t: "str", v: s, line: line }); i = j + 1; continue;
      }
      if (c === "'") {
        var ch = src[i + 1], len = 3;
        if (ch === "\\") { ch = { n: "\n", t: "\t", "0": "\0" }[src[i + 2]] || src[i + 2]; len = 4; }
        if (src[i + len - 1] !== "'") throw RtError("bad character constant", line);
        t.push({ t: "num", v: ch.charCodeAt(0), line: line }); i += len; continue;
      }
      var op = null;
      for (var k = 0; k < OPS.length; k++) if (src.substr(i, OPS[k].length) === OPS[k]) { op = OPS[k]; break; }
      if (!op) throw RtError("unexpected character '" + c + "'", line);
      t.push({ t: "op", v: op, line: line }); i += op.length;
    }
    t.push({ t: "eof", v: "end of program", line: line });
    return t;
  }

  /* ================================================================
     PARSER → AST
     statements: decl, func, expr, if, while, for, do, block, return, break, continue, empty
     expressions: num, str, id, idx, call, un, bin, assign, inc
     ================================================================ */
  function parse(src) {
    var T = lex(src), p = 0;
    function peek(k) { return T[p + (k || 0)]; }
    function is(v, k) { var x = T[p + (k || 0)]; return x && (x.t === "op" || x.t === "id") && x.v === v; }
    function eat(v) {
      var x = T[p];
      if (v != null && !((x.t === "op" || x.t === "id") && x.v === v)) throw RtError("expected '" + v + "' but found '" + x.v + "'", x.line);
      p++; return x;
    }
    function ident() { var x = T[p]; if (x.t !== "id") throw RtError("expected a name but found '" + x.v + "'", x.line); p++; return x.v; }
    function isType(x) { return x && x.t === "id" && TYPES[x.v]; }

    function program() {
      var items = [];
      while (peek().t !== "eof") items.push(statement(true));
      return { body: items };
    }
    function matchParen(q) { // index of ')' matching '(' at q
      var d = 0;
      for (var i = q; i < T.length; i++) {
        if (T[i].t === "op" && T[i].v === "(") d++;
        else if (T[i].t === "op" && T[i].v === ")") { d--; if (!d) return i; }
      }
      return -1;
    }
    function statement() {
      var x = peek(), line = x.line;
      if (x.t === "op" && x.v === "{") return block();
      if (x.t === "op" && x.v === ";") { p++; return { k: "empty", line: line }; }
      if (x.t === "id") {
        switch (x.v) {
          case "if": {
            p++; eat("("); var c = expr(); eat(")"); var th = statement(), el = null;
            if (is("else")) { p++; el = statement(); }
            return { k: "if", c: c, th: th, el: el, line: line };
          }
          case "while": { p++; eat("("); var wc = expr(); eat(")"); return { k: "while", c: wc, body: statement(), line: line }; }
          case "do": {
            p++; var db = statement(); eat("while"); eat("("); var dc = expr(); eat(")"); eat(";");
            return { k: "do", c: dc, body: db, line: line };
          }
          case "for": {
            p++; eat("(");
            var init = null;
            if (is(";")) p++;
            else if (isType(peek())) init = declaration();
            else { init = { k: "expr", e: expr(), line: line }; eat(";"); }
            var fc = is(";") ? null : expr(); eat(";");
            var st = is(")") ? null : expr(); eat(")");
            return { k: "for", init: init, c: fc, step: st, body: statement(), line: line };
          }
          case "return": { p++; var re = is(";") ? null : expr(); eat(";"); return { k: "return", e: re, line: line }; }
          case "break": p++; eat(";"); return { k: "break", line: line };
          case "continue": p++; eat(";"); return { k: "continue", line: line };
        }
        // function definition?  [types] name ( … ) {
        var q = p;
        while (isType(T[q]) || (T[q].t === "op" && T[q].v === "*")) q++;
        if (T[q].t === "id" && T[q + 1] && T[q + 1].t === "op" && T[q + 1].v === "(") {
          var close = matchParen(q + 1);
          if (close > 0 && T[close + 1] && T[close + 1].t === "op" && T[close + 1].v === "{") { p = q; return funcdef(); }
        }
        if (isType(x)) return declaration();
      }
      var e = expr(); eat(";");
      return { k: "expr", e: e, line: line };
    }
    function block() {
      var line = eat("{").line, body = [];
      while (!is("}")) { if (peek().t === "eof") throw RtError("missing '}'", line); body.push(statement()); }
      eat("}");
      return { k: "block", body: body, line: line };
    }
    function funcdef() {
      var line = peek().line, name = ident(); eat("(");
      var params = [];
      if (is("void") && is(")", 1)) p++;
      while (!is(")")) {
        var words = [], amp = false, arr = false;
        while (!is(",") && !is(")") && !is("[")) {
          var w = eat();
          if (w.t === "op" && w.v === "&") amp = true;
          else if (w.t === "id") words.push(w.v);
          else if (!(w.t === "op" && w.v === "*")) throw RtError("bad parameter near '" + w.v + "'", w.line);
        }
        if (is("[")) { eat("["); if (!is("]")) expr(); eat("]"); arr = true; }
        if (!words.length) throw RtError("parameter without a name", line);
        var pname = words[words.length - 1], mode = amp ? "reference" : null;
        words.slice(0, -1).forEach(function (w) { if (MODEWORDS[w]) mode = MODEWORDS[w]; });
        params.push({ name: pname, mode: mode, arr: arr });
        if (is(",")) p++;
      }
      eat(")");
      var body = block();
      return { k: "func", name: name, params: params, body: body, line: line };
    }
    function declaration() {
      var line = peek().line;
      while (isType(peek())) p++;
      var decls = [];
      do {
        while (is("*")) p++;
        var name = ident(), size = null, init = null, list = null;
        if (is("[")) { eat("["); size = is("]") ? null : expr(); eat("]"); if (size == null) size = { k: "num", v: -1 }; }
        if (is("=")) {
          p++;
          if (is("{")) {
            p++; list = [];
            while (!is("}")) { list.push(expr()); if (is(",")) p++; }
            eat("}");
          } else init = expr();
        }
        decls.push({ name: name, size: size, init: init, list: list });
      } while (is(",") && (p++, true));
      eat(";");
      return { k: "decl", decls: decls, line: line };
    }

    // ---- expressions (precedence climbing)
    var BIN = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", ">", "<=", ">="], ["<<", ">>"], ["+", "-"], ["*", "/", "%"]];
    function expr() { return assign(); }
    function assign() {
      var l = ternary(), x = peek();
      if (x.t === "op" && /^([+\-*\/%]?=|<<=|>>=)$/.test(x.v) && x.v !== "==") {
        if (l.k !== "id" && l.k !== "idx") throw RtError("left side of '" + x.v + "' is not assignable", x.line);
        p++;
        return { k: "assign", op: x.v, t: l, e: assign(), line: x.line };
      }
      return l;
    }
    function ternary() {
      var c = bin(0);
      if (is("?")) { var line = eat("?").line; var a = assign(); eat(":"); var b = ternary(); return { k: "cond", c: c, a: a, b: b, line: line }; }
      return c;
    }
    function bin(level) {
      if (level >= BIN.length) return unary();
      var l = bin(level + 1);
      while (peek().t === "op" && BIN[level].indexOf(peek().v) >= 0) {
        var op = eat(), r = bin(level + 1);
        l = { k: "bin", op: op.v, l: l, r: r, line: op.line };
      }
      return l;
    }
    function unary() {
      var x = peek();
      if (x.t === "op" && (x.v === "-" || x.v === "!" || x.v === "+" || x.v === "~")) { p++; return { k: "un", op: x.v, e: unary(), line: x.line }; }
      if (x.t === "op" && (x.v === "++" || x.v === "--")) {
        p++; var t = unary();
        if (t.k !== "id" && t.k !== "idx") throw RtError(x.v + " needs a variable", x.line);
        return { k: "inc", op: x.v, prefix: true, t: t, line: x.line };
      }
      return postfix();
    }
    function postfix() {
      var e = primary();
      for (;;) {
        var x = peek();
        if (x.t === "op" && x.v === "[") {
          if (e.k !== "id") throw RtError("only one-dimensional arrays named directly are supported", x.line);
          p++; var i = expr(); eat("]"); e = { k: "idx", a: e, i: i, line: x.line };
        } else if (x.t === "op" && (x.v === "++" || x.v === "--")) {
          if (e.k !== "id" && e.k !== "idx") throw RtError(x.v + " needs a variable", x.line);
          p++; e = { k: "inc", op: x.v, prefix: false, t: e, line: x.line };
        } else return e;
      }
    }
    function primary() {
      var x = eat();
      if (x.t === "num") return { k: "num", v: x.v, line: x.line };
      if (x.t === "str") return { k: "str", v: x.v, line: x.line };
      if (x.t === "op" && x.v === "(") { var e = expr(); eat(")"); return e; }
      if (x.t === "id") {
        if (is("(")) {
          p++; var args = [];
          while (!is(")")) { args.push(assign()); if (is(",")) p++; else if (!is(")")) throw RtError("expected ',' or ')' in call to " + x.v, peek().line); }
          eat(")");
          return { k: "call", name: x.v, args: args, line: x.line };
        }
        return { k: "id", name: x.v, line: x.line };
      }
      throw RtError("unexpected '" + x.v + "'", x.line);
    }
    return program();
  }

  /* expression → source text (for traces and by-name thunks) */
  function show(e) {
    switch (e.k) {
      case "num": return String(e.v);
      case "str": return JSON.stringify(e.v);
      case "id": return e.name;
      case "idx": return show(e.a) + "[" + show(e.i) + "]";
      case "call": return e.name + "(" + e.args.map(show).join(", ") + ")";
      case "un": return e.op + wrap(e.e);
      case "bin": return wrap(e.l) + " " + e.op + " " + wrap(e.r);
      case "assign": return show(e.t) + " " + e.op + " " + show(e.e);
      case "inc": return e.prefix ? e.op + show(e.t) : show(e.t) + e.op;
      case "cond": return wrap(e.c) + " ? " + show(e.a) + " : " + show(e.b);
    }
    return "?";
  }
  function wrap(e) { return e.k === "bin" || e.k === "assign" || e.k === "cond" ? "(" + show(e) + ")" : show(e); }

  /* ================================================================
     INTERPRETER
     binding kinds: cell {cell:{v}} · arr {cells:[{v}]} · name {expr, env} · func {def, env}
     env  = { vars, parent, frame }      frame = activation record
     ================================================================ */
  function run(src, opt) {
    opt = opt || {};
    var ast = typeof src === "string" ? parse(src) : src;
    var scope = opt.scope === "dynamic" ? "dynamic" : "static";
    var pass = opt.pass || "value";
    if (PASSES.indexOf(pass) < 0) throw RtError("unknown passing mode " + pass);
    var maxSteps = opt.maxSteps || 200000, maxDepthAllowed = opt.maxDepth || 1000;
    var steps = 0, fid = 0, out = [], text = "", events = [], stack = [], maxDepth = 0, calls = 0;
    var G = { id: 0, name: "(global)", depth: 0, callerEnv: null, decls: [], access: null };
    var genv = { vars: Object.create(null), parent: null, frame: G };

    function tick(line) { if (++steps > maxSteps) throw RtError("step limit of " + maxSteps + " exceeded (infinite loop?)", line); }
    function declare(env, name, b, extra) {
      env.vars[name] = b;
      var rec = { name: name, b: b };
      if (extra) for (var k in extra) rec[k] = extra[k];
      env.frame.decls.push(rec);
    }
    function lookup(name, env) {
      var e = env;
      if (scope === "static") {
        for (; e; e = e.parent) if (name in e.vars) return e.vars[name];
        return null;
      }
      while (e) {
        if (name in e.vars) return e.vars[name];
        e = (e.parent && e.parent.frame === e.frame) ? e.parent : e.frame.callerEnv;
      }
      return null;
    }
    function need(name, env, line) {
      var b = lookup(name, env);
      if (!b) throw RtError("'" + name + "' is not declared" + (scope === "dynamic" ? " in any active activation" : " in an enclosing scope"), line);
      return b;
    }
    function num(v, line, what) {
      if (typeof v !== "number") throw RtError((what || "a function") + " returned no value but the value is used", line);
      return v;
    }
    function cellOf(e, env) { // lvalue → cell
      if (e.k === "id") {
        var b = need(e.name, env, e.line);
        if (b.kind === "cell") return b.cell;
        if (b.kind === "name") {
          if (b.expr.k !== "id" && b.expr.k !== "idx") throw RtError("cannot assign to by-name parameter " + e.name + ": its argument '" + show(b.expr) + "' is not a variable", e.line);
          return cellOf(b.expr, b.env);
        }
        throw RtError("'" + e.name + "' is " + (b.kind === "arr" ? "an array" : "a function") + ", not a variable", e.line);
      }
      if (e.k === "idx") {
        var cells = arrOf(e.a, env), i = num(ev(e.i, env), e.line);
        if (i < 0 || i >= cells.length) throw RtError("index " + i + " out of bounds for " + show(e.a) + "[" + cells.length + "]", e.line);
        return cells[i];
      }
      throw RtError("'" + show(e) + "' is not assignable", e.line);
    }
    function arrOf(e, env) {
      if (e.k !== "id") throw RtError("'" + show(e) + "' is not an array", e.line);
      var b = need(e.name, env, e.line);
      if (b.kind === "arr") return b.cells;
      if (b.kind === "name") return arrOf(b.expr, b.env);
      throw RtError("'" + e.name + "' is not an array", e.line);
    }
    function isLvalue(e, env) {
      if (e.k === "idx") return true;
      if (e.k !== "id") return false;
      var b = lookup(e.name, env);
      return !!b && (b.kind === "cell" || (b.kind === "name" && isLvalue(b.expr, b.env)));
    }
    function arrayArg(e, env) { // returns cells if e names an array, else null
      if (e.k !== "id") return null;
      var b = lookup(e.name, env);
      if (!b) return null;
      if (b.kind === "arr") return b.cells;
      if (b.kind === "name") return arrayArg(b.expr, b.env);
      return null;
    }

    function ev(e, env) {
      tick(e.line);
      switch (e.k) {
        case "num": return e.v;
        case "str": return e.v;
        case "id": {
          var b = need(e.name, env, e.line);
          if (b.kind === "cell") return b.cell.v;
          if (b.kind === "name") return ev(b.expr, b.env);
          throw RtError("'" + e.name + "' is " + (b.kind === "arr" ? "an array" : "a function") + "; it cannot be used as a value", e.line);
        }
        case "idx": return cellOf(e, env).v;
        case "un": {
          var v = num(ev(e.e, env), e.line);
          return e.op === "-" ? -v : e.op === "!" ? (v ? 0 : 1) : e.op === "~" ? ~v : v;
        }
        case "cond": return num(ev(e.c, env), e.line) ? ev(e.a, env) : ev(e.b, env);
        case "bin": {
          if (e.op === "&&") return num(ev(e.l, env), e.line) ? (num(ev(e.r, env), e.line) ? 1 : 0) : 0;
          if (e.op === "||") return num(ev(e.l, env), e.line) ? 1 : (num(ev(e.r, env), e.line) ? 1 : 0);
          var a = num(ev(e.l, env), e.line), c = num(ev(e.r, env), e.line);
          return arith(e.op, a, c, e.line);
        }
        case "assign": {
          var cell = cellOf(e.t, env), val = num(ev(e.e, env), e.line);
          cell.v = e.op === "=" ? val : arith(e.op.slice(0, -1), cell.v, val, e.line);
          return cell.v;
        }
        case "inc": {
          var c2 = cellOf(e.t, env), old = c2.v;
          c2.v = old + (e.op === "++" ? 1 : -1);
          return e.prefix ? c2.v : old;
        }
        case "call": return call(e, env);
      }
      throw RtError("cannot evaluate " + e.k, e.line);
    }
    function arith(op, a, b, line) {
      switch (op) {
        case "+": return a + b; case "-": return a - b; case "*": return a * b;
        case "/": if (b === 0) throw RtError("division by zero", line); return Math.trunc(a / b);
        case "%": if (b === 0) throw RtError("modulo by zero", line); return a % b;
        case "<": return a < b ? 1 : 0; case ">": return a > b ? 1 : 0;
        case "<=": return a <= b ? 1 : 0; case ">=": return a >= b ? 1 : 0;
        case "==": return a === b ? 1 : 0; case "!=": return a !== b ? 1 : 0;
        case "&": return a & b; case "|": return a | b; case "^": return a ^ b;
        case "<<": return a << b; case ">>": return a >> b;
      }
      throw RtError("unknown operator " + op, line);
    }
    function emit(vals, raw) {
      var top = stack.length ? stack[stack.length - 1] : G;
      vals.forEach(function (v) { out.push(v); });
      text += raw;
      events.push({ type: "print", value: vals.join(" "), frame: top.id, depth: stack.length });
    }
    function builtin(e, env) {
      if (e.name === "print" || e.name === "println" || e.name === "write" || e.name === "writeln") {
        var vals = e.args.map(function (a) { var v = ev(a, env); return typeof v === "number" ? String(v) : v; });
        emit(vals, vals.join(" ") + "\n");
        return 0;
      }
      // printf
      if (!e.args.length || e.args[0].k !== "str") throw RtError("printf needs a format string", e.line);
      var fmt = e.args[0].v, k = 1, s = fmt.replace(/%(-?\d*)([diucxs%])/g, function (m, w, c) {
        if (c === "%") return "%";
        if (k >= e.args.length) throw RtError("printf: missing argument for " + m, e.line);
        var v = ev(e.args[k++], env);
        if (c === "c") return String.fromCharCode(v);
        if (c === "x") return (v >>> 0).toString(16);
        return String(v);
      });
      var trimmed = s.replace(/\s+$/, "");
      if (trimmed.trim() !== "") emit([trimmed.trim()], s); else text += s;
      return 0;
    }

    function snapshot(frame) {
      return frame.decls.map(function (d) {
        var b = d.b, v;
        if (b.kind === "cell") v = String(b.cell.v);
        else if (b.kind === "arr") v = "[" + b.cells.map(function (c) { return c.v; }).join(", ") + "]";
        else if (b.kind === "name") { v = "thunk(" + show(b.expr) + ")"; }
        else v = "function";
        return { name: d.name, role: d.role || "local", mode: d.mode || "", val: v };
      }).filter(function (r) { return r.val !== "function"; });
    }

    function call(e, env) {
      var fb = lookup(e.name, env);
      if (!fb && /^(print|println|printf|write|writeln)$/.test(e.name)) return builtin(e, env);
      if (!fb) throw RtError("function '" + e.name + "' is not declared", e.line);
      if (fb.kind !== "func") throw RtError("'" + e.name + "' is not a function", e.line);
      var def = fb.def, cenv = fb.env;
      if (def.params.length !== e.args.length) throw RtError(e.name + " expects " + def.params.length + " argument(s), got " + e.args.length, e.line);
      var caller = stack.length ? stack[stack.length - 1] : G;
      var frame = { id: ++fid, name: e.name, depth: stack.length + 1, callerEnv: env, decls: [], caller: caller, access: cenv.frame, line: e.line };
      var fenv = { vars: Object.create(null), parent: cenv, frame: frame };
      var copyBack = [], argShow = [];
      // evaluate actuals in the caller's environment (left to right)
      var binds = def.params.map(function (prm, i) {
        var a = e.args[i], mode = prm.mode || pass, arr = arrayArg(a, env);
        if (arr) { argShow.push(show(a)); return { prm: prm, mode: mode, b: { kind: "arr", cells: arr } }; }
        if (mode === "name") { argShow.push(show(a)); return { prm: prm, mode: mode, b: { kind: "name", expr: a, env: env } }; }
        if (mode === "reference") {
          var c = isLvalue(a, env) ? cellOf(a, env) : { v: num(ev(a, env), e.line, show(a)) };
          argShow.push(String(c.v));
          return { prm: prm, mode: mode, b: { kind: "cell", cell: c } };
        }
        if (mode === "value-result") {
          var addr = isLvalue(a, env) ? cellOf(a, env) : null;
          var nc = { v: addr ? addr.v : num(ev(a, env), e.line, show(a)) };
          if (addr) copyBack.push({ cell: nc, addr: addr, name: prm.name, arg: show(a) });
          argShow.push(String(nc.v));
          return { prm: prm, mode: mode, b: { kind: "cell", cell: nc } };
        }
        var v = num(ev(a, env), e.line, show(a));
        argShow.push(String(v));
        return { prm: prm, mode: mode, b: { kind: "cell", cell: { v: v } } };
      });
      binds.forEach(function (x) { declare(fenv, x.prm.name, x.b, { role: "param", mode: x.mode }); });
      stack.push(frame); calls++;
      if (stack.length > maxDepth) maxDepth = stack.length;
      if (stack.length > maxDepthAllowed) throw RtError("recursion deeper than " + maxDepthAllowed + " activations", e.line);
      var ev0 = { type: "call", id: frame.id, name: e.name, args: argShow, label: e.name + "(" + argShow.join(", ") + ")", depth: frame.depth,
        caller: caller.id, callerName: caller.name, access: frame.access.id, accessName: frame.access.name, line: e.line };
      events.push(ev0);
      var ret;
      hoist(def.body.body, fenv);
      var sig = execList(def.body.body, fenv);
      if (sig && sig.t === "return") ret = sig.v;
      var arEnd = snapshot(frame);
      copyBack.forEach(function (cb) { cb.addr.v = cb.cell.v; });
      stack.pop();
      events.push({ type: "return", id: frame.id, name: e.name, value: ret, depth: frame.depth, ar: arEnd,
        copied: copyBack.map(function (cb) { return cb.arg + " ← " + cb.name + " = " + cb.cell.v; }) });
      return ret;
    }
    function hoist(list, env) {
      list.forEach(function (s) { if (s.k === "func") declare(env, s.name, { kind: "func", def: s, env: env }, { role: "func" }); });
    }
    function execList(list, env) {
      for (var i = 0; i < list.length; i++) { var s = exec(list[i], env); if (s) return s; }
      return null;
    }
    function exec(s, env) {
      tick(s.line);
      switch (s.k) {
        case "empty": case "func": return null;
        case "expr": ev(s.e, env); return null;
        case "decl":
          s.decls.forEach(function (d) {
            if (d.size) {
              var n = num(ev(d.size, env), s.line);
              if (n < 0) n = d.list ? d.list.length : 0;
              if (d.list && d.list.length > n) throw RtError("too many initialisers for " + d.name, s.line);
              var cells = [];
              for (var i = 0; i < n; i++) cells.push({ v: d.list && i < d.list.length ? num(ev(d.list[i], env), s.line) : 0 });
              declare(env, d.name, { kind: "arr", cells: cells });
            } else {
              var v = d.init ? num(ev(d.init, env), s.line) : 0;
              declare(env, d.name, { kind: "cell", cell: { v: v } });
            }
          });
          return null;
        case "block": {
          var benv = { vars: Object.create(null), parent: env, frame: env.frame };
          hoist(s.body, benv);
          return execList(s.body, benv);
        }
        case "if":
          if (num(ev(s.c, env), s.line)) return exec(s.th, env);
          return s.el ? exec(s.el, env) : null;
        case "while":
          while (num(ev(s.c, env), s.line)) {
            var r = exec(s.body, env);
            if (r) { if (r.t === "break") break; if (r.t === "return") return r; }
          }
          return null;
        case "do":
          do {
            var r2 = exec(s.body, env);
            if (r2) { if (r2.t === "break") break; if (r2.t === "return") return r2; }
          } while (num(ev(s.c, env), s.line));
          return null;
        case "for": {
          var fenv = { vars: Object.create(null), parent: env, frame: env.frame };
          if (s.init) exec(s.init, fenv);
          while (!s.c || num(ev(s.c, fenv), s.line)) {
            var r3 = exec(s.body, fenv);
            if (r3) { if (r3.t === "break") break; if (r3.t === "return") return r3; }
            if (s.step) ev(s.step, fenv);
          }
          return null;
        }
        case "return": return { t: "return", v: s.e ? ev(s.e, env) : undefined };
        case "break": return { t: "break" };
        case "continue": return { t: "continue" };
      }
      throw RtError("unknown statement " + s.k, s.line);
    }

    var result = { scope: scope, pass: pass, out: out, events: events, error: null, ret: undefined };
    try {
      hoist(ast.body, genv);
      var hasMain = ast.body.some(function (s) { return s.k === "func" && s.name === "main"; });
      ast.body.forEach(function (s) {
        if (s.k === "func") return;
        if (hasMain && s.k !== "decl") throw RtError("statements outside functions are not allowed when main() exists", s.line);
        var sig = exec(s, genv);
        if (sig && sig.t === "return") throw RtError("return outside a function", s.line);
      });
      result.globalsAfterInit = snapshot(G);
      if (opt.call) {
        var ce = parse("__r = " + opt.call + ";").body[0];
        if (!ce || ce.k !== "expr") throw RtError("bad call expression " + opt.call);
        result.ret = ev(ce.e.e, genv);
      } else if (hasMain) {
        result.ret = call({ k: "call", name: "main", args: [], line: 0 }, genv);
      }
    } catch (err) {
      if (err instanceof RangeError) err = RtError("JavaScript stack overflow: recursion too deep");
      if (!err.rt) throw err;
      result.error = err.message;
    }
    result.text = text;
    result.globals = snapshot(G);
    result.steps = steps;
    result.calls = calls;
    result.maxDepth = maxDepth;
    return result;
  }

  /* run every requested combination */
  function runMatrix(src, scopes, passes) {
    var ast = parse(src), rows = [];
    passes.forEach(function (ps) {
      rows.push({ pass: ps, cells: scopes.map(function (sc) { return run(ast, { scope: sc, pass: ps }); }) });
    });
    return { scopes: scopes, passes: passes, rows: rows };
  }

  /* activation tree from a run's events */
  function activationTree(src, callExpr, opt) {
    opt = opt || {};
    var r = run(src, { scope: opt.scope, pass: opt.pass, call: callExpr || null, maxSteps: opt.maxSteps, maxDepth: opt.maxDepth });
    var byId = {}, roots = [], frames = [], live = [];
    r.events.forEach(function (ev) {
      if (ev.type === "call") {
        var n = { id: ev.id, label: ev.label, kids: [], name: ev.name, ret: undefined, prints: [] };
        byId[ev.id] = n;
        if (byId[ev.caller]) byId[ev.caller].kids.push(n); else roots.push(n);
        live.push(ev.label);
        frames.push({ kind: "call", label: ev.label, stack: live.slice() });
      } else if (ev.type === "return") {
        if (byId[ev.id]) byId[ev.id].ret = ev.value;
        frames.push({ kind: "return", label: live[live.length - 1] + " returns" + (ev.value === undefined ? "" : " " + ev.value), stack: live.slice() });
        live.pop();
      } else if (ev.type === "print") {
        if (byId[ev.frame]) byId[ev.frame].prints.push(ev.value);
        frames.push({ kind: "print", label: "print " + ev.value, stack: live.slice() });
      }
    });
    var leaves = 0, nodes = 0;
    (function walk(list) { list.forEach(function (n) { nodes++; if (!n.kids.length) leaves++; walk(n.kids); }); })(roots);
    var root = roots.length === 1 ? roots[0] : { label: callExpr || "program", kids: roots, virtual: true };
    var mainCounted = !callExpr && roots.length === 1 && roots[0].name === "main";
    return { root: root, roots: roots, calls: r.calls, maxDepth: r.maxDepth, leaves: leaves, out: r.out, text: r.text, ret: r.ret, error: r.error,
      frames: frames, mainCounted: mainCounted, run: r };
  }

  D.eng.rt = { lex: lex, parse: parse, run: run, runMatrix: runMatrix, activationTree: activationTree, show: show, PASSES: PASSES };

  /* ================================================================
     WIDGETS
     ================================================================ */
  var esc = U.esc;
  function scopesOf(a) { a = a || "both"; return a === "both" ? ["static", "dynamic"] : [a]; }
  function passesOf(a) { a = a || "value"; return a === "all" ? PASSES.slice() : [a]; }
  function outStr(r) { return r.out.length ? r.out.join(" ") : "(no output)"; }

  function traceTable(r) {
    var rows = r.events.map(function (ev, i) {
      var ind = new Array(Math.max(0, ev.depth - 1) * 2 + 1).join("&nbsp;");
      if (ev.type === "call")
        return "<tr><td>" + (i + 1) + '</td><td class="stk">' + ind + "→ <b>" + esc(ev.label) + "</b></td><td>" + ev.depth + "</td><td>" + esc(ev.callerName) +
          "</td><td>" + esc(ev.accessName) + "</td><td class=\"act\"></td></tr>";
      if (ev.type === "return")
        return "<tr><td>" + (i + 1) + '</td><td class="stk">' + ind + "← return " + esc(ev.name) + (ev.value === undefined ? "" : " = " + esc(ev.value)) + "</td><td>" + ev.depth +
          '</td><td></td><td></td><td class="act">' + esc(ev.ar.map(function (x) { return (x.mode === "reference" ? "&" : x.mode === "name" ? "⇒" : "") + x.name + " = " + x.val; }).join(", ")) +
          (ev.copied.length ? "<br><i>copy back: " + esc(ev.copied.join("; ")) + "</i>" : "") + "</td></tr>";
      return "<tr><td>" + (i + 1) + '</td><td class="stk">' + ind + 'print <span class="hl">' + esc(ev.value) + "</span></td><td>" + ev.depth + "</td><td></td><td></td><td></td></tr>";
    }).join("");
    return '<div class="w-scroll"><table class="trace"><thead><tr><th>#</th><th>event</th><th>depth</th><th>control link (caller)</th><th>access link</th><th>AR at return</th></tr></thead><tbody>' +
      rows + "</tbody></table></div>";
  }
  function globalsLine(r) {
    var g = r.globals.filter(function (x) { return x.role !== "func"; });
    return g.length ? '<div class="kv-row">' + g.map(function (x) { return "<span>" + esc(x.name) + " = <b>" + esc(x.val) + "</b></span>"; }).join("") + "</div>" : "";
  }

  function setupScope(host) {
    var src = host.textContent.replace(/^\n+|\s+$/g, "");
    var sc0 = host.getAttribute("data-scope") || "both", ps0 = host.getAttribute("data-pass") || "value";
    var body = U.shell(host, "Scope & parameter-passing simulator");
    var rowsN = Math.min(22, Math.max(6, src.split("\n").length + 1));
    body.innerHTML = '<textarea rows="' + rowsN + '" spellcheck="false" aria-label="Program">' + esc(src) + "</textarea>" +
      '<div class="w-row">' + U.field("Scope ", U.select("rt-scope", [["both", "static and dynamic"], ["static", "static (lexical)"], ["dynamic", "dynamic"]], sc0)) +
      U.field("Parameter passing ", U.select("rt-pass", [["value", "call by value"], ["reference", "call by reference"], ["value-result", "call by value-result"], ["name", "call by name"], ["all", "all four"]], ps0)) +
      '<button class="btn sm" type="button">Run</button></div><div class="rt-res"></div>' +
      '<p class="w-note">Mode words before a parameter override the menu: <code>ref</code>, <code>name</code>, <code>valres</code>, <code>val</code> (or C++ <code>int &amp;x</code>). Arrays are always passed by address.</p>';
    var ta = body.querySelector("textarea"), res = body.querySelector(".rt-res");
    function go() {
      try {
        var M = runMatrix(ta.value, scopesOf(body.querySelector(".rt-scope").value), passesOf(body.querySelector(".rt-pass").value));
        var head = ["passing \\ scope"].concat(M.scopes.map(function (s) { return s + " scope"; }));
        var rows = M.rows.map(function (row) {
          return ["<b>" + row.pass + "</b>"].concat(row.cells.map(function (r) {
            return r.error ? '<span class="bad">' + esc(r.error) + "</span>" + (r.out.length ? "<br>output before: " + esc(outStr(r)) : "") : '<span class="out-seq">' + esc(outStr(r)) + "</span>";
          }));
        });
        var h = '<div class="w-section"><h5>Printed output</h5>' + U.table(head, rows) + "</div>";
        var combos = [];
        M.rows.forEach(function (row) { row.cells.forEach(function (r) { combos.push(r); }); });
        h += '<div class="w-section"><h5>Activation records</h5><div class="w-tabs">' + combos.map(function (r, i) {
          return '<button type="button" data-i="' + i + '"' + (i ? "" : ' class="on"') + ">" + esc(r.scope + " · " + r.pass) + "</button>";
        }).join("") + '</div><div class="rt-trace"></div></div>';
        res.innerHTML = h;
        var tr = res.querySelector(".rt-trace");
        function showCombo(i) {
          var r = combos[i];
          tr.innerHTML = '<div class="kv-row"><span>calls: <b>' + r.calls + "</b></span><span>max stack depth: <b>" + r.maxDepth + "</b></span><span>output: <b>" + esc(outStr(r)) + "</b></span></div>" +
            (r.error ? '<p class="bad">' + esc(r.error) + "</p>" : "") + traceTable(r) + (globalsLine(r) ? "<p><b>Globals at the end</b></p>" + globalsLine(r) : "");
          Array.prototype.forEach.call(res.querySelectorAll(".w-tabs button"), function (b) { b.classList.toggle("on", +b.getAttribute("data-i") === i); });
        }
        res.querySelector(".w-tabs").addEventListener("click", function (ev) { var i = ev.target.getAttribute && ev.target.getAttribute("data-i"); if (i != null) showCombo(+i); });
        showCombo(0);
      } catch (err) { res.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    body.querySelector("button.btn").addEventListener("click", go);
    go();
  }

  function treeOf(n, depthCap) {
    return { label: n.label, sub: n.ret === undefined ? null : "= " + n.ret, kids: n.kids.map(function (k) { return treeOf(k); }), cls: n.virtual ? "c4" : "" };
  }
  function setupAct(host) {
    var src = host.textContent.replace(/^\n+|\s+$/g, "");
    var call0 = host.getAttribute("data-call") || "";
    var body = U.shell(host, "Activation tree & control stack");
    var rowsN = Math.min(18, Math.max(5, src.split("\n").length + 1));
    body.innerHTML = '<textarea rows="' + rowsN + '" spellcheck="false" aria-label="Program">' + esc(src) + "</textarea>" +
      '<div class="w-row">' + U.field("Call ", '<input type="text" class="rt-call" value="' + esc(call0) + '" size="14" placeholder="main()">') +
      '<button class="btn sm" type="button">Run</button></div><div class="rt-res"></div>';
    var ta = body.querySelector("textarea"), res = body.querySelector(".rt-res");
    function go() {
      try {
        var c = body.querySelector(".rt-call").value.trim();
        var A = activationTree(ta.value, c || null);
        var h = '<div class="kv-row"><span>activations (calls): <b>' + A.calls + "</b></span><span>max stack depth: <b>" + A.maxDepth + "</b>" +
          (A.mainCounted ? " (main counted)" : "") + "</span><span>leaves: <b>" + A.leaves + "</b></span>" +
          (A.ret !== undefined ? "<span>value: <b>" + esc(A.ret) + "</b></span>" : "") + "</div>";
        if (A.out.length) h += '<p>Output: <span class="out-seq">' + esc(A.out.join(" ")) + "</span></p>";
        if (A.error) h += '<p class="bad">' + esc(A.error) + "</p>";
        if (A.calls > 0 && A.calls <= 160) h += D.treeSVG(treeOf(A.root), { title: "activation tree", maxW: 900, r: 19, dy: 64 });
        else if (A.calls > 160) h += '<p class="w-note">' + A.calls + " activations: too many to draw (limit 160).</p>";
        h += '<div class="w-section"><h5>Control stack, event by event</h5><div class="rt-step"></div><div class="code-out rt-stack"></div></div>';
        res.innerHTML = h;
        var fr = A.frames, box = res.querySelector(".rt-stack");
        if (fr.length) D.stepper(res.querySelector(".rt-step"), fr.length, function (i) {
          var f = fr[i];
          box.innerHTML = "<b>" + esc(f.kind === "call" ? "call " + f.label : f.label) + "</b>\n" + f.stack.slice().reverse().map(function (s, j) {
            return (j === 0 ? "top → " : "      ") + esc(s);
          }).join("\n") + "\n      ─────────\n      (bottom)";
        });
        else box.textContent = "(no calls)";
      } catch (err) { res.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    body.querySelector("button.btn").addEventListener("click", go);
    go();
  }

  D.register("scope-sim", setupScope);
  D.register("act-tree", setupAct);

  /* ================================================================
     VALIDATORS (used by tools/check_widgets.js)
     ================================================================ */
  D.validate["scope-sim"] = function (text, a) {
    var errs = [];
    var sc = a["data-scope"] || "both", ps = a["data-pass"] || "value";
    if (["static", "dynamic", "both"].indexOf(sc) < 0) errs.push("bad data-scope " + sc);
    if (PASSES.concat(["all"]).indexOf(ps) < 0) errs.push("bad data-pass " + ps);
    if (errs.length) return errs;
    try {
      var M = runMatrix(text, scopesOf(sc), passesOf(ps));
      if (!a["data-allow-error"]) M.rows.forEach(function (row) { row.cells.forEach(function (r) { if (r.error) errs.push(r.scope + "/" + r.pass + ": " + r.error); }); });
    } catch (err) { errs.push(err.message); }
    return errs;
  };
  D.validate["act-tree"] = function (text, a) {
    try {
      var A = activationTree(text, a["data-call"] || null);
      if (A.error) return [A.error];
      if (!A.calls) return ["no function calls happened"];
      return [];
    } catch (err) { return [err.message]; }
  };
})();
