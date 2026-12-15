// Graph engine tests (run through tools/engine_test.js).
var DSA = require("./load.js");
var eq = __T.eq;
var G = DSA.eng.graph;
function P(txt, directed) { return G.parse(txt.split(";"), { directed: directed }); }

// CLRS Dijkstra (Fig 24.6)
var dj = G.dijkstra(P("s t 10;s y 5;t x 1;t y 2;y t 3;y x 9;y z 2;x z 4;z x 6;z s 7", true), "s");
eq("dijkstra dist", dj.dist, { s: 0, t: 8, x: 9, y: 5, z: 7 });
eq("dijkstra order", dj.order, ["s", "y", "z", "t", "x"]);
eq("dijkstra path x", dj.paths.x, ["s", "y", "t", "x"]);

// CLRS Bellman-Ford (Fig 24.4)
var bf = G.bellman(P("s t 6;s y 7;t x 5;t y 8;t z -4;x t -2;y x -3;y z 9;z s 2;z x 7", true), "s");
eq("bellman dist", bf.dist, { s: 0, t: 2, x: 4, y: 7, z: -2 });
eq("bellman neg", bf.negCycle, false);
var bn = G.bellman(P("a b 1;b c -2;c a -1;a d 4", true), "a");
eq("bellman neg cycle", bn.negCycle, true);

// BFS
var b = G.bfs(P("1 2;1 3;2 4;3 4;4 5", false), "1");
eq("bfs order", b.order, ["1", "2", "3", "4", "5"]);
eq("bfs dist", b.dist, { 1: 0, 2: 1, 3: 1, 4: 2, 5: 3 });
eq("bfs levels", b.levels, [["1"], ["2", "3"], ["4"], ["5"]]);
eq("bfs parent 4", b.parent["4"], "2");

// DFS, CLRS Fig 22.4
var d = G.dfs(P("u v;u x;v y;w y;w z;x v;y x;z z", true), "u");
eq("dfs disc", d.disc, { u: 1, v: 2, w: 9, x: 4, y: 3, z: 10 });
eq("dfs fin", d.fin, { u: 8, v: 7, w: 12, x: 5, y: 6, z: 11 });
eq("dfs back x->v", d.edgeClass["x->v"], "back");
eq("dfs fwd u->x", d.edgeClass["u->x"], "forward");
eq("dfs cross w->y", d.edgeClass["w->y"], "cross");
eq("dfs self z->z", d.edgeClass["z->z"], "back");
eq("dfs tree count", Object.keys(d.edgeClass).filter(function (k) { return d.edgeClass[k] === "tree"; }).length, 4);
// undirected DFS: only tree/back
var du = G.dfs(P("A B;A C;B C;C D", false), "A");
eq("dfs undirected classes", du.edgeClass, { "A->B": "tree", "B->C": "tree", "C->A": "back", "C->D": "tree" });

// topo (DFS) and Kahn
var dag = P("A C;B C;B D;C E;D E", true);
eq("topo dfs", G.topo(dag).order, ["B", "D", "A", "C", "E"]);
eq("topo kahn", G.kahn(dag).order, ["A", "B", "C", "D", "E"]);
eq("topo cycle", G.topo(P("a b;b c;c a", true)).isDAG, false);
eq("kahn cycle", G.kahn(P("a b;b c;c a;c d", true)).isDAG, false);

// SCC, CLRS Fig 22.9
var s = G.scc(P("a b;b c;b e;b f;c d;c g;d c;d h;e a;e f;f g;g f;g h;h h", true));
eq("scc count", s.count, 4);
eq("scc sets", s.comps.map(function (c) { return c.join(""); }).sort(), ["abe", "cd", "fg", "h"]);

// components, bipartite
eq("components", G.components(P("1 2;2 3;4 5;node 6", false)).count, 3);
eq("bipartite even cycle", G.bipartite(P("a b;b c;c d;d a", false)).bipartite, true);
eq("bipartite odd cycle", G.bipartite(P("a b;b c;c a", false)).bipartite, false);

// articulation points / bridges
var ap = G.articulation(P("A B;B C;C A;C D;D E", false));
eq("articulation points", ap.points, ["C", "D"]);
eq("bridges", ap.bridges.map(function (x) { return x.join("-"); }).sort(), ["C-D", "D-E"]);
eq("articulation root", G.articulation(P("A B;A C", false)).points, ["A"]);

// MST, CLRS Fig 23.1
var mst = P("a b 4;a h 8;b c 8;b h 11;c d 7;c f 4;c i 2;d e 9;d f 14;e f 10;f g 2;g h 1;g i 6;h i 7", false);
var kr = G.kruskal(mst);
eq("kruskal total", kr.total, 37);
eq("kruskal edges", kr.edges.map(function (e) { return e[0] + e[1]; }), ["gh", "ci", "fg", "ab", "cf", "cd", "ah", "de"]);
var pr = G.prim(mst, "a");
eq("prim total", pr.total, 37);
eq("prim order", pr.order, ["a", "b", "c", "i", "f", "g", "h", "d", "e"]);

// Floyd
var fw = G.floyd(P("1 2 3;2 3 2;1 3 10;3 1 1", true));
eq("floyd final", fw.final, [[0, 3, 5], [3, 0, 2], [1, 4, 0]]);
eq("floyd neg", fw.negCycle, false);
eq("floyd mats", fw.mats.length, 4);

// repr
var rp = G.repr(P("A B;A C;B C;C C", false));
eq("repr degsum", rp.degSum, 8);
eq("repr deg", rp.deg, { A: 2, B: 2, C: 4 });
var rd = G.repr(P("A B;B C;C A;A C", true));
eq("repr indeg", rd.indeg, { A: 1, B: 1, C: 2 });

// numeric label sorting and input order
var nl = G.parse(["10 2", "2 3", "3 10"], {});
eq("numeric sort", nl.nodes, ["2", "3", "10"]);
eq("input order bfs", G.bfs(G.parse(["A C", "A B"], { order: "input" }), "A").order, ["A", "C", "B"]);
