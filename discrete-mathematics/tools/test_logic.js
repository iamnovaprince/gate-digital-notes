// Logic module: parser, truth tables, normal forms, completeness, arguments, first-order logic.
var DM = require("./load.js"), L = DM.eng.logic, T = global.__T;
function P(s) { return L.parse(s); }
function cls(s) { return L.classify(P(s)); }
function rel(a, b) { return L.relate(P(a), P(b)); }

// parsing and printing
T.eq("show precedence", L.show(P("p -> q -> r")), "p → q → r");
T.eq("imp right assoc", L.show(P("(p -> q) -> r")), "(p → q) → r");
T.eq("and over or", L.show(P("p | q & r")), "p ∨ (q ∧ r)");
T.eq("not binds tight", L.show(P("~p & q")), "¬p ∧ q");
T.eq("prime is not", L.show(P("p' + q")), "¬p ∨ q");
T.eq("words", L.show(P("not p implies q iff r")), "¬p → q ↔ r");
T.eq("imp right assoc value", L.evaluate(P("p -> q -> r"), { p: false, q: true, r: false }), true);
T.eq("(p->q)->r value", L.evaluate(P("(p -> q) -> r"), { p: false, q: true, r: false }), false);
T.eq("vars alphabetical", L.vars(P("r & p | q")), ["p", "q", "r"]);
T.eq("vars natural order", L.vars(P("x10 & x2 | x1")), ["x1", "x2", "x10"]);

// classification
T.eq("excluded middle", cls("p | ~p"), "tautology");
T.eq("contradiction", cls("p & ~p"), "contradiction");
T.eq("contingency", cls("p -> q"), "contingency");
T.eq("modus ponens taut", cls("((p -> q) & p) -> q"), "tautology");
T.eq("affirming consequent not taut", cls("((p -> q) & q) -> p"), "contingency");
T.eq("hyp syllogism taut", cls("((p -> q) & (q -> r)) -> (p -> r)"), "tautology");
T.eq("peirce", cls("((p -> q) -> p) -> p"), "tautology");
T.eq("p->(q->p)", cls("p -> (q -> p)"), "tautology");
T.eq("(p->q)->(q->p)", cls("(p -> q) -> (q -> p)"), "contingency");
T.eq("p ⊕ p", cls("p xor p"), "contradiction");
T.eq("nand self is not", rel("p nand p", "~p"), "equivalent");
T.eq("nor self is not", rel("p nor p", "~p"), "equivalent");

// equivalences
T.eq("implication law", rel("p -> q", "~p | q"), "equivalent");
T.eq("contrapositive", rel("p -> q", "~q -> ~p"), "equivalent");
T.eq("converse ≠", rel("p -> q", "q -> p"), "neither");
T.eq("converse ≡ inverse", rel("q -> p", "~p -> ~q"), "equivalent");
T.eq("exportation", rel("(p & q) -> r", "p -> (q -> r)"), "equivalent");
T.eq("(p->q)&(p->r)", rel("(p -> q) & (p -> r)", "p -> (q & r)"), "equivalent");
T.eq("(p->r)&(q->r)", rel("(p -> r) & (q -> r)", "(p | q) -> r"), "equivalent");
T.eq("(p->q)|(p->r)", rel("(p -> q) | (p -> r)", "p -> (q | r)"), "equivalent");
T.eq("(p->r)|(q->r)", rel("(p -> r) | (q -> r)", "(p & q) -> r"), "equivalent");
T.eq("iff as xor", rel("p <-> q", "~(p xor q)"), "equivalent");
T.eq("absorption", rel("p | (p & q)", "p"), "equivalent");
T.eq("p&q ⇒ p|q", rel("p & q", "p | q"), "a ⇒ b");
T.eq("p ⇐ p&q", rel("p", "p & q"), "b ⇒ a");
T.eq("imp not assoc", rel("(p -> q) -> r", "p -> (q -> r)"), "a ⇒ b");

