/* =====================================================================
   GATE CSE · Discrete Mathematics — algebraic structures (dm-alg.js)
   ---------------------------------------------------------------------
   DM.eng.alg:
     parse(text)          → structure S = { name, els: [labels], mul(a, b) → label | null, opSym, note, sample }
                            text: "Z6 +", "Z7 *", "U(10)", "Z8 * on {1,3,5,7}", "Z12 + on {0,4,8}", "S3", "S4", "D4",
                            "V4" / "K4" / "Klein", "set {…} op a*b := expr", "set Z sample -6..6 op a*b := expr",
                            or a Cayley table: "table e a b" + rows "e: e a b".
     analyse(S)           → { closed, closeWhy, assoc, assocWhy, identity (label | null), inverses {a: b | null},
                              commutative, commWhy, idempotents, kind, orders {a: k | null}, isGroup, cyclic,
                              generators, table (labels or null for undefined) }
     subgroups(S, A)      → [{ els: [labels], gens: [labels] }] sorted by size (groups with ≤ 32 elements)
     generated(S, gens)   → [labels] (closure under the operation)
     cosets(S, A, H)      → { isSubgroup, left: [[labels]], right: [[labels]], normal, index }
     perm helpers: cycleStr(p) (1-based cycle notation), composition right-to-left (στ)(x) = σ(τ(x))
   Widget: .group-calc
   ===================================================================== */
