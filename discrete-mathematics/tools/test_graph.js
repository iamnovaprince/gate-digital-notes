// Graph theory engine: textbook values (Rosen, West, Deo).
var DM = require("./load.js"), g = DM.eng.graph, T = global.__T;
function P(s) { return g.parse(s); }
function names(G, list) { return list.map(function (i) { return G.V[i]; }); }

// --- parsing & families
var Pe = P("Petersen");
T.eq("Petersen n", Pe.n, 10); T.eq("Petersen e", Pe.E.length, 15);
T.eq("Petersen 3-regular", g.degrees(Pe).every(function (d) { return d === 3; }), true);
T.eq("K6 edges", P("K6").E.length, 15);
T.eq("K3,4 edges", P("K3,4").E.length, 12);
T.eq("K_{2,5} syntax", P("K_{2,5}").E.length, 10);
T.eq("Q3 n e", [P("Q3").n, P("Q3").E.length], [8, 12]);
T.eq("Q4 edges n·2^(n-1)", P("Q4").E.length, 32);
T.eq("W6 has 6 vertices, 10 edges", [P("W6").n, P("W6").E.length], [6, 10]);
T.eq("star 5", [P("star 5").n, P("star 5").E.length], [5, 4]);
T.eq("grid 3x3 edges", P("grid 3x3").E.length, 12);
T.eq("path shorthand", P("a-b-c-d-a").E.length, 4);
T.eq("space edges", P("a b\nb c\nc a").E.length, 3);
T.eq("directed", P("a->b->c").directed, true);
T.eq("weights", P("a-b:4, b-c:2").E.map(function (e) { return e.w; }), [4, 2]);
T.eq("duplicate ignored", P("a-b, b-a").E.length, 1);
T.eq("complement of C5 is C5-shaped (5 edges)", P("C5\ncomplement").E.length, 5);
T.eq("complement of K4 empty", P("K4\ncomplement").E.length, 0);
T.eq("isolated vertex via V:", P("V: a b c\na-b").n, 3);

// --- degrees
T.eq("handshake K5", g.degrees(P("K5")).reduce(function (a, b) { return a + b; }), 20);
T.eq("degree sequence W6", g.degSeq(P("W6")), [5, 3, 3, 3, 3, 3]);

// --- connectivity
T.eq("components", g.components(P("V: a b c d e\na-b, c-d")).length, 3);
T.eq("cut vertices of path P4", names(P("P4"), g.cutVertices(P("P4"))), ["2", "3"]);
T.eq("bridges of P4", g.bridges(P("P4")).length, 3);
T.eq("no cut vertex in C6", g.cutVertices(P("C6")).length, 0);
T.eq("bowtie cut vertex", names(P("a-b-c-a, c-d-e-c"), g.cutVertices(P("a-b-c-a, c-d-e-c"))), ["c"]);
T.eq("kappa K5", g.kappa(P("K5")).value, 4);
T.eq("kappa K3,4", g.kappa(P("K3,4")).value, 3);
T.eq("lambda Q3", g.lambda(P("Q3")).value, 3);
T.eq("kappa Q3", g.kappa(P("Q3")).value, 3);
T.eq("kappa Petersen", g.kappa(Pe).value, 3);
T.eq("kappa bowtie", g.kappa(P("a-b-c-a, c-d-e-c")).value, 1);
T.eq("lambda bowtie", g.lambda(P("a-b-c-a, c-d-e-c")).value, 2);
T.eq("kappa C7", g.kappa(P("C7")).value, 2);
T.eq("diameter Petersen", g.distances(Pe).diameter, 2);
T.eq("radius/diameter P5", [g.distances(P("P5")).radius, g.distances(P("P5")).diameter], [2, 4]);
T.eq("girth Petersen", g.girth(Pe), 5);
T.eq("girth K3,3", g.girth(P("K3,3")), 4);
T.eq("girth tree infinite", g.girth(P("P4")), Infinity);
T.eq("SCC count", g.scc(P("a->b->c->a, c->d")).length, 2);

// --- Euler
T.eq("K5 Euler circuit", g.euler(P("K5")).type, "circuit");
T.eq("K4 no Euler", g.euler(P("K4")).type, "none");
T.eq("Euler path length = e+1", g.euler(P("K5")).path.length, 11);
T.eq("trail: 2 odd vertices", g.euler(P("a-b-c-a-d")).type, "trail");
T.eq("Konigsberg-style multigraph impossible as simple; K3,3 none", g.euler(P("K3,3")).type, "none");
T.eq("K2,4 Euler circuit", g.euler(P("K2,4")).type, "circuit");
T.eq("directed Euler circuit", g.euler(P("a->b->c->a")).type, "circuit");

