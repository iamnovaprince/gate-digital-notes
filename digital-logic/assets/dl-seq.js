/* =====================================================================
   GATE CSE · Digital Logic — sequential circuits engine
   ---------------------------------------------------------------------
   DL.eng.seq  (pure functions, Node-testable)
     FF_IN · ffNext(type, v, q) · ffExcite(type, q, qn) · normType(t)
     parseWave(text) · ffWave(sig, opt)                         (.ff-wave)
     convert(from, to)                                          (.ff-convert)
     parseCircuit(text) · step(c, s, x) · analyse(c, opt) · run(c, start, ins, steps)   (.seq-sim)
     parseFSM(text) · minimizeFSM(m)                            (.fsm-min)
     detector(pattern, type, overlap) · runFSM(m, start, bits)  (.seq-detect)
     designCounter(seq, ff, opt)                                (.counter-design)
     shiftRun(mode, n, opt)                                     (.shift-sim)
     waveSVG(rows, opt) · diagramSVG(nodes, edges, opt)
   Conventions (BLUEPRINT.md): positive-edge FFs by default; first FF named = MSB of the state code;
   ripple FFs (clk = Q0) default to the falling edge of their clock source.
   ===================================================================== */
(function () {
  "use strict";
  var DL = window.DL, U = DL.util, esc = U.esc, Bo = DL.eng.bool;

  /* ---------------- flip-flop basics ---------------- */
  var FF_IN = { D: ["D"], T: ["T"], JK: ["J", "K"], SR: ["S", "R"] };
  var CHAR_EQ = { D: "Q⁺ = D", T: "Q⁺ = T ⊕ Q = TQ′ + T′Q", JK: "Q⁺ = JQ′ + K′Q", SR: "Q⁺ = S + R′Q  (SR = 0)" };
  function normType(t) {
    var s = String(t || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (s === "KJ") s = "JK"; if (s === "RS") s = "SR";
    if (!FF_IN[s]) throw U.uerr("flip-flop type must be D, T, JK or SR (got '" + t + "')");
    return s;
  }
  function ffNext(type, v, q) {
    switch (type) {
      case "D": return v.D;
      case "T": return v.T ^ q;
      case "JK": return (v.J & (1 - q)) | ((1 - v.K) & q);
      case "SR": if (v.S && v.R) return "X"; return v.S | ((1 - v.R) & q);
    }
    throw new Error("bad FF type " + type);
  }
  /* next value when Q may be unknown ("X") */
  function ffNextX(type, v, q) {
    if (q !== "X") return ffNext(type, v, q);
    var a = ffNext(type, v, 0), b = ffNext(type, v, 1);
    return a === b ? a : "X";
  }
  function ffExcite(type, q, qn) {
    switch (type) {
      case "D": return { D: qn };
      case "T": return { T: q ^ qn };
      case "JK": return q === 0 ? { J: qn, K: "X" } : { J: "X", K: 1 - qn };
      case "SR": if (q === 0) return qn ? { S: 1, R: 0 } : { S: 0, R: "X" }; return qn ? { S: "X", R: 0 } : { S: 0, R: 1 };
    }
  }
  function bin(i, n) { return n ? Bo.bin(i, n) : ""; }
  function bit(s, i, n) { return (s >> (n - 1 - i)) & 1; }
  function setBit(s, i, n, v) { var m = 1 << (n - 1 - i); return v ? (s | m) : (s & ~m); }
  function vstr(v) { return v === "X" ? "X" : String(v); }
  function sec(title, html) { return '<div class="w-section"><h5>' + title + "</h5>" + html + "</div>"; }
  function fx(s) { return '<span class="fx">' + esc(s) + "</span>"; }
  function bitCell(v) { return v === 1 || v === "1" ? '<span class="b1">1</span>' : v === "X" ? '<span class="bx">X</span>' : '<span class="b0">0</span>'; }

  /* ================================================================
     TIMING DIAGRAMS
     rows: [{ name, v: [0|1|"X"…], cls, shade: [[i0, i1]…] }]
     opt: { uw, ticks: [boundary idx], marks: [boundary idx], labels: {idx: text} }
     ================================================================ */
  function waveSVG(rows, opt) {
    opt = opt || {};
    var L = 0;
    rows.forEach(function (r) { if (r.v.length > L) L = r.v.length; });
    var uw = opt.uw || Math.max(12, Math.min(40, Math.floor(600 / Math.max(L, 1))));
    var nameW = 0;
    rows.forEach(function (r) { nameW = Math.max(nameW, String(r.name).length * 7.4 + 18); });
    nameW = Math.max(46, Math.round(nameW));
    var rh = 26, gap = 12, top = 22, x0 = nameW;
    var W = x0 + L * uw + 14, H = top + rows.length * (rh + gap) + 4;
    var s = '<svg class="wave-svg" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" role="img" aria-label="Timing diagram">';
    (opt.ticks || []).forEach(function (i) { s += '<line class="tick" x1="' + (x0 + i * uw) + '" y1="' + (top - 6) + '" x2="' + (x0 + i * uw) + '" y2="' + (H - 2) + '"/>'; });
    (opt.marks || []).forEach(function (i) { s += '<line class="edge-mark" x1="' + (x0 + i * uw) + '" y1="' + (top - 6) + '" x2="' + (x0 + i * uw) + '" y2="' + (H - 2) + '"/>'; });
    var labs = opt.labels || {};
    Object.keys(labs).forEach(function (k) { s += '<text class="txt tiny muted" text-anchor="middle" x="' + (x0 + k * uw) + '" y="' + (top - 9) + '">' + esc(labs[k]) + "</text>"; });
    rows.forEach(function (r, ri) {
      var y0 = top + ri * (rh + gap), hi = y0 + 3, lo = y0 + rh - 3;
      s += '<text class="txt small bold mono" text-anchor="end" x="' + (x0 - 8) + '" y="' + (y0 + rh / 2 + 4) + '">' + esc(r.name) + "</text>";
      (r.shade || []).forEach(function (sh) {
        s += '<rect class="transp" x="' + (x0 + sh[0] * uw) + '" y="' + (y0 - 2) + '" width="' + ((sh[1] - sh[0]) * uw) + '" height="' + (rh + 4) + '"/>';
      });
      var pts = [], v = r.v;
      function flush() { if (pts.length) s += '<polyline class="wave ' + (r.cls || "c1") + '" points="' + pts.join(" ") + '"/>'; pts = []; }
      for (var i = 0; i < L; i++) {
        var val = i < v.length ? v[i] : v[v.length - 1], xa = x0 + i * uw, xb = xa + uw;
        if (val === "X" || val == null) {
          flush();
          s += '<rect class="wave-x" x="' + xa + '" y="' + hi + '" width="' + uw + '" height="' + (lo - hi) + '"/>';
          s += '<line class="ln thin c5" x1="' + xa + '" y1="' + ((hi + lo) / 2) + '" x2="' + xb + '" y2="' + ((hi + lo) / 2) + '"/>';
          continue;
        }
        var y = val ? hi : lo;
        pts.push(xa + "," + y, xb + "," + y);
      }
      flush();
    });
    return s + "</svg>";
  }

  /* ================================================================
     STATE DIAGRAMS (circular layout, curved edges, self-loops)
     nodes: [{ id, label, sub, dashed, start, hl }]; edges: [{ from, to, label, dashed }]
     ================================================================ */
  function diagramSVG(nodes, edges, opt) {
    opt = opt || {};
    var n = nodes.length, r = opt.r || 24, idx = {};
    nodes.forEach(function (nd, i) { idx[nd.id] = i; });
    var R = n <= 1 ? 0 : Math.max(n === 2 ? 80 : 95, 140 / (2 * Math.sin(Math.PI / n)));
    var P = nodes.map(function (nd, i) {
      var a = -Math.PI / 2 + 2 * Math.PI * i / Math.max(n, 1);
      return { x: R * Math.cos(a), y: R * Math.sin(a), a: n <= 1 ? -Math.PI / 2 : a };
    });
    var box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    function grow(x, y) { if (x < box.x0) box.x0 = x; if (y < box.y0) box.y0 = y; if (x > box.x1) box.x1 = x; if (y > box.y1) box.y1 = y; }
    P.forEach(function (p) { grow(p.x - r - 4, p.y - r - 4); grow(p.x + r + 4, p.y + r + 4); });
    // merge parallel edges
    var merged = {}, order = [];
    edges.forEach(function (e) {
      if (idx[e.from] == null || idx[e.to] == null) return;
      var k = e.from + "→" + e.to;
      if (!merged[k]) { merged[k] = { from: e.from, to: e.to, labels: [], dashed: e.dashed }; order.push(k); }
      if (e.label != null && e.label !== "" && merged[k].labels.indexOf(e.label) < 0) merged[k].labels.push(e.label);
    });
    var paths = "", labels = [], placed = [];
    P.forEach(function (p) { placed.push({ x0: p.x - r, y0: p.y - r, x1: p.x + r, y1: p.y + r }); });
    function lw(t) { return t.length * 6.9 + 8; }
    function collides(b) {
      return placed.some(function (q) { return b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0; });
    }
    function placeLabel(t, x, y, dx, dy) {
      if (!t) return;
      var w = lw(t), h = 16, tries = 0, b;
      do {
        b = { x0: x - w / 2, y0: y - h / 2, x1: x + w / 2, y1: y + h / 2 };
        if (!collides(b)) break;
        x += dx * 9; y += dy * 9; tries++;
      } while (tries < 6);
      placed.push(b); grow(b.x0, b.y0); grow(b.x1, b.y1);
      labels.push('<rect class="st-lbl-bg" x="' + f(b.x0) + '" y="' + f(b.y0) + '" width="' + f(w) + '" height="' + h + '" rx="3"/>' +
        '<text class="txt small mono" text-anchor="middle" x="' + f(x) + '" y="' + f(y + 4) + '">' + esc(t) + "</text>");
    }
    order.forEach(function (k) {
      var e = merged[k], a = P[idx[e.from]], b = P[idx[e.to]], t = e.labels.join(", ");
      var cls = "st-edge" + (e.dashed ? " dash" : "");
      if (e.from === e.to) {
        var th = a.a, u1 = th - 0.42, u2 = th + 0.42, d = 3.1 * r;
        var p1 = [a.x + r * Math.cos(u1), a.y + r * Math.sin(u1)], p2 = [a.x + r * Math.cos(u2), a.y + r * Math.sin(u2)];
        var c1 = [a.x + d * Math.cos(th - 0.75), a.y + d * Math.sin(th - 0.75)], c2 = [a.x + d * Math.cos(th + 0.75), a.y + d * Math.sin(th + 0.75)];
        paths += '<path class="' + cls + '" d="M' + f(p1[0]) + "," + f(p1[1]) + " C" + f(c1[0]) + "," + f(c1[1]) + " " + f(c2[0]) + "," + f(c2[1]) + " " + f(p2[0]) + "," + f(p2[1]) + '" marker-end="url(#arr)"/>';
        grow(c1[0], c1[1]); grow(c2[0], c2[1]);
        var ld = 2.55 * r + 9 + Math.abs(Math.cos(th)) * lw(t) / 2;
        placeLabel(t, a.x + ld * Math.cos(th), a.y + ld * Math.sin(th), Math.cos(th), Math.sin(th));
        placed.push({ x0: Math.min(c1[0], c2[0]), y0: Math.min(c1[1], c2[1]), x1: Math.max(c1[0], c2[0]), y1: Math.max(c1[1], c2[1]) });
        return;
      }
      var rev = merged[e.to + "→" + e.from];
      var dx = b.x - a.x, dy = b.y - a.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = dy / dist, ny = -dx / dist, bend = rev ? 0.2 : 0.1;
      var cx = (a.x + b.x) / 2 + nx * bend * dist, cy = (a.y + b.y) / 2 + ny * bend * dist;
      function toward(p, qx, qy, rr) { var ex = qx - p.x, ey = qy - p.y, el = Math.sqrt(ex * ex + ey * ey) || 1; return [p.x + rr * ex / el, p.y + rr * ey / el]; }
      var s0 = toward(a, cx, cy, r), s1 = toward(b, cx, cy, r + 1);
      paths += '<path class="' + cls + '" d="M' + f(s0[0]) + "," + f(s0[1]) + " Q" + f(cx) + "," + f(cy) + " " + f(s1[0]) + "," + f(s1[1]) + '" marker-end="url(#arr)"/>';
      var tt = R && dist > 1.3 * R ? 0.36 : 0.5, w0 = (1 - tt) * (1 - tt), w1 = 2 * (1 - tt) * tt, w2 = tt * tt;
      var mx = w0 * s0[0] + w1 * cx + w2 * s1[0], my = w0 * s0[1] + w1 * cy + w2 * s1[1];
      placeLabel(t, mx + nx * 9, my + ny * 9, nx, ny);
    });
    var nodesS = "";
    nodes.forEach(function (nd, i) {
      var p = P[i], cls = "st-node" + (nd.dashed ? " unused" : "") + (nd.hl ? " hl" : "");
      nodesS += '<circle class="' + cls + '" cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="' + r + '"/>';
      if (nd.start) nodesS += '<circle class="st-node inner" cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="' + (r - 4) + '"/>';
      if (nd.sub != null && nd.sub !== "") {
        nodesS += '<text class="txt small mono bold" text-anchor="middle" x="' + f(p.x) + '" y="' + f(p.y - 1) + '">' + esc(nd.label) + "</text>";
        nodesS += '<text class="txt tiny mono c4" text-anchor="middle" x="' + f(p.x) + '" y="' + f(p.y + 11) + '">' + esc(nd.sub) + "</text>";
      } else nodesS += '<text class="txt small mono bold" text-anchor="middle" x="' + f(p.x) + '" y="' + f(p.y + 4) + '">' + esc(nd.label) + "</text>";
    });
    var pad = 8, X0 = box.x0 - pad, Y0 = box.y0 - pad, W = box.x1 - box.x0 + 2 * pad, H = box.y1 - box.y0 + 2 * pad;
    return '<svg class="st-svg" viewBox="' + f(X0) + " " + f(Y0) + " " + f(W) + " " + f(H) + '" width="' + Math.round(W * 1.15) + '" role="img" aria-label="State diagram">' +
      paths + nodesS + labels.join("") + "</svg>";
  }
  function f(x) { return String(Math.round(x * 10) / 10); }

  /* ================================================================
     FF WAVEFORMS (.ff-wave)
     ================================================================ */
  var WAVE_NAMES = { clk: "clk", clock: "clk", clr: "clr", clear: "clr", pre: "pre", preset: "pre" };
  function parseWave(text) {
    var sig = {}, order = [];
    U.srcText({ textContent: text }).forEach(function (l) {
      var m = /^([A-Za-z][A-Za-z0-9]*)\s*[:=]\s*([01xX\-_\s]+)$/.exec(l);
      if (!m) throw U.uerr("write each signal as  name: 0101…  (got '" + l + "')");
      var key = WAVE_NAMES[m[1].toLowerCase()] || (/^[dtjksr]$/i.test(m[1]) ? m[1].toUpperCase() : m[1]);
      var v = m[2].replace(/[\s_]/g, "").split("").map(function (c) { return c === "1" ? 1 : c === "0" ? 0 : "X"; });
      if (!v.length) throw U.uerr("signal " + m[1] + " is empty");
      sig[key] = v; order.push(key);
    });
    sig.__order = order;
    return sig;
  }
  var WTYPES = { D: "D", T: "T", JK: "JK", SR: "SR", DLATCH: "Dlatch", SRLATCH: "SRlatch" };
  function waveTypes(s) {
    return U.toks(s || "D").map(function (t) {
      var k = String(t).toUpperCase().replace(/[^A-Z]/g, "");
      if (k === "KJ") k = "JK"; if (k === "RS") k = "SR";
      if (!WTYPES[k]) throw U.uerr("unknown flip-flop type '" + t + "' (D, T, JK, SR, Dlatch, SRlatch)");
      return WTYPES[k];
    });
  }
  function ffWave(sig, opt) {
    opt = opt || {};
    var types = opt.types || ["D"], edge = opt.edge === "neg" ? "neg" : "pos", low = opt.active === "low";
    var q0 = opt.q0 === "X" || opt.q0 === "x" ? "X" : +(opt.q0 || 0);
    var L = 0;
    sig.__order.forEach(function (k) { if (sig[k].length > L) L = sig[k].length; });
    function at(k, i) { var a = sig[k]; if (!a) return null; return i < a.length ? a[i] : a[a.length - 1]; }
    var res = { L: L, Q: {}, edges: [], warn: [], transp: {} };
    types.forEach(function (ty) {
      var latch = /latch/.test(ty), base = ty === "Dlatch" ? "D" : ty === "SRlatch" ? "SR" : ty;
      FF_IN[base].forEach(function (nm) { if (!sig[nm]) throw U.uerr("the " + ty + " needs input " + nm); });
      if (!latch && !sig.clk) throw U.uerr("an edge-triggered flip-flop needs a clk waveform");
      var q = q0, Q = [], edges = [], shade = [], open = null;
      for (var i = 0; i < L; i++) {
        var c = sig.clk ? at("clk", i) : 1, cp = i ? (sig.clk ? at("clk", i - 1) : 1) : c;
        var clr = sig.clr ? at("clr", i) : null, pre = sig.pre ? at("pre", i) : null;
        var clrA = clr != null && clr !== "X" && (low ? clr === 0 : clr === 1), preA = pre != null && pre !== "X" && (low ? pre === 0 : pre === 1);
        var en = latch && c === 1;
        if (en && open == null) open = i;
        if (!en && open != null) { shade.push([open, i]); open = null; }
        if (clrA && preA) { q = "X"; res.warn.push(ty + ", t = " + i + ": clear and preset both active"); }
        else if (clrA) q = 0;
        else if (preA) q = 1;
        else if (latch) {
          if (c === 1) {
            var v = {}; FF_IN[base].forEach(function (nm) { v[nm] = at(nm, i); });
            if (FF_IN[base].some(function (nm) { return v[nm] === "X"; })) q = "X";
            else if (base === "SR") { if (v.S && v.R) { q = "X"; res.warn.push(ty + ", t = " + i + ": S = R = 1 while enabled (forbidden) → Q unknown"); } else if (v.S) q = 1; else if (v.R) q = 0; }
            else q = v.D;
          } else if (c === "X") q = "X";
        } else if (i > 0 && ((edge === "pos" && cp === 0 && c === 1) || (edge === "neg" && cp === 1 && c === 0))) {
          edges.push(i);
          var w = {}; FF_IN[base].forEach(function (nm) { w[nm] = at(nm, i - 1); });
          if (FF_IN[base].some(function (nm) { return w[nm] === "X"; })) q = "X";
          else {
            var nq = ffNextX(base, w, q);
            if (base === "SR" && w.S && w.R) res.warn.push(ty + ", edge at t = " + i + ": S = R = 1 (forbidden) → Q unknown");
            q = nq;
          }
        }
        Q.push(q);
      }
      if (open != null) shade.push([open, L]);
      res.Q[ty] = Q; res.edges = edges.length ? edges : res.edges; res.transp[ty] = shade;
    });
    return res;
  }
  function ffWaveRender(text, out, host) {
    var sig = parseWave(text);
    var types = waveTypes(host.getAttribute("data-type"));
    var r = ffWave(sig, { types: types, edge: host.getAttribute("data-edge"), q0: host.getAttribute("data-q0"), active: host.getAttribute("data-active") });
    var rows = [], cls = ["c1", "c4", "c6", "c3"], ci = 0;
    if (sig.clk) rows.push({ name: "clk", v: sig.clk, cls: "c6" });
    sig.__order.forEach(function (k) { if (k !== "clk") rows.push({ name: k === "clr" || k === "pre" ? (host.getAttribute("data-active") === "low" ? k + "′" : k) : k, v: sig[k], cls: cls[ci++ % cls.length] }); });
    var showBar = host.getAttribute("data-qbar") === "1";
    types.forEach(function (ty) {
      var nm = types.length > 1 ? "Q (" + ty.replace("latch", " latch").replace(/^(D|T|JK|SR)$/, "$1 FF") + ")" : "Q";
      rows.push({ name: nm, v: r.Q[ty], cls: "c2", shade: r.transp[ty] });
      if (showBar) rows.push({ name: types.length > 1 ? "Q′ (" + ty + ")" : "Q′", v: r.Q[ty].map(function (x) { return x === "X" ? "X" : 1 - x; }), cls: "c5" });
    });
    var anyFF = types.some(function (t) { return !/latch/.test(t); });
    var labels = {};
    r.edges.forEach(function (e, i) { labels[e] = "↑" + (i + 1); if (host.getAttribute("data-edge") === "neg") labels[e] = "↓" + (i + 1); });
    var h = '<div class="wave-fig">' + waveSVG(rows, { ticks: anyFF ? r.edges : [], marks: [], labels: anyFF ? labels : {} }) + "</div>";
    var notes = [];
    types.forEach(function (ty) {
      if (/latch/.test(ty)) notes.push(ty + ": transparent while clk = 1 (shaded) — Q follows the input; holds while clk = 0.");
      else notes.push(ty + " flip-flop: changes only at the " + (host.getAttribute("data-edge") === "neg" ? "falling" : "rising") + " clock edges (dashed lines), using the inputs just before the edge. " + CHAR_EQ[ty]);
    });
    if (sig.clr || sig.pre) notes.push("clr / pre are asynchronous (" + (host.getAttribute("data-active") === "low" ? "active-low" : "active-high") + "): they act immediately, ignoring the clock.");
    h += "<ul class=\"w-note\">" + notes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
    if (r.warn.length) h += '<p class="w-note c5">' + r.warn.map(esc).join("<br>") + "</p>";
    out.innerHTML = h;
  }

  /* ================================================================
     FF CONVERSION (.ff-convert): build a `to` FF out of a `from` FF
     ================================================================ */
  function convert(from, to) {
    from = normType(from); to = normType(to);
    if (from === to) throw U.uerr("pick two different flip-flop types");
    var tin = FF_IN[to], sin = FF_IN[from], vars = tin.concat(["Q"]), n = vars.length, rows = [];
    var ones = {}, dcs = {};
    sin.forEach(function (x) { ones[x] = []; dcs[x] = []; });
    for (var m = 0; m < (1 << n); m++) {
      var v = {}; tin.forEach(function (x, j) { v[x] = bit(m, j, n); });
      var q = m & 1, qn = ffNext(to, v, q), row = { m: m, v: v, q: q, qn: qn, src: {} };
      if (qn === "X") sin.forEach(function (x) { row.src[x] = "X"; dcs[x].push(m); });
      else {
        var ex = ffExcite(from, q, qn);
        sin.forEach(function (x) { row.src[x] = ex[x]; if (ex[x] === "X") dcs[x].push(m); else if (ex[x]) ones[x].push(m); });
      }
      rows.push(row);
    }
    var eqs = {}, mins = {};
    sin.forEach(function (x) {
      var r = Bo.minimize(n, ones[x], dcs[x], "sop");
      mins[x] = r; eqs[x] = Bo.sopStr(r.best, vars);
    });
    return { from: from, to: to, vars: vars, rows: rows, eqs: eqs, mins: mins, ones: ones, dcs: dcs };
  }
  function convertRender(host, body) {
    var from = host.__from, to = host.__to;
    var h = '<div class="w-row">' + U.field("Available flip-flop", U.select("cv-from", ["SR", "JK", "D", "T"], from)) +
      U.field("Wanted behaviour", U.select("cv-to", ["SR", "JK", "D", "T"], to)) + "</div>";
    var out = "";
    try {
      var c = convert(from, to);
      var head = c.tin = FF_IN[c.to].concat(["Q", "Q⁺"]).concat(FF_IN[c.from]);
      var rows = c.rows.map(function (r) {
        return FF_IN[c.to].map(function (x) { return bitCell(r.v[x]); }).concat([bitCell(r.q), r.qn === "X" ? '<span class="bx">—</span>' : bitCell(r.qn)])
          .concat(FF_IN[c.from].map(function (x) { return bitCell(r.src[x]); }));
      });
      out += "<p>Build a <b>" + c.to + "</b> flip-flop from a <b>" + c.from + "</b> flip-flop: for every (" + FF_IN[c.to].join(", ") + ", Q) find Q⁺ from the " + c.to +
        " characteristic table, then read the " + c.from + " inputs that cause Q → Q⁺ from the " + c.from + " excitation table.</p>";
      out += sec("Conversion table", U.table(head.map(esc), rows));
      out += '<div class="cv-maps">';
      FF_IN[c.from].forEach(function (x, i) {
        var tv = []; for (var m = 0; m < (1 << c.vars.length); m++) tv.push(c.ones[x].indexOf(m) >= 0 ? 1 : c.dcs[x].indexOf(m) >= 0 ? 2 : 0);
        var fn = { n: c.vars.length, vars: c.vars, tv: tv };
        var groups = c.mins[x].best.map(function (p, gi) { return { pat: p, cls: ["c1", "c2", "c4", "c5"][gi % 4] }; });
        out += '<div class="cv-map"><div class="kmap-cap">' + esc(x) + " = " + esc(c.eqs[x]) + "</div>" + Bo.kmapSVG(fn, groups, {}) + "</div>";
      });
      out += "</div>";
      out += sec("Result", "<p>" + FF_IN[c.from].map(function (x) { return fx(x + " = " + c.eqs[x]); }).join(" &nbsp; ") + "</p>" + convSketch(c));
      if (c.to === "SR") out += '<p class="w-note">Rows with S = R = 1 are never applied to an SR flip-flop, so they are don\'t-cares.</p>';
    } catch (e) { out = '<div class="w-err">' + esc(e.message) + "</div>"; }
    body.innerHTML = h + '<div class="w-result">' + out + "</div>";
    body.querySelector(".cv-from").addEventListener("change", function (e) { host.__from = e.target.value; convertRender(host, body); });
    body.querySelector(".cv-to").addEventListener("change", function (e) { host.__to = e.target.value; convertRender(host, body); });
  }
  function convSketch(c) {
    var tin = FF_IN[c.to], sin = FF_IN[c.from], H = Math.max(tin.length, sin.length) * 34 + 60;
    var s = '<svg class="cv-svg" viewBox="0 0 470 ' + H + '" width="470" role="img" aria-label="Conversion block diagram">';
    s += '<rect class="box c4" x="110" y="14" width="150" height="' + (H - 40) + '" rx="8"/><text class="txt small bold mid" text-anchor="middle" x="185" y="' + (H / 2 - 18) + '">conversion logic</text>';
    sin.forEach(function (x, i) { s += '<text class="txt tiny mono" text-anchor="middle" x="185" y="' + (H / 2 + i * 14) + '">' + esc(x + " = " + c.eqs[x]) + "</text>"; });
    s += '<rect class="box c1" x="320" y="14" width="80" height="' + (H - 40) + '" rx="6"/>';
    tin.forEach(function (x, i) { var y = 34 + i * 34; s += '<text class="txt small bold mono" text-anchor="end" x="60" y="' + (y + 4) + '">' + x + '</text><line class="wire" x1="66" y1="' + y + '" x2="110" y2="' + y + '"/>'; });
    sin.forEach(function (x, i) { var y = 34 + i * 34; s += '<line class="wire" x1="260" y1="' + y + '" x2="320" y2="' + y + '"/><text class="txt small mono" x="326" y="' + (y + 4) + '">' + x + "</text>"; });
    s += '<path class="wire" d="M326,' + (H - 40) + ' l8,-6 l8,6"/><text class="txt tiny" x="346" y="' + (H - 34) + '">clk</text>';
    var qy = 34;
    s += '<line class="wire" x1="400" y1="' + qy + '" x2="450" y2="' + qy + '"/><text class="txt small bold mono" x="452" y="' + (qy + 4) + '">Q</text>';
    s += '<path class="wire" d="M430,' + qy + " V" + (H - 10) + " H90 V" + (H - 40) + " H110\"/><circle class=\"dot\" cx=\"430\" cy=\"" + qy + '" r="3"/>';
    s += '<text class="txt tiny muted" x="94" y="' + (H - 44) + '">Q</text>';
    return s + "</svg>";
  }

  /* ================================================================
     SEQUENTIAL CIRCUIT (.seq-sim)
     ================================================================ */
  function parseCircuit(text) {
    var c = { ffs: [], inputs: [], outs: [], clear: null, preset: null };
    U.srcText({ textContent: text }).forEach(function (l) {
      var m;
      if ((m = /^inputs?\s*[:=]?\s+(.+)$/i.exec(l)) || (m = /^inputs?\s*:\s*(.+)$/i.exec(l))) {
        U.toks(m[1]).forEach(function (x) {
          if (!/^[A-Za-z][0-9]*$/.test(x)) throw U.uerr("input names are a letter optionally followed by digits (got '" + x + "')");
          c.inputs.push(x);
        });
        return;
      }
      if ((m = /^(?:out|output)\s+([A-Za-z][0-9]*)\s*=\s*(.+)$/i.exec(l))) { c.outs.push({ name: m[1], src: m[2], ast: Bo.parseExpr(m[2]) }); return; }
      if ((m = /^(clear|clr|preset|pre)\s+(?:when|if)\s+(.+)$/i.exec(l))) {
        var k = /^c/i.test(m[1]) ? "clear" : "preset";
        c[k] = { src: m[2], ast: Bo.parseExpr(m[2]) };
        return;
      }
      if ((m = /^ff\s+([A-Za-z][0-9]*)\s*:\s*(.+)$/i.exec(l))) { c.ffs.push(parseFF(m[1], m[2])); return; }
      throw U.uerr("cannot read line '" + l + "' (use  ff A: D = …,  input X,  out Z = …,  clear when …)");
    });
    if (!c.ffs.length) throw U.uerr("declare at least one flip-flop:  ff A: T = 1");
    if (c.ffs.length > 8) throw U.uerr("at most 8 flip-flops");
    var names = {};
    c.ffs.forEach(function (ff) { if (names[ff.name]) throw U.uerr("flip-flop " + ff.name + " declared twice"); names[ff.name] = 1; });
    c.inputs.forEach(function (x) { if (names[x]) throw U.uerr(x + " is both an input and a flip-flop"); names[x] = 1; });
    function chk(ast, what, allowIn) {
      Object.keys(Bo.astVars(ast)).forEach(function (v) {
        if (!names[v]) throw U.uerr("unknown signal " + v + " in " + what + " (flip-flops: " + c.ffs.map(function (x) { return x.name; }).join(" ") + (c.inputs.length ? "; inputs: " + c.inputs.join(" ") : "") + ")");
        if (!allowIn && c.inputs.indexOf(v) >= 0) throw U.uerr("the clear / preset condition may use only flip-flop outputs");
      });
    }
    c.ffs.forEach(function (ff) {
      ff.ins.forEach(function (x) { chk(x.ast, ff.name + "'s " + x.name + " input", true); });
      if (ff.clk && !names[ff.clk.src] || (ff.clk && c.inputs.indexOf(ff.clk.src) >= 0 && false)) throw U.uerr("clock source " + ff.clk.src + " of " + ff.name + " is not a flip-flop");
      if (ff.clk && c.inputs.indexOf(ff.clk.src) >= 0) throw U.uerr("clock source " + ff.clk.src + " must be a flip-flop output");
    });
    c.outs.forEach(function (o) { chk(o.ast, "output " + o.name, true); });
    if (c.clear) chk(c.clear.ast, "clear", false);
    if (c.preset) chk(c.preset.ast, "preset", false);
    c.n = c.ffs.length;
    c.ripple = c.ffs.some(function (x) { return x.clk; });
    c.moore = c.outs.every(function (o) { return !Object.keys(Bo.astVars(o.ast)).some(function (v) { return c.inputs.indexOf(v) >= 0; }); });
    return c;
  }
  function parseFF(name, rest) {
    var ff = { name: name, clk: null, ins: [] };
    var cm = /(?:^|[\s,;])clk\s*=\s*([A-Za-z][0-9]*)\s*(['′]?)\s*(neg|pos|falling|rising|↓|↑)?\s*$/i.exec(rest);
    if (cm) {
      ff.clk = { src: cm[1], inv: !!cm[2], edge: cm[3] && /pos|rising|↑/i.test(cm[3]) ? "pos" : "neg" };
      rest = rest.slice(0, cm.index).replace(/[,;\s]+$/, "");
    }
    var tm = /^(JK|SR|RS|KJ|D|T)\s+(?=[A-Za-z]\s*=)/i.exec(rest), typed = null;
    if (tm) { typed = normType(tm[1]); rest = rest.slice(tm[0].length); }
    var parts = rest.split(/[,;]\s*(?=[A-Za-z]\s*=)/);
    parts.forEach(function (p) {
      p = p.trim(); if (!p) return;
      var am = /^([A-Za-z])\s*=\s*(.+)$/.exec(p);
      if (!am) throw U.uerr("flip-flop " + name + ": write inputs as  D = …,  T = …,  J = …, K = …  or  S = …, R = … (got '" + p + "')");
      ff.ins.push({ name: am[1].toUpperCase(), src: am[2].trim(), ast: Bo.parseExpr(am[2]) });
    });
    var set = ff.ins.map(function (x) { return x.name; }).sort().join("");
    var type = { D: "D", T: "T", JK: "JK", RS: "SR" }[set];
    if (!type) throw U.uerr("flip-flop " + name + ": inputs " + (set || "(none)") + " do not form a D, T, JK or SR flip-flop");
    if (typed && typed !== type) throw U.uerr("flip-flop " + name + " is declared " + typed + " but has inputs " + set);
    ff.type = type;
    return ff;
  }
  function envFor(c, s, x) {
    var e = {}, n = c.n;
    c.ffs.forEach(function (ff, i) { e[ff.name] = bit(s, i, n); });
    c.inputs.forEach(function (nm, j) { e[nm] = bit(x, j, c.inputs.length); });
    return e;
  }
  function evalFF(c, i, s, x) {
    var ff = c.ffs[i], env = envFor(c, s, x), v = {};
    ff.ins.forEach(function (inp) { v[inp.name] = Bo.evalAst(inp.ast, env); });
    return ffNext(ff.type, v, bit(s, i, c.n));
  }
  function asyncFix(c, s) {
    if (c.clear && Bo.evalAst(c.clear.ast, envFor(c, s, 0))) return { s: 0, kind: "clear" };
    if (c.preset && Bo.evalAst(c.preset.ast, envFor(c, s, 0))) return { s: (1 << c.n) - 1, kind: "preset" };
    return null;
  }
  /* one clock pulse: returns { next, via: [intermediate ripple states], transient, unstable, warn } */
  function step(c, s, x) {
    var n = c.n, res = { via: [], transient: null, unstable: false, warn: null };
    var a0 = asyncFix(c, s);
    if (a0) { res.unstable = true; res.transient = s; s = a0.s; }
    var cur = s, nxt = s;
    c.ffs.forEach(function (ff, i) {
      if (ff.clk) return;
      var r = evalFF(c, i, cur, x);
      if (r === "X") { res.warn = "S = R = 1 (forbidden) for " + ff.name + " in state " + bin(cur, n); r = bit(cur, i, n); }
      nxt = setBit(nxt, i, n, r);
    });
    var prev = cur; cur = nxt;
    for (var guard = 0; guard <= 4 * n + 4; guard++) {
      if (cur !== prev) {
        var a = asyncFix(c, cur);
        if (a) { res.transient = cur; res.next = a.s; return res; }
      }
      var trig = [];
      c.ffs.forEach(function (ff, i) {
        if (!ff.clk) return;
        var j = -1; c.ffs.forEach(function (g, k) { if (g.name === ff.clk.src) j = k; });
        var o = bit(prev, j, n), nw = bit(cur, j, n);
        if (ff.clk.inv) { o = 1 - o; nw = 1 - nw; }
        if ((ff.clk.edge === "neg" && o === 1 && nw === 0) || (ff.clk.edge === "pos" && o === 0 && nw === 1)) trig.push(i);
      });
      if (!trig.length) { res.next = cur; return res; }
      var ns = cur;
      trig.forEach(function (i) {
        var r = evalFF(c, i, cur, x);
        if (r === "X") { res.warn = "S = R = 1 (forbidden) for " + c.ffs[i].name; r = bit(cur, i, n); }
        ns = setBit(ns, i, n, r);
      });
      if (cur !== s) res.via.push(cur);
      prev = cur; cur = ns;
    }
    throw U.uerr("the ripple clocks never settle (oscillation)");
  }
  function outputs(c, s, x) {
    var env = envFor(c, s, x);
    return c.outs.map(function (o) { return Bo.evalAst(o.ast, env); }).join("");
  }
  function analyse(c, opt) {
    opt = opt || {};
    var n = c.n, ni = c.inputs.length, N = 1 << n, NX = 1 << ni, start = 0;
    if (opt.start != null && opt.start !== "") {
      var st = String(opt.start).replace(/\s+/g, "");
      if (!/^[01]+$/.test(st) || st.length !== n) throw U.uerr("data-start must be " + n + " bits (first flip-flop first)");
      start = parseInt(st, 2);
    }
    var table = [];
    for (var s = 0; s < N; s++) {
      var row = { s: s, next: [], out: [], info: [] };
      for (var x = 0; x < NX; x++) { var r = step(c, s, x); row.next.push(r.next); row.out.push(outputs(c, s, x)); row.info.push(r); }
      table.push(row);
    }
    var res = { c: c, n: n, ni: ni, start: start, table: table };
    // state equations Q+ for synchronous FFs
    var vars = c.ffs.map(function (f) { return f.name; }).concat(c.inputs);
    res.eqs = c.ffs.map(function (ff, i) {
      if (ff.clk) return { name: ff.name, text: "changes on the " + (ff.clk.edge === "neg" ? "falling" : "rising") + " edge of " + ff.clk.src + (ff.clk.inv ? "′" : "") + " (ripple)", ripple: true };
      var ones = [], dcs = [];
      for (var m = 0; m < (1 << vars.length); m++) {
        var sv = m >> ni, xv = m & (NX - 1), r = evalFF(c, i, sv, xv);
        if (r === "X") dcs.push(m); else if (r) ones.push(m);
      }
      return { name: ff.name, text: Bo.sopStr(Bo.minimize(vars.length, ones, dcs, "sop").best, vars) };
    });
    // reachable / cycle
    if (!ni) {
      var seen = {}, seq = [], cur = start;
      while (seen[cur] == null) { seen[cur] = seq.length; seq.push(cur); cur = table[cur].next[0]; }
      res.path = seq; res.cycle = seq.slice(seen[cur]); res.preCycle = seq.slice(0, seen[cur]);
      var inCyc = {}; res.cycle.forEach(function (q) { inCyc[q] = 1; });
      res.unused = [];
      for (s = 0; s < N; s++) if (!inCyc[s]) res.unused.push(s);
      res.unusedFate = res.unused.map(function (u) {
        var p = [u], q = table[u].next[0], vis = {}; vis[u] = 1;
        while (!inCyc[q] && !vis[q]) { vis[q] = 1; p.push(q); q = table[q].next[0]; }
        return { s: u, path: p, to: q, ok: !!inCyc[q] };
      });
      res.selfStarting = res.unusedFate.every(function (u) { return u.ok; });
      res.transients = [];
      table.forEach(function (row) { if (row.info[0].transient != null && !row.info[0].unstable) res.transients.push(row.info[0].transient); });
    } else {
      var reach = {}, q = [start]; reach[start] = 1;
      while (q.length) { var a = q.shift(); table[a].next.forEach(function (b) { if (!reach[b]) { reach[b] = 1; q.push(b); } }); }
      res.reach = reach;
      res.unused = []; for (s = 0; s < N; s++) if (!reach[s]) res.unused.push(s);
    }
    return res;
  }
  function run(c, start, ins, steps) {
    var ni = c.inputs.length, out = [], s = start;
    for (var k = 0; k < steps; k++) {
      var x = 0;
      if (ni) {
        var tok = ins[k]; if (tok == null) break;
        x = parseInt(tok, 2);
      }
      var r = step(c, s, x);
      out.push({ k: k + 1, s: s, x: x, xs: ni ? ins[k] : "", z: outputs(c, s, x), next: r.next, via: r.via, transient: r.transient, unstable: r.unstable, warn: r.warn });
      s = r.next;
    }
    return out;
  }
  function parseIns(str, ni) {
    if (!ni || !str) return [];
    str = String(str).trim();
    if (ni === 1) return str.replace(/\s+/g, "").split("").map(function (ch) { if (!/[01]/.test(ch)) throw U.uerr("data-in must be 0/1"); return ch; });
    return U.toks(str).map(function (t) { if (!/^[01]+$/.test(t) || t.length !== ni) throw U.uerr("data-in groups must be " + ni + " bits each"); return t; });
  }
  function seqRender(text, out, host) {
    var c = parseCircuit(text), show = (host.getAttribute("data-show") || "eq table diagram run").split(/\s+/);
    var A = analyse(c, { start: host.getAttribute("data-start") }), n = c.n, ni = c.inputs.length, NX = 1 << ni, h = "";
    var names = c.ffs.map(function (f) { return f.name; }).join("");
    if (show.indexOf("eq") >= 0) {
      var rows = c.ffs.map(function (ff, i) {
        return ['<b class="mono">' + esc(ff.name) + "</b>", ff.type + (ff.clk ? " (clk = " + esc(ff.clk.src + (ff.clk.inv ? "′" : "")) + ", " + (ff.clk.edge === "neg" ? "falling" : "rising") + ")" : ""),
          ff.ins.map(function (x) { return fx(x.name + " = " + Bo.toStr(x.ast)); }).join(" "), A.eqs[i].ripple ? esc(A.eqs[i].text) : fx(ff.name + "⁺ = " + A.eqs[i].text)];
      });
      var ex = c.outs.map(function (o) { return fx(o.name + " = " + Bo.toStr(o.ast)); }).join(" ");
      h += sec("Flip-flop input equations → next-state equations", U.table(["FF", "type", "inputs", "next state"], rows) +
        (c.outs.length ? "<p>Output: " + ex + " → <b>" + (c.moore ? "Moore" : "Mealy") + "</b> (" + (c.moore ? "depends on the state only" : "depends on the inputs too") + ")</p>" : "") +
        (c.clear ? "<p>Asynchronous clear when " + fx(Bo.toStr(c.clear.ast)) + " (all flip-flops → 0 at once).</p>" : "") +
        (c.preset ? "<p>Asynchronous preset when " + fx(Bo.toStr(c.preset.ast)) + ".</p>" : ""));
    }
    if (show.indexOf("table") >= 0 && n <= 6) {
      var head = ["present " + esc(names)];
      for (var x = 0; x < NX; x++) head.push("next" + (ni ? " (" + esc(c.inputs.join("")) + " = " + bin(x, ni) + ")" : ""));
      if (c.outs.length) { if (c.moore || !ni) head.push("out " + esc(c.outs.map(function (o) { return o.name; }).join(""))); else for (x = 0; x < NX; x++) head.push("out (" + bin(x, ni) + ")"); }
      var trow = A.table.map(function (row) {
        var cells = ['<span class="mono">' + bin(row.s, n) + "</span>" + (row.info[0].unstable ? ' <small class="muted">(cleared at once)</small>' : "")];
        row.next.forEach(function (nx, xi) {
          var inf = row.info[xi];
          cells.push('<span class="mono">' + bin(nx, n) + "</span>" + (inf.transient != null && !inf.unstable ? ' <small class="muted">via ' + bin(inf.transient, n) + " (transient)</small>" : "") + (inf.warn ? ' <small class="c5">!</small>' : ""));
        });
        if (c.outs.length) { if (c.moore || !ni) cells.push(row.out[0]); else row.out.forEach(function (o) { cells.push(o); }); }
        return cells;
      });
      var unusedSet = {}; (A.unused || []).forEach(function (u) { unusedSet[u] = 1; });
      h += sec("State table (rows in ascending binary order, " + esc(c.ffs[0].name) + " = MSB)", U.table(head, trow, { hl: function (i) { return i === A.start; } }));
    }
    if (show.indexOf("diagram") >= 0) {
      var nodesIds = [];
      if (n <= 4) { if (!ni) { A.cycle.forEach(function (s) { nodesIds.push(s); }); for (var s = 0; s < (1 << n); s++) if (nodesIds.indexOf(s) < 0) nodesIds.push(s); } else for (s = 0; s < (1 << n); s++) nodesIds.push(s); }
      else { if (!ni) nodesIds = A.path.slice(); else Object.keys(A.reach).forEach(function (k) { nodesIds.push(+k); }); }
      var used = {};
      if (!ni) A.cycle.forEach(function (q) { used[q] = 1; }); else Object.keys(A.reach).forEach(function (k) { used[k] = 1; });
      var nodes = nodesIds.map(function (s) {
        return { id: s, label: bin(s, n), sub: c.outs.length && c.moore ? "/" + A.table[s].out[0] : null, dashed: !used[s], start: s === A.start };
      });
      var edges = [];
      nodesIds.forEach(function (s) {
        A.table[s].next.forEach(function (nx, xi) {
          var lab = ni ? bin(xi, ni) + (c.outs.length && !c.moore ? "/" + A.table[s].out[xi] : "") : "";
          if (!ni && A.table[s].info[0].transient != null && !A.table[s].info[0].unstable) lab = "via " + bin(A.table[s].info[0].transient, n);
          edges.push({ from: s, to: nx, label: lab, dashed: !used[s] });
        });
      });
      h += sec("State diagram" + (n > 4 ? " (reachable states only)" : ""), '<div class="st-fig">' + diagramSVG(nodes, edges) + "</div>" +
        '<p class="w-note">Double circle = start state ' + bin(A.start, n) + "; dashed = states outside the " + (ni ? "reachable set" : "main cycle") + "." +
        (ni && c.outs.length && !c.moore ? " Edge label = input/output." : ni ? " Edge label = input." : "") + "</p>");
    }
    if (!ni) {
      var cyc = A.cycle.map(function (s) { return bin(s, n); }).join(" → ") + " → " + bin(A.cycle[0], n);
      var info = "<p>Sequence from " + bin(A.start, n) + ": " + (A.preCycle.length ? A.preCycle.map(function (s) { return bin(s, n); }).join(" → ") + " → " : "") + '<span class="mono">' + cyc + "</span></p>" +
        "<p><b>Modulus (states in the cycle) = " + A.cycle.length + "</b>" + (A.transients.length ? "; transient state" + (A.transients.length > 1 ? "s " : " ") + A.transients.map(function (s) { return bin(s, n); }).join(", ") + " (appear for a moment before the asynchronous clear / preset)" : "") + "</p>";
      if (A.unused.length) {
        info += "<p>Unused states: " + A.unusedFate.map(function (u) {
          return '<span class="mono">' + u.path.map(function (s) { return bin(s, n); }).join(" → ") + " → " + bin(u.to, n) + "</span>" + (u.ok ? "" : ' <b class="c5">(lock-out)</b>');
        }).join("; ") + "</p><p>" + (A.selfStarting ? '<span class="yes">Self-starting</span>: every unused state reaches the main cycle.' : '<span class="no">Not self-starting</span>: some unused state never reaches the main cycle (lock-out).') + "</p>";
      } else info += "<p>All " + (1 << n) + " states are in the cycle.</p>";
      h += sec("Behaviour", info);
    } else if (A.unused.length) h += sec("Reachability", "<p>States not reachable from " + bin(A.start, n) + ": " + A.unused.map(function (s) { return bin(s, n); }).join(", ") + "</p>");
    if (show.indexOf("run") >= 0) {
      var ins = parseIns(host.getAttribute("data-in"), ni);
      var steps = ni ? ins.length : +(host.getAttribute("data-steps") || Math.min(16, Math.max(8, A.path.length + 2)));
      if (ni && !ins.length) h += '<p class="w-note">Give an input sequence in data-in to see a run.</p>';
      else {
        var tr = run(c, A.start, ins, steps);
        var head2 = ["clock", "present"].concat(ni ? ["input"] : []).concat(c.outs.length ? ["output"] : []).concat(["next"]);
        var rows2 = tr.map(function (t) {
          return [t.k, '<span class="mono">' + bin(t.s, n) + "</span>"].concat(ni ? [t.xs] : []).concat(c.outs.length ? [t.z] : [])
            .concat(['<span class="mono">' + bin(t.next, n) + "</span>" + (t.via.length ? ' <small class="muted">ripples via ' + t.via.map(function (s) { return bin(s, n); }).join(", ") + "</small>" : "") +
              (t.transient != null ? ' <small class="c5">' + (t.unstable ? "start state cleared at once" : "transient " + bin(t.transient, n) + " → cleared") + "</small>" : "")]);
        });
        // waveform: 2 units per clock, rising edge at odd units
        var L = 2 * tr.length + 1, clk = [], waves = c.ffs.map(function () { return []; }), zs = c.outs.map(function () { return []; }), xs = c.inputs.map(function () { return []; });
        for (var u = 0; u < L; u++) {
          clk.push(u % 2);
          var k = Math.floor((u + 1) / 2), st2 = k === 0 ? tr[0].s : tr[k - 1].next, ki = Math.min(Math.floor(u / 2), tr.length - 1);
          c.ffs.forEach(function (ff, i) { waves[i].push(bit(st2, i, n)); });
          c.inputs.forEach(function (nm, j) { xs[j].push(bit(tr[ki].x, j, ni)); });
          c.outs.forEach(function (o, j) { zs[j].push(+String(outputs(c, st2, tr[ki].x))[j]); });
        }
        var wr = [{ name: "clk", v: clk, cls: "c6" }].concat(c.inputs.map(function (nm, j) { return { name: nm, v: xs[j], cls: "c4" }; }))
          .concat(c.ffs.map(function (ff, i) { return { name: ff.name, v: waves[i], cls: "c1" }; }))
          .concat(c.outs.map(function (o, j) { return { name: o.name, v: zs[j], cls: "c2" }; }));
        var ticks = []; for (u = 1; u < L; u += 2) ticks.push(u);
        h += sec("Run (" + tr.length + " clocks)", U.table(head2, rows2) + '<div class="wave-fig">' + waveSVG(wr, { ticks: ticks }) + "</div>" +
          (c.ripple ? '<p class="w-note">Ripple delays are not drawn: each row shows the settled state after the clock pulse.</p>' : ""));
      }
    }
    out.innerHTML = h;
  }

  /* ================================================================
     STATE TABLES, MINIMISATION (.fsm-min)
     ================================================================ */
  function parseFSM(text) {
    var m = { states: [], next: {}, out: {}, moore: null, k: null };
    U.srcText({ textContent: text }).forEach(function (l) {
      var mm = /^([A-Za-z][A-Za-z0-9]*)\s*(?:\[\s*([01]+)\s*\]|\/\s*([01]+))?\s*:\s*(.+)$/.exec(l);
      if (!mm) throw U.uerr("write each state as  A: B/0 C/1  (Mealy) or  A [0]: B C  (Moore); got '" + l + "'");
      var name = mm[1], mo = mm[2] || mm[3], isMoore = mo != null;
      if (m.moore == null) m.moore = isMoore; else if (m.moore !== isMoore) throw U.uerr("mix of Mealy and Moore rows");
      if (m.next[name]) throw U.uerr("state " + name + " listed twice");
      var parts = U.toks(mm[4]);
      if (m.k == null) m.k = parts.length; else if (parts.length !== m.k) throw U.uerr("state " + name + " has " + parts.length + " entries, expected " + m.k);
      m.states.push(name); m.next[name] = [];
      if (isMoore) {
        m.out[name] = mo;
        parts.forEach(function (p) { if (p === "-") throw U.uerr("incompletely specified tables are not supported"); m.next[name].push(p); });
      } else {
        m.out[name] = [];
        parts.forEach(function (p) {
          var q = /^([A-Za-z][A-Za-z0-9]*)\/([01]+)$/.exec(p);
          if (!q) throw U.uerr("Mealy entries are  next/output  (got '" + p + "' in state " + name + ")");
          m.next[name].push(q[1]); m.out[name].push(q[2]);
        });
      }
    });
    if (!m.states.length) throw U.uerr("empty state table");
    m.states.forEach(function (s) { m.next[s].forEach(function (t) { if (!m.next[t]) throw U.uerr("next state " + t + " of " + s + " is not in the table"); }); });
    return m;
  }
  function outKey(m, s) { return m.moore ? m.out[s] : m.out[s].join(","); }
  function minimizeFSM(m) {
    var S = m.states, base = m.moore ? 0 : 1, parts = [];
    var blk = {}, keys = {}, cnt = 0;
    S.forEach(function (s) { var k = outKey(m, s); if (keys[k] == null) keys[k] = cnt++; blk[s] = keys[k]; });
    function blocks(b) { var arr = []; S.forEach(function (s) { (arr[b[s]] = arr[b[s]] || []).push(s); }); return arr; }
    parts.push({ k: base, blocks: blocks(blk) });
    for (;;) {
      var nb = {}, nk = {}, c2 = 0;
      S.forEach(function (s) { var key = blk[s] + ":" + m.next[s].map(function (t) { return blk[t]; }).join(","); if (nk[key] == null) nk[key] = c2++; nb[s] = nk[key]; });
      if (c2 === cnt) break;
      blk = nb; cnt = c2; parts.push({ k: base + parts.length, blocks: blocks(blk) });
    }
    // implication chart
    var chart = {}, ps = [];
    for (var i = 0; i < S.length; i++) for (var j = i + 1; j < S.length; j++) {
      var a = S[i], b = S[j], key = a + "|" + b, cell = { a: a, b: b, cross: null, implied: [] };
      if (outKey(m, a) !== outKey(m, b)) cell.cross = 0;
      else m.next[a].forEach(function (x, t) { var y = m.next[b][t]; if (x !== y) { var p = S.indexOf(x) < S.indexOf(y) ? [x, y] : [y, x]; if (!cell.implied.some(function (q) { return q[0] === p[0] && q[1] === p[1]; }) && !(p[0] === a && p[1] === b)) cell.implied.push(p); } });
      chart[key] = cell; ps.push(cell);
    }
    var pass = 0, changed = true;
    while (changed) {
      changed = false; pass++;
      var toCross = ps.filter(function (cell) { return cell.cross == null && cell.implied.some(function (p) { var q = chart[p[0] + "|" + p[1]]; return q.cross != null && q.cross < pass; }); });
      toCross.forEach(function (cell) { cell.cross = pass; changed = true; });
    }
    var classes = blocks(blk), rep = {};
    classes.forEach(function (cl) { cl.forEach(function (s) { rep[s] = cl[0]; }); });
    var red = { states: classes.map(function (cl) { return cl[0]; }), next: {}, out: {}, moore: m.moore, k: m.k };
    red.states.forEach(function (s) { red.next[s] = m.next[s].map(function (t) { return rep[t]; }); red.out[s] = m.out[s]; });
    return { partitions: parts, chart: chart, cells: ps, passes: pass - 1, classes: classes, rep: rep, reduced: red, count: classes.length };
  }
  function fsmDiagram(m, opt) {
    opt = opt || {};
    var b = Math.round(Math.log2(m.k)), pow2 = (1 << b) === m.k;
    var nodes = m.states.map(function (s) { return { id: s, label: s, sub: m.moore ? "/" + m.out[s] : null, start: s === (opt.start || m.states[0]), hl: opt.hl && opt.hl[s] }; });
    var edges = [];
    m.states.forEach(function (s) {
      m.next[s].forEach(function (t, x) {
        var xl = pow2 ? (b ? bin(x, b) : "") : "x" + x;
        edges.push({ from: s, to: t, label: m.moore ? xl : xl + "/" + m.out[s][x] });
      });
    });
    return diagramSVG(nodes, edges);
  }
  function fsmTable(m, title) {
    var b = Math.round(Math.log2(m.k)), pow2 = (1 << b) === m.k;
    var head = ["state"];
    for (var x = 0; x < m.k; x++) head.push("x = " + (pow2 ? bin(x, b) : x));
    if (m.moore) head.push("output");
    var rows = m.states.map(function (s) {
      return ['<b class="mono">' + esc(s) + "</b>"].concat(m.next[s].map(function (t, x) { return '<span class="mono">' + esc(t) + (m.moore ? "" : " / " + m.out[s][x]) + "</span>"; })).concat(m.moore ? [m.out[s]] : []);
    });
    return U.table(head, rows);
  }
  function fsmRender(text, out, host) {
    var m = parseFSM(text), show = (host.getAttribute("data-show") || "partition chart").split(/\s+/);
    var r = minimizeFSM(m), h = "";
    h += sec("Given table (" + (m.moore ? "Moore" : "Mealy") + ", " + m.states.length + " states)", fsmTable(m));
    if (show.indexOf("partition") >= 0) {
      var rows = r.partitions.map(function (p, i) {
        return ["P<sub>" + p.k + "</sub>", p.blocks.map(function (bl) { return "{" + bl.map(esc).join(", ") + "}"; }).join(" "), p.blocks.length,
          i === 0 ? "split by output" + (m.moore ? " (0-equivalence)" : " (1-equivalence: same outputs)") : "split states whose next states (per input) fall in different blocks of P<sub>" + r.partitions[i - 1].k + "</sub>"];
      });
      rows.push(["P<sub>" + (r.partitions[r.partitions.length - 1].k + 1) + "</sub>", "= P<sub>" + r.partitions[r.partitions.length - 1].k + "</sub> (no further split) → stop", "", ""]);
      h += sec("Partition (equivalence) method", U.table(["", "blocks", "#", "why"], rows));
    }
    if (show.indexOf("chart") >= 0 && m.states.length > 1) {
      var S = m.states, th = "<tr><th></th>" + S.slice(0, -1).map(function (s) { return "<th>" + esc(s) + "</th>"; }).join("") + "</tr>", tb = "";
      for (var i = 1; i < S.length; i++) {
        tb += "<tr><th>" + esc(S[i]) + "</th>";
        for (var j = 0; j < S.length - 1; j++) {
          if (j >= i) { tb += '<td class="ic-blank"></td>'; continue; }
          var cell = r.chart[S[j] + "|" + S[i]];
          if (cell.cross != null) tb += '<td class="ic-x" title="' + (cell.cross === 0 ? "outputs differ" : "crossed in pass " + cell.cross) + '">✗<sub>' + cell.cross + "</sub>" + (cell.implied.length && cell.cross ? '<br><small>' + cell.implied.map(function (p) { return esc(p.join("–")); }).join(" ") + "</small>" : "") + "</td>";
          else tb += '<td class="ic-ok">' + (cell.implied.length ? cell.implied.map(function (p) { return esc(p.join("–")); }).join("<br>") : "✓") + "</td>";
        }
        tb += "</tr>";
      }
      var eqPairs = r.cells.filter(function (c) { return c.cross == null; }).map(function (c) { return c.a + " ≡ " + c.b; });
      h += sec("Implication chart", '<div class="tbl-wrap"><table class="tbl dense ichart">' + th + tb + "</table></div>" +
        '<p class="w-note">✗<sub>0</sub>: outputs differ. ✗<sub>k</sub>: crossed in pass k because an implied pair was already crossed. Cells left open are equivalent pairs: ' + (eqPairs.length ? esc(eqPairs.join(", ")) : "none") + ".</p>");
    }
    var red = r.reduced;
    h += sec("Result: " + r.count + " state" + (r.count === 1 ? "" : "s") + (r.count < m.states.length ? " (from " + m.states.length + ")" : " (already minimal)"),
      "<p>Equivalence classes: " + r.classes.map(function (cl) { return "{" + cl.map(esc).join(", ") + "}"; }).join(" ") + " — each class is renamed to its first state.</p>" +
      fsmTable(red) + '<div class="st-fig">' + fsmDiagram(red) + "</div>" +
      "<p class=\"w-note\">Flip-flops needed: ⌈log<sub>2</sub> " + r.count + "⌉ = " + Math.max(1, Math.ceil(Math.log2(r.count))) + ".</p>");
    out.innerHTML = h;
  }

  /* ================================================================
     SEQUENCE DETECTOR (.seq-detect)
     ================================================================ */
  function detector(pattern, type, overlap) {
    var p = String(pattern).replace(/\s+/g, "");
    if (!/^[01]+$/.test(p)) throw U.uerr("the pattern must be a binary string");
    if (p.length > 12) throw U.uerr("pattern too long (at most 12 bits)");
    var L = p.length, moore = type === "moore";
    function g(s) { for (var k = Math.min(L, s.length); k >= 0; k--) if (s.slice(s.length - k) === p.slice(0, k)) return k; return 0; }
    var m = { states: [], next: {}, out: {}, moore: moore, k: 2, meaning: {}, pattern: p, overlap: !!overlap };
    var cnt = moore ? L + 1 : L;
    for (var k = 0; k < cnt; k++) {
      var nm = "S" + k; m.states.push(nm); m.next[nm] = []; m.meaning[nm] = k ? p.slice(0, k) : "ε";
      if (moore) m.out[nm] = k === L ? "1" : "0"; else m.out[nm] = [];
      ["0", "1"].forEach(function (c) {
        var base = k === L ? p : p.slice(0, k), t = base + c, nx;
        if (moore) {
          if (k === L && !overlap) nx = g(c);
          else nx = g(t);
          m.next[nm].push("S" + nx);
        } else {
          nx = g(t);
          if (nx === L) { m.out[nm].push("1"); nx = overlap ? g(p.slice(1)) : 0; } else m.out[nm].push("0");
          m.next[nm].push("S" + nx);
        }
      });
    }
    m.minimal = minimizeFSM(m).count;
    return m;
  }
  function runFSM(m, start, bits) {
    var s = start || m.states[0], tr = [];
    String(bits || "").replace(/\s+/g, "").split("").forEach(function (ch, i) {
      var x = +ch, nx = m.next[s][x], z = m.moore ? m.out[nx] : m.out[s][x];
      tr.push({ i: i + 1, s: s, x: ch, next: nx, z: z });
      s = nx;
    });
    return tr;
  }
  function detectRender(host, body) {
    var st = host.__st;
    var h = '<div class="w-row">' + U.field("Pattern", '<input class="sd-p" type="text" value="' + esc(st.p) + '" size="10">') +
      U.field("Machine", U.select("sd-t", [["mealy", "Mealy"], ["moore", "Moore"]], st.t)) +
      U.field("Overlap", U.select("sd-o", [["1", "overlapping"], ["0", "non-overlapping"]], st.o ? "1" : "0")) +
      U.field("Input to run", '<input class="sd-in" type="text" value="' + esc(st.input) + '" size="22">') + "</div>";
    var out = "";
    try {
      var m = detector(st.p, st.t, st.o);
      out += "<p><b>" + m.states.length + " states</b> (" + (m.moore ? "Moore" : "Mealy") + ", " + (m.overlap ? "overlapping" : "non-overlapping") + " detector for " + esc(m.pattern) + "); minimum possible: <b>" + m.minimal + "</b>" +
        (m.minimal < m.states.length ? " — this construction can be reduced" : " — already minimal") + ".</p>";
      var rows = m.states.map(function (s) {
        return ['<b class="mono">' + s + "</b>", '<span class="mono">' + esc(m.meaning[s]) + "</span>"].concat(m.next[s].map(function (t, x) { return '<span class="mono">' + t + (m.moore ? "" : " / " + m.out[s][x]) + "</span>"; })).concat(m.moore ? [m.out[s]] : []);
      });
      out += sec("State table", U.table(["state", "bits matched", "x = 0", "x = 1"].concat(m.moore ? ["output"] : []), rows));
      out += '<div class="st-fig">' + fsmDiagram(m) + "</div>";
      out += '<p class="w-note">State S<sub>k</sub> = "the last k bits equal the first k bits of the pattern". ' + (m.moore ? "Output 1 is attached to state S" + m.pattern.length + "." : "Output 1 is produced on the transition that completes the pattern.") +
        (m.overlap ? " After a detection the machine keeps the longest suffix that is also a prefix (overlap allowed)." : " After a detection the machine restarts from scratch.") + "</p>";
      if (st.input) {
        if (!/^[01\s]+$/.test(st.input)) throw U.uerr("the input to run must be binary");
        var tr = runFSM(m, null, st.input), hits = [];
        tr.forEach(function (t) { if (t.z === "1") hits.push(t.i); });
        var cells = tr.map(function (t) { return "<td" + (t.z === "1" ? ' class="sd-hit"' : "") + ">" + t.x + "</td>"; }).join("");
        var zs = tr.map(function (t) { return "<td" + (t.z === "1" ? ' class="sd-hit"' : "") + ">" + t.z + "</td>"; }).join("");
        var ss = tr.map(function (t) { return '<td class="muted">' + t.next.slice(1) + "</td>"; }).join("");
        out += sec("Run", '<div class="tbl-wrap"><table class="tbl dense sd-run"><tr><th>input</th>' + cells + "</tr><tr><th>state after</th>" + ss + "</tr><tr><th>output</th>" + zs + "</tr></table></div>" +
          "<p>Detected " + hits.length + " time" + (hits.length === 1 ? "" : "s") + (hits.length ? " (after bit " + hits.join(", ") + ")" : "") + ".</p>");
      }
    } catch (e) { out = '<div class="w-err">' + esc(e.message) + "</div>"; }
    body.innerHTML = h + '<div class="w-result">' + out + "</div>";
    function upd() {
      st.p = body.querySelector(".sd-p").value.trim(); st.t = body.querySelector(".sd-t").value; st.o = body.querySelector(".sd-o").value === "1";
      st.input = body.querySelector(".sd-in").value.trim(); detectRender(host, body);
    }
    body.querySelectorAll("select").forEach(function (e) { e.addEventListener("change", upd); });
    body.querySelectorAll("input").forEach(function (e) { e.addEventListener("change", upd); });
  }

  /* ================================================================
     COUNTER DESIGN (.counter-design)
     ================================================================ */
  function parseCounterSpec(text) {
    var o = { seq: null, bits: null, names: null };
    U.srcText({ textContent: text }).forEach(function (l) {
      var m;
      if ((m = /^seq(?:uence)?\s*[:=]\s*(.+)$/i.exec(l))) o.seq = m[1].replace(/\(?repeat\)?/i, "").split(/[\s,→>-]+/).filter(Boolean).map(function (x) {
        if (/^\d+$/.test(x)) return +x; throw U.uerr("sequence values must be decimal numbers (got '" + x + "')");
      });
      else if ((m = /^bits\s*[:=]\s*(\d+)$/i.exec(l))) o.bits = +m[1];
      else if ((m = /^names\s*[:=]\s*(.+)$/i.exec(l))) o.names = U.toks(m[1]);
      else throw U.uerr("cannot read '" + l + "' (use  seq: 0 2 5 6,  bits: 3,  names: A B C)");
    });
    if (!o.seq) throw U.uerr("give the count sequence:  seq: 0 1 3 7 6 4");
    return o;
  }
  function designCounter(seq, ff, opt) {
    opt = opt || {};
    ff = normType(ff);
    if (seq.length < 2) throw U.uerr("the sequence needs at least 2 states");
    var seen = {};
    seq.forEach(function (v) { if (seen[v]) throw U.uerr("state " + v + " appears twice (a simple counter visits each state once)"); seen[v] = 1; });
    var mx = Math.max.apply(null, seq), n = opt.bits || Math.max(1, Math.ceil(Math.log2(mx + 1)));
    if (mx >= (1 << n)) throw U.uerr(mx + " needs more than " + n + " bits");
    if (n > 6) throw U.uerr("at most 6 flip-flops");
    var names = opt.names || Bo.defaultNames(n);
    if (names.length !== n) throw U.uerr("give " + n + " names");
    var N = 1 << n, nxt = {};
    seq.forEach(function (v, i) { nxt[v] = seq[(i + 1) % seq.length]; });
    var unused = []; for (var s = 0; s < N; s++) if (nxt[s] == null) unused.push(s);
    var inputs = [];
    names.forEach(function (nm, i) { FF_IN[ff].forEach(function (x) { inputs.push({ ff: i, inp: x, label: x + nm, ones: [], dcs: unused.slice() }); }); });
    var rows = seq.map(function (v) {
      var ex = names.map(function (nm, i) { return ffExcite(ff, bit(v, i, n), bit(nxt[v], i, n)); });
      inputs.forEach(function (I) { var e = ex[I.ff][I.inp]; if (e === "X") I.dcs.push(v); else if (e) I.ones.push(v); });
      return { s: v, ns: nxt[v], ex: ex };
    });
    inputs.forEach(function (I) {
      I.dcs.sort(function (a, b) { return a - b; });
      I.min = Bo.minimize(n, I.ones, I.dcs, "sop");
      I.eq = Bo.sopStr(I.min.best, names);
    });
    function designedNext(s) {
      var r = s;
      names.forEach(function (nm, i) {
        var v = {};
        inputs.forEach(function (I) { if (I.ff === i) v[I.inp] = I.min.best.some(function (p) { return Bo.matches(p, s); }) ? 1 : 0; });
        var q = ffNext(ff, v, bit(s, i, n));
        if (q === "X") q = bit(s, i, n);
        r = setBit(r, i, n, q);
      });
      return r;
    }
    var fate = unused.map(function (u) {
      var p = [u], q = designedNext(u), vis = {}; vis[u] = 1;
      while (nxt[q] == null && !vis[q]) { vis[q] = 1; p.push(q); q = designedNext(q); }
      return { s: u, path: p, to: q, ok: nxt[q] != null };
    });
    return { ff: ff, n: n, names: names, seq: seq, next: nxt, unused: unused, rows: rows, inputs: inputs, fate: fate, designedNext: designedNext,
      selfStarting: fate.every(function (x) { return x.ok; }) };
  }
  function counterRender(text, out, host, ffSel) {
    var o = parseCounterSpec(text);
    var d = designCounter(o.seq, ffSel || host.getAttribute("data-ff") || "T", { bits: o.bits, names: o.names }), n = d.n, h = "";
    var nm = d.names.join("");
    var head = ["present " + esc(nm), "next " + esc(nm)].concat(d.inputs.map(function (I) { return esc(I.label); }));
    var rows = d.rows.map(function (r) {
      return ['<span class="mono">' + bin(r.s, n) + "</span> (" + r.s + ")", '<span class="mono">' + bin(r.ns, n) + "</span> (" + r.ns + ")"]
        .concat(d.inputs.map(function (I) { return bitCell(r.ex[I.ff][I.inp]); }));
    });
    d.unused.forEach(function (u) { rows.push(['<span class="mono muted">' + bin(u, n) + "</span> (" + u + ")", '<span class="muted">unused</span>'].concat(d.inputs.map(function () { return '<span class="bx">X</span>'; }))); });
    h += sec("Excitation table (" + d.ff + " flip-flops, " + esc(d.names[0]) + " = MSB; unused states are don't-cares)", U.table(head, rows));
    var maps = '<div class="cv-maps">';
    d.inputs.forEach(function (I) {
      var tv = []; for (var m = 0; m < (1 << n); m++) tv.push(I.ones.indexOf(m) >= 0 ? 1 : I.dcs.indexOf(m) >= 0 ? 2 : 0);
      maps += '<div class="cv-map"><div class="kmap-cap">' + esc(I.label) + " = " + esc(I.eq) + "</div>" +
        (n >= 2 && n <= 5 ? Bo.kmapSVG({ n: n, vars: d.names, tv: tv }, I.min.best.map(function (p, gi) { return { pat: p, cls: ["c1", "c2", "c4", "c5", "c6"][gi % 5] }; }), {}) : "") + "</div>";
    });
    h += sec("K-maps and minimal input equations", maps + "</div><p>" + d.inputs.map(function (I) { return fx(I.label + " = " + I.eq); }).join(" &nbsp; ") + "</p>");
    var fateH = d.unused.length ? d.fate.map(function (f) { return '<span class="mono">' + f.path.map(function (s) { return bin(s, n); }).join(" → ") + " → " + bin(f.to, n) + "</span>" + (f.ok ? "" : ' <b class="c5">(lock-out)</b>'); }).join("; ") : "none";
    h += sec("Unused states with the designed equations", "<p>" + fateH + "</p><p>" + (d.unused.length ? (d.selfStarting ? '<span class="yes">Self-starting</span>: every unused state enters the count sequence.' : '<span class="no">Not self-starting</span> (lock-out): redesign by assigning next states to the unused states instead of don\'t-cares.') : "All states are used.") + "</p>");
    var nodes = d.seq.map(function (s, i) { return { id: s, label: bin(s, n), start: i === 0 }; }).concat(d.unused.map(function (u) { return { id: u, label: bin(u, n), dashed: true }; }));
    var edges = d.seq.map(function (s) { return { from: s, to: d.next[s], label: "" }; }).concat(d.unused.map(function (u) { return { from: u, to: d.designedNext(u), label: "", dashed: true }; }));
    h += sec("State diagram (dashed: unused states under the designed circuit)", '<div class="st-fig">' + diagramSVG(nodes, edges) + "</div>");
    out.innerHTML = h;
  }

  /* ================================================================
     SHIFT REGISTERS (.shift-sim)
     ================================================================ */
  function parseShift(text) {
    var o = {};
    U.srcText({ textContent: text }).forEach(function (l) {
      var m = /^(init|in|load|taps|poly|clocks)\s*[:=]\s*(.+)$/i.exec(l);
      if (!m) throw U.uerr("cannot read '" + l + "' (use  init: 1000,  in: 1011,  taps: 4 3  or  poly: x^4 + x^3 + 1,  clocks: 10)");
      var k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "init" || k === "in" || k === "load") { v = v.replace(/\s+/g, ""); if (!/^[01]*$/.test(v)) throw U.uerr(k + " must be a bit string"); o[k === "load" ? "init" : k] = v; }
      else if (k === "taps") o.taps = U.toks(v).map(Number);
      else if (k === "poly") {
        o.taps = [];
        v.replace(/\s+/g, "").split("+").forEach(function (t) { var e = /^x(?:\^(\d+))?$/.exec(t); if (e) o.taps.push(e[1] ? +e[1] : 1); else if (t !== "1") throw U.uerr("cannot read polynomial term '" + t + "'"); });
      } else o.clocks = +v;
    });
    return o;
  }
  function shiftRun(mode, n, o) {
    o = o || {};
    mode = String(mode || "siso").toLowerCase();
    if (["siso", "sipo", "piso", "pipo", "ring", "johnson", "lfsr"].indexOf(mode) < 0) throw U.uerr("mode must be siso, sipo, piso, ring, johnson or lfsr");
    if (!(n >= 1 && n <= 16)) throw U.uerr("1–16 bits");
    var init = o.init != null ? o.init : (mode === "ring" || mode === "lfsr" ? "1" + Array(n).join("0") : Array(n + 1).join("0"));
    if (init.length !== n) throw U.uerr("init must have " + n + " bits");
    var taps = o.taps || [];
    if (mode === "lfsr") {
      if (!taps.length) throw U.uerr("an LFSR needs taps (e.g.  taps: 4 3) or  poly: x^4 + x^3 + 1");
      taps.forEach(function (t) { if (t < 1 || t > n) throw U.uerr("tap " + t + " is outside 1.." + n); });
    }
    var input = o.in || "", st = init.split("").map(Number), rows = [{ k: 0, s: init, inb: "", out: st[n - 1] }];
    var clocks = o.clocks;
    var cyclic = mode === "ring" || mode === "johnson" || mode === "lfsr";
    if (!clocks) clocks = cyclic ? Math.min(40, (mode === "ring" ? n : mode === "johnson" ? 2 * n : Math.pow(2, n) - 1)) + 1 : (mode === "piso" ? n : input.length + n);
    clocks = Math.min(clocks, 300);
    for (var k = 1; k <= clocks; k++) {
      var b;
      if (mode === "ring") b = st[n - 1];
      else if (mode === "johnson") b = 1 - st[n - 1];
      else if (mode === "lfsr") { b = 0; taps.forEach(function (t) { b ^= st[t - 1]; }); }
      else b = k - 1 < input.length ? +input[k - 1] : 0;
      st = [b].concat(st.slice(0, n - 1));
      rows.push({ k: k, s: st.join(""), inb: cyclic ? "" : String(b), fb: cyclic ? b : null, out: st[n - 1] });
    }
    var res = { mode: mode, n: n, init: init, rows: rows, taps: taps };
    if (cyclic) {
      // period from init
      var s = init.split("").map(Number), seen = {}, i = 0;
      while (seen[s.join("")] == null && i < 70000) {
        seen[s.join("")] = i++;
        var bb = mode === "ring" ? s[n - 1] : mode === "johnson" ? 1 - s[n - 1] : taps.reduce(function (a, t) { return a ^ s[t - 1]; }, 0);
        s = [bb].concat(s.slice(0, n - 1));
      }
      res.period = i - seen[s.join("")];
      res.tail = seen[s.join("")];
    }
    if (mode === "johnson" && init === Array(n + 1).join("0")) {
      var states = rows.slice(0, 2 * n).map(function (r) { return r.s; });
      res.decode = states.map(function (stt) {
        var pairs = [];
        for (var a = 0; a < n - 1; a++) pairs.push([a, a + 1]);
        pairs.push([0, n - 1]);
        for (var q = 0; q < pairs.length; q++) {
          var pa = pairs[q], uniq = states.filter(function (o2) { return o2[pa[0]] === stt[pa[0]] && o2[pa[1]] === stt[pa[1]]; }).length === 1;
          if (uniq) return { s: stt, term: "Q" + (pa[0] + 1) + (stt[pa[0]] === "1" ? "" : "′") + "·Q" + (pa[1] + 1) + (stt[pa[1]] === "1" ? "" : "′") };
        }
        return { s: stt, term: "—" };
      });
    }
    return res;
  }
  function shiftRender(text, out, host) {
    var o = parseShift(text), mode = (host.getAttribute("data-mode") || "siso").toLowerCase(), n = +(host.getAttribute("data-bits") || 4);
    var r = shiftRun(mode, n, o), h = "";
    var qs = []; for (var i = 1; i <= n; i++) qs.push("Q" + i);
    var cyclic = mode === "ring" || mode === "johnson" || mode === "lfsr";
    var desc = {
      siso: "Serial in → Q1 → … → Q" + n + " → serial out; a bit entered at clock k appears at the output after clock k + " + (n - 1) + ".",
      sipo: "Serial in, parallel out: after " + n + " clocks all " + n + " bits are available on Q1…Q" + n + " at once.",
      piso: "Parallel load (row 0), then shift: one bit leaves at Q" + n + " per clock (" + n + " clocks for the word).",
      pipo: "Parallel in, parallel out (storage register).",
      ring: "Ring counter: Q" + n + " feeds Q1; " + n + " states with a single circulating 1 (one-hot).",
      johnson: "Johnson (twisted-ring) counter: Q" + n + "′ feeds Q1; 2n = " + 2 * n + " states.",
      lfsr: "LFSR: Q1 ← " + r.taps.map(function (t) { return "Q" + t; }).join(" ⊕ ") + "; maximal length 2ⁿ − 1 = " + (Math.pow(2, n) - 1) + " (all-zero state locks up)."
    }[mode];
    h += "<p>" + esc(desc) + "</p>";
    var head = ["clock"].concat(cyclic ? ["feedback"] : ["serial in"]).concat(qs).concat(mode === "siso" || mode === "piso" ? ["serial out (Q" + n + ")"] : []);
    var rows = r.rows.map(function (row) {
      return [row.k].concat([row.k === 0 ? '<span class="muted">' + (mode === "piso" ? "load" : "init") + "</span>" : cyclic ? String(row.fb) : row.inb])
        .concat(row.s.split("").map(bitCell)).concat(mode === "siso" || mode === "piso" ? [bitCell(row.out)] : []);
    });
    h += U.table(head, rows, { hl: function (i) { return cyclic && i > 0 && r.rows[i].s === r.init; } });
    if (cyclic) h += "<p><b>Period from " + esc(r.init) + " = " + r.period + "</b>" + (r.tail ? " (after " + r.tail + " start-up clocks)" : "") + (mode === "lfsr" && r.period === Math.pow(2, n) - 1 ? " — maximal length." : "") +
      (mode === "ring" && r.init.indexOf("1") < 0 ? " — all-zero ring counter is stuck." : "") + "</p>";
    if (r.decode) h += sec("Johnson decoding (one 2-input AND per state)", U.table(["state " + qs.join(""), "decode"], r.decode.map(function (d) { return ['<span class="mono">' + d.s + "</span>", fx(d.term)]; })));
    // waveform
    var L = 2 * (r.rows.length - 1) + 1, clk = [], wav = qs.map(function () { return []; }), inw = [];
    for (var u = 0; u < L; u++) {
      clk.push(u % 2);
      var k = Math.floor((u + 1) / 2), s = r.rows[k].s;
      for (var j = 0; j < n; j++) wav[j].push(+s[j]);
      var nk = Math.min(Math.floor(u / 2) + 1, r.rows.length - 1);
      inw.push(cyclic ? r.rows[nk].fb : +(r.rows[nk].inb || 0));
    }
    var wr = [{ name: "clk", v: clk, cls: "c6" }, { name: cyclic ? "fb" : "in", v: inw, cls: "c4" }].concat(qs.map(function (q, j) { return { name: q, v: wav[j], cls: "c1" }; }));
    if (n <= 8) { var ticks = []; for (u = 1; u < L; u += 2) ticks.push(u); h += '<div class="wave-fig">' + waveSVG(wr, { ticks: ticks }) + "</div>"; }
    out.innerHTML = h;
  }

  /* ================================================================
     REGISTRATION
     ================================================================ */
  DL.register("ff-wave", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Flip-flop timing diagram");
    U.editor(body, src, function (t, out) { ffWaveRender(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });
  DL.register("ff-convert", function (host) {
    host.__from = normType(host.getAttribute("data-from") || "JK"); host.__to = normType(host.getAttribute("data-to") || "T");
    var body = U.shell(host, "Flip-flop conversion");
    convertRender(host, body);
  });
  DL.register("seq-sim", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Sequential circuit analysis");
    U.editor(body, src, function (t, out) { seqRender(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });
  DL.register("fsm-min", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "State minimisation");
    U.editor(body, src, function (t, out) { fsmRender(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });
  DL.register("seq-detect", function (host) {
    host.__st = { p: host.getAttribute("data-pattern") || "1011", t: (host.getAttribute("data-type") || "mealy").toLowerCase() === "moore" ? "moore" : "mealy",
      o: host.getAttribute("data-overlap") !== "0", input: host.getAttribute("data-in") || "" };
    var body = U.shell(host, "Sequence detector");
    detectRender(host, body);
  });
  DL.register("counter-design", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Counter design");
    var ffSel = normType(host.getAttribute("data-ff") || "T"), ed;
    ed = U.editor(body, src, function (t, out) { counterRender(t, out, host, ffSel); }, {
      static: host.getAttribute("data-static") === "1",
      extra: '<label class="w-field cd-ff">FF type ' + U.select("cd-ffsel", ["T", "D", "JK", "SR"], ffSel) + "</label>"
    });
    var sel = body.querySelector(".cd-ffsel");
    if (sel) sel.addEventListener("change", function () { ffSel = sel.value; ed.rerun(); });
  });
  DL.register("shift-sim", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Shift register / counter");
    U.editor(body, src, function (t, out) { shiftRender(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });

  /* ---------------- validators ---------------- */
  function vwrap(fn) { return function (text, attrs) { try { fn(text, attrs || {}); return []; } catch (e) { return [e.message]; } }; }
  DL.validate["ff-wave"] = vwrap(function (t, a) {
    var sig = parseWave(t);
    ffWave(sig, { types: waveTypes(a["data-type"]), edge: a["data-edge"], q0: a["data-q0"], active: a["data-active"] });
  });
  DL.validate["ff-convert"] = vwrap(function (t, a) { convert(a["data-from"] || "JK", a["data-to"] || "T"); });
  DL.validate["seq-sim"] = vwrap(function (t, a) {
    var c = parseCircuit(t), A = analyse(c, { start: a["data-start"] });
    var ins = parseIns(a["data-in"], c.inputs.length);
    run(c, A.start, ins, c.inputs.length ? ins.length : +(a["data-steps"] || 8));
  });
  DL.validate["fsm-min"] = vwrap(function (t) { minimizeFSM(parseFSM(t)); });
  DL.validate["seq-detect"] = vwrap(function (t, a) {
    var m = detector(a["data-pattern"] || "1011", (a["data-type"] || "mealy").toLowerCase(), a["data-overlap"] !== "0");
    if (a["data-in"]) { if (!/^[01\s]+$/.test(a["data-in"])) throw new Error("data-in must be binary"); runFSM(m, null, a["data-in"]); }
  });
  DL.validate["counter-design"] = vwrap(function (t, a) { var o = parseCounterSpec(t); designCounter(o.seq, a["data-ff"] || "T", { bits: o.bits, names: o.names }); });
  DL.validate["shift-sim"] = vwrap(function (t, a) { shiftRun(a["data-mode"] || "siso", +(a["data-bits"] || 4), parseShift(t)); });

  DL.eng.seq = {
    FF_IN: FF_IN, CHAR_EQ: CHAR_EQ, normType: normType, ffNext: ffNext, ffNextX: ffNextX, ffExcite: ffExcite,
    parseWave: parseWave, ffWave: ffWave, waveTypes: waveTypes, convert: convert,
    parseCircuit: parseCircuit, step: step, analyse: analyse, run: run, outputs: outputs,
    parseFSM: parseFSM, minimizeFSM: minimizeFSM, detector: detector, runFSM: runFSM,
    parseCounterSpec: parseCounterSpec, designCounter: designCounter, parseShift: parseShift, shiftRun: shiftRun,
    waveSVG: waveSVG, diagramSVG: diagramSVG, fsmDiagram: fsmDiagram
  };
})();