(function () {
  "use strict";
  var DM = window.DM, U = DM.util, esc = U.esc;
  function uerr(m) { return U.uerr ? U.uerr(m) : new Error(m); }
  function SETS() { return DM.eng.sets; }

  /* ---------------- builders ---------------- */
  function gcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return Math.abs(a); }
  function modS(n, op, subset) {
    var els = subset || (function () { var o = []; for (var i = 0; i < n; i++) o.push(String(i)); return o; })();
    els.forEach(function (x) { if (!/^-?\d+$/.test(x)) throw uerr("Z" + n + ": element " + x + " is not an integer"); });
    var f = op === "+" ? function (a, b) { return (a + b) % n; } : function (a, b) { return (a * b) % n; };
    var inSet = {}; els.forEach(function (x) { inSet[String(((+x % n) + n) % n)] = x; });
    return {
      name: (subset ? "{" + els.join(", ") + "}" : "Z" + n) + " under " + (op === "+" ? "+" : "×") + " mod " + n,
      els: els, opSym: op === "+" ? "+" : "×",
      mul: function (a, b) { var v = String(f(((+a % n) + n) % n, ((+b % n) + n) % n)); return v in inSet ? inSet[v] : null; },
      raw: function (a, b) { return String(f(((+a % n) + n) % n, ((+b % n) + n) % n)); }
    };
  }
  function units(n) { var o = []; for (var i = 1; i < n; i++) if (gcd(i, n) === 1) o.push(String(i)); if (n === 1) o.push("0"); return o; }
  function cycleStr(p) {
    var n = p.length, seen = [], parts = [];
    for (var i = 0; i < n; i++) {
      if (seen[i] || p[i] === i) continue;
      var c = [], j = i;
      while (!seen[j]) { seen[j] = true; c.push(j + 1); j = p[j]; }
      parts.push("(" + c.join(" ") + ")");
    }
    return parts.length ? parts.join("") : "e";
  }
  function permGroup(perms, labels, name, note) {
    var key = function (p) { return p.join(","); }, byKey = {};
    perms.forEach(function (p, i) { byKey[key(p)] = labels[i]; });
    var lab2p = {}; labels.forEach(function (l, i) { lab2p[l] = perms[i]; });
    return {
      name: name, els: labels, opSym: "∘", note: note,
      mul: function (a, b) { var p = lab2p[a], q = lab2p[b]; var r = q.map(function (x) { return p[x]; }); var k = byKey[key(r)]; return k == null ? null : k; }
    };
  }
  function symmetric(n) {
    if (n < 1 || n > 5) throw uerr("S_n is supported for 1 ≤ n ≤ 5");
    var out = [];
    (function rec(a, used) {
      if (a.length === n) { out.push(a.slice()); return; }
      for (var i = 0; i < n; i++) if (!used[i]) { used[i] = 1; a.push(i); rec(a, used); a.pop(); used[i] = 0; }
    })([], []);
    out.sort(function (p, q) { return order(p) - order(q) || cycleStr(p).localeCompare(cycleStr(q)); });
    function order(p) { var e = p.map(function (_, i) { return i; }), r = p.slice(), k = 1; while (r.join() !== e.join()) { r = r.map(function (x) { return p[x]; }); k++; } return k; }
    return permGroup(out, out.map(cycleStr), "S" + n + " (permutations of {1…" + n + "})", "Product στ means apply τ first, then σ (right-to-left), as in Gallian / Rosen.");
  }
  function dihedral(n) {
    if (n < 3 || n > 10) throw uerr("D_n is supported for 3 ≤ n ≤ 10 (symmetries of a regular n-gon, 2n elements)");
    var perms = [], labels = [], sup = ["", "", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
    for (var k = 0; k < n; k++) { var p = []; for (var i = 0; i < n; i++) p.push((i + k) % n); perms.push(p); labels.push(k === 0 ? "e" : "r" + sup[k]); }
    for (k = 0; k < n; k++) { p = []; for (i = 0; i < n; i++) p.push((n - (i + k) % n) % n); perms.push(p); labels.push("s" + (k === 0 ? "" : "r" + sup[k])); }
    return permGroup(perms, labels, "D" + n + " (symmetries of a regular " + n + "-gon, order " + 2 * n + ")", "r = rotation by 360°/" + n + ", s = a reflection; xy means apply y first. Relations: rⁿ = e, s² = e, rs = sr⁻¹.");
  }
  function klein() {
    var T = { e: { e: "e", a: "a", b: "b", c: "c" }, a: { e: "a", a: "e", b: "c", c: "b" }, b: { e: "b", a: "c", b: "e", c: "a" }, c: { e: "c", a: "b", b: "a", c: "e" } };
    return { name: "Klein four-group V4", els: ["e", "a", "b", "c"], opSym: "·", mul: function (x, y) { return T[x][y]; } };
  }
  function parse(text) {
    var lines = U.srcText({ textContent: text }), m;
    if (!lines.length) throw uerr("empty structure");
    var first = lines[0];
    if (/^table\b/i.test(first)) {
      var head = first.replace(/^table\s*/i, "").split(/[\s,]+/).filter(Boolean), T = {};
      if (!head.length) throw uerr("table needs the element list: table e a b …");
      lines.slice(1).forEach(function (l) {
        var mm = /^(\S+?)\s*[:|]\s*(.+)$/.exec(l);
        if (!mm) throw uerr("table row must look like 'a: a b c', got '" + l + "'");
        var row = mm[2].split(/[\s,]+/).filter(Boolean);
        if (head.indexOf(mm[1]) < 0) throw uerr("row label " + mm[1] + " is not in the header");
        if (row.length !== head.length) throw uerr("row " + mm[1] + " has " + row.length + " entries, expected " + head.length);
        T[mm[1]] = {}; head.forEach(function (h, i) { T[mm[1]][h] = row[i]; });
      });
      head.forEach(function (h) { if (!T[h]) throw uerr("missing row for " + h); });
      return { name: "Cayley table on {" + head.join(", ") + "}", els: head, opSym: "∗", mul: function (a, b) { var v = T[a][b]; return head.indexOf(v) >= 0 ? v : null; }, raw: function (a, b) { return T[a][b]; } };
    }
    if (lines.length > 1) throw uerr("one structure per widget (or a Cayley table starting with 'table')");
    var l = first;
    if ((m = /^\(?\s*Z_?(\d+)\s*,?\s*([+*×·])\s*\)?(?:\s+on\s+(.+))?$/i.exec(l))) {
      var n = +m[1]; if (n < 1 || n > 60) throw uerr("Z_n supports 1 ≤ n ≤ 60");
      return modS(n, m[2] === "+" ? "+" : "*", m[3] ? SETS().parseElems(m[3]) : null);
    }
    if ((m = /^U\s*\(?\s*(\d+)\s*\)?$/i.exec(l)) || (m = /^Z_?(\d+)\s*\*\s*$/.exec(l))) {
      n = +m[1]; if (n < 1 || n > 200) throw uerr("U(n) supports 1 ≤ n ≤ 200");
      var S = modS(n, "*", units(n)); S.name = "U(" + n + ") = units mod " + n + " under ×"; return S;
    }
    if ((m = /^S\s*_?(\d+)$/i.exec(l))) return symmetric(+m[1]);
    if ((m = /^D\s*_?(\d+)$/i.exec(l))) return dihedral(+m[1]);
    if (/^(V4|K4|klein)$/i.test(l)) return klein();
    if ((m = /^set\s+(.+?)\s+op\s+(.+?)\s*:=\s*(.+)$/i.exec(l))) {
      var setPart = m[1], left = m[2], rule = m[3], sample = false, setName = "";
      var sm = /^(.*?)\s*\bsample\s+(.+)$/i.exec(setPart);
      if (sm) { sample = true; setName = sm[1]; setPart = sm[2]; }
      var els = SETS().parseElems(setPart);
      if (!els.length) throw uerr("the set is empty");
      var lm = /^([A-Za-z_]\w*)\s*(.*?)\s*([A-Za-z_]\w*)$/.exec(left);
      if (!lm) throw uerr("write the operation as a*b := expression");
      var c = DM.expr.compile(rule), va = lm[1], vb = lm[3], sym = lm[2] || "∗";
      var V = function (x) { return /^-?\d+(\.\d+)?$/.test(x) ? +x : x; };
      var inSet = {}; els.forEach(function (x) { inSet[x] = 1; });
      var raw = function (a, b) { var env = {}; env[va] = V(a); env[vb] = V(b); var r = c.fn(env); if (typeof r === "boolean") r = r ? 1 : 0; if (typeof r === "number" && Math.abs(r - Math.round(r)) < 1e-9) r = Math.round(r); return String(r); };
      return {
        name: (sample ? (setName || "infinite set") + " (sampled on {" + els[0] + ", …, " + els[els.length - 1] + "})" : "{" + els.join(", ") + "}") + " with " + va + " " + sym + " " + vb + " = " + rule,
        els: els, opSym: sym, sample: sample, raw: raw, valueOp: true,
        mul: function (a, b) { var r = raw(a, b); return inSet[r] ? r : null; }
      };
    }
    throw uerr("cannot read '" + l + "' — try Z6 +, U(10), S3, D4, V4, set {…} op a*b := …, or a Cayley table");
  }

  /* ---------------- analysis ---------------- */
  function analyse(S) {
    var E = S.els, n = E.length, R = { n: n };
    var mul = S.mul, val = S.raw || function (a, b) { var r = mul(a, b); return r == null ? "?" : r; };
    var T = E.map(function (a) { return E.map(function (b) { return mul(a, b); }); });
    R.table = T;
    R.rawTable = E.map(function (a) { return E.map(function (b) { var r = mul(a, b); return r != null ? r : val(a, b); }); });
    // closure
    R.closed = true; R.closeWhy = "";
    for (var i = 0; i < n && R.closed; i++) for (var j = 0; j < n; j++) if (T[i][j] == null) { R.closed = false; R.closeWhy = E[i] + " " + S.opSym + " " + E[j] + " = " + val(E[i], E[j]) + " is not in the set"; break; }
    if (S.sample) { R.closed = true; R.closeWhy = "assumed (infinite set; values outside the sample window are allowed)"; }
    // associativity
    var prod = S.valueOp ? function (a, b) { return S.raw(a, b); } : function (a, b) { return a == null || b == null ? null : mul(a, b); };
    R.assoc = true; R.assocWhy = "";
    if (!R.closed && !S.valueOp) { R.assoc = null; R.assocWhy = "not checked (operation not closed)"; }
    else {
      outer: for (i = 0; i < n; i++) for (j = 0; j < n; j++) for (var k = 0; k < n; k++) {
        var l1 = prod(prod(E[i], E[j]), E[k]), r1 = prod(E[i], prod(E[j], E[k]));
        if (l1 == null || r1 == null) continue;
        if (l1 !== r1) { R.assoc = false; R.assocWhy = "(" + E[i] + " " + S.opSym + " " + E[j] + ") " + S.opSym + " " + E[k] + " = " + l1 + " but " + E[i] + " " + S.opSym + " (" + E[j] + " " + S.opSym + " " + E[k] + ") = " + r1; break outer; }
      }
    }
    // commutativity
    R.commutative = true; R.commWhy = "";
    for (i = 0; i < n && R.commutative; i++) for (j = i + 1; j < n; j++) { if (val(E[i], E[j]) !== val(E[j], E[i])) { R.commutative = false; R.commWhy = E[i] + " " + S.opSym + " " + E[j] + " = " + val(E[i], E[j]) + " but " + E[j] + " " + S.opSym + " " + E[i] + " = " + val(E[j], E[i]); break; } }
    // identity and inverse candidates (sample mode: integers in a wider window, since the set is infinite)
    var cand = E;
    if (S.sample && E.every(function (x) { return /^-?\d+$/.test(x); })) {
      var lo = Math.min.apply(null, E.map(Number)), hi = Math.max.apply(null, E.map(Number)), span = hi - lo + 1;
      cand = []; for (var z = lo - 3 * span; z <= hi + 3 * span; z++) cand.push(String(z));
    }
    R.identity = null;
    for (i = 0; i < cand.length; i++) { var ok = true; for (j = 0; j < n; j++) if (val(cand[i], E[j]) !== E[j] || val(E[j], cand[i]) !== E[j]) { ok = false; break; } if (ok) { R.identity = cand[i]; break; } }
    // inverses
    R.inverses = {}; R.allInverses = !!R.identity;
    E.forEach(function (a) {
      var inv = null;
      if (R.identity != null) for (var t = 0; t < cand.length; t++) if (val(a, cand[t]) === R.identity && val(cand[t], a) === R.identity) { inv = cand[t]; break; }
      R.inverses[a] = inv;
      if (inv == null) R.allInverses = false;
    });
    R.idempotents = E.filter(function (a) { return val(a, a) === a; });
    // classification
    if (!R.closed) R.kind = "not closed — not a binary operation on this set";
    else if (!R.assoc) R.kind = R.identity != null ? "magma (groupoid) with identity — not associative" : "magma (groupoid) — not associative";
    else if (R.identity == null) R.kind = (R.commutative ? "commutative " : "") + "semigroup (no identity)";
    else if (!R.allInverses) R.kind = (R.commutative ? "commutative " : "") + "monoid (not a group)";
    else R.kind = R.commutative ? "abelian group" : "non-abelian group";
    R.isGroup = R.closed && R.assoc === true && R.identity != null && R.allInverses;
    R.isMonoid = R.closed && R.assoc === true && R.identity != null;
    // orders (in a monoid: least k ≥ 1 with a^k = e)
    R.orders = {};
    if (R.identity != null && R.closed && !S.sample) {
      E.forEach(function (a) {
        var x = a, k = 1;
        while (x !== R.identity && k <= n + 1) { x = mul(x, a); k++; if (x == null) break; }
        R.orders[a] = x === R.identity ? k : null;
      });
    }
    if (R.isGroup && !S.sample) {
      R.generators = E.filter(function (a) { return R.orders[a] === n; });
      R.cyclic = R.generators.length > 0;
    }
    return R;
  }
  function generated(S, gens) {
    var set = {}, list = [], id = null;
    gens.forEach(function (g) { if (!set[g]) { set[g] = 1; list.push(g); } });
    var changed = true;
    while (changed) {
      changed = false;
      for (var i = 0; i < list.length; i++) for (var j = 0; j < list.length; j++) {
        var p = S.mul(list[i], list[j]);
        if (p != null && !set[p]) { set[p] = 1; list.push(p); changed = true; }
      }
    }
    var order = {}; S.els.forEach(function (x, i) { order[x] = i; });
    return list.sort(function (a, b) { return order[a] - order[b]; });
  }
  function subgroups(S, A) {
    A = A || analyse(S);
    if (!A.isGroup) return null;
    if (S.els.length > 64) return null;
    var found = {}, list = [];
    function add(els, gens) { var k = els.join("|"); if (!found[k]) { found[k] = 1; list.push({ els: els, gens: gens }); return true; } return false; }
    add([A.identity], [A.identity]);
    S.els.forEach(function (a) { add(generated(S, [a]), [a]); });
    var changed = true;
    while (changed) {
      changed = false;
      var cur = list.slice();
      for (var i = 0; i < cur.length; i++) for (var j = i + 1; j < cur.length; j++) {
        var g = generated(S, cur[i].els.concat(cur[j].els));
        if (add(g, minimalGens(S, g, cur[i].gens.concat(cur[j].gens)))) changed = true;
      }
    }
    return list.sort(function (a, b) { return a.els.length - b.els.length || a.els.join().localeCompare(b.els.join()); });
  }
  function minimalGens(S, H, gens) {
    var g = gens.filter(function (x, i) { return gens.indexOf(x) === i; });
    for (var i = g.length - 1; i >= 0 && g.length > 1; i--) {
      var t = g.slice(0, i).concat(g.slice(i + 1));
      if (generated(S, t).length === H.length) g = t;
    }
    return g;
  }
  function cosets(S, A, H) {
    var setH = {}; H.forEach(function (h) { setH[h] = 1; });
    var gen = generated(S, H), isSub = A.isGroup && gen.length === H.length && H.indexOf(A.identity) >= 0;
    var res = { isSubgroup: isSub };
    if (!isSub) { res.why = !A.isGroup ? "the structure is not a group" : (H.indexOf(A.identity) < 0 ? "H does not contain the identity" : "H is not closed (it generates " + gen.length + " elements)"); return res; }
    function part(left) {
      var seen = {}, out = [];
      S.els.forEach(function (a) {
        if (seen[a]) return;
        var c = H.map(function (h) { return left ? S.mul(a, h) : S.mul(h, a); });
        var ord = {}; S.els.forEach(function (x, i) { ord[x] = i; });
        c.sort(function (x, y) { return ord[x] - ord[y]; });
        c.forEach(function (x) { seen[x] = 1; });
        out.push({ rep: a, els: c });
      });
      return out;
    }
    res.left = part(true); res.right = part(false);
    var key = function (cs) { return cs.map(function (c) { return c.els.join("|"); }).sort().join(" / "); };
    res.normal = key(res.left) === key(res.right);
    res.index = res.left.length;
    return res;
  }

  /* ---------------- widget ---------------- */
  function sec(title, html) { return '<div class="w-section"><h5>' + title + "</h5>" + html + "</div>"; }
  function verdicts(list) {
    return '<div class="verdict-row">' + list.map(function (p) { return '<span class="' + (p.ok ? "yes" : "no") + '" title="' + esc(p.why || "") + '">' + (p.ok ? "✓ " : "✗ ") + esc(p.name) + "</span>"; }).join("") + "</div>";
  }
  function splitList(s) { s = String(s).trim(); if (/^\{.*\}$/.test(s)) s = s.slice(1, -1); return SETS().splitTop(s, ","); }
  function render(text, out, host) {
    var S = parse(text), A = analyse(S), E = S.els, n = E.length;
    var show = (host.getAttribute("data-show") || "table props orders subgroups cosets").split(/[\s,]+/);
    var h = "<p><b>" + esc(S.name) + "</b> · " + n + " element" + (n === 1 ? "" : "s") + "</p>" + (S.note ? '<div class="w-note">' + esc(S.note) + "</div>" : "");
    if (show.indexOf("table") >= 0 && n <= 30) {
      var t = '<div class="tbl-wrap"><table class="cayley"><thead><tr><th class="op">' + esc(S.opSym) + "</th>" + E.map(function (x) { return "<th" + (x === A.identity ? ' class="id"' : "") + ">" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>";
      E.forEach(function (a, i) {
        t += "<tr><th" + (a === A.identity ? ' class="id"' : "") + ">" + esc(a) + "</th>" + E.map(function (b, j) {
          var v = A.table[i][j], cls = v == null ? "out" : (v === A.identity ? "e" : "");
          return '<td class="' + cls + '">' + esc(v == null ? A.rawTable[i][j] : v) + "</td>";
        }).join("") + "</tr>";
      });
      t += "</tbody></table></div>";
      h += sec("Cayley table" + (S.sample ? " (sample window)" : ""), t + '<div class="w-note">Row a, column b holds a ' + esc(S.opSym) + " b." + (A.identity != null ? " Identity entries are highlighted." : "") + (!A.closed ? " Red entries fall outside the set." : "") + "</div>");
    }
    if (show.indexOf("props") >= 0) {
      var inv = E.filter(function (a) { return A.inverses[a] == null; });
      var v = [
        { name: "Closure", ok: A.closed, why: A.closeWhy },
        { name: "Associative", ok: A.assoc === true, why: A.assocWhy },
        { name: "Identity" + (A.identity != null ? " e = " + A.identity : ""), ok: A.identity != null },
        { name: "Inverses", ok: A.allInverses },
        { name: "Commutative", ok: A.commutative, why: A.commWhy }
      ];
      var notes = [];
      if (!A.closed) notes.push("Not closed: " + A.closeWhy);
      if (A.assoc === false) notes.push("Not associative: " + A.assocWhy);
      if (A.assoc === null) notes.push("Associativity " + A.assocWhy);
      if (A.identity == null) notes.push("No element e with e " + S.opSym + " a = a " + S.opSym + " e = a for every a.");
      else if (inv.length) notes.push("No inverse for: " + inv.join(", ") + (S.sample ? " (no integer inverse found)" : ""));
      if (!A.commutative) notes.push("Not commutative: " + A.commWhy);
      if (S.sample) notes.push("Infinite set: axioms are checked on the sample window; closure is assumed; identity and inverses are searched among integers in a wider window.");
      h += sec("Axioms", verdicts(v) + "<p>Structure: <b>" + esc(A.kind) + "</b></p>" + (notes.length ? "<ul>" + notes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") +
        "<p>Idempotents (a " + esc(S.opSym) + " a = a): " + esc("{" + A.idempotents.join(", ") + "}") + "</p>");
    }
    if (show.indexOf("orders") >= 0 && A.identity != null && A.closed && !S.sample) {
      h += sec("Element orders" + (A.isGroup ? " and inverses" : ""), U.table(["Element", "Order", "Inverse", "Generates"], E.map(function (a) {
        var g = A.orders[a] != null ? generated(S, [a]) : null;
        return [esc(a), A.orders[a] != null ? String(A.orders[a]) : "—", A.inverses[a] != null ? esc(A.inverses[a]) : "—", g ? esc("⟨" + a + "⟩ = {" + g.join(", ") + "}") : "—"];
      })) + (A.isGroup ? "<p>" + (A.cyclic ? '<span class="ok">Cyclic</span>: ' + A.generators.length + " generator" + (A.generators.length === 1 ? "" : "s") + " {" + esc(A.generators.join(", ")) + "}" : '<span class="bad">Not cyclic</span>: no element has order ' + n) + ". Every element order divides |G| = " + n + " (Lagrange).</p>" : ""));
    }
    if (show.indexOf("subgroups") >= 0 && A.isGroup && !S.sample) {
      var sg = subgroups(S, A);
      if (sg) {
        var lab = sg.map(function (H) { return H.els.length <= 4 ? "{" + H.els.join(",") + "}" : (H.els.length === n ? "G" : "⟨" + H.gens.join(",") + "⟩"); });
        var cov = [];
        sg.forEach(function (H, i) { sg.forEach(function (K, j) {
          if (i === j || H.els.length >= K.els.length || K.els.length % H.els.length) return;
          if (!H.els.every(function (x) { return K.els.indexOf(x) >= 0; })) return;
          var mid = sg.some(function (M, k) { return k !== i && k !== j && M.els.length > H.els.length && M.els.length < K.els.length && H.els.every(function (x) { return M.els.indexOf(x) >= 0; }) && M.els.every(function (x) { return K.els.indexOf(x) >= 0; }); });
          if (!mid) cov.push([i, j]);
        }); });
        h += sec("Subgroups (" + sg.length + ")", U.table(["Order", "Subgroup", "Generated by", "Normal?"], sg.map(function (H) {
          var c = cosets(S, A, H.els);
          return [String(H.els.length), esc("{" + H.els.join(", ") + "}"), esc("⟨" + H.gens.join(", ") + "⟩"), c.normal ? "yes" : "no"];
        })) + (sg.length <= 40 ? '<div class="hasse-fig">' + SETS().hasseSVG(lab, cov, { title: "subgroup lattice" }) + '</div><div class="w-note">Subgroup lattice (ordered by ⊆). Orders of all subgroups divide ' + n + ".</div>" : ""));
      }
    }
    var hAttr = host.getAttribute("data-h");
    if (show.indexOf("cosets") >= 0 && hAttr) {
      var H = splitList(hAttr);
      H.forEach(function (x) { if (E.indexOf(x) < 0) throw uerr("data-h element " + x + " is not in the structure"); });
      var C = cosets(S, A, H);
      if (!C.isSubgroup) h += sec("Cosets of H = " + '<span class="nt">{' + esc(H.join(", ")) + "}</span>", '<p class="bad">H is not a subgroup: ' + esc(C.why) + ".</p>");
      else {
        var row = function (cs, left) { return cs.map(function (c) { return '<span class="coset">' + esc(left ? c.rep + "H" : "H" + c.rep) + " = {" + esc(c.els.join(", ")) + "}</span>"; }).join(""); };
        h += sec("Cosets of H = " + '<span class="nt">{' + esc(H.join(", ")) + "}</span>", "<p>Left cosets:</p><div class=\"cosets\">" + row(C.left, true) + "</div>" +
          (A.commutative ? "" : "<p>Right cosets:</p><div class=\"cosets\">" + row(C.right, false) + "</div>") +
          "<p>Index [G : H] = |G| / |H| = " + n + " / " + H.length + " = <b>" + C.index + "</b>; H is " + (C.normal ? '<span class="ok">normal</span> (left cosets = right cosets)' : '<span class="bad">not normal</span>') + ".</p>");
      }
    }
    out.innerHTML = h;
  }
  DM.register("group-calc", function (host) {
    var text = U.widgetSrc(host), body = U.shell(host, "Algebraic structure checker");
    U.editor(body, text, function (t, out) { render(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });
  DM.validate["group-calc"] = function (text, a) {
    try {
      var S = parse(SETS().withShared(text, a));
      if (a && a["data-h"]) splitList(a["data-h"]).forEach(function (x) { if (S.els.indexOf(x) < 0) throw new Error("data-h element " + x + " is not in the structure"); });
      return [];
    } catch (e) { return [e.message]; }
  };

  DM.eng.alg = { parse: parse, analyse: analyse, subgroups: subgroups, generated: generated, cosets: cosets, cycleStr: cycleStr, units: units };
})();
