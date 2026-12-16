/* =====================================================================
   GATE CSE · Databases — dependency theory engine (db-fd.js)
   ---------------------------------------------------------------------
   DB.eng.fd:
     parse(text)                    → { attrs: [names], F: [{l: mask, r: mask}], name }
     closure(X, F)                  attribute closure (bitmasks)
     keys(n, F, R?)                 all candidate keys
     superkeyCount(n, F)
     minimalCover(F, attrsCount)    → { cover, steps }
     nf(R, F, n)                    → { nf: "BCNF"|"3NF"|"2NF"|"1NF", violations }
     project(F, S, n)               FDs of F⁺ restricted to S (minimal)
     chase(parts, F, n)             → { lossless, rows: tableau snapshots }
     preserves(parts, F, n)         → per-FD verdicts
     bcnf(R, F, n) / synth3nf(F, n) decomposition algorithms
     holds(rel, lhs, rhs)           does an FD hold in an instance
   Widgets: .fd-calc, .decomp-calc, .fd-inst
   ===================================================================== */
(function () {
  "use strict";
  var DB = window.DB, U = DB.util, esc = U.esc;

  function bits(m) { var o = []; for (var i = 0; m; i++, m >>>= 1) if (m & 1) o.push(i); return o; }
  function pop(m) { var c = 0; while (m) { m &= m - 1; c++; } return c; }
  function sub(a, b) { return (a & b) === a; }   // a ⊆ b

  /* ---------------- parsing ---------------- */
  function splitSide(side, known, single) {
    side = side.trim();
    if (!side) return [];
    var toks = side.split(/[\s,{}]+/).filter(Boolean), out = [];
    toks.forEach(function (t) {
      if (known && known.indexOf(t) >= 0) { out.push(t); return; }
      if (single || (/^[A-Z]+$/.test(t) && !known) || (known && t.split("").every(function (c) { return known.indexOf(c) >= 0; }))) t.split("").forEach(function (c) { out.push(c); });
      else out.push(t);
    });
    return out;
  }
  function parse(text) {
    var lines = [];
    String(text || "").split("\n").forEach(function (l) { l = l.trim(); if (!l || l.indexOf("//") === 0) return; l.split(";").forEach(function (p) { if (p.trim()) lines.push(p.trim()); }); });
    var attrs = null, name = "R", fds = [], single = false;
    lines.forEach(function (l) {
      var m = /^([A-Za-z]\w*)\s*\(([^)]*)\)\s*$/.exec(l);
      if (m && !/->|→/.test(l)) {
        name = m[1];
        if (m[2].indexOf(",") >= 0 || /\s/.test(m[2].trim())) attrs = m[2].split(/[\s,]+/).filter(Boolean);
        else { attrs = m[2].trim().split(""); single = true; }
        if (attrs.every(function (a) { return a.length === 1; })) single = true;
        return;
      }
      var p = l.split(/->|→/);
      if (p.length !== 2) throw new Error("cannot read FD '" + l + "' (use X -> Y)");
      fds.push([p[0], p[1]]);
    });
    var known = attrs ? attrs.slice() : null, all = attrs ? attrs.slice() : [];
    var F = fds.map(function (fd) {
      var L = splitSide(fd[0], known, single), R = splitSide(fd[1], known, single);
      if (!R.length) throw new Error("FD with an empty right side: " + fd.join(" -> "));
      L.concat(R).forEach(function (a) {
        if (all.indexOf(a) < 0) { if (attrs) throw new Error("attribute " + a + " is not in " + name + "(" + attrs.join(", ") + ")"); all.push(a); }
      });
      return { L: L, R: R };
    });
    if (!attrs) all.sort();
    if (all.length > 30) throw new Error("too many attributes (max 30)");
    function mask(list) { return list.reduce(function (m, a) { return m | (1 << all.indexOf(a)); }, 0); }
    return { name: name, attrs: all, F: F.map(function (f) { return { l: mask(f.L), r: mask(f.R) }; }), mask: function (s) { return mask(splitSide(s, all, single)); }, single: single };
  }
  function fmtSet(m, attrs, single) {
    var b = bits(m);
    if (!b.length) return "∅";
    var names = b.map(function (i) { return attrs[i] != null ? attrs[i] : "#" + i; });
    return single !== false && names.every(function (a) { return a.length === 1; }) ? names.join("") : names.join(", ");
  }
  function fmtFD(f, attrs) { return fmtSet(f.l, attrs) + " → " + fmtSet(f.r, attrs); }

  /* ---------------- core algorithms ---------------- */
  function closure(X, F, trace) {
    var c = X, changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < F.length; i++) {
        if (sub(F[i].l, c) && !sub(F[i].r, c)) { if (trace) trace.push({ fd: i, before: c, after: c | F[i].r }); c |= F[i].r; changed = true; }
      }
    }
    return c;
  }
  function implies(F, f) { return sub(f.r, closure(f.l, F)); }
  function keys(n, F, Rm) {
    var R = Rm == null ? (n >= 31 ? -1 >>> 0 : (1 << n) - 1) : Rm;
    var rhs = 0, lhs = 0;
    F.forEach(function (f) { rhs |= f.r & ~f.l; lhs |= f.l; });
    var core = R & ~rhs;                       // never on a (non-trivial) right side → in every key
    var mid = R & rhs & lhs;                   // both sides → may be in a key
    if (sub(R, closure(core, F) | 0) || (closure(core, F) & R) === R) return [core];
    var midB = bits(mid), found = [];
    for (var size = 1; size <= midB.length; size++) {
      combos(midB, size, function (pick) {
        var m = core; pick.forEach(function (i) { m |= 1 << i; });
        if (found.some(function (k) { return sub(k, m); })) return;
        if ((closure(m, F) & R) === R) found.push(m);
      });
    }
    return found;
  }
  function combos(arr, k, fn) {
    var pick = [];
    (function rec(start) {
      if (pick.length === k) { fn(pick.slice()); return; }
      for (var i = start; i < arr.length; i++) { pick.push(arr[i]); rec(i + 1); pick.pop(); }
    })(0);
  }
  function superkeyCount(n, K) {
    // subsets of R (n attributes) containing at least one key: inclusion–exclusion
    var total = 0, m = K.length;
    for (var s = 1; s < (1 << m); s++) {
      var u = 0, c = 0;
      for (var i = 0; i < m; i++) if (s & (1 << i)) { u |= K[i]; c++; }
      total += (c % 2 ? 1 : -1) * Math.pow(2, n - pop(u));
    }
    return total;
  }
  function splitRHS(F) { var o = []; F.forEach(function (f) { bits(f.r & ~f.l).forEach(function (b) { o.push({ l: f.l, r: 1 << b }); }); }); return o; }
  function minimalCover(F, attrs) {
    var steps = [], G = splitRHS(F);
    var triv = F.some(function (f) { return f.r & f.l; });
    steps.push({ title: "1. Split right sides into single attributes" + (triv ? " (trivial parts dropped)" : ""), fds: G.slice() });
    // dedupe
    var seen = {}; G = G.filter(function (f) { var k = f.l + ">" + f.r; if (seen[k]) return false; seen[k] = 1; return true; });
    var notes = [];
    G = G.map(function (f) {
      var l = f.l;
      bits(f.l).forEach(function (b) {
        if (pop(l) < 2 || !(l & (1 << b))) return;
        var smaller = l & ~(1 << b);
        if (sub(f.r, closure(smaller, G))) { notes.push(attrs[b] + " is extraneous in " + fmtFD({ l: l, r: f.r }, attrs) + " because (" + fmtSet(smaller, attrs) + ")⁺ ⊇ " + fmtSet(f.r, attrs)); l = smaller; }
      });
      return { l: l, r: f.r };
    });
    seen = {}; G = G.filter(function (f) { var k = f.l + ">" + f.r; if (seen[k]) return false; seen[k] = 1; return true; });
    steps.push({ title: "2. Remove extraneous left-side attributes", fds: G.slice(), notes: notes.length ? notes : ["none"] });
    var notes2 = [];
    for (var i = 0; i < G.length; i++) {
      var rest = G.slice(0, i).concat(G.slice(i + 1));
      if (implies(rest, G[i])) { notes2.push(fmtFD(G[i], attrs) + " is redundant: (" + fmtSet(G[i].l, attrs) + ")⁺ without it already contains " + fmtSet(G[i].r, attrs)); G = rest; i--; }
    }
    steps.push({ title: "3. Remove redundant FDs", fds: G.slice(), notes: notes2.length ? notes2 : ["none"] });
    var merged = {}, order = [];
    G.forEach(function (f) { if (!(f.l in merged)) { merged[f.l] = 0; order.push(f.l); } merged[f.l] |= f.r; });
    var canon = order.map(function (l) { return { l: +l, r: merged[l] }; });
    return { cover: G, canonical: canon, steps: steps };
  }
  function equivalent(F, G) {
    var a = G.filter(function (g) { return !implies(F, g); }), b = F.filter(function (f) { return !implies(G, f); });
    return { fCoversG: !a.length, gCoversF: !b.length, missingInF: a, missingInG: b };
  }
  function project(F, S) {
    var out = [], sb = bits(S);
    for (var m = 1; m < (1 << sb.length); m++) {
      var X = 0; sb.forEach(function (b, i) { if (m & (1 << i)) X |= 1 << b; });
      var c = closure(X, F) & S & ~X;
      if (c) out.push({ l: X, r: c });
    }
    // minimise: keep FDs whose LHS has no proper subset determining the same attributes
    var G = splitRHS(out).filter(function (f, i, arr) { return !arr.some(function (g) { return g.r === f.r && g.l !== f.l && sub(g.l, f.l); }); });
    var mc = minimalCover(G, []);
    return mc.canonical;
  }
  function nf(Rm, F, n) {
    // F must already be over attributes of R (use project() for sub-schemas)
    var K = keys(n, F, Rm), prime = K.reduce(function (m, k) { return m | k; }, 0);
    var v = { bcnf: [], nf3: [], nf2: [] };
    splitRHS(F).forEach(function (f) {
      if (!sub(f.l, Rm) || !sub(f.r, Rm) || sub(f.r, f.l)) return;
      var superK = (closure(f.l, F) & Rm) === Rm;
      if (!superK) {
        v.bcnf.push(f);
        if (!(f.r & prime)) v.nf3.push(f);
      }
    });
    K.forEach(function (k) {
      bits(k).forEach(function () {});
      var kb = bits(k);
      for (var m = 1; m < (1 << kb.length) - 1; m++) {
        var P = 0; kb.forEach(function (b, i) { if (m & (1 << i)) P |= 1 << b; });
        var dep = closure(P, F) & Rm & ~P & ~prime;
        if (dep && !v.nf2.some(function (x) { return x.l === P && x.r === dep; })) v.nf2.push({ l: P, r: dep, key: k });
      }
    });
    // keep only minimal partial-dependency LHS
    v.nf2 = v.nf2.filter(function (x) { return !v.nf2.some(function (y) { return y !== x && sub(y.l, x.l) && y.l !== x.l && sub(x.r, y.r); }); });
    var level = v.nf2.length ? "1NF" : v.nf3.length ? "2NF" : v.bcnf.length ? "3NF" : "BCNF";
    return { nf: level, keys: K, prime: prime, violations: v };
  }
  function chase(parts, F, n, Rm) {
    var R = Rm == null ? (1 << n) - 1 : Rm, cols = bits(R);
    // cell: "a" (distinguished) or "b<row>"
    var T = parts.map(function (p, i) { var row = {}; cols.forEach(function (c) { row[c] = (p & (1 << c)) ? "a" : "b" + (i + 1); }); return row; });
    var snaps = [{ note: "Initial tableau: a in the columns of Rᵢ, b elsewhere", rows: T.map(function (r) { return Object.assign({}, r); }) }];
    var G = splitRHS(F), changed = true, guard = 0, lossless = false;
    function full() { return T.some(function (r) { return cols.every(function (c) { return r[c] === "a"; }); }); }
    while (changed && !full() && guard++ < 200) {
      changed = false;
      G.forEach(function (f) {
        var ls = bits(f.l), c = bits(f.r)[0];
        for (var i = 0; i < T.length; i++) for (var j = i + 1; j < T.length; j++) {
          if (!ls.every(function (x) { return T[i][x] === T[j][x]; })) continue;
          var x = T[i][c], y = T[j][c];
          if (x === y) continue;
          var keep = x === "a" || y === "a" ? "a" : (x < y ? x : y), drop = keep === x ? y : x;
          T.forEach(function (r) { cols.forEach(function (cc) { if (cc === c && r[cc] === drop) r[cc] = keep; }); });
          changed = true;
          snaps.push({ note: "Apply " + fmtSet(f.l, DB.__fdAttrs || []) + " → " + (DB.__fdAttrs ? DB.__fdAttrs[c] : c) + ": rows " + (i + 1) + " and " + (j + 1) + " agree on the left side, so equate column " + (DB.__fdAttrs ? DB.__fdAttrs[c] : c), rows: T.map(function (r) { return Object.assign({}, r); }) });
        }
      });
    }
    lossless = full();
    return { lossless: lossless, snaps: snaps, cols: cols };
  }
  function preserves(parts, F) {
    return splitRHS(F).map(function (f) {
      var Z = f.l, changed = true;
      while (changed) {
        changed = false;
        parts.forEach(function (Ri) { var t = closure(Z & Ri, F) & Ri; if (!sub(t, Z)) { Z |= t; changed = true; } });
      }
      var inOne = parts.some(function (Ri) { return sub(f.l | f.r, Ri); });
      return { fd: f, ok: sub(f.r, Z), local: inOne, reach: Z };
    });
  }
  function bcnf(Rm, F, n) {
    var out = [], queue = [Rm], log = [], guard = 0;
    while (queue.length && guard++ < 60) {
      var S = queue.shift(), viol = null;
      // prefer listed FDs, then any subset
      splitRHS(F).some(function (f) {
        if (!sub(f.l, S) || !(f.r & S)) return false;
        var c = closure(f.l, F) & S;
        if ((c & ~f.l) && c !== S) { viol = f.l; return true; }
        return false;
      });
      if (viol == null) {
        var sb = bits(S);
        for (var m = 1; m < (1 << sb.length) - 1 && viol == null; m++) {
          var X = 0; sb.forEach(function (b, i) { if (m & (1 << i)) X |= 1 << b; });
          var c2 = closure(X, F) & S;
          if (c2 !== X && c2 !== S) viol = X;
        }
      }
      if (viol == null) { out.push(S); continue; }
      var cl = closure(viol, F) & S, R1 = cl, R2 = viol | (S & ~cl);
      log.push({ from: S, by: { l: viol, r: cl & ~viol }, into: [R1, R2] });
      queue.unshift(R2); queue.unshift(R1);
    }
    return { parts: out, log: log };
  }
  function synth3nf(F, n, Rm) {
    var R = Rm == null ? (1 << n) - 1 : Rm;
    var mc = minimalCover(F, DB.__fdAttrs || []), parts = mc.canonical.map(function (f) { return f.l | f.r; });
    var K = keys(n, F, R), note = [];
    if (!parts.some(function (p) { return K.some(function (k) { return sub(k, p); }); })) { parts.push(K[0]); note.push("no relation contains a candidate key → add one for key " + fmtSet(K[0], DB.__fdAttrs || [])); }
    var covered = parts.reduce(function (m, p) { return m | p; }, 0);
    if (covered !== R) { parts.push(R & ~covered); note.push("attributes in no FD form their own relation"); }
    var kept = parts.filter(function (p, i) { return !parts.some(function (q, j) { return j !== i && sub(p, q) && (p !== q || j < i); }); });
    if (kept.length < parts.length) note.push("dropped relations contained in another");
    return { parts: kept, cover: mc.canonical, note: note };
  }
  function holds(rel, lIdx, rIdx) {
    var seen = {}, bad = [];
    rel.rows.forEach(function (row, i) {
      var k = JSON.stringify(lIdx.map(function (j) { return row[j]; })), v = JSON.stringify(rIdx.map(function (j) { return row[j]; }));
      if (k in seen) { if (seen[k].v !== v) bad.push([seen[k].i, i]); }
      else seen[k] = { v: v, i: i };
    });
    return { ok: !bad.length, pairs: bad };
  }

  DB.eng.fd = { parse: parse, closure: closure, keys: keys, superkeyCount: superkeyCount, minimalCover: minimalCover, equivalent: equivalent, project: project,
    nf: nf, chase: chase, preserves: preserves, bcnf: bcnf, synth3nf: synth3nf, holds: holds, fmtSet: fmtSet, fmtFD: fmtFD, bits: bits, implies: implies };

  /* =====================================================================
     WIDGETS
     ===================================================================== */
  function $(s, r) { return (r || document).querySelector(s); }
  function fdList(F, attrs) { return F.length ? F.map(function (f) { return '<span class="fd">' + esc(fmtFD(f, attrs)) + "</span>"; }).join(" ") : "∅"; }
  function nfBadge(x) { var cls = { BCNF: "c2", "3NF": "c1", "2NF": "c3", "1NF": "c5" }[x]; return '<span class="chip ' + cls + '"><b>' + x + "</b></span>"; }
  function nfReport(P, Rm, F, n) {
    var r = nf(Rm, F, n), A = P.attrs, v = r.violations, h = "";
    h += '<p>Candidate key(s): ' + r.keys.map(function (k) { return '<span class="set">' + esc(fmtSet(k, A)) + "</span>"; }).join(" ") + " · prime attributes: <span class=\"set\">" + esc(fmtSet(r.prime, A)) + "</span></p>";
    h += "<p>Highest normal form: " + nfBadge(r.nf) + "</p><ul>";
    h += "<li><b>2NF</b>: " + (v.nf2.length ? "<span class=\"bad\">violated</span> — partial dependencies " + v.nf2.map(function (x) { return '<span class="fd">' + esc(fmtSet(x.l, A) + " → " + fmtSet(x.r, A)) + "</span> (part of key " + esc(fmtSet(x.key, A)) + ")"; }).join(", ") : "<span class=\"ok\">holds</span> (no non-prime attribute depends on part of a key)") + "</li>";
    h += "<li><b>3NF</b>: " + (v.nf3.length ? "<span class=\"bad\">violated</span> by " + v.nf3.map(function (f) { return '<span class="fd">' + esc(fmtFD(f, A)) + "</span>"; }).join(", ") + " (left side not a superkey, right side non-prime)" : "<span class=\"ok\">holds</span>") + "</li>";
    h += "<li><b>BCNF</b>: " + (v.bcnf.length ? "<span class=\"bad\">violated</span> by " + v.bcnf.map(function (f) { return '<span class="fd">' + esc(fmtFD(f, A)) + "</span>"; }).join(", ") + " (left side not a superkey)" : "<span class=\"ok\">holds</span> (every determinant is a superkey)") + "</li></ul>";
    return h;
  }
  DB.register("fd-calc", function (host) {
    var src = host.textContent, show = (host.getAttribute("data-show") || "closure keys superkeys cover nf").split(/\s+/);
    var body = U.shell(host, "Functional-dependency calculator");
    var xs = host.getAttribute("data-x") || "", gs = host.getAttribute("data-g") || "", ss = host.getAttribute("data-sub") || "";
    body.innerHTML = '<textarea class="w-textarea fd-src" rows="' + Math.min(9, src.trim().split("\n").length + 1) + '" spellcheck="false">' + esc(src.trim()) + "</textarea>" +
      '<div class="w-row">' + U.field("Closure of ", '<input type="text" class="fd-x" value="' + esc(xs) + '" style="width:110px">') +
      (show.indexOf("project") >= 0 ? U.field(" Project onto ", '<input type="text" class="fd-s" value="' + esc(ss) + '" style="width:110px">') : "") +
      ' <button class="btn sm run" type="button">▶ Analyse</button></div>' +
      (show.indexOf("equiv") >= 0 ? '<div class="w-row">' + U.field("Compare with G = ", '<input type="text" class="fd-g" value="' + esc(gs) + '" style="min-width:260px">') + "</div>" : "") +
      '<div class="fd-out w-out"></div><div class="w-note">One FD per line or separated by <code>;</code>: <code>AB -> C</code>. Optional first line <code>R(A, B, C, D)</code>. Multi-letter names: separate with commas.</div>';
    function run() {
      var out = $(".fd-out", body), h = "";
      try {
        var P = parse($(".fd-src", body).value), A = P.attrs, n = A.length, R = (1 << n) - 1, F = P.F;
        DB.__fdAttrs = A;
        h += '<p><b>' + esc(P.name) + "</b>(" + esc(A.join(", ")) + ") · F = " + fdList(F, A) + "</p>";
        var X = $(".fd-x", body).value.trim();
        if (X && show.indexOf("closure") >= 0) {
          var tr = [], xm = P.mask(X), c = closure(xm, F, tr);
          h += '<div class="w-section"><h5>Attribute closure</h5><ol class="steps"><li>Start: ' + esc(fmtSet(xm, A)) + "</li>" +
            tr.map(function (t) { return "<li>Use <span class=\"fd\">" + esc(fmtFD(F[t.fd], A)) + "</span> → " + esc(fmtSet(t.after, A)) + "</li>"; }).join("") + "</ol>" +
            "<p>(" + esc(fmtSet(xm, A)) + ")⁺ = <span class=\"set\">" + esc(fmtSet(c, A)) + "</span> — " + (c === R ? '<span class="ok">superkey</span>' : '<span class="bad">not a superkey</span>') + "</p></div>";
        }
        var K = keys(n, F);
        if (show.indexOf("keys") >= 0) {
          var rhs = 0, lhs = 0; F.forEach(function (f) { rhs |= f.r & ~f.l; lhs |= f.l; });
          h += '<div class="w-section"><h5>Candidate keys</h5><p>Never on a right side (in every key): <span class="set">' + esc(fmtSet(R & ~rhs, A)) + '</span> · only on right sides (in no key): <span class="set">' + esc(fmtSet(rhs & ~lhs, A)) + "</span></p>" +
            "<p><b>" + K.length + "</b> candidate key(s): " + K.map(function (k) { return '<span class="set">' + esc(fmtSet(k, A)) + "</span>"; }).join(" ") +
            " · prime: <span class=\"set\">" + esc(fmtSet(K.reduce(function (m, k) { return m | k; }, 0), A)) + "</span> · non-prime: <span class=\"set\">" + esc(fmtSet(R & ~K.reduce(function (m, k) { return m | k; }, 0), A)) + "</span></p></div>";
        }
        if (show.indexOf("superkeys") >= 0) h += '<div class="w-section"><h5>Superkeys</h5><p>Subsets of the ' + n + " attributes that contain at least one candidate key: <b>" + superkeyCount(n, K) + "</b>" + (K.length === 1 ? " = 2<sup>" + n + " − " + pop(K[0]) + "</sup>" : " (inclusion–exclusion over the " + K.length + " keys)") + "</p></div>";
        if (show.indexOf("cover") >= 0) {
          var mc = minimalCover(F, A);
          h += '<div class="w-section"><h5>Minimal (canonical) cover</h5>' + mc.steps.map(function (s) { return "<p><b>" + esc(s.title) + "</b>: " + fdList(s.fds, A) + "</p>" + (s.notes ? '<ul class="small">' + s.notes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : ""); }).join("") +
            "<p>Canonical form (same left sides merged): " + fdList(mc.canonical, A) + "</p></div>";
        }
        if (show.indexOf("nf") >= 0) h += '<div class="w-section"><h5>Normal form</h5>' + nfReport(P, R, F, n) + "</div>";
        if (show.indexOf("equiv") >= 0) {
          var gtxt = $(".fd-g", body).value.trim();
          if (gtxt) {
            var Q = parse((P.single ? P.name + "(" + A.join("") + ")" : P.name + "(" + A.join(", ") + ")") + "\n" + gtxt.replace(/;/g, "\n"));
            var eq = equivalent(F, Q.F);
            h += '<div class="w-section"><h5>Equivalence of F and G</h5><p>G = ' + fdList(Q.F, A) + "</p><p>F covers G: " + (eq.fCoversG ? '<span class="ok">yes</span>' : '<span class="bad">no</span> (F does not imply ' + fdList(eq.missingInF, A) + ")") +
              " · G covers F: " + (eq.gCoversF ? '<span class="ok">yes</span>' : '<span class="bad">no</span> (G does not imply ' + fdList(eq.missingInG, A) + ")") + "</p><p>Verdict: <b>" + (eq.fCoversG && eq.gCoversF ? "F ≡ G" : eq.fCoversG ? "F covers G only (G ⊂ F⁺)" : eq.gCoversF ? "G covers F only" : "neither covers the other") + "</b></p></div>";
          }
        }
        if (show.indexOf("project") >= 0) {
          var st = $(".fd-s", body).value.trim();
          if (st) {
            var S = P.mask(st), pf = project(F, S);
            h += '<div class="w-section"><h5>FDs projected onto ' + esc(fmtSet(S, A)) + "</h5><p>" + fdList(pf, A) + "</p>" + nfReport(P, S, pf, n) + "</div>";
          }
        }
        out.innerHTML = h;
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    run();
  });

  function tableauHTML(snap, cols, A) {
    return '<table class="ptab"><thead><tr><th></th>' + cols.map(function (c) { return "<th>" + esc(A[c]) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      snap.rows.map(function (r, i) { var all = cols.every(function (c) { return r[c] === "a"; }); return "<tr" + (all ? ' class="hl"' : "") + "><td class=\"st\">R" + (i + 1) + "</td>" + cols.map(function (c) { return '<td class="' + (r[c] === "a" ? "ta" : "tb") + '">' + esc(r[c] === "a" ? "a" + (c + 1) : r[c] + "" + (c + 1)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
  }
  DB.register("decomp-calc", function (host) {
    var src = host.textContent, into = host.getAttribute("data-into") || "", algo = host.getAttribute("data-algo") || "";
    var body = U.shell(host, algo ? (algo === "bcnf" ? "BCNF decomposition" : "3NF synthesis") : "Decomposition tester");
    body.innerHTML = '<textarea class="w-textarea fd-src" rows="' + Math.min(8, src.trim().split("\n").length + 1) + '" spellcheck="false">' + esc(src.trim()) + "</textarea>" +
      '<div class="w-row">' + U.field("Decompose into ", '<input type="text" class="d-into" value="' + esc(into) + '" style="min-width:220px">') +
      U.field(" or run ", U.select("d-algo", [["", "— test the given parts —"], ["bcnf", "BCNF decomposition"], ["3nf", "3NF synthesis"]], algo)) + ' <button class="btn sm run" type="button">▶ Analyse</button></div><div class="d-out w-out"></div>';
    function run() {
      var out = $(".d-out", body);
      try {
        var P = parse($(".fd-src", body).value), A = P.attrs, n = A.length, R = (1 << n) - 1, F = P.F;
        DB.__fdAttrs = A;
        var al = $(".d-algo", body).value, parts, h = "<p>F = " + fdList(F, A) + "</p>";
        if (al === "bcnf") {
          var b = bcnf(R, F, n); parts = b.parts;
          h += '<ol class="steps">' + b.log.map(function (s) { return "<li>" + esc(fmtSet(s.from, A)) + " violates BCNF by <span class=\"fd\">" + esc(fmtSet(s.by.l, A) + " → " + fmtSet(s.by.r, A)) + "</span> → split into " + s.into.map(function (x) { return '<span class="set">' + esc(fmtSet(x, A)) + "</span>"; }).join(" and ") + "</li>"; }).join("") + "</ol>";
        } else if (al === "3nf") {
          var s3 = synth3nf(F, n, R); parts = s3.parts;
          h += "<p>Canonical cover: " + fdList(s3.cover, A) + "</p>" + (s3.note.length ? '<ul class="small">' + s3.note.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "");
        } else parts = $(".d-into", body).value.split(/[;|]/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return P.mask(x.replace(/^\w+\s*\(|\)$/g, "")); });
        if (!parts.length) throw new Error("give the parts, e.g. AB; BC");
        var cov = parts.reduce(function (m, p) { return m | p; }, 0);
        h += "<p><b>" + parts.length + "</b> relation(s): " + parts.map(function (p, i) { return "R" + (i + 1) + '<span class="set">(' + esc(fmtSet(p, A)) + ")</span>"; }).join(" ") + "</p>";
        if (cov !== R) h += '<div class="w-err">Attributes missing from every part: ' + esc(fmtSet(R & ~cov, A)) + " — not a valid decomposition.</div>";
        var ch = chase(parts, F, n, R);
        if (parts.length === 2) {
          var I = parts[0] & parts[1], c = closure(I, F);
          h += "<p>Binary test: R1 ∩ R2 = <span class=\"set\">" + esc(fmtSet(I, A)) + "</span>, its closure <span class=\"set\">" + esc(fmtSet(c, A)) + "</span> " + (sub(parts[0], c) ? "⊇ R1" : sub(parts[1], c) ? "⊇ R2" : "contains neither R1 nor R2") + ".</p>";
        }
        h += '<div class="w-section"><h5>Lossless join (chase): ' + (ch.lossless ? '<span class="ok">LOSSLESS</span>' : '<span class="bad">LOSSY</span>') + "</h5>";
        h += '<details' + (ch.snaps.length <= 4 ? " open" : "") + "><summary>Tableau steps (" + ch.snaps.length + ")</summary>" + ch.snaps.map(function (s) { return '<p class="small">' + esc(s.note) + "</p>" + tableauHTML(s, ch.cols, A); }).join("") + "</details>";
        h += "<p class=\"small\">" + (ch.lossless ? "A row became all a's, so the natural join of the projections gives back exactly R." : "No row became all a's, so some instance produces spurious tuples on the join.") + "</p></div>";
        var pr = preserves(parts, F), lost = pr.filter(function (x) { return !x.ok; });
        h += '<div class="w-section"><h5>Dependency preservation: ' + (lost.length ? '<span class="bad">NOT preserved</span>' : '<span class="ok">preserved</span>') + "</h5><ul>" +
          pr.map(function (x) { return "<li><span class=\"fd\">" + esc(fmtFD(x.fd, A)) + "</span>: " + (x.local ? "inside one part" : x.ok ? "derivable across parts (reach " + esc(fmtSet(x.reach, A)) + ")" : '<span class="bad">lost</span> (from ' + esc(fmtSet(x.fd.l, A)) + " the parts reach only " + esc(fmtSet(x.reach, A)) + ")") + "</li>"; }).join("") + "</ul></div>";
        h += '<div class="w-section"><h5>Normal form of each part</h5><div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Part</th><th>Projected FDs</th><th>Keys</th><th>Highest NF</th></tr></thead><tbody>' +
          parts.map(function (p, i) { var pf = project(F, p), r = nf(p, pf, n); return "<tr><td>R" + (i + 1) + "(" + esc(fmtSet(p, A)) + ")</td><td>" + fdList(pf, A) + "</td><td>" + r.keys.map(function (k) { return esc(fmtSet(k, A)); }).join(", ") + "</td><td>" + nfBadge(r.nf) + "</td></tr>"; }).join("") + "</tbody></table></div></div>";
        out.innerHTML = h;
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    run();
  });

  /* --- does an FD hold in an instance? --- */
  DB.register("fd-inst", function (host) {
    var rel = DB.eng.rel.parseDB(host.textContent), name = rel.order[0], T = rel.tables[name];
    var body = U.shell(host, "Does the FD hold in this instance?");
    var A = T.cols.map(function (c) { return c.name; });
    var fdsTxt = rel.rest;
    body.innerHTML = DB.relHTML(T, { caption: "<b>" + esc(name) + "</b>" }) + '<textarea class="w-textarea fd-src" rows="3" spellcheck="false">' + esc(fdsTxt) + '</textarea><div class="w-row"><button class="btn sm run" type="button">▶ Check</button> <label class="w-field"><input type="checkbox" class="all-fd"> also list every FD X → A (minimal X) that holds</label></div><div class="fi-out w-out"></div>';
    function run() {
      var out = $(".fi-out", body), h = "";
      try {
        var single = A.every(function (a) { return a.length === 1; });
        var P = parse(name + "(" + A.join(", ") + ")\n" + $(".fd-src", body).value);
        h += "<ul>" + P.F.map(function (f) {
          var r = holds(T, bits(f.l), bits(f.r));
          return "<li><span class=\"fd\">" + esc(fmtFD(f, A)) + "</span>: " + (r.ok ? '<span class="ok">holds in this instance</span> (cannot prove it holds on the schema)' : '<span class="bad">violated</span> — rows ' + r.pairs.map(function (p) { return (p[0] + 1) + " & " + (p[1] + 1); }).join(", ") + " agree on the left side but differ on the right") + "</li>";
        }).join("") + "</ul>";
        if ($(".all-fd", body).checked) {
          var n = A.length, list = [];
          for (var a = 0; a < n; a++) for (var m = 0; m < (1 << n); m++) {
            if (m & (1 << a)) continue;
            if (list.some(function (x) { return x.r === (1 << a) && sub(x.l, m); })) continue;
            if (holds(T, bits(m), [a]).ok) list.push({ l: m, r: 1 << a });
          }
          h += "<p>Non-trivial FDs X → A with minimal X that hold here (" + list.length + "):</p><p>" + list.map(function (f) { return '<span class="fd">' + esc(fmtFD(f, A)) + "</span>"; }).join(" ") + "</p>";
        }
        void single;
        out.innerHTML = h;
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    $(".all-fd", body).addEventListener("change", run);
    run();
  });

  DB.validate["fd-calc"] = function (text, a) {
    try {
      var P = parse(text);
      if (a["data-x"]) P.mask(a["data-x"]);
      if (a["data-g"]) parse((P.single ? P.name + "(" + P.attrs.join("") + ")" : P.name + "(" + P.attrs.join(", ") + ")") + "\n" + a["data-g"].replace(/;/g, "\n"));
      if (a["data-sub"]) P.mask(a["data-sub"]);
      return [];
    } catch (e) { return [e.message]; }
  };
  DB.validate["decomp-calc"] = function (text, a) {
    try {
      var P = parse(text);
      if (a["data-into"]) a["data-into"].split(/[;|]/).forEach(function (x) { if (x.trim()) P.mask(x.trim()); });
      else if (!a["data-algo"]) return ["give data-into or data-algo"];
      return [];
    } catch (e) { return [e.message]; }
  };
  DB.validate["fd-inst"] = function (text) {
    try {
      var rel = DB.eng.rel.parseDB(text), T = rel.tables[rel.order[0]];
      if (!T) return ["no table"];
      parse(rel.order[0] + "(" + T.cols.map(function (c) { return c.name; }).join(", ") + ")\n" + rel.rest);
      return [];
    } catch (e) { return [e.message]; }
  };
})();
