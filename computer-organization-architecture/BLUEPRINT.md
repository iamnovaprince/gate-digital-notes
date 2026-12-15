# GATE CSE — Computer Organization & Architecture Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file records how the
notes were planned, what each chapter must contain, the conventions and master facts that several chapters repeat,
and the shared page/engine contract.

Official syllabus (GATE CSE 2026, Section 3, Computer Organization and Architecture):
> Instruction set and addressing modes. Design of arithmetic and logic unit (ALU). Design of control unit – hardwired
> and microprogrammed. Memory interfacing and hierarchy: performance, cache memory mapping. I/O interface (interrupt
> and DMA). Instruction pipelining, pipeline hazards.

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| (foundation every question assumes) functional units, buses, registers, instruction cycle, byte/word addressing, endianness, CPU performance equation, Amdahl's law | `01-basics-performance.html` |
| Instruction set (instruction types, formats, 0/1/2/3-address, stack machines, RISC/CISC, expanding opcodes, flags, subroutine call/return) | `02-instruction-set.html` |
| addressing modes | `03-addressing-modes.html` |
| Design of ALU (number representation, overflow, adders: ripple / carry-lookahead / carry-save, ALU slice, shifters, multiplication incl. Booth, division) | `04-alu-integer-arithmetic.html` |
| Design of ALU, floating-point part (fixed point, IEEE 754, FP add / multiply, rounding) | `05-floating-point.html` |
| Design of control unit – hardwired (datapath, bus organisations, micro-operations, control sequences, hardwired CU) | `06-datapath-hardwired.html` |
| Design of control unit – microprogrammed (control memory, sequencing, horizontal / vertical, nanoprogramming) | `07-microprogrammed-control.html` |
| Memory interfacing and hierarchy: performance (RAM/ROM, chips, interfacing, decoding, interleaving, hierarchy timing) | `08-memory-interfacing.html` |
| cache memory mapping (direct / associative / set-associative, address split, tag store, replacement, miss classes) | `09-cache-mapping.html` |
| memory hierarchy performance (AMAT, multilevel caches, write policies, miss penalty, array traversal misses) | `10-cache-performance.html` |
| I/O interface (interrupt and DMA) | `11-io-interrupts-dma.html` |
| Instruction pipelining | `12-pipelining.html` |
| pipeline hazards | `13-pipeline-hazards.html` |
| Revision: formula sheet, master tables, traps, timed mock test | `14-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file: chapter map, checklists, conventions, master facts | done |
| 1. Design system + engine | `assets/coa.css`, `assets/coa.js`, `tools/engine_test.js`, `tools/check_page.py`, `tools/widget-gallery.html` | done |
| 2. Exemplar chapter | `01-basics-performance.html`: the quality bar | done |
| 3. Remaining chapters | `02`–`13` (parallel, two chapters per writer) | done |
| 4. Revision + hub | `14-exam-toolkit.html`, `index.html` | done |
| 5. QA | checker on all pages, engine tests, no console errors, every widget renders, light/dark check | done |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → SVG diagram → table → worked example → trap.
4. **Interactive widget(s)**: at least one engine widget per chapter, placed where the concept is taught.
5. **Worked GATE-style problems** (`<section id="worked">`): 10–14 problems, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set** (`<section id="practice">`): 15–20 click-to-check questions with hidden solutions.
7. **Traps** callout list and **Quick revision** (`<section id="revision">` with `.quick-rev`, 15–25 one-liners).

## Content rules

- Accuracy over volume. Standard references: Hamacher–Vranesic–Zaky (Computer Organization, "Hamacher"), Patterson–Hennessy
  (COD), Morris Mano (Computer System Architecture), Stallings, Hennessy–Patterson (CA:AQA). Where books differ, say so and state
  the convention GATE answer keys use (listed under "Conventions").
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every numerical worked example is re-computed by hand twice, and with the engine widget when one exists; the number in the
  text must equal the widget's output for the same input.
- Code/assembly in `<pre><code>`; RTL in `<code>` (e.g. `MAR ← PC`).
- Every chapter ends with traps: the mistakes that cost marks.
- Diagrams are inline SVG using the theme classes (no hard-coded colours) so they work in light and dark mode.

## Per-chapter checklists

### 01 · Basics & performance
Functional units (input, output, memory, ALU, control), stored-program / von Neumann architecture and the von Neumann
bottleneck, Harvard and modified Harvard; buses (address, data, control), address-bus width → addressable locations
(2ᵏ), data-bus width → word transferred per cycle; registers: PC, IR, MAR, MDR (MBR), AC, general-purpose, SP, PSW / flags,
index / base registers — who is visible to the programmer; instruction cycle (fetch: MAR ← PC, MDR ← M[MAR], IR ← MDR,
PC ← PC + 1; decode; operand fetch / indirect cycle; execute; interrupt check) with SVG state diagram; memory
organisation: byte- vs word-addressable (how many address bits, number of words), endianness (big / little, store
0x12345678 at address 100 → byte table), alignment; CPU performance: clock period / frequency, CPI, IPC, CPU time =
IC × CPI × T, average (weighted) CPI from an instruction mix, MIPS = f / (CPI × 10⁶), MIPS pitfalls, MFLOPS, speed-up and
"X is n times faster", Amdahl's law (overall speed-up = 1 / ((1 − f) + f / s), limit 1/(1 − f)), Gustafson one line,
benchmarks one line; worked comparisons of two machines (different clock and CPI), compiler changes IC & CPI. Widget:
performance calculator (instruction mix → CPI, time, MIPS; Amdahl).

### 02 · Instruction set architecture
What an ISA is; instruction types (data transfer, arithmetic, logical, shift and rotate: logical / arithmetic / circular /
through carry, control transfer: jump, conditional branch, call/return, skip; I/O; program control: halt, NOP, interrupt
enable/disable); condition flags Z, N (S), C, V, P, AC — how each is set (e.g. after 8-bit add of 0x7F + 0x01, after
compare), branches based on flags (signed vs unsigned comparisons); instruction formats: 3-, 2-, 1-, 0-address machines
with the program for X = (A + B) × (C − D) in each (count instructions and memory references), accumulator, stack
(postfix evaluation, push/pop), register–memory, load–store; instruction length arithmetic (opcode bits = ⌈log₂ #ops⌉,
register field = ⌈log₂ #regs⌉, memory-address field); expanding opcode technique (worked counts: 2-address, 1-address,
0-address leftovers — at least 5 problems including "maximum number of 0-address instructions"); fixed vs variable
length; RISC vs CISC (table); subroutines: call/return with stack (SP pre-decrement / post-increment conventions), link
register, nested and recursive calls, parameter passing, stack frames; program-flow tracing questions (loop counters,
how many times a loop body executes, final register value). Widget: expanding-opcode calculator; drill RISC vs CISC.

### 03 · Addressing modes
Effective address (EA) definition; modes with EA formula, number of memory references to get the operand, typical use:
implied, immediate, register, register indirect, direct (absolute), indirect (memory indirect), displacement family:
relative (PC-relative; PC already incremented!), base-register, indexed (+ scaled index), base + index (+ offset),
auto-increment (post), auto-decrement (pre), stack; SVG for each mode; Mano's classic table (instruction at 200–201,
address field 500, R1 = 400, XR = 100 → EA and AC for every mode) fully worked; which mode suits what: constants,
pointers, arrays (index), records / structures (base + offset), locals on stack, relocation (base), position-independent
code (PC-relative), loops over arrays (auto-increment); mapping C constructs to modes (PYQ pattern: `a[i]`, `*p`,
`x = 5`, `p++`, `s.f`); instruction size / memory-reference counting with modes; sequence-of-instructions tracing
(final register/memory values); branch target computation with PC-relative (signed offset, word vs byte offsets).
Widget: addressing-mode explorer (`.mode-sim`).

### 04 · ALU & integer arithmetic
Unsigned, sign–magnitude, 1's complement, 2's complement (ranges for n bits, two zeros), sign extension, converting;
overflow (signed: carry into MSB ≠ carry out of MSB; same-sign operands, different-sign result) vs carry (unsigned);
flags after arithmetic; half adder, full adder (sum = a⊕b⊕c, carry = ab + c(a⊕b)), ripple-carry adder delay (carry chain),
adder–subtractor with XOR gates and Cin = 1, carry-lookahead: gᵢ = aᵢbᵢ, pᵢ = aᵢ⊕bᵢ (or aᵢ + bᵢ), c₁…c₄ expanded,
delay in gate levels, block CLA (group G, P), two-level CLA for 16 / 64 bits, carry-select and carry-save adders (CSA tree for
adding many numbers), comparator; ALU design: 1-bit slice with function-select mux (AND, OR, add, sub, SLT), 4-bit ALU
(74181 one line), shifter / barrel shifter (log₂n stages of muxes); multiplication: pencil-and-paper, sequential shift-add
hardware (A, Q, M, count) with step table, signed multiplication via Booth (recoding table, step table, number of
additions/subtractions, best / worst case bit patterns, 0101… worst), bit-pair (radix-4) recoding, array multiplier
gate count/delay; division: restoring and non-restoring with step tables, number of steps; BCD addition (+6 correction)
one block. Widgets: integer representation converter (`.int-calc`), Booth / restoring / non-restoring stepper (`.arith-sim`).

### 05 · Fixed & floating point
Fixed-point fractions (Qm.n), range and precision; floating-point idea (sign, exponent, significand), normalisation,
hidden bit, biased exponent, IEEE 754 single (1/8/23, bias 127) and double (1/11/52, bias 1023), special values table
(±0, ±∞, NaN, denormals with exponent 1 − bias and no hidden 1), largest / smallest normal and denormal values, number of
representable values, gap (ULP) between consecutive floats; decimal ↔ IEEE (≥ 6 worked, both directions, hex form);
non-IEEE custom formats from questions (given bits and bias, excess-k, base-16 exponent formats); FP addition (align
smaller exponent, add, normalise, round), multiplication (add exponents − bias, multiply significands), rounding modes
(nearest-even, toward 0, ±∞), guard / round / sticky bits one paragraph, FP is not associative (example), precision loss;
comparing floats as integers (sign-magnitude ordering). Widget: IEEE 754 converter (`.ieee-calc`).

### 06 · Datapath & hardwired control
CPU organisations (single accumulator, general-register, stack); internal datapath: single-bus organisation (Hamacher:
PC, MAR, MDR, Y, Z, TEMP, ALU, register file) with SVG; register transfers and control signals (Rin / Rout, MARin,
MDRin/out, Read, Write, WMFC, Yin, Zin, Zout, Add, Select4, End); control sequences for fetch, `Add R1, (R3)`,
unconditional branch, conditional branch, memory-indirect operand (step-by-step tables); counting control steps;
two-bus and three-bus organisations (fewer steps); micro-operations (register transfer, arithmetic, logic, shift) and RTL
notation; hardwired control unit: step counter, step decoder, instruction decoder, encoder producing signals as sum
of products (e.g. Zin = T1 + T6·ADD + T4·BR + …, End = T7·ADD + T5·BR + …), clock period / number of states; single-cycle
vs multi-cycle datapath (MIPS: why single-cycle clock = slowest instruction; multi-cycle CPI from mix); hardwired design
as an FSM; comparison hardwired vs microprogrammed (preview). Widget: drill on micro-operations / control sequences.

### 07 · Microprogrammed control
Wilkes' idea; control memory (CM), control word, microinstruction, microprogram, μPC (CMAR), μIR (CDR), sequencer;
microprogram for fetch + a few instructions; next-address generation: increment, branch (conditional on flags), mapping
from opcode (e.g. 0xxxx00 mapping), return from subroutine; microinstruction format: control field, condition (branch
select) field, next-address field; horizontal (one bit per signal, wide, parallel, fast) vs vertical (encoded fields,
narrow, needs decoders, slower) vs mixed; field sizing: n mutually exclusive signals → ⌈log₂(n + 1)⌉ bits (with the
"none" code) — state when questions use ⌈log₂ n⌉; control-memory size = words × width; next-address field = log₂(CM words);
nanoprogramming (two-level: micro + nano memory, size saving computation); hardwired vs microprogrammed table (speed,
flexibility, cost, RISC/CISC usage); ≥ 6 numeric problems. Widget: control-word / control-memory calculator (`.ucw-calc`).

### 08 · Memory organisation, interfacing & hierarchy
Characteristics (capacity, unit of transfer, access method: sequential / direct / random / associative; access time,
cycle time, transfer rate / bandwidth); RAM: SRAM (6T flip-flop, fast, no refresh) vs DRAM (1T1C, refresh, denser) table,
DRAM refresh arithmetic (rows × refresh time, % time spent refreshing), RAS/CAS multiplexed address lines (address
pins halved), SDRAM / DDR one line each; ROM, PROM, EPROM, EEPROM, flash table; memory chip organisation (N × w, address
lines = log₂ N, data lines w, internal 2-D array rows × columns); building memory from chips: number of chips =
(total words / chip words) × (word width / chip width), width (word) expansion vs depth (capacity) expansion, decoder size,
which address lines go to chips vs decoder, memory map (address ranges for each chip in hex), full vs partial decoding
(aliasing / foldback), ≥ 4 worked interfacing problems with SVG; memory interleaving: high-order vs low-order (module
= address mod m), bandwidth gain, effective access time for a block; memory hierarchy pyramid (registers → cache →
main → SSD/disk → tape), locality (temporal, spatial), inclusion, hit ratio; hierarchy performance: average access time
(hierarchical vs simultaneous access, two- and three-level), average cost per bit, efficiency (t₁ / tₐ), ≥ 5 worked;
secondary storage quick math (disk access time = seek + ½ rotation + transfer). Widgets: memory-chip calculator
(`.mem-chip`), AMAT calculator (`.amat-calc`).

### 09 · Cache memory: mapping
Cache basics: block (line), frame, tag, valid bit, hit / miss, hit ratio; mapping functions with SVGs: direct (line =
block mod #lines; address = tag | line | offset), fully associative (tag | offset), k-way set-associative (set = block mod
#sets; tag | set | offset); direct = 1-way, fully = n-way; address-split arithmetic (≥ 8 worked incl. word-addressable
and non-power-of-two traps), tag directory / tag memory size = #lines × (tag + valid + dirty + replacement bits),
hardware: comparators (k comparators of tag width for k-way; #lines comparators for fully associative), k-to-1 muxes,
hit latency of tag comparison + mux (PYQ with gate delays); which blocks map to the same set; finding the cache line of
a given hex address; replacement policies (LRU, FIFO, random, LFU, optimal / Belady for caches, pseudo-LRU one line),
LRU bits per set; simulation of block sequences on direct, 2-way, fully associative caches (≥ 5 worked: number of misses,
final contents); 3 Cs (compulsory, capacity, conflict) with how each is counted; effect of associativity / block size /
cache size on miss rate (and the block-size U-curve). Widgets: cache address calculator (`.cache-calc`), cache simulator
(`.cache-sim`).

### 10 · Cache performance & write policies
AMAT = hit time + miss rate × miss penalty; hierarchical vs simultaneous formulas (state both); multi-level caches:
local vs global miss rate, AMAT = h₁ + m₁(h₂ + m₂ × Mem), L2 global miss rate; memory stall cycles per instruction
(instruction + data accesses, memory references per instruction), effective CPI = CPI_base + stalls, speed-up from a
better cache; miss penalty computation for a block (B words, one word per bus cycle, latency + transfer; wider bus;
interleaved memory), early restart / critical word first one paragraph; write policies: write-through (with / without write
buffer) vs write-back (dirty bit, write-back on eviction, fraction of dirty victims), write-allocate vs no-write-allocate
(usual pairs), average access time with writes (GATE formula patterns, ≥ 4 worked), memory traffic comparison;
array-traversal miss counting (row-major vs column-major loops, element size, block size, cache size, direct-mapped
conflicts between two arrays, ≥ 5 worked); cache-friendly code (loop interchange, blocking one line); cache coherence
(write-invalidate vs write-update, MSI/MESI one paragraph), virtual vs physical caches & TLB interplay one paragraph.
Widgets: AMAT calculator (`.amat-calc`), loop-miss simulator (`.loop-miss`).

### 11 · I/O interface: interrupts & DMA
I/O module/interface functions; ports: data, status, control registers; isolated (I/O-mapped, IN/OUT, separate address
space, IORD/IOWR) vs memory-mapped I/O (table); I/O buses, synchronous vs asynchronous transfer (strobe, two-wire
handshaking) one SVG; modes of transfer: programmed I/O (busy-wait polling loop), interrupt-driven, DMA — comparison
table; polling overhead arithmetic (% CPU for polling a device at rate r with c cycles per poll); interrupts: hardware /
software / exceptions, interrupt request, acknowledge, when the CPU checks (end of instruction cycle), what is saved,
ISR, return; vectored vs non-vectored; priority: software polling, daisy chain (serial, position = priority), parallel
priority with priority encoder and mask register; nested interrupts, enabling / disabling, interrupt latency; interrupt
overhead arithmetic; DMA: controller registers (address, word count, control), BR/BG handshake, burst mode, cycle
stealing, transparent (interleaved) mode with timelines; DMA arithmetic (time to transfer a block, % CPU time blocked,
max data rate, preparation + completion interrupt cost) ≥ 5 worked; I/O channels / processors (selector, multiplexer, block
multiplexer); bus arbitration (daisy chain, polling, independent requests; centralised vs distributed) one table.
Widget: I/O overhead calculator (`.io-calc`).

### 12 · Instruction pipelining
Pipelining idea and analogy; k-stage pipeline: space-time diagram (SVG), time for n instructions = (k + n − 1) cycles,
speed-up S = nk / (k + n − 1) → k, efficiency = S / k, throughput = n / time; non-uniform stages: cycle time = max stage
delay + latch (buffer) delay, non-pipelined time = Σ stage delays (convention!), ≥ 6 numeric problems incl. "which split
gives the best throughput", deeper pipelines and diminishing returns; ideal CPI = 1; CPI with stalls → speed-up =
depth / (1 + stalls per instruction) when stage times are equal; general speed-up = (CPI_np × T_np) / (CPI_p × T_p);
classic 5-stage RISC pipeline (IF ID EX MEM WB) with datapath SVG and what each stage does per instruction type;
pipeline registers (IF/ID …); latency of one instruction increases with pipelining; superscalar, superpipelining, VLIW
one paragraph each; arithmetic pipelines (FP adder stages) one paragraph; reservation tables, forbidden latencies,
collision vector, MAL (non-linear pipelines — older syllabus, compact section). Widgets: pipeline performance calculator
(`.pipe-calc`), pipeline timing simulator (`.pipe-sim`) introduced without hazards.

### 13 · Pipeline hazards
Structural hazards (single memory port, unpipelined units; fixes); data dependences RAW / WAR / WAW with code
identification (≥ 2 PYQ-style), which ones are hazards in an in-order 5-stage pipeline; stall cycles without forwarding
(split-cycle register file: write in first half, read in second half), forwarding / bypassing paths (EX/MEM → EX,
MEM/WB → EX), load-use hazard (1 stall), store data forwarding; stall counting for code sequences ≥ 6 (with and
without forwarding, multi-cycle EX stages like MUL = 3 cycles); instruction scheduling / reordering to remove stalls;
register renaming removes WAR / WAW; control hazards: branch penalty = stages before resolution, stall / flush,
predict-not-taken, predict-taken, delayed branch with delay-slot filling (from before, target, fall-through),
static prediction (BTFN), dynamic 1-bit and 2-bit predictors (state diagram SVG and loop example: mispredictions),
branch target buffer; CPI = 1 + Σ(frequency × penalty) formulas (≥ 5 worked); exceptions & precise interrupts one
paragraph; out-of-order / scoreboarding / Tomasulo one paragraph. Widget: pipeline hazard simulator (`.pipe-sim`).

### 14 · Exam toolkit
Master formula sheet (all chapters), master comparison tables, top traps, the night-before list, timed mock test
(30 questions, MCQ / MSQ / NAT, GATE marking with negative marks for MCQ, localStorage key `coa-mock-v1`).

## Conventions (state them in the chapter where they matter)

- **Units**: 1 K = 2¹⁰, 1 M = 2²⁰, 1 G = 2³⁰ for memory sizes; frequencies are decimal (1 GHz = 10⁹ Hz → 1 ns).
- **Memory** is byte-addressable unless a question says word-addressable.
- **Pipeline time**: k stages, n instructions, no stalls → (k + n − 1) cycles. Cycle time = max(stage delays) + latch delay.
  Non-pipelined execution time per instruction = Σ(stage delays) with **no** latch delay, unless the question says otherwise.
- **Register file** in hazard questions: written in the first half of a cycle and read in the second half (so WB and ID of a
  dependent instruction can share a cycle). If the question says otherwise, the reader needs WB + 1.
- **Forwarding**: ALU result is usable by the next instruction's EX in the next cycle (no stall); a load's value is ready after MEM,
  so load followed by a dependent ALU instruction costs 1 stall even with forwarding.
- **Branch penalty**: with stall-until-resolve, a branch resolved at the end of stage j (1-based) costs j − 1 stall cycles.
- **AMAT**: hierarchical (default in Hamacher / most GATE keys): T = h₁t₁ + (1 − h₁)(t₁ + t₂) = t₁ + (1 − h₁)t₂;
  simultaneous (parallel lookup): T = h₁t₁ + (1 − h₁)t₂. When the miss penalty includes loading the block, use the question's
  stated miss penalty. Always state which model is used.
- **Tag directory**: #lines × (tag bits + valid + dirty (write-back only) + replacement bits) — count only the bits the question names.
- **Control-word fields**: a group of n mutually exclusive signals needs ⌈log₂(n + 1)⌉ bits when "no signal active" must be
  encodable (default), ⌈log₂ n⌉ when the question says one of them is always active.
- **Booth**: examine (Q₀, Q₋₁): 10 → A ← A − M; 01 → A ← A + M; 00 / 11 → nothing; then arithmetic shift right of A,Q,Q₋₁.
- **Interrupts** are recognised at the end of the current instruction cycle (page faults / exceptions are the exception: mid-instruction).
- **CLA gate levels**: g, p in 1 level; each carry in 2 further levels (AND–OR); sum needs one XOR level after the carry.

## Master facts (single source of truth — chapters must agree with these)

### Performance
- CPU time = IC × CPI × T = IC × CPI / f. MIPS = f / (CPI × 10⁶) = IC / (time × 10⁶).
- Weighted CPI = Σ (fraction_i × CPI_i).
- Amdahl: S = 1 / ((1 − f) + f / s); S_max = 1 / (1 − f).

### Representation and arithmetic
- n-bit ranges: unsigned 0 … 2ⁿ − 1; sign-magnitude and 1's complement −(2ⁿ⁻¹ − 1) … 2ⁿ⁻¹ − 1 (two zeros);
  2's complement −2ⁿ⁻¹ … 2ⁿ⁻¹ − 1.
- Signed overflow ⇔ c_n ⊕ c_{n−1} = 1 ⇔ both operands same sign and result sign differs.
- Ripple-carry adder: carry delay grows linearly (n full-adder carry delays); CLA: carries in constant levels (3 gate delays
  for all carries incl. g/p, 4 for sums).
- Booth worst case: alternating bits 0101…01 (or 1010…) → one add/subtract every step; best case runs of identical bits.
- IEEE 754 single: value = (−1)ˢ × 1.f × 2^(E − 127), 1 ≤ E ≤ 254; E = 0: denormal (−1)ˢ × 0.f × 2^(−126); E = 255: ∞ / NaN.
  Largest single ≈ (2 − 2⁻²³) × 2¹²⁷ ≈ 3.4 × 10³⁸; smallest normal 2⁻¹²⁶; smallest denormal 2⁻¹⁴⁹.
- IEEE 754 double: 1/11/52, bias 1023, denormal exponent −1022.

### Control unit
- Horizontal width = number of control signals (+ next-address + condition bits). Vertical width = Σ⌈log₂(nᵢ + 1)⌉ (+ …).
- Next-address field bits = log₂(control-memory words).
- Hardwired: faster, inflexible, used in RISC; microprogrammed: flexible, slower, easy to add instructions, used in CISC.

### Memory and cache
- Address bits for a 2ⁿ-byte byte-addressable memory: n. Chips needed = (M_words / C_words) × (M_width / C_width).
- Direct mapped: line = (block number) mod (#lines). Set-associative: set = (block number) mod (#sets), #sets = #lines / k.
- Offset bits = log₂(block size), index (line/set) bits = log₂(#lines or #sets), tag = address bits − index − offset.
- Fully associative: no index bits; tag = address − offset; comparators = #lines.
- k-way set-associative: k comparators (each of tag width) and a k-to-1 multiplexer (per data bit / word).
- Two-level AMAT (hierarchical): t₁ + m₁(t₂ + m₂ t_mem) with local miss rates m₁, m₂; global L2 miss rate = m₁ m₂.
- Low-order interleaving: module = address mod m; consecutive words in different modules.
- DRAM refresh overhead = (rows × time per row refresh) / refresh interval.

### I/O
- Polling overhead fraction = (polls per second × cycles per poll) / clock rate.
- Interrupt overhead fraction = (interrupts per second × cycles per interrupt) / clock rate.
- DMA cycle stealing: CPU loses one bus cycle per word; burst: CPU blocked for the whole block transfer.
- Daisy chain: priority by position (closest to CPU highest), starvation possible for far devices.

### Pipelines
- Time(n) = (k + n − 1)·τ; S = nk / (k + n − 1); S → k as n → ∞; efficiency = S / k; throughput = n / ((k + n − 1)τ).
- With stalls (equal stages, no overhead): S = k / (1 + stall cycles per instruction).
- 5-stage MIPS with forwarding: only load-use costs a stall (1 cycle); without forwarding but with split register file,
  an adjacent RAW costs 2 stalls, distance-2 RAW costs 1, distance-3 none.
- Branch CPI: CPI = 1 + (branch fraction) × (taken fraction or misprediction rate) × penalty, per the prediction scheme.
- 2-bit predictor mispredicts once per loop exit (steady state) vs 1-bit twice per loop execution (exit and re-entry).

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the script tag from `01-basics-performance.html`.
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/coa.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (same as the OS notes): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula` (`.f-name`, `.f-expr`,
  `.f-where`), `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `figure.diagram`, `.widget`, `.q.mcq[data-answer]`
  (MSQ: `data-answer="A,C"`, tag `.q-tag.msq`), `.q.nat[data-answer]` (range `"2.9,3.1"` or `data-tol`), `details.solution`,
  `.radar`, `.quick-rev`, `ol.steps`, `.chip`, `.yes` / `.no` table marks, `pre code`, `.bits` (bit-field boxes, see below).
- SVG: classes `box c1…c6 plain`, `txt small|tiny|mono|muted|bold|c1…c6`, `mid`, `end`, `ln c1…c6 dash thin thick`, markers
  `url(#arr)`, `url(#arr-c1…c6)`. No hard-coded colours.
- Bit fields: `<div class="bitfield"><span class="bf c1" style="--w:5">Tag · 18</span><span class="bf c2" style="--w:3">Index · 10</span>…</div>`
  (`--w` is the relative width).

### Engine widgets (assets/coa.js) — text formats

All widgets are `<div class="NAME" …>TEXT</div>`. Lines starting with `//` are comments.

1. **Performance** `<div class="perf-calc" data-f="2GHz">` body lines `class fraction CPI`, e.g. `ALU 0.5 1`. Optional
   `data-ic="1e9"`, `data-amdahl="0.4 10"` (fraction enhanced, speed-up of that part).
2. **Expanding opcode** `<div class="opcode-calc" data-len="16">` body lines `name operandBits count` — `count` may be `max`
   for the last class, e.g. `2-address 12 15` · `1-address 6 max`.
3. **Addressing modes** `<div class="mode-sim">` body lines: `pc 200` (address of the instruction), `len 2` (words it occupies),
   `addr 500` (address field), `reg R1 400`, `xr 100`, `br 0`, `mem 399 450`, … Output: EA and operand for every mode.
4. **Integer converter** `<div class="int-calc" data-bits="8" data-value="-37">` (decimal in, all representations out; also accepts binary).
5. **Arithmetic stepper** `<div class="arith-sim" data-op="booth|shiftadd|restore|nonrestore" data-m="7" data-q="-3" data-bits="4">`
   (for division: `data-q` = dividend, `data-m` = divisor, unsigned).
6. **IEEE 754** `<div class="ieee-calc" data-value="-6.75" data-fmt="single|double|custom" data-e="8" data-f="23">` (decimal or 0x-hex).
7. **Control word** `<div class="ucw-calc" data-signals="…" data-words="1024" data-cond="4">` body lines: one group per line
   `ALU 12` (n mutually exclusive signals). Shows horizontal vs vertical widths, CM size; `data-none="no"` uses ⌈log₂ n⌉.
8. **Memory chips** `<div class="mem-chip" data-mem="64K x 16" data-chip="4K x 8">`.
9. **AMAT** `<div class="amat-calc" data-levels="L1 2 0.9; L2 10 0.95; MEM 100 1" data-mode="hier|sim">`.
10. **Cache address** `<div class="cache-calc" data-addr="32" data-size="64K" data-block="32" data-ways="4" data-extra="valid dirty">`
    (`data-ways="1"` direct, `"full"` fully associative; `data-word="4"` makes it word-addressable with 4-byte words).
11. **Cache simulator** `<div class="cache-sim" data-lines="8" data-ways="2" data-policy="lru|fifo" data-refs="0 4 8 0 …">`
    (block numbers; with `data-block="16"` the refs are byte addresses, hex allowed `0x1F`).
12. **Loop-miss simulator** `<div class="loop-miss" data-rows="64" data-cols="64" data-elem="4" data-order="row|col"
    data-cache="1K" data-block="16" data-ways="1">` (simulates `for i, for j: A[i][j]` (row) or `A[j][i]` (col) with row-major storage).
13. **I/O overhead** `<div class="io-calc" data-f="1GHz" data-rate="2MB" data-unit="4" data-poll="400" data-intr="500" data-dma="1000" data-block="4K">`.
14. **Pipeline calculator** `<div class="pipe-calc" data-stages="5 7 10 8 6" data-latch="1" data-n="100">`.
15. **Pipeline simulator** `<div class="pipe-sim" data-stages="IF ID EX MEM WB" data-fwd="on|off" data-split="on|off" data-branch="EX|none">`
    body: one instruction per line, destination first: `ADD R1, R2, R3` · `LW R4, 8(R1)` · `SW R4, 0(R2)` · `BEQ R1, R2, L` ·
    `MUL R5, R1, R4 @3` (`@k` = the use stage takes k cycles). Optional `data-read="ID"`, `data-use="EX"`, `data-mem="MEM"`,
    `data-wb="WB"` to rename stages for non-standard pipelines. Output: space-time table with stalls, cycle count, dependences.
16. **Drill** `<div class="drill" data-options="A|B" data-title="…"><div class="drill-item" data-a="A" data-why="…">…</div>…</div>`.
