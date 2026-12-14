# GATE CSE — Theory of Computation Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file
records how the notes were planned, what each chapter must contain, the single source of truth for the
facts that several chapters repeat (closure / decision tables), and the shared conventions.

Official syllabus (GATE CSE, Section 6, Theory of Computation):
> Regular expressions and finite automata. Context-free grammars and push-down automata. Regular and
> context-free languages, pumping lemma. Turing machines and undecidability.

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| (prerequisite for everything) strings, languages, operations, countability, hierarchy overview | `01-foundations.html` |
| finite automata (DFA, NFA, ε-NFA, conversions, minimisation, Myhill–Nerode, Mealy/Moore) | `02-finite-automata.html` |
| regular expressions (+ Arden, RE ⇄ FA, regular grammars) | `03-regular-expressions.html` |
| regular languages, pumping lemma (closure, decision, non-regularity, identification) | `04-regular-properties.html` |
| context-free grammars (derivations, ambiguity, simplification, CNF/GNF, CYK) | `05-cfg.html` |
| push-down automata (NPDA, DPDA, acceptance modes, CFG ⇄ PDA, DCFL) | `06-pda.html` |
| context-free languages, pumping lemma (closure, CFL pumping, Parikh, decision, identification) | `07-cfl-properties.html` |
| Turing machines (design, variants, LBA/CSL, REC vs RE, Chomsky hierarchy) | `08-turing-machines.html` |
| undecidability (diagonalisation, halting, reductions, Rice, PCP, decision tables) | `09-undecidability.html` |
| Revision: master tables, identification flowchart, traps, formula sheet, mock test | `10-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file: chapter map, checklists, master facts | done |
| 1. Design system + engine | `assets/toc.css`, `assets/toc.js` (automaton renderer, FA simulator, NFA→DFA, minimiser, PDA / TM simulators, CYK, RE lab) | done |
| 2. Exemplar chapters | `01-foundations.html`, `02-finite-automata.html`: the quality bar | done |
| 3. Regular chapters | `03`, `04` | done |
| 4. Context-free chapters | `05`, `06`, `07` | done |
| 5. Turing chapters | `08`, `09` | done |
| 6. Revision + hub | `10-exam-toolkit.html`, `index.html` | done |
| 7. QA | structure check on all pages, no console errors, every widget renders, light/dark check, tables cross-checked against the master facts below | done |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → diagram → table → worked example → trap.
4. **Interactive widget(s)**: at least one per chapter (engine widgets or inline vanilla JS).
5. **Worked GATE-style problems**: 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set**: 10–15 click-to-check questions with hidden solutions.
7. **Quick revision**: 12–20 one-liners for the night before the exam.

## Content rules

- Accuracy over volume. Standard references: Hopcroft–Motwani–Ullman (HMU), Sipser, Linz. Where books differ
  (e.g. DPDA acceptance, CSL and ε, definition of "LBA"), say so and state the convention GATE uses.
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every "is it regular / CFL / decidable?" claim gets a one-line reason (finite memory, one stack, pumping, Rice …).
- Diagrams of automata use the engine (`<div class="fa">`), so every diagram is consistent and every DFA/NFA can be simulated.
- Every chapter ends with traps: the mistakes that cost marks.

## Per-chapter checklists

### 01 · Foundations
Alphabet, string, length, empty string ε, concatenation, reversal, powers, prefix / suffix / substring
(counts: n+1 prefixes, n+1 suffixes, ≤ n(n+1)/2 + 1 substrings, = when all symbols distinct; proper ones),
subsequence count, Σ^k, Σ*, Σ+, |Σ^k| = |Σ|^k, number of strings of length ≤ n; languages; ∅ vs {ε} vs ε;
operations: union, intersection, complement, concatenation (L∅ = ∅, L{ε} = L), powers, Kleene star / plus,
∅* = {ε}, reversal, quotient, homomorphism, inverse homomorphism, substitution, prefix/INIT;
countability (Σ* countable via shortlex, 2^Σ* uncountable, Cantor diagonal), consequence: non-RE languages exist;
proof tools (induction, contradiction, pigeonhole → why FA cannot count); Chomsky hierarchy overview diagram
and the "memory" view (finite → one stack → bounded tape → unbounded tape); grammar notation G = (V, T, P, S).
Widget: string-operations lab (prefixes, suffixes, substrings, Σ^k enumeration, shortlex order).

### 02 · Finite automata
DFA 5-tuple, δ and extended δ̂, acceptance, complete DFA and dead state; design patterns (starts with, ends with,
contains, does not contain, exactly / at least / at most k, length mod n, counts mod m × n, binary divisible by n,
k-th symbol from left / right) with the minimum-state table; product construction (∪, ∩, −, ⊕);
complement by swapping finals (DFA only, must be complete); NFA 5-tuple, δ: Q×Σ → 2^Q, ε-NFA, ε-closure,
subset construction (lazy, reachable subsets only), 2^n blow-up, k-th from right example (NFA k+1, DFA 2^k);
ε-NFA → NFA; equivalence of DFA/NFA/ε-NFA; minimisation (unreachable removal, partition refinement
0-/1-/k-equivalence, table filling), Myhill–Nerode theorem, index of R_L = states in min complete DFA;
counting DFAs (n^{n·m} · 2^n with fixed start) and the classic "how many 2-state DFAs accept Σ*" (= 20);
Mealy and Moore machines (output length n vs n+1, conversions, state counts); 2DFA = DFA (one line).
Widgets: FA simulator on every diagram, NFA → DFA converter, DFA minimiser.

### 03 · Regular expressions
Definition (∅, ε, a, +, ·, *), precedence (* > · > +), language of an RE; common REs catalogue (even / odd,
no "aa", at most one "b", ends with, length mod k …); identities (∅ + R, ∅R, εR, ε* , ∅*, R + R, (R*)*,
R*R* , (a+b)* = (a*b*)* = (a* + b*)* = a*(ba*)* = (a*b)*a*, (ab)*a = a(ba)*, R*R = RR* = R+, R* = ε + R+),
non-identities (traps); equivalence checking; Arden's theorem (R = Q + RP ⇒ R = QP* when ε ∉ P) and
FA → RE by Arden; FA → RE by state elimination; RE → ε-NFA (Thompson) and direct small NFAs; regular grammars:
right-linear, left-linear, conversion to / from FA, left-linear via reversal, mixed left+right linear rules can be
non-regular; star height idea; length of shortest string, number of strings of length n in L(R).
Widgets: RE lab (strings up to length n, equivalence check with counterexample).

### 04 · Regular language properties
Closure (∪, ∩, complement, ·, *, +, reversal, difference, ⊕, homomorphism, inverse homomorphism, quotient
L/R for ANY language R, prefix, suffix, substring, substitution, min/max, half(L), cycle); NOT closed under
infinite union, infinite intersection, subset; "regular ∪ non-regular", "regular ∩ non-regular" can be either;
decision properties (membership, emptiness, finiteness via cycle, universality, equivalence, containment,
all decidable) with algorithms; pumping lemma (statement, quantifiers as a game, proof by DFA + pigeonhole,
worked proofs: a^n b^n, ww, ww^R, a^{n²}, a^{2^n}, a^p prime, equal #a #b, a^i b^j i>j), pumping lemma is
necessary not sufficient (non-regular language that pumps); minimum pumping length; Myhill–Nerode for
non-regularity; closure-based proofs; unary languages and ultimately periodic lengths; the "identify regular"
catalogue (≥ 40 languages with verdict and reason: bounded n, mod counting, w x w^R with x nonempty, #01 = #10, …).
Widgets: pumping-lemma game, identification drill.

### 05 · Context-free grammars
CFG 4-tuple, derivations (⇒, ⇒*), leftmost / rightmost, parse trees, yield, sentential forms; designing CFGs
(a^n b^n, a^n b^{2n}, a^m b^n m ≠ n, m ≤ n, palindromes, equal a's and b's, balanced parentheses,
a^i b^j c^k with i = j or j = k, i + k = j, complement of ww, …); ambiguity (definition by two parse trees /
two leftmost derivations), removing ambiguity (precedence & associativity for expressions, dangling else),
inherently ambiguous languages, ambiguity undecidable; simplification (useless: non-generating then
unreachable, order matters; ε-productions and nullable; unit productions); CNF (conversion, 2n − 1 steps,
binary trees, height bounds, max/min parse-tree height), GNF (n steps); CYK O(n³|G|) with full table;
regular grammars as special CFGs; derivation counting questions.
Widgets: CYK table, derivation stepper.

### 06 · Push-down automata
PDA 7-tuple, δ: Q × (Σ ∪ {ε}) × Γ → finite subsets of Q × Γ*, IDs and ⊢, acceptance by final state and
by empty stack (equivalent for NPDA, conversions both ways); designs (a^n b^n, a^n b^{2n}, a^{2n} b^n,
wcw^R, ww^R, equal a & b, a^m b^n m ≤ n, m ≠ n, a^i b^j c^k i = j or j = k, balanced brackets); DPDA definition
(determinism conditions), DCFL, DPDA final-state vs empty-stack (prefix property), REG ⊂ DCFL ⊂ CFL,
ww^R is CFL not DCFL, DCFLs have unambiguous grammars, unambiguous ≠ deterministic; CFG → PDA (single state,
expand/match), PDA → CFG ([pXq] triples idea); two-stack PDA = TM, PDA + queue = TM, counter automata;
number of states / stack symbols questions.
Widgets: PDA simulator with ID trace and animated stack.

### 07 · Context-free language properties
Closure of CFL (∪, ·, *, +, reversal, homomorphism, inverse homomorphism, substitution, ∩ regular, − regular,
prefix, quotient with regular) and non-closure (∩, complement, difference) with counter-examples; DCFL closure
(complement, ∩ regular, inverse hom; not ∪, ∩, ·, *, reversal, hom); pumping lemma for CFL (uvwxy,
|vwx| ≤ p, |vx| ≥ 1), proof sketch via parse-tree height, worked proofs (a^n b^n c^n, ww, a^{n²}, a^p prime,
a^i b^j c^k i<j<k, a^n b^m c^n d^m); Ogden's lemma (one line); Parikh: unary CFL ⇒ regular; decision
properties (membership, emptiness, finiteness decidable; universality, equivalence, containment, disjointness,
ambiguity, regularity, complement-is-CFL undecidable; DCFL equivalence decidable); identification catalogue
(≥ 40 languages: REG / DCFL / CFL-not-DCFL / not CFL with reasons).
Widgets: CFL pumping game (a^n b^n c^n), identification drill.

### 08 · Turing machines
TM 7-tuple, IDs, acceptance / rejection / looping, designs (a^n b^n, a^n b^n c^n, ww, unary addition,
copy, 1's complement, increment, multiplication idea), TM as transducer, recursive (decidable, total TM) vs
RE (recognisable), co-RE; variants and equivalence (multi-track, multi-tape with quadratic slow-down,
two-way infinite, NTM with exponential slow-down, multi-head, 2-D, stay option, enumerator ↔ RE,
lexicographic enumerator ↔ recursive, 2-stack PDA, 2-counter machine, queue automaton); restricted TMs
(read-only 2-way = regular, LBA = CSL); universal TM and encoding; Church–Turing thesis; closure of REC
and RE; CSL / LBA facts (closed under complement, membership decidable, emptiness undecidable, CSL ⊂ REC);
unrestricted & context-sensitive grammars; Chomsky hierarchy full table.
Widgets: TM simulator (tape, head, step / run) with several machines.

### 09 · Decidability & undecidability
Decidable / semi-decidable / not semi-decidable; L and L̄ both RE ⇒ recursive (and the four-quadrant picture);
countability argument; diagonal language L_d (not RE); A_TM (universal language) RE not REC by diagonalisation;
HALT_TM; complement of A_TM not RE; mapping reductions (definition, the four implications, Ā ≤ B̄);
standard reductions (A_TM → HALT, A_TM → E_TM (co), → REGULAR_TM, → EQ_TM); Rice's theorem (statement,
conditions, how to apply, trivial vs non-trivial, machine vs language properties); Rice–Shapiro / monotonicity
test for "is it RE?"; classification table of ≥ 30 TM problems (REC / RE-not-REC / co-RE-not-REC / neither);
decidable problems about DFA / CFG / TM (A_DFA, E_DFA, EQ_DFA, A_CFG, E_CFG, …); PCP and MPCP (examples,
undecidable, unary decidable, 2-pair decidable), PCP → CFG ambiguity and CFG intersection emptiness;
undecidable problems for CFGs; master decision table; beyond syllabus note (P, NP, NPC) since older papers mixed them.
Widgets: PCP solver (BFS, small instances), problem-classification drill.

### 10 · Exam toolkit
Master closure table, master decision table, identification flowchart, 80+ language identification list,
minimum-state formula sheet, counting formulas, every theorem in one line, top traps, mixed mock test
(MCQ / MSQ / NAT, 20+ questions).

## Master facts (single source of truth — chapters must agree with these)

### Closure

| Operation | REG | DCFL | CFL | CSL | REC | RE |
|---|---|---|---|---|---|---|
| Union | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Intersection | ✓ | ✗ | ✗ | ✓ | ✓ | ✓ |
| Complement | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ |
| Concatenation | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Kleene star / plus | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Reversal | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Homomorphism | ✓ | ✗ | ✓ | ✗ | ✗ | ✓ |
| ε-free homomorphism | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ |
| Inverse homomorphism | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Substitution | ✓ | ✗ | ✓ | ✗ (✓ ε-free) | ✗ | ✓ |
| ∩ with regular | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Difference L1 − L2 | ✓ | ✗ | ✗ | ✓ | ✓ | ✗ |
| L − R, R regular | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Quotient with regular | ✓ | ✓ | ✓ | ✗ | ✗ | ✓ |
| Subset of a member | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Infinite union | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |

### Decision problems (D = decidable, U = undecidable)

| Problem | REG | DCFL | CFL | CSL | REC | RE |
|---|---|---|---|---|---|---|
| Membership w ∈ L | D | D | D | D | D | U (semi-decidable) |
| Emptiness L = ∅ | D | D | D | U | U | U |
| Finiteness | D | D | D | U | U | U |
| Universality L = Σ* | D | D | U | U | U | U |
| Equivalence L1 = L2 | D | D (Sénizergues 1997) | U | U | U | U |
| Containment L1 ⊆ L2 | D | U | U | U | U | U |
| Disjointness L1 ∩ L2 = ∅ | D | U | U | U | U | U |
| Is L regular? | D (trivial) | D (Stearns) | U | U | U | U |
| Is complement in same class? | D (always yes) | D (always yes) | U | D (always yes) | D (always yes) | U |

### Classification of TM problems (⟨M⟩ an arbitrary TM)

| Problem | Class |
|---|---|
| M accepts w / halts on w / accepts ε / L(M) ≠ ∅ / \|L(M)\| ≥ k | RE, not REC |
| L(M) = ∅ / M does not halt on w / L(M) ⊆ finite set S | co-RE, not RE |
| L(M) = Σ* / L(M) finite / infinite / regular / CFL / recursive / L(M1) = L(M2) / M total | neither RE nor co-RE |
| M has ≥ k states / M halts on w within k steps / M moves left on w at some point / ⟨M⟩ has an even length | decidable |

### Machine / counting facts (used across chapters)

- NFA with n states → DFA with ≤ 2^n states; k-th symbol from right = a: NFA k+1, minimal DFA 2^k.
- k-th symbol from left = a (|Σ| ≥ 2): minimal DFA k+2 states (with dead state).
- Binary numbers (MSB first) divisible by n = 2^k · m, m odd: minimal DFA has m + k states (n odd → n; 2^k → k+1).
- (#a mod m, #b mod n) conditions: m·n states; |w| mod n: n states.
- DFAs with n labelled states over Σ of size m and fixed start state: n^{n·m} · 2^n.
- CNF: a string of length n ≥ 1 needs exactly 2n − 1 derivation steps; GNF: exactly n steps.
- CFG membership by CYK: O(n³ · |G|).
- Moore machine: input length n → output length n + 1; Mealy: n.
- PCP: undecidable for |Σ| ≥ 2; decidable for unary alphabet and for instances with ≤ 2 pairs.

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the script tag from `02-finite-automata.html`.
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/toc.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (same as the CN notes): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula`,
  `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `figure.diagram`, `.widget`, `.mcq[data-answer]`
  (MSQ: `data-answer="A,C"`), `.nat[data-answer]`, `details.solution`, `.radar`, `.quick-rev`, `.steps`, `.chip`,
  `.yes` / `.no` table marks, `.lang` (language set-builder in maths font), `.tape` (static TM tape).
- SVG: classes `box c1…c6`, `txt small|mono|muted|bold|c1…c6`, `ln c1…c6 dash`, markers `url(#arr)`, `url(#arr-c1…c6)`.
  No hard-coded colours, so diagrams follow light/dark mode.

### Engine widgets (assets/toc.js)

Automaton diagram (optionally simulated). One state or edge per line inside the element:

```html
<div class="fa" data-size="520x200" data-sim data-tests="ab,abb,ε">
q0 80,100 start
q1 240,100 accept
q2 400,100 dead "D"
q0 -> q1 : a
q1 -> q1 : a,b
q1 -> q0 : b ~30        (bend 30, positive = to the left of the travel direction)
q1 -> q1 : b @bottom    (self-loop position: top | bottom | left | right)
</div>
```

State flags: `start`, `start@top|bottom|left`, `accept`, `dead`, `c1`…`c6`, `r=NN`, `"display label"`.
Edge label `ε` is an ε-move. `data-sim` adds input box, step / run, trace; `data-tests` adds quick-test chips;
`data-list="4"` adds "list accepted strings up to length 4".

Other engine widgets: `<div class="nfa2dfa">` (textarea of FA lines → DFA table + diagram),
`<div class="dfamin">` (DFA lines → partition steps + minimal DFA), `<div class="pda-sim">`,
`<div class="tm-sim">`, `<div class="cyk-sim">`, `<div class="re-lab">` — see comments at the top of `toc.js`
for their text formats.
