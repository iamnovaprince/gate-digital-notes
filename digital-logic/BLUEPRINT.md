# GATE CSE — Digital Logic Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file records how the notes were
planned, what each chapter must contain, the answer-key conventions and master facts that several chapters repeat, and the shared
page / engine contract.

Official syllabus (GATE CSE 2027, Section 2 Digital Logic):
> Boolean algebra and minimization – algebraic technique, Karnaugh map, tabular method. Design of combinational and sequential
> circuits. Number representation and arithmetic (fixed and floating point).

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| Boolean algebra (postulates, theorems, duality, canonical forms) + minimization: algebraic technique | `01-boolean-algebra.html` |
| Boolean algebra: logic gates, universal gates, functional completeness, counting functions, circuit analysis, propagation delay and hazards | `02-logic-gates.html` |
| minimization: Karnaugh map | `03-karnaugh-maps.html` |
| minimization: tabular method (Quine–McCluskey, Petrick) | `04-tabular-method.html` |
| Design of combinational circuits: arithmetic (adders, subtractors, CLA, BCD adder, comparators, multipliers) | `05-arithmetic-circuits.html` |
| Design of combinational circuits: MUX, DEMUX, decoders, encoders, code converters, parity, ROM / PLA / PAL | `06-mux-decoders-pld.html` |
| Design of sequential circuits: latches and flip-flops, conversions, timing | `07-latches-flip-flops.html` |
| Design of sequential circuits: analysis and design of synchronous FSMs (Mealy / Moore, state minimisation, sequence detectors) | `08-sequential-design.html` |
| Design of sequential circuits: counters and registers (ripple, synchronous, ring, Johnson, LFSR, shift registers) | `09-counters-registers.html` |
| Number representation: number systems, base conversion, codes (BCD, Gray, excess-3, parity, Hamming) | `10-number-systems-codes.html` |
| Number representation and arithmetic (fixed point): signed numbers, complements, overflow, fixed-point fractions, Booth | `11-signed-fixed-point.html` |
| Number representation and arithmetic (floating point): IEEE 754, custom formats, FP arithmetic, rounding | `12-floating-point.html` |
| Revision: formula sheet, master tables, traps, timed mock test | `13-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file: chapter map, checklists, conventions, master facts | done |
| 1. Design system + engine | `assets/dl.css` (+ per-module css), `assets/dl-core.js`, `dl-bool.js`, `dl-comb.js`, `dl-seq.js`, `dl-num.js`, `tools/*` | done (193 engine checks) |
| 2. Exemplar chapter | `01-boolean-algebra.html`: the quality bar | done |
| 3. Remaining chapters | `02`–`12` | done (parallel writer agents, one chapter each) |
| 4. Revision + hub | `13-exam-toolkit.html` (30-question timed mock), `index.html` | done |
| 5. QA | checker on all pages, engine tests, widgets render, no console errors, light/dark check, SVG label scan | done: 14 pages pass both checkers (211 widgets), 193 engine checks, no console / widget errors in either theme, no horizontal overflow at 1009 or 1280 px |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → SVG diagram → table → worked example → trap.
4. **Interactive widget(s)**: at least two engine widgets per chapter, placed where the concept is taught, plus at least one drill.
5. **Worked GATE-style problems** (`<section id="worked">`): 15–20 problems, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set** (`<section id="practice">`): 18–24 click-to-check questions with solutions.
7. **Traps** callout list and **Quick revision** (`<section id="revision">` with `.quick-rev`, 18–25 one-liners).

## Content rules

- Accuracy over volume. Standard references: M. Morris Mano & Ciletti "Digital Design" (5th/6th ed.) — the reference most GATE keys
  follow; Mano "Computer System Architecture"; Roth & Kinney "Fundamentals of Logic Design" (tabular method, hazards, state
  minimisation); Kohavi & Jha "Switching and Finite Automata Theory" (state minimisation); Hamacher "Computer Organization" and
  Patterson–Hennessy (IEEE 754, Booth); the IEEE 754-2008 standard. Where books differ, say so and state the convention used below.
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every computed answer (truth tables, minterm lists, prime implicants, minimal forms, MUX inputs, state tables, counter sequences,
  conversions, encodings) is checked with the engine (Node test or the page widget for the same input). The text must agree with
  the widget for the same input.
- Boolean notation in prose: complement as prime `A′` (U+2032), AND by juxtaposition `AB` or `A·B`, OR `+`, XOR `⊕`, XNOR `⊙`,
  NAND `↑`, NOR `↓`. Inline expressions as `<span class="fx">AB′ + C</span>`; an overbar on a whole sub-expression as
  `<span class="ov">A + B</span>`. Number literals with base as `(1011)<sub>2</sub>` or `<span class="num">1011₂</span>`.
- Truth tables as `table.tbl.tt` with `<td class="b1">1</td>` / `<td class="b0">0</td>` / `<td class="bx">X</td>` cells.
- Every chapter ends with traps: the mistakes that cost marks.
- Diagrams are inline SVG using the theme classes (no hard-coded colours) so they work in light and dark mode. Gate symbols come from
  the shared `<symbol>` set in the page head (`#g-and`, `#g-or`, `#g-not`, `#g-nand`, `#g-nor`, `#g-xor`, `#g-xnor`, `#g-buf`) placed
  with `<use href="#g-and" x y width="60" height="40"/>` (inputs on the left edge at 30 % and 70 % of the height, output at the right
  middle; NOT / BUF input at 50 %).

## Answer-key conventions (all chapters follow these)

- **Truth-table order**: ascending binary, row 0 = 00…0 first; the first listed variable is the MSB. Minterm m<sub>i</sub> / maxterm
  M<sub>i</sub> is row i. (This differs from the Discrete Maths notes, which list T first.)
- **Minterm / maxterm**: m<sub>i</sub> is the product that is 1 only on row i (uncomplemented literal for a 1 bit); M<sub>i</sub> is the sum
  that is 0 only on row i (complemented literal for a 1 bit). M<sub>i</sub> = m<sub>i</sub>′. F = Σm(ones) = ΠM(zeros).
- **K-map layout**: 2 vars: rows A, cols B. 3 vars: rows A, cols BC in Gray order 00 01 11 10. 4 vars: rows AB, cols CD, both in Gray
  order. 5 vars: two 4-variable maps (BCDE) side by side for A = 0 and A = 1; cells in the same position of the two maps are adjacent.
  Each cell shows its minterm number.
- **Prime implicants**: an implicant may use don't-care cells; a prime implicant (PI) is counted only if it covers at least one 1-cell
  (a PI made only of don't-cares is never used and is not counted). An essential PI (EPI) is a PI that is the only one covering some
  1-cell. "Number of minimal SOP forms" counts distinct minimum covers.
- **Minimal cost**: fewest product terms first, then fewest literals (two-level, gate-input count as tie-break when asked). Minimal POS
  is obtained by minimising F′ (zeros as ones, same don't-cares) and complementing.
- **Gates**: k-input gates allowed unless the question says 2-input. "Minimum number of 2-input NAND gates" counts every gate
  including those used as inverters; complemented inputs are NOT available unless stated.
- **Propagation delay**: a path delay is the sum of the gate delays along it; the circuit delay is the longest (critical) path. Inverters
  count as gates unless stated otherwise.
- **Static hazards**: a two-level SOP circuit has a static-1 hazard iff two adjacent 1-cells are not covered by a common product term;
  it is removed by adding the consensus term. POS: static-0 hazard dually.
- **Half / full adder**: S = A ⊕ B ⊕ C<sub>in</sub>, C<sub>out</sub> = AB + C<sub>in</sub>(A ⊕ B). Ripple-carry adder delay as
  stated in the question; default model: XOR delay for S, 2 gate delays per carry stage.
  CLA: G<sub>i</sub> = A<sub>i</sub>B<sub>i</sub>, P<sub>i</sub> = A<sub>i</sub> ⊕ B<sub>i</sub> (or A<sub>i</sub> + B<sub>i</sub> for carries only),
  C<sub>i+1</sub> = G<sub>i</sub> + P<sub>i</sub>C<sub>i</sub>.
- **MUX implementation**: an n-variable function on a 2<sup>n−1</sup>:1 MUX uses the first n − 1 variables (MSBs) as select lines in order
  (first variable = most significant select) and data inputs from {0, 1, x, x′} where x is the last variable, unless the question
  wires it differently. 2<sup>n</sup>:1 MUX with all n variables as selects: data inputs are the truth-table column.
- **Decoder**: n-to-2<sup>n</sup>, output D<sub>i</sub> is minterm m<sub>i</sub> (active-high unless the question says active-low).
  Priority encoder: the highest-numbered active input wins unless stated.
- **Flip-flops**: positive-edge triggered unless stated. SR with S = R = 1 is "invalid / not allowed" (X in excitation design).
  JK with J = K = 1 toggles. Characteristic equations: D: Q⁺ = D; T: Q⁺ = T ⊕ Q; JK: Q⁺ = JQ′ + K′Q; SR: Q⁺ = S + R′Q (SR = 0).
- **State tables**: rows = present state in ascending binary order of the FF outputs, first FF named = MSB; columns per input value
  in ascending order. Mealy output on the transition, Moore output in the state.
- **Ripple (asynchronous) counters**: T (or JK with J = K = 1) flip-flops; LSB FF clocked by the external clock. Default: negative-edge
  triggered FFs with Q driving the next clock → up counter (positive-edge FFs with Q → down counter; with Q′ the direction flips).
  MOD-N with asynchronous clear: the state N appears transiently (counted as a glitch, not as a state).
- **Ring counter** with n FFs: n states. **Johnson (twisted-ring)** counter with n FFs: 2n states. Maximal LFSR with n FFs:
  2<sup>n</sup> − 1 states.
- **Gray code**: reflected binary; g<sub>n−1</sub> = b<sub>n−1</sub>, g<sub>i</sub> = b<sub>i+1</sub> ⊕ b<sub>i</sub>;
  b<sub>i</sub> = b<sub>i+1</sub> ⊕ g<sub>i</sub>.
- **Signed integers (n bits)**: 2's complement −2<sup>n−1</sup> … 2<sup>n−1</sup> − 1; 1's complement and sign-magnitude
  −(2<sup>n−1</sup> − 1) … 2<sup>n−1</sup> − 1 with two zeros; excess-K (biased) value = unsigned − K. Overflow in 2's complement addition:
  V = C<sub>n</sub> ⊕ C<sub>n−1</sub> (carry into vs out of the sign bit) ⇔ operands of the same sign give a result of the other sign.
- **Booth (radix-2)**: scan pairs (Q<sub>0</sub>, Q<sub>−1</sub>) from the LSB with Q<sub>−1</sub> = 0: 10 → subtract M, 01 → add M, 00 / 11 → nothing;
  then arithmetic shift right. Recoded digit d<sub>i</sub> = q<sub>i−1</sub> − q<sub>i</sub>.
- **IEEE 754**: single 1 | 8 | 23, bias 127; double 1 | 11 | 52, bias 1023; half 1 | 5 | 10, bias 15. Normal: (−1)<sup>s</sup> × 1.f ×
  2<sup>e − bias</sup>, e ≠ 0 and e ≠ all ones; denormal (e = 0): (−1)<sup>s</sup> × 0.f × 2<sup>1 − bias</sup>; e = all ones: ∞ (f = 0) or NaN.
  Rounding: round to nearest, ties to even. Custom GATE formats state their own bias and normalisation (1.f or 0.1f); follow the
  question.

## Per-chapter checklists

### 01 · Boolean algebra & algebraic minimisation
Boolean algebra as a structure (B, +, ·, ′, 0, 1); Huntington postulates (closure, identities, commutative, distributive both ways,
complement); duality principle with ≥ 4 examples; basic theorems table (idempotent, null/dominance, involution, absorption x + xy = x,
x(x + y) = x, redundancy x + x′y = x + y, associativity, De Morgan for n variables, consensus xy + x′z + yz = xy + x′z and its dual,
transposition (x + y)(x′ + z) = xz + x′y), proofs by postulates and by perfect induction (truth table); operator precedence (′ > · > +);
complement of a function (generalised De Morgan, "dual + complement literals") ≥ 4 worked; dual of a function; self-dual functions
(definition, test, count 2<sup>2<sup>n−1</sup></sup>, majority function); XOR / XNOR algebra (x ⊕ x = 0, x ⊕ 1 = x′, associativity, odd
function, x ⊕ y = x′ ⊕ y′, (x ⊕ y)′ = x ⊙ y = x′ ⊕ y, distributivity of AND over XOR); canonical forms: minterms, maxterms,
Σm / ΠM, conversion between SOP / POS / Σ / Π, expanding to canonical form (multiply by (x + x′)), number of minterms of a
product term (2<sup>n−k</sup>), standard vs canonical forms; algebraic minimisation ≥ 10 worked with named laws; Shannon expansion
f = x f<sub>x</sub> + x′ f<sub>x′</sub> (used by MUX later); Boolean difference brief; equality checking of two expressions (algebra,
truth table, canonical form); counting: 2<sup>2<sup>n</sup></sup> functions, functions with f(0…0) = 0, self-dual, symmetric
2<sup>n+1</sup>, neutral C(2<sup>n</sup>, 2<sup>n−1</sup>); Venn diagrams for 2–3 variables; Boolean algebra vs ordinary algebra traps
(no cancellation, x + yz = (x + y)(x + z)). Widgets: `.tt-calc` (several: equivalence, canonical forms, dual / complement), `.kmap`
preview, drills (equivalent / not; law name).

### 02 · Logic gates, universal gates & circuit analysis
Gate symbols and truth tables (NOT, BUF, AND, OR, NAND, NOR, XOR, XNOR) incl. multi-input XOR = odd parity; universal gates: NOT /
AND / OR from NAND only and NOR only (diagrams, gate counts: NOT 1, AND 2, OR 3, XOR 4 NAND / 5 NOR, XNOR 5 NAND / 4 NOR);
two-level NAND–NAND = SOP, NOR–NOR = POS, AND–OR–INVERT; multilevel conversion by bubble pushing; minimum gate counts ≥ 6 worked;
functional completeness (Post's five classes T0, T1, self-dual, monotone, linear; complete sets {NAND}, {NOR}, {AND, NOT}, {OR, NOT},
{→, 0}; incomplete {AND, OR}, {XOR, XNOR}, {XOR, AND}? (complete with constant 1) — careful with constants available), ≥ 6
checks; number of distinct functions realisable, counting 2-input gates (16 functions); positive vs negative logic (AND ↔ OR duality);
analysing a given circuit: write the expression level by level, truth table, simplify (≥ 6 PYQ-style circuits incl. XOR chains,
NAND-only circuits, cascaded MUX-free gates); open-collector / wired-AND one line; propagation delay: path delay, critical path,
gate delay model, ≥ 3 worked; hazards and glitches: static-1, static-0, dynamic, timing diagram of a glitch for F = AB + A′C,
removal by consensus term, hazard-free cover; fan-in / fan-out one paragraph. Widgets: `.circuit` (netlist → truth table, expression,
drawing, delays, waveforms), `.tt-calc`, drill (complete / not; gate count).

### 03 · Karnaugh maps
Adjacency and Gray-code ordering; K-maps for 2, 3, 4, 5 (and 6 as an aside) variables with minterm numbering diagrams; grouping rules
(powers of 2, rectangles, wrap-around and corners, largest groups first); implicant, prime implicant, essential prime implicant,
redundant PI, with ≥ 6 counted examples (GATE asks "number of PIs / EPIs"); systematic procedure (EPIs first, then cheapest cover);
SOP and POS minimisation (group 0s for POS) ≥ 8 worked; don't-care conditions (incompletely specified functions, BCD inputs 10–15)
≥ 4 worked; multiple minimal solutions (cyclic maps) with the count; reading a K-map backwards (expression → map); 5-variable maps
≥ 2 worked; XOR / checkerboard patterns (no grouping possible: parity function); minimal SOP vs minimal POS literal counts; K-map
for hazard detection (adjacent groups not overlapping) and hazard-free cover; multi-output minimisation brief (shared terms); entered-
variable maps (MEV) one subsection (link to MUX). Widgets: `.kmap` (several, clickable cells, SOP / POS, don't-cares, PI / EPI listing,
all minimal covers, hazards), drill (number of PIs / EPIs from a map).

### 04 · Tabular (Quine–McCluskey) method
Why tabular (more than 5 variables, mechanisable); step 1 grouping by number of 1s (with don't-cares included); step 2 combining
adjacent groups (differ in one bit, dash positions must match), checking off, repeat until no combination; decimal method (difference
is a power of two and the higher number is in the next group); prime implicants = unchecked terms; step 3 PI chart (minterms only,
not don't-cares), essential PIs, row dominance and column dominance reductions, cyclic charts, Petrick's method (product-of-sums →
sum-of-products, pick minimum); counting literals of a PI from its dash count (n − dashes); ≥ 3 full worked examples (4-var with
don't-cares, cyclic Σm(0,1,2,5,6,7), 5-var); comparison with K-map; complexity remarks (number of PIs can be exponential, 3<sup>n</sup>/n
bound); GATE pattern questions: given a QM table, which combination is valid, how many PIs, which term is essential. Widgets: `.qm-sim`
(several, step-by-step tables, chart, Petrick), `.kmap` for cross-check, drill (can these two terms combine?).

### 05 · Arithmetic circuits
Half adder, full adder (truth tables, K-maps, circuits, full adder from two half adders + OR), half / full subtractor (difference,
borrow); n-bit ripple-carry adder (diagram, delay 2n gate delays for carry model, worst-case input), adder-subtractor with XOR
gates and C<sub>0</sub> = mode, overflow detection; carry-lookahead adder (G, P, carry equations expanded for 4 bits, delay ≈ 4
gate levels independent of n for one block, gate count growth, block CLA / two-level lookahead brief, ripple vs CLA delay ≥ 3 worked);
carry-save adder and carry-select adder one paragraph each; BCD adder (sum > 9 ⇒ add 6, correction logic C = K + Z<sub>8</sub>Z<sub>4</sub> +
Z<sub>8</sub>Z<sub>2</sub>, worked); magnitude comparator (1-bit, 4-bit equations x<sub>i</sub> = A<sub>i</sub> ⊙ B<sub>i</sub>); incrementer,
decrementer; array multiplier (2 × 2 with AND gates and half adders, n × n gate counts); parity generator / checker (XOR tree,
odd / even parity); ALU slice idea; counting gates and delays ≥ 6 worked GATE-style. Widgets: `.adder-sim` (ripple, CLA, BCD, carry
timing), `.circuit` (full adder, subtractor netlists), drill.

### 06 · Multiplexers, decoders, encoders & PLDs
MUX (2:1, 4:1, 8:1; equation, symbol, truth table, gate-level), MUX trees (building 16:1 from 4:1, count of MUXes:
⌈(n − 1)/(k − 1)⌉ for k:1 building n:1), implementing any function with a 2<sup>n</sup>:1 MUX and with a 2<sup>n−1</sup>:1 MUX (implementation
table method, ≥ 6 worked incl. selects other than the MSBs), MUX as universal logic, analysing given MUX circuits (cascaded MUX PYQs,
≥ 4); DEMUX; decoder (2:4, 3:8, enable, active-low outputs, building 4:16 from 3:8 / 2:4, count), implementing functions with a
decoder + OR (or NAND for active-low), encoder, priority encoder (truth table with don't-cares, valid bit, equations), code converters
(BCD → excess-3, binary → Gray, BCD → 7-segment one table), parity generator / checker; tri-state buffers and buses; ROM as a
decoder + OR array (size 2<sup>n</sup> × m, ROM size for a code converter / adder / multiplier ≥ 3 worked), PLA (AND-OR programmable,
size in product terms, sharing), PAL (programmable AND, fixed OR); comparison table ROM vs PLA vs PAL. Widgets: `.mux-impl` (several),
`.circuit` with MUX / DEC primitives, drill (what does this MUX circuit compute?).

### 07 · Latches & flip-flops
Combinational vs sequential, memory, feedback; SR latch with NOR (active-high) and NAND (S′R′, active-low) with truth tables and the
forbidden state, timing diagram; gated SR / D latch, transparency; edge-triggered flip-flops vs level-sensitive latches (timing diagram
comparing them on the same D waveform); D, JK, T, SR flip-flops: characteristic tables, characteristic equations, excitation tables,
state diagrams; race-around condition in JK latch and master–slave JK (pulse width condition t<sub>p</sub> &lt; Δt &lt; T); preset and clear
(asynchronous, active-low); flip-flop conversions (JK → D, JK → T, D → T, T → D, SR → JK, JK from T…) by excitation tables + K-maps
≥ 5 worked; timing parameters: setup, hold, clock-to-Q (t<sub>pcq</sub>, t<sub>ccq</sub>), maximum clock frequency f<sub>max</sub> =
1 / (t<sub>pcq</sub> + t<sub>pd,comb</sub> + t<sub>setup</sub>), hold condition t<sub>ccq</sub> + t<sub>cd</sub> ≥ t<sub>hold</sub>, clock skew,
≥ 4 numericals; metastability one paragraph; timing-diagram questions (given input waveforms, find Q) ≥ 4. Widgets: `.ff-wave`
(several: latch vs FF, JK toggle, T), `.ff-convert`, drill (which FF / which excitation).

### 08 · Synchronous sequential circuits: analysis & design
Mealy vs Moore models (block diagrams, output timing, Moore needs ≥ as many states, conversion both ways ≥ 2 worked); analysis
procedure: FF input equations → next-state equations → state table → state diagram → behaviour (≥ 4 worked, D, JK, T based, with
and without input, with output); design procedure: word problem → state diagram → state table → state minimisation → state
assignment (binary, Gray, one-hot; number of FFs ⌈log<sub>2</sub> s⌉) → excitation table → K-maps → circuit (≥ 3 worked: sequence detector
with D FFs, with JK FFs, a Moore machine); sequence detectors: overlapping vs non-overlapping, Mealy vs Moore, minimum number of
states (Mealy = pattern length, Moore = length + 1 for overlapping detectors), ≥ 6 worked diagrams; state minimisation: equivalent
states, partition (P<sub>0</sub>, P<sub>1</sub>, … ) method and implication chart ≥ 3 worked; incompletely specified machines one paragraph;
counting: number of states, number of FFs, number of distinct state assignments; unused states and self-starting; serial adder and
parity checker FSMs; divisibility FSM (number mod k read MSB first: k states). Widgets: `.seq-sim` (analysis), `.fsm-min`, `.seq-detect`,
drill.

### 09 · Counters & registers
Registers, parallel load; shift registers SISO / SIPO / PISO / PIPO with timing (n clocks to load serially, delay), bidirectional
shift / universal shift register (74194 mode table); ring counter (n states, one-hot), Johnson counter (2n states, decoding with
2-input AND gates, sequence table), LFSR (maximal length 2<sup>n</sup> − 1, taps x<sup>n</sup> + … , all-zero lock-up); asynchronous ripple counters:
up / down by edge and Q / Q′ wiring (all four combinations table), MOD-N by asynchronous clear (decode N, transient state, glitch),
counter delay n·t<sub>pd</sub> and max frequency 1 / (n·t<sub>pd</sub>), ≥ 4 worked; synchronous counters: binary up / down with T FFs
(T<sub>i</sub> = Q<sub>0</sub>…Q<sub>i−1</sub>), design of counters for an arbitrary sequence with D / JK / T FFs (≥ 4 worked incl. unused
states → don't cares, self-starting check, lock-out), BCD (decade) counter, MOD-N synchronous; cascading counters, MOD of cascaded
counters = product; counter analysis PYQs (given a circuit, find the sequence / modulus) ≥ 6; frequency division (MOD-N divides by N;
Johnson 50 % duty); counting states of given circuits with feedback. Widgets: `.seq-sim` (synchronous + ripple modes), `.counter-design`,
`.shift-sim`, drill (modulus of the counter).

### 10 · Number systems & codes
Positional notation, radix r, digit range; conversion: base r → decimal (polynomial / Horner), decimal → base r (repeated division for
integers, repeated multiplication for fractions, non-terminating fractions), base 2 ↔ 8 ↔ 16 by grouping, between arbitrary bases via
decimal; ≥ 10 worked; finding an unknown radix (e.g. (121)<sub>r</sub> = (144)<sub>8</sub>, √(224)<sub>r</sub> = (13)<sub>r</sub>, quadratic-equation
roots in base r) ≥ 5 worked; number of digits needed (⌊log<sub>r</sub> N⌋ + 1); counting with n digits in base r (r<sup>n</sup> values, range);
arithmetic in other bases (addition / subtraction / multiplication tables) brief; r's and (r − 1)'s complements in any base (9's / 10's
complement subtraction) ≥ 3 worked; codes: BCD (8421), 2421, 5421, 84−2−1 (self-complementing codes), excess-3, Gray code (reflected,
binary ↔ Gray conversion, adjacency property, K-map link), ASCII / Unicode one table row, error detection with parity (even / odd),
Hamming distance, detection d − 1 and correction ⌊(d − 1)/2⌋ errors, Hamming (7,4) SEC code encode / decode / syndrome ≥ 2 worked,
number of check bits 2<sup>p</sup> ≥ m + p + 1; BCD arithmetic link to ch 05. Widgets: `.base-conv` (several, incl. unknown-radix solver),
`.code-conv` (BCD / excess-3 / Gray / parity / Hamming), drill (which base / which code).

### 11 · Signed numbers & fixed-point arithmetic
Unsigned range 0 … 2<sup>n</sup> − 1; sign-magnitude, 1's complement, 2's complement, excess-K (biased) representations with the 4-bit
table of all 16 patterns in each; ranges and number of zeros; negation in each; sign extension (replicate MSB) and why it works; 2's
complement as weighted code (−2<sup>n−1</sup> weight); addition and subtraction in 2's complement (≥ 6 worked with carries), in 1's
complement (end-around carry), sign-magnitude add rules; overflow detection (same-sign rule, V = C<sub>n</sub> ⊕ C<sub>n−1</sub>, unsigned carry vs
signed overflow), condition flags C, V, N, Z ≥ 4 worked; multiplication: unsigned shift-and-add, Booth's algorithm radix-2 (table,
≥ 3 worked incl. negative multiplier, counting additions / subtractions, worst / best case bit patterns), bit-pair (radix-4) recoding
brief; division: restoring and non-restoring one worked each (COA overlap) ; fixed-point fractions: binary fractions, Q-format
(Qm.n), range and resolution 2<sup>−n</sup>, 2's complement fractions (−1 … 1 − 2<sup>−n</sup>), converting decimals to fixed point with
truncation vs rounding error, fixed-point multiplication scaling; arithmetic / logical shifts as ×2 / ÷2 (rounding toward −∞ for
negative), ≥ 4 worked; GATE patterns: "which representation has the largest range", "the result of adding these two 8-bit 2's complement
numbers", "number of 1s in the representation of −x". Widgets: `.signed-calc` (several: representations, add / sub with flags),
`.booth-sim`, `.fixed-calc`, drill (overflow / no overflow).

### 12 · Floating point
Scientific notation, normalisation, why a biased exponent (comparisons as integers); IEEE 754 single / double / half layouts (diagram),
normal numbers, hidden bit, bias; special values: ±0, ±∞, NaN (quiet / signalling brief), denormal (subnormal) numbers and gradual
underflow; encoding a decimal into IEEE single step by step ≥ 5 worked (positive, negative, fraction, needing rounding, denormal);
decoding hex patterns ≥ 5 worked (0x3F800000, 0xC1200000, 0x00000001, 0x7F800000, 0x80000000 …); ranges: largest finite, smallest
normal, smallest denormal for single / double / half and for custom formats (formula with e bits and f bits); precision: machine epsilon
2<sup>−f</sup>, gap between consecutive floats (ULP) at a value 2<sup>E−f</sup>, number of floats in [2<sup>k</sup>, 2<sup>k+1</sup>) = 2<sup>f</sup>,
integers exactly representable up to 2<sup>f+1</sup>; rounding modes (nearest-even, toward 0, +∞, −∞), guard / round / sticky bits;
floating-point addition (align, add, normalise, round) and multiplication (add exponents, subtract bias, multiply significands) step
by step ≥ 3 worked; non-associativity and cancellation examples; custom GATE formats (e.g. 16-bit with 1 | 6 | 9, bias 31; or mantissa
in 2's complement / 0.1f normalisation) ≥ 4 worked; comparisons of floats as integers; conversion int ↔ float exactness. Widgets:
`.ieee-calc` (several: encode, decode, custom format, extremes table), `.fp-arith` (add / multiply steps), drill (normal / denormal /
special).

### 13 · Exam toolkit & mock test
Formula sheet (one card per chapter), master tables (gate counts, FF equations, counters, representations, IEEE ranges), 40 traps,
decision flowcharts (which minimisation method, which representation), 30-question timed mock (MCQ / MSQ / NAT, 1 & 2 marks, saves
progress in localStorage key `dl-mock-v1`), answer review.

## Master facts (repeat these consistently)

### Boolean algebra
- n variables: 2<sup>n</sup> minterms, 2<sup>2<sup>n</sup></sup> functions (16 for n = 2, 256 for n = 3). Self-dual: 2<sup>2<sup>n−1</sup></sup>;
  symmetric: 2<sup>n+1</sup>; neutral (as many 0s as 1s): C(2<sup>n</sup>, 2<sup>n−1</sup>).
- A product term with k literals of n variables covers 2<sup>n−k</sup> minterms.
- Consensus: xy + x′z + yz = xy + x′z; (x + y)(x′ + z)(y + z) = (x + y)(x′ + z).
- x + x′y = x + y; x(x′ + y) = xy; x + xy = x; (x + y)(x + z) = x + yz.
- XOR of n variables = 1 iff an odd number of inputs are 1; it has 2<sup>n−1</sup> minterms and no two are adjacent (no K-map grouping).

### Gates
- 2-input NAND count: NOT 1, AND 2, OR 3, NOR 4, XOR 4, XNOR 5. 2-input NOR count: NOT 1, OR 2, AND 3, NAND 4, XNOR 4, XOR 5.
- 16 two-input Boolean functions; NAND and NOR are the only binary Sheffer functions.
- SOP ⇒ NAND–NAND; POS ⇒ NOR–NOR.

### Combinational
- Ripple-carry n-bit adder: carry delay ≈ 2n gate delays (2 per stage); CLA carry: 3 levels after inputs (P/G 1, carries 2).
- 2<sup>n</sup>:1 MUX implements any n-variable function; 2<sup>n−1</sup>:1 MUX + inverter also does. Number of k:1 MUXes to build an N:1
  MUX (N = k<sup>m</sup>): (N − 1)/(k − 1).
- n:2<sup>n</sup> decoder + one OR gate per output implements any function; outputs are minterms.
- ROM for f: n inputs → m outputs: 2<sup>n</sup> × m bits. A 4-bit × 4-bit multiplier ROM: 2<sup>8</sup> × 8.

### Sequential
- FF characteristic: D: Q⁺ = D; T: Q⁺ = T ⊕ Q; JK: Q⁺ = JQ′ + K′Q; SR: Q⁺ = S + R′Q with SR = 0.
- Excitation (Q → Q⁺): JK: 0→0: 0X, 0→1: 1X, 1→0: X1, 1→1: X0. SR: 0→0: 0X, 0→1: 10, 1→0: 01, 1→1: X0. T: Q ⊕ Q⁺. D: Q⁺.
- s states need ⌈log<sub>2</sub> s⌉ FFs; n FFs: ring n, Johnson 2n, binary 2<sup>n</sup>, LFSR 2<sup>n</sup> − 1 states.
- Ripple counter: settle time n·t<sub>pd</sub>; synchronous counter: t<sub>pd,FF</sub> + t<sub>AND</sub> (independent of n with parallel carry).
- f<sub>max</sub> = 1 / (t<sub>clk→Q</sub> + t<sub>comb,max</sub> + t<sub>setup</sub>).
- Sequence detector for a pattern of length L (overlapping): Mealy L states, Moore L + 1 states (minimum).

### Numbers
- n-bit 2's complement: −2<sup>n−1</sup> … 2<sup>n−1</sup> − 1 (8-bit −128 … 127); 1's / sign-magnitude: −127 … 127 (two zeros).
- −x in 2's complement = invert all bits and add 1 = invert all bits left of the rightmost 1.
- Overflow ⇔ C<sub>n</sub> ⊕ C<sub>n−1</sub> = 1 ⇔ both operands have the same sign and the result's sign differs.
- Hamming: p check bits for m data bits need 2<sup>p</sup> ≥ m + p + 1; distance d detects d − 1, corrects ⌊(d − 1)/2⌋.
- IEEE single: max ≈ (2 − 2<sup>−23</sup>) × 2<sup>127</sup> ≈ 3.4 × 10<sup>38</sup>; min normal 2<sup>−126</sup> ≈ 1.18 × 10<sup>−38</sup>; min denormal 2<sup>−149</sup>;
  ε = 2<sup>−23</sup>. Double: max ≈ 1.8 × 10<sup>308</sup>, min normal 2<sup>−1022</sup>, min denormal 2<sup>−1074</sup>, ε = 2<sup>−52</sup>.
- 0x3F800000 = 1.0f, 0xBF800000 = −1.0f, 0x40000000 = 2.0f, 0x7F800000 = +∞, 0x7FC00000 = quiet NaN.

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs` (markers + gate symbols), `.app` wrapper and the five script tags from
  `01-boolean-algebra.html`. Scripts in order: `assets/dl-core.js`, `assets/dl-bool.js`, `assets/dl-comb.js`, `assets/dl-seq.js`,
  `assets/dl-num.js`. Stylesheet: `assets/dl.css` only (it @imports the per-module sheets).
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/dl-core.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (same as the DM / DB notes): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula` (`.f-name`, `.f-expr`,
  `.f-where`), `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `table.tbl.tt` truth tables, `figure.diagram`, `.widget`,
  `.q.mcq[data-answer]` (MSQ: `data-answer="A,C"`, tag `.q-tag.msq`), `.q.nat[data-answer]` (range `"2.9,3.1"`), `details.solution`,
  `.radar`, `.quick-rev`, `ol.steps`, `.chip`, `.yes` / `.no` table marks, `pre code`, `.fx`, `.ov` (overbar), `.bits` (monospace bit
  string with optional `<i class="s">` sign / `<i class="e">` exponent / `<i class="m">` mantissa colouring).
- SVG: classes `box c1…c6 plain`, `txt small|tiny|mono|muted|bold|c1…c6`, `mid`, `end`, `ln c1…c6 dash thin thick`, markers
  `url(#arr)`, `url(#arr-c1…c6)`, `wire` (circuit wire), `wire hi` (logic-1 highlight), `dot` (junction), `gate` (the class on gate
  symbols), `wave` (timing-diagram trace), `kcell` / `kgrp c1…c6` (K-map cell / group). No hard-coded colours.

### Shared core helpers (dl-core.js)

Same as dm-core.js: `DL.register(cls, fn)`, `DL.util` ($, $$, el, esc, fmt, nums, toks, srcText, shell, field, select, table, widgetSrc,
editor, uerr), `DL.treeSVG`, `DL.graphSVG` (layered DAG drawer, used for circuits and state diagrams), `DL.stepper`, `DL.expr`.
Each module sets `DL.eng.<name>` (pure functions, used by Node tests) and `DL.validate[cls] = function (text, attrs) → [errors]`
(used by `tools/check_widgets.js`). Every widget host may carry `data-title` and `data-src="id"` (body read from
`<script type="text/plain" class="dl-data" id="id">`).

### Engine widgets — text formats

All widgets are `<div class="NAME" …>TEXT</div>`; lines starting with `//` are comments. Widget text is editable in the page
(textarea + Run) unless `data-static="1"`.

Boolean expression syntax (all modules): variables are a letter optionally followed by digits (`A`, `x1`, `Q0`); juxtaposition is AND
(`AB'C` = A·B′·C); `'` (or `′`) postfix complement, `~ ! ¬` prefix complement; `.` `*` `·` `&` AND; `+` `|` OR; `^` `⊕` XOR; `⊙` XNOR;
`↑` NAND; `↓` NOR; lowercase words `and or not xor xnor nand nor` between spaces; constants `0` `1`; parentheses. Precedence:
complement > AND > XOR/XNOR > OR > NAND/NOR (use parentheses with NAND/NOR). A function may also be given as `Σm(1,3,5) + d(2,7)`,
`ΠM(0,4) · D(…)`, `m(1,3,5)`, or a truth vector `tv 01101001` (row 0 first).

**dl-bool.js** (`DL.eng.bool`)
1. **Truth table / function analyser** `<div class="tt-calc" data-vars="A B C" data-show="table canon equiv dual post">` body: one
   expression per line (`F = …` or `name: …`). Output: truth table in ascending binary order, Σm / ΠM, canonical SOP / POS, minimal
   SOP / POS, for 2+ expressions the equivalence matrix, `dual` the dual and complement, `post` Post's class membership.
2. **K-map** `<div class="kmap" data-vars="A B C D" data-form="sop|pos|both" data-show="groups pis epis all hazard">` body:
   `Σm(…) + d(…)` / `ΠM(…)` / an expression / `tv …`. Output: the K-map (2–5 variables) with Gray-coded headers, cell numbers, groups of
   the first minimal cover drawn as coloured loops (wrap-around split), list of prime implicants (with the cells they cover, essential
   marked), every minimal cover, counts; cells are clickable (0 → 1 → X → 0) and the solution recomputes. `data-static="1"` disables
   clicking. `hazard` lists static-1 hazards of the minimal SOP and the consensus terms that remove them.
3. **Tabular method** `<div class="qm-sim" data-vars="A B C D">` body: `Σm(…) + d(…)`. Output: grouping table, each combination
   column with check marks and dash patterns, the PI list, the PI chart with essential PIs, reductions (row / column dominance),
   Petrick's expression when a cyclic core remains, all minimal covers.

**dl-comb.js** (`DL.eng.comb`)
4. **Circuit** `<div class="circuit" data-show="table expr draw delay wave">` body: netlist lines `name = GATE(in1, in2, …)` with GATE in
   NOT BUF AND OR NAND NOR XOR XNOR, `MUX(sel…; d0, d1, …)` (select lines first, first select = MSB), `DEC(en; a1, a0)` as
   multi-output `y0..y3 = DEC(a1, a0)`, or `name = <expression>`; `inputs: A B C` (optional, else inferred), `outputs: F G`, `delay
   NAND = 2` / per-gate `n1 = NAND(A, B) @3`; waveform stimulus `wave: A=0011 B=0101 step 10`. Output: drawn circuit (layered),
   truth table of outputs, output expressions (canonical + minimal), gate count by type, logic depth, critical path with delay, and an
   event-driven timing diagram showing glitches.
5. **MUX implementation** `<div class="mux-impl" data-vars="A B C D" data-sel="A B C">` body: function. Output: implementation table
   (rows x′, x for each residue variable value), data input for each line (0, 1, x, x′, or an expression when more than one variable
   remains), a MUX drawing, and a check by simulation. Also `data-mode="decoder"`: decoder + OR implementation.
6. **Adder simulator** `<div class="adder-sim" data-mode="ripple|cla|bcd|sub" data-bits="4">` body: `A = 1011, B = 0110, cin = 0` (decimal
   allowed). Output: bit-level table (A<sub>i</sub>, B<sub>i</sub>, C<sub>i</sub>, S<sub>i</sub>, G<sub>i</sub>, P<sub>i</sub>), carry timing
   (when each carry and sum bit settles under the gate-delay model given by `data-delay="xor=1 and=1 or=1"`), result, overflow, BCD
   correction.

**dl-seq.js** (`DL.eng.seq`)
7. **Flip-flop waveform** `<div class="ff-wave" data-type="D|T|JK|SR|Dlatch|SRlatch" data-edge="pos|neg" data-q0="0">` body: input
   waveforms per clock period / time unit, e.g. `clk: 0101010101`, `D: 0011100110` (one character per half-period) and optional
   `clr: …`, `pre: …`. Output: timing diagram SVG with Q (and Q′), with the sampling edges marked.
8. **Flip-flop conversion** `<div class="ff-convert" data-from="JK" data-to="T">` (no body). Output: combined table (target inputs,
   Q, Q⁺, required source inputs), K-maps and minimal equations for the source inputs, circuit sketch.
9. **Sequential circuit** `<div class="seq-sim" data-show="eq table diagram run" data-start="00" data-steps="12">` body:
   `ff A: D = A'B + X` / `ff B: JK J = A, K = 1` / `ff C: T = A B` / `ff Q1: T = 1 clk = Q0 neg` (ripple: clocked by another FF's
   falling edge) / `clear when Q2 Q0` (asynchronous clear) / `input X` / `out Z = A B X`. Output: state equations, state table, state
   diagram, run trace from the start state (input sequence `data-in="0110"`), number of distinct states in the cycle, unused states
   and where they go (self-starting / lock-out), Mealy / Moore.
10. **State minimisation** `<div class="fsm-min" data-show="partition chart">` body: state table lines `A: B/0 C/1` (next state / output
    for input 0, 1, …) or Moore `A [0]: B C`. Output: partition refinement P<sub>0</sub>, P<sub>1</sub>, …, implication chart, equivalent states, reduced
    table and diagram.
11. **Sequence detector** `<div class="seq-detect" data-pattern="1011" data-type="mealy|moore" data-overlap="1">` (no body) → state diagram,
    state table, number of states, run on an input string (`data-in`).
12. **Counter design** `<div class="counter-design" data-ff="T|D|JK|SR">` body: `seq: 0 2 5 6` (repeat) with optional `bits: 3`. Output:
    state table, excitation table, K-maps, minimal equations per FF input, unused-state behaviour (self-starting?) and the state diagram.
13. **Shift register** `<div class="shift-sim" data-mode="siso|sipo|ring|johnson|lfsr" data-bits="4">` body: `init: 1000`, `in: 1011`,
    `taps: 4 3`. Output: state table per clock, period, decoded outputs.

**dl-num.js** (`DL.eng.num`)
14. **Base converter** `<div class="base-conv">` body lines: `(101.101)2 -> 10`, `(3A.F)16 -> 8`, `255.8125 -> 2`, or the unknown-radix
    solver `find r: (121)r = (144)8` / `(224)r = (13)r ^ 2` (any equation in literals `(digits)r` / `(digits)b`). Output: result with
    the step table (division / multiplication / grouping), repeating fractions shown with a bar after `data-digits` digits.
15. **Code converter** `<div class="code-conv" data-show="bcd ex3 gray 2421 parity hamming">` body: decimal numbers / binary strings per
    line, or `hamming 1011` (encode), `hamming? 1011010` (check / correct). Output: table of codes, Gray steps, Hamming positions
    and syndrome.
16. **Signed calculator** `<div class="signed-calc" data-bits="8">` body: values or bit patterns per line (`-37`, `0b11011011`,
    `0xA5`), or operations `45 + 100`, `-75 - 60`, `sext 1011 8`. Output: unsigned / sign-magnitude / 1's / 2's / excess-2<sup>n−1</sup>
    interpretation table, ranges, and for operations the column addition with carries, result, flags C V N Z and overflow verdict
    in each representation.
17. **Booth** `<div class="booth-sim" data-bits="5">` body: `M = 13, Q = -6`. Output: step table (A, Q, Q<sub>−1</sub>, action), recoded
    multiplier, number of additions / subtractions, product.
18. **Fixed point** `<div class="fixed-calc" data-format="Q4.4" data-signed="1">` body: decimal values / bit patterns. Output: encoding
    with truncation and rounding, error, range, resolution.
19. **IEEE 754** `<div class="ieee-calc" data-format="single|double|half|custom" data-e="6" data-f="9" data-bias="31">` body: decimals
    (`-13.625`, `0.1`, `1e-40`), hex (`0x3F800000`), bit strings, or `extremes`. Output: sign / exponent / fraction fields coloured,
    step-by-step encoding (normalise, bias, round to nearest even with G R S bits), category, exact decoded value, neighbours and ULP;
    `extremes` gives the table of largest / smallest normal / smallest denormal / epsilon.
20. **FP arithmetic** `<div class="fp-arith" data-format="single">` body: `1.5 + 0.375`, `6.5 * -0.75`. Output: align / add / normalise /
    round (or multiply) steps with bit strings and the exact error.

**dl-core.js**
21. **Drill** `<div class="drill" data-options="A|B" data-title="…"><div class="drill-item" data-a="A" data-why="…">…</div>…</div>`.

## Tools

- `node tools/engine_test.js` — runs every `tools/test_*.js` (textbook values) through `tools/load.js`.
- `python tools/check_page.py <pages>` — tags, ids, skeleton, sections, question answers, widget bodies.
- `node tools/check_widgets.js <pages>` — runs every engine widget's text through `DL.validate`.
- `tools/gallery-bool.html`, `gallery-comb.html`, `gallery-seq.html`, `gallery-num.html` — one instance of every widget per module.
  Preview config "dl-notes" (port 8774, serves `digital-logic/` as the root) in `.claude/launch.json`.
- `python tools/assemble.py NN "Title" src/NN-body.html NN-file.html` — wraps a body fragment with head, svg defs, sidebar / toc and the
  five scripts. Optional `src/NN-head.html` (extra `<style>`) and `src/NN-tail.html` (page script after the engine) are picked up
  automatically; chapter 13 uses both for the mock test. `python tools/assemble_hub.py` builds `index.html` from `src/hub-body.html`.
- Edit `src/*.html`, never the assembled pages, then re-run the assembler.
- SVG subscripts: use `<tspan dy="4" font-size="9">i</tspan><tspan dy="-4">…</tspan>`; `baseline-shift` renders wrongly in Chrome.
- Widgets inside `.grid-2/.grid-3` are stacked to one column by CSS (`:has(> .widget)`); `.widget`'s `margin: auto` would otherwise
  size a grid item to its content and overflow the page.

## Engine notes (APIs and limits)

- `DL.eng.bool.minimize(n, ones, dcs, "sop"|"pos")` → `{ useful (PIs covering a 1), epis, covers, best, cost [terms, literals] }`.
  Exact covers by Petrick with BigInt bitsets (capped at 6000 products, then greedy). K-maps draw 2–5 variables.
- `DL.eng.comb`: ripple timing with unit delays gives P/G at t = 1 and carries at 3, 5, 7, 9; CLA carries at t = 3, sums at 4.
- `DL.eng.seq`: at most 8 flip-flops; detector patterns at most 12 bits; ff-wave samples the input from the unit before the edge.
- `DL.eng.num`: exact rationals (BigInt). Signed patterns need a `0b` / `0x` prefix. Qm.n counts the sign in m. `fpArith` and
  `fpEncode` take a format object from `fmt("single")` or `fmt({E, F, bias})`; `fixedEncode` takes `parseDecimal(...)`.
- Mock test (ch 13) saves to localStorage key `dl-mock-v1`; progress ticks use `dl-done-v1`; theme `dl-theme`.