// normal forms
T.eq("minterms p->q", L.minterms(P("p -> q")), [0, 1, 3]);
T.eq("maxterms p->q", L.maxterms(P("p -> q")), [2]);
T.eq("cnf p->q", L.cnf(P("p -> q")), "¬p ∨ q");
T.eq("dnf xor", L.dnf(P("p xor q")), "(¬p ∧ q) ∨ (p ∧ ¬q)");
T.eq("minDNF majority", L.minDNF(P("(p&q)|(p&r)|(q&r)|(p&q&r)")), "(p ∧ q) ∨ (p ∧ r) ∨ (q ∧ r)");
T.eq("minDNF taut", L.minDNF(P("p | ~p")), "T");
T.eq("minDNF absorb", L.minDNF(P("(p & q) | (p & ~q)")), "p");
T.eq("minCNF", L.minCNF(P("(p | q) & (p | ~q)")), "p");
T.eq("minterm count 3 var majority", L.minterms(P("(p&q)|(p&r)|(q&r)")).length, 4);
var tt = L.table([P("p & q")]);
T.eq("T-first row order", tt.rows.map(function (r) { return r.vals[0]; }), [true, false, false, false]);
T.eq("row indices", tt.rows.map(function (r) { return r.idx; }), [3, 2, 1, 0]);

// functional completeness
function comp(list) { return L.complete(list.map(L.parseConnective)); }
T.eq("nand complete", comp(["↑"]).complete, true);
T.eq("nor complete", comp(["nor"]).complete, true);
T.eq("not and complete", comp(["not", "and"]).complete, true);
T.eq("not imp complete", comp(["¬", "→"]).complete, true);
T.eq("imp F complete", comp(["→", "F"]).complete, true);
T.eq("imp alone", comp(["→"]).missing, ["T1"]);
T.eq("and or", comp(["∧", "∨"]).missing, ["T0", "T1", "M"]);
T.eq("not iff linear", comp(["¬", "↔"]).missing, ["L"]);
T.eq("xor iff linear", comp(["⊕", "↔"]).missing, ["L"]);
T.eq("and or imp iff in T1", comp(["∧", "∨", "→", "↔"]).missing, ["T1"]);
T.eq("xor and T complete", comp(["⊕", "∧", "T"]).complete, true);
T.eq("majority + not (self-dual)", comp(["m(x,y,z) = (x&y)|(x&z)|(y&z)", "¬"]).missing, ["S"]);
T.eq("truth vector xor", L.post(L.parseConnective("g = 0110")).L, true);
T.eq("p ∧ ¬q complete with T", comp(["f(x, y) = x & ~y", "T"]).complete, true);
T.eq("p ∧ ¬q alone", comp(["f(x, y) = x & ~y"]).complete, false);

// arguments
function arg(ps, c) { return L.argCheck(ps.map(P), P(c)); }
T.eq("MP valid", arg(["p -> q", "p"], "q").valid, true);
T.eq("MT valid", arg(["p -> q", "~q"], "~p").valid, true);
T.eq("affirming consequent", arg(["p -> q", "q"], "p").fallacy !== null, true);
T.eq("denying antecedent", arg(["p -> q", "~p"], "~q").valid, false);
T.eq("chain HS", arg(["p -> q", "q -> r", "p"], "r").chain.length > 0, true);
T.eq("DS", arg(["p | q", "~p"], "q").valid, true);
T.eq("resolution", arg(["p | q", "~p | r"], "q | r").valid, true);
T.eq("inconsistent premises", arg(["p", "~p"], "q").inconsistent, true);
T.eq("rosen example", arg(["~p & q", "r -> p", "~r -> s", "s -> t"], "t").valid, true);
T.eq("critical rows count", arg(["p -> q", "q -> r"], "p -> r").critical.length, 4);

