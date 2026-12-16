# GATE CSE — Compiler Design Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file records how the
notes were planned, what each chapter must contain, the answer-key conventions and master facts that several chapters
repeat, and the shared page / engine contract.

Official syllabus (GATE CSE 2026, Section 7, Compiler Design):
> Lexical analysis, parsing, syntax-directed translation. Runtime environments. Intermediate code generation.
> Local optimisation, Data flow analyses: constant propagation, liveness analysis, common sub expression elimination.

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| (foundation every question assumes) language processors, phases, passes, front/back end, symbol table, error handling per phase, cross-compilers & bootstrapping | `01-compiler-structure.html` |
| Lexical analysis | `02-lexical-analysis.html` |
| parsing — grammars (CFG, derivations, parse trees, ambiguity, precedence/associativity, left recursion, left factoring, FIRST/FOLLOW) | `03-grammars-first-follow.html` |
| parsing — top-down (recursive descent, backtracking, LL(1) table, LL(1) parsing, error recovery) | `04-top-down-parsing.html` |
| parsing — bottom-up I (shift-reduce, handles, viable prefixes, operator precedence, LR(0), SLR(1)) | `05-shift-reduce-lr0-slr.html` |
| parsing — bottom-up II (CLR(1), LALR(1), conflicts, state counts, parser-class hierarchy, YACC, ambiguous grammars) | `06-clr-lalr.html` |
| Syntax-directed translation | `07-syntax-directed-translation.html` |
| Runtime environments | `08-runtime-environments.html` |
| Intermediate code generation | `09-intermediate-code.html` |
| Local optimisation (basic blocks, flow graphs, DAG, local CSE, folding, dead code, peephole, register needs) | `10-basic-blocks-local-opt.html` |
| Data flow analyses: liveness (+ framework, reaching definitions) | `11-dataflow-liveness.html` |
| Data flow analyses: common sub-expression elimination (available expressions), constant propagation (+ copy propagation, loop optimisation) | `12-dataflow-cse-constprop.html` |
| Revision: formula sheet, master tables, traps, timed mock test | `13-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file: chapter map, checklists, conventions, master facts | done |
| 1. Design system + engine | `assets/cd.css`, `assets/cd-core.js`, `assets/cd-parse.js`, `assets/cd-ir.js`, `assets/cd-runtime.js`, `tools/*` | done (179 engine checks) |
| 2. Exemplar chapter | `01-compiler-structure.html`: the quality bar | done |
| 3. Remaining chapters | `02`–`12` (parallel writers) | done |
| 4. Revision + hub | `13-exam-toolkit.html`, `index.html` | done |
| 5. QA | checker on all pages, engine tests, no console errors, every widget renders, light/dark check | done (14 pages, 431 questions, 109 widgets, 0 errors) |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → SVG diagram → table → worked example → trap.
4. **Interactive widget(s)**: at least one engine widget per chapter, placed where the concept is taught.
5. **Worked GATE-style problems** (`<section id="worked">`): 12–16 problems, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set** (`<section id="practice">`): 15–20 click-to-check questions with hidden solutions.
7. **Traps** callout list and **Quick revision** (`<section id="revision">` with `.quick-rev`, 15–25 one-liners).

## Content rules

- Accuracy over volume. Standard references: Aho–Lam–Sethi–Ullman "Compilers: Principles, Techniques and Tools" 2nd ed.
  ("Dragon book", the reference GATE keys follow), Appel, Cooper–Torczon, Muchnick. Where books differ, say so and state the
  convention used below.
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every computed answer (FIRST/FOLLOW sets, table entries, state counts, conflicts, TAC, DAG node counts, live sets,
  register counts, program outputs) is checked with the engine (Node test or the page widget for the same input). The text
  must agree with the widget for the same input.
- Code in `<pre><code>`; grammar productions in `<pre class="gram">` or inline `<code>`; sets as `{ a, b, $ }`.
- Every chapter ends with traps: the mistakes that cost marks.
- Diagrams are inline SVG using the theme classes (no hard-coded colours) so they work in light and dark mode.

## Per-chapter checklists

### 01 · Compiler structure
Language processors: compiler, interpreter (and the trade-offs table), assembler, linker, loader, preprocessor; the
language-processing system pipeline (source → preprocessor → compiler → assembler → linker/loader) SVG; hybrid (Java bytecode +
JIT). Phases with the classic `position = initial + rate * 60` walk-through through every phase (tokens, syntax tree, semantic
tree with `inttofloat`, three-address code, optimised code, assembly) SVG; analysis (front end) vs synthesis (back end);
machine-independent vs machine-dependent parts; m languages × n machines → m + n with a shared IR; passes vs phases, single-pass
vs multi-pass (forward references, backpatching one line), what a pass reads and writes; symbol table: contents (name, type,
scope, storage, offset, line), who inserts / looks up (lexer inserts identifiers in simple designs; parser/semantic analyser add
attributes), data structures (linear list, hash table, search tree) and complexities, scoped symbol tables (chain of tables /
stack of scopes); error detection and recovery by phase (lexical, syntactic, semantic, logical) with a table of ≥ 15 examples
(GATE "which phase detects this error"); error recovery strategies (panic mode, phrase level, error productions, global
correction) one table; compiler-construction tools (scanner generator Lex/Flex, parser generator Yacc/Bison, SDT engines, code
generator generators, data-flow engines); T-diagrams, cross-compiler, bootstrapping (worked: building a compiler for a new
machine), number of compilers needed; compiler qualities. Widget: drill (which phase detects the error / which phase does it).

### 02 · Lexical analysis
Role of the lexer (strip comments/whitespace, count lines, interact with symbol table, return `<token-name, attribute>`), why
separate lexing from parsing; token vs lexeme vs pattern table; token classes (keywords, identifiers, constants, literals,
operators, punctuators/special symbols); token counting rules and ≥ 8 worked C snippets (printf with format string, `x+++y`,
`a = b-->c`, comments, `int main(){...}`, string with escaped quote, `/* */` inside a string, char constants); maximal munch /
longest match and its consequences (`x+++++y` is a lexical/syntax error trap); regular expressions & regular definitions for
identifiers, numbers (`digits (. digits)? (E [+-]? digits)?`), whitespace; transition diagrams for relop, id, number (SVG);
keyword handling (reserved words pre-loaded in the symbol table vs separate diagram); input buffering: buffer pairs, two pointers
(lexemeBegin, forward), sentinels (eof) and the number of tests per character; lexical errors (illegal character, unterminated
string/comment, malformed number, identifier too long) and recovery (panic mode: delete characters, insert, replace, transpose);
lex/flex program structure (declarations %% rules %% auxiliary), conflict resolution (longest prefix, then earliest rule),
yytext/yyleng, a lex program output question; regex → NFA (Thompson) → DFA (subset) → minimal DFA as the lexer-generator
pipeline (link to TOC notes, one compact worked example), DFA vs NFA lexer speed/space table; complexity O(n) scanning.
Widgets: `.lex-count` (token counter), drill (token or not / lexical error or not).

### 03 · Grammars, ambiguity, FIRST & FOLLOW
CFG definition (V, T, P, S), notation conventions, derivations (leftmost, rightmost), sentential forms, parse trees and their
yield, relation between derivations and trees; ambiguity (≥ 3 grammars shown ambiguous with two trees: `E → E+E | E*E | id`,
dangling else, `S → aS | Sa | a`), inherent ambiguity one line, undecidability of ambiguity; removing ambiguity by
precedence levels and associativity (E/T/F grammar), left- vs right-recursive for left/right associativity, evaluation of
expressions under unusual precedence grammars (PYQ pattern: an operator grammar where `#` binds tighter than `&`), counting parse
trees; left recursion: immediate (A → Aα | β ⇒ A → βA', A' → αA' | ε) and indirect (ordering algorithm), worked ≥ 4; left
factoring worked ≥ 3; ε-productions, useless symbols, cycles one paragraph; FIRST and FOLLOW: definitions, algorithms (rules
listed), ≥ 6 fully worked grammars including ε-heavy ones, FIRST of a string, FOLLOW of the start symbol contains $, the
classic traps (FOLLOW never contains ε; FIRST may); nullable set. Widgets: `.ff-calc`, `.gx-calc` (left recursion / factoring),
`.ambig-calc` (parse-tree counter).

### 04 · Top-down parsing
Top-down = leftmost derivation, predict; recursive-descent parser with backtracking (example trace), why left recursion loops;
predictive parsers; LL(1) meaning; constructing the predictive parsing table (rules: FIRST(α) entries, FOLLOW(A) when α ⇒* ε, $
column), ≥ 5 worked tables including ones with conflicts; LL(1) conditions (for A → α | β: FIRST(α) ∩ FIRST(β) = ∅; if β ⇒* ε then
FIRST(α) ∩ FOLLOW(A) = ∅; at most one of α, β derives ε); quick tests: left-recursive / ambiguous / not left-factored ⇒ not LL(1);
table-driven parsing algorithm with stack (top shown on the left) and a full trace for `id + id * id` on the E/T/F grammar;
counting entries / blank entries / multiply-defined entries; error recovery in predictive parsing (panic mode with synch sets
from FOLLOW, phrase level); LL(k) one paragraph; recursive-descent code for a grammar (C-like functions). Widget: `.ll1-calc`
(table + trace + conflict report), drill (LL(1) or not).

### 05 · Shift-reduce, operator precedence, LR(0) and SLR(1)
Bottom-up parsing = rightmost derivation in reverse; reductions, handles (definition and finding the handle in a right-sentential
form), handle pruning, shift-reduce parser actions (shift, reduce, accept, error) with stack/input trace; shift-reduce and
reduce-reduce conflicts (dangling else); viable prefixes (definition, set is regular, recognised by the LR(0) automaton);
operator-precedence parsing: operator grammar definition (no ε, no two adjacent nonterminals), precedence relations ⋖ ≐ ⋗ from
LEADING/TRAILING, precedence table, parsing trace, precedence functions f/g (graph method) and their limitation; LR parser
model (stack of states, ACTION/GOTO); LR(0) items, closure, goto, canonical collection with the full automaton SVG for
`E → E + T | T, T → T * F | F, F → (E) | id` (12 states), LR(0) parsing table and LR(0) conflicts; SLR(1): reduce only on
FOLLOW, SLR table for the expression grammar, ≥ 4 grammars that are LR(0)/SLR or not with the reason; counting states,
counting reduce entries, number of shifts/reductions in a parse; the classic non-SLR grammar `S → L = R | R, L → * R | id,
R → L`. Widgets: `.lr-calc` (data-kind lr0 / slr), `.op-prec`.

### 06 · CLR(1), LALR(1) and the parser hierarchy
LR(1) items [A → α·β, a], closure with lookaheads (FIRST(βa)), goto, canonical LR(1) collection for `S → CC, C → cC | d` (10
states) SVG, CLR table; LALR(1): merge states with identical cores (core = LR(0) part), LALR table (7 states for the same
grammar), merging never introduces S/R but may introduce R/R conflicts (example grammar `S → aAd | bBd | aBe | bAe, A → c, B → c`),
LALR = SLR in number of states, CLR ≥ LALR; error-detection timing (CLR detects immediately, LALR/SLR may do extra reductions
but never shift an erroneous symbol); grammar-class hierarchy diagram: LL(1) ⊂ LR(1); LR(0) ⊂ SLR(1) ⊂ LALR(1) ⊂ LR(1);
LL(1) vs LALR incomparable statements and the classic MSQ facts (every LL(1) grammar is LR(1); not every LL(1) is LALR(1);
ambiguous ⇒ not LR(k) for any k; every LR(0) grammar is SLR(1)), languages: deterministic CFLs = LR(1) languages = LR(0)
languages with end-marker, table of parsers (power, table size, states, used by); YACC: structure, default resolution
(S/R → shift, R/R → earlier production), %left %right %nonassoc precedence declarations, using ambiguous grammars with
precedence for compact tables; ≥ 6 grammars classified (LL(1)? LR(0)? SLR? LALR? CLR?). Widget: `.lr-calc` (data-kind all, lalr,
clr) with comparison of state counts and conflicts.

### 07 · Syntax-directed translation
SDD vs SDT; attributes: synthesized, inherited (definition through parent/sibling), terminals only synthesized (lexval);
annotated parse tree; dependency graph and topological evaluation order; S-attributed and L-attributed definitions (precise
rules; every S-attributed is L-attributed), side effects; examples: desk calculator, binary number value (`N → L . L` fractional),
counting, type declarations `D → T L` with inherited type (`L.inh`), infix → postfix and prefix translators, syntax-tree
construction (mknode / mkleaf); SDT schemes: postfix SDTs (actions at the end, executed on reduce in LR parsers), actions inside
productions (executed when reached in a left-to-right DFS), marker nonterminals; output-sequence questions (≥ 6 worked: print
actions on a given input with bottom-up and with embedded actions); L-attributed SDD on LL parsers (inherited attributes
for the R' grammar after left-recursion removal); evaluation of an expression under an SDT with unusual operators; type
checking basics (type expressions, type equivalence one paragraph, coercions); which SDDs can be evaluated during an LR parse.
Widgets: `.sdt-sim` (annotated parse tree, print output, value), drill (S-attributed / L-attributed / neither).

### 08 · Runtime environments
Storage organisation of a running program (code, static/global, heap, free, stack) SVG; static vs stack vs heap allocation
(what each supports: recursion needs a stack, dynamic data needs a heap; FORTRAN-77 static) table; procedure activation,
lifetime, activation tree (≥ 2 worked: fib / quicksort calls), control stack and its relation to the activation tree (stack =
path from root to the current node), activation record fields (actual parameters, returned value, control link, access link,
saved machine status, local data, temporaries) SVG, calling and return sequences (caller vs callee duties), variable-length
data on the stack; scoping: static (lexical) vs dynamic, ≥ 6 output questions (global x shadowed by locals, nested procedures),
nested procedures and access links (computing the access link: nesting depth difference), displays, block-structured scope,
dangling references; parameter passing: call by value, reference, value-result (copy-restore), name (thunks, Jensen's device,
swap(i, a[i]) trap), need one line, ≥ 8 output questions, aliasing; heap management: allocation strategies one table,
fragmentation, explicit deallocation, garbage collection (reference counting cannot collect cycles, mark-and-sweep, copying)
one table; static vs dynamic linking one paragraph. Widgets: `.scope-sim` (static vs dynamic scope, passing modes, AR trace),
`.act-tree` (activation tree and stack depth).

### 09 · Intermediate code generation
Why an IR; kinds: high-level (syntax tree, DAG), linear (postfix, three-address code), SSA; syntax tree vs DAG for an expression
(value-number method, node counts), postfix notation; three-address code instruction forms (x = y op z, x = op y, x = y, goto L,
if x relop y goto L, param/call/return, x = y[i], x[i] = y, x = &y, x = *y); TAC for expressions with temporaries (minimum
number of temporaries trap); representations: quadruples, triples, indirect triples (space vs ease of reordering table) with
a common worked example `a = b * -c + b * -c`; SSA form (φ-functions, renaming, count variables in SSA, PYQ pattern); type
checking and conversions during translation (widening, `inttofloat`); translation of assignments, array references (row-major
address formula, base + i*w, 2-D `a[i][j]` with widths, worked TAC), boolean expressions (numerical vs jumping/short-circuit
code), control flow (`if`, `if-else`, `while`, `do-while`, `switch` translation schemes with labels; SVG layouts), backpatching
(truelist / falselist / nextlist, makelist, merge, backpatch; worked example `a < b || c < d && e < f`), procedure calls
(param, call p, n). Widget: `.tac-gen` (tree, DAG, postfix, TAC, quads, triples, indirect triples, control flow).

### 10 · Basic blocks, flow graphs & local optimisation
Leaders (three rules) and basic blocks, ≥ 4 worked TAC listings (count blocks, edges in the flow graph), flow graph construction,
entry/exit nodes, loops in flow graphs: dominators, dominator tree, back edges, natural loops, reducible graphs (brief); next-use
and liveness within a block; DAG representation of a basic block (leaf labels with subscript 0, attached identifiers, kills on
reassignment, array/pointer assignments kill), node and edge counts (≥ 4 worked), reconstructing code from a DAG; local
optimisations: local CSE, dead-code elimination, constant folding, constant propagation, copy propagation, algebraic identities,
strength reduction (x*2 → x+x, x^2 → x*x), reordering independent statements; peephole optimisation (redundant loads/stores,
unreachable code, jumps to jumps, algebraic simplification, machine idioms like INC); machine-independent vs dependent table;
register needs: minimum registers for straight-line code = maximum live values at any point (≥ 3 worked incl. branches),
Sethi–Ullman labelling for expression trees (≥ 2 worked), spill one paragraph; a simple code generator (getReg one paragraph).
Widgets: `.bb-cfg`, `.dag-block`, `.opt-sim`, `.reg-calc`.

### 11 · Data-flow analysis I: framework, reaching definitions, liveness
Why global analysis; program points, paths; data-flow framework: domain, direction, transfer function, meet (∪ / ∩), boundary
and initial values, iterative algorithm, convergence (monotone, finite height), order of visiting blocks (reverse postorder for
forward, postorder for backward) and number of passes; reaching definitions: gen/kill per block (≥ 2 worked full tables with
iterations), uses (ud-chains, constant propagation input, loop-invariant detection); live-variable analysis: use/def (use =
used before any definition in the block), IN = use ∪ (OUT − def), OUT = ∪ IN(succ), ≥ 4 worked tables with iterations, live at a
point inside a block, uses: dead-code elimination, register allocation (interference graph, colouring one block), du-chains;
summary table of analyses (direction, meet, gen/kill, boundary, init). Widget: `.dfa-calc` (data-analysis live / reach).

### 12 · Data-flow analysis II: CSE, constant propagation, loop optimisation
Available expressions: e_gen / e_kill, intersection meet, OUT[entry] = ∅ and others initialised to U, ≥ 3 worked tables;
global common sub-expression elimination using available expressions (introduce a temporary on every path); very busy
(anticipated) expressions one section (backward, ∩), partial redundancy one paragraph; constant propagation: lattice (UNDEF ⊤,
constants, NAC ⊥), meet rules, transfer functions, why it is not distributive (worked counter-example `x = 2, y = 3` vs
`x = 3, y = 2` then `z = x + y`), conditional constant propagation one paragraph, ≥ 3 worked; copy propagation; dead-code
elimination after propagation; loop optimisations: loop-invariant code motion (conditions), induction variables and strength
reduction, induction-variable elimination, loop unrolling / jamming one line each; must vs may and forward vs backward summary
MSQ facts. Widget: `.dfa-calc` (data-analysis avail / const / vbusy), `.opt-sim`.

### 13 · Exam toolkit
Master formula/algorithm sheet (FIRST/FOLLOW rules, LL(1) conditions, item construction, conflict rules, data-flow equations),
master comparison tables (parsers, attribute classes, storage allocation, parameter passing, IR forms, analyses), top traps, the
night-before list, timed mock test (30 questions, MCQ / MSQ / NAT, GATE marking with negative marks for MCQ, localStorage key
`cd-mock-v1`).

## Conventions (state them in the chapter where they matter)

- **Grammar notation**: productions written `A → α | β`; `ε` is the empty string; `$` the end marker; nonterminals are the symbols
  that appear on a left-hand side; everything else is a terminal. The first left-hand side is the start symbol.
- **Augmented grammar**: `S' → S` is production 0; the others are numbered 1, 2, … in the order written (alternatives of one line
  numbered left to right). `rK` = reduce by production K, `sN` = shift and go to state N, `acc` = accept, blank = error.
- **LR(0) state numbering**: I0 = closure({S' → ·S}); new states are numbered in the order they are discovered, taking states
  in order and, inside a state, the symbols in the order they first appear after the dot (the engine's order). Counts never depend on
  the numbering.
- **Number of states** questions count all states of the canonical collection, including I0 (and including the accept state
  reached on S).
- **SLR** reduce entries: FOLLOW of the left side. **LALR**: merge LR(1) states with equal cores. **CLR**: LR(1) lookaheads.
- **Parse traces**: LL stack shown with the top on the **left** (`E $`); LR stack shown left to right with the top on the **right**.
- **Token counting** (C): whitespace and comments are not tokens; a string literal (with everything inside the quotes, `%d` and
  escapes included) is one token; a character constant is one token; preprocessor lines (`#include`) are handled before lexing and
  are not counted unless a question says so; maximal munch (`x+++y` = `x ++ + y`).
- **TAC**: temporaries `t1, t2, …` in order of creation; unary minus written `minus c`; quadruple fields (op, arg1, arg2, result);
  triples are referenced by their position `(0), (1), …`; indirect triples list pointers to triples.
- **SSA count** questions: every assignment creates a new version; total variables = distinct versions defined + original
  variables used before any definition.
- **DAG of a basic block**: leaves are initial values (`b0`); an interior node is reused when (op, children) match; a reassigned
  identifier is detached from its old node. Node / edge counts include leaves.
- **Basic blocks**: leaders are (1) the first instruction, (2) any target of a jump, (3) any instruction immediately after a jump
  (conditional or unconditional). Entry / exit nodes are not counted unless the question adds them.
- **Liveness**: `use[B]` = variables used in B before any definition in B; `def[B]` = variables defined in B before any use;
  IN[B] = use[B] ∪ (OUT[B] − def[B]); OUT[B] = ∪ IN[S] over successors; OUT[exit] = ∅ unless the question lists live-out variables.
- **Reaching definitions**: forward, ∪, OUT[B] = gen[B] ∪ (IN[B] − kill[B]); initial OUT = ∅.
- **Available expressions**: forward, ∩, OUT[entry] = ∅, other OUT initialised to U (all expressions); an expression `y op z` is
  killed by any assignment to y or z.
- **Constant propagation** lattice: UNDEF (⊤) ≥ constants ≥ NAC (⊥); meet: UNDEF ∧ v = v; c ∧ c = c; c₁ ∧ c₂ = NAC; NAC ∧ v = NAC.
- **Minimum registers** (no spilling, straight-line code): maximum number of values live at any program point, where the result of
  `x = y op z` may reuse the register of an operand that dies at that statement. Variables live on entry count (they are in
  registers). Sethi–Ullman: leaf label 1 for a left leaf (and for every leaf on a load/store machine where operands must be in
  registers), 0 for a right leaf when the machine allows a memory operand; interior: max(l1, l2) if different, l1 + 1 if equal.
- **Scoping** default is static (C, Pascal); dynamic scope resolves a non-local name in the most recent active activation that
  declares it.
- **Parameter passing**: value-result copies back in parameter order left to right, to the addresses computed at call time.

## Master facts (single source of truth — chapters must agree with these)

### Structure
- Front end (analysis): lexical, syntax, semantic analysis, IC generation. Back end (synthesis): code optimisation, code generation.
- Lexer: regular languages (DFA). Parser: CFGs (PDA). Semantic analysis: type checking, scope, declarations (context-sensitive aspects).
- Symbol table is used by all phases. Hash table → O(1) average lookup.

### Parsing
- Ambiguous grammar ⇒ not LL(k), not LR(k) for any k. Left-recursive ⇒ not LL(1). Not left-factored (common prefix) ⇒ not LL(1).
- LL(1) ⊂ LR(1); LR(0) ⊂ SLR(1) ⊂ LALR(1) ⊂ LR(1) (proper, as grammar classes). LL(1) and LALR(1)/SLR(1) are incomparable.
- #states: LR(0) = SLR(1) = LALR(1) ≤ CLR(1).
- LALR merging can create R/R conflicts, never S/R conflicts that were absent in CLR.
- Operator grammar: no ε-productions and no two adjacent nonterminals on any right side.
- Yacc defaults: S/R → shift; R/R → the production listed first.
- Bottom-up parsing traces a rightmost derivation in reverse; top-down traces a leftmost derivation.
- Viable prefixes form a regular language; the LR(0) automaton recognises them.

### SDT
- S-attributed: only synthesized attributes; evaluated bottom-up (postfix SDT on an LR parser).
- L-attributed: each inherited attribute of Xᵢ in A → X₁…Xₙ depends only on inherited attributes of A and attributes of X₁…Xᵢ₋₁;
  evaluated in one left-to-right depth-first pass. Every S-attributed SDD is L-attributed.

### Runtime
- Recursion needs stack (or heap) allocation of activation records; static allocation cannot support recursion.
- Control (dynamic) link → caller's AR; access (static) link → AR of the lexically enclosing procedure.
- Call by name re-evaluates the actual each time it is used (thunk); call by reference passes an address; value-result copies in
  and copies out.

### IR & optimisation
- Quadruples: 4 fields, explicit result names, easy to move. Triples: 3 fields, results by position, hard to move. Indirect triples:
  a list of pointers; reorder by permuting the list.
- DAG nodes ≤ syntax-tree nodes; a DAG identifies common sub-expressions.
- Liveness: backward, may (∪). Reaching definitions: forward, may (∪). Available expressions: forward, must (∩).
  Very busy expressions: backward, must (∩). Constant propagation: forward, meet on the lattice, not distributive.

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the four script tags from `01-compiler-structure.html`.
  Scripts in order: `assets/cd-core.js`, `assets/cd-parse.js`, `assets/cd-ir.js`, `assets/cd-runtime.js`.
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/cd-core.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (same as the DSA/COA notes): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula` (`.f-name`,
  `.f-expr`, `.f-where`), `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `figure.diagram`, `.widget`,
  `.q.mcq[data-answer]` (MSQ: `data-answer="A,C"`, tag `.q-tag.msq`), `.q.nat[data-answer]` (range `"2.9,3.1"` or `data-tol`),
  `details.solution`, `.radar`, `.quick-rev`, `ol.steps`, `.chip`, `.yes` / `.no` table marks, `pre code`, `pre.gram` (grammar
  block), `.set` (inline set, monospace).
- SVG: classes `box c1…c6 plain`, `txt small|tiny|mono|muted|bold|c1…c6`, `mid`, `end`, `ln c1…c6 dash thin thick`, markers
  `url(#arr)`, `url(#arr-c1…c6)`. No hard-coded colours. Parse trees can also be drawn by the engine (`CD.treeSVG`).

### Engine widgets — text formats

All widgets are `<div class="NAME" …>TEXT</div>`; lines starting with `//` are comments. Grammar text: one line per left side,
`A -> α | β` (`→` also accepted), symbols separated by spaces, `ε` / `eps` / `epsilon` for the empty string. Multi-character
terminals like `id`, `num`, `+`, `(` are fine as long as they are space-separated.

**cd-parse.js** (parsing family)
1. **Token counter** `<div class="lex-count">C code</div>` → token list with classes, count, maximal-munch notes, lexical errors.
   Optional `data-show="list|table"`.
2. **FIRST/FOLLOW** `<div class="ff-calc">grammar</div>` → nullable, FIRST, FOLLOW tables with the derivation of each entry.
3. **LL(1)** `<div class="ll1-calc" data-input="id + id * id">grammar</div>` → FIRST/FOLLOW, predictive table, conflicts,
   LL(1) verdict, parse trace (stack top on the left), leftmost derivation.
4. **LR family** `<div class="lr-calc" data-kind="lr0|slr|lalr|clr|all" data-input="id * id + id">grammar</div>` → item sets
   (states, collapsible), automaton transitions, ACTION/GOTO table, conflicts list, verdict, parse trace with handles and the
   rightmost derivation. `data-kind="all"` shows a comparison table (states and conflicts for LR(0), SLR(1), LALR(1), CLR(1)).
5. **Grammar transforms** `<div class="gx-calc" data-op="leftrec|factor|both">grammar</div>` → transformed grammar with steps.
6. **Parse-tree counter** `<div class="ambig-calc" data-input="id + id * id" data-max="4">grammar</div>` → number of parse
   trees for the input (ambiguity witness) and up to `data-max` trees drawn.
7. **Operator precedence** `<div class="op-prec" data-input="id + id * id">grammar</div>` → operator-grammar check,
   LEADING/TRAILING, relation table, precedence functions (if they exist), parse trace.
8. **SDT simulator** `<div class="sdt-sim" data-input="2 + 3 * 4">grammar with actions</div>` — actions in braces anywhere in a
   right side, JS-like: `E -> E + T { $$ = $1 + $3; print("+") }`, `$$` = left-side attribute, `$1…$n` = right-side symbols
   (actions do not count as symbols), `print(...)` appends to the output. Terminal values: a token that matches a terminal is
   itself; a number token matches the terminal `num`/`digit`/`id` if the grammar has one, with value = the number; `id=x` style
   tokens give terminal `id` with value `x`. Output: annotated parse tree, printed sequence, value at the root. Actions run in a
   left-to-right depth-first walk of the parse tree (= reduction order for postfix actions).

**cd-ir.js** (IR and optimisation family)
9. **TAC generator** `<div class="tac-gen" data-show="tree dag postfix tac quad triple indirect" data-arrays="a 10 20; b 5" data-width="4">`
   body: statements in a C subset (`x = a + b * c;`, `x = a[i][j];`, `if (a < b && c > d) x = 1; else x = 2;`,
   `while (i < n) { i = i + 1; }`). Expressions: `+ - * / %`, unary `-`, relational, `&& || !`, parentheses, array refs.
10. **Basic blocks & CFG** `<div class="bb-cfg">` body: one TAC instruction per line, optionally numbered `(1)` / `1:` / labelled
    `L1:`; jumps `goto L`, `goto (5)`, `if x < y goto L`, `ifFalse x goto L`. Output: leaders, blocks, flow-graph SVG, edges count,
    dominators, back edges, natural loops.
11. **DAG of a basic block** `<div class="dag-block" data-live="x y">` body: statements `x = y op z`, `x = op y`, `x = y`,
    `a[i] = y`, `x = a[i]`. Output: DAG SVG, node / edge counts, optimised code (CSE, dead code w.r.t. data-live), SSA version.
12. **Local optimiser** `<div class="opt-sim" data-live="x" data-passes="fold prop copy cse algebra dead">` body: a basic block.
    Output: code after each pass.
13. **Data-flow** `<div class="dfa-calc" data-analysis="live|reach|avail|vbusy|const" data-live-out="x">` body: one block per line
    `B1: a = 1; b = a + 2 -> B2 B3` (successor list after `->`; omitted = fall through to the next line; the last block exits),
    or a TAC listing (blocks derived automatically). Output: per-block local sets, iteration table, final IN/OUT, per-statement
    view.
14. **Register calculator** `<div class="reg-calc" data-mode="code|tree" data-live-out="x" data-machine="regs|mem">` body: straight-line
    code (code mode) or an expression (tree mode). Output: live set at each point and the minimum registers; or the Sethi–Ullman
    labelled tree.

**cd-runtime.js** (runtime family)
15. **Scope / parameter-passing simulator** `<div class="scope-sim" data-scope="static|dynamic|both" data-pass="value|reference|value-result|name|all">`
    body: a program in a C-like mini language (globals, nested functions, `int`, arrays, `if`, `while`, `for`, `print(...)` /
    `printf("%d", …)`, `return`). Per-parameter modes may be written before a parameter: `ref`, `name`, `valres`, `val`.
    Output: printed values for each mode/scope combination, call trace with activation records.
16. **Activation tree** `<div class="act-tree" data-call="fib(4)">program in the same mini language</div>` → activation tree SVG,
    number of calls, maximum stack depth (ARs), printed output.

**cd-core.js**
17. **Drill** `<div class="drill" data-options="A|B" data-title="…"><div class="drill-item" data-a="A" data-why="…">…</div>…</div>`.
