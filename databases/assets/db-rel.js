/* =====================================================================
   GATE CSE · Databases — relational engine (db-rel.js)
   ---------------------------------------------------------------------
   DB.eng.rel:
     parseDB(text)            → { tables: {name: rel}, order: [], rest: "query text after ---" }
     ra(text, tables)         → { result, steps, assigns }   relational algebra (set semantics)
     sql(text, tables)        → [{ kind, result?, table?, msg, trace? }]   SQL (bag semantics, 3-valued logic)
     calc(text, tables)       → { result, kind: "TRC"|"DRC", unsafe }    relational calculus
     cascade(tables, fks, del)→ steps of an ON DELETE simulation
   Relation = { name, cols: [{ name, rel, hidden? }], rows: [[v…]] }; v = number | string | null.
   Widgets: .ra-calc, .sql-run, .trc-calc, .fk-cascade   (see BLUEPRINT.md)
   ===================================================================== */
(function () {
  "use strict";
  var DB = window.DB, U = DB.util, esc = U.esc;

  /* ---------------- values ---------------- */
  function parseVal(s) {
    s = String(s).trim();
    if (s === "" || /^null$/i.test(s)) return null;
    if (/^(['"]).*\1$/.test(s)) return s.slice(1, -1);
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    return s;
  }
  function showVal(v) {
    if (v === null || v === undefined) return '<span class="null">NULL</span>';
    if (v === true) return "TRUE"; if (v === false) return "FALSE";
    if (typeof v === "number") return U.fmt(v);
    return esc(v);
  }
  function key(row) { return JSON.stringify(row); }
  function clone(rel, name) { return { name: name || rel.name, cols: rel.cols.map(function (c) { return { name: c.name, rel: c.rel, hidden: c.hidden }; }), rows: rel.rows.map(function (r) { return r.slice(); }) }; }
  function dedupe(rows) { var seen = {}, out = []; rows.forEach(function (r) { var k = key(r); if (!seen[k]) { seen[k] = 1; out.push(r); } }); return out; }

  /* ---------------- database text ---------------- */
  var HEAD = /^([A-Za-z_][\w]*)\s*\(([^)]*)\)\s*:?\s*$/;
  function parseDB(text) {
    var tables = {}, order = [], cur = null, rest = [], inRest = false;
    String(text || "").split("\n").forEach(function (raw) {
      var l = raw.trim();
      if (inRest) { rest.push(raw); return; }
      if (/^---+$/.test(l)) { inRest = true; cur = null; return; }
      if (!l || l.indexOf("//") === 0) { if (!l) cur = null; return; }
      var m = HEAD.exec(l);
      if (m) {
        var cols = m[2].split(",").map(function (c) { return c.trim().replace(/\*$/, ""); }).filter(Boolean);
        cur = { name: m[1], cols: cols.map(function (c) { return { name: c, rel: m[1] }; }), rows: [] };
        if (!tables[m[1]]) order.push(m[1]);
        tables[m[1]] = cur;
        return;
      }
      if (cur) {
        var parts = l.indexOf("|") >= 0 ? l.split("|") : l.split(",");
        if (parts.length && parts[0].trim() === "" && l[0] === "|") parts.shift();
        if (parts.length > cur.cols.length && parts[parts.length - 1].trim() === "") parts.pop();
        cur.rows.push(parts.map(parseVal));
        return;
      }
      rest.push(raw);
    });
    return { tables: tables, order: order, rest: rest.join("\n").trim() };
  }
  function checkDB(db) {
    var errs = [];
    db.order.forEach(function (n) {
      var t = db.tables[n];
      t.rows.forEach(function (r, i) { if (r.length !== t.cols.length) errs.push("table " + n + " row " + (i + 1) + " has " + r.length + " values, expected " + t.cols.length); });
    });
    return errs;
  }

  /* ---------------- tokenizer (shared by RA conditions, SQL, calculus) ---------------- */
  var UNI = { "≠": "<>", "≤": "<=", "≥": ">=" };   // Unicode comparison signs read as their ASCII forms
  var SYM = ["<>", "!=", "<=", ">=", "||", ":=", "←", "⇒", "->", "→", "=", "<", ">", "(", ")", ",", ".", ";", "+", "-", "*", "/", "%", "[", "]", "{", "}", "|",
    "σ", "π", "ρ", "γ", "∪", "∩", "−", "×", "⋈", "÷", "⟕", "⟖", "⟗", "⋉", "▷", "∧", "∨", "¬", "∃", "∀", "∈", "⟨", "⟩"];
  function tokenize(s) {
    var t = [], i = 0, n = s.length;
    while (i < n) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === "-" && s[i + 1] === "-" && s[i + 2] !== "-") { while (i < n && s[i] !== "\n") i++; continue; }
      if (c === "'" || c === '"') {
        var j = i + 1, str = "";
        while (j < n) { if (s[j] === c) { if (s[j + 1] === c) { str += c; j += 2; continue; } break; } str += s[j++]; }
        if (j >= n) throw new Error("unterminated string starting at " + s.slice(i, i + 12));
        t.push({ t: "str", v: str }); i = j + 1; continue;
      }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(s[i + 1] || ""))) {
        var m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i)); t.push({ t: "num", v: Number(m[0]) }); i += m[0].length; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        var w = /^[A-Za-z_]\w*/.exec(s.slice(i))[0];
        t.push({ t: "id", v: w, u: w.toUpperCase() }); i += w.length; continue;
      }
      var hit = null;
      for (var k = 0; k < SYM.length; k++) if (s.substr(i, SYM[k].length) === SYM[k]) { hit = SYM[k]; break; }
      if (!hit && UNI[c]) { t.push({ t: "op", v: UNI[c] }); i++; continue; }
      if (!hit) throw new Error("unexpected character '" + c + "'");
      t.push({ t: "op", v: hit }); i += hit.length;
    }
    t.push({ t: "eof", v: "" });
    return t;
  }
  function Stream(toks) { this.t = toks; this.i = 0; }
  Stream.prototype.peek = function (k) { return this.t[this.i + (k || 0)]; };
  Stream.prototype.next = function () { return this.t[this.i++]; };
  Stream.prototype.isOp = function (v, k) { var x = this.peek(k); return x.t === "op" && x.v === v; };
  Stream.prototype.isKw = function (v, k) { var x = this.peek(k); return x.t === "id" && x.u === v; };
  Stream.prototype.eatOp = function (v) { if (this.isOp(v)) { this.i++; return true; } return false; };
  Stream.prototype.eatKw = function (v) { if (this.isKw(v)) { this.i++; return true; } return false; };
  Stream.prototype.expectOp = function (v) { if (!this.eatOp(v)) throw new Error("expected '" + v + "' near '" + this.near() + "'"); };
  Stream.prototype.expectKw = function (v) { if (!this.eatKw(v)) throw new Error("expected " + v + " near '" + this.near() + "'"); };
  Stream.prototype.near = function () { return this.t.slice(this.i, this.i + 4).map(function (x) { return x.t === "str" ? "'" + x.v + "'" : x.v; }).join(" ") || "end"; };
  Stream.prototype.ident = function () { var x = this.next(); if (x.t !== "id") throw new Error("expected a name near '" + (x.v || "end") + "'"); return x.v; };

  /* ---------------- expressions (SQL-flavoured, used by RA conditions too) ---------------- */
  var RESERVED = { SELECT: 1, FROM: 1, WHERE: 1, GROUP: 1, BY: 1, HAVING: 1, ORDER: 1, UNION: 1, INTERSECT: 1, EXCEPT: 1, MINUS: 1, JOIN: 1, ON: 1, USING: 1,
    INNER: 1, LEFT: 1, RIGHT: 1, FULL: 1, OUTER: 1, NATURAL: 1, CROSS: 1, AND: 1, OR: 1, NOT: 1, AS: 1, LIMIT: 1, OFFSET: 1, ASC: 1, DESC: 1, IN: 1, IS: 1,
    BETWEEN: 1, LIKE: 1, EXISTS: 1, ALL: 1, ANY: 1, SOME: 1, DISTINCT: 1, CASE: 1, WHEN: 1, THEN: 1, ELSE: 1, END: 1, WITH: 1, VALUES: 1, SET: 1 };
  var AGG = { COUNT: 1, SUM: 1, AVG: 1, MIN: 1, MAX: 1 };
  function parseExpr(s, opt) { return parseOr(s, opt || {}); }
  function parseOr(s, o) {
    var l = parseAnd(s, o);
    while (s.isKw("OR") || s.isOp("∨")) { s.next(); l = { k: "or", a: l, b: parseAnd(s, o) }; }
    return l;
  }
  function parseAnd(s, o) {
    var l = parseNot(s, o);
    while (s.isKw("AND") || s.isOp("∧")) {
      // BETWEEN … AND is consumed inside parsePred
      s.next(); l = { k: "and", a: l, b: parseNot(s, o) };
    }
    return l;
  }
  function parseNot(s, o) {
    if ((s.isKw("NOT") && !s.isKw("EXISTS", 1) && !s.isKw("IN", 1)) || s.isOp("¬")) { s.next(); return { k: "not", a: parseNot(s, o) }; }
    return parsePred(s, o);
  }
  var CMP = { "=": 1, "<>": 1, "!=": 1, "<": 1, "<=": 1, ">": 1, ">=": 1 };
  function parsePred(s, o) {
    if (s.isKw("NOT") && s.isKw("EXISTS", 1)) { s.next(); s.next(); return { k: "not", a: { k: "exists", q: subq(s, o) } }; }
    if (s.isKw("EXISTS")) { s.next(); return { k: "exists", q: subq(s, o) }; }
    var l = parseAdd(s, o);
    for (;;) {
      var x = s.peek();
      if (x.t === "op" && CMP[x.v]) {
        s.next(); var op = x.v === "!=" ? "<>" : x.v;
        if (s.isKw("ANY") || s.isKw("SOME") || s.isKw("ALL")) {
          var q = s.next().u === "ALL" ? "all" : "any";
          l = { k: "quant", op: op, q: q, a: l, sub: subq(s, o) };
        } else l = { k: "cmp", op: op, a: l, b: parseAdd(s, o) };
        continue;
      }
      if (s.isKw("IS")) {
        s.next(); var neg = s.eatKw("NOT"); s.expectKw("NULL");
        l = { k: "isnull", a: l, neg: neg }; continue;
      }
      var negp = false;
      if (s.isKw("NOT") && (s.isKw("IN", 1) || s.isKw("BETWEEN", 1) || s.isKw("LIKE", 1))) { s.next(); negp = true; }
      if (s.isKw("IN")) {
        s.next(); s.expectOp("(");
        var node;
        if (s.isKw("SELECT") || s.isKw("WITH") || s.isOp("(") && looksQuery(s)) { s.i--; node = { k: "insub", a: l, sub: subq(s, o) }; }
        else {
          var list = [parseExpr(s, o)];
          while (s.eatOp(",")) list.push(parseExpr(s, o));
          s.expectOp(")"); node = { k: "inlist", a: l, list: list };
        }
        l = negp ? { k: "not", a: node } : node; continue;
      }
      if (s.isKw("BETWEEN")) {
        s.next(); var lo = parseAdd(s, o); s.expectKw("AND"); var hi = parseAdd(s, o);
        var bt = { k: "and", a: { k: "cmp", op: ">=", a: l, b: lo }, b: { k: "cmp", op: "<=", a: l, b: hi } };
        l = negp ? { k: "not", a: bt } : bt; continue;
      }
      if (s.isKw("LIKE")) {
        s.next(); var lk = { k: "like", a: l, b: parseAdd(s, o) };
        l = negp ? { k: "not", a: lk } : lk; continue;
      }
      break;
    }
    return l;
  }
  function looksQuery(s) { var j = s.i; while (s.t[j] && s.t[j].t === "op" && s.t[j].v === "(") j++; return s.t[j] && s.t[j].t === "id" && (s.t[j].u === "SELECT" || s.t[j].u === "WITH"); }
  function subq(s, o) {
    if (!o.query) throw new Error("subqueries are only allowed in SQL");
    s.expectOp("(");
    var q = o.query(s);
    s.expectOp(")");
    return q;
  }
  function parseAdd(s, o) {
    var l = parseMul(s, o);
    while (s.isOp("+") || s.isOp("-") || s.isOp("−") && o.minusIsArith || s.isOp("||")) { var op = s.next().v; l = { k: "bin", op: op === "−" ? "-" : op, a: l, b: parseMul(s, o) }; }
    return l;
  }
  function parseMul(s, o) {
    var l = parseUnary(s, o);
    while (s.isOp("*") || s.isOp("/") || s.isOp("%")) { var op = s.next().v; l = { k: "bin", op: op, a: l, b: parseUnary(s, o) }; }
    return l;
  }
  function parseUnary(s, o) {
    if (s.isOp("-")) { s.next(); return { k: "neg", a: parseUnary(s, o) }; }
    if (s.isOp("+")) { s.next(); return parseUnary(s, o); }
    return parsePrimary(s, o);
  }
  function parsePrimary(s, o) {
    var x = s.peek();
    if (x.t === "num") { s.next(); return { k: "lit", v: x.v }; }
    if (x.t === "str") { s.next(); return { k: "lit", v: x.v }; }
    if (x.t === "op" && x.v === "(") {
      if (looksQuery(s)) return { k: "scalar", sub: subq(s, o) };
      s.next(); var e = parseExpr(s, o); s.expectOp(")"); return e;
    }
    if (x.t === "op" && x.v === "*" ) { s.next(); return { k: "star" }; }
    if (x.t !== "id") throw new Error("unexpected '" + (x.v || "end") + "' in expression");
    if (x.u === "NULL") { s.next(); return { k: "lit", v: null }; }
    if (x.u === "TRUE") { s.next(); return { k: "lit", v: true }; }
    if (x.u === "FALSE") { s.next(); return { k: "lit", v: false }; }
    if (x.u === "CASE") {
      s.next(); var base = null, whens = [], els = null;
      if (!s.isKw("WHEN")) base = parseExpr(s, o);
      while (s.eatKw("WHEN")) { var w = parseExpr(s, o); s.expectKw("THEN"); whens.push([w, parseExpr(s, o)]); }
      if (s.eatKw("ELSE")) els = parseExpr(s, o);
      s.expectKw("END");
      return { k: "case", base: base, whens: whens, els: els };
    }
    s.next();
    if (s.isOp("(") && (AGG[x.u] || /^(ABS|UPPER|LOWER|LENGTH|COALESCE|ROUND|MOD|NULLIF)$/.test(x.u))) {
      s.next();
      if (AGG[x.u]) {
        var dist = s.eatKw("DISTINCT"); s.eatKw("ALL");
        var arg = s.isOp("*") ? (s.next(), { k: "star" }) : parseExpr(s, o);
        s.expectOp(")");
        return { k: "agg", f: x.u, d: dist, a: arg };
      }
      var args = [];
      if (!s.isOp(")")) { args.push(parseExpr(s, o)); while (s.eatOp(",")) args.push(parseExpr(s, o)); }
      s.expectOp(")");
      return { k: "fn", f: x.u, args: args };
    }
    if (s.isOp(".")) {
      s.next();
      if (s.isOp("*")) { s.next(); return { k: "star", rel: x.v }; }
      return { k: "col", rel: x.v, name: s.ident() };
    }
    return { k: "col", name: x.v };
  }
  function exprText(e) {
    switch (e.k) {
      case "lit": return e.v === null ? "NULL" : typeof e.v === "string" ? "'" + e.v + "'" : String(e.v);
      case "col": return (e.rel ? e.rel + "." : "") + e.name;
      case "star": return (e.rel ? e.rel + "." : "") + "*";
      case "agg": return e.f + "(" + (e.d ? "DISTINCT " : "") + exprText(e.a) + ")";
      case "fn": return e.f + "(" + e.args.map(exprText).join(", ") + ")";
      case "bin": return exprText(e.a) + " " + e.op + " " + exprText(e.b);
      case "neg": return "-" + exprText(e.a);
      case "cmp": return exprText(e.a) + " " + e.op + " " + exprText(e.b);
      case "and": return exprText(e.a) + " AND " + exprText(e.b);
      case "or": return "(" + exprText(e.a) + " OR " + exprText(e.b) + ")";
      case "not": return "NOT " + exprText(e.a);
      case "isnull": return exprText(e.a) + (e.neg ? " IS NOT NULL" : " IS NULL");
      case "like": return exprText(e.a) + " LIKE " + exprText(e.b);
      case "case": return "CASE…END";
      default: return "(…)";
    }
  }

  /* ---------------- evaluation ---------------- */
  // env = { cols, row, parent, group?: [rows], ctx }
  function resolve(env, e) {
    for (var en = env; en; en = en.parent) {
      var hits = [];
      en.cols.forEach(function (c, i) {
        if (c.name.toLowerCase() !== e.name.toLowerCase()) return;
        if (e.rel) { if (c.rel && c.rel.toLowerCase() === e.rel.toLowerCase()) hits.push(i); }
        else if (!c.hidden) hits.push(i);
      });
      if (hits.length > 1) {
        var vals = hits.map(function (i) { return en.row[i]; });
        if (!vals.every(function (v) { return v === vals[0]; }) || !e.rel) throw new Error("ambiguous column '" + exprText(e) + "'");
      }
      if (hits.length) return { env: en, i: hits[0] };
    }
    throw new Error("unknown column '" + exprText(e) + "'");
  }
  function truth(v) { return v === null || v === undefined ? null : !!v; }
  function cmp(op, a, b) {
    if (a === null || b === null || a === undefined || b === undefined) return null;
    var x = a, y = b;
    if (typeof x !== typeof y) { if (typeof x === "number" && !isNaN(Number(y))) y = Number(y); else if (typeof y === "number" && !isNaN(Number(x))) x = Number(x); else { x = String(x); y = String(y); } }
    switch (op) {
      case "=": return x === y; case "<>": return x !== y;
      case "<": return x < y; case "<=": return x <= y; case ">": return x > y; case ">=": return x >= y;
    }
    throw new Error("bad comparison " + op);
  }
  function like(v, p) {
    if (v === null || p === null) return null;
    var re = "^" + String(p).replace(/[.+?^${}()|[\]\\*]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$";
    return new RegExp(re).test(String(v));
  }
  function evalE(e, env, X) {
    switch (e.k) {
      case "lit": return e.v;
      case "col": var r = resolve(env, e); return r.env.row[r.i];
      case "neg": var v = evalE(e.a, env, X); return v === null ? null : -v;
      case "bin":
        var a = evalE(e.a, env, X), b = evalE(e.b, env, X);
        if (a === null || b === null) return null;
        if (e.op === "||") return String(a) + String(b);
        a = Number(a); b = Number(b);
        if (e.op === "+") return a + b; if (e.op === "-") return a - b; if (e.op === "*") return a * b;
        if (e.op === "/") { if (b === 0) throw new Error("division by zero"); return a / b; }
        if (e.op === "%") return a % b;
        break;
      case "cmp": return cmp(e.op, evalE(e.a, env, X), evalE(e.b, env, X));
      case "and": var p = truth(evalE(e.a, env, X)); if (p === false) return false; var q = truth(evalE(e.b, env, X)); if (q === false) return false; return p === null || q === null ? null : true;
      case "or": var p2 = truth(evalE(e.a, env, X)); if (p2 === true) return true; var q2 = truth(evalE(e.b, env, X)); if (q2 === true) return true; return p2 === null || q2 === null ? null : false;
      case "not": var n = truth(evalE(e.a, env, X)); return n === null ? null : !n;
      case "isnull": var iv = evalE(e.a, env, X); return e.neg ? iv !== null : iv === null;
      case "like": return like(evalE(e.a, env, X), evalE(e.b, env, X));
      case "inlist": return inVals(evalE(e.a, env, X), e.list.map(function (x) { return evalE(x, env, X); }));
      case "insub": var res = X.sub(e.sub, env); if (res.cols.length !== 1) throw new Error("IN subquery must return one column"); return inVals(evalE(e.a, env, X), res.rows.map(function (r) { return r[0]; }));
      case "exists": return X.sub(e.q, env).rows.length > 0;
      case "quant":
        var lv = evalE(e.a, env, X), sr = X.sub(e.sub, env);
        if (sr.cols.length !== 1) throw new Error(e.q.toUpperCase() + " subquery must return one column");
        var vals = sr.rows.map(function (r) { return cmp(e.op, lv, r[0]); });
        if (e.q === "any") { if (vals.indexOf(true) >= 0) return true; return vals.indexOf(null) >= 0 ? null : false; }
        if (vals.indexOf(false) >= 0) return false; return vals.indexOf(null) >= 0 ? null : true;
      case "scalar":
        var sc = X.sub(e.sub, env);
        if (sc.cols.length !== 1) throw new Error("scalar subquery must return one column");
        if (sc.rows.length > 1) throw new Error("scalar subquery returned " + sc.rows.length + " rows");
        return sc.rows.length ? sc.rows[0][0] : null;
      case "case":
        for (var i = 0; i < e.whens.length; i++) {
          var c = e.base ? cmp("=", evalE(e.base, env, X), evalE(e.whens[i][0], env, X)) : evalE(e.whens[i][0], env, X);
          if (c === true) return evalE(e.whens[i][1], env, X);
        }
        return e.els ? evalE(e.els, env, X) : null;
      case "fn":
        var args = e.args.map(function (x) { return evalE(x, env, X); });
        switch (e.f) {
          case "COALESCE": for (var j = 0; j < args.length; j++) if (args[j] !== null) return args[j]; return null;
          case "NULLIF": return cmp("=", args[0], args[1]) === true ? null : args[0];
          case "ABS": return args[0] === null ? null : Math.abs(args[0]);
          case "ROUND": return args[0] === null ? null : Math.round(args[0] * Math.pow(10, args[1] || 0)) / Math.pow(10, args[1] || 0);
          case "MOD": return args[0] === null || args[1] === null ? null : args[0] % args[1];
          case "UPPER": return args[0] === null ? null : String(args[0]).toUpperCase();
          case "LOWER": return args[0] === null ? null : String(args[0]).toLowerCase();
          case "LENGTH": return args[0] === null ? null : String(args[0]).length;
        }
        break;
      case "agg":
        var grp = null;
        for (var en = env; en; en = en.parent) if (en.group) { grp = en; break; }
        if (!grp) throw new Error("aggregate " + e.f + " used outside GROUP BY / SELECT / HAVING");
        var rows = grp.group;
        if (e.a.k === "star") { if (e.f !== "COUNT") throw new Error(e.f + "(*) is not allowed"); return rows.length; }
        var xs = rows.map(function (rw) { return evalE(e.a, { cols: grp.cols, row: rw, parent: grp.parent }, X); }).filter(function (v) { return v !== null; });
        if (e.d) { var seen = {}; xs = xs.filter(function (v) { var k = JSON.stringify(v); if (seen[k]) return false; seen[k] = 1; return true; }); }
        if (e.f === "COUNT") return xs.length;
        if (!xs.length) return null;
        if (e.f === "SUM") return xs.reduce(function (s, v) { return s + Number(v); }, 0);
        if (e.f === "AVG") return xs.reduce(function (s, v) { return s + Number(v); }, 0) / xs.length;
        if (e.f === "MIN") return xs.reduce(function (m, v) { return cmp("<", v, m) ? v : m; });
        if (e.f === "MAX") return xs.reduce(function (m, v) { return cmp(">", v, m) ? v : m; });
        break;
      case "star": throw new Error("* is not allowed here");
    }
    throw new Error("cannot evaluate " + e.k);
  }
  function inVals(v, list) {
    if (v === null) return list.length ? null : false;
    var unk = false;
    for (var i = 0; i < list.length; i++) { var c = cmp("=", v, list[i]); if (c === true) return true; if (c === null) unk = true; }
    return unk ? null : false;
  }
  function hasAgg(e) {
    if (!e || typeof e !== "object") return false;
    if (e.k === "agg") return true;
    if (e.k === "scalar" || e.k === "exists" || e.k === "insub" || e.k === "quant") return e.a ? hasAgg(e.a) : false;
    for (var k in e) if (k !== "sub" && k !== "q" && e[k] && typeof e[k] === "object") {
      if (Array.isArray(e[k])) { if (e[k].some(function (x) { return Array.isArray(x) ? x.some(hasAgg) : hasAgg(x); })) return true; }
      else if (hasAgg(e[k])) return true;
    }
    return false;
  }

  /* =====================================================================
     RELATIONAL ALGEBRA
     ===================================================================== */
  var BIN = { "∪": "union", "∩": "intersect", "−": "minus", "-": "minus", "×": "cross", "⋈": "join", "÷": "divide", "⟕": "ljoin", "⟖": "rjoin", "⟗": "fjoin", "⋉": "semijoin", "▷": "antijoin" };
  var BINW = { UNION: "union", INTERSECT: "intersect", MINUS: "minus", EXCEPT: "minus", CROSS: "cross", JOIN: "join", NJOIN: "join", DIVIDE: "divide", LJOIN: "ljoin", RJOIN: "rjoin", FJOIN: "fjoin", SEMIJOIN: "semijoin", ANTIJOIN: "antijoin", THETAJOIN: "join" };
  var UNW = { SELECT: "select", SIGMA: "select", PROJECT: "project", PI: "project", RENAME: "rename", RHO: "rename", GAMMA: "gamma", GROUP: "gamma" };
  var UNS = { "σ": "select", "π": "project", "ρ": "rename", "γ": "gamma" };
  var OPSYM = { union: "∪", intersect: "∩", minus: "−", cross: "×", join: "⋈", divide: "÷", ljoin: "⟕", rjoin: "⟖", fjoin: "⟗", semijoin: "⋉", antijoin: "▷", select: "σ", project: "π", rename: "ρ", gamma: "γ" };

  function raBracket(s) {
    // returns the token slice inside [ … ] (balanced)
    s.expectOp("[");
    var depth = 1, toks = [];
    for (;;) {
      var x = s.next();
      if (x.t === "eof") throw new Error("missing ']'");
      if (x.t === "op" && x.v === "[") depth++;
      if (x.t === "op" && x.v === "]" && --depth === 0) break;
      toks.push(x);
    }
    toks.push({ t: "eof", v: "" });
    return new Stream(toks);
  }
  function raParse(s) {
    var l = raTerm(s);
    for (;;) {
      var x = s.peek(), op = null;
      if (x.t === "op" && BIN[x.v]) op = BIN[x.v];
      else if (x.t === "id" && BINW[x.u]) op = BINW[x.u];
      if (!op) break;
      s.next();
      var cond = null;
      if (s.isOp("[")) { var cs = raBracket(s); cond = parseExpr(cs, { minusIsArith: true }); if (cs.peek().t !== "eof") throw new Error("bad join condition near '" + cs.near() + "'"); }
      l = { op: op, a: l, b: raTerm(s), cond: cond };
    }
    return l;
  }
  function raTerm(s) {
    var x = s.peek(), op = null;
    if (x.t === "op" && UNS[x.v]) op = UNS[x.v];
    else if (x.t === "id" && UNW[x.u] && (s.isOp("[", 1))) op = UNW[x.u];
    if (op) {
      s.next();
      var arg = raBracket(s), node = { op: op };
      if (op === "select") { node.cond = parseExpr(arg, { minusIsArith: true }); }
      else if (op === "project") {
        node.items = [];
        do {
          var e = parseExpr(arg, { minusIsArith: true }), as = null;
          if (arg.eatKw("AS") || arg.eatOp("→") || arg.eatOp("->")) as = arg.ident();
          node.items.push({ e: e, as: as });
        } while (arg.eatOp(","));
      } else if (op === "rename") {
        var n1 = arg.ident();
        if (arg.eatOp("(")) { node.to = n1; node.cols = []; do { node.cols.push(arg.ident()); } while (arg.eatOp(",")); arg.expectOp(")"); }
        else if (arg.eatOp("/") || arg.eatOp("←")) { node.colMap = [[arg.ident(), n1]]; while (arg.eatOp(",")) { var nn = arg.ident(); arg.eatOp("/") || arg.eatOp("←"); node.colMap.push([arg.ident(), nn]); } }
        else node.to = n1;
      } else if (op === "gamma") {
        node.group = []; node.aggs = [];
        while (arg.peek().t !== "eof") {
          if (arg.eatOp(";") || arg.eatOp(",")) continue;
          var ge = parseExpr(arg, { minusIsArith: true }), gas = null;
          if (arg.eatKw("AS") || arg.eatOp("→") || arg.eatOp("->")) gas = arg.ident();
          if (ge.k === "agg") node.aggs.push({ e: ge, as: gas || exprText(ge) }); else node.group.push(ge);
        }
      }
      if (arg.peek().t !== "eof") throw new Error("unexpected '" + arg.near() + "' inside " + OPSYM[op] + "[ ]");
      if (s.isOp("(")) { s.next(); node.a = raParse(s); s.expectOp(")"); }
      else node.a = raTerm(s);
      return node;
    }
    if (s.eatOp("(")) { var e2 = raParse(s); s.expectOp(")"); return e2; }
    if (x.t === "id") { s.next(); return { op: "rel", name: x.v }; }
    throw new Error("unexpected '" + (x.v || "end") + "' in relational-algebra expression");
  }
  function raLabel(n) {
    switch (n.op) {
      case "rel": return n.name;
      case "select": return "σ " + exprText(n.cond);
      case "project": return "π " + n.items.map(function (it) { return exprText(it.e) + (it.as ? "→" + it.as : ""); }).join(", ");
      case "rename": return "ρ " + (n.to || "") + (n.cols ? "(" + n.cols.join(", ") + ")" : "") + (n.colMap ? n.colMap.map(function (p) { return p[1] + "/" + p[0]; }).join(", ") : "");
      case "gamma": return "γ " + n.group.map(exprText).concat(n.aggs.map(function (a) { return a.as; })).join(", ");
      default: return OPSYM[n.op] + (n.cond ? " " + exprText(n.cond) : "");
    }
  }
  function common(a, b) {
    var out = [];
    a.cols.forEach(function (c, i) {
      if (c.hidden) return;
      b.cols.forEach(function (d, j) { if (!d.hidden && d.name === c.name) out.push([i, j]); });
    });
    return out;
  }
  function crossCols(a, b) { return a.cols.map(function (c) { return { name: c.name, rel: c.rel }; }).concat(b.cols.map(function (c) { return { name: c.name, rel: c.rel }; })); }
  function raEval(n, T, steps) {
    var r;
    if (n.op === "rel") {
      if (!T[n.name]) throw new Error("unknown relation '" + n.name + "'");
      r = clone(T[n.name]); r.rows = dedupe(r.rows);
      n.res = r; return r;
    }
    var A = raEval(n.a, T, steps), B = n.b ? raEval(n.b, T, steps) : null;
    var X = { sub: function () { throw new Error("no subqueries in relational algebra"); } };
    function test(cond, cols, row) { return truth(evalE(cond, { cols: cols, row: row }, X)) === true; }
    switch (n.op) {
      case "select":
        r = { cols: A.cols, rows: A.rows.filter(function (row) { return test(n.cond, A.cols, row); }) }; break;
      case "project":
        var items = [];
        n.items.forEach(function (it) {
          if (it.e.k === "star") A.cols.forEach(function (c, i) { if (!c.hidden) items.push({ e: { k: "col", name: c.name, rel: c.rel }, as: c.name, rel: c.rel }); });
          else items.push({ e: it.e, as: it.as || (it.e.k === "col" ? it.e.name : exprText(it.e)), rel: it.e.k === "col" ? (it.e.rel || resolveRel(A, it.e)) : null });
        });
        r = { cols: items.map(function (it) { return { name: it.as, rel: it.rel }; }), rows: dedupe(A.rows.map(function (row) { return items.map(function (it) { return evalE(it.e, { cols: A.cols, row: row }, X); }); })) };
        break;
      case "rename":
        r = clone(A);
        if (n.cols) { if (n.cols.length !== r.cols.length) throw new Error("ρ lists " + n.cols.length + " names for " + r.cols.length + " attributes"); r.cols = n.cols.map(function (c) { return { name: c, rel: n.to }; }); }
        else if (n.colMap) n.colMap.forEach(function (p) { var hit = r.cols.filter(function (c) { return c.name === p[0]; }); if (!hit.length) throw new Error("ρ: no attribute " + p[0]); hit.forEach(function (c) { c.name = p[1]; }); });
        else r.cols.forEach(function (c) { c.rel = n.to; });
        if (n.to && !n.cols) r.cols.forEach(function (c) { c.rel = n.to; });
        break;
      case "cross":
        r = { cols: crossCols(A, B), rows: [] };
        A.rows.forEach(function (x) { B.rows.forEach(function (y) { r.rows.push(x.concat(y)); }); });
        break;
      case "union": case "intersect": case "minus":
        if (A.cols.length !== B.cols.length) throw new Error(OPSYM[n.op] + ": operands are not union-compatible (" + A.cols.length + " vs " + B.cols.length + " attributes)");
        var bk = {}; B.rows.forEach(function (y) { bk[key(y)] = 1; });
        r = { cols: A.cols, rows: n.op === "union" ? dedupe(A.rows.concat(B.rows)) : A.rows.filter(function (x) { return n.op === "intersect" ? bk[key(x)] : !bk[key(x)]; }) };
        break;
      case "join": case "ljoin": case "rjoin": case "fjoin": case "semijoin": case "antijoin":
        r = joinRel(n.op, A, B, n.cond, X); break;
      case "divide":
        var bnames = B.cols.map(function (c) { return c.name; });
        var keep = []; A.cols.forEach(function (c, i) { if (bnames.indexOf(c.name) < 0) keep.push(i); });
        var bpos = bnames.map(function (nm) { var i = A.cols.findIndex(function (c) { return c.name === nm; }); if (i < 0) throw new Error("÷: attribute " + nm + " of the divisor is not in the dividend"); return i; });
        var have = {}; A.rows.forEach(function (row) { have[key(keep.map(function (i) { return row[i]; })) + "#" + key(bpos.map(function (i) { return row[i]; }))] = 1; });
        var cands = dedupe(A.rows.map(function (row) { return keep.map(function (i) { return row[i]; }); }));
        r = { cols: keep.map(function (i) { return { name: A.cols[i].name, rel: A.cols[i].rel }; }), rows: cands.filter(function (t) { return B.rows.every(function (s) { return have[key(t) + "#" + key(s)]; }); }) };
        break;
      case "gamma":
        var groups = {}, order = [];
        A.rows.forEach(function (row) { var k = key(n.group.map(function (g) { return evalE(g, { cols: A.cols, row: row }, X); })); if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(row); });
        if (!n.group.length && !order.length) { order.push("[]"); groups["[]"] = []; }
        r = { cols: n.group.map(function (g) { return { name: g.name || exprText(g), rel: g.rel || null }; }).concat(n.aggs.map(function (a) { return { name: a.as }; })), rows: [] };
        order.forEach(function (k) {
          var rows = groups[k], env = { cols: A.cols, row: rows[0] || A.cols.map(function () { return null; }), group: rows };
          r.rows.push(n.group.map(function (g) { return evalE(g, env, X); }).concat(n.aggs.map(function (a) { return evalE(a.e, env, X); })));
        });
        break;
      default: throw new Error("unknown operator " + n.op);
    }
    n.res = r;
    steps.push(n);
    return r;
  }
  function resolveRel(A, e) { try { var r = resolve({ cols: A.cols, row: [] }, e); return A.cols[r.i].rel; } catch (x) { return null; } }
  function joinRel(op, A, B, cond, X) {
    var cm = cond ? [] : common(A, B), cols, rows = [];
    var outer = op === "ljoin" || op === "rjoin" || op === "fjoin";
    if (op === "semijoin" || op === "antijoin") {
      var all = crossCols(A, B);
      rows = A.rows.filter(function (x) {
        var hit = B.rows.some(function (y) { return cond ? truth(evalE(cond, { cols: all, row: x.concat(y) }, X)) === true : cm.every(function (p) { return cmp("=", x[p[0]], y[p[1]]) === true; }); });
        return op === "semijoin" ? hit : !hit;
      });
      return { cols: A.cols, rows: rows };
    }
    var bDrop = cm.map(function (p) { return p[1]; });
    if (cond) cols = crossCols(A, B);
    else cols = A.cols.map(function (c) { return { name: c.name, rel: c.rel }; }).concat(B.cols.filter(function (c, j) { return bDrop.indexOf(j) < 0; }).map(function (c) { return { name: c.name, rel: c.rel }; }));
    var full = crossCols(A, B), usedB = {};
    function mk(x, y) {
      if (cond) return x.concat(y);
      var row = x.slice();
      cm.forEach(function (p) { if (row[p[0]] === null) row[p[0]] = y[p[1]]; });
      return row.concat(y.filter(function (v, j) { return bDrop.indexOf(j) < 0; }));
    }
    var nullA = A.cols.map(function () { return null; }), nullB = B.cols.map(function () { return null; });
    A.rows.forEach(function (x) {
      var any = false;
      B.rows.forEach(function (y, j) {
        var ok = cond ? truth(evalE(cond, { cols: full, row: x.concat(y) }, X)) === true : cm.every(function (p) { return cmp("=", x[p[0]], y[p[1]]) === true; });
        if (ok) { any = true; usedB[j] = 1; rows.push(mk(x, y)); }
      });
      if (!any && (op === "ljoin" || op === "fjoin")) rows.push(mk(x, nullB));
    });
    if (op === "rjoin" || op === "fjoin") B.rows.forEach(function (y, j) { if (!usedB[j]) rows.push(mk(nullA, y)); });
    return { cols: cols, rows: outer || cond || cm.length ? dedupe(rows) : rows };
  }
  function ra(text, tables) {
    var T = {}; for (var k in tables) T[k] = tables[k];
    var lines = String(text).split(/\n|;/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l.indexOf("//") !== 0; });
    // a line continues the previous statement while brackets are open or an operator dangles at the join
    var stmts = [], buf = "";
    var BINRE = /^(?:[∪∩−×⋈÷⟕⟖⟗⋉▷-]|(?:union|intersect|minus|except|cross|join|divide|ljoin|rjoin|fjoin|semijoin|antijoin)\b)/i;
    function open(t) { var d = 0; for (var i = 0; i < t.length; i++) { var c = t[i]; if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; } return d > 0; }
    lines.forEach(function (l) {
      var cont = buf && (open(buf) || BINRE.test(l) || BINRE.test(buf.split(/\s+/).pop()) || /(←|:=)\s*$/.test(buf));
      if (cont) buf += " " + l;
      else { if (buf) stmts.push(buf); buf = l; }
    });
    if (buf) stmts.push(buf);
    var steps = [], assigns = [], last = null, lastTree = null;
    stmts.forEach(function (st) {
      var m = /^([A-Za-z_]\w*)\s*(?:\(([^)]*)\))?\s*(←|:=)\s*([\s\S]+)$/.exec(st);
      var exprTxt = m ? m[4] : st;
      var s = new Stream(tokenize(exprTxt));
      var tree = raParse(s);
      if (s.peek().t !== "eof") throw new Error("unexpected '" + s.near() + "'");
      var res = raEval(tree, T, steps);
      if (m) {
        var named = clone(res, m[1]);
        if (m[2]) { var cs = m[2].split(",").map(function (c) { return c.trim(); }); if (cs.length !== named.cols.length) throw new Error(m[1] + " lists " + cs.length + " attribute names for " + named.cols.length + " attributes"); named.cols = cs.map(function (c) { return { name: c, rel: m[1] }; }); }
        else named.cols.forEach(function (c) { c.rel = m[1]; });
        T[m[1]] = named; assigns.push({ name: m[1], tree: tree, res: named });
      }
      last = res; lastTree = tree;
    });
    if (!last) throw new Error("no expression");
    return { result: last, tree: lastTree, steps: steps, assigns: assigns };
  }

  /* =====================================================================
     SQL
     ===================================================================== */
  function sqlQuery(s) {
    var ctes = [];
    if (s.eatKw("WITH")) {
      s.eatKw("RECURSIVE");
      do {
        var nm = s.ident(), cols = null;
        if (s.eatOp("(")) { cols = []; do { cols.push(s.ident()); } while (s.eatOp(",")); s.expectOp(")"); }
        s.expectKw("AS"); s.expectOp("("); var q = sqlQuery(s); s.expectOp(")");
        ctes.push({ name: nm, cols: cols, q: q });
      } while (s.eatOp(","));
    }
    var body = sqlSetExpr(s);
    var node = { k: "query", ctes: ctes, body: body, order: null, limit: null, offset: 0 };
    if (s.isKw("ORDER")) {
      s.next(); s.expectKw("BY"); node.order = [];
      do { var e = parseExpr(s, sqlOpt), dsc = false; if (s.eatKw("DESC")) dsc = true; else s.eatKw("ASC"); node.order.push({ e: e, desc: dsc }); } while (s.eatOp(","));
    }
    if (s.eatKw("LIMIT")) { node.limit = s.next().v; if (s.eatKw("OFFSET")) node.offset = s.next().v; }
    return node;
  }
  var sqlOpt = { query: sqlQuery };
  function sqlSetExpr(s) {
    var l = sqlIntersect(s);
    while (s.isKw("UNION") || s.isKw("EXCEPT") || s.isKw("MINUS")) {
      var op = s.next().u; if (op === "MINUS") op = "EXCEPT";
      var all = s.eatKw("ALL"); s.eatKw("DISTINCT");
      l = { k: "set", op: op, all: all, a: l, b: sqlIntersect(s) };
    }
    return l;
  }
  function sqlIntersect(s) {
    var l = sqlSetTerm(s);
    while (s.isKw("INTERSECT")) { s.next(); var all = s.eatKw("ALL"); s.eatKw("DISTINCT"); l = { k: "set", op: "INTERSECT", all: all, a: l, b: sqlSetTerm(s) }; }
    return l;
  }
  function sqlSetTerm(s) {
    if (s.isOp("(")) { s.next(); var q = sqlQuery(s); s.expectOp(")"); return q; }
    return sqlSelect(s);
  }
  function sqlSelect(s) {
    s.expectKw("SELECT");
    var node = { k: "select", distinct: false, items: [], from: [], where: null, group: null, having: null };
    if (s.eatKw("DISTINCT")) node.distinct = true; else s.eatKw("ALL");
    do {
      var e = parseExpr(s, sqlOpt), as = null;
      if (s.eatKw("AS")) as = s.ident();
      else if (s.peek().t === "id" && !RESERVED[s.peek().u]) as = s.ident();
      else if (s.peek().t === "str") as = s.next().v;
      node.items.push({ e: e, as: as });
    } while (s.eatOp(","));
    if (s.eatKw("FROM")) { do { node.from.push(sqlFromItem(s)); } while (s.eatOp(",")); }
    if (s.eatKw("WHERE")) node.where = parseExpr(s, sqlOpt);
    if (s.isKw("GROUP")) { s.next(); s.expectKw("BY"); node.group = []; do { node.group.push(parseExpr(s, sqlOpt)); } while (s.eatOp(",")); }
    if (s.eatKw("HAVING")) node.having = parseExpr(s, sqlOpt);
    return node;
  }
  function sqlTableRef(s) {
    var ref;
    if (s.isOp("(")) { s.next(); ref = { k: "subq", q: sqlQuery(s) }; s.expectOp(")"); }
    else ref = { k: "table", name: s.ident() };
    if (s.eatKw("AS")) ref.alias = s.ident();
    else if (s.peek().t === "id" && !RESERVED[s.peek().u]) ref.alias = s.ident();
    if (ref.alias && s.isOp("(") && ref.k === "subq") { s.next(); ref.colAlias = []; do { ref.colAlias.push(s.ident()); } while (s.eatOp(",")); s.expectOp(")"); }
    if (ref.k === "subq" && !ref.alias) ref.alias = "sub";
    return ref;
  }
  function sqlFromItem(s) {
    var l = sqlTableRef(s);
    for (;;) {
      var nat = false, type = null;
      if (s.isKw("NATURAL")) { s.next(); nat = true; }
      if (s.eatKw("CROSS")) type = "CROSS";
      else if (s.eatKw("INNER")) type = "INNER";
      else if (s.isKw("LEFT") || s.isKw("RIGHT") || s.isKw("FULL")) { type = s.next().u; s.eatKw("OUTER"); }
      if (!s.isKw("JOIN")) { if (nat || type) throw new Error("expected JOIN near '" + s.near() + "'"); break; }
      s.next();
      var r = sqlTableRef(s), j = { k: "join", type: type || "INNER", natural: nat, a: l, b: r };
      if (s.eatKw("ON")) j.on = parseExpr(s, sqlOpt);
      else if (s.eatKw("USING")) { s.expectOp("("); j.using = []; do { j.using.push(s.ident()); } while (s.eatOp(",")); s.expectOp(")"); }
      l = j;
    }
    return l;
  }
  function sqlStatement(s) {
    if (s.isKw("INSERT")) {
      s.next(); s.expectKw("INTO"); var t = s.ident(), cols = null;
      if (s.isOp("(") && !looksQuery(s)) { s.next(); cols = []; do { cols.push(s.ident()); } while (s.eatOp(",")); s.expectOp(")"); }
      if (s.eatKw("VALUES")) {
        var rows = [];
        do { s.expectOp("("); var r = [parseExpr(s, sqlOpt)]; while (s.eatOp(",")) r.push(parseExpr(s, sqlOpt)); s.expectOp(")"); rows.push(r); } while (s.eatOp(","));
        return { k: "insert", table: t, cols: cols, rows: rows };
      }
      return { k: "insert", table: t, cols: cols, q: sqlQuery(s) };
    }
    if (s.isKw("UPDATE")) {
      s.next(); var ut = s.ident(), alias = null; if (s.peek().t === "id" && !s.isKw("SET")) alias = s.ident();
      s.expectKw("SET"); var sets = [];
      do { var c = s.ident(); s.expectOp("="); sets.push([c, parseExpr(s, sqlOpt)]); } while (s.eatOp(","));
      var w = null; if (s.eatKw("WHERE")) w = parseExpr(s, sqlOpt);
      return { k: "update", table: ut, alias: alias, sets: sets, where: w };
    }
    if (s.isKw("DELETE")) {
      s.next(); s.expectKw("FROM"); var dt = s.ident(), da = null; if (s.peek().t === "id" && !s.isKw("WHERE")) da = s.ident();
      var dw = null; if (s.eatKw("WHERE")) dw = parseExpr(s, sqlOpt);
      return { k: "delete", table: dt, alias: da, where: dw };
    }
    if (s.isKw("CREATE")) {
      s.next(); s.expectKw("VIEW"); var vn = s.ident(), vc = null;
      if (s.eatOp("(")) { vc = []; do { vc.push(s.ident()); } while (s.eatOp(",")); s.expectOp(")"); }
      s.expectKw("AS"); return { k: "view", name: vn, cols: vc, q: sqlQuery(s) };
    }
    return sqlQuery(s);
  }

  function SqlRun(tables) { this.T = tables; this.views = {}; }
  SqlRun.prototype.table = function (name, ctes) {
    var lc = name.toLowerCase();
    for (var c = ctes; c; c = c.parent) if (c.map[lc]) return c.map[lc];
    for (var k in this.T) if (k.toLowerCase() === lc) return this.T[k];
    for (var v in this.views) if (v.toLowerCase() === lc) { var vw = this.views[v]; var r = this.query(vw.q, null, null); return rename(r, v, vw.cols); }
    throw new Error("unknown table '" + name + "'");
  };
  function rename(r, alias, cols) {
    if (cols && cols.length !== r.cols.length) throw new Error(alias + ": " + cols.length + " column names for " + r.cols.length + " columns");
    return { name: alias, cols: r.cols.map(function (c, i) { return { name: cols ? cols[i] : c.name, rel: alias }; }), rows: r.rows };
  }
  SqlRun.prototype.fromRef = function (ref, env, ctes) {
    if (ref.k === "table") { var t = this.table(ref.name, ctes); return rename(t, ref.alias || ref.name, null); }
    if (ref.k === "subq") return rename(this.query(ref.q, env, ctes), ref.alias, ref.colAlias);
    return this.fromJoin(ref, env, ctes);
  };
  SqlRun.prototype.fromJoin = function (j, env, ctes) {
    var A = this.fromRef(j.a, env, ctes), B = this.fromRef(j.b, env, ctes), self = this;
    var cols = A.cols.map(function (c) { return { name: c.name, rel: c.rel, hidden: c.hidden }; }).concat(B.cols.map(function (c) { return { name: c.name, rel: c.rel, hidden: c.hidden }; }));
    var pairs = [];
    if (j.natural) pairs = common(A, B);
    else if (j.using) pairs = j.using.map(function (nm) {
      var i = A.cols.findIndex(function (c) { return !c.hidden && c.name.toLowerCase() === nm.toLowerCase(); }), k = B.cols.findIndex(function (c) { return !c.hidden && c.name.toLowerCase() === nm.toLowerCase(); });
      if (i < 0 || k < 0) throw new Error("USING column " + nm + " missing"); return [i, k];
    });
    pairs.forEach(function (p) { cols[A.cols.length + p[1]].hidden = true; });
    var X = this.X(ctes), rows = [], usedB = {};
    function ok(x, y) {
      if (j.type === "CROSS") return true;
      if (pairs.length || j.natural || j.using) return pairs.every(function (p) { return cmp("=", x[p[0]], y[p[1]]) === true; });
      if (!j.on) return true;
      return truth(evalE(j.on, { cols: cols, row: x.concat(y), parent: env }, X)) === true;
    }
    var nB = B.cols.map(function () { return null; }), nA = A.cols.map(function () { return null; });
    A.rows.forEach(function (x) {
      var any = false;
      B.rows.forEach(function (y, k) { if (ok(x, y)) { any = true; usedB[k] = 1; rows.push(x.concat(y)); } });
      if (!any && (j.type === "LEFT" || j.type === "FULL")) rows.push(x.concat(nB));
    });
    if (j.type === "RIGHT" || j.type === "FULL") B.rows.forEach(function (y, k) {
      if (usedB[k]) return;
      var row = nA.concat(y);
      pairs.forEach(function (p) { row[p[0]] = y[p[1]]; });
      rows.push(row);
    });
    void self;
    return { cols: cols, rows: rows };
  };
  SqlRun.prototype.X = function (ctes) { var self = this; return { sub: function (q, env) { return self.query(q, env, ctes); } }; };
  SqlRun.prototype.query = function (q, env, ctes, trace) {
    var self = this;
    if (q.k === "select") return this.select(q, env, ctes, trace);
    if (q.k === "set") return this.setop(q, env, ctes);
    var cx = { map: {}, parent: ctes };
    q.ctes.forEach(function (c) { cx.map[c.name.toLowerCase()] = rename(self.query(c.q, env, cx), c.name, c.cols); });
    var res = this.query(q.body, env, cx, trace);
    if (q.order) {
      var X = this.X(cx), src = res.src || res.rows.map(function () { return null; });
      var idx = res.rows.map(function (r, i) { return i; });
      var keys = idx.map(function (i) {
        return q.order.map(function (o) {
          var e = o.e;
          if (e.k === "lit" && typeof e.v === "number") return res.rows[i][e.v - 1];
          if (e.k === "col" && !e.rel) { var oi = res.cols.findIndex(function (c) { return c.name.toLowerCase() === e.name.toLowerCase(); }); if (oi >= 0) return res.rows[i][oi]; }
          var envR = src[i] || { cols: res.cols, row: res.rows[i], parent: env };
          try { return evalE(e, envR, X); } catch (err) { return evalE(e, { cols: res.cols, row: res.rows[i], parent: env }, X); }
        });
      });
      idx.sort(function (a, b) {
        for (var k = 0; k < q.order.length; k++) {
          var x = keys[a][k], y = keys[b][k], c;
          if (x === null && y === null) c = 0; else if (x === null) c = -1; else if (y === null) c = 1; else c = cmp("<", x, y) ? -1 : cmp(">", x, y) ? 1 : 0;
          if (q.order[k].desc) c = -c;
          if (c) return c;
        }
        return a - b;
      });
      res = { cols: res.cols, rows: idx.map(function (i) { return res.rows[i]; }) };
    }
    if (q.limit != null) res = { cols: res.cols, rows: res.rows.slice(q.offset || 0, (q.offset || 0) + q.limit) };
    return res;
  };
  SqlRun.prototype.setop = function (q, env, ctes) {
    var A = this.query(q.a, env, ctes), B = this.query(q.b, env, ctes);
    if (A.cols.length !== B.cols.length) throw new Error(q.op + ": the two queries return " + A.cols.length + " and " + B.cols.length + " columns");
    var rows = [], cb = {};
    B.rows.forEach(function (r) { var k = key(r); cb[k] = (cb[k] || 0) + 1; });
    if (q.op === "UNION") rows = A.rows.concat(B.rows);
    else if (q.op === "INTERSECT") { var c1 = {}; A.rows.forEach(function (r) { var k = key(r); c1[k] = (c1[k] || 0) + 1; if (c1[k] <= (cb[k] || 0)) rows.push(r); }); }
    else { var c2 = {}; A.rows.forEach(function (r) { var k = key(r); c2[k] = (c2[k] || 0) + 1; if (c2[k] > (cb[k] || 0)) rows.push(r); }); }
    if (!q.all) {
      if (q.op === "INTERSECT") rows = dedupe(A.rows).filter(function (r) { return cb[key(r)]; });
      else if (q.op === "EXCEPT") rows = dedupe(A.rows).filter(function (r) { return !cb[key(r)]; });
      else rows = dedupe(rows);
    }
    return { cols: A.cols.map(function (c) { return { name: c.name }; }), rows: rows };
  };
  SqlRun.prototype.select = function (q, env, ctes, trace) {
    var self = this, X = this.X(ctes);
    var F;
    if (!q.from.length) F = { cols: [], rows: [[]] };
    else {
      F = null;
      q.from.forEach(function (it) {
        var R = self.fromRef(it, env, ctes);
        if (!F) { F = { cols: R.cols, rows: R.rows }; return; }
        var rows = []; F.rows.forEach(function (x) { R.rows.forEach(function (y) { rows.push(x.concat(y)); }); });
        F = { cols: F.cols.concat(R.cols), rows: rows };
      });
    }
    if (trace) trace.push({ title: "FROM" + (q.from.length > 1 ? " (Cartesian product of " + q.from.length + " items)" : ""), rel: F });
    var rows = F.rows;
    if (q.where) {
      rows = rows.filter(function (r) { return truth(evalE(q.where, { cols: F.cols, row: r, parent: env }, X)) === true; });
      if (trace) trace.push({ title: "WHERE " + exprText(q.where) + " (keeps rows that are TRUE)", rel: { cols: F.cols, rows: rows } });
    }
    var grouped = !!q.group || q.items.some(function (it) { return hasAgg(it.e); }) || (q.having && hasAgg(q.having));
    var units;   // each unit = env for producing one output row
    if (grouped) {
      var groups = {}, order = [];
      rows.forEach(function (r) {
        var k = q.group ? key(q.group.map(function (g) { return evalE(g, { cols: F.cols, row: r, parent: env }, X); })) : "all";
        if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(r);
      });
      if (!q.group && !order.length) { order.push("all"); groups.all = []; }
      units = order.map(function (k) { var g = groups[k]; return { cols: F.cols, row: g[0] || F.cols.map(function () { return null; }), group: g, parent: env }; });
      if (trace && q.group) trace.push({ title: "GROUP BY " + q.group.map(exprText).join(", ") + " → " + units.length + " group(s)", groups: units.map(function (u) { return { cols: F.cols, rows: u.group }; }) });
      if (q.having) {
        units = units.filter(function (u) { return truth(evalE(q.having, u, X)) === true; });
        if (trace) trace.push({ title: "HAVING " + exprText(q.having) + " → " + units.length + " group(s) remain", groups: units.map(function (u) { return { cols: F.cols, rows: u.group }; }) });
      }
    } else units = rows.map(function (r) { return { cols: F.cols, row: r, parent: env }; });
    // output columns
    var outCols = [], getters = [];
    q.items.forEach(function (it) {
      if (it.e.k === "star") {
        F.cols.forEach(function (c, i) {
          if (c.hidden) return;
          if (it.e.rel && (!c.rel || c.rel.toLowerCase() !== it.e.rel.toLowerCase())) return;
          outCols.push({ name: c.name, rel: c.rel }); getters.push(function (u) { return u.row[i]; });
        });
        if (it.e.rel && !F.cols.some(function (c) { return c.rel && c.rel.toLowerCase() === it.e.rel.toLowerCase(); })) throw new Error("unknown table " + it.e.rel + " in " + it.e.rel + ".*");
        return;
      }
      if (grouped && q.group && !hasAgg(it.e) && it.e.k === "col") {
        var inGroup = q.group.some(function (g) { return g.k === "col" && g.name.toLowerCase() === it.e.name.toLowerCase() && (!g.rel || !it.e.rel || g.rel.toLowerCase() === it.e.rel.toLowerCase()); });
        if (!inGroup) throw new Error("column " + exprText(it.e) + " must appear in GROUP BY or be inside an aggregate");
      }
      if (grouped && !q.group && !hasAgg(it.e) && it.e.k === "col") throw new Error("column " + exprText(it.e) + " is mixed with aggregates without GROUP BY");
      outCols.push({ name: it.as || (it.e.k === "col" ? it.e.name : exprText(it.e)) });
      getters.push(function (u) { return evalE(it.e, u, X); });
    });
    var out = units.map(function (u) { return getters.map(function (g) { return g(u); }); });
    var src = units;
    if (q.distinct) {
      var seen = {}, o2 = [], s2 = [];
      out.forEach(function (r, i) { var k = key(r); if (!seen[k]) { seen[k] = 1; o2.push(r); s2.push(units[i]); } });
      out = o2; src = s2;
    }
    var res = { cols: outCols, rows: out, src: src };
    if (trace) trace.push({ title: "SELECT" + (q.distinct ? " DISTINCT" : "") + " → " + out.length + " row(s)", rel: res });
    return res;
  };
  SqlRun.prototype.exec = function (st, trace) {
    var self = this;
    if (st.k === "query") return { kind: "query", result: this.query(st, null, null, trace) };
    var T = this.T;
    function tbl(name) { for (var k in T) if (k.toLowerCase() === name.toLowerCase()) return T[k]; throw new Error("unknown table '" + name + "'"); }
    var X = this.X(null);
    if (st.k === "view") { this.views[st.name] = st; return { kind: "msg", msg: "View " + st.name + " created." }; }
    if (st.k === "insert") {
      var t = tbl(st.table), ci = st.cols ? st.cols.map(function (c) { var i = t.cols.findIndex(function (x) { return x.name.toLowerCase() === c.toLowerCase(); }); if (i < 0) throw new Error("no column " + c); return i; }) : t.cols.map(function (c, i) { return i; });
      var vals = st.rows ? st.rows.map(function (r) { return r.map(function (e) { return evalE(e, { cols: [], row: [] }, X); }); }) : this.query(st.q, null, null).rows;
      vals.forEach(function (v) { if (v.length !== ci.length) throw new Error("INSERT has " + v.length + " values for " + ci.length + " columns"); var row = t.cols.map(function () { return null; }); ci.forEach(function (i, k) { row[i] = v[k]; }); t.rows.push(row); });
      return { kind: "dml", msg: vals.length + " row(s) inserted into " + t.name + ".", table: clone(t) };
    }
    var t2 = tbl(st.table), alias = st.alias || t2.name, cols = t2.cols.map(function (c) { return { name: c.name, rel: alias }; });
    // set semantics: evaluate every WHERE against the state before the statement
    var snapshot = t2.rows.map(function (r) { return r.slice(); });
    var hits = snapshot.map(function (r) { return !st.where || truth(evalE(st.where, { cols: cols, row: r }, X)) === true; });
    if (st.k === "delete") {
      var n = hits.filter(Boolean).length;
      t2.rows = t2.rows.filter(function (r, i) { return !hits[i]; });
      return { kind: "dml", msg: n + " row(s) deleted from " + t2.name + ".", table: clone(t2) };
    }
    var newVals = snapshot.map(function (r, i) {
      if (!hits[i]) return null;
      return st.sets.map(function (p) { return evalE(p[1], { cols: cols, row: r }, X); });
    });
    var cnt = 0;
    t2.rows.forEach(function (r, i) {
      if (!newVals[i]) return; cnt++;
      st.sets.forEach(function (p, k) { var ci2 = t2.cols.findIndex(function (c) { return c.name.toLowerCase() === p[0].toLowerCase(); }); if (ci2 < 0) throw new Error("no column " + p[0]); r[ci2] = newVals[i][k]; });
    });
    void self;
    return { kind: "dml", msg: cnt + " row(s) updated in " + t2.name + ".", table: clone(t2) };
  };
  function splitStatements(text) {
    var out = [], cur = "", q = null;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { cur += c; if (c === q) q = null; continue; }
      if (c === "'" || c === '"') { q = c; cur += c; continue; }
      if (c === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.filter(function (s) { return s.split("\n").some(function (l) { l = l.trim(); return l && l.indexOf("//") !== 0 && l.indexOf("--") !== 0; }); });
  }
  function copyTables(T) { var o = {}; for (var k in T) o[k] = clone(T[k]); return o; }
  function sql(text, tables, opt) {
    opt = opt || {};
    var run = new SqlRun(opt.inPlace ? tables : copyTables(tables));
    return splitStatements(text).map(function (stText) {
      try {
        var s = new Stream(tokenize(stText.split("\n").filter(function (l) { return l.trim().indexOf("//") !== 0; }).join("\n")));
        var st = sqlStatement(s);
        if (s.peek().t !== "eof") throw new Error("unexpected '" + s.near() + "'");
        var trace = opt.trace ? [] : null;
        var r = run.exec(st, trace);
        r.text = stText; r.trace = trace;
        if (r.result) delete r.result.src;
        return r;
      } catch (err) { return { kind: "error", text: stText, msg: err.message }; }
    });
  }

  /* =====================================================================
     RELATIONAL CALCULUS (TRC and DRC, active-domain evaluation)
     ===================================================================== */
  function calcParse(text) {
    var s = new Stream(tokenize(text));
    s.expectOp("{");
    var q = { targets: [] };
    if (s.isOp("<") || s.isOp("⟨")) {
      q.kind = "DRC"; s.next();
      do { q.targets.push(s.ident()); } while (s.eatOp(","));
      if (!s.eatOp(">")) s.expectOp("⟩");
    } else {
      q.kind = "TRC";
      do {
        var v = s.ident();
        if (s.eatOp(".")) q.targets.push({ v: v, a: s.ident() }); else q.targets.push({ v: v });
      } while (s.eatOp(","));
    }
    s.expectOp("|");
    q.f = fImp(s, q);
    s.expectOp("}");
    if (s.peek().t !== "eof") throw new Error("unexpected '" + s.near() + "' after }");
    return q;
  }
  function fImp(s, q) {
    var l = fOr(s, q);
    if (s.isOp("⇒") || s.isOp("→") || s.isOp("->") || s.isKw("IMPLIES")) { s.next(); return { k: "or", a: { k: "not", a: l }, b: fImp(s, q) }; }
    return l;
  }
  function fOr(s, q) { var l = fAnd(s, q); while (s.isKw("OR") || s.isOp("∨")) { s.next(); l = { k: "or", a: l, b: fAnd(s, q) }; } return l; }
  function fAnd(s, q) { var l = fUn(s, q); while (s.isKw("AND") || s.isOp("∧")) { s.next(); l = { k: "and", a: l, b: fUn(s, q) }; } return l; }
  function fUn(s, q) {
    if (s.isKw("NOT") || s.isOp("¬")) { s.next(); return { k: "not", a: fUn(s, q) }; }
    if (s.isKw("EXISTS") || s.isOp("∃") || s.isKw("FORALL") || s.isOp("∀")) {
      var t = s.next(), ex = t.v === "∃" || t.u === "EXISTS", vars = [], range = null;
      do { vars.push(s.ident()); } while (s.eatOp(","));
      if (s.eatOp("∈") || s.eatKw("IN")) range = s.ident();
      var body;
      if (s.eatOp("(")) { body = fImp(s, q); s.expectOp(")"); } else body = fUn(s, q);
      if (range) {
        var mem = { k: "mem", rel: range, v: vars[0] };
        body = ex ? { k: "and", a: mem, b: body } : { k: "or", a: { k: "not", a: mem }, b: body };
      }
      return { k: ex ? "exists" : "forall", vars: vars, f: body };
    }
    if (s.isOp("(")) {
      // could be a parenthesised formula
      s.next(); var f = fImp(s, q); s.expectOp(")"); return f;
    }
    // atom: R(t) | R(x, y, …) | t ∈ R | term cmp term
    var x = s.peek();
    if (x.t === "id" && s.isOp("(", 1)) {
      s.next(); s.next();
      var args = [];
      do { args.push(cTerm(s)); } while (s.eatOp(","));
      s.expectOp(")");
      if (q.kind === "TRC") { if (args.length !== 1 || args[0].k !== "var") throw new Error("TRC atom " + x.v + "(…) takes one tuple variable"); return { k: "mem", rel: x.v, v: args[0].v }; }
      return { k: "datom", rel: x.v, args: args };
    }
    if (x.t === "id" && s.isOp("∈", 1)) { s.next(); s.next(); return { k: "mem", rel: s.ident(), v: x.v }; }
    var a = cTerm(s), op = s.next();
    if (op.t !== "op" || !CMP[op.v]) throw new Error("expected a comparison near '" + (op.v || "end") + "'");
    return { k: "ccmp", op: op.v === "!=" ? "<>" : op.v, a: a, b: cTerm(s) };
  }
  function cTerm(s) {
    var l = cPrim(s);
    while (s.isOp("+") || s.isOp("-") || s.isOp("*")) { var op = s.next().v; l = { k: "arith", op: op, a: l, b: cPrim(s) }; }
    return l;
  }
  function cPrim(s) {
    var x = s.next();
    if (x.t === "num" || x.t === "str") return { k: "const", v: x.v };
    if (x.t === "id") { if (s.eatOp(".")) return { k: "attr", v: x.v, a: s.ident() }; return { k: "var", v: x.v }; }
    throw new Error("unexpected '" + (x.v || "end") + "' in a calculus term");
  }
  function calc(text, tables) {
    var q = calcParse(text);
    var T = tables, rels = {}; for (var k in T) rels[k.toLowerCase()] = T[k];
    function rel(n) { var r = rels[n.toLowerCase()]; if (!r) throw new Error("unknown relation '" + n + "'"); return r; }
    // constants and active domain
    var dom = [], seen = {};
    function addDom(v) { var k = JSON.stringify(v); if (!seen[k]) { seen[k] = 1; dom.push(v); } }
    Object.keys(T).forEach(function (k) { T[k].rows.forEach(function (r) { r.forEach(function (v) { if (v !== null) addDom(v); }); }); });
    (function walk(f) { if (!f || typeof f !== "object") return; if (f.k === "const") addDom(f.v); for (var k in f) if (f[k] && typeof f[k] === "object") walk(f[k]); })(q.f);
    // TRC: infer each tuple variable's relations from membership atoms
    var tvRel = {};
    (function walk(f) { if (!f || typeof f !== "object") return; if (f.k === "mem") { (tvRel[f.v] = tvRel[f.v] || []); if (tvRel[f.v].indexOf(f.rel) < 0) tvRel[f.v].push(f.rel); } for (var k in f) if (f[k] && typeof f[k] === "object") walk(f[k]); })(q.f);
    function tupleRange(v) {
      var rs = tvRel[v]; if (!rs) throw new Error("tuple variable " + v + " is never bound to a relation");
      var out = [];
      rs.forEach(function (rn) { var r = rel(rn); r.rows.forEach(function (row) { out.push({ rel: r, row: row }); }); });
      return out;
    }
    function term(t, b) {
      if (t.k === "const") return t.v;
      if (t.k === "var") { if (!(t.v in b)) throw new Error("unbound variable " + t.v); return b[t.v]; }
      if (t.k === "attr") {
        var tu = b[t.v]; if (!tu) throw new Error("unbound tuple variable " + t.v);
        var i = tu.rel.cols.findIndex(function (c) { return c.name.toLowerCase() === t.a.toLowerCase(); });
        if (i < 0) return undefined;
        return tu.row[i];
      }
      var a = term(t.a, b), c = term(t.b, b);
      if (a === null || c === null) return null;
      return t.op === "+" ? a + c : t.op === "-" ? a - c : a * c;
    }
    function ev(f, b) {
      switch (f.k) {
        case "and": return ev(f.a, b) && ev(f.b, b);
        case "or": return ev(f.a, b) || ev(f.b, b);
        case "not": return !ev(f.a, b);
        case "mem": var tu = b[f.v]; if (!tu) throw new Error("unbound tuple variable " + f.v); return tu.rel.name.toLowerCase() === f.rel.toLowerCase() || rel(f.rel).rows.some(function (r) { return key(r) === key(tu.row) && r.length === tu.row.length; });
        case "datom": var r = rel(f.rel); if (r.cols.length !== f.args.length) throw new Error(f.rel + " has " + r.cols.length + " attributes, atom gives " + f.args.length); var vals = f.args.map(function (a) { return term(a, b); }); return r.rows.some(function (row) { return row.every(function (v, i) { return v === vals[i]; }); });
        case "ccmp": var x = term(f.a, b), y = term(f.b, b); if (x === undefined || y === undefined) return false; return cmp(f.op, x, y) === true;
        case "exists": return bindAll(f.vars, b, f.f, function (b2) { return ev(f.f, b2); }, true);
        case "forall": return !bindAll(f.vars, b, f.f, function (b2) { return !ev(f.f, b2); }, false);
      }
      throw new Error("bad formula " + f.k);
    }
    function bindAll(vars, b, body, pred, useAtoms) {
      // enumerate bindings for vars (TRC: tuples of the inferred relations; DRC: values, guided by a positive atom when possible)
      if (q.kind === "TRC") {
        var lists = vars.map(tupleRange);
        return rec(0, b);
        function rec(i, bb) { if (i === vars.length) return pred(bb); for (var k = 0; k < lists[i].length; k++) { var b2 = Object.assign({}, bb); b2[vars[i]] = lists[i][k]; if (rec(i + 1, b2)) return true; } return false; }
      }
      var atoms = [];
      if (useAtoms) {
        var conj = []; (function flat(f) { if (f.k === "and") { flat(f.a); flat(f.b); } else conj.push(f); })(body);
        atoms = conj.filter(function (c) { return c.k === "datom"; });
      }
      // bind variables atom by atom: every positive atom of the conjunction must hold, so its rows are the only candidates
      return viaAtoms(vars, b, atoms);
      function viaAtoms(vs, bb, left) {
        if (!vs.length) return pred(bb);
        var k = left.findIndex(function (a) { return a.args.some(function (x) { return x.k === "var" && vs.indexOf(x.v) >= 0; }); });
        if (k < 0) return domRec(vs, 0, bb);
        var atom = left[k], rest = left.slice(0, k).concat(left.slice(k + 1));
        return atomBindings(atom, vs, bb).some(function (partial) {
          return viaAtoms(vs.filter(function (v) { return !(v in partial); }), Object.assign({}, bb, partial), rest);
        });
      }
      function domRec(vs, i, bb) { if (i === vs.length) return pred(bb); for (var k = 0; k < dom.length; k++) { var b2 = Object.assign({}, bb); b2[vs[i]] = dom[k]; if (domRec(vs, i + 1, b2)) return true; } return false; }
    }
    function atomBindings(atom, vars, b) {
      var r = rel(atom.rel), out = [];
      if (r.cols.length !== atom.args.length) throw new Error(atom.rel + " has " + r.cols.length + " attributes, atom gives " + atom.args.length);
      r.rows.forEach(function (row) {
        var bind = {}, ok = true;
        atom.args.forEach(function (a, i) {
          if (!ok) return;
          if (a.k === "var" && vars.indexOf(a.v) >= 0 && !(a.v in b)) { if (a.v in bind && bind[a.v] !== row[i]) ok = false; else bind[a.v] = row[i]; }
          else { var v; try { v = term(a, b); } catch (e) { v = undefined; } if (v !== undefined && v !== row[i]) ok = false; }
        });
        if (ok) out.push(bind);
      });
      return out;
    }
    // free variables / targets
    var out = [], unsafe = [];
    var conjTop = []; (function flat(f) { if (f.k === "and") { flat(f.a); flat(f.b); } else conjTop.push(f); })(q.f);
    function limitedIn(f, v) {
      switch (f.k) {
        case "and": return limitedIn(f.a, v) || limitedIn(f.b, v);
        case "or": return limitedIn(f.a, v) && limitedIn(f.b, v);
        case "exists": return f.vars.indexOf(v) < 0 && limitedIn(f.f, v);
        case "mem": return f.v === v;
        case "datom": return f.args.some(function (a) { return a.k === "var" && a.v === v; });
        default: return false;
      }
    }
    function limited(v) { return limitedIn(q.f, v); }
    var cols, rows = [];
    if (q.kind === "TRC") {
      var tvars = []; q.targets.forEach(function (t) { if (tvars.indexOf(t.v) < 0) tvars.push(t.v); });
      tvars.forEach(function (v) { if (!limited(v)) unsafe.push(v); });
      var lists = tvars.map(tupleRange);
      cols = [];
      q.targets.forEach(function (t) {
        if (t.a) cols.push({ name: t.a, rel: t.v });
        else { var r = rel(tvRel[t.v][0]); r.cols.forEach(function (c) { cols.push({ name: c.name, rel: t.v }); }); }
      });
      (function rec(i, b) {
        if (i === tvars.length) {
          if (ev(q.f, b)) rows.push([].concat.apply([], q.targets.map(function (t) { return t.a ? [term({ k: "attr", v: t.v, a: t.a }, b)] : b[t.v].row; })));
          return;
        }
        lists[i].forEach(function (tu) { var b2 = Object.assign({}, b); b2[tvars[i]] = tu; rec(i + 1, b2); });
      })(0, {});
    } else {
      q.targets.forEach(function (v) { if (!limited(v)) unsafe.push(v); });
      cols = q.targets.map(function (v) { return { name: v }; });
      bindAll(q.targets, {}, q.f, function (b) { if (ev(q.f, b)) rows.push(q.targets.map(function (v) { return b[v]; })); return false; }, true);
    }
    return { kind: q.kind, result: { cols: cols, rows: dedupe(rows) }, unsafe: unsafe, domain: dom.length };
  }

  /* =====================================================================
     FOREIGN-KEY CASCADE SIMULATOR
     ===================================================================== */
  function parseFks(lines) {
    var fks = [];
    lines.forEach(function (l) {
      var m = /^fk\s+(\w+)\s*\(([^)]*)\)\s*(?:->|→)\s*(\w+)\s*\(([^)]*)\)\s*(?:on\s+delete\s+(cascade|set\s+null|set\s+default|restrict|no\s+action))?/i.exec(l.trim());
      if (m) fks.push({ from: m[1], fcols: m[2].split(",").map(function (x) { return x.trim(); }), to: m[3], tcols: m[4].split(",").map(function (x) { return x.trim(); }), act: (m[5] || "no action").toLowerCase().replace(/\s+/g, " ") });
    });
    return fks;
  }
  function cascade(tables, fks, delSpec) {
    var T = copyTables(tables), steps = [];
    var m = /^\s*(\w+)\s*:\s*([\s\S]+)$/.exec(delSpec || "");
    if (!m) throw new Error("data-delete must look like 'Table: condition'");
    var t0 = T[m[1]]; if (!t0) throw new Error("unknown table " + m[1]);
    var cond = parseExpr(new Stream(tokenize(m[2])), {});
    var X = { sub: function () { throw new Error("no subqueries"); } };
    function idx(t, c) { var i = t.cols.findIndex(function (x) { return x.name === c; }); if (i < 0) throw new Error(t.name + " has no column " + c); return i; }
    var queue = [], marked = {}, queued = {}, rejected = null;
    t0.rows.forEach(function (r, i) { if (truth(evalE(cond, { cols: t0.cols, row: r }, X)) === true) { queue.push({ t: t0.name, i: i, why: "matches " + m[2].trim() }); queued[t0.name + "#" + i] = 1; } });
    var order = [];
    while (queue.length && !rejected) {
      var d = queue.shift(), id = d.t + "#" + d.i;
      if (marked[id]) continue;
      marked[id] = 1; order.push(d);
      var t = T[d.t], row = t.rows[d.i];
      steps.push({ act: "delete", table: d.t, row: row.slice(), why: d.why });
      fks.filter(function (f) { return f.to === d.t; }).forEach(function (f) {
        var src = T[f.from]; if (!src) throw new Error("unknown table " + f.from);
        var key = f.tcols.map(function (c) { return row[idx(t, c)]; });
        src.rows.forEach(function (r2, j) {
          if (marked[f.from + "#" + j]) return;
          var queuedRow = queued[f.from + "#" + j];
          var fv = f.fcols.map(function (c) { return r2[idx(src, c)]; });
          if (!fv.every(function (v, k) { return v !== null && v === key[k]; })) return;
          if (f.act === "cascade") { if (queuedRow) return; queued[f.from + "#" + j] = 1; queue.push({ t: f.from, i: j, why: f.from + "(" + f.fcols.join(",") + ") = " + key.join(",") + " references the deleted " + d.t + " tuple (ON DELETE CASCADE)" }); }
          else if (queuedRow) return;   // the row is deleted by this statement anyway: no SET NULL, no RESTRICT violation
          else if (f.act === "set null" || f.act === "set default") { f.fcols.forEach(function (c) { r2[idx(src, c)] = null; }); steps.push({ act: "setnull", table: f.from, row: r2.slice(), why: "ON DELETE SET NULL on " + f.from + "(" + f.fcols.join(",") + ")" }); }
          else rejected = { table: f.from, row: r2.slice(), why: f.from + " tuple still references " + d.t + "(" + key.join(",") + ") and the foreign key is " + f.act.toUpperCase() };
        });
      });
    }
    if (rejected) return { rejected: rejected, steps: steps, tables: tables };
    Object.keys(T).forEach(function (n) { T[n].rows = T[n].rows.filter(function (r, i) { return !marked[n + "#" + i]; }); });
    return { steps: steps, tables: T, deleted: order.length };
  }

  DB.eng.rel = { parseDB: parseDB, ra: ra, sql: sql, calc: calc, cascade: cascade, parseFks: parseFks, tokenize: tokenize, showVal: showVal };

  /* =====================================================================
     RENDERING + WIDGETS
     ===================================================================== */
  function relHTML(r, opt) {
    opt = opt || {};
    var dup = {}; r.cols.forEach(function (c) { if (!c.hidden) dup[c.name] = (dup[c.name] || 0) + 1; });
    var vis = r.cols.map(function (c, i) { return opt.showHidden || !c.hidden ? i : -1; }).filter(function (i) { return i >= 0; });
    var h = '<div class="tbl-wrap"><table class="tbl rel dense">' + (opt.caption ? "<caption>" + opt.caption + "</caption>" : "") + "<thead><tr>" +
      vis.map(function (i) { var c = r.cols[i]; return "<th>" + esc((dup[c.name] > 1 || opt.qualify) && c.rel ? c.rel + "." + c.name : c.name) + "</th>"; }).join("") + "</tr></thead><tbody>";
    if (!r.rows.length) h += '<tr><td colspan="' + Math.max(1, vis.length) + '" class="muted">(empty: 0 tuples)</td></tr>';
    r.rows.forEach(function (row, k) { h += "<tr" + (opt.hl && opt.hl(row, k) ? ' class="hl"' : "") + ">" + vis.map(function (i) { return "<td>" + showVal(row[i]) + "</td>"; }).join("") + "</tr>"; });
    return h + "</tbody></table></div>";
  }
  DB.relHTML = relHTML;
  function countNote(r) { return '<span class="chip c2"><b>' + r.rows.length + "</b> tuple" + (r.rows.length === 1 ? "" : "s") + "</span> " + '<span class="chip c1"><b>' + r.cols.filter(function (c) { return !c.hidden; }).length + "</b> attribute(s)</span>"; }

  function sharedDB(host) {
    var id = host.getAttribute("data-db"), txt = "";
    if (id) { var src = document.getElementById(id); if (!src) throw new Error("no db-data element #" + id); txt = src.textContent + "\n\n"; }
    return txt;
  }
  function dbFromHost(host) {
    var own = host.__src != null ? host.__src : host.textContent;
    host.__src = own;
    var txt = sharedDB(host) + own;
    // body: tables, then --- then queries. If body has no ---, everything not a table is the query.
    var db = parseDB(txt);
    return db;
  }
  function tablesPanel(db) {
    return '<details class="w-tables"><summary>Database (' + db.order.length + " relation" + (db.order.length === 1 ? "" : "s") + ")</summary><div class=\"rel-grid\">" +
      db.order.map(function (n) { return relHTML(db.tables[n], { caption: "<b>" + esc(n) + "</b> (" + db.tables[n].rows.length + ")" }); }).join("") + "</div></details>";
  }
  function editor(query, rows) {
    return '<textarea class="w-textarea q-edit" rows="' + (rows || Math.min(10, Math.max(2, query.split("\n").length + 1))) + '" spellcheck="false">' + esc(query) + "</textarea>" +
      '<div class="w-row"><button class="btn sm run" type="button">▶ Run</button> <button class="btn ghost sm reset" type="button">Reset</button><span class="w-note" style="margin-left:8px">Edit and run your own query.</span></div>';
  }

  /* --- RA --- */
  function raTreeSVG(tree) {
    function toNode(n) {
      var kids = n.op === "rel" ? [] : n.b ? [toNode(n.a), toNode(n.b)] : [toNode(n.a)];
      return { label: raLabel(n), kids: kids, sub: n.res ? n.res.rows.length + " tuple" + (n.res.rows.length === 1 ? "" : "s") : null, cls: n.op === "rel" ? "leaf" : "" };
    }
    var root = toNode(tree);
    var nodes = [], edges = [], k = 0;
    (function walk(n) { var id = "n" + k++; n.id = id; nodes.push({ id: id, label: n.label, sub: n.sub, cls: n.cls }); n.kids.forEach(function (c) { walk(c); edges.push({ from: id, to: c.id }); }); })(root);
    return DB.graphSVG({ nodes: nodes, edges: edges }, { title: "operator tree", mono: true, gapY: 40 });
  }
  DB.register("ra-calc", function (host) {
    var db = dbFromHost(host);
    var query0 = db.rest;
    var body = U.shell(host, "Relational algebra calculator");
    function run(qtext) {
      var out = $(".ra-out", body);
      try {
        var res = ra(qtext, db.tables);
        var h = '<div class="w-section"><h5>Result</h5>' + countNote(res.result) + relHTML(res.result) + "</div>";
        if (res.assigns.length) h += '<div class="w-section"><h5>Named intermediate relations</h5>' + res.assigns.map(function (a) { return relHTML(a.res, { caption: "<b>" + esc(a.name) + "</b>" }); }).join("") + "</div>";
        h += '<div class="w-section"><h5>Operator tree (tuple count under each node)</h5>' + raTreeSVG(res.tree) + "</div>";
        var steps = res.steps.filter(function (n) { return n.op !== "rel"; });
        if (steps.length > 1) h += '<details class="w-section"><summary>Every intermediate result (' + steps.length + ")</summary>" + steps.map(function (n, i) { return relHTML(n.res, { caption: "Step " + (i + 1) + ": <code>" + esc(raLabel(n)) + "</code> → " + n.res.rows.length }); }).join("") + "</details>";
        out.innerHTML = h;
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    body.innerHTML = tablesPanel(db) + editor(query0) + '<div class="ra-out w-out"></div>' +
      '<div class="w-note">Operators: σ[cond](R) π[a,b](R) ρ[S(x,y)](R) γ[g; count(*) as n](R), ∪ ∩ − × ⋈ ⋈[cond] ÷ ⟕ ⟖ ⟗ ⋉ ▷ (ASCII: select project rename union intersect minus cross join divide ljoin rjoin fjoin semijoin antijoin). <code>T ← expr</code> names a result. Set semantics: duplicates are removed.</div>';
    wireEditor(body, query0, run);
  });
  function $(s, r) { return (r || document).querySelector(s); }
  function wireEditor(body, q0, run) {
    var ta = $(".q-edit", body);
    $(".run", body).addEventListener("click", function () { run(ta.value); });
    $(".reset", body).addEventListener("click", function () { ta.value = q0; run(q0); });
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) run(ta.value); });
    run(q0);
  }

  /* --- SQL --- */
  DB.register("sql-run", function (host) {
    var db = dbFromHost(host);
    var q0 = db.rest, steps = host.getAttribute("data-steps") === "1";
    var body = U.shell(host, "SQL runner");
    function run(qtext) {
      var out = $(".sql-out", body);
      var res = sql(qtext, db.tables, { trace: steps });
      out.innerHTML = res.map(function (r, i) {
        var head = res.length > 1 ? '<div class="sql-head">Statement ' + (i + 1) + ": <code>" + esc(r.text.replace(/\s+/g, " ").slice(0, 90)) + (r.text.length > 90 ? "…" : "") + "</code></div>" : "";
        if (r.kind === "error") return head + '<div class="w-err">' + esc(r.msg) + "</div>";
        if (r.kind === "msg") return head + '<div class="w-note">' + esc(r.msg) + "</div>";
        if (r.kind === "dml") return head + '<div class="w-note">' + esc(r.msg) + "</div>" + relHTML(r.table, { caption: "<b>" + esc(r.table.name) + "</b> after the statement" });
        var h = head + countNote(r.result) + relHTML(r.result);
        if (r.trace && r.trace.length) h += '<details class="w-section"><summary>Conceptual evaluation steps</summary>' + r.trace.map(function (t) {
          if (t.groups) return '<div class="sql-step"><b>' + esc(t.title) + "</b>" + t.groups.map(function (g, k) { return relHTML(g, { caption: "group " + (k + 1) + " (" + g.rows.length + " rows)" }); }).join("") + "</div>";
          return '<div class="sql-step"><b>' + esc(t.title) + "</b>" + relHTML(t.rel, { qualify: true }) + "</div>";
        }).join("") + "</details>";
        return h;
      }).join('<hr class="w-hr">');
    }
    body.innerHTML = tablesPanel(db) + editor(q0) + '<div class="sql-out w-out"></div>' +
      '<div class="w-note">Bag semantics; NULL comparisons are UNKNOWN and WHERE keeps only TRUE. Separate several statements with <code>;</code> (INSERT / UPDATE / DELETE / CREATE VIEW run on a private copy).</div>';
    wireEditor(body, q0, run);
  });

  /* --- calculus --- */
  DB.register("trc-calc", function (host) {
    var db = dbFromHost(host);
    var q0 = db.rest;
    var body = U.shell(host, "Relational calculus evaluator");
    function run(qtext) {
      var out = $(".calc-out", body);
      var qs = qtext.split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      out.innerHTML = qs.map(function (qt) {
        try {
          var r = calc(qt.replace(/\n/g, " "), db.tables);
          return '<div class="sql-head"><code>' + esc(qt.replace(/\s+/g, " ")) + "</code></div>" +
            '<span class="chip c4"><b>' + r.kind + "</b></span> " + countNote(r.result) +
            (r.unsafe.length ? '<div class="w-err">Unsafe: variable(s) ' + esc(r.unsafe.join(", ")) + " are not limited by a positive relation atom — the true answer could be infinite. Shown: evaluation over the active domain (" + r.domain + " values).</div>" : "") +
            relHTML(r.result);
        } catch (err) { return '<div class="w-err">' + esc(err.message) + "</div>"; }
      }).join('<hr class="w-hr">');
    }
    body.innerHTML = tablesPanel(db) + editor(q0) + '<div class="calc-out w-out"></div>' +
      '<div class="w-note">TRC: <code>{ t | Student(t) ∧ t.dept = \'CS\' }</code>, <code>{ t.name | … }</code>, <code>∃ s ∈ Enroll (…)</code>, <code>∀ c (Course(c) ⇒ …)</code>. DRC: <code>{ &lt;n&gt; | ∃ i, d (Student(i, n, d) ∧ d = \'CS\') }</code>. ASCII: exists forall and or not implies. Separate several queries with a blank line.</div>';
    wireEditor(body, q0, run);
  });

  /* --- FK cascade --- */
  DB.register("fk-cascade", function (host) {
    var db = dbFromHost(host);
    var fks = parseFks(db.rest.split("\n"));
    var spec = host.getAttribute("data-delete") || "";
    var body = U.shell(host, "Referential actions: ON DELETE simulator");
    function run(sp) {
      var out = $(".fk-out", body);
      try {
        var r = cascade(db.tables, fks, sp);
        var h = '<ol class="steps">' + r.steps.map(function (s) { return "<li><b>" + (s.act === "delete" ? "Delete" : "Set NULL in") + " " + esc(s.table) + "</b> tuple (" + s.row.map(showVal).join(", ") + ") — " + esc(s.why) + "</li>"; }).join("") + "</ol>";
        if (r.rejected) h += '<div class="w-err">Rejected: ' + esc(r.rejected.why) + ". The whole DELETE is rolled back; no tuple is removed.</div>";
        else h += '<div class="w-note"><b>' + r.deleted + "</b> tuple(s) deleted in total.</div>" + '<div class="rel-grid">' + db.order.map(function (n) { return relHTML(r.tables[n], { caption: "<b>" + esc(n) + "</b> after (" + r.tables[n].rows.length + ")" }); }).join("") + "</div>";
        out.innerHTML = h;
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    body.innerHTML = tablesPanel(db) + '<div class="w-note">' + fks.map(function (f) { return "<code>" + esc(f.from + "(" + f.fcols.join(",") + ") → " + f.to + "(" + f.tcols.join(",") + ") ON DELETE " + f.act.toUpperCase()) + "</code>"; }).join("<br>") + "</div>" +
      '<div class="w-row">' + U.field("Delete from ", '<input type="text" class="fk-spec" value="' + esc(spec) + '" style="min-width:220px">') + ' <button class="btn sm run" type="button">▶ Delete</button></div><div class="fk-out w-out"></div>';
    $(".run", body).addEventListener("click", function () { run($(".fk-spec", body).value); });
    run(spec);
  });

  /* ---------------- validators (tools/check_widgets.js) ---------------- */
  function vdb(text, a) {
    var shared = a && a["data-db"] && DB.__sharedDB ? DB.__sharedDB[a["data-db"]] || "" : "";
    if (a && a["data-db"] && !shared && DB.__sharedDB) return { errs: ["data-db=" + a["data-db"] + " not found on the page"] };
    var db = parseDB(shared + "\n\n" + text);
    return { db: db, errs: checkDB(db) };
  }
  DB.validate["ra-calc"] = function (text, a) {
    var v = vdb(text, a); if (v.errs.length) return v.errs;
    try { ra(v.db.rest, v.db.tables); return []; } catch (e) { return [e.message]; }
  };
  DB.validate["sql-run"] = function (text, a) {
    var v = vdb(text, a); if (v.errs.length) return v.errs;
    if (!v.db.rest) return ["no SQL after ---"];
    return sql(v.db.rest, v.db.tables).filter(function (r) { return r.kind === "error" && !/^-- expect-error/m.test(r.text); }).map(function (r) { return r.msg + " in: " + r.text.slice(0, 60); });
  };
  DB.validate["trc-calc"] = function (text, a) {
    var v = vdb(text, a); if (v.errs.length) return v.errs;
    var errs = [];
    v.db.rest.split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (qt) { try { calc(qt.replace(/\n/g, " "), v.db.tables); } catch (e) { errs.push(e.message); } });
    return errs;
  };
  DB.validate["fk-cascade"] = function (text, a) {
    var v = vdb(text, a); if (v.errs.length) return v.errs;
    try { cascade(v.db.tables, parseFks(v.db.rest.split("\n")), a["data-delete"]); return []; } catch (e) { return [e.message]; }
  };
})();