// --- Hamilton
T.eq("Petersen not Hamiltonian", g.hamilton(Pe).cycle, null);
T.eq("Petersen Hamiltonian path", !!g.hamilton(Pe).path, true);
T.eq("K5 Hamiltonian cycles (n-1)!/2", g.hamilton(P("K5")).count, 12);
T.eq("K6 Hamiltonian cycles", g.hamilton(P("K6")).count, 60);
T.eq("K3,3 Hamiltonian cycles (n-1)!n!/2", g.hamilton(P("K3,3")).count, 6);
T.eq("K2,3 no Hamiltonian cycle", g.hamilton(P("K2,3")).cycle, null);
T.eq("Q3 Hamiltonian", !!g.hamilton(P("Q3")).cycle, true);

// --- bipartite
T.eq("C6 bipartite", g.bipartite(P("C6")).ok, true);
T.eq("C5 odd cycle length", g.bipartite(P("C5")).oddCycle.length, 5);
T.eq("Q3 bipartite", g.bipartite(P("Q3")).ok, true);
T.eq("Petersen not bipartite", g.bipartite(Pe).ok, false);

// --- colouring
T.eq("chi Petersen", g.chromatic(Pe).chi, 3);
T.eq("chi K5", g.chromatic(P("K5")).chi, 5);
T.eq("chi C7", g.chromatic(P("C7")).chi, 3);
T.eq("chi C8", g.chromatic(P("C8")).chi, 2);
T.eq("chi W6 (hub + C5)", g.chromatic(P("W6")).chi, 4);
T.eq("chi W5 (hub + C4)", g.chromatic(P("W5")).chi, 3);
T.eq("chi tree", g.chromatic(P("a-b, a-c, c-d, c-e")).chi, 2);
T.eq("chi empty", g.chromatic(P("empty 4")).chi, 1);
T.eq("P(C4,k)", g.polyStr(g.chromPoly(P("C4"))), "k^4 − 4k^3 + 6k^2 − 3k");
T.eq("P(K3,k) factored", g.polyFactor(g.chromPoly(P("K3"))), "k(k − 1)(k − 2)");
T.eq("P(tree4) = k(k-1)^3", g.polyFactor(g.chromPoly(P("P4"))), "k(k − 1)^3");
T.eq("P(C5,3) = 2^5 - 2 = 30", g.polyEval(g.chromPoly(P("C5")), 3), 30);
T.eq("P(Petersen,3) = 120", g.polyEval(g.chromPoly(Pe), 3), 120);
T.eq("P(K4,4) = 24", g.polyEval(g.chromPoly(P("K4")), 4), 24);
T.eq("chi' Petersen", g.chromIndex(Pe).value, 4);
T.eq("chi' K4", g.chromIndex(P("K4")).value, 3);
T.eq("chi' K5", g.chromIndex(P("K5")).value, 5);
T.eq("chi' K3,3 (König)", g.chromIndex(P("K3,3")).value, 3);
T.eq("chi' C5", g.chromIndex(P("C5")).value, 3);

// --- matching & covers
T.eq("nu Petersen", g.maxMatching(Pe).size, 5);
T.eq("alpha Petersen", g.independentSet(Pe).length, 4);
T.eq("tau Petersen", g.vertexCover(Pe).length, 6);
T.eq("perfect matchings K6", g.perfectMatchings(P("K6")), 15);
T.eq("perfect matchings K3,3", g.perfectMatchings(P("K3,3")), 6);
T.eq("perfect matchings C6", g.perfectMatchings(P("C6")), 2);
T.eq("perfect matchings Q3", g.perfectMatchings(P("Q3")), 9);
T.eq("perfect matchings Petersen", g.perfectMatchings(Pe), 6);
T.eq("perfect matchings K8 = 7!!", g.perfectMatchings(P("K8")), 105);
T.eq("nu P7", g.maxMatching(P("P7")).size, 3);
T.eq("nu C7", g.maxMatching(P("C7")).size, 3);
T.eq("alpha C7", g.independentSet(P("C7")).length, 3);
T.eq("tau C7", g.vertexCover(P("C7")).length, 4);
T.eq("rho C7", g.edgeCover(P("C7")).size, 4);
T.eq("rho P6", g.edgeCover(P("P6")).size, 3);
T.eq("alpha P6", g.independentSet(P("P6")).length, 3);
T.eq("omega K4 + pendant", g.clique(P("K4\n4-5")).length, 4);
T.eq("nu blossom (odd cycle with tail)", g.maxMatching(P("a-b-c-d-e-a, e-f")).size, 3);
T.eq("alpha K3,5", g.independentSet(P("K3,5")).length, 5);
T.eq("edge cover with isolated vertex", g.edgeCover(P("V: x\na-b")), null);

