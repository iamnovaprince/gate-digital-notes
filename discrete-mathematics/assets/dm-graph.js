/* =====================================================================
   GATE CSE · Discrete Mathematics — graph theory engine (dm-graph.js)
   ---------------------------------------------------------------------
   Widgets (see BLUEPRINT.md, "Engine widgets", 10–12):
     .graph-calc  graph analyser (degrees, connectivity, Euler, Hamilton,
                  bipartite, colouring, matching, covers, trees, planarity)
     .hh-sim      Havel–Hakimi + Erdős–Gallai + realising graph
     .graph-iso   isomorphism checker (invariants + bijection search)
   DM.eng.graph: pure functions used by the widgets and tools/test_graph.js.
   Graph object G = { V: [names], n, E: [{u, v, w}], directed, adj, uadj,
                      A (adjacency matrix, underlying for analysis), pos, famPos,
                      family, notes }
   ===================================================================== */
(function () {
  "use strict";
  var DM = window.DM, U = DM.util, esc = U.esc;

  /* ================================================================
     PARSING
     ================================================================ */
  var NAME = /^[A-Za-z0-9_']+$/;
  function uerr(m) { return U.uerr ? U.uerr(m) : new Error(m); }

  function newG() {
    return { V: [], idx: {}, E: [], directed: null, pos: {}, famPos: {}, family: null, notes: [], keys: {}, weighted: false };
  }
  function vid(G, name) {
    name = String(name).trim();
    if (!NAME.test(name)) throw uerr("bad vertex name '" + name + "' (use letters, digits, _ or ')");
    if (!(name in G.idx)) { G.idx[name] = G.V.length; G.V.push(name); }
    return G.idx[name];
  }
  function addEdge(G, a, b, w, dir) {
    if (G.directed === null) G.directed = !!dir;
    else if (G.directed !== !!dir) throw uerr("mix of directed (->) and undirected (-) edges");
    var u = vid(G, a), v = vid(G, b);
    if (u === v) { G.notes.push("loop at " + a + " ignored (simple graphs only)"); return; }
    var key = dir ? u + ">" + v : Math.min(u, v) + "-" + Math.max(u, v);
    if (G.keys[key]) { G.notes.push("duplicate edge " + a + (dir ? "→" : "–") + b + " ignored"); return; }
    G.keys[key] = 1;
    if (w != null) G.weighted = true;
    G.E.push({ u: u, v: v, w: w == null ? null : w });
  }

  /* ---------- families ---------- */
  function circlePts(k, r, start) {
    var out = [];
    for (var i = 0; i < k; i++) {
      var t = (start == null ? -Math.PI / 2 : start) + 2 * Math.PI * i / k;
      out.push([r * Math.cos(t), r * Math.sin(t)]);
    }
    return out;
  }
  function addFam(G, names, pts) { names.forEach(function (nm, i) { var id = vid(G, nm); if (pts) G.famPos[id] = pts[i]; }); }
  function range(a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; }
  function familyMatch(line) {
    var s = line.replace(/\s+/g, " ").trim(), m;
    if ((m = /^K\s?_?\{?\s?(\d+)\s?,\s?(\d+)\s?\}?$/i.exec(s))) return { t: "Kmn", m: +m[1], n: +m[2] };
    if ((m = /^K\s?_?\{?(\d+)\}?$/.exec(s))) return { t: "K", n: +m[1] };
    if ((m = /^C\s?_?\{?(\d+)\}?$/.exec(s))) return { t: "C", n: +m[1] };
    if ((m = /^W\s?_?\{?(\d+)\}?$/.exec(s))) return { t: "W", n: +m[1] };
    if ((m = /^P\s?_?\{?(\d+)\}?$/.exec(s))) return { t: "P", n: +m[1] };
    if ((m = /^Q\s?_?\{?(\d+)\}?$/.exec(s))) return { t: "Q", n: +m[1] };
    if (/^petersen$/i.test(s)) return { t: "Petersen", n: 10 };
    if ((m = /^star (\d+)$/i.exec(s))) return { t: "star", n: +m[1] };
    if ((m = /^empty (\d+)$/i.exec(s))) return { t: "empty", n: +m[1] };
    if ((m = /^grid (\d+) ?[x×] ?(\d+)$/i.exec(s))) return { t: "grid", r: +m[1], c: +m[2] };
    if ((m = /^prism (\d+)$/i.exec(s))) return { t: "prism", n: +m[1] };
    return null;
  }
  function buildFamily(G, f) {
    var n = f.n, i, j, names;
    var lim = function (x, lo, hi, what) { if (x < lo || x > hi) throw uerr(what + " needs " + lo + " ≤ n ≤ " + hi); };
    G.family = f;
    if (G.directed === null) G.directed = false;
    switch (f.t) {
      case "K":
        lim(n, 1, 30, "K_n");
        names = range(1, n).map(String); addFam(G, names, circlePts(n, 1));
        for (i = 1; i <= n; i++) for (j = i + 1; j <= n; j++) addEdge(G, i, j, null, false);
        f.label = "K" + n; break;
      case "C":
        lim(n, 3, 40, "C_n");
        names = range(1, n).map(String); addFam(G, names, circlePts(n, 1));
        for (i = 1; i <= n; i++) addEdge(G, i, i % n + 1, null, false);
        f.label = "C" + n; break;
      case "P":
        lim(n, 1, 40, "P_n");
        names = range(1, n).map(String); addFam(G, names, names.map(function (_, k) { return [k, 0]; }));
        for (i = 1; i < n; i++) addEdge(G, i, i + 1, null, false);
        f.label = "P" + n; break;
      case "W":
        lim(n, 4, 30, "W_n (n vertices: hub + C_(n−1))");
        addFam(G, ["0"], [[0, 0]]);
        addFam(G, range(1, n - 1).map(String), circlePts(n - 1, 1));
        for (i = 1; i < n; i++) { addEdge(G, 0, i, null, false); addEdge(G, i, i % (n - 1) + 1, null, false); }
        f.label = "W" + n; break;
      case "star":
        lim(n, 2, 30, "star n (n vertices)");
        addFam(G, ["0"], [[0, 0]]);
        addFam(G, range(1, n - 1).map(String), circlePts(n - 1, 1));
        for (i = 1; i < n; i++) addEdge(G, 0, i, null, false);
        f.label = "star K1," + (n - 1); break;
      case "empty":
        lim(n, 1, 30, "empty n");
        addFam(G, range(1, n).map(String), circlePts(n, 1));
        f.label = "N" + n; break;
      case "Kmn":
        if (f.m < 1 || f.n < 1 || f.m > 15 || f.n > 15) throw uerr("K_{m,n} needs 1 ≤ m, n ≤ 15");
        var wA = f.m - 1, wB = f.n - 1, wMax = Math.max(wA, wB);
        addFam(G, range(1, f.m).map(function (k) { return "a" + k; }), range(1, f.m).map(function (k) { return [(wMax - wA) / 2 + k - 1, 0]; }));
        addFam(G, range(1, f.n).map(function (k) { return "b" + k; }), range(1, f.n).map(function (k) { return [(wMax - wB) / 2 + k - 1, Math.max(1.4, wMax * 0.45)]; }));
        for (i = 1; i <= f.m; i++) for (j = 1; j <= f.n; j++) addEdge(G, "a" + i, "b" + j, null, false);
        f.label = "K" + f.m + "," + f.n; break;
      case "Q":
        lim(n, 1, 6, "Q_n");
        var N = 1 << n, qn = [], qp = [];
        for (i = 0; i < N; i++) {
          var b = i.toString(2); while (b.length < n) b = "0" + b; qn.push(b);
          qp.push(cubePos(i, n));
        }
        addFam(G, qn, qp);
        for (i = 0; i < N; i++) for (j = 0; j < n; j++) { var k2 = i ^ (1 << j); if (k2 > i) addEdge(G, qn[i], qn[k2], null, false); }
        f.label = "Q" + n; break;
      case "Petersen":
        addFam(G, range(1, 5).map(String), circlePts(5, 1));
        addFam(G, range(6, 10).map(String), circlePts(5, 0.48));
        for (i = 1; i <= 5; i++) { addEdge(G, i, i % 5 + 1, null, false); addEdge(G, i, i + 5, null, false); addEdge(G, i + 5, (i + 1) % 5 + 6, null, false); }
        f.label = "Petersen"; break;
      case "grid":
        if (f.r < 1 || f.c < 1 || f.r * f.c > 40) throw uerr("grid r x c needs r·c ≤ 40");
        var gn = [];
        for (i = 0; i < f.r; i++) for (j = 0; j < f.c; j++) { gn.push("v" + (i * f.c + j + 1)); }
        addFam(G, gn, gn.map(function (_, k) { return [k % f.c, Math.floor(k / f.c)]; }));
        for (i = 0; i < f.r; i++) for (j = 0; j < f.c; j++) {
          var id = i * f.c + j + 1;
          if (j + 1 < f.c) addEdge(G, "v" + id, "v" + (id + 1), null, false);
          if (i + 1 < f.r) addEdge(G, "v" + id, "v" + (id + f.c), null, false);
        }
        f.n = f.r * f.c; f.label = "grid " + f.r + "×" + f.c; break;
      case "prism":
        lim(n, 3, 15, "prism n");
        addFam(G, range(1, n).map(String), circlePts(n, 1));
        addFam(G, range(1, n).map(function (k) { return k + "'"; }), circlePts(n, 0.5));
        for (i = 1; i <= n; i++) { addEdge(G, i, i % n + 1, null, false); addEdge(G, i + "'", (i % n + 1) + "'", null, false); addEdge(G, i, i + "'", null, false); }
        f.label = "prism C" + n + "×K2"; break;
    }
  }
  function cubePos(i, n) {
    // Q1 line, Q2 square, Q3 square-in-square, higher dimensions: shifted copies
    var b = function (k) { return (i >> k) & 1; };
    var x = 0, y = 0;
    if (n >= 1) x += b(0) ? 1 : -1;
    if (n >= 2) y += b(1) ? 1 : -1;
    if (n >= 3) { var s = b(2) ? 0.45 : 1; x *= s; y *= s; }
    if (n >= 4 && b(3)) x += 2.6;
    if (n >= 5 && b(4)) y += 2.6;
    if (n >= 6 && b(5)) { x += 1.3; y += 1.3 * 0.0 + 5.4; }
    return [x, y];
  }

  function parse(text) {
    var G = newG(), comp = false;
    var lines = String(text).split("\n").map(function (l) { return l.replace(/\/\/.*$/, "").trim(); }).filter(Boolean);
    lines.forEach(function (line) {
      if (/^complement$/i.test(line)) { comp = true; return; }
      var mv = /^V\s*:\s*(.*)$/.exec(line);
      if (mv) { mv[1].split(/[\s,]+/).filter(Boolean).forEach(function (x) { vid(G, x); }); return; }
      var f = familyMatch(line);
      if (f) { buildFamily(G, f); return; }
      line = line.replace(/([A-Za-z0-9_']+)@\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?/g, function (m, a, x, y) {
        G.pos[vid(G, a)] = [+x, +y]; return " ";
      });
      line.split(/[,;]/).forEach(function (it) {
        it = it.trim(); if (!it) return;
        var dir = it.indexOf("->") >= 0 || it.indexOf("→") >= 0;
        var parts = dir ? it.split(/->|→/) : (/[-–]/.test(it) ? it.split(/[-–]/) : null);
        if (parts) {
          parts = parts.map(function (p) { return p.trim(); });
          var prev = null;
          parts.forEach(function (p) {
            if (!p) throw uerr("incomplete edge '" + it + "'");
            var w = null, mw = /^([^:]+):\s*(\d+(?:\.\d+)?)$/.exec(p);
            if (mw) { p = mw[1].trim(); w = +mw[2]; }
            if (prev !== null) addEdge(G, prev, p, w, dir); else vid(G, p);
            prev = p;
          });
          return;
        }
        var tk = it.split(/\s+/);
        if (tk.length === 1) { vid(G, tk[0]); return; }
        if (tk.length === 2) { addEdge(G, tk[0], tk[1], null, false); return; }
        if (tk.length === 3 && /^\d+(\.\d+)?$/.test(tk[2])) { addEdge(G, tk[0], tk[1], +tk[2], false); return; }
        throw uerr("cannot read '" + it + "' (write edges as a-b, a->b or 'a b')");
      });
    });
    if (G.directed === null) G.directed = false;
    if (!G.V.length) throw uerr("empty graph: give edges (a-b), V: a b c, or a family such as K5, C6, Petersen");
    if (comp) {
      if (G.directed) throw uerr("complement is for undirected graphs");
      var old = G.keys, n0 = G.V.length;
      G.E = []; G.keys = {}; G.weighted = false;
      for (var i = 0; i < n0; i++) for (var j = i + 1; j < n0; j++) if (!old[i + "-" + j]) { G.keys[i + "-" + j] = 1; G.E.push({ u: i, v: j, w: null }); }
      G.complemented = true;
      if (G.family) G.family = { t: "complement", base: G.family, label: "complement of " + G.family.label };
    }
    return finish(G);
  }
  function finish(G) {
    var n = G.V.length;
    G.n = n;
    G.adj = []; G.inn = []; G.uadj = []; G.A = [];
    for (var i = 0; i < n; i++) { G.adj.push([]); G.inn.push([]); G.uadj.push([]); G.A.push(new Array(n).fill(false)); }
    G.E.forEach(function (e) {
      G.adj[e.u].push(e.v);
      if (G.directed) G.inn[e.v].push(e.u); else G.adj[e.v].push(e.u);
      if (!G.A[e.u][e.v]) { G.A[e.u][e.v] = G.A[e.v][e.u] = true; G.uadj[e.u].push(e.v); G.uadj[e.v].push(e.u); }
    });
    G.uadj.forEach(function (l) { l.sort(function (a, b) { return a - b; }); });
    G.ue = 0; for (i = 0; i < n; i++) G.ue += G.uadj[i].length; G.ue /= 2;
    return G;
  }
  /* build a graph from names + edge pairs of indices */
  function make(names, pairs, directed) {
    var G = newG(); G.directed = !!directed;
    names.forEach(function (x) { vid(G, x); });
    pairs.forEach(function (p) { addEdge(G, names[p[0]], names[p[1]], p[2] == null ? null : p[2], !!directed); });
    return finish(G);
  }
  function family(name) { return parse(name); }
  function complementOf(G) {
    var pairs = [];
    for (var i = 0; i < G.n; i++) for (var j = i + 1; j < G.n; j++) if (!G.A[i][j]) pairs.push([i, j]);
    return make(G.V, pairs, false);
  }

  /* ================================================================
     BASIC PROPERTIES
     ================================================================ */
  function degrees(G) {
    if (!G.directed) return G.uadj.map(function (l) { return l.length; });
    return G.adj.map(function (l, i) { return l.length + G.inn[i].length; });
  }
  function inDeg(G) { return G.inn.map(function (l) { return l.length; }); }
  function outDeg(G) { return G.adj.map(function (l) { return l.length; }); }
  function degSeq(G) { return degrees(G).slice().sort(function (a, b) { return b - a; }); }

  function components(G, skip) {
    var n = G.n, seen = new Array(n).fill(false), comps = [];
    for (var s = 0; s < n; s++) {
      if (seen[s] || (skip && skip[s])) continue;
      var c = [s], q = [s]; seen[s] = true;
      while (q.length) {
        var u = q.shift();
        G.uadj[u].forEach(function (w) { if (!seen[w] && !(skip && skip[w])) { seen[w] = true; q.push(w); c.push(w); } });
      }
      comps.push(c.sort(function (a, b) { return a - b; }));
    }
    return comps;
  }
  function isConnected(G) { return G.n <= 1 || components(G).length === 1; }

  function scc(G) {
    // Tarjan on directed adjacency
    var n = G.n, index = 0, idx = new Array(n).fill(-1), low = new Array(n).fill(0), on = new Array(n).fill(false), st = [], out = [];
    function sc(v) {
      idx[v] = low[v] = index++; st.push(v); on[v] = true;
      G.adj[v].forEach(function (w) {
        if (idx[w] < 0) { sc(w); low[v] = Math.min(low[v], low[w]); }
        else if (on[w]) low[v] = Math.min(low[v], idx[w]);
      });
      if (low[v] === idx[v]) {
        var c = [], w;
        do { w = st.pop(); on[w] = false; c.push(w); } while (w !== v);
        out.push(c.sort(function (a, b) { return a - b; }));
      }
    }
    for (var v = 0; v < n; v++) if (idx[v] < 0) sc(v);
    return out;
  }

  function cutVertices(G) {
    var n = G.n, disc = new Array(n).fill(-1), low = new Array(n).fill(0), t = 0, cut = {}, br = [];
    function dfs(u, p) {
      disc[u] = low[u] = t++; var kids = 0;
      G.uadj[u].forEach(function (w) {
        if (disc[w] < 0) {
          kids++; dfs(w, u); low[u] = Math.min(low[u], low[w]);
          if (p >= 0 && low[w] >= disc[u]) cut[u] = 1;
          if (low[w] > disc[u]) br.push([Math.min(u, w), Math.max(u, w)]);
        } else if (w !== p) low[u] = Math.min(low[u], disc[w]);
      });
      if (p < 0 && kids > 1) cut[u] = 1;
    }
    for (var v = 0; v < n; v++) if (disc[v] < 0) dfs(v, -1);
    return { cut: Object.keys(cut).map(Number).sort(function (a, b) { return a - b; }), bridges: br.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }) };
  }
  function bridges(G) { return cutVertices(G).bridges; }

  /* ---------- max flow (Edmonds–Karp on a dense capacity matrix) ---------- */
  function maxflow(N, cap, s, t) {
    var flow = 0, F = cap.map(function (r) { return r.slice(); });
    while (true) {
      var par = new Array(N).fill(-1); par[s] = s; var q = [s];
      while (q.length && par[t] < 0) {
        var u = q.shift();
        for (var v = 0; v < N; v++) if (par[v] < 0 && F[u][v] > 0) { par[v] = u; q.push(v); }
      }
      if (par[t] < 0) break;
      var b = Infinity;
      for (v = t; v !== s; v = par[v]) b = Math.min(b, F[par[v]][v]);
      for (v = t; v !== s; v = par[v]) { F[par[v]][v] -= b; F[v][par[v]] += b; }
      flow += b;
    }
    // reachable set in residual graph
    var seen = new Array(N).fill(false), st = [s]; seen[s] = true;
    while (st.length) { var x = st.pop(); for (var y = 0; y < N; y++) if (!seen[y] && F[x][y] > 0) { seen[y] = true; st.push(y); } }
    return { flow: flow, S: seen };
  }
  function lambda(G) {
    var n = G.n;
    if (n <= 1) return { value: 0, cut: [] };
    if (!isConnected(G)) return { value: 0, cut: [] };
    var best = null;
    for (var t = 1; t < n; t++) {
      var cap = []; for (var i = 0; i < n; i++) { cap.push(new Array(n).fill(0)); }
      for (i = 0; i < n; i++) G.uadj[i].forEach(function (w) { cap[i][w] = 1; });
      var r = maxflow(n, cap, 0, t);
      if (!best || r.flow < best.value) {
        var cut = [];
        for (i = 0; i < n; i++) G.uadj[i].forEach(function (w) { if (i < w && r.S[i] !== r.S[w]) cut.push([i, w]); });
        best = { value: r.flow, cut: cut };
      }
    }
    return best;
  }
  function kappa(G) {
    var n = G.n, i, j;
    if (n <= 1) return { value: 0, cut: [] };
    if (!isConnected(G)) return { value: 0, cut: [] };
    var complete = true;
    for (i = 0; i < n && complete; i++) for (j = i + 1; j < n; j++) if (!G.A[i][j]) { complete = false; break; }
    if (complete) return { value: n - 1, cut: range(0, n - 2), complete: true };
    var INF = 1e9, best = null, N = 2 * n;
    for (var s = 0; s < n; s++) for (var t = s + 1; t < n; t++) {
      if (G.A[s][t]) continue;
      var cap = []; for (i = 0; i < N; i++) cap.push(new Array(N).fill(0));
      for (i = 0; i < n; i++) cap[2 * i][2 * i + 1] = (i === s || i === t) ? INF : 1;
      for (i = 0; i < n; i++) G.uadj[i].forEach(function (w) { cap[2 * i + 1][2 * w] = INF; });
      var r = maxflow(N, cap, 2 * s + 1, 2 * t);
      if (!best || r.flow < best.value) {
        var cut = [];
        for (i = 0; i < n; i++) if (r.S[2 * i] && !r.S[2 * i + 1]) cut.push(i);
        best = { value: r.flow, cut: cut };
      }
    }
    return best;
  }

  function bfsDist(G, s) {
    var d = new Array(G.n).fill(Infinity); d[s] = 0; var q = [s];
    while (q.length) { var u = q.shift(); G.uadj[u].forEach(function (w) { if (d[w] === Infinity) { d[w] = d[u] + 1; q.push(w); } }); }
    return d;
  }
  function distances(G) {
    var D = [], ecc = [];
    for (var s = 0; s < G.n; s++) { var d = bfsDist(G, s); D.push(d); ecc.push(Math.max.apply(null, d)); }
    var rad = Math.min.apply(null, ecc), dia = Math.max.apply(null, ecc);
    var centre = []; ecc.forEach(function (e, i) { if (e === rad) centre.push(i); });
    return { D: D, ecc: ecc, radius: rad, diameter: dia, centre: centre };
  }
  function girth(G) {
    var best = Infinity;
    for (var s = 0; s < G.n; s++) {
      var d = new Array(G.n).fill(-1), par = new Array(G.n).fill(-1); d[s] = 0; var q = [s];
      while (q.length) {
        var u = q.shift();
        G.uadj[u].forEach(function (w) {
          if (d[w] < 0) { d[w] = d[u] + 1; par[w] = u; q.push(w); }
          else if (par[u] !== w) best = Math.min(best, d[u] + d[w] + 1);
        });
      }
    }
    return best;
  }
  function countTriangles(G) {
    var c = 0;
    for (var i = 0; i < G.n; i++) for (var j = i + 1; j < G.n; j++) if (G.A[i][j]) for (var k = j + 1; k < G.n; k++) if (G.A[i][k] && G.A[j][k]) c++;
    return c;
  }
  /* number of (simple) cycles of length L in the underlying graph */
  function cycleCount(G, L) {
    var n = G.n, cnt = 0;
    if (L < 3 || L > n) return 0;
    for (var s = 0; s < n; s++) {
      var used = new Array(n).fill(false); used[s] = true;
      (function go(u, len) {
        if (len === L) { if (G.A[u][s]) cnt++; return; }
        G.uadj[u].forEach(function (w) { if (w > s && !used[w]) { used[w] = true; go(w, len + 1); used[w] = false; } });
      })(s, 1);
    }
    return cnt / 2;
  }

  /* ================================================================
     EULER
     ================================================================ */
  function euler(G) {
    var n = G.n, m = G.E.length, i;
    var res = { type: "none", odd: [], connected: true, path: [], edgeOrder: [], start: null };
    if (!m) { res.type = "empty"; return res; }
    var nonIso = []; var deg = degrees(G);
    for (i = 0; i < n; i++) if (deg[i] > 0) nonIso.push(i);
    var skip = {}; for (i = 0; i < n; i++) if (deg[i] === 0) skip[i] = 1;
    res.connected = components(G, skip).length === 1;
    var start = nonIso[0];
    if (!G.directed) {
      for (i = 0; i < n; i++) if (G.uadj[i].length % 2) res.odd.push(i);
      if (!res.connected) return res;
      if (res.odd.length === 0) res.type = "circuit";
      else if (res.odd.length === 2) { res.type = "trail"; start = res.odd[0]; }
      else return res;
    } else {
      var od = outDeg(G), id = inDeg(G), plus = [], minus = [], bad = false;
      for (i = 0; i < n; i++) {
        if (od[i] - id[i] === 1) plus.push(i); else if (id[i] - od[i] === 1) minus.push(i); else if (od[i] !== id[i]) bad = true;
      }
      res.plus = plus; res.minus = minus;
      res.odd = plus.concat(minus);
      if (!res.connected || bad) return res;
      if (!plus.length && !minus.length) res.type = "circuit";
      else if (plus.length === 1 && minus.length === 1) { res.type = "trail"; start = plus[0]; }
      else return res;
    }
    // Hierholzer
    var used = new Array(m).fill(false), inc = [];
    for (i = 0; i < n; i++) inc.push([]);
    G.E.forEach(function (e, k) { inc[e.u].push([e.v, k]); if (!G.directed) inc[e.v].push([e.u, k]); });
    var ptr = new Array(n).fill(0), stack = [[start, -1]], path = [];
    while (stack.length) {
      var top = stack[stack.length - 1], v = top[0];
      while (ptr[v] < inc[v].length && used[inc[v][ptr[v]][1]]) ptr[v]++;
      if (ptr[v] === inc[v].length) { path.push(stack.pop()); }
      else { var nx = inc[v][ptr[v]]; used[nx[1]] = true; stack.push([nx[0], nx[1]]); }
    }
    path.reverse();
    res.path = path.map(function (p) { return p[0]; });
    res.edgeOrder = path.slice(1).map(function (p) { return p[1]; });
    res.start = start;
    return res;
  }

  /* ================================================================
     HAMILTON (bitmask DP, n ≤ 16)
     ================================================================ */
  var HAM_MAX = 16;
  function hamilton(G) {
    var n = G.n;
    if (n > HAM_MAX) return { tooBig: true };
    var res = { cycle: null, path: null, count: null };
    if (n === 1) { res.path = [0]; return res; }
    var N = 1 << n, A = G.directed ? G.adj : G.uadj;
    var adjM = A.map(function (l) { var m = 0; l.forEach(function (w) { m |= 1 << w; }); return m; });
    // cycle count from vertex 0
    var cnt = new Float64Array(N * n);
    cnt[1 * n + 0] = 1;
    for (var mask = 1; mask < N; mask += 2) {
      for (var v = 0; v < n; v++) {
        var c = cnt[mask * n + v]; if (!c) continue;
        var nb = adjM[v] & ~mask;
        while (nb) { var b = nb & -nb, w = 31 - Math.clz32(b); nb ^= b; cnt[(mask | b) * n + w] += c; }
      }
    }
    var full = N - 1, total = 0, endV = -1;
    for (v = 1; v < n; v++) if (cnt[full * n + v] && (adjM[v] & 1)) { total += cnt[full * n + v]; if (endV < 0) endV = v; }
    if (n >= 3 || G.directed) res.count = G.directed ? total : total / 2;
    else res.count = 0;
    if (n === 2 && !G.directed) res.count = 0;
    if (res.count > 0) {
      // reconstruct a cycle backwards from endV
      var seq = [endV], m2 = full, cur = endV;
      while (m2 !== 1) {
        var pm = m2 & ~(1 << cur), found = -1;
        for (var u = 0; u < n; u++) if ((pm >> u) & 1 && cnt[pm * n + u] && (adjM[u] >> cur) & 1) { found = u; break; }
        seq.push(found); m2 = pm; cur = found;
      }
      seq.reverse(); // starts with 0
      seq.push(0);
      res.cycle = seq;
      res.path = seq.slice(0, n);
      return res;
    }
    // Hamiltonian path: reach[mask][v] from any start
    var reach = new Uint8Array(N * n), from = new Int8Array(N * n).fill(-1);
    for (v = 0; v < n; v++) reach[(1 << v) * n + v] = 1;
    for (mask = 1; mask < N; mask++) for (v = 0; v < n; v++) {
      if (!reach[mask * n + v]) continue;
      var nb2 = adjM[v] & ~mask;
      while (nb2) { var b2 = nb2 & -nb2, w2 = 31 - Math.clz32(b2); nb2 ^= b2; var k = (mask | b2) * n + w2; if (!reach[k]) { reach[k] = 1; from[k] = v; } }
    }
    for (v = 0; v < n; v++) if (reach[full * n + v]) {
      var p = [v], mm = full, cc = v;
      while (from[mm * n + cc] >= 0) { var pr = from[mm * n + cc]; mm &= ~(1 << cc); cc = pr; p.push(cc); }
      res.path = p.reverse();
      break;
    }
    return res;
  }

  /* ================================================================
     BIPARTITE
     ================================================================ */
  function bipartite(G) {
    var n = G.n, col = new Array(n).fill(-1), par = new Array(n).fill(-1);
    for (var s = 0; s < n; s++) {
      if (col[s] >= 0) continue;
      col[s] = 0; var q = [s];
      while (q.length) {
        var u = q.shift();
        for (var k = 0; k < G.uadj[u].length; k++) {
          var w = G.uadj[u][k];
          if (col[w] < 0) { col[w] = 1 - col[u]; par[w] = u; q.push(w); }
          else if (col[w] === col[u]) {
            // odd cycle through u, w and their BFS ancestors
            var pu = [u], pw = [w];
            var depth = function (x) { var d = 0; while (par[x] >= 0) { x = par[x]; d++; } return d; };
            var a = u, b = w, da = depth(a), db = depth(b);
            while (da > db) { a = par[a]; pu.push(a); da--; }
            while (db > da) { b = par[b]; pw.push(b); db--; }
            while (a !== b) { a = par[a]; b = par[b]; pu.push(a); pw.push(b); }
            pw.pop();
            return { ok: false, oddCycle: pu.concat(pw.reverse()) };
          }
        }
      }
    }
    var A = [], B = [];
    col.forEach(function (c, i) { (c ? B : A).push(i); });
    return { ok: true, parts: [A, B] };
  }

  /* ================================================================
     CLIQUES, INDEPENDENT SETS, COVERS
     ================================================================ */
  function maxCliqueOf(n, A) {
    var best = [];
    function bk(R, P, X) {
      if (!P.length && !X.length) { if (R.length > best.length) best = R.slice(); return; }
      if (R.length + P.length <= best.length) return;
      var pool = P.concat(X), piv = pool[0], pd = -1;
      pool.forEach(function (u) { var d = 0; P.forEach(function (v) { if (A[u][v]) d++; }); if (d > pd) { pd = d; piv = u; } });
      P.filter(function (v) { return !A[piv][v]; }).forEach(function (v) {
        bk(R.concat([v]), P.filter(function (w) { return A[v][w]; }), X.filter(function (w) { return A[v][w]; }));
        P = P.filter(function (w) { return w !== v; }); X = X.concat([v]);
      });
    }
    bk([], range(0, n - 1), []);
    return best.sort(function (a, b) { return a - b; });
  }
  function clique(G) { return maxCliqueOf(G.n, G.A); }
  function independentSet(G) {
    var C = G.A.map(function (r, i) { return r.map(function (x, j) { return i !== j && !x; }); });
    return maxCliqueOf(G.n, C);
  }
  function vertexCover(G) {
    var I = independentSet(G), inI = {}; I.forEach(function (x) { inI[x] = 1; });
    return range(0, G.n - 1).filter(function (v) { return !inI[v]; });
  }

  /* ================================================================
     MATCHING (Edmonds' blossom), PERFECT MATCHINGS, EDGE COVER
     ================================================================ */
  function maxMatching(G) {
    var n = G.n, adj = G.uadj, match = new Array(n).fill(-1), p = new Array(n), base = new Array(n), used = new Array(n), blossom = new Array(n), q;
    function lca(a, b) {
      var u2 = new Array(n).fill(false);
      while (true) { a = base[a]; u2[a] = true; if (match[a] === -1) break; a = p[match[a]]; }
      while (true) { b = base[b]; if (u2[b]) return b; b = p[match[b]]; }
    }
    function markPath(v, b, child) {
      while (base[v] !== b) { blossom[base[v]] = blossom[base[match[v]]] = true; p[v] = child; child = match[v]; v = p[match[v]]; }
    }
    function findPath(root) {
      used.fill(false); p.fill(-1); for (var i = 0; i < n; i++) base[i] = i;
      used[root] = true; q = [root]; var qh = 0;
      while (qh < q.length) {
        var v = q[qh++];
        for (var k = 0; k < adj[v].length; k++) {
          var to = adj[v][k];
          if (base[v] === base[to] || match[v] === to) continue;
          if (to === root || (match[to] !== -1 && p[match[to]] !== -1)) {
            var cb = lca(v, to); blossom.fill(false);
            markPath(v, cb, to); markPath(to, cb, v);
            for (i = 0; i < n; i++) if (blossom[base[i]]) { base[i] = cb; if (!used[i]) { used[i] = true; q.push(i); } }
          } else if (p[to] === -1) {
            p[to] = v;
            if (match[to] === -1) return to;
            used[match[to]] = true; q.push(match[to]);
          }
        }
      }
      return -1;
    }
    for (var r = 0; r < n; r++) if (match[r] === -1) {
      var v = findPath(r);
      while (v !== -1) { var pv = p[v], ppv = match[pv]; match[v] = pv; match[pv] = v; v = ppv; }
    }
    var edges = [];
    for (var i = 0; i < n; i++) if (match[i] > i) edges.push([i, match[i]]);
    return { size: edges.length, edges: edges, match: match };
  }
  function perfectMatchings(G) {
    var n = G.n;
    if (n % 2) return 0;
    if (n > 26) return null;
    var adjM = G.uadj.map(function (l) { var m = 0; l.forEach(function (w) { m |= 1 << w; }); return m; });
    var memo = new Map(), full = n === 31 ? 0x7fffffff : (1 << n) - 1;
    function f(mask) { // mask = vertices still free
      if (!mask) return 1;
      if (memo.has(mask)) return memo.get(mask);
      var low = mask & -mask, i = 31 - Math.clz32(low), rest = mask ^ low, nb = adjM[i] & rest, s = 0;
      while (nb) { var b = nb & -nb; nb ^= b; s += f(rest ^ b); }
      memo.set(mask, s); return s;
    }
    return f(full);
  }
  function edgeCover(G) {
    var deg = degrees(G);
    if (deg.some(function (d) { return d === 0; })) return null;
    var M = maxMatching(G), edges = M.edges.slice();
    for (var v = 0; v < G.n; v++) if (M.match[v] === -1) edges.push([Math.min(v, G.uadj[v][0]), Math.max(v, G.uadj[v][0])]);
    return { size: edges.length, edges: edges };
  }

  /* ================================================================
     COLOURING
     ================================================================ */
  function colourable(n, adj, k, budget) {
    var col = new Array(n).fill(-1), steps = 0;
    function pick() {
      var best = -1, bs = -1, bd = -1;
      for (var v = 0; v < n; v++) {
        if (col[v] >= 0) continue;
        var seen = {}, s = 0;
        adj[v].forEach(function (w) { if (col[w] >= 0 && !seen[col[w]]) { seen[col[w]] = 1; s++; } });
        if (s > bs || (s === bs && adj[v].length > bd)) { best = v; bs = s; bd = adj[v].length; }
      }
      return best;
    }
    function go(done, maxUsed) {
      if (++steps > budget) throw new Error("budget");
      if (done === n) return true;
      var v = pick(), bad = {};
      adj[v].forEach(function (w) { if (col[w] >= 0) bad[col[w]] = 1; });
      for (var c = 0; c < Math.min(k, maxUsed + 2); c++) {
        if (bad[c]) continue;
        col[v] = c;
        if (go(done + 1, Math.max(maxUsed, c))) return true;
        col[v] = -1;
      }
      return false;
    }
    return go(0, -1) ? col : null;
  }
  function chromatic(G) {
    var n = G.n;
    if (!G.ue) return { chi: n ? 1 : 0, colors: new Array(n).fill(0) };
    var w = clique(G).length;
    for (var k = Math.max(w, 2); k <= n; k++) {
      var c;
      try { c = colourable(n, G.uadj, k, 4e6); } catch (e) { return { chi: null, lower: k, note: "search limit reached" }; }
      if (c) return { chi: k, colors: c, omega: w };
    }
    return { chi: n, colors: range(0, n - 1) };
  }
  /* chromatic polynomial via partitions into independent sets (equivalent to deletion–contraction), n ≤ 12 */
  var CP_MAX = 12;
  function chromPoly(G) {
    var n = G.n;
    if (n > CP_MAX) return null;
    var N = 1 << n, adjM = G.uadj.map(function (l) { var m = 0; l.forEach(function (w) { m |= 1 << w; }); return m; });
    var indep = new Uint8Array(N); indep[0] = 1;
    for (var m = 1; m < N; m++) {
      var low = m & -m, i = 31 - Math.clz32(low), rest = m ^ low;
      indep[m] = indep[rest] && !(adjM[i] & rest) ? 1 : 0;
    }
    var g = new Array(N); g[0] = [1];
    for (m = 1; m < N; m++) {
      var lowb = m & -m, rst = m ^ lowb, acc = [];
      for (var S = rst; ; S = (S - 1) & rst) {
        var T = S | lowb;
        if (indep[T]) { var sub = g[m ^ T]; for (var j = 0; j < sub.length; j++) acc[j + 1] = (acc[j + 1] || 0) + sub[j]; }
        if (S === 0) break;
      }
      for (j = 0; j < acc.length; j++) acc[j] = acc[j] || 0;
      g[m] = acc;
    }
    var parts = g[N - 1]; // parts[j] = # partitions into j independent sets
    var poly = new Array(n + 1).fill(0);
    for (var jj = 1; jj < parts.length; jj++) {
      if (!parts[jj]) continue;
      var ff = fallingPoly(jj);
      for (var d = 0; d < ff.length; d++) poly[d] += parts[jj] * ff[d];
    }
    if (n === 0) poly = [1];
    return poly; // poly[d] = coefficient of k^d
  }
  function fallingPoly(j) { // k(k-1)...(k-j+1)
    var p = [1];
    for (var i = 0; i < j; i++) { // multiply by (k - i)
      var q = new Array(p.length + 1).fill(0);
      for (var d = 0; d < p.length; d++) { q[d + 1] += p[d]; q[d] -= i * p[d]; }
      p = q;
    }
    return p;
  }
  function polyEval(p, k) { var s = 0; for (var d = p.length - 1; d >= 0; d--) s = s * k + p[d]; return s; }
  function polyStr(p, v) {
    v = v || "k"; var s = "";
    for (var d = p.length - 1; d >= 0; d--) {
      var c = p[d]; if (!c) continue;
      var a = Math.abs(c), sign = c < 0 ? " − " : (s ? " + " : "");
      if (c < 0 && !s) sign = "−";
      var term = d === 0 ? String(a) : (a === 1 ? "" : a) + v + (d > 1 ? "^" + d : "");
      s += sign + term;
    }
    return s || "0";
  }
  function polyFactor(p) {
    var q = p.slice(), facs = [];
    while (q.length > 1 && q[q.length - 1] === 0) q.pop();
    for (var r = 0; r <= p.length && q.length > 1; r++) {
      var mult = 0;
      while (q.length > 1 && polyEval(q, r) === 0) {
        // synthetic division by (k - r)
        var deg = q.length - 1, nq = new Array(deg).fill(0); nq[deg - 1] = q[deg];
        for (var d = deg - 1; d >= 1; d--) nq[d - 1] = q[d] + r * nq[d];
        q = nq; mult++;
      }
      if (mult) facs.push([r, mult]);
    }
    var s = facs.map(function (f) { var b = f[0] === 0 ? "k" : "(k − " + f[0] + ")"; return b + (f[1] > 1 ? "^" + f[1] : ""); }).join("");
    if (q.length > 1 || q[0] !== 1) s += (s ? "·" : "") + (q.length > 1 ? "(" + polyStr(q) + ")" : String(q[0]));
    return s;
  }
  function chromIndex(G) {
    var m = G.E.length, n = G.n;
    if (G.directed) m = G.ue;
    if (!m) return { value: 0, colors: [] };
    if (m > 40) return null;
    var edges = [];
    for (var i = 0; i < n; i++) G.uadj[i].forEach(function (w) { if (i < w) edges.push([i, w]); });
    var D = Math.max.apply(null, G.uadj.map(function (l) { return l.length; }));
    // line graph adjacency
    var ladj = edges.map(function (e, a) {
      var l = []; edges.forEach(function (f, b) { if (a !== b && (e[0] === f[0] || e[0] === f[1] || e[1] === f[0] || e[1] === f[1])) l.push(b); });
      return l;
    });
    for (var k = D; k <= D + 1; k++) {
      var c;
      try { c = colourable(m, ladj, k, 6e6); } catch (e) { return { value: null, note: "search limit reached", delta: D }; }
      if (c) return { value: k, colors: c, edges: edges, delta: D };
    }
    return { value: null, delta: D };
  }

  /* ================================================================
     SPANNING TREES (Kirchhoff, Bareiss with BigInt)
     ================================================================ */
  function spanningTrees(G) {
    var n = G.n;
    if (n === 1) return 1n;
    if (!isConnected(G)) return 0n;
    var M = [];
    for (var i = 0; i < n - 1; i++) {
      var row = [];
      for (var j = 0; j < n - 1; j++) row.push(BigInt(i === j ? G.uadj[i].length : (G.A[i][j] ? -1 : 0)));
      M.push(row);
    }
    return bareiss(M);
  }
  function bareiss(M) {
    var n = M.length; if (!n) return 1n;
    var A = M.map(function (r) { return r.slice(); }), sign = 1n, prev = 1n;
    for (var k = 0; k < n - 1; k++) {
      if (A[k][k] === 0n) {
        var sw = -1;
        for (var r = k + 1; r < n; r++) if (A[r][k] !== 0n) { sw = r; break; }
        if (sw < 0) return 0n;
        var t = A[k]; A[k] = A[sw]; A[sw] = t; sign = -sign;
      }
      for (var i = k + 1; i < n; i++) for (var j = k + 1; j < n; j++) A[i][j] = (A[i][j] * A[k][k] - A[i][k] * A[k][j]) / prev;
      prev = A[k][k];
    }
    return sign * A[n - 1][n - 1];
  }
  function laplacian(G) {
    return G.A.map(function (r, i) { return r.map(function (x, j) { return i === j ? G.uadj[i].length : (x ? -1 : 0); }); });
  }

  /* ================================================================
     PLANARITY (necessary bounds + known cases)
     ================================================================ */
  function planar(G) {
    var n = G.n, e = G.ue, k = components(G).length, g = girth(G), checks = [], known = null;
    if (n >= 3) checks.push({ name: "e ≤ 3n − 6", lhs: e, rhs: 3 * n - 6, ok: e <= 3 * n - 6 });
    if (n >= 3 && g >= 4) checks.push({ name: "e ≤ 2n − 4 (no triangles)", lhs: e, rhs: 2 * n - 4, ok: e <= 2 * n - 4 });
    if (n >= 3 && g >= 5 && g !== Infinity) {
      var b = g * (n - 2) / (g - 2);
      checks.push({ name: "e ≤ g(n − 2)/(g − 2) with girth g = " + g, lhs: e, rhs: Math.round(b * 100) / 100, ok: e <= b + 1e-9 });
    }
    var f = G.family && !G.complemented ? G.family : null;
    if (f && G.E.length === famEdgeCount(f)) {
      if (f.t === "K") known = f.n <= 4;
      else if (f.t === "Kmn") known = Math.min(f.m, f.n) <= 2;
      else if (f.t === "Q") known = f.n <= 3;
      else if (f.t === "Petersen") known = false;
      else if (/^(C|P|W|star|empty|grid|prism)$/.test(f.t)) known = true;
    }
    if (known === null) {
      if (n <= 4) known = true;
      else if (e === n - k) known = true; // forest
      else if (e <= n + 2 - (k - 1) && n <= 5) known = null;
    }
    var fails = checks.filter(function (c) { return !c.ok; });
    var verdict = fails.length ? "non-planar" : (known === true ? "planar" : known === false ? "non-planar" : "unknown");
    return { n: n, e: e, k: k, girth: g, checks: checks, known: known, verdict: verdict, faces: e - n + 1 + k };
  }
  function famEdgeCount(f) {
    switch (f.t) {
      case "K": return f.n * (f.n - 1) / 2; case "C": return f.n; case "P": return f.n - 1; case "W": return 2 * (f.n - 1);
      case "star": return f.n - 1; case "empty": return 0; case "Kmn": return f.m * f.n; case "Q": return f.n * (1 << (f.n - 1));
      case "Petersen": return 15; case "grid": return f.r * (f.c - 1) + f.c * (f.r - 1); case "prism": return 3 * f.n;
    }
    return -1;
  }

  /* ================================================================
     DEGREE SEQUENCES
     ================================================================ */
  function seqParse(s) {
    var a = String(s).split(/[\s,;()]+/).filter(Boolean).map(function (x) {
      if (!/^\d+$/.test(x)) throw uerr("degree sequence must be non-negative integers ('" + x + "')");
      return +x;
    });
    if (!a.length) throw uerr("empty degree sequence");
    if (a.length > 40) throw uerr("at most 40 degrees");
    return a;
  }
  function havelHakimi(seq) {
    var s = seq.slice().sort(function (a, b) { return b - a; }), steps = [], sum = s.reduce(function (x, y) { return x + y; }, 0);
    if (sum % 2) return { graphical: false, reason: "sum of degrees " + sum + " is odd", steps: [{ seq: s.slice() }] };
    while (true) {
      s.sort(function (a, b) { return b - a; });
      if (!s.length || s[0] === 0) return { graphical: true, steps: steps.concat([{ seq: s.slice(), done: true }]) };
      var d = s[0], rest = s.slice(1);
      if (d > rest.length) return { graphical: false, reason: "first degree " + d + " exceeds the " + rest.length + " remaining vertices", steps: steps.concat([{ seq: s.slice(), take: d, fail: true }]) };
      var next = rest.map(function (x, i) { return i < d ? x - 1 : x; });
      if (next.some(function (x) { return x < 0; })) return { graphical: false, reason: "a degree became negative", steps: steps.concat([{ seq: s.slice(), take: d, fail: true }]) };
      steps.push({ seq: s.slice(), take: d, next: next.slice() });
      s = next;
    }
  }
  function erdosGallai(seq) {
    var d = seq.slice().sort(function (a, b) { return b - a; }), n = d.length, rows = [], ok = true, lhs = 0;
    var sum = d.reduce(function (x, y) { return x + y; }, 0);
    for (var k = 1; k <= n; k++) {
      lhs += d[k - 1];
      var rhs = k * (k - 1);
      for (var i = k; i < n; i++) rhs += Math.min(d[i], k);
      rows.push({ k: k, lhs: lhs, rhs: rhs, ok: lhs <= rhs });
      if (lhs > rhs) ok = false;
    }
    return { even: sum % 2 === 0, rows: rows, graphical: ok && sum % 2 === 0 };
  }
  function realise(seq) {
    var n = seq.length, res = seq.map(function (d, i) { return { i: i, d: d }; }), pairs = [];
    while (true) {
      res.sort(function (a, b) { return b.d - a.d || a.i - b.i; });
      if (!res[0] || res[0].d === 0) break;
      var top = res[0];
      if (top.d > res.length - 1) return null;
      for (var k = 1; k <= top.d; k++) { if (res[k].d <= 0) return null; res[k].d--; pairs.push([top.i, res[k].i]); }
      top.d = 0;
    }
    var names = seq.map(function (d, i) { return "v" + (i + 1); });
    return make(names, pairs, false);
  }

  /* ================================================================
     ISOMORPHISM
     ================================================================ */
  function invariants(G) {
    var bp = bipartite(G), dist = distances(G), comp = components(G).length;
    var inv = {
      n: G.n, e: G.ue,
      degseq: degSeq(G).join(" "),
      components: comp,
      bipartite: bp.ok ? "yes" : "no",
      triangles: countTriangles(G),
      c4: G.n <= 12 ? cycleCount(G, 4) : "–",
      c5: G.n <= 12 ? cycleCount(G, 5) : "–",
      girth: girth(G) === Infinity ? "∞" : girth(G),
      diameter: dist.diameter === Infinity ? "∞" : dist.diameter,
      compDeg: complementOf(G).uadj.map(function (l) { return l.length; }).sort(function (a, b) { return b - a; }).join(" ")
    };
    if (G.n <= 12) inv.chi = chromatic(G).chi;
    return inv;
  }
  function isomorphic(G1, G2) {
    if (G1.directed || G2.directed) throw uerr("isomorphism checker is for undirected graphs");
    if (G1.n !== G2.n) return { iso: false, reason: "different numbers of vertices (" + G1.n + " vs " + G2.n + ")" };
    if (G1.ue !== G2.ue) return { iso: false, reason: "different numbers of edges (" + G1.ue + " vs " + G2.ue + ")" };
    if (degSeq(G1).join() !== degSeq(G2).join()) return { iso: false, reason: "different degree sequences" };
    var n = G1.n;
    if (n > 12) return { iso: null, reason: "bijection search limited to n ≤ 12" };
    var d1 = degrees(G1), d2 = degrees(G2);
    var t1 = triPer(G1), t2 = triPer(G2);
    // order G1 vertices: BFS by highest degree so constraints bite early
    var order = [], seen = new Array(n).fill(false);
    while (order.length < n) {
      var s = -1; for (var v = 0; v < n; v++) if (!seen[v] && (s < 0 || d1[v] > d1[s])) s = v;
      var q = [s]; seen[s] = true;
      while (q.length) { var u = q.shift(); order.push(u); G1.uadj[u].slice().sort(function (a, b) { return d1[b] - d1[a]; }).forEach(function (w) { if (!seen[w]) { seen[w] = true; q.push(w); } }); }
    }
    var map = new Array(n).fill(-1), used = new Array(n).fill(false), steps = 0;
    function go(k) {
      if (++steps > 3e6) throw new Error("budget");
      if (k === n) return true;
      var a = order[k];
      for (var b = 0; b < n; b++) {
        if (used[b] || d2[b] !== d1[a] || t2[b] !== t1[a]) continue;
        var ok = true;
        for (var j = 0; j < k && ok; j++) { var x = order[j]; if (G1.A[a][x] !== G2.A[b][map[x]]) ok = false; }
        if (!ok) continue;
        map[a] = b; used[b] = true;
        if (go(k + 1)) return true;
        map[a] = -1; used[b] = false;
      }
      return false;
    }
    var found;
    try { found = go(0); } catch (e) { return { iso: null, reason: "search limit reached" }; }
    if (!found) return { iso: false, reason: "no adjacency-preserving bijection exists (exhaustive search)" };
    return { iso: true, map: map };
  }
  function triPer(G) {
    return range(0, G.n - 1).map(function (v) {
      var c = 0, l = G.uadj[v];
      for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++) if (G.A[l[i]][l[j]]) c++;
      return c;
    });
  }

  /* ================================================================
     LAYOUT + DRAWING
     ================================================================ */
  function isForestTree(G) { return !G.directed && G.ue === G.n - 1 && isConnected(G); }
  function treeLayout(G, root) {
    var n = G.n, pos = {}, next = 0, seen = new Array(n).fill(false);
    function place(v, d) {
      seen[v] = true;
      var kids = G.uadj[v].filter(function (w) { return !seen[w]; });
      kids.forEach(function (w) { seen[w] = true; });
      var xs = kids.map(function (w) { return place(w, d + 1); });
      var x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : next++;
      pos[v] = [x, d * 1.1];
      return x;
    }
    place(root || 0, 0);
    return pos;
  }
  function layout(G, mode) {
    var n = G.n, i, pos = {};
    var allPos = n && range(0, n - 1).every(function (v) { return G.pos[v]; });
    if (allPos) { for (i = 0; i < n; i++) pos[i] = [G.pos[i][0], G.pos[i][1]]; return pos; }
    mode = mode || "auto";
    if (mode === "auto") {
      if (range(0, n - 1).every(function (v) { return G.famPos[v]; })) { for (i = 0; i < n; i++) pos[i] = G.famPos[i]; return pos; }
      if (isForestTree(G) && n >= 3) return treeLayout(G, 0);
      mode = "circle";
    }
    if (mode === "tree") { if (isConnected(G)) return treeLayout(G, 0); mode = "circle"; }
    if (mode === "grid") {
      var cols = Math.ceil(Math.sqrt(n));
      for (i = 0; i < n; i++) pos[i] = [i % cols, Math.floor(i / cols)];
      return pos;
    }
    if (mode === "bipartite") {
      var bp = bipartite(G);
      if (bp.ok) {
        var A = bp.parts[0], B = bp.parts[1], xA = {};
        var w = Math.max(A.length, B.length) - 1;
        A.forEach(function (v, k) { xA[v] = (w - (A.length - 1)) / 2 + k; pos[v] = [xA[v], 0]; });
        var bc = B.map(function (v) {
          var nb = G.uadj[v].filter(function (x) { return xA[x] != null; });
          return [v, nb.length ? nb.reduce(function (s, x) { return s + xA[x]; }, 0) / nb.length : 0];
        }).sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; });
        bc.forEach(function (p, k) { pos[p[0]] = [(w - (B.length - 1)) / 2 + k, Math.max(1.4, w * 0.4)]; });
        return pos;
      }
      mode = "circle";
    }
    var pts = circlePts(n, 1, n === 2 ? Math.PI : null);
    for (i = 0; i < n; i++) pos[i] = pts[i];
    return pos;
  }
  var COLW = 6;
  function drawGraph(G, opt) {
    opt = opt || {};
    var n = G.n, P = layout(G, opt.layout), i;
    var maxLab = Math.max.apply(null, G.V.map(function (x) { return x.length; }));
    var R = maxLab <= 2 ? 15 : Math.min(24, 5 + maxLab * 4.2);
    // scale
    var xs = [], ys = [];
    for (i = 0; i < n; i++) { xs.push(P[i][0]); ys.push(P[i][1]); }
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs), minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    var md = Infinity;
    for (i = 0; i < n; i++) for (var j = i + 1; j < n; j++) md = Math.min(md, Math.hypot(xs[i] - xs[j], ys[i] - ys[j]));
    if (!isFinite(md) || md === 0) md = 1;
    var span = Math.max(maxX - minX, maxY - minY, 1e-9);
    var s = Math.max((2 * R + 30) / md, (opt.minSize || 150) / span);
    var cap = opt.maxW || 560;
    if ((maxX - minX) * s > cap) s = cap / (maxX - minX);
    if ((maxY - minY) * s > 440) s = Math.min(s, 440 / (maxY - minY));
    var pad = R + 16, padB = pad + (opt.sub ? 14 : 0);
    var W = (maxX - minX) * s + 2 * pad, H = (maxY - minY) * s + pad + padB;
    function X(v) { return pad + (P[v][0] - minX) * s; }
    function Y(v) { return pad + (P[v][1] - minY) * s; }
    var out = '<svg class="dmg-svg" viewBox="0 0 ' + r1(W) + " " + r1(H) + '" style="max-width:' + Math.ceil(Math.max(W, 120)) + 'px" role="img" aria-label="' + esc(opt.title || "graph") + '">';
    var hlE = opt.hlEdges || {}, eCls = opt.edgeCls || {}, eLab = opt.edgeLabel || {}, labels = "";
    var placed = [];
    var pairKey = function (u, v) { return G.directed ? u + ">" + v : Math.min(u, v) + "-" + Math.max(u, v); };
    G.E.forEach(function (e, k) {
      var u = e.u, v = e.v, x1 = X(u), y1 = Y(u), x2 = X(v), y2 = Y(v);
      var key = pairKey(u, v), cls = "ge" + (hlE[key] ? " hl" : "") + (eCls[key] ? " " + eCls[key] : "");
      var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      // bend if an edge passes through another vertex, or for antiparallel arcs
      var bend = 0;
      for (var w = 0; w < n; w++) {
        if (w === u || w === v) continue;
        var t = ((X(w) - x1) * dx + (Y(w) - y1) * dy) / (len * len);
        if (t > 0.02 && t < 0.98) { var px = x1 + t * dx - X(w), py = y1 + t * dy - Y(w); if (Math.hypot(px, py) < R + 3) { bend = Math.min(0.35 * len, 46); break; } }
      }
      if (G.directed && G.keys[v + ">" + u]) bend = Math.max(bend, 16);
      var mx, my, lx, ly, d;
      if (bend) {
        var cx = (x1 + x2) / 2 + nx * bend * 2, cy = (y1 + y2) / 2 + ny * bend * 2;
        var a1 = Math.atan2(cy - y1, cx - x1), a2 = Math.atan2(cy - y2, cx - x2);
        var sx = x1 + Math.cos(a1) * R, sy = y1 + Math.sin(a1) * R, ex = x2 + Math.cos(a2) * (R + (G.directed ? 2 : 0)), ey = y2 + Math.sin(a2) * (R + (G.directed ? 2 : 0));
        d = "M" + r1(sx) + "," + r1(sy) + " Q" + r1(cx) + "," + r1(cy) + " " + r1(ex) + "," + r1(ey);
        mx = (x1 + x2) / 4 + cx / 2; my = (y1 + y2) / 4 + cy / 2;
        out += '<path class="' + cls + '" d="' + d + '"' + (G.directed ? ' marker-end="url(#arr)"' : "") + "/>";
      } else {
        var sx2 = x1 + dx / len * R, sy2 = y1 + dy / len * R, ex2 = x2 - dx / len * (R + (G.directed ? 2 : 0)), ey2 = y2 - dy / len * (R + (G.directed ? 2 : 0));
        if (!G.directed) { sx2 = x1; sy2 = y1; ex2 = x2; ey2 = y2; }
        out += '<line class="' + cls + '" x1="' + r1(sx2) + '" y1="' + r1(sy2) + '" x2="' + r1(ex2) + '" y2="' + r1(ey2) + '"' + (G.directed ? ' marker-end="url(#arr)"' : "") + "/>";
        mx = (x1 + x2) / 2; my = (y1 + y2) / 2;
      }
      var lab = eLab[key] != null ? eLab[key] : (opt.weights !== false && e.w != null ? e.w : null);
      if (lab != null) {
        var off = 9, best = null;
        // try the midpoint first, then other points along the edge, avoiding labels already placed
        [0.5, 0.36, 0.64, 0.26, 0.74].some(function (t) {
          var bx = bend ? mx : x1 + t * dx, by = bend ? my : y1 + t * dy;
          var lxx = bx + nx * off, lyy = by + ny * off + 4;
          var clash = placed.some(function (q) { return Math.abs(q[0] - lxx) < 14 && Math.abs(q[1] - lyy) < 12; });
          if (!best || !clash) best = [lxx, lyy];
          return !clash || bend;
        });
        placed.push(best);
        labels += '<text class="gw" x="' + r1(best[0]) + '" y="' + r1(best[1]) + '">' + esc(lab) + "</text>";
      }
    });
    var cols = opt.colors, hlV = opt.hlVerts || {};
    for (i = 0; i < n; i++) {
      var vc = "gv";
      if (cols && cols[i] != null && cols[i] >= 0) vc += " c" + (cols[i] % COLW + 1);
      if (hlV[i]) vc += " hl";
      out += '<circle class="' + vc + '" cx="' + r1(X(i)) + '" cy="' + r1(Y(i)) + '" r="' + R + '"/>';
      out += '<text class="gl" x="' + r1(X(i)) + '" y="' + r1(Y(i)) + '">' + esc(G.V[i]) + "</text>";
      if (opt.sub && opt.sub[i] != null) out += '<text class="gsubv" x="' + r1(X(i)) + '" y="' + r1(Y(i) + R + 12) + '">' + esc(opt.sub[i]) + "</text>";
    }
    return out + labels + "</svg>";
  }
  function r1(x) { return Math.round(x * 10) / 10; }

  /* ================================================================
     WIDGET HELPERS
     ================================================================ */
  function nm(G, i) { return G.V[i]; }
  function setStr(G, list) { return "{" + list.map(function (i) { return nm(G, i); }).join(", ") + "}"; }
  function edgeStr(G, e) { return nm(G, e[0]) + (G.directed ? "→" : "–") + nm(G, e[1]); }
  function keyOf(G, u, v) { return G.directed ? u + ">" + v : Math.min(u, v) + "-" + Math.max(u, v); }
  function yes(b, t, f) { return '<span class="' + (b ? "yes" : "no") + '">' + esc(b ? t : f) + "</span>"; }
  function sec(title, inner) { return '<div class="w-section"><h5>' + esc(title) + "</h5>" + inner + "</div>"; }
  function fig(svg, cap) { return '<div class="dmg-fig">' + svg + (cap ? '<div class="dmg-cap">' + cap + "</div>" : "") + "</div>"; }
  function kv(pairs) { return '<div class="kv">' + pairs.map(function (p) { return "<b>" + p[0] + "</b><span>" + p[1] + "</span>"; }).join("") + "</div>"; }
  function infStr(x) { return x === Infinity ? "∞" : String(x); }

  var SHOWS = ["basic", "degrees", "connect", "euler", "hamilton", "bipartite", "colour", "color", "matching", "cover", "trees", "planar", "all"];

  function renderCalc(G, show, lay) {
    var h = "", has = function (k) { return show.indexOf(k) >= 0 || show.indexOf("all") >= 0; };
    var deg = degrees(G), n = G.n, e = G.E.length, i;
    var cv = cutVertices(G), conn = isConnected(G);
    var mainHl = {};
    if (has("connect")) cv.cut.forEach(function (v) { mainHl[v] = 1; });
    var mainHE = {};
    if (has("connect")) cv.bridges.forEach(function (b) { mainHE[keyOf(G, b[0], b[1])] = 1; });
    var colRes = (has("colour") || has("color")) ? chromatic(G) : null;
    h += fig(drawGraph(G, { layout: lay, hlVerts: mainHl, hlEdges: has("connect") ? mainHE : {}, colors: colRes && colRes.chi ? colRes.colors : null,
      sub: colRes && colRes.chi > COLW ? colRes.colors.map(function (c) { return "c" + (c + 1); }) : null }),
      (G.family ? esc(G.family.label) + " · " : "") + "n = " + n + ", e = " + e +
      (has("connect") && (cv.cut.length || cv.bridges.length) ? " · cut vertices / bridges highlighted" : "") +
      (colRes && colRes.chi ? " · optimal colouring with χ = " + colRes.chi + " colours" : ""));
    if (G.notes.length) h += '<div class="w-note">' + G.notes.map(esc).join("<br>") + "</div>";

    if (has("basic")) {
      var reg = deg.every(function (d) { return d === deg[0]; });
      var complete = !G.directed && G.ue === n * (n - 1) / 2;
      h += sec("Basics", '<div class="verdict-row">' +
        yes(!G.directed, "undirected", "directed") + yes(conn, G.directed ? "weakly connected" : "connected", "disconnected") +
        yes(reg, (reg ? deg[0] + "-regular" : ""), "not regular") + (complete ? yes(true, "complete", "") : "") +
        (!G.directed ? yes(isForestTree(G), "tree", G.ue === n - components(G).length ? "forest (not a tree)" : "not a tree") : "") +
        (!G.directed ? yes(bipartite(G).ok, "bipartite", "not bipartite") : "") + "</div>" +
        kv([["n (vertices)", n], ["e (edges)", e], ["degree sequence", degSeq(G).join(", ")], ["Δ / δ", Math.max.apply(null, deg) + " / " + Math.min.apply(null, deg)],
          ["components", components(G).length]]));
    }
    if (has("degrees")) {
      var rows = G.V.map(function (x, k) {
        return G.directed ? [esc(x), outDeg(G)[k], inDeg(G)[k], deg[k]] : [esc(x), deg[k], G.uadj[k].map(function (w) { return esc(nm(G, w)); }).join(", ")];
      });
      var sum = deg.reduce(function (a, b) { return a + b; }, 0), odd = [];
      deg.forEach(function (d, k) { if (d % 2) odd.push(k); });
      var inner = U.table(G.directed ? ["v", "out", "in", "total"] : ["v", "deg", "neighbours"], rows) +
        '<p class="w-note">Handshaking: Σ deg = ' + sum + " = 2·" + e + (G.directed ? "; Σ out = Σ in = " + e : "") +
        ". Odd-degree vertices (" + odd.length + "): " + (odd.length ? esc(setStr(G, odd)) : "none") + ".</p>";
      if (n <= 10) {
        inner += '<p class="w-note">Adjacency matrix (rows/columns in order ' + esc(G.V.join(", ")) + "):</p>" + matHtml(G.V.map(function (_, a) {
          return G.V.map(function (_, b) { return G.directed ? (G.keys[a + ">" + b] ? 1 : 0) : (G.A[a][b] ? 1 : 0); });
        }));
      }
      h += sec("Degrees", inner);
    }
    if (has("connect")) {
      var inner2 = "";
      if (G.directed) {
        var sc = scc(G);
        inner2 += kv([["strongly connected components", sc.length + ": " + sc.map(function (c) { return esc(setStr(G, c)); }).join(" ")],
          ["strongly connected?", sc.length === 1 ? "yes" : "no"], ["weakly connected?", conn ? "yes" : "no"]]);
        inner2 += '<p class="w-note">The measures below use the underlying undirected graph.</p>';
      }
      var comps = components(G), kap = kappa(G), lam = lambda(G), dist = distances(G), gi = girth(G);
      var delta = Math.min.apply(null, G.uadj.map(function (l) { return l.length; }));
      inner2 += kv([
        ["components", comps.length + (comps.length > 1 ? ": " + comps.map(function (c) { return esc(setStr(G, c)); }).join(" ") : "")],
        ["cut vertices", cv.cut.length ? esc(setStr(G, cv.cut)) : "none"],
        ["bridges (cut edges)", cv.bridges.length ? cv.bridges.map(function (b) { return esc(edgeStr({ V: G.V, directed: false }, b)); }).join(", ") : "none"],
        ["vertex connectivity κ", kap.value + (kap.complete ? " (complete graph: n − 1)" : kap.cut.length ? " — remove " + esc(setStr(G, kap.cut)) : "")],
        ["edge connectivity λ", lam.value + (lam.cut.length ? " — remove " + lam.cut.map(function (b) { return esc(edgeStr({ V: G.V, directed: false }, b)); }).join(", ") : "")],
        ["Whitney κ ≤ λ ≤ δ", kap.value + " ≤ " + lam.value + " ≤ " + delta],
        ["radius / diameter", comps.length > 1 ? "∞ (disconnected)" : infStr(dist.radius) + " / " + infStr(dist.diameter)],
        ["centre", comps.length > 1 ? "— (disconnected)" : esc(setStr(G, dist.centre))],
        ["girth", infStr(gi) + (gi === Infinity ? " (acyclic)" : "")]
      ]);
      if (n <= 12) inner2 += U.table(["v"].concat(G.V.map(esc)).concat(["ecc"]), G.V.map(function (x, a) {
        return [esc(x)].concat(dist.D[a].map(infStr)).concat(["<b>" + infStr(dist.ecc[a]) + "</b>"]);
      }));
      h += sec("Connectivity & distances", inner2);
    }
    if (has("euler")) {
      var eu = euler(G), inner3;
      var oddTxt = G.directed ? "vertices with out − in ≠ 0: " + (eu.odd.length ? esc(setStr(G, eu.odd)) : "none")
        : "odd-degree vertices: " + (eu.odd.length ? esc(setStr(G, eu.odd)) + " (" + eu.odd.length + ")" : "none");
      if (eu.type === "empty") inner3 = "<p>No edges.</p>";
      else {
        inner3 = '<div class="verdict-row">' + yes(eu.type === "circuit", "Euler circuit", "no Euler circuit") +
          yes(eu.type !== "none", eu.type === "trail" ? "Euler trail (open)" : "Euler trail", "no Euler trail") + "</div>" +
          '<p class="w-note">' + (eu.connected ? "Edges lie in one component. " : "The edges are not all in one component. ") + oddTxt + ".</p>";
        if (eu.type === "circuit" || eu.type === "trail") {
          var lab = {};
          eu.edgeOrder.forEach(function (k, j) { var ed = G.E[k]; lab[keyOf(G, ed.u, ed.v)] = j + 1; });
          inner3 += "<p>" + (eu.type === "circuit" ? "Circuit" : "Trail") + ': <span class="out-seq">' + esc(eu.path.map(function (v) { return nm(G, v); }).join(" → ")) + "</span></p>" +
            fig(drawGraph(G, { layout: lay, edgeLabel: lab, weights: false, maxW: 420 }), "numbers = order in which the edges are used");
        }
      }
      h += sec("Euler", inner3);
    }
    if (has("hamilton")) {
      var ha = hamilton(G), inner4;
      if (ha.tooBig) inner4 = '<p class="w-note">Hamiltonian search is limited to n ≤ ' + HAM_MAX + ".</p>";
      else {
        inner4 = '<div class="verdict-row">' + yes(!!ha.cycle, "Hamiltonian cycle", "no Hamiltonian cycle") + yes(!!ha.path, "Hamiltonian path", "no Hamiltonian path") + "</div>";
        var seq = ha.cycle || ha.path;
        if (seq) {
          var hE = {}; for (i = 0; i + 1 < seq.length; i++) hE[keyOf(G, seq[i], seq[i + 1])] = 1;
          inner4 += "<p>" + (ha.cycle ? "Cycle" : "Path") + ': <span class="out-seq">' + esc(seq.map(function (v) { return nm(G, v); }).join(" → ")) + "</span></p>";
          inner4 += fig(drawGraph(G, { layout: lay, hlEdges: hE, maxW: 420 }), "highlighted: the " + (ha.cycle ? "cycle" : "path"));
        }
        if (ha.count != null && n >= 3) inner4 += '<p class="w-note">Number of distinct Hamiltonian cycles' + (G.directed ? " (directed)" : " (a cycle and its reverse counted once)") + ": <b>" + ha.count + "</b>.</p>";
        if (!G.directed && n >= 3) {
          var minDeg = Math.min.apply(null, deg), dirac = minDeg >= n / 2, ore = true;
          for (i = 0; i < n; i++) for (var j2 = i + 1; j2 < n; j2++) if (!G.A[i][j2] && deg[i] + deg[j2] < n) ore = false;
          inner4 += '<p class="w-note">Dirac (δ ≥ n/2): ' + (dirac ? "holds" : "fails") + " · Ore (deg u + deg v ≥ n for non-adjacent u, v): " + (ore ? "holds" : "fails") + " — sufficient conditions only.</p>";
        }
      }
      h += sec("Hamilton", inner4);
    }
    if (has("bipartite")) {
      var bp = bipartite(G), inner5;
      if (bp.ok) inner5 = '<div class="verdict-row">' + yes(true, "bipartite", "") + "</div>" + kv([["part X", esc(setStr(G, bp.parts[0]))], ["part Y", esc(setStr(G, bp.parts[1]))]]) +
        fig(drawGraph(G, { layout: "bipartite", maxW: 420 }), "drawn with the two parts in rows");
      else {
        var oc = bp.oddCycle, oE = {};
        for (i = 0; i < oc.length; i++) oE[keyOf(G, oc[i], oc[(i + 1) % oc.length])] = 1;
        inner5 = '<div class="verdict-row">' + yes(false, "", "not bipartite") + "</div><p>Odd cycle (length " + oc.length + '): <span class="out-seq">' +
          esc(oc.concat([oc[0]]).map(function (v) { return nm(G, v); }).join(" – ")) + "</span></p>" + fig(drawGraph(G, { layout: lay, hlEdges: oE, maxW: 420 }), "an odd cycle (no 2-colouring exists)");
      }
      h += sec("Bipartite?", inner5);
    }
    if (has("colour") || has("color")) {
      var inner6 = "", w = clique(G), al = independentSet(G).length;
      var Dl = Math.max.apply(null, G.uadj.map(function (l) { return l.length; }));
      if (colRes.chi == null) inner6 += '<p class="w-note">χ search hit its limit (χ ≥ ' + colRes.lower + ").</p>";
      else {
        var classes = [];
        colRes.colors.forEach(function (c, v) { (classes[c] = classes[c] || []).push(v); });
        inner6 += kv([["χ (chromatic number)", "<b>" + colRes.chi + "</b>"],
          ["colour classes", classes.map(function (c, k) { return "c" + (k + 1) + " = " + esc(setStr(G, c)); }).join("; ")],
          ["ω (clique number)", w.length + " — " + esc(setStr(G, w))],
          ["bounds", "max(ω, ⌈n/α⌉) = max(" + w.length + ", ⌈" + n + "/" + al + "⌉) ≤ χ ≤ Δ + 1 = " + (Dl + 1)]]);
      }
      var cp = chromPoly(G);
      if (cp) {
        var vals = []; for (var kk = 1; kk <= Math.min(6, n + 1); kk++) vals.push("P(" + kk + ") = " + polyEval(cp, kk));
        inner6 += '<p>Chromatic polynomial: <span class="fx">P(G, k) = ' + esc(polyStr(cp)) + "</span></p>" +
          '<p class="w-note">Factored: ' + esc(polyFactor(cp)) + " · " + vals.join(", ") +
          " · degree n = " + n + ", coefficient of k^" + (n - 1) + " = −e = " + (cp[n - 1] || 0) + "</p>";
      } else inner6 += '<p class="w-note">Chromatic polynomial computed for n ≤ ' + CP_MAX + " only.</p>";
      var ci = chromIndex(G);
      if (ci && ci.value != null) {
        var ec = {};
        if (ci.edges) ci.edges.forEach(function (ed, k) { ec[keyOf(G, ed[0], ed[1])] = "ecol c" + (ci.colors[k] % COLW + 1); });
        var lab2 = {};
        if (ci.value > COLW && ci.edges) ci.edges.forEach(function (ed, k) { lab2[keyOf(G, ed[0], ed[1])] = ci.colors[k] + 1; });
        inner6 += '<p>Chromatic index χ′ = <b>' + ci.value + "</b> (Δ = " + ci.delta + (ci.value === ci.delta ? ", class 1" : ", class 2") + ")</p>" +
          (ci.edges && ci.edges.length <= 24 ? fig(drawGraph(G, { layout: lay, edgeCls: ec, edgeLabel: lab2, weights: false, maxW: 420 }), "a proper edge colouring with χ′ colours") :
            ci.edges ? '<p class="w-note">Colour classes (each a matching): ' + edgeClasses(G, ci) + "</p>" : "");
      } else if (ci) inner6 += '<p class="w-note">χ′ search hit its limit (Vizing: Δ ≤ χ′ ≤ Δ + 1).</p>';
      else inner6 += '<p class="w-note">χ′ computed for at most 40 edges (Vizing: χ′ = Δ or Δ + 1).</p>';
      h += sec("Colouring", inner6);
    }
    if (has("matching")) {
      var M = maxMatching(G), mE = {};
      M.edges.forEach(function (ed) { mE[keyOf(G, ed[0], ed[1])] = 1; });
      var pm = perfectMatchings(G);
      var free = range(0, n - 1).filter(function (v) { return M.match[v] < 0; });
      h += sec("Matching", kv([["maximum matching ν", "<b>" + M.size + "</b> — " + M.edges.map(function (ed) { return esc(edgeStr({ V: G.V, directed: false }, ed)); }).join(", ")],
        ["perfect?", M.size * 2 === n ? "yes" : "no" + (free.length ? " (unmatched: " + esc(setStr(G, free)) + ")" : "")],
        ["number of perfect matchings", pm == null ? "(n too large)" : pm]]) +
        fig(drawGraph(G, { layout: lay, hlEdges: mE, maxW: 420 }), "highlighted: a maximum matching"));
    }
    if (has("cover")) {
      var I = independentSet(G), C = vertexCover(G), Q = clique(G), EC = edgeCover(G), M2 = maxMatching(G);
      var inner7 = kv([["α (max independent set)", I.length + " — " + esc(setStr(G, I))],
        ["τ (min vertex cover)", C.length + " — " + esc(setStr(G, C))],
        ["ν (max matching)", M2.size],
        ["ρ (min edge cover)", EC ? EC.size + " — " + EC.edges.map(function (ed) { return esc(edgeStr({ V: G.V, directed: false }, ed)); }).join(", ") : "none (isolated vertex)"],
        ["ω (max clique)", Q.length + " — " + esc(setStr(G, Q))],
        ["Gallai checks", "α + τ = " + I.length + " + " + C.length + " = " + (I.length + C.length) + " = n" + (EC ? "; ν + ρ = " + M2.size + " + " + EC.size + " = " + (M2.size + EC.size) + " = n" : "")]]);
      var hv = {}; C.forEach(function (v) { hv[v] = 1; });
      var cols2 = range(0, n - 1).map(function (v) { return hv[v] ? 2 : 1; });
      inner7 += fig(drawGraph(G, { layout: lay, colors: cols2, maxW: 420 }), "orange = minimum vertex cover, green = maximum independent set");
      if (bipartite(G).ok) inner7 += '<p class="w-note">Bipartite, so König applies: ν = τ = ' + M2.size + ".</p>";
      h += sec("Covers & independence", inner7);
    }
    if (has("trees")) {
      var inner8 = "";
      if (G.directed) inner8 = '<p class="w-note">Spanning-tree counting is for undirected graphs.</p>';
      else {
        var st = spanningTrees(G), k2 = components(G).length;
        inner8 += kv([["tree?", isForestTree(G) ? "yes (connected, e = n − 1)" : "no"], ["forest?", G.ue === n - k2 ? "yes (e = n − k = " + (n - k2) + ")" : "no"],
          ["spanning trees τ(G)", "<b>" + st.toString() + "</b>" + (conn ? " (Kirchhoff: any cofactor of the Laplacian)" : " (disconnected)")]]);
        if (n <= 8) inner8 += '<p class="w-note">Laplacian L = D − A:</p>' + matHtml(laplacian(G));
        if (conn && n > 1) {
          // BFS spanning tree
          var seen = new Array(n).fill(false), tE = {}, q = [0]; seen[0] = true;
          while (q.length) { var u = q.shift(); G.uadj[u].forEach(function (x) { if (!seen[x]) { seen[x] = true; tE[keyOf(G, u, x)] = 1; q.push(x); } }); }
          inner8 += fig(drawGraph(G, { layout: lay, hlEdges: tE, maxW: 420 }), "highlighted: a BFS spanning tree from " + esc(nm(G, 0)));
        }
      }
      h += sec("Trees & spanning trees", inner8);
    }
    if (has("planar")) {
      var pl = planar(G);
      var rowsP = pl.checks.map(function (c) { return [esc(c.name), c.lhs + " ≤ " + c.rhs, c.ok ? '<span class="ok">holds</span>' : '<span class="bad">fails ⇒ non-planar</span>']; });
      var txt = pl.verdict === "planar" ? "planar" + (pl.known ? " (known for this graph)" : "") :
        pl.verdict === "non-planar" ? "non-planar" : "bounds satisfied — they are necessary conditions only, so planarity is not decided here";
      h += sec("Planarity", (rowsP.length ? U.table(["test", "values", "result"], rowsP) : "") +
        "<p>Verdict: <b>" + esc(txt) + "</b></p>" +
        (pl.verdict !== "non-planar" ? '<p class="w-note">If drawn without crossings: f = e − n + 1 + k = ' + pl.e + " − " + pl.n + " + 1 + " + pl.k + " = <b>" + pl.faces + "</b> faces (regions, including the outer one).</p>" : ""));
    }
    return h;
  }
  function edgeClasses(G, ci) {
    var cl = [];
    ci.edges.forEach(function (ed, k) { (cl[ci.colors[k]] = cl[ci.colors[k]] || []).push(edgeStr({ V: G.V, directed: false }, ed)); });
    return cl.map(function (c, k) { return "<b>" + (k + 1) + "</b>: " + esc(c.join(", ")); }).join("; ");
  }
  function matHtml(M) {
    var n = M[0] ? M[0].length : 0;
    return '<div class="mat" style="grid-template-columns:repeat(' + n + ',auto)">' + M.map(function (r) {
      return r.map(function (x) { return '<span class="' + (x > 0 ? "on" : "") + '">' + x + "</span>"; }).join("");
    }).join("") + "</div>";
  }

  /* ================================================================
     WIDGETS
     ================================================================ */
  DM.register("graph-calc", function (host) {
    var text = U.widgetSrc(host);
    var show = (host.getAttribute("data-show") || "basic degrees connect").toLowerCase().split(/[\s,]+/).filter(Boolean);
    var lay = host.getAttribute("data-layout") || "auto";
    var body = U.shell(host, "Graph analyser");
    U.editor(body, text, function (src, out) {
      var G = parse(src);
      out.innerHTML = renderCalc(G, show, lay);
    }, { static: host.getAttribute("data-static") === "1" });
  });

  DM.register("hh-sim", function (host) {
    var text = host.getAttribute("data-seq") || U.widgetSrc(host) || "3 3 2 2 2 1 1";
    var body = U.shell(host, "Havel–Hakimi: is this degree sequence graphical?");
    U.editor(body, text, function (src, out) {
      var seq = seqParse(src), hh = havelHakimi(seq), eg = erdosGallai(seq), h = "";
      h += '<div class="verdict-row">' + yes(hh.graphical, "graphical", "not graphical") + "</div>";
      if (!hh.graphical) h += "<p>" + esc(hh.reason) + ".</p>";
      h += sec("Havel–Hakimi steps", '<ol class="hh-steps">' + hh.steps.map(function (s) {
        if (s.done) return "<li><code>" + s.seq.join(", ") + "</code> — all zeros: graphical ✓</li>";
        if (s.fail) return '<li><code>' + s.seq.join(", ") + '</code> — remove ' + s.take + ' <span class="bad">✗ fails</span></li>';
        if (s.take == null) return "<li><code>" + s.seq.join(", ") + "</code></li>";
        var shown = s.seq.slice(1).map(function (x, i) { return i < s.take ? "<b>" + x + "</b>" : String(x); }).join(", ");
        return "<li><code>" + s.seq.join(", ") + "</code>: remove <b>" + s.take + "</b>, subtract 1 from the next " + s.take +
          " (" + shown + ") → <code>" + s.next.slice().sort(function (a, b) { return b - a; }).join(", ") + "</code></li>";
      }).join("") + "</ol>");
      h += sec("Erdős–Gallai", '<p class="w-note">Sorted d₁ ≥ … ≥ d_n; for every k: Σ_{i≤k} dᵢ ≤ k(k − 1) + Σ_{i>k} min(dᵢ, k). Sum even: ' + (eg.even ? "yes" : "no") + ".</p>" +
        U.table(["k", "Σ first k", "k(k−1) + Σ min(dᵢ,k)", ""], eg.rows.map(function (r) { return [r.k, r.lhs, r.rhs, r.ok ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>']; })));
      if (hh.graphical && seq.length <= 20 && seq.some(function (d) { return d > 0; })) {
        var G = realise(seq);
        if (G) h += sec("A realising simple graph", fig(drawGraph(G, { sub: degrees(G), maxW: 420 }), "small numbers = degrees"));
      }
      out.innerHTML = h;
    }, { rows: 1 });
  });

  DM.register("graph-iso", function (host) {
    var text = U.widgetSrc(host);
    var body = U.shell(host, "Isomorphism checker");
    U.editor(body, text, function (src, out) {
      var parts = src.split(/^\s*---\s*$/m);
      if (parts.length !== 2) throw uerr("give two graphs separated by a line ---");
      var G1 = parse(parts[0]), G2 = parse(parts[1]);
      var i1 = invariants(G1), i2 = invariants(G2), r = isomorphic(G1, G2);
      var h = '<div class="dmg-pair">' + fig(drawGraph(G1, { maxW: 300 }), "G₁") + fig(drawGraph(G2, { maxW: 300 }), "G₂") + "</div>";
      var names = { n: "n", e: "e", degseq: "degree sequence", components: "components", bipartite: "bipartite", triangles: "triangles (C₃)", c4: "4-cycles", c5: "5-cycles",
        girth: "girth", diameter: "diameter", compDeg: "complement degree seq.", chi: "χ" };
      h += U.table(["invariant", "G₁", "G₂", ""], Object.keys(names).filter(function (k) { return k in i1; }).map(function (k) {
        var same = String(i1[k]) === String(i2[k]);
        return [names[k], esc(String(i1[k])), esc(String(i2[k])), same ? '<span class="ok">=</span>' : '<span class="bad">≠</span>'];
      }));
      h += '<div class="verdict-row">' + (r.iso === null ? '<span>undecided</span>' : yes(r.iso, "isomorphic", "not isomorphic")) + "</div>";
      if (r.iso) h += "<p>Bijection G₁ → G₂: " + G1.V.map(function (x, k) { return "<code>" + esc(x) + "↦" + esc(G2.V[r.map[k]]) + "</code>"; }).join(" ") + "</p>";
      else {
        var diff = Object.keys(names).filter(function (k) { return k in i1 && String(i1[k]) !== String(i2[k]); }).map(function (k) { return names[k]; });
        h += "<p>" + esc(r.reason) + "." + (diff.length ? " Differing invariants (any one is enough): " + esc(diff.join(", ")) + "." : "") + "</p>";
      }
      out.innerHTML = h;
    });
  });

  /* ================================================================
     VALIDATORS + EXPORT
     ================================================================ */
  DM.validate["graph-calc"] = function (text, a) {
    try {
      var G = parse(text), errs = [];
      (a["data-show"] || "").toLowerCase().split(/[\s,]+/).filter(Boolean).forEach(function (s) { if (SHOWS.indexOf(s) < 0) errs.push("unknown data-show '" + s + "'"); });
      if (a["data-layout"] && ["auto", "circle", "grid", "bipartite", "tree"].indexOf(a["data-layout"]) < 0) errs.push("unknown data-layout");
      if (G.n > 40) errs.push("more than 40 vertices");
      return errs;
    } catch (e) { return [e.message]; }
  };
  DM.validate["hh-sim"] = function (text, a) {
    try { seqParse(a["data-seq"] || text); return []; } catch (e) { return [e.message]; }
  };
  DM.validate["graph-iso"] = function (text) {
    try {
      var parts = text.split(/^\s*---\s*$/m);
      if (parts.length !== 2) return ["give two graphs separated by ---"];
      parse(parts[0]); parse(parts[1]); return [];
    } catch (e) { return [e.message]; }
  };

  DM.eng.graph = {
    parse: parse, family: family, make: make, complement: complementOf,
    degrees: degrees, degSeq: degSeq, inDeg: inDeg, outDeg: outDeg,
    components: components, isConnected: isConnected, scc: scc,
    cutVertices: function (G) { return cutVertices(G).cut; }, bridges: bridges,
    kappa: kappa, lambda: lambda, distances: distances, girth: girth,
    triangles: countTriangles, cycleCount: cycleCount,
    euler: euler, hamilton: hamilton, bipartite: bipartite,
    chromatic: chromatic, chromPoly: chromPoly, polyStr: polyStr, polyFactor: polyFactor, polyEval: polyEval, chromIndex: chromIndex,
    maxMatching: maxMatching, perfectMatchings: perfectMatchings, vertexCover: vertexCover, independentSet: independentSet,
    edgeCover: edgeCover, clique: clique, spanningTrees: spanningTrees, laplacian: laplacian, planar: planar,
    havelHakimi: havelHakimi, erdosGallai: erdosGallai, realise: realise, seqParse: seqParse,
    invariants: invariants, isomorphic: isomorphic, layout: layout, draw: drawGraph, isTree: isForestTree
  };
})();
