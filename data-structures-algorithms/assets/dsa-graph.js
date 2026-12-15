/* =====================================================================
   GATE CSE · DSA notes — graph module (widget .graph-sim)
   ---------------------------------------------------------------------
   Body lines:  u v [w]   edge (directed when data-directed="1")
                node X    isolated vertex
                pos X x y layout position in a 600 × 360 box (optional)
   data-algo:   repr bfs dfs topo topo-kahn scc components bipartite
                articulation dijkstra bellman floyd prim kruskal
   data-start, data-order="input", data-lock, data-title.
   Pure functions on DSA.eng.graph (used by tools/test_graph.js).
   Conventions (BLUEPRINT.md): neighbours in increasing label order unless
   data-order="input"; DFS restarts from the smallest unvisited vertex;
   Dijkstra / Prim ties → smallest label; Kruskal → stable sort by weight;
   Bellman–Ford relaxes edges in body order (undirected: u→v then v→u).
   ===================================================================== */
(function () {
  "use strict";
  var D = window.DSA, U = D.util;
  var $ = U.$, esc = U.esc, fmt = U.fmt;
  var INF = Infinity;

  function arr(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(v); return a; }
  function isNum(x) { return /^-?\d+(\.\d+)?$/.test(x); }

  /* ================================================================
     PARSE
     ================================================================ */
  function parse(text, opt) {
    opt = opt || {};
    var lines = (Array.isArray(text) ? text : String(text || "").split("\n"))
      .map(function (l) { return String(l).trim(); })
      .filter(function (l) { return l && l.indexOf("//") !== 0; });
    var seen = {}, order = [], edges = [], pos = {}, errors = [];
    function addNode(x) { if (!Object.prototype.hasOwnProperty.call(seen, x)) { seen[x] = 1; order.push(x); } }
    lines.forEach(function (l) {
      var f = l.split(/[\s,]+/).filter(Boolean);
      var k = f[0].toLowerCase();
      if (k === "node" || k === "nodes") { f.slice(1).forEach(addNode); return; }
      if (k === "pos") {
        if (f.length !== 4 || isNaN(+f[2]) || isNaN(+f[3])) { errors.push("bad pos line “" + l + "” (use: pos X x y)"); return; }
        addNode(f[1]); pos[f[1]] = [+f[2], +f[3]]; return;
      }
      if (f.length < 2 || f.length > 3) { errors.push("bad edge line “" + l + "” (use: u v [w])"); return; }
      var w = f.length === 3 ? Number(f[2]) : 1;
      if (isNaN(w)) { errors.push("weight is not a number in “" + l + "”"); return; }
      addNode(f[0]); addNode(f[1]);
      edges.push({ u: f[0], v: f[1], w: w, hasW: f.length === 3 });
    });
    if (errors.length) throw new Error(errors.join("; "));
    var numeric = order.length > 0 && order.every(isNum);
    var nodes = order.slice().sort(numeric ? function (a, b) { return a - b; } : function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
    var idx = {}; nodes.forEach(function (x, i) { idx[x] = i; });
    var directed = !!opt.directed;
    edges.forEach(function (e, i) { e.id = i; e.a = idx[e.u]; e.b = idx[e.v]; });
    var adj = nodes.map(function () { return []; });
    var uadj = nodes.map(function () { return []; });
    edges.forEach(function (e) {
      adj[e.a].push({ v: e.b, w: e.w, id: e.id });
      if (!directed && e.a !== e.b) adj[e.b].push({ v: e.a, w: e.w, id: e.id });
      uadj[e.a].push({ v: e.b, w: e.w, id: e.id });
      if (e.a !== e.b) uadj[e.b].push({ v: e.a, w: e.w, id: e.id });
    });
    if (opt.order !== "input") {
      var by = function (p, q) { return p.v - q.v || p.id - q.id; };
      adj.forEach(function (l) { l.sort(by); });
      uadj.forEach(function (l) { l.sort(by); });
    }
    return {
      nodes: nodes, idx: idx, edges: edges, adj: adj, uadj: uadj, n: nodes.length, m: edges.length,
      directed: directed, pos: pos, weighted: edges.some(function (e) { return e.hasW; }), numeric: numeric
    };
  }
  function ensure(g, opt) { return (g && g.adj) ? g : parse(g, opt); }
  function startIdx(g, s) {
    if (s == null || s === "") return 0;
    if (!Object.prototype.hasOwnProperty.call(g.idx, String(s))) throw new Error("start vertex “" + s + "” is not in the graph");
    return g.idx[String(s)];
  }
  function toMap(g, a) { var o = {}; g.nodes.forEach(function (x, i) { o[x] = a[i]; }); return o; }
  function lab(g, i) { return i < 0 ? null : g.nodes[i]; }

  /* frame recorder */
  function Rec(g, src) { this.g = g; this.nc = arr(g.n, ""); this.ec = {}; this.sub = {}; this.frames = []; this.src = src == null ? -1 : src; }
  Rec.prototype.snap = function (note, tbl) {
    this.frames.push({ nc: this.nc.slice(), ec: Object.assign({}, this.ec), sub: Object.assign({}, this.sub), note: note, tbl: tbl || "", src: this.src });
  };
  function list(g, ids) { return ids.map(function (i) { return g.nodes[i]; }).join(", "); }

  /* ================================================================
     REPRESENTATION
     ================================================================ */
  function repr(g, opt) {
    g = ensure(g, opt);
    var n = g.n, M = [];
    for (var i = 0; i < n; i++) M.push(arr(n, 0));
    var indeg = arr(n, 0), outdeg = arr(n, 0), deg = arr(n, 0);
    g.edges.forEach(function (e) {
      var val = g.weighted ? e.w : 1;
      M[e.a][e.b] = g.weighted ? val : M[e.a][e.b] + 1;
      if (!g.directed) M[e.b][e.a] = M[e.a][e.b];
      outdeg[e.a]++; indeg[e.b]++;
      deg[e.a]++; deg[e.b]++;           // a self-loop adds 2
    });
    var lists = {};
    g.nodes.forEach(function (x, i) { lists[x] = g.adj[i].map(function (a) { return g.nodes[a.v] + (g.weighted ? "(" + a.w + ")" : ""); }); });
    var R = new Rec(g);
    R.snap("The graph has " + n + " vertices and " + g.m + " edges" + (g.directed ? " (directed)." : " (undirected)."));
    return {
      matrix: M, lists: lists, indeg: toMap(g, indeg), outdeg: toMap(g, outdeg), deg: toMap(g, deg),
      n: n, m: g.m, degSum: deg.reduce(function (s, x) { return s + x; }, 0), frames: R.frames
    };
  }

  /* ================================================================
     BFS
     ================================================================ */
  function bfs(g, s, opt) {
    g = ensure(g, opt);
    s = startIdx(g, s);
    var n = g.n, L = g.nodes, R = new Rec(g, s);
    var dist = arr(n, INF), par = arr(n, -1), seen = arr(n, false), order = [];
    var q = [s]; seen[s] = true; dist[s] = 0;
    R.nc[s] = "seen"; R.sub[s] = "0";
    function qs() { return " Queue: [" + list(g, q) + "]"; }
    R.snap("Start at " + L[s] + " (d = 0) and enqueue it." + qs());
    while (q.length) {
      var u = q.shift(); order.push(u); R.nc[u] = "cur";
      R.snap("Dequeue " + L[u] + " and scan its neighbours in order." + qs());
      g.adj[u].forEach(function (a) {
        if (!seen[a.v]) {
          seen[a.v] = true; dist[a.v] = dist[u] + 1; par[a.v] = u; q.push(a.v);
          R.ec[a.id] = "tree"; R.nc[a.v] = "seen"; R.sub[a.v] = String(dist[a.v]);
          R.snap("Discover " + L[a.v] + " from " + L[u] + ": d = " + dist[a.v] + ", enqueue." + qs());
        }
      });
      R.nc[u] = "done";
    }
    R.snap("BFS order: " + list(g, order) + ". Green edges form the BFS tree.");
    var levels = [];
    order.forEach(function (v) { (levels[dist[v]] = levels[dist[v]] || []).push(L[v]); });
    return { order: order.map(function (v) { return L[v]; }), dist: toMap(g, dist), parent: toMap(g, par.map(function (p) { return lab(g, p); })), levels: levels, frames: R.frames };
  }

  /* ================================================================
     DFS (+ edge classification)
     ================================================================ */
  function dfs(g, s, opt) {
    g = ensure(g, opt);
    opt = opt || {};
    var n = g.n, L = g.nodes;
    var s0 = startIdx(g, s);
    var R = new Rec(g, s0);
    var col = arr(n, 0), d = arr(n, 0), f = arr(n, 0), par = arr(n, -1), t = 0;
    var cls = {}, ecl = {}, order = [], fin = [], roots = [], hasCycle = false;
    var quiet = !!opt.quiet;
    function snap(note) { if (!quiet) R.snap(note); }
    function visit(u) {
      col[u] = 1; d[u] = ++t; order.push(u);
      R.nc[u] = "cur"; R.sub[u] = d[u] + "/";
      snap("Discover " + L[u] + " at time " + d[u] + ".");
      g.adj[u].forEach(function (a) {
        var v = a.v;
        if (!g.directed && cls[a.id]) return;
        var key = L[u] + "->" + L[v];
        if (col[v] === 0) {
          cls[a.id] = "tree"; ecl[key] = "tree"; R.ec[a.id] = "tree"; par[v] = u; R.nc[u] = "seen";
          snap("Tree edge " + L[u] + "→" + L[v] + " (" + L[v] + " is unvisited).");
          visit(v);
          R.nc[u] = "cur";
        } else if (col[v] === 1) {
          cls[a.id] = "back"; ecl[key] = "back"; R.ec[a.id] = "back"; hasCycle = true;
          snap("Back edge " + L[u] + "→" + L[v] + ": " + L[v] + " is still open (an ancestor) — a cycle.");
        } else {
          var c = d[u] < d[v] ? "fwd" : "cross";
          cls[a.id] = c; ecl[key] = c === "fwd" ? "forward" : "cross"; R.ec[a.id] = c;
          snap((c === "fwd" ? "Forward" : "Cross") + " edge " + L[u] + "→" + L[v] + ": " + L[v] + " is finished" +
            (c === "fwd" ? " and is a descendant of " + L[u] + "." : " and lies in another subtree / earlier tree."));
        }
      });
      col[u] = 2; f[u] = ++t; fin.push(u);
      R.nc[u] = "done"; R.sub[u] = d[u] + "/" + f[u];
      snap("Finish " + L[u] + " at time " + f[u] + ".");
    }
    var seq = [s0];
    for (var i = 0; i < n; i++) seq.push(i);
    seq.forEach(function (u) { if (col[u] === 0) { roots.push(u); visit(u); } });
    if (!quiet) R.snap("Discovery order: " + list(g, order) + ". Finish order: " + list(g, fin) + ".");
    return {
      order: order.map(function (v) { return L[v]; }), disc: toMap(g, d), fin: toMap(g, f),
      finishOrder: fin.map(function (v) { return L[v]; }), parent: toMap(g, par.map(function (p) { return lab(g, p); })),
      edgeClass: ecl, edgeClassById: cls, hasCycle: hasCycle, roots: roots.map(function (v) { return L[v]; }), frames: R.frames, _fin: fin
    };
  }

  function topo(g, opt) {
    g = ensure(g, opt);
    var r = dfs(g, null, opt);
    var ord = r.finishOrder.slice().reverse();
    var R = { frames: r.frames.slice() };
    if (g.directed && !r.hasCycle) R.frames.push(Object.assign({}, r.frames[r.frames.length - 1], { note: "Topological order = decreasing finish time: " + ord.join(", ") + "." }));
    else R.frames.push(Object.assign({}, r.frames[r.frames.length - 1], { note: g.directed ? "A back edge exists, so the graph has a cycle: no topological order." : "Topological sort needs a directed acyclic graph." }));
    return { order: (g.directed && !r.hasCycle) ? ord : null, isDAG: g.directed && !r.hasCycle, disc: r.disc, fin: r.fin, frames: R.frames };
  }

  function kahn(g, opt) {
    g = ensure(g, opt);
    var n = g.n, L = g.nodes, R = new Rec(g);
    var indeg = arr(n, 0);
    g.edges.forEach(function (e) { indeg[e.b]++; if (!g.directed && e.a !== e.b) indeg[e.a]++; });
    var ready = [], order = [], steps = [];
    for (var i = 0; i < n; i++) { R.sub[i] = "in " + indeg[i]; if (indeg[i] === 0) ready.push(i); }
    function rs() { return "[" + list(g, ready) + "]"; }
    R.snap("In-degrees computed. Vertices with in-degree 0 are ready: " + rs() + ".");
    while (ready.length) {
      ready.sort(function (a, b) { return a - b; });
      var before = rs();
      var u = ready.shift(); order.push(u);
      R.nc[u] = "cur"; R.sub[u] = "#" + order.length;
      g.adj[u].forEach(function (a) {
        if (a.v === u) return;
        indeg[a.v]--; R.ec[a.id] = "dim";
        if (R.nc[a.v] !== "done" && R.nc[a.v] !== "cur") R.sub[a.v] = "in " + indeg[a.v];
        if (indeg[a.v] === 0) { ready.push(a.v); R.nc[a.v] = "seen"; }
      });
      steps.push({ ready: before, pick: L[u] });
      R.snap("Ready " + before + " → output the smallest, " + L[u] + ", and delete its out-edges. Ready now " + rs() + ".");
      R.nc[u] = "done";
    }
    var ok = order.length === n;
    R.snap(ok ? "Kahn order: " + list(g, order) + "." : "Only " + order.length + " of " + n + " vertices output: the rest lie on a cycle.");
    return { order: ok ? order.map(function (v) { return L[v]; }) : null, partial: order.map(function (v) { return L[v]; }), isDAG: ok, steps: steps, frames: R.frames };
  }

  /* ================================================================
     SCC (Kosaraju), components, bipartite, articulation
     ================================================================ */
  function scc(g, opt) {
    g = ensure(g, opt);
    var n = g.n, L = g.nodes;
    var r1 = dfs(g, null, Object.assign({}, opt, { quiet: true }));
    var fin = r1._fin;
    var tadj = L.map(function () { return []; });
    g.edges.forEach(function (e) {
      tadj[e.b].push({ v: e.a, id: e.id });
      if (!g.directed && e.a !== e.b) tadj[e.a].push({ v: e.b, id: e.id });
    });
    tadj.forEach(function (l) { l.sort(function (p, q) { return p.v - q.v; }); });
    var R = new Rec(g);
    for (var i = 0; i < n; i++) R.sub[i] = r1.disc[L[i]] + "/" + r1.fin[L[i]];
    R.snap("Pass 1: DFS on G gives finish times (d/f). Decreasing finish order: " + list(g, fin.slice().reverse()) + ".");
    var comp = arr(n, -1), comps = [];
    fin.slice().reverse().forEach(function (s) {
      if (comp[s] >= 0) return;
      var c = comps.length, mem = [], st = [s];
      comp[s] = c;
      while (st.length) {
        var u = st.pop(); mem.push(u); R.nc[u] = "s" + (c % 6);
        tadj[u].forEach(function (a) { if (comp[a.v] < 0) { comp[a.v] = c; st.push(a.v); } });
      }
      mem.sort(function (a, b) { return a - b; });
      comps.push(mem);
      R.snap("Pass 2: DFS on Gᵀ from " + L[s] + " reaches {" + list(g, mem) + "} — SCC " + (c + 1) + ".");
    });
    g.edges.forEach(function (e) { R.ec[e.id] = comp[e.a] === comp[e.b] ? "on" : "dim"; });
    R.snap(comps.length + " strongly connected components. Faded edges join different SCCs (they form the condensation DAG).");
    return { count: comps.length, comps: comps.map(function (m) { return m.map(function (v) { return L[v]; }); }), comp: toMap(g, comp), frames: R.frames };
  }

  function components(g, opt) {
    g = ensure(g, opt);
    var n = g.n, L = g.nodes, R = new Rec(g);
    var comp = arr(n, -1), comps = [];
    for (var s = 0; s < n; s++) {
      if (comp[s] >= 0) continue;
      var c = comps.length, q = [s], mem = [];
      comp[s] = c;
      while (q.length) {
        var u = q.shift(); mem.push(u); R.nc[u] = "s" + (c % 6);
        g.uadj[u].forEach(function (a) { R.ec[a.id] = "on"; if (comp[a.v] < 0) { comp[a.v] = c; q.push(a.v); } });
      }
      mem.sort(function (a, b) { return a - b; });
      comps.push(mem);
      R.snap("Search from " + L[s] + " (smallest unvisited) finds component " + (c + 1) + ": {" + list(g, mem) + "}.");
    }
    R.snap(comps.length + " connected component" + (comps.length === 1 ? "" : "s") + (g.directed ? " (edge directions ignored: weakly connected components)." : "."));
    return { count: comps.length, comps: comps.map(function (m) { return m.map(function (v) { return L[v]; }); }), frames: R.frames };
  }

  function bipartite(g, opt) {
    g = ensure(g, opt);
    var n = g.n, L = g.nodes, R = new Rec(g);
    var color = arr(n, -1), conflict = null;
    for (var s = 0; s < n && !conflict; s++) {
      if (color[s] >= 0) continue;
      color[s] = 0; R.nc[s] = "s0"; R.sub[s] = "0";
      R.snap("Colour " + L[s] + " with side 0 and BFS from it.");
      var q = [s];
      while (q.length && !conflict) {
        var u = q.shift();
        for (var k = 0; k < g.uadj[u].length; k++) {
          var a = g.uadj[u][k];
          if (color[a.v] < 0) {
            color[a.v] = 1 - color[u]; R.nc[a.v] = "s" + color[a.v]; R.sub[a.v] = String(color[a.v]); R.ec[a.id] = "tree"; q.push(a.v);
            R.snap(L[a.v] + " gets the opposite side of " + L[u] + ": " + color[a.v] + ".");
          } else if (color[a.v] === color[u]) {
            conflict = [L[u], L[a.v]]; R.ec[a.id] = "back"; R.nc[u] = "s4"; R.nc[a.v] = "s4";
            R.snap("Edge " + L[u] + "–" + L[a.v] + " joins two vertices on the same side: odd cycle, NOT bipartite.");
            break;
          }
        }
      }
    }
    if (!conflict) R.snap("Every edge joins side 0 to side 1: the graph is bipartite.");
    var side0 = [], side1 = [];
    color.forEach(function (c, i) { if (c === 0) side0.push(L[i]); else if (c === 1) side1.push(L[i]); });
    return { bipartite: !conflict, color: toMap(g, color), sides: [side0, side1], conflict: conflict, frames: R.frames };
  }

  function articulation(g, opt) {
    g = ensure(g, opt);
    var n = g.n, L = g.nodes, R = new Rec(g);
    var disc = arr(n, 0), low = arr(n, 0), par = arr(n, -1), pe = arr(n, -1), t = 0;
    var isAP = arr(n, false), bridges = [], bridgeIds = [];
    function go(u) {
      disc[u] = low[u] = ++t; R.nc[u] = "cur"; R.sub[u] = disc[u] + "/" + low[u];
      R.snap("Visit " + L[u] + ": disc = low = " + disc[u] + ".");
      var children = 0;
      g.uadj[u].forEach(function (a) {
        var v = a.v;
        if (a.id === pe[u] || v === u) return;
        if (!disc[v]) {
          par[v] = u; pe[v] = a.id; children++; R.ec[a.id] = "tree"; R.nc[u] = "seen";
          go(v);
          low[u] = Math.min(low[u], low[v]); R.sub[u] = disc[u] + "/" + low[u]; R.nc[u] = "cur";
          if (par[u] !== -1 && low[v] >= disc[u]) isAP[u] = true;
          if (low[v] > disc[u]) { bridges.push([L[u], L[v]]); bridgeIds.push(a.id); R.ec[a.id] = "cur"; }
          R.snap("Back at " + L[u] + " from child " + L[v] + " (low " + low[v] + "): low(" + L[u] + ") = " + low[u] + "." +
            (par[u] !== -1 && low[v] >= disc[u] ? " low(" + L[v] + ") ≥ disc(" + L[u] + ") ⇒ " + L[u] + " is an articulation point." : "") +
            (low[v] > disc[u] ? " low(" + L[v] + ") > disc(" + L[u] + ") ⇒ " + L[u] + "–" + L[v] + " is a bridge." : ""));
        } else if (disc[v] < disc[u]) {
          low[u] = Math.min(low[u], disc[v]); R.sub[u] = disc[u] + "/" + low[u]; R.ec[a.id] = "back";
          R.snap("Back edge " + L[u] + "–" + L[v] + ": low(" + L[u] + ") = min(low, disc(" + L[v] + ")) = " + low[u] + ".");
        }
      });
      if (par[u] === -1 && children > 1) isAP[u] = true;
      R.nc[u] = isAP[u] ? "done art" : "done";
    }
    for (var s = 0; s < n; s++) if (!disc[s]) go(s);
    var aps = []; isAP.forEach(function (x, i) { if (x) aps.push(L[i]); });
    R.snap("Articulation points: " + (aps.length ? aps.join(", ") : "none") + ". Bridges: " + (bridges.length ? bridges.map(function (b) { return b.join("–"); }).join(", ") : "none") + ". (Labels show disc/low.)");
    return { points: aps, bridges: bridges, disc: toMap(g, disc), low: toMap(g, low), frames: R.frames };
  }

  /* ================================================================
     SHORTEST PATHS
     ================================================================ */
  function pathTo(g, prev, s, v) {
    if (v === s) return [g.nodes[s]];
    var p = [], guard = 0;
    while (v !== -1 && guard++ <= g.n) { p.push(g.nodes[v]); if (v === s) break; v = prev[v]; }
    if (p[p.length - 1] !== g.nodes[s]) return null;
    return p.reverse();
  }

  function dijkstra(g, s, opt) {
    g = ensure(g, opt);
    s = startIdx(g, s);
    var n = g.n, L = g.nodes, R = new Rec(g, s);
    var dist = arr(n, INF), prev = arr(n, -1), pedge = arr(n, -1), done = arr(n, false), order = [], iters = [];
    var hasNeg = g.edges.some(function (e) { return e.w < 0; });
    dist[s] = 0;
    for (var i = 0; i < n; i++) R.sub[i] = fmt(dist[i]);
    R.snap("Initialise d(" + L[s] + ") = 0 and every other d = ∞.");
    iters.push({ pick: null, dist: dist.slice() });
    for (var it = 0; it < n; it++) {
      var u = -1;
      for (var k = 0; k < n; k++) if (!done[k] && (u < 0 || dist[k] < dist[u])) u = k;
      if (u < 0 || dist[u] === INF) break;
      done[u] = true; order.push(u); R.nc[u] = "cur";
      R.snap("Extract " + L[u] + " (smallest tentative d = " + fmt(dist[u]) + "); its distance is now final.");
      g.adj[u].forEach(function (a) {
        var nd = dist[u] + a.w;
        if (nd < dist[a.v]) {
          var old = dist[a.v];
          if (pedge[a.v] >= 0 && R.ec[pedge[a.v]] === "on") delete R.ec[pedge[a.v]];
          dist[a.v] = nd; prev[a.v] = u; pedge[a.v] = a.id; R.ec[a.id] = "on"; R.sub[a.v] = fmt(nd);
          if (!done[a.v]) R.nc[a.v] = "seen";
          R.snap("Relax " + L[u] + "→" + L[a.v] + ": " + fmt(dist[u]) + " + " + a.w + " = " + fmt(nd) + " < " + fmt(old) + ", update." + (done[a.v] ? " (" + L[a.v] + " was already final — only possible with a negative edge.)" : ""));
        }
      });
      R.nc[u] = "done";
      iters.push({ pick: L[u], dist: dist.slice() });
    }
    pedge.forEach(function (id) { if (id >= 0) R.ec[id] = "tree"; });
    R.snap("Done. Green edges form the shortest-path tree; labels are final distances." + (hasNeg ? " Warning: negative edge present — Dijkstra may be wrong." : ""));
    var paths = {};
    L.forEach(function (x, v) { paths[x] = dist[v] === INF ? null : pathTo(g, prev, s, v); });
    return {
      dist: toMap(g, dist), prev: toMap(g, prev.map(function (p) { return lab(g, p); })), order: order.map(function (v) { return L[v]; }),
      iters: iters.map(function (x) { return { pick: x.pick, dist: toMap(g, x.dist) }; }), paths: paths, hasNeg: hasNeg, frames: R.frames
    };
  }

  function relaxList(g) {
    var out = [];
    g.edges.forEach(function (e) {
      out.push({ a: e.a, b: e.b, w: e.w, id: e.id });
      if (!g.directed && e.a !== e.b) out.push({ a: e.b, b: e.a, w: e.w, id: e.id });
    });
    return out;
  }

  function bellman(g, s, opt) {
    g = ensure(g, opt);
    s = startIdx(g, s);
    var n = g.n, L = g.nodes, R = new Rec(g, s);
    var E = relaxList(g);
    var dist = arr(n, INF), prev = arr(n, -1), pedge = arr(n, -1), passes = [dist.slice()];
    dist[s] = 0; passes[0] = dist.slice();
    function row(p) { return U.table(["pass"].concat(L), passes.map(function (d, i) { return [i].concat(d.map(fmt)); }), { hl: function (i) { return i === p; } }); }
    for (var i = 0; i < n; i++) R.sub[i] = fmt(dist[i]);
    R.snap("Initialise d(" + L[s] + ") = 0, others ∞. Each pass relaxes every edge in the listed order.", row(0));
    var many = n * E.length > 150;
    for (var p = 1; p <= n - 1; p++) {
      var changed = 0;
      E.forEach(function (e) {
        if (dist[e.a] === INF) return;
        var nd = dist[e.a] + e.w;
        if (nd < dist[e.b]) {
          if (pedge[e.b] >= 0 && R.ec[pedge[e.b]] === "on") delete R.ec[pedge[e.b]];
          dist[e.b] = nd; prev[e.b] = e.a; pedge[e.b] = e.id; R.ec[e.id] = "on"; R.sub[e.b] = fmt(nd); changed++;
          if (!many) R.snap("Pass " + p + ": relax " + L[e.a] + "→" + L[e.b] + ", d(" + L[e.b] + ") = " + fmt(nd) + ".", row(p - 1));
        }
      });
      passes.push(dist.slice());
      R.snap("End of pass " + p + ": " + changed + " update" + (changed === 1 ? "" : "s") + ".", row(p));
    }
    var neg = [];
    E.forEach(function (e) { if (dist[e.a] !== INF && dist[e.a] + e.w < dist[e.b]) { neg.push([L[e.a], L[e.b]]); R.ec[e.id] = "back"; } });
    if (!neg.length) pedge.forEach(function (id) { if (id >= 0) R.ec[id] = "tree"; });
    R.snap(neg.length ? "Check pass: edge " + neg[0].join("→") + " can still be relaxed ⇒ a negative cycle is reachable from " + L[s] + "." :
      "Check pass: no edge can be relaxed ⇒ no negative cycle; distances are final.", row(n - 1));
    return {
      dist: toMap(g, dist), prev: toMap(g, prev.map(function (q) { return lab(g, q); })),
      passes: passes.map(function (d) { return toMap(g, d); }), negCycle: neg.length > 0, negEdges: neg, frames: R.frames
    };
  }

  function matTable(L, M, chg, k) {
    var h = '<div class="dp-wrap"><table class="dp"><thead><tr><th></th>' + L.map(function (x, j) { return "<th" + (k === j ? ' class="cur"' : "") + ">" + esc(x) + "</th>"; }).join("") + "</tr></thead><tbody>";
    M.forEach(function (r, i) {
      h += "<tr><th>" + esc(L[i]) + "</th>" + r.map(function (x, j) {
        var c = chg && chg[i + "," + j] ? "chg" : (k != null && (i === k || j === k) ? "cur" : "");
        return "<td" + (c ? ' class="' + c + '"' : "") + ">" + fmt(x) + "</td>";
      }).join("") + "</tr>";
    });
    return h + "</tbody></table></div>";
  }

  function floyd(g, opt) {
    g = ensure(g, opt);
    var n = g.n, L = g.nodes, R = new Rec(g);
    var Dm = [], nx = [];
    for (var i = 0; i < n; i++) { Dm.push(arr(n, INF)); Dm[i][i] = 0; nx.push(arr(n, -1)); }
    g.edges.forEach(function (e) {
      if (e.w < Dm[e.a][e.b]) { Dm[e.a][e.b] = e.w; nx[e.a][e.b] = e.b; }
      if (!g.directed && e.w < Dm[e.b][e.a]) { Dm[e.b][e.a] = e.w; nx[e.b][e.a] = e.a; }
    });
    function copy(M) { return M.map(function (r) { return r.slice(); }); }
    var mats = [copy(Dm)], changes = [[]];
    R.snap("D⁽⁰⁾: direct edge weights, 0 on the diagonal, ∞ where there is no edge.", matTable(L, Dm, null, null));
    for (var k = 0; k < n; k++) {
      var chg = {}, cl = [];
      for (i = 0; i < n; i++) for (var j = 0; j < n; j++) {
        if (Dm[i][k] + Dm[k][j] < Dm[i][j]) { Dm[i][j] = Dm[i][k] + Dm[k][j]; nx[i][j] = nx[i][k]; chg[i + "," + j] = 1; cl.push([L[i], L[j]]); }
      }
      mats.push(copy(Dm)); changes.push(cl);
      R.nc = arr(n, ""); R.nc[k] = "cur";
      for (var q = 0; q < k; q++) R.nc[q] = "done";
      R.snap("D⁽" + (k + 1) + "⁾: allow " + L[k] + " as an intermediate vertex. d(i,j) = min(d(i,j), d(i," + L[k] + ") + d(" + L[k] + ",j)). " +
        (cl.length ? cl.length + " entr" + (cl.length === 1 ? "y" : "ies") + " improved (red)." : "No entry changes."), matTable(L, Dm, chg, k));
    }
    var negCycle = false;
    for (i = 0; i < n; i++) if (Dm[i][i] < 0) negCycle = true;
    R.nc = arr(n, "done");
    R.snap(negCycle ? "A negative diagonal entry ⇒ negative cycle." : "Final matrix D⁽" + n + "⁾ holds all-pairs shortest distances.", matTable(L, Dm, null, null));
    return { labels: L.slice(), mats: mats, final: copy(Dm), changes: changes, next: nx, negCycle: negCycle, frames: R.frames };
  }

  /* ================================================================
     MST
     ================================================================ */
  function prim(g, s, opt) {
    g = ensure(g, opt);
    s = startIdx(g, s);
    var n = g.n, L = g.nodes, R = new Rec(g, s);
    var key = arr(n, INF), par = arr(n, -1), pe = arr(n, -1), inT = arr(n, false), edges = [], total = 0, order = [], steps = [];
    key[s] = 0;
    for (var i = 0; i < n; i++) R.sub[i] = fmt(key[i]);
    R.snap("Start from " + L[s] + ": key(" + L[s] + ") = 0, every other key = ∞.");
    for (var it = 0; it < n; it++) {
      var u = -1;
      for (var k = 0; k < n; k++) if (!inT[k] && (u < 0 || key[k] < key[u])) u = k;
      if (u < 0 || key[u] === INF) break;
      inT[u] = true; order.push(u); R.nc[u] = "cur"; R.sub[u] = "✓";
      if (par[u] >= 0) { edges.push([L[par[u]], L[u], key[u]]); total += key[u]; R.ec[pe[u]] = "tree"; }
      R.snap(par[u] >= 0 ? "Add " + L[u] + " via edge " + L[par[u]] + "–" + L[u] + " (weight " + key[u] + ", the lightest edge leaving the tree). Total = " + total + "." : "Take " + L[u] + " into the tree.");
      g.uadj[u].forEach(function (a) {
        if (!inT[a.v] && a.w < key[a.v]) {
          if (pe[a.v] >= 0 && R.ec[pe[a.v]] === "cur") delete R.ec[pe[a.v]];
          key[a.v] = a.w; par[a.v] = u; pe[a.v] = a.id; R.ec[a.id] = "cur"; R.sub[a.v] = fmt(a.w); R.nc[a.v] = "seen";
        }
      });
      steps.push({ pick: L[u], edge: par[u] >= 0 ? [L[par[u]], L[u], key[u]] : null, key: toMap(g, key.map(function (x, j) { return inT[j] ? null : x; })) });
      R.snap("Update the keys of " + L[u] + "’s neighbours outside the tree. Orange edges are each outside vertex’s cheapest link to the tree.");
      R.nc[u] = "done";
    }
    var spanning = order.length === n;
    R.snap((spanning ? "MST complete: " : "Graph is disconnected — spanning tree of the start component only: ") + edges.length + " edges, total weight " + total + ".");
    return { edges: edges, total: total, order: order.map(function (v) { return L[v]; }), steps: steps, spanning: spanning, frames: R.frames };
  }

  function kruskal(g, opt) {
    g = ensure(g, opt);
    var n = g.n, L = g.nodes, R = new Rec(g);
    var sorted = g.edges.map(function (e, i) { return { e: e, i: i }; })
      .sort(function (p, q) { return p.e.w - q.e.w || p.i - q.i; }).map(function (x) { return x.e; });
    var parent = [], rank = arr(n, 0);
    for (var i = 0; i < n; i++) parent.push(i);
    function find(x) { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; }
    var log = [], edges = [], total = 0;
    R.snap("Sort edges by weight (ties keep input order): " + sorted.map(function (e) { return e.u + e.v + "(" + e.w + ")"; }).join(", ") + ".");
    sorted.forEach(function (e) {
      var ra = find(e.a), rb = find(e.b), ok = ra !== rb && edges.length < n - 1;
      var reason;
      if (e.a === e.b) reason = "self-loop";
      else if (ra === rb) reason = "same component (would form a cycle)";
      else if (!ok) reason = "tree already complete";
      if (ok) {
        if (rank[ra] < rank[rb]) { var t = ra; ra = rb; rb = t; }
        parent[rb] = ra; if (rank[ra] === rank[rb]) rank[ra]++;
        edges.push([e.u, e.v, e.w]); total += e.w; R.ec[e.id] = "tree"; R.nc[e.a] = "done"; R.nc[e.b] = "done";
      } else R.ec[e.id] = "rej";
      log.push({ u: e.u, v: e.v, w: e.w, accepted: ok, reason: ok ? "joins two components" : reason });
      R.snap((ok ? "Accept " : "Reject ") + e.u + "–" + e.v + " (" + e.w + "): " + (ok ? "its ends are in different components. Total = " + total + "." : reason + "."));
    });
    R.snap("MST" + (edges.length === n - 1 ? "" : " (spanning forest)") + ": " + edges.length + " edges, total weight " + total + ".");
    return { edges: edges, total: total, log: log, spanning: edges.length === n - 1, frames: R.frames };
  }

  D.eng.graph = {
    parse: parse, repr: repr, bfs: bfs, dfs: dfs, topo: topo, kahn: kahn, scc: scc, components: components, bipartite: bipartite,
    articulation: articulation, dijkstra: dijkstra, bellman: bellman, floyd: floyd, prim: prim, kruskal: kruskal
  };

  /* ================================================================
     WIDGET
     ================================================================ */
  var ALGOS = [
    ["repr", "Representation"], ["bfs", "BFS"], ["dfs", "DFS + edge classes"], ["topo", "Topological sort (DFS)"],
    ["topo-kahn", "Topological sort (Kahn)"], ["scc", "SCC (Kosaraju)"], ["components", "Connected components"],
    ["bipartite", "Bipartite check"], ["articulation", "Articulation points & bridges"], ["dijkstra", "Dijkstra"],
    ["bellman", "Bellman–Ford"], ["floyd", "Floyd–Warshall"], ["prim", "Prim"], ["kruskal", "Kruskal"]
  ];
  var NAME = {}; ALGOS.forEach(function (a) { NAME[a[0]] = a[1]; });
  var NEEDS_START = { bfs: 1, dfs: 1, dijkstra: 1, bellman: 1, prim: 1 };
  var uid = 0;

  function layout(g) {
    var P = [], n = g.n;
    g.nodes.forEach(function (x, i) {
      if (g.pos[x]) { P.push(g.pos[x]); return; }
      if (n === 1) { P.push([300, 180]); return; }
      var th = 2 * Math.PI * i / n;
      P.push([300 + 235 * Math.sin(th), 180 - 140 * Math.cos(th)]);
    });
    return P;
  }
  function mcolor(cls) {
    if (/\b(tree|on)\b/.test(cls)) return "c2";
    if (/\bcur\b/.test(cls)) return "c3";
    if (/\b(back|rej)\b/.test(cls)) return "c5";
    if (/\bfwd\b/.test(cls)) return "c4";
    if (/\bcross\b/.test(cls)) return "c6";
    return "g";
  }
  function draw(g, P, fr, id) {
    var r = 18, s = '<svg class="graph-svg" viewBox="0 0 600 360" role="img" aria-label="graph"><defs>';
    if (g.directed) ["g", "c2", "c3", "c4", "c5", "c6"].forEach(function (c) {
      s += '<marker id="gm' + id + "-" + c + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
        '<path d="M0,0 L10,5 L0,10 z" style="fill:var(' + (c === "g" ? "--border-strong" : "--" + c) + ')"/></marker>';
    });
    s += "</defs>";
    var pairs = {};
    g.edges.forEach(function (e) { pairs[e.a + ">" + e.b] = 1; });
    var labels = "";
    g.edges.forEach(function (e) {
      var cls = fr.ec[e.id] || "";
      var mk = g.directed ? ' marker-end="url(#gm' + id + "-" + mcolor(cls) + ')"' : "";
      var p = P[e.a], q = P[e.b], lx, ly;
      if (e.a === e.b) {
        var x = p[0], y = p[1];
        s += '<path class="gedge ' + cls + '" d="M' + (x - 9) + "," + (y - r + 3) + " C" + (x - 34) + "," + (y - 64) + " " + (x + 34) + "," + (y - 64) + " " + (x + 9) + "," + (y - r + 3) + '"' + mk + "/>";
        lx = x; ly = y - 54;
      } else {
        var dx = q[0] - p[0], dy = q[1] - p[1], len = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / len, uy = dy / len;
        var curved = g.directed && pairs[e.b + ">" + e.a];
        if (curved) {
          var mx = (p[0] + q[0]) / 2 - uy * 30, my = (p[1] + q[1]) / 2 + ux * 30;
          var a1 = Math.atan2(my - p[1], mx - p[0]), a2 = Math.atan2(my - q[1], mx - q[0]);
          var sx = p[0] + r * Math.cos(a1), sy = p[1] + r * Math.sin(a1), ex = q[0] + (r + 2) * Math.cos(a2), ey = q[1] + (r + 2) * Math.sin(a2);
          s += '<path class="gedge ' + cls + '" d="M' + sx + "," + sy + " Q" + mx + "," + my + " " + ex + "," + ey + '"' + mk + "/>";
          lx = 0.25 * p[0] + 0.5 * mx + 0.25 * q[0]; ly = 0.25 * p[1] + 0.5 * my + 0.25 * q[1];
        } else {
          var off = g.directed ? r + 2 : r;
          s += '<line class="gedge ' + cls + '" x1="' + (p[0] + ux * r) + '" y1="' + (p[1] + uy * r) + '" x2="' + (q[0] - ux * off) + '" y2="' + (q[1] - uy * off) + '"' + mk + "/>";
          lx = (p[0] + q[0]) / 2; ly = (p[1] + q[1]) / 2;
        }
      }
      if (g.weighted) labels += '<text class="gw" x="' + lx + '" y="' + (ly + 4) + '">' + esc(e.w) + "</text>";
    });
    s += labels;
    g.nodes.forEach(function (x, i) {
      var p = P[i], c = (fr.nc[i] || "") + (i === fr.src ? " src" : "");
      s += '<circle class="gnode ' + c + '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '"/>';
      s += '<text class="glabel" x="' + p[0] + '" y="' + (p[1] + 4.5) + '">' + esc(x) + "</text>";
      if (fr.sub[i] != null && fr.sub[i] !== "") {
        if (p[1] > 318) s += '<text class="gsub" x="' + (p[0] + r + 4) + '" y="' + (p[1] + 4) + '" style="text-anchor:start">' + esc(fr.sub[i]) + "</text>";
        else s += '<text class="gsub" x="' + p[0] + '" y="' + (p[1] + r + 14) + '">' + esc(fr.sub[i]) + "</text>";
      }
    });
    return s + "</svg>";
  }

  function thin(frames) {
    if (frames.length <= 200) return frames;
    var step = Math.ceil(frames.length / 200), out = [];
    frames.forEach(function (f, i) { if (i % step === 0 || i === frames.length - 1) out.push(f); });
    return out;
  }
  function mapRow(g, m) { return g.nodes.map(function (x) { return m[x] == null ? "–" : fmt(m[x]); }); }

  function result(g, algo, r, start) {
    var L = g.nodes, T = U.table, h = "";
    function kv(pairs) { return '<div class="kv-row">' + pairs.map(function (p) { return "<span>" + p[0] + ": <b>" + esc(p[1]) + "</b></span>"; }).join("") + "</div>"; }
    switch (algo) {
      case "repr":
        h += kv([["vertices n", r.n], ["edges m", r.m], [g.directed ? "Σ out-degree" : "Σ degree (= 2m)", g.directed ? r.m : r.degSum]]);
        h += "<p><b>Adjacency matrix</b>" + (g.weighted ? " (entries are weights, 0 = no edge)" : "") + "</p>" + matTable(L, r.matrix, null, null);
        h += "<p><b>Adjacency list</b> (space Θ(n + m))</p>" + T(["vertex", "list"], L.map(function (x) { return [esc(x), esc(r.lists[x].join(" → ") || "∅")]; }));
        h += g.directed ? T(["vertex", "in-degree", "out-degree"], L.map(function (x) { return [esc(x), r.indeg[x], r.outdeg[x]]; }))
          : T(["vertex", "degree"], L.map(function (x) { return [esc(x), r.deg[x]]; }));
        break;
      case "bfs":
        h += kv([["BFS order", r.order.join(", ")]]);
        h += T(["vertex", "d (edges from " + esc(start) + ")", "parent"], L.map(function (x) { return [esc(x), fmt(r.dist[x]), r.parent[x] == null ? "–" : esc(r.parent[x])]; }));
        h += "<p>Levels: " + r.levels.map(function (lv, i) { return "L" + i + " = {" + esc(lv.join(", ")) + "}"; }).join(" · ") + "</p>";
        break;
      case "dfs":
        h += kv([["discovery order", r.order.join(", ")], ["finish order", r.finishOrder.join(", ")], ["cycle", r.hasCycle ? "yes (back edge)" : "no"]]);
        h += T(["vertex", "d", "f", "parent"], L.map(function (x) { return [esc(x), r.disc[x], r.fin[x], r.parent[x] == null ? "–" : esc(r.parent[x])]; }));
        h += T(["edge (as explored)", "class"], Object.keys(r.edgeClass).map(function (k) { return [esc(k.replace("->", g.directed ? " → " : " – ")), r.edgeClass[k]]; }));
        h += '<p class="w-note">Edge colours: green tree, red dashed back, purple dotted forward, teal cross.' + (g.directed ? "" : " An undirected graph has only tree and back edges.") + "</p>";
        break;
      case "topo":
        h += r.isDAG ? kv([["topological order", r.order.join(", ")]]) : '<p class="bad">' + (g.directed ? "Cycle found (back edge): not a DAG." : "Set data-directed=\"1\": topological order needs a directed graph.") + "</p>";
        h += T(["vertex", "d", "f"], L.map(function (x) { return [esc(x), r.disc[x], r.fin[x]]; }));
        break;
      case "topo-kahn":
        h += r.isDAG ? kv([["Kahn order", r.order.join(", ")]]) : '<p class="bad">Cycle: only ' + esc(r.partial.join(", ")) + " could be output.</p>";
        h += T(["step", "ready set (in-degree 0)", "output"], r.steps.map(function (s, i) { return [i + 1, esc(s.ready), esc(s.pick)]; }));
        break;
      case "scc":
        h += kv([["number of SCCs", r.count]]);
        h += T(["SCC", "vertices"], r.comps.map(function (c, i) { return [i + 1, "{" + esc(c.join(", ")) + "}"]; }));
        break;
      case "components":
        h += kv([["components", r.count]]);
        h += T(["#", "vertices"], r.comps.map(function (c, i) { return [i + 1, "{" + esc(c.join(", ")) + "}"]; }));
        break;
      case "bipartite":
        h += r.bipartite ? kv([["bipartite", "yes"], ["side 0", "{" + r.sides[0].join(", ") + "}"], ["side 1", "{" + r.sides[1].join(", ") + "}"]])
          : kv([["bipartite", "no"], ["conflict edge", r.conflict.join("–") + " (odd cycle)"]]);
        break;
      case "articulation":
        h += kv([["articulation points", r.points.join(", ") || "none"], ["bridges", r.bridges.map(function (b) { return b.join("–"); }).join(", ") || "none"]]);
        h += T(["vertex", "disc", "low"], L.map(function (x) { return [esc(x), r.disc[x], r.low[x]]; }));
        break;
      case "dijkstra":
        h += kv([["extraction order", r.order.join(", ")]]);
        if (r.hasNeg) h += '<p class="bad">Negative edge present: Dijkstra’s answer may be wrong (use Bellman–Ford).</p>';
        h += "<p><b>Distance table after each extraction</b></p>" +
          T(["step", "extracted"].concat(L.map(esc)), r.iters.map(function (it, i) { return [i, it.pick == null ? "init" : esc(it.pick)].concat(mapRow(g, it.dist)); }));
        h += T(["vertex", "distance", "path"], L.map(function (x) { return [esc(x), fmt(r.dist[x]), r.paths[x] ? esc(r.paths[x].join(" → ")) : "unreachable"]; }));
        break;
      case "bellman":
        h += "<p><b>d after each pass</b> (edges relaxed in body order" + (g.directed ? "" : "; each undirected edge both ways") + ")</p>" +
          T(["pass"].concat(L.map(esc)), r.passes.map(function (d, i) { return [i].concat(mapRow(g, d)); }));
        h += r.negCycle ? '<p class="bad">Negative cycle reachable from the source (edge ' + esc(r.negEdges[0].join("→")) + " still relaxes).</p>" : '<p class="ok">No negative cycle: the values in the last row are the shortest distances.</p>';
        break;
      case "floyd":
        h += "<p><b>Final distance matrix</b></p>" + matTable(L, r.final, null, null);
        if (r.negCycle) h += '<p class="bad">Negative cycle (negative diagonal entry).</p>';
        h += '<details class="more"><summary>All matrices D⁽⁰⁾ … D⁽' + L.length + "⁾</summary><div>" + r.mats.map(function (M, k) {
          var chg = {}; (r.changes[k] || []).forEach(function (c) { chg[g.idx[c[0]] + "," + g.idx[c[1]]] = 1; });
          return "<p>D⁽" + k + "⁾" + (k ? " (via " + esc(L[k - 1]) + ")" : "") + "</p>" + matTable(L, M, chg, k ? k - 1 : null);
        }).join("") + "</div></details>";
        break;
      case "prim":
        h += kv([["MST weight", r.total], ["vertex order", r.order.join(", ")]]);
        if (!r.spanning) h += '<p class="bad">Graph is disconnected: only the start component is spanned.</p>';
        h += T(["step", "vertex added", "edge", "keys of vertices outside the tree"], r.steps.map(function (s, i) {
          return [i + 1, esc(s.pick), s.edge ? esc(s.edge[0] + "–" + s.edge[1] + " (" + s.edge[2] + ")") : "start",
            esc(L.filter(function (x) { return s.key[x] != null; }).map(function (x) { return x + ":" + fmt(s.key[x]); }).join("  ") || "—")];
        }));
        break;
      case "kruskal":
        h += kv([["MST weight", r.total], ["edges in order", r.edges.map(function (e) { return e[0] + e[1]; }).join(", ")]]);
        h += T(["edge", "weight", "action"], r.log.map(function (x) {
          return [esc(x.u + "–" + x.v), x.w, x.accepted ? '<span class="ok">accept</span>' : '<span class="bad">reject</span> · ' + esc(x.reason)];
        }));
        break;
    }
    return h;
  }

  function runAlgo(g, algo, start) {
    switch (algo) {
      case "repr": return repr(g);
      case "bfs": return bfs(g, start);
      case "dfs": return dfs(g, start);
      case "topo": return topo(g);
      case "topo-kahn": return kahn(g);
      case "scc": return scc(g);
      case "components": return components(g);
      case "bipartite": return bipartite(g);
      case "articulation": return articulation(g);
      case "dijkstra": return dijkstra(g, start);
      case "bellman": return bellman(g, start);
      case "floyd": return floyd(g);
      case "prim": return prim(g, start);
      case "kruskal": return kruskal(g);
    }
    throw new Error("unknown algorithm “" + algo + "”");
  }

  function setupGraph(host) {
    var src = U.srcText(host);
    var directed = /^(1|true|yes)$/i.test(host.getAttribute("data-directed") || "");
    var order = host.getAttribute("data-order") || "";
    var algo = host.getAttribute("data-algo") || "bfs";
    var start = host.getAttribute("data-start") || "";
    var lock = host.hasAttribute("data-lock");
    var body = U.shell(host, "Graph · " + (NAME[algo] || algo));
    var g;
    try {
      g = parse(src, { directed: directed, order: order });
      if (!g.n) throw new Error("no vertices: give edges as lines “u v [w]”");
    } catch (e) { body.innerHTML = '<div class="w-err">Graph input error: ' + esc(e.message) + "</div>"; return; }
    if (!start || !Object.prototype.hasOwnProperty.call(g.idx, start)) start = g.nodes[0];
    var id = ++uid, P = layout(g);
    body.innerHTML = '<div class="w-row">' +
      (lock ? "" : U.field("Algorithm ", U.select("g-algo", ALGOS, algo))) +
      '<span class="g-start-wrap">' + U.field("Start ", U.select("g-start", g.nodes, start)) + "</span>" +
      '<span class="w-note">' + g.n + " vertices · " + g.m + " edges · " + (g.directed ? "directed" : "undirected") + (order === "input" ? " · input order" : "") + "</span></div>" +
      '<div class="g-view"></div><div class="g-step"></div><div class="step-note g-note"></div><div class="g-ftbl"></div><div class="g-result"></div>';
    var view = $(".g-view", body), stepBox = $(".g-step", body), note = $(".g-note", body), ftbl = $(".g-ftbl", body), res = $(".g-result", body);
    function run() {
      $(".g-start-wrap", body).style.display = NEEDS_START[algo] ? "" : "none";
      stepBox.innerHTML = ""; ftbl.innerHTML = ""; res.innerHTML = "";
      var r;
      try { r = runAlgo(g, algo, start); }
      catch (e) { view.innerHTML = ""; note.textContent = ""; res.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; return; }
      var frames = thin(r.frames);
      D.stepper(stepBox, frames.length, function (i) {
        var fr = frames[i];
        view.innerHTML = draw(g, P, fr, id);
        note.textContent = fr.note;
        ftbl.innerHTML = fr.tbl || "";
      }, { start: frames.length - 1 });
      res.innerHTML = result(g, algo, r, start);
    }
    body.addEventListener("change", function (e) {
      if (e.target.classList.contains("g-algo")) { algo = e.target.value; $(".widget-head", host).textContent = host.getAttribute("data-title") || "Graph · " + NAME[algo]; run(); }
      if (e.target.classList.contains("g-start")) { start = e.target.value; run(); }
    });
    run();
  }

  D.register("graph-sim", setupGraph);
})();
