# GATE CSE — Discrete Mathematics Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file records how the notes were
planned, what each chapter must contain, the answer-key conventions and master facts that several chapters repeat, and the shared
page / engine contract.

Official syllabus (GATE CSE 2026, Section 1 Engineering Mathematics, Discrete Mathematics part):
> Propositional and first order logic. Sets, relations, functions, partial orders and lattices. Monoids, Groups.
> Graphs: connectivity, matching, colouring. Combinatorics: counting, recurrence relations, generating functions.

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| Propositional logic | `01-propositional-logic.html` |
| First order logic | `02-first-order-logic.html` |
| Sets, relations | `03-sets-relations.html` |
| functions (+ countability, cardinality of infinite sets) | `04-functions.html` |
| partial orders and lattices (+ Boolean algebra) | `05-posets-lattices.html` |
| Monoids, Groups (+ semigroups, subgroups, cyclic groups, Lagrange, rings/fields one table) | `06-monoids-groups.html` |
| Graphs: basics (types, degree, handshaking, special graphs, isomorphism, complements, counting graphs, trees, spanning trees) | `07-graph-basics-trees.html` |
| Graphs: connectivity (+ Euler, Hamilton, planarity) | `08-connectivity-euler-planar.html` |
| Graphs: matching (+ vertex/edge cover, independent sets, cliques) | `09-matching-covering.html` |
| Graphs: colouring (vertex, edge, chromatic polynomial, planar colouring) | `10-graph-colouring.html` |
| Combinatorics: counting (P&C, binomial, pigeonhole, inclusion–exclusion, derangements, Stirling, Catalan, partitions) | `11-counting.html` |
| Combinatorics: recurrence relations | `12-recurrence-relations.html` |
| Combinatorics: generating functions | `13-generating-functions.html` |
| Revision: formula sheet, master tables, traps, timed mock test | `14-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file: chapter map, checklists, conventions, master facts | done |
| 1. Design system + engine | `assets/dm.css` (+ per-module css), `assets/dm-core.js`, `dm-logic.js`, `dm-sets.js`, `dm-alg.js`, `dm-graph.js`, `dm-count.js`, `tools/*` | done (500 engine checks) |
| 2. Exemplar chapter | `01-propositional-logic.html`: the quality bar | done (44 questions, 15 widgets) |
| 3. Remaining chapters | `02`–`13` (parallel writers for 02, 04, 06, 08–11; 03, 05, 07, 12, 13 written directly) | done (40–44 questions each) |
| 4. Revision + hub | `14-exam-toolkit.html` (30-question mock), `index.html` (syllabus map, clickable chapter map, yields, 14-day plan, tool and topic index) | done |
| 5. QA | checker on all pages, engine tests, widgets render, no console errors, light/dark check, SVG label scan | done 2026-12-16: 15 pages OK, 95 widgets 0 errors, 500 engine checks, SVG clip/overlap scan clean |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → SVG diagram → table → worked example → trap.
4. **Interactive widget(s)**: at least two engine widgets per chapter, placed where the concept is taught, plus at least one drill.
5. **Worked GATE-style problems** (`<section id="worked">`): 15–20 problems, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set** (`<section id="practice">`): 18–24 click-to-check questions with solutions.
7. **Traps** callout list and **Quick revision** (`<section id="revision">` with `.quick-rev`, 18–25 one-liners).

## Content rules

- Accuracy over volume. Standard references: Rosen "Discrete Mathematics and Its Applications" 7th/8th ed. (the reference most GATE
  keys follow), Kolman–Busby–Ross "Discrete Mathematical Structures", Tremblay–Manohar, Liu "Elements of Discrete Mathematics",
  Douglas West "Introduction to Graph Theory" (matching / colouring theorems), Narsingh Deo "Graph Theory", Gallian "Contemporary
  Abstract Algebra" (groups). Where books differ, say so and state the convention used below.
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every computed answer (truth tables, counts, closures, classes, Hasse diagrams, lattice properties, group orders, chromatic numbers,
  matchings, recurrence terms, coefficients) is checked with the engine (Node test or the page widget for the same input). The text
  must agree with the widget for the same input.
- Formulas inline as `<span class="fx">p → q</span>` (logic / set expressions), sets as `<span class="set">{1, 2, 3}</span>`.
  Truth tables as `table.tbl.tt` (T cells `<td class="t">T</td>`, F cells `<td class="f">F</td>`).
- Every chapter ends with traps: the mistakes that cost marks.
- Diagrams are inline SVG using the theme classes (no hard-coded colours) so they work in light and dark mode.

## Per-chapter checklists

### 01 · Propositional logic
Propositions vs non-propositions; connectives ¬ ∧ ∨ → ↔ ⊕ ↑ ↓ with truth tables; precedence and associativity (→ right-assoc);
implication in depth: converse, inverse, contrapositive, "only if", "unless", "necessary / sufficient", vacuous truth; translating
English ↔ logic (≥ 10); tautology, contradiction, contingency, satisfiable, valid; logical equivalence and the laws table (identity,
domination, idempotent, double negation, commutative, associative, distributive, De Morgan, absorption, negation, implication
p → q ≡ ¬p ∨ q, contrapositive, exportation (p ∧ q) → r ≡ p → (q → r), biconditional laws) with ≥ 8 algebraic proofs; logical
implication (A ⇒ B iff A → B tautology); duality; normal forms: DNF, CNF, canonical (full) DNF/CNF, minterms Σm / maxterms ΠM,
conversion by algebra and by truth table; number of Boolean functions 2^(2^n) and of special kinds (self-dual, symmetric, neutral,
with f(0…0) = 0); functional completeness: {¬, ∧}, {¬, ∨}, {¬, →}, {↑}, {↓}, {→, F}; incomplete sets {∧, ∨}, {→}, {↔, ¬}, {⊕, ↔}
and Post's five classes (T0, T1, self-dual, monotone, linear) with ≥ 6 worked checks; rules of inference table (modus ponens,
modus tollens, hypothetical syllogism, disjunctive syllogism, addition, simplification, conjunction, resolution, constructive /
destructive dilemma) and fallacies (affirming the consequent, denying the antecedent); validity of arguments by truth table (critical
rows), by inference chains and by contradiction (≥ 8 worked); resolution and CNF / Horn clauses briefly; SAT, consistency of a set of
premises; knights-and-knaves / puzzle questions (≥ 2). Widgets: `.tt-calc` (several), `.arg-check`, `.fc-check`, drills
(tautology / contradiction / contingency; valid / fallacy).

### 02 · First-order logic
Predicates, domain of discourse, quantifiers ∀ ∃ (∃! unique), truth over finite domains as big ∧ / ∨; free and bound variables,
scope; nested quantifiers and order (∀x∃y vs ∃y∀x with a picture), all 8 combinations for a binary predicate with a grid diagram;
negation (De Morgan for quantifiers); translating English ↔ FOL (≥ 15, with "all A are B" = ∀x(A → B), "some A are B" = ∃x(A ∧ B),
the classic traps ∀x(A ∧ B), ∃x(A → B)); "everyone loves someone", "there is exactly one", "at most one", "at least two";
equivalences and non-equivalences table: ∀ distributes over ∧, ∃ over ∨, ∀x P ∨ ∀x Q ⇒ ∀x(P ∨ Q) only one way, ∃x(P ∧ Q) ⇒
∃x P ∧ ∃x Q only one way, moving quantifiers past a formula without the variable, ∃x∀y ⇒ ∀y∃x; validity / satisfiability of FOL
formulas (GATE favourite: "which of the following is valid") with countermodels over 1–2 element domains (≥ 8 worked);
rules of inference for quantifiers (UI, UG, EI, EG) and arguments (≥ 4); prenex normal form (brief), Skolemization one paragraph;
interpretations / models. Widgets: `.fol-eval` (model checker on small domains), `.fol-eval data-mode="valid"` (countermodel search),
drill (equivalent / not; valid / not).

### 03 · Sets & relations
Sets: notation, subsets, power set (|P(A)| = 2^n), Cartesian product, operations with Venn SVGs, set identities table, symmetric
difference, multisets brief, inclusion–exclusion for 2–3 sets (counting chapter goes deeper); relations: definition, representation
(set of pairs, matrix, digraph SVG), domain / range, inverse, composition (matrix Boolean product), properties reflexive, irreflexive,
symmetric, antisymmetric, asymmetric, transitive with matrix / digraph tests and ≥ 10 classification examples (including empty
relation and relations on the empty set); counting relations table (all 2^(n²), reflexive 2^(n²−n), irreflexive 2^(n²−n), symmetric
2^(n(n+1)/2), antisymmetric 2^n·3^(n(n−1)/2), asymmetric 3^(n(n−1)/2), reflexive & symmetric 2^(n(n−1)/2), reflexive & antisymmetric
3^(n(n−1)/2), neither reflexive nor irreflexive 2^(n²) − 2·2^(n²−n)) with derivations; closures: reflexive, symmetric, transitive
(Warshall's algorithm with full step matrices, ≥ 2 worked), closure interaction (symmetric closure of transitive is not transitive);
equivalence relations: classes, partitions, correspondence, number of equivalence relations = Bell number, congruence mod n,
equivalence relations containing a given relation; intersection / union of equivalence relations (union not always);
n-ary relations one paragraph (link to databases). Widgets: `.rel-calc` (several), `.set-count`, drill (property yes / no).

### 04 · Functions & countability
Function as a relation (total, single-valued), domain / codomain / range, image / preimage of sets; injective, surjective, bijective
with arrow diagrams SVG; counting functions m^n, injections m!/(m−n)!, surjections Σ(−1)^i C(m,i)(m−i)^n = m!·S(n,m), bijections n!,
partial functions (m+1)^n, functions from A to A that are bijections, involutions brief; composition (associative, not commutative),
properties of composition (g∘f injective ⇒ f injective, g∘f surjective ⇒ g surjective) with proofs and counterexamples; inverse
functions, left / right inverse; floor / ceiling identities and functions on reals (which real functions are injective / surjective
on ℝ, ℤ, ℕ — GATE pattern, ≥ 8); pigeonhole as a function statement; characteristic functions; cardinality: finite, countably
infinite (ℕ, ℤ, ℚ, ℕ × ℕ, finite strings Σ*), uncountable (ℝ, P(ℕ), (0,1), functions ℕ → {0,1}) with Cantor's diagonal argument
SVG; Cantor's theorem |A| < |P(A)|; Schröder–Bernstein brief; countable union of countable sets; which sets are countable
(drill, ≥ 10 items). Widgets: `.func-calc` (several), `.set-count` (function counts), drill (injective / surjective / bijective /
neither; countable / uncountable).

### 05 · Partial orders & lattices
Partial order (reflexive, antisymmetric, transitive), strict order, poset, comparable / incomparable, total order (chain), well order;
Hasse diagrams (how to draw, ≥ 6 examples: divisibility on D_n, ⊆ on P(S), ≤ on a set, custom); minimal / maximal / least / greatest,
upper / lower bounds, lub (supremum) / glb (infimum) of subsets (≥ 6 worked); chains, antichains, height, width, Dilworth and Mirsky
one statement each; topological sorting / linear extensions and counting them (≥ 3 worked); lattices: definition (every pair has lub
and glb), join / meet tables, lattice algebraic laws, bounded lattice, sublattice, ≥ 8 "is this a lattice" Hasse diagrams including
the pentagon N5 and diamond M3; distributive lattices (not distributive iff contains N5 or M3 sublattice), complemented lattices,
uniqueness of complements in distributive lattices, Boolean algebra (complemented distributive), D_n is Boolean iff n is square-free,
P(S) is Boolean, number of elements of a finite Boolean algebra is 2^k; Boolean algebra laws, Boolean functions link to ch. 01;
number of partial orders / total orders on small sets. Widgets: `.poset` (several), `.rel-calc` for order checks, drill (lattice?
distributive? complemented?).

### 06 · Monoids & groups
Binary operation (closure), properties (associative, commutative, identity, inverse, idempotent, cancellation), counting binary
operations (n^(n²), commutative n^(n(n+1)/2), with identity …); algebraic structures hierarchy SVG: groupoid / magma → semigroup →
monoid → group → abelian group, with ≥ 12 classification examples (ℕ under +, ℤ under −, ℝ* under ×, strings under concatenation,
2×2 matrices, a*b = a + b − ab, a*b = a + b + 1 on ℤ, max / min on ℕ, sets under ∪ / ∩ / Δ, functions under composition, Z_n under
+ and ×, U(n)); uniqueness of identity and inverses, (ab)^{-1} = b^{-1}a^{-1}, cancellation laws; order of a group, order of an
element, a^{|G|} = e; cyclic groups and generators (number = φ(n)), every cyclic group is abelian, subgroups of a cyclic group
(one per divisor), Z_n subgroups; subgroups (one-step / two-step / finite subgroup tests), Lagrange's theorem and its consequences
(order of element divides |G|, groups of prime order are cyclic), cosets SVG, index; converse of Lagrange false (A4 has no subgroup of
order 6); groups of order ≤ 5 are abelian; group of order p² abelian; Klein four group vs Z4; permutation groups S_n, cycle notation,
order of a permutation = lcm of cycle lengths; homomorphism / isomorphism brief, normal subgroups and quotient groups one section;
rings, integral domains, fields one comparison table; Z_n is a field iff n prime. Widgets: `.group-calc` (several: Z_n, U(n),
custom tables, custom operations), drill (which structure).

### 07 · Graphs: basics, isomorphism & trees
Definitions: simple graph, multigraph, pseudograph, directed graph, weighted; degree, handshaking lemma (Σdeg = 2e), odd-degree
vertices even, in/out-degree; special graphs with SVGs: K_n, C_n, W_n, Q_n, K_{m,n}, P_n, star, Petersen, regular graphs (edges = nk/2),
complete bipartite edge counts; complement (e + ē = C(n,2), self-complementary needs n ≡ 0 or 1 mod 4); subgraphs, induced, spanning;
representations (adjacency matrix, incidence matrix, lists; A² diagonal = degrees, A^k counts walks, trace(A³) = 6·#triangles);
degree sequences: graphical test, Havel–Hakimi (≥ 4 worked), Erdős–Gallai statement; isomorphism: invariants table, ≥ 4 worked
pairs (isomorphic / not), number of labelled graphs 2^(C(n,2)), with e edges C(C(n,2), e), unlabelled counts for small n;
bipartite graphs (no odd cycle), max edges of bipartite ⌊n²/4⌋; trees: equivalent definitions, n − 1 edges, leaves count from degree
sum (≥ 4 worked: "a tree has 4 vertices of degree 3 and 2 of degree 2, how many leaves"), forests (e = n − k), rooted / m-ary trees
(full m-ary: n = mi + 1, l = (m − 1)i + 1), spanning trees, Cayley's formula n^(n−2), K_{m,n} spanning trees, Kirchhoff matrix-tree
theorem (worked on a small graph), spanning trees of C_n, number of labelled trees with given degrees (multinomial), minimum
spanning trees one paragraph (Kruskal / Prim link to DSA). Widgets: `.graph-calc` (degrees, spanning-tree count), `.hh-sim`,
`.graph-iso`, drill (graphical sequence? isomorphic?).

### 08 · Connectivity, Euler, Hamilton & planarity
Walk, trail, path, circuit, cycle (definitions table); connected graphs, components, strongly / weakly connected digraphs; edge
bounds: connected needs ≥ n − 1 edges; with k components max edges C(n − k + 1, 2); a graph with more than C(n − 1, 2) edges is
connected; if δ ≥ (n − 1)/2 then connected; distance, eccentricity, radius, diameter, centre; cut vertex (articulation point), cut
edge (bridge), vertex connectivity κ, edge connectivity λ, Whitney κ ≤ λ ≤ δ (≥ 6 worked, including K_n, C_n, K_{m,n}, Q_n,
Petersen), blocks / biconnected components, Menger statement; Euler circuit / trail conditions (undirected and directed), Fleury /
Hierholzer one paragraph, Königsberg SVG, ≥ 6 worked; Hamiltonian cycles / paths: no simple characterisation, Dirac, Ore, necessary
conditions (no cut vertex, bipartite with unequal parts has none), number of Hamiltonian cycles in K_n = (n − 1)!/2, K_{n,n}:
(n − 1)!·n!/2, edge-disjoint Hamiltonian cycles in K_n; Petersen is not Hamiltonian; planar graphs: Euler's formula v − e + f = 2
(and v − e + f = k + 1), face degrees sum 2e, e ≤ 3v − 6, e ≤ 2v − 4 without triangles, e ≤ (g/(g − 2))(v − 2) with girth g, K5
and K3,3 non-planar proofs, Kuratowski / Wagner statements, ≥ 8 worked numericals (faces, regions, edges of planar graphs, minimum
degree ≤ 5), dual graph brief; directed graphs: tournaments, DAG brief. Widgets: `.graph-calc` (connectivity, euler, hamilton,
planar bounds), drill (Eulerian? Hamiltonian? planar?).

### 09 · Matching, covers & independence
Matching, matched / free vertex, maximal vs maximum matching (SVG contrast), perfect and near-perfect matching, matching number ν;
alternating / augmenting paths, Berge's theorem, augmenting algorithm on a bipartite graph worked step by step; Hall's marriage
theorem (with deficiency example), König–Egerváry (bipartite: ν = τ), counting perfect matchings in K_{2n} = (2n − 1)!!, K_{n,n} = n!,
C_n, paths, grids small; Tutte's theorem statement; vertex cover τ, independent set α, clique ω, edge cover ρ (β′), Gallai identities
α + τ = n and ν + ρ = n (no isolated vertices), α(G) = ω(Ḡ), values for K_n, C_n, P_n, K_{m,n}, Petersen, Q_3, trees table; greedy
maximal matching is a 2-approximation; ≥ 12 worked numericals (maximum matching size, number of perfect matchings, min vertex cover,
max independent set, min edge cover). Widgets: `.graph-calc data-show="matching"` (several), drill.

### 10 · Graph colouring
Proper vertex colouring, chromatic number χ, k-colourable; bounds: ω ≤ χ ≤ Δ + 1, χ ≥ n/α, Brooks' theorem; χ of standard graphs
table (K_n, C_n even/odd, W_n even/odd, K_{m,n}, trees, Q_n, Petersen, planar ≤ 4, bipartite = 2); 2-colourable ⇔ bipartite ⇔ no
odd cycle; greedy colouring and ordering dependence (crown graph example), Welsh–Powell; chromatic polynomial P(G, k): K_n, empty,
trees k(k − 1)^(n−1), C_n (k − 1)^n + (−1)^n(k − 1), deletion–contraction worked (≥ 3), properties (degree n, leading 1, coefficient
of k^(n−1) = −e, smallest k with P > 0 is χ); edge colouring, chromatic index χ′, Vizing (Δ or Δ + 1), König (bipartite χ′ = Δ),
χ′(K_n) = n − 1 (n even) / n (n odd), class 1 / class 2; four-colour theorem, five-colour proof idea, map colouring ↔ dual graph;
applications (scheduling exams, register allocation, frequency assignment) with a worked scheduling question; ≥ 12 worked χ questions.
Widgets: `.graph-calc data-show="colour"` (several, with chromatic polynomial), drill.

### 11 · Counting
Sum and product rules, subtraction rule, division rule; permutations P(n, r), with repetition n^r, of multisets n!/(n1!…nk!),
circular (n − 1)!, necklaces (n − 1)!/2; combinations C(n, r), with repetition C(n + r − 1, r), stars and bars (non-negative and
positive solutions, lower bounds), integer solutions with upper bounds via inclusion–exclusion (≥ 4 worked); binomial theorem,
Pascal's identity, Vandermonde, hockey stick, Σ C(n, k) = 2^n, alternating sum 0, Σ k·C(n, k) = n·2^(n−1), multinomial theorem;
lattice paths, bit strings with constraints (≥ 6), committees, distributing objects into boxes (distinct / identical × distinct /
identical, 4-way table with Stirling S(n, k) and partitions p(n, k)), pigeonhole principle (simple and generalised ⌈N/k⌉, ≥ 6 worked
including subset sums and sequences); inclusion–exclusion (2, 3, n sets; counting integers divisible, ≥ 6 worked), Euler φ(n) via
PIE; derangements D_n (formula, recurrence, ≈ n!/e, table), partial derangements C(n, k)·D_(n−k); surjections; Stirling numbers of
the second kind (recurrence, table), Bell numbers; Catalan numbers (formula, ≥ 5 interpretations: balanced parentheses, BSTs with n
keys, full binary trees, Dyck paths, triangulations, stack permutations); integer partitions p(n) small table. Widgets: `.comb-calc`
(several), `.ie-count`, drill (which model: order matters? repetition?).

### 12 · Recurrence relations
Modelling: forming recurrences from problems (bit strings without 00 / with no 3 consecutive 1s, tilings 2×n with dominoes, Tower of
Hanoi, regions by lines, derangements, Fibonacci rabbits, compound interest, steps 1 or 2, codewords with even number of 0s, ≥ 8);
order, linear / non-linear, homogeneous, constant coefficients; solving by iteration / substitution (≥ 3); linear homogeneous with
constant coefficients: characteristic equation, distinct roots, repeated roots (n·r^n), complex roots brief; non-homogeneous:
particular solution table (constant, polynomial, c·b^n with b a root of multiplicity m → n^m·b^n), ≥ 8 fully solved with initial
conditions; Fibonacci closed form (Binet), Lucas; divide-and-conquer recurrences T(n) = aT(n/b) + f(n) with substitution n = 2^k
and the master theorem table (link to algorithms), ≥ 4; recurrences for counting (Catalan C_(n+1) = Σ C_i C_(n−i)), the number of
binary strings / ternary strings with constraints; checking closed forms against first terms. Widgets: `.rec-solve` (several),
drill (order / homogeneous? / form of particular solution).

### 13 · Generating functions
Ordinary generating function definition, standard series table (1/(1 − x), 1/(1 − ax), 1/(1 − x)^n, (1 + x)^n, 1/(1 − x^k),
(1 − x^(m+1))/(1 − x), x/(1 − x)², e^x), operations (shift, sum, product = convolution, multiply by 1/(1 − x) = partial sums,
differentiation), extracting coefficients [x^k] (≥ 10 worked), sequence ↔ GF (both directions, GATE pattern "the GF of
0, 1, 2, 3, … is", "the sequence whose GF is …"); counting with GFs: integer solutions with constraints (≥ 6: bounded, odd only,
multiples), making change / coins, partitions (Π 1/(1 − x^k)), distinct parts = odd parts; solving recurrences with GFs (≥ 4 fully
worked, partial fractions); exponential generating functions brief (permutations, strings with constraints); Catalan GF
(1 − √(1 − 4x))/(2x) one paragraph. Widgets: `.gf-calc` (several), `.rec-solve` for cross-checking, `.ie-count`, drill.

### 14 · Exam toolkit
Master formula sheet (logic counts, relation / function counts, poset / lattice facts, group facts, graph formulas, counting
formulas, recurrence / GF tables), master comparison tables, top 40 traps, night-before list, timed mock test (30 questions, MCQ / MSQ /
NAT, GATE marking with negative marks for MCQ, localStorage key `dm-mock-v1`).

## Conventions (state them in the chapter where they matter)

- **Logic notation**: ¬ (also ~ !), ∧ (& and), ∨ (| or), → (-> implies), ↔ (<-> iff), ⊕ (xor), ↑ (NAND, `nand`), ↓ (NOR, `nor`),
  constants T / F (also 1 / 0). Precedence high → low: ¬, ∧, ∨, ⊕, →, ↔ (↑ ↓ at the level of ∧). → is **right associative**:
  p → q → r means p → (q → r). Others left associative. Always parenthesise in questions where it matters.
- **Truth tables** list rows in binary counting order with **T first** (TT…T, …, FF…F), the order used by Rosen and most GATE keys.
  Minterm indices use 1 = T with the first variable as the most significant bit (row "p=T, q=F" with p, q is m2).
- **Valid** formula = tautology (true under every assignment / interpretation). **Satisfiable** = true under some. An argument is
  valid when (premises) → conclusion is a tautology.
- **Functional completeness** is judged with constants **not** freely available unless the question includes them ({→, F} is
  complete; {→} alone is not).
- **FOL**: domain non-empty. ∀x P(x) over a finite domain {a1…an} = P(a1) ∧ … ∧ P(an); ∃ = ∨. ∀x ∃y and ∃y ∀x differ; the
  quantifier written first is outermost. Engine countermodel search covers domains of size 1–3 (states "no countermodel up to size
  3" rather than "valid" when none is found, and chapters say why that is evidence, not proof, for formulas with nested quantifiers).
- **Relations** are on a finite set A with |A| = n unless stated; matrices use the listed order of A. The empty relation on a
  non-empty set is symmetric, antisymmetric, asymmetric, irreflexive and transitive, but not reflexive.
- **Partial order** = reflexive, antisymmetric, transitive. Hasse diagrams draw smaller elements lower; reflexive loops and
  transitive edges are omitted. D_n = divisors of n under divisibility.
- **Lattice**: every pair has a lub (join ∨) and glb (meet ∧). A finite lattice is bounded (0 = least, 1 = greatest). Complement of a:
  b with a ∧ b = 0 and a ∨ b = 1.
- **Groups**: (G, *) with closure, associativity, identity and inverses. Z_n = {0, …, n − 1} under + mod n; U(n) (also Z_n*) = units
  mod n under × mod n, |U(n)| = φ(n). Order of an element a: least k ≥ 1 with a^k = e.
- **Graphs**: "graph" means simple, undirected, finite, unlabelled unless the question says labelled. n = |V|, e = |E| (also m).
  W_n = wheel with **n vertices** (hub + C_(n−1)); state this whenever a wheel appears, because some books use W_n for n + 1 vertices.
  Q_n = n-cube (2^n vertices, n·2^(n−1) edges). K_{m,n} complete bipartite. P_n = path on n vertices. Petersen = 10 vertices, 15 edges,
  3-regular.
- **Connectivity**: κ(G) = minimum number of vertices whose removal disconnects G or leaves K_1 (κ(K_n) = n − 1); λ(G) = minimum
  number of edges whose removal disconnects G.
- **Euler**: Euler circuit (closed trail using every edge) iff connected (ignoring isolated vertices) and every degree even; Euler
  trail (open) iff exactly two odd vertices. "Eulerian graph" = has an Euler circuit.
- **Matching**: ν = maximum matching size, τ = minimum vertex cover, α = maximum independent set, ρ (β′) = minimum edge cover,
  ω = clique number. Gallai: α + τ = n; ν + ρ = n when there is no isolated vertex.
- **Colouring**: χ = vertex chromatic number, χ′ = chromatic index (edge). Chromatic polynomial P(G, k) counts proper colourings with
  at most k colours (labelled colours, vertices distinct).
- **Counting**: C(n, r) = 0 when r > n or r < 0. Stars and bars: non-negative integer solutions of x1 + … + xk = n is
  C(n + k − 1, k − 1). Distinguishable objects into distinguishable boxes n^k etc. (4-way table in ch. 11). D_0 = 1, D_1 = 0.
  Catalan C_n = C(2n, n)/(n + 1), C_0 = 1. S(n, k) Stirling second kind, Bell B_n = Σ_k S(n, k), B_0 = 1.
- **Recurrences**: index from the initial conditions given; a_n written a(n) in the engine. Closed forms are checked against the first
  10 terms computed directly from the recurrence.
- **Generating functions**: ordinary unless "exponential" is stated; G(x) = Σ a_n x^n starting at n = 0. [x^k] G = coefficient of x^k.

## Master facts (single source of truth — chapters must agree with these)

### Logic
- Number of Boolean functions of n variables: 2^(2^n). Self-dual: 2^(2^(n−1)). Symmetric: 2^(n+1). Neutral (equal 0s and 1s):
  C(2^n, 2^(n−1)). Functions with f(0,…,0) = 0: 2^(2^n − 1).
- p → q ≡ ¬p ∨ q ≡ ¬q → ¬p (contrapositive). Converse q → p ≡ inverse ¬p → ¬q. p ↔ q ≡ (p → q) ∧ (q → p) ≡ ¬(p ⊕ q).
- (p ∧ q) → r ≡ p → (q → r). (p → q) ∧ (p → r) ≡ p → (q ∧ r). (p → r) ∧ (q → r) ≡ (p ∨ q) → r. (p → q) ∨ (p → r) ≡ p → (q ∨ r).
- Complete: {¬, ∧}, {¬, ∨}, {¬, →}, {→, F}, {↑}, {↓}. Not complete: {∧, ∨}, {∧, ∨, →, ↔} (all preserve T), {¬, ↔}, {⊕, ↔} (linear), {→}.
- Post: a set is complete iff it is not contained in any of T0 (preserves 0), T1 (preserves 1), S (self-dual), M (monotone), L (linear).
- ∀x(P ∧ Q) ≡ ∀xP ∧ ∀xQ; ∃x(P ∨ Q) ≡ ∃xP ∨ ∃xQ; ∀xP ∨ ∀xQ ⇒ ∀x(P ∨ Q) (not ⇐); ∃x(P ∧ Q) ⇒ ∃xP ∧ ∃xQ (not ⇐); ∃x∀y P ⇒ ∀y∃x P (not ⇐).
  ¬∀x P ≡ ∃x ¬P; ¬∃x P ≡ ∀x ¬P. ∀x(P → Q) ⇒ (∀xP → ∀xQ) (not ⇐). ∃x(P → Q) ≡ ∀xP → ∃xQ.

### Sets, relations, functions
- |P(A)| = 2^n; |A × B| = |A||B|. Relations on A: 2^(n²). Reflexive: 2^(n(n−1)). Symmetric: 2^(n(n+1)/2). Antisymmetric: 2^n·3^(n(n−1)/2).
  Asymmetric: 3^(n(n−1)/2). Reflexive and symmetric: 2^(n(n−1)/2). Irreflexive: 2^(n(n−1)). Equivalence relations: Bell B_n
  (1, 1, 2, 5, 15, 52, 203, 877, 4140 for n = 0..8). Partial orders on n labelled elements: 1, 1, 3, 19, 219, 4231 (n = 0..5).
  Total orders: n!. Transitive relations: 1, 2, 13, 171, 3994 (n = 0..4).
- Functions A → B (|A| = m, |B| = n): n^m; one-to-one n!/(n − m)! (m ≤ n); onto Σ_(i=0..n) (−1)^i C(n, i)(n − i)^m = n!·S(m, n); partial (n + 1)^m.
- Countable: ℕ, ℤ, ℚ, ℕ^k, finite strings over a finite alphabet, algebraic numbers, countable unions of countable sets.
  Uncountable: ℝ, any interval, P(ℕ), {0,1}^ℕ, functions ℕ → ℕ, irrationals. |A| < |P(A)| always.

### Orders, lattices, algebra
- Every finite non-empty poset has a minimal and a maximal element; a least element is unique when it exists.
- Every chain is a distributive lattice. A lattice is distributive iff it has no sublattice isomorphic to N5 or M3; modular iff no N5.
- In a distributive lattice complements are unique when they exist. Boolean algebra = complemented distributive lattice; finite
  Boolean algebras have 2^k elements and are isomorphic to P({1..k}). D_n is a Boolean algebra iff n is square-free.
- Identity and inverses are unique; (ab)^(−1) = b^(−1)a^(−1). Every cyclic group is abelian. A cyclic group of order n has φ(n) generators
  and exactly one subgroup of each order d | n. Lagrange: |H| divides |G|; order of an element divides |G|. Groups of prime order
  are cyclic. Every group of order ≤ 5 is abelian; smallest non-abelian group has order 6 (S3). Every group of order p² is abelian.
- Z_n under × mod n is a group only for U(n); Z_n is a field iff n is prime.

### Graphs
- Σ deg = 2e; number of odd-degree vertices is even. k-regular on n vertices: e = nk/2. K_n: C(n, 2) edges. K_{m,n}: mn. Q_n: n·2^(n−1). W_n (n vertices): 2(n − 1).
- Labelled simple graphs on n vertices: 2^(C(n,2)). Unlabelled: 1, 2, 4, 11, 34, 156, 1044 (n = 1..7). Unlabelled trees: 1, 1, 1, 2, 3, 6, 11, 23 (n = 1..8).
- Trees: e = n − 1; forest with k trees: e = n − k. Cayley: n^(n−2) labelled trees. τ(K_{m,n}) = m^(n−1)·n^(m−1). τ(C_n) = n.
- κ ≤ λ ≤ δ. Max edges with k components: C(n − k + 1, 2). More than C(n − 1, 2) edges ⇒ connected.
- Hamiltonian cycles in K_n: (n − 1)!/2 (n ≥ 3). K_n decomposes into (n − 1)/2 edge-disjoint Hamiltonian cycles for odd n.
- Planar connected: v − e + f = 2; e ≤ 3v − 6 (v ≥ 3); e ≤ 2v − 4 if no triangles; every planar graph has a vertex of degree ≤ 5.
- Bipartite ⇔ no odd cycle ⇔ χ ≤ 2. König: bipartite ⇒ ν = τ and χ′ = Δ. Gallai: α + τ = n, ν + ρ = n (no isolated vertices).
- χ(K_n) = n; χ(C_n) = 2 (even) / 3 (odd); χ(W_n) = 3 if n odd (C_(n−1) even) / 4 if n even; χ(tree, n ≥ 2) = 2; χ(Petersen) = 3; χ′(Petersen) = 4.
- P(K_n, k) = k(k − 1)…(k − n + 1); P(tree_n, k) = k(k − 1)^(n−1); P(C_n, k) = (k − 1)^n + (−1)^n (k − 1).
- χ′(K_n) = n − 1 for even n, n for odd n. Perfect matchings: K_(2n): (2n − 1)!!; K_(n,n): n!.

### Counting, recurrences, GFs
- D_n: 1, 0, 1, 2, 9, 44, 265, 1854, 14833 (n = 0..8); D_n = (n − 1)(D_(n−1) + D_(n−2)) = n·D_(n−1) + (−1)^n.
- Catalan: 1, 1, 2, 5, 14, 42, 132, 429, 1430, 4862 (n = 0..9). Bell: 1, 1, 2, 5, 15, 52, 203, 877. p(n): 1, 1, 2, 3, 5, 7, 11, 15, 22, 30, 42 (n = 0..10).
- Surjections from an m-set onto an n-set: n!·S(m, n). S(n, 2) = 2^(n−1) − 1; S(n, n − 1) = C(n, 2).
- Bit strings of length n without two consecutive 0s: F_(n+2) (Fibonacci with F_1 = F_2 = 1). Tower of Hanoi: 2^n − 1.
- 1/(1 − x)^k = Σ C(n + k − 1, k − 1) x^n.

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the six script tags from `01-propositional-logic.html`.
  Scripts in order: `assets/dm-core.js`, `assets/dm-logic.js`, `assets/dm-sets.js`, `assets/dm-alg.js`, `assets/dm-graph.js`,
  `assets/dm-count.js`. Stylesheet: `assets/dm.css` only (it @imports the per-module sheets).
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/dm-core.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (same as the DB/CD/COA notes): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula` (`.f-name`,
  `.f-expr`, `.f-where`), `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `table.tbl.tt` for truth tables,
  `figure.diagram`, `.widget`, `.q.mcq[data-answer]` (MSQ: `data-answer="A,C"`, tag `.q-tag.msq`), `.q.nat[data-answer]` (range
  `"2.9,3.1"` or `data-tol`), `details.solution`, `.radar`, `.quick-rev`, `ol.steps`, `.chip`, `.yes` / `.no` table marks,
  `pre code`, `.fx`, `.set`, `.mat` (matrix display, see dm-sets.css).
- SVG: classes `box c1…c6 plain`, `txt small|tiny|mono|muted|bold|c1…c6`, `mid`, `end`, `ln c1…c6 dash thin thick`, markers
  `url(#arr)`, `url(#arr-c1…c6)`. Graph drawings: `circle.gv` (vertex; add `c1…c6` for colour classes), `line.ge` (edge; `.hl`
  highlighted, `.dash`), `text.gl` (vertex label), `text.gw` (edge weight). Hasse: same `gv`/`ge`. Venn: `circle.venn c1…c6`.
  No hard-coded colours.

### Shared core helpers (dm-core.js)

`DM.register(cls, fn)`, `DM.util` ($, $$, el, esc, fmt, nums, toks, srcText, shell, field, select, table), `DM.treeSVG`,
`DM.graphSVG` (layered DAG drawer), `DM.stepper`, `DM.expr.compile(src)` → `{fn(env), vars}` safe integer / boolean expression
evaluator: numbers, names, `+ - * / // % ^`, `mod`, comparisons `= != < <= > >=`, `a | b` (a divides b), `and or not xor implies iff`
(and ∧ ∨ ¬ ⊕ → ↔), functions gcd lcm abs min max floor ceil sqrt mod pow, `c ? a : b`.
Each module sets `DM.eng.<name>` (pure functions, used by Node tests) and `DM.validate[cls] = function (text, attrs) → [errors]`
(used by `tools/check_widgets.js`). Every widget host may carry `data-title` (widget heading) and `data-src="id"` (read the body from
`<script type="text/plain" class="dm-data" id="id">`; the host body is appended after it).

### Engine widgets — text formats

All widgets are `<div class="NAME" …>TEXT</div>`; lines starting with `//` are comments. Widget text is editable in the page
(a textarea + Run button) unless `data-static="1"`.

**dm-logic.js**
1. **Truth table** `<div class="tt-calc" data-show="table class equiv dnf cnf" data-vars="p q r">` body: one formula per line
   (optionally `name: formula`). Output: truth table (sub-formula columns when `data-steps="1"`), classification of each formula
   (tautology / contradiction / contingency), minterms Σm and maxterms ΠM, canonical DNF / CNF, and for two or more formulas the
   pairwise equivalence / implication matrix. `data-vars` fixes variable order (default: alphabetical, natural order for x1, x2, …, x10). Operators as in Conventions; also `nand`, `nor`, `↑`, `↓`, `xor`, `⊕`.
2. **Argument checker** `<div class="arg-check">` body: premises one per line, then a line starting `∴` or `therefore` or `|-`
   with the conclusion. Output: valid / invalid, the critical rows (all premises true), counterexample rows, and (if valid) a
   suggested chain of named inference rules when a simple one exists.
3. **Functional completeness** `<div class="fc-check">` body: one connective per line: a built-in name (`¬ ∧ ∨ → ↔ ⊕ ↑ ↓ ← T F`,
   words `not and or implies iff xor nand nor`) or a definition `f(x, y, z) = formula` / `f = 0110` (truth vector: outputs for inputs
   00, 01, 10, 11 in ascending binary order — not the T-first table order). Output: Post table (T0, T1, self-dual, monotone, linear per connective), verdict, and the missing class.
4. **First-order model checker** `<div class="fol-eval" data-mode="eval|valid">` eval mode body:
   `domain = {1, 2, 3}` (or `domain = 1..5`), predicates as sets `P = {1, 3}`, `L = {(1,2), (2,3)}` or rules `L(x, y) := x < y`,
   then `---` and one formula per line: `forall x exists y L(x, y)`, `∀x (P(x) → ∃y L(x, y))`. Output: truth of each formula with
   the witness / counterexample for the outermost quantifier and an expansion table. In formulas `|` and `∨` mean OR; write
   divisibility in a formula as `x ∣ y` (U+2223), or define it in the model (`D(x, y) := x | y`, where DM.expr reads `|` as divides).
   Quantifiers bind tighter than connectives (Rosen): `∀x P(x) → Q(x)` is `(∀x P(x)) → Q(x)`; parenthesise the body. Valid mode body: formulas only; the engine
   searches all interpretations of the predicates over domains of size 1..3 and reports a countermodel or "no countermodel up to
   size 3"; with two formulas `A ⊢ B` or `A ≡ B` checks implication / equivalence.

**dm-sets.js**
5. **Relation calculator** `<div class="rel-calc" data-show="matrix graph props closure classes compose">` body:
   `A = {1, 2, 3, 4}` (or `A = 1..6`), `R = {(1,1), (1,2)}` or `R: a | b` / `R(a, b) := (a - b) % 3 = 0` (rule over A × A), optional
   `S = …` for composition (`R∘S` means first R then S, stated in output). Output: Boolean matrix, digraph SVG, property table with a
   witness for each failure, reflexive / symmetric / transitive closures (Warshall steps when `data-steps="1"`), equivalence
   classes / partition when an equivalence, composition and inverse.
6. **Counting table for relations / functions** `<div class="set-count" data-n="3" data-m="2">` (no body). Output: table of the
   formulas above evaluated for n (and m for functions), each verified by brute force when n ≤ 4 (relations) / small m, n (functions);
   inputs for n and m.
7. **Poset / lattice** `<div class="poset" data-sub="2, 3">` body: `A = {1, 2, 3, 4, 6, 12}` + `order: a | b`, or `D(36)`, or
   `P({a, b, c})` (⊆), or explicit `≤ pairs: (1,2), (2,4)` (reflexive / transitive closure taken automatically, reported), or
   `hasse: a-b, a-c, b-d, c-d` (cover pairs, lower-upper). Output: Hasse diagram SVG, minimal / maximal / least / greatest,
   bounds / lub / glb of the `data-sub` subset, lattice test (with the failing pair), join and meet tables, distributive (with the
   failing triple or N5 / M3 found), complements of every element, complemented, Boolean, chains / antichains (height, width), number
   of linear extensions.
8. **Function analyser** `<div class="func-calc">` body: `A = {…}`, `B = {…}`, then `f = {(1,a), (2,b)}` or `f(x) = (2*x + 1) % 7`,
   optional `g = …` for g∘f. Output: arrow diagram SVG, total?, injective, surjective, bijective (with witnesses), range, inverse,
   composition.

**dm-alg.js**
9. **Algebraic structure** `<div class="group-calc" data-h="0, 3">` body: `Z6 +`, `Z7 *` (× mod 7 on {0..6}), `U(10)`, `Z8 * on {1,3,5,7}`,
   `S3`, `D4` (symmetries of a square), `set {…} op a*b := expr` (expr over a, b, uses DM.expr), or a Cayley table:
   `table e a b` then rows `e: e a b` …. Output: Cayley table, closure / associativity / identity / inverses / commutativity with
   counterexamples, classification (magma / semigroup / monoid / group / abelian group), element orders, cyclic? generators,
   all subgroups (Hasse of subgroup lattice), left cosets of `data-h`, idempotents.

**dm-graph.js**
10. **Graph analyser** `<div class="graph-calc" data-show="basic degrees connect euler hamilton bipartite colour matching cover trees planar" data-layout="circle|grid|auto">`
    body: optional `V: a b c d`, edges `a-b, b-c` / `a b` per line / `a-b-c-d-a` (path shorthand), digraph with `a->b`, weights
    `a-b:4`; or a family: `K5`, `K3,3`, `C6`, `W6` (6 vertices), `P5`, `Q3`, `Petersen`, `star 5`, with optional `complement`
    line. Positions `a@x,y` optional. Output (by `data-show`): drawing (SVG), n, e, degree sequence, Δ, δ, handshake check;
    components, cut vertices, bridges, κ, λ, diameter, radius, centre; Euler circuit / trail with an example; Hamiltonian cycle /
    path (backtracking, n ≤ 12); bipartite with parts or an odd cycle; χ with an optimal colouring (exact, n ≤ 14), ω, chromatic
    polynomial (deletion–contraction, n ≤ 10, printed expanded and factored when easy), χ′ (exact for e ≤ 20); maximum matching
    (exact), number of perfect matchings, τ, α, ρ, ω with witnesses; spanning-tree count (Kirchhoff, exact BigInt), is tree / forest;
    planar bound tests (e ≤ 3v − 6, e ≤ 2v − 4 if triangle-free) and faces if planar by Euler (reported as "if planar").
11. **Havel–Hakimi** `<div class="hh-sim" data-seq="3 3 2 2 2 1 1">` → step list, graphical verdict, Erdős–Gallai table, and a
    realising graph drawn when graphical. Inputs editable.
12. **Isomorphism** `<div class="graph-iso">` body: two graphs separated by `---` (same syntax as graph-calc). Output: invariants side
    by side (n, e, degree sequence, cycles of length 3–5, bipartite, connected, complement degree), verdict, and a bijection when
    isomorphic (search with degree pruning, n ≤ 10).

**dm-count.js**
13. **Combinatorics calculator** `<div class="comb-calc">` body: expressions one per line (`label: expr` optional), using BigInt:
    `C(n,r)`, `P(n,r)`, `n!`, `S(n,k)` (Stirling 2nd), `s(n,k)` (unsigned Stirling 1st), `B(n)` Bell, `D(n)` derangements,
    `Cat(n)`, `p(n)` partitions, `p(n,k)` partitions into at most k parts… exactly k parts with `pk(n,k)`, `surj(n,k)`, `multi(n; a,b,c)`,
    `F(n)` Fibonacci, `phi(n)`, `gcd`, `lcm`, `^`, `+ - * /` (exact rationals), `sum(k=0..n, expr)`. Output: value per line; with
    `data-table="D 0..10"` a table of a function.
14. **Recurrence solver** `<div class="rec-solve" data-terms="12">` body: `a(n) = 5a(n-1) - 6a(n-2) + 2^n` and initial conditions
    `a(0) = 1, a(1) = 4`. General recurrences (any expression in earlier terms, `a(n/2)` = floor, `n`) are evaluated term by term.
    Linear constant-coefficient ones also get: characteristic polynomial and roots with multiplicity, form of the particular
    solution, closed form with exact rational constants (when all roots are rational) or numeric constants otherwise, checked
    against the computed terms.
15. **Generating functions** `<div class="gf-calc" data-n="12" data-k="10">` body: one GF expression in x per line using
    `+ - * / ^` (integer powers, negative allowed when the constant term is ±1… any invertible constant term), e.g.
    `(1 + x + x^2)^3`, `1/(1-x)^4`, `x/(1 - x - x^2)`, `(x^2 + x^3 + x^4)^3 / (1 - x)`; or `seq: 1, 3, 9, 27` to find a rational GF
    (fits a linear recurrence). Output: coefficients a_0 … a_N, [x^k] highlighted, and for rational GFs the recurrence they satisfy.
    `data-egf="1"` also shows n!·a_n.
16. **Integer-solution counter** `<div class="ie-count">` body: `x1 + x2 + x3 + x4 = 20` and constraints per variable
    (`x1 >= 2`, `x2 <= 5`, `1 <= x3 <= 7`, `x4 even`, `x4 odd`, `x1 in {0, 3, 6}`). Output: brute-force count, the stars-and-bars +
    inclusion–exclusion derivation when the constraints are lower / upper bounds, and the generating-function product.

**dm-core.js**
17. **Drill** `<div class="drill" data-options="A|B" data-title="…"><div class="drill-item" data-a="A" data-why="…">…</div>…</div>`.


### Engine notes reported by the module authors (read before writing a chapter)

- **dm-sets.js** (`DM.eng.sets`): parseRel, props, propMap, reflClosure, symClosure, warshall(M) → {M, steps}, classes, compose(R, S)
  (R first, then S), inverse, relCounts(n) / bruteRel(n), funcCounts(n, m) (|A| = n, |B| = m), opCounts(n), bell, stirling2, fact (BigInt);
  parsePoset(text) → {els, L}, poset(els, L) → covers, minimal / maximal / least / greatest, isLattice + failPair, join / meet,
  distributive + failTriple, modular, N5 / M3 witness, complements, complemented, boolean, height / chain, width / antichain, linext;
  bounds(P, S) → {upper, lower, lub, glb}; hasseSVG, digraphSVG, parseFunc, funcInfo. `rel-calc` and `poset` also accept
  `R(x, y) := rule`. `.w-section > h5` headings are upper-cased by the theme: wrap set labels in `<span class="nt">` there.
- **dm-alg.js** (`DM.eng.alg`): parse, analyse(S) (kind, isGroup, isMonoid, identity, inverses, orders, cyclic, generators,
  idempotents), subgroups, generated(S, gens), cosets(S, A, H) → {isSubgroup, left, right, normal, index}, cycleStr, units.
  `group-calc` accepts S1–S5 and D3–D10 (D_n = symmetries of the n-gon, order 2n); permutations compose right to left (στ = apply τ
  first). Infinite carriers: `set Z sample -6..6 op a*b := …` (closure assumed). `data-show` supported.
- **dm-graph.js** (`DM.eng.graph`): parse, family, make, complement, degrees, degSeq, components, isConnected, scc, cutVertices, bridges,
  kappa / lambda (value + cut), distances, girth, triangles, cycleCount(G, L), euler, hamilton (cycle / path + number of distinct
  Hamiltonian cycles), bipartite, chromatic, chromPoly (+ polyStr, polyFactor, polyEval), chromIndex, maxMatching, perfectMatchings,
  vertexCover, independentSet, edgeCover, clique, spanningTrees (BigInt), laplacian, isTree, planar, havelHakimi, erdosGallai, realise,
  invariants, isomorphic, draw. Extra families: `prism n`, `grid RxC`, `empty n`; `star n` has n vertices; extra layouts `bipartite`,
  `tree`; `data-show="all"`. Limits: Hamilton n ≤ 16, chromatic polynomial n ≤ 12, χ′ e ≤ 40, perfect-matching count n ≤ 26,
  isomorphism n ≤ 12. Planarity is decided only by edge bounds / known families / forests / n ≤ 4, otherwise "unknown" — never state
  a planarity verdict from the widget alone.
- **dm-count.js** (`DM.eng.count`): fact, dfact, binom (negative n allowed), perm, stirling2, stirling1, bell, derange, catalan,
  partitions, partitionsK (at most k parts), partitionsExact, surj, multinomial, fib (F0 = 0, F1 = 1), phi, gcd, lcm; exact rationals
  Q / qStr / qadd…; evalExpr, evalLines; recParse, recTerms, recSolve → {kind, terms, closed, verified, charPoly, hRoots, partForm,
  particular, general, master}; berlekampMassey, seqGF, series ops, gfEval, gfLines; ieParse, ieCount. Extras: comb-calc `n = 10`
  assignments and `n!!`; rec-solve `data-at="1 2 4 8"` and divide-and-conquer T(n) = aT(n/b) + f with the master-theorem case;
  gf-calc `sqrt`, `exp`, `ln`; ie-count `<`, `≤`, `!=`, `even`/`odd`, `% m = r`, `multiple of`, `in {…}`, `all`/`each`, weighted terms `2x2`.

### Known engine limits found while writing chapters 07–11

- `graph-calc` merges parallel edges (simple graphs only); `planar()` still reports a face count for non-planar input — read the verdict, not the count.
- `chromPoly` returns null above its size limit and `polyStr(null)` throws; `chromIndex(K9)` returns null; `chromatic()` of an edgeless graph leaves omega undefined.
- `parseRel` accepts `R = {}` (empty relation) only after the base set is given. `poset().els` are strings, so look elements up as `"4"`.
- `evalExpr` and `relCounts` / `linext` return BigInt or rational values: format with `C.qStr` / `String()` before JSON.

## Tools

- `node tools/engine_test.js` — runs every `tools/test_*.js` (textbook values) through `tools/load.js`.
- `python tools/check_page.py <pages>` — tags, ids, skeleton, sections, question answers, widget bodies.
- `node tools/check_widgets.js <pages>` — runs every engine widget's text through `DM.validate`.
- `tools/widget-gallery.html` — one instance of every widget. Preview config "dm-notes" (port 8773) in `.claude/launch.json`.