// first-order logic
function F(s) { return L.folParse(s); }
var M = L.parseModel("domain = {1, 2, 3}\nL(x, y) := x < y\nE(x) := x % 2 = 0");
T.eq("∀x∃y x<y false on {1,2,3}", L.folEval(F("forall x exists y L(x, y)"), M), false);
T.eq("∀x∃y x≤y", L.folEval(F("forall x exists y (x <= y)"), M), true);
T.eq("∃x∀y ¬L(y,x)", L.folEval(F("exists x forall y ~L(y, x)"), M), true);
T.eq("∃! even", L.folEval(F("∃!x E(x)"), M), true);
T.eq("rosen precedence", L.folShow(F("∀x P(x) ∨ Q(x)")), "∀x P(x) ∨ Q(x)");
T.eq("divides symbol", L.folEval(F("forall x (1 ∣ x)"), M), true);
T.eq("!= in arith", L.folEval(F("exists x exists y (x != y)"), M), true);
var M2 = L.parseModel("domain = {a, b}\nP = {a}\nQ = {b}");
T.eq("∀x(P∨Q) true", L.folEval(F("forall x (P(x) | Q(x))"), M2), true);
T.eq("∀xP ∨ ∀xQ false", L.folEval(F("forall x P(x) | forall x Q(x)"), M2), false);
T.eq("domain constants", L.folEval(F("P(a) & ~P(b)"), M2), true);
function valid(s) { return L.folValid(F(s)).valid; }
T.eq("valid: ∀x(P∧Q) ↔ ∀xP ∧ ∀xQ", valid("forall x (P(x) & Q(x)) <-> (forall x P(x) & forall x Q(x))"), true);
T.eq("valid: ∃x(P∨Q) ↔ ∃xP ∨ ∃xQ", valid("exists x (P(x) | Q(x)) <-> (exists x P(x) | exists x Q(x))"), true);
T.eq("not valid: ∀x(P∨Q) → ∀xP ∨ ∀xQ", valid("forall x (P(x) | Q(x)) -> (forall x P(x) | forall x Q(x))"), false);
T.eq("valid: ∀xP ∨ ∀xQ → ∀x(P∨Q)", valid("(forall x P(x) | forall x Q(x)) -> forall x (P(x) | Q(x))"), true);
T.eq("not valid: ∃xP ∧ ∃xQ → ∃x(P∧Q)", valid("(exists x P(x) & exists x Q(x)) -> exists x (P(x) & Q(x))"), false);
T.eq("valid: ∃x∀y R → ∀y∃x R", valid("exists x forall y R(x, y) -> forall y exists x R(x, y)"), true);
T.eq("not valid: ∀y∃x R → ∃x∀y R", valid("forall y exists x R(x, y) -> exists x forall y R(x, y)"), false);
T.eq("valid: ¬∀xP ↔ ∃x¬P", valid("~forall x P(x) <-> exists x ~P(x)"), true);
T.eq("valid: ∀x(P→Q) → (∀xP → ∀xQ)", valid("forall x (P(x) -> Q(x)) -> (forall x P(x) -> forall x Q(x))"), true);
T.eq("not valid: (∀xP → ∀xQ) → ∀x(P→Q)", valid("(forall x P(x) -> forall x Q(x)) -> forall x (P(x) -> Q(x))"), false);
T.eq("valid: ∃x(P→Q) ↔ (∀xP → ∃xQ)", valid("exists x (P(x) -> Q(x)) <-> (forall x P(x) -> exists x Q(x))"), true);
T.eq("valid: ∀x P → ∃x P (non-empty domain)", valid("forall x P(x) -> exists x P(x)"), true);
T.eq("unsat: ∃x(P ∧ ¬P)", L.folValid(F("exists x (P(x) & ~P(x))")).satisfiable, false);
T.eq("entailment fails", L.folEntails(F("exists x P(x)"), F("forall x P(x)")).holds, false);
T.eq("entailment holds", L.folEntails(F("forall x P(x)"), F("P(c)")).holds, true);