// --- trees / spanning trees
T.eq("tau K5", g.spanningTrees(P("K5")).toString(), "125");
T.eq("tau K3,3", g.spanningTrees(P("K3,3")).toString(), "81");
T.eq("tau C6", g.spanningTrees(P("C6")).toString(), "6");
T.eq("tau Q3", g.spanningTrees(P("Q3")).toString(), "384");
T.eq("tau Petersen", g.spanningTrees(Pe).toString(), "2000");
T.eq("tau K2,3 = 2^2·3^1", g.spanningTrees(P("K2,3")).toString(), "12");
T.eq("tau K4 minus edge", g.spanningTrees(P("1-2,1-3,1-4,2-3,2-4")).toString(), "8");
T.eq("tau disconnected", g.spanningTrees(P("a-b, c-d")).toString(), "0");
T.eq("is tree", g.isTree(P("a-b, a-c, c-d")), true);

// --- planarity
T.eq("K5 non-planar", g.planar(P("K5")).verdict, "non-planar");
T.eq("K3,3 non-planar by bound", g.planar(P("K3,3")).verdict, "non-planar");
T.eq("K4 planar", g.planar(P("K4")).verdict, "planar");
T.eq("Q3 planar faces", [g.planar(P("Q3")).verdict, g.planar(P("Q3")).faces], ["planar", 6]);
T.eq("Petersen non-planar by girth bound", g.planar(Pe).verdict, "non-planar");

// --- degree sequences
T.eq("HH 3 3 2 2 2 1 1", g.havelHakimi([3, 3, 2, 2, 2, 1, 1]).graphical, true);
T.eq("HH 4 4 4 1 1", g.havelHakimi([4, 4, 4, 1, 1]).graphical, false);
T.eq("HH odd sum", g.havelHakimi([3, 2, 2]).graphical, false);
T.eq("HH 3 3 3 3", g.havelHakimi([3, 3, 3, 3]).graphical, true);
T.eq("HH 6 too big", g.havelHakimi([6, 1, 1, 1, 1, 1, 1]).graphical, true);
T.eq("HH 5 5 4 3 2 1", g.havelHakimi([5, 5, 4, 3, 2, 1]).graphical, false);
T.eq("EG agrees 4 4 4 1 1", g.erdosGallai([4, 4, 4, 1, 1]).graphical, false);
T.eq("EG agrees 3 3 2 2 2 1 1", g.erdosGallai([3, 3, 2, 2, 2, 1, 1]).graphical, true);
var R = g.realise([3, 3, 2, 2, 2, 1, 1]);
T.eq("realised degrees", g.degrees(R), [3, 3, 2, 2, 2, 1, 1]);

// --- isomorphism
var C5 = P("C5");
T.eq("C5 ≅ complement", g.isomorphic(C5, g.complement(C5)).iso, true);
T.eq("K3,3 vs prism", g.isomorphic(P("K3,3"), P("prism 3")).iso, false);
T.eq("relabelled C6", g.isomorphic(P("C6"), P("a-c-e-b-d-f-a")).iso, true);
T.eq("different degree sequences", g.isomorphic(P("P4"), P("star 4")).iso, false);
T.eq("Petersen ≅ Kneser drawing", g.isomorphic(Pe, P("12-34,12-35,12-45,13-24,13-25,13-45,14-23,14-25,14-35,15-23,15-24,15-34,23-45,24-35,25-34")).iso, true);
T.eq("triangles K4", g.triangles(P("K4")), 4);
T.eq("4-cycles K4", g.cycleCount(P("K4"), 4), 3);
T.eq("5-cycles Petersen", g.cycleCount(Pe, 5), 12);
