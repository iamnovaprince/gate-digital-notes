# GATE CSE — Operating System Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file records
how the notes were planned, what each chapter must contain, the single source of truth for facts and
conventions that several chapters repeat, and the shared page/engine contract.

Official syllabus (GATE CSE 2026, Section 8, Operating System):
> System calls, processes, threads, inter-process communication, concurrency and synchronization.
> Deadlock. CPU and I/O scheduling. Memory management and virtual memory. File systems.

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| System calls (+ the OS basics every question assumes: dual mode, interrupts, traps, privileged instructions, kernel structures, fork/exec/wait) | `01-system-calls.html` |
| processes, threads | `02-processes-threads.html` |
| CPU scheduling | `03-cpu-scheduling.html` |
| concurrency and synchronization (critical section, software / hardware solutions, semaphores, mutex, monitors) | `04-synchronization.html` |
| inter-process communication, concurrency (classic problems, IPC mechanisms, interleavings, precedence graphs, fork–join, cobegin) | `05-classic-problems-ipc.html` |
| Deadlock | `06-deadlock.html` |
| Memory management (contiguous allocation, paging, TLB, multilevel / inverted / hashed page tables, segmentation) | `07-memory-management.html` |
| virtual memory (demand paging, page replacement, frame allocation, thrashing, working set) | `08-virtual-memory.html` |
| File systems (files, directories, allocation methods, inode arithmetic, free-space management, disk layout) | `09-file-systems.html` |
| I/O scheduling (I/O hardware, polling / interrupts / DMA, disk structure and timing, disk scheduling, RAID, buffering) | `10-io-disk-scheduling.html` |
| Revision: master tables, formula sheet, traps, timed mock test | `11-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file: chapter map, checklists, master facts | done |
| 1. Design system + engine | `assets/os.css`, `assets/os.js` (scheduler, page replacement, Banker's, disk scheduler, allocator, address calculator, inode calculator, EMAT calculator, interleaving explorer, drill), `tools/check_page.py` | done |
| 2. Exemplar chapter | `01-system-calls.html`: the quality bar | done |
| 3. Processes + scheduling | `02`, `03` | done |
| 4. Synchronization + IPC | `04`, `05` | done |
| 5. Deadlock + memory | `06`, `07` | done |
| 6. Virtual memory + file systems | `08`, `09` | done |
| 7. I/O + revision + hub | `10`, `11`, `index.html` | done |
| 8. QA | checker on all pages, no console errors, every widget renders, light/dark check, numbers cross-checked against the master facts and the engine | done |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → SVG diagram → table → worked example → trap.
4. **Interactive widget(s)**: at least one engine widget per chapter, placed where the concept is taught.
5. **Worked GATE-style problems** (`<section id="worked">`): 8–12 problems, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set** (`<section id="practice">`): 12–20 click-to-check questions with hidden solutions.
7. **Traps** callout list and **Quick revision** (`.quick-rev`, 15–25 one-liners for the night before).

## Content rules

- Accuracy over volume. Standard references: Silberschatz–Galvin–Gagne (OSC, "Galvin"), Tanenbaum (MOS), Stallings.
  Where books differ (C-SCAN return seek, TLB time on a miss, semaphore value going negative, RR arrival-vs-preempted order)
  say so and state the convention GATE answer keys use (listed under "Conventions" below).
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every numerical worked example is re-computed with the engine widget or by hand twice; the number in the text must equal
  the widget's output for the same input.
- Code is C-like pseudo-code inside `<pre><code>`; keep it short, line-numbered in prose when the question refers to lines.
- Every chapter ends with traps: the mistakes that cost marks.
- Diagrams are inline SVG using the theme classes (no hard-coded colours) so they work in light and dark mode.

## Per-chapter checklists

### 01 · OS basics & system calls
What an OS is (resource manager, extended machine), goals; batch, multiprogramming (degree, CPU utilisation 1 − pⁿ),
multitasking / time-sharing, multiprocessing (SMP / AMP), real-time (hard / soft), distributed; computer-system operation:
interrupts (vector, ISR, masking, priorities, nested), traps / exceptions (synchronous) vs interrupts (asynchronous),
polling vs interrupt; dual mode (mode bit), privileged instructions (I/O, set timer, disable interrupts, load base/limit,
modify page table / PSW / mode bit, halt; NOT privileged: read clock, trap / syscall instruction, read status, arithmetic) —
classification table; timer; memory protection (base + limit); system call mechanism step by step (user program → library
wrapper → trap with number → mode switch → dispatch table → handler → return-from-trap); parameter passing (registers,
block in memory, stack); categories (process control, file, device, information, communication, protection) with UNIX
and Windows examples; system programs; APIs vs system calls; mode switch vs context switch cost; kernel structures
(monolithic, layered, microkernel, modular / LKM, hybrid, exokernel one line); boot sequence (BIOS/UEFI, bootloader);
`fork()` (return values, copy-on-write, address-space copy), `exec` family, `wait` / `waitpid`, `exit`, zombie and orphan,
`getpid`/`getppid`; fork counting: n sequential forks → 2ⁿ processes, 2ⁿ − 1 created; fork inside loops, fork in
conditions (`fork() && fork() || fork()` style with short-circuit), printf counts with / without `\n` buffering (one trap line);
fork tree SVG. Widget: fork-tree explorer (sequential forks / loop) + classification drill (privileged or not).

### 02 · Processes & threads
Process vs program; memory layout (text, data, bss, heap, stack); PCB contents; process states (new, ready, running,
waiting, terminated) and 7-state model with suspend-ready / suspend-blocked; transitions and which are impossible
(waiting → running, ready → waiting); schedulers (long-term = degree of multiprogramming, short-term = CPU, medium-term =
swapping); I/O-bound vs CPU-bound mix; dispatcher and dispatch latency; context switch (what is saved, overhead, why
it is pure overhead); process creation tree, cooperating vs independent processes; threads: what is shared (code, data,
heap, open files, signals, address space) vs private (PC, registers, stack, thread id, state); benefits; user-level vs
kernel-level threads (table: who schedules, blocking syscall, switch cost, multiprocessor use); multithreading models
(many-to-one, one-to-one, many-to-many, two-level); thread libraries (Pthreads `pthread_create` / `join`); fork in a
multithreaded program; thread cancellation (async / deferred); thread pools; hyper-threading one line; process vs thread
comparison table; GATE patterns: which items a thread shares, state-transition questions, number of processes in each
state, counting created threads.

### 03 · CPU scheduling
CPU–I/O burst cycle; preemptive vs non-preemptive (when decisions happen: 4 points); criteria (utilisation, throughput,
TAT, WT, RT, deadline) and formulas; FCFS (convoy effect), SJF (optimal avg WT, needs burst prediction), exponential
averaging τₙ₊₁ = α tₙ + (1 − α) τₙ with worked numbers, SRTF, priority (static / dynamic, starvation, aging, lower number
= higher priority convention stated per question), RR (quantum effects: large → FCFS, small → overhead; RT bound
(n − 1)q; context-switch overhead and utilisation), HRRN (ratio = (W + S) / S, non-preemptive, no starvation), LJF / LRTF,
multilevel queue, multilevel feedback queue (worked MLFQ), lottery / fair-share (one line), multiprocessor scheduling
(processor affinity, load balancing — one paragraph), real-time: rate-monotonic and EDF (utilisation bound n(2^{1/n} − 1),
EDF ≤ 1) as beyond-core one-liners; CPU idle time when processes arrive late; I/O-interleaved processes (CPU, I/O, CPU
bursts) worked example; starvation table per algorithm; tie-breaking conventions. ≥ 6 worked Gantt-chart problems.
Widget: scheduling simulator (all algorithms, Gantt, per-process table, averages) placed early and reused.

### 04 · Synchronization
Race condition (counter++ as three instructions, interleaving that loses an update), critical-section problem and the
three requirements (mutual exclusion, progress, bounded waiting) + no assumption on speed; entry/exit sections;
software solutions: lock variable (fails ME), strict alternation / turn (fails progress), flag array (can deadlock /
fails progress), Peterson (all three, proof sketch), Dekker (one paragraph), Bakery for n processes (idea);
hardware: disabling interrupts (uniprocessor only), Test-and-Set, Swap / XCHG, Compare-and-Swap, bounded-waiting TSL
algorithm; busy waiting / spinlocks and when they are good (multiprocessor, short CS) and priority inversion (and
priority inheritance); semaphores: wait/signal (P/V) definitions (busy-wait and blocking with queue; value negative =
number of blocked processes in the blocking version), binary vs counting, mutex locks vs binary semaphores, ordering
with semaphores (S = 0 to force A before B), final-value arithmetic (initial − #P + #V), deadlock and starvation from
wrong order; monitors (condition variables, wait/signal, signal-and-wait vs signal-and-continue), condition variable vs
semaphore difference (signal is lost if no one waits); GATE patterns: "which requirement is violated", min/max value of a
shared variable, number of processes that can be in the CS. Widget: interleaving explorer (shared variable outcomes).

### 05 · Classic problems, concurrency & IPC
Bounded buffer producer–consumer with semaphores (empty, full, mutex) and what goes wrong if wait order is swapped;
readers–writers (first: readers priority, writer starvation; second: writers priority; code with readcount), dining
philosophers (deadlock, solutions: at most n − 1 at table, asymmetric pick-up, both-or-none, monitor solution),
sleeping barber, cigarette smokers (one paragraph); precedence graphs, `parbegin/parend` (cobegin/coend) and
`fork / join` (join count) translations; concurrency condition (Bernstein's conditions: R(Si) ∩ W(Sj), W ∩ R, W ∩ W = ∅);
counting interleavings (n!/(a!b!…)); possible final values of shared variables with multiple processes (min / max value
patterns, e.g. x++ executed by n processes k times each); IPC: shared memory vs message passing (direct / indirect,
mailbox, synchronous / asynchronous, blocking send/receive, buffering zero / bounded / unbounded capacity), pipes
(ordinary / named, `pipe()` with fork, unidirectional), message queues, signals, sockets, RPC (one line each).
Widget: interleaving explorer with semaphores (deadlock and outcome sets), precedence-graph examples.

### 06 · Deadlock
System model (request, use, release); four necessary conditions (Coffman); resource-allocation graph (request / assignment
edges, single vs multiple instance: cycle ⇔ deadlock vs cycle necessary only), wait-for graph; handling: prevention
(attack each condition, with cost), avoidance (safe / unsafe / deadlock regions, safe sequence, resource-allocation-graph
algorithm with claim edges for single instance, Banker's algorithm: Need = Max − Allocation, safety algorithm O(m·n²),
resource-request algorithm), detection (algorithm with Request matrix, how often to run), recovery (process termination,
resource preemption, victim selection, rollback, starvation), ignorance (ostrich); classic counting formulas (see master
facts); livelock and starvation vs deadlock; GATE patterns: "is the state safe", "can request be granted", "minimum
resources to avoid deadlock", "max processes", which condition a scheme breaks. ≥ 4 Banker's problems.
Widget: Banker's / detection simulator.

### 07 · Memory management
Address binding (compile, load, execution time), logical vs physical address, MMU, relocation register; dynamic loading,
dynamic linking, overlays (one line), swapping (swap time arithmetic); contiguous allocation: fixed partitions (internal
fragmentation) and variable partitions (external fragmentation), first / best / worst / next fit (worked examples,
which fails), compaction, 50-percent rule (one-third of memory unusable), buddy system (one example); paging: page,
frame, page offset, address translation diagram, page table, PTE fields (frame number, valid, protection, dirty,
referenced, cache-disable), page-table size arithmetic, internal fragmentation (half page on average), optimal page size
√(2se); TLB: EMAT formulas with and without TLB, hit ratio, multiple levels; multilevel (hierarchical) paging: number of
levels so each table fits in a page, outer page-table size, address split; hashed page tables; inverted page table (one
entry per frame, search cost, size); segmentation (segment table base / limit, trap on offset ≥ limit), segmentation
with paging, comparison table paging vs segmentation. ≥ 10 numerical worked problems.
Widgets: address / page-table calculator, EMAT calculator, contiguous allocator.

### 08 · Virtual memory
Demand paging, lazy swapper / pager, valid–invalid bit, page-fault handling steps (trap, check, find frame, disk read,
update table, restart), pure demand paging, locality; EAT with page faults (dirty page doubles service time),
copy-on-write; page replacement: FIFO, optimal, LRU (counter and stack implementations), LRU approximations
(reference bit, additional-reference-bits, second chance / clock, enhanced second chance with (R, M) classes), LFU, MFU,
MRU, page buffering; Belady's anomaly (FIFO example 1,2,3,4,1,2,5,1,2,3,4,5 → 9 vs 10), stack algorithms and the
inclusion property; frame allocation (minimum per process from the instruction set, equal, proportional, priority;
global vs local replacement); thrashing (cause, graph of utilisation vs degree of multiprogramming), working-set model
(window Δ, WSS, D = Σ WSSᵢ), page-fault frequency; program structure effects (row-major array traversal page-fault
counts); memory-mapped files, kernel memory (buddy, slab) one line; page-fault counting questions with given frames.
≥ 8 page-replacement problems. Widget: page-replacement simulator (all algorithms, compare, Belady check).

### 09 · File systems
File concept, attributes, operations, open-file table (per-process and system-wide), file types, access methods
(sequential, direct, indexed); directory structures (single-level, two-level, tree, acyclic graph with links — hard vs
soft link, general graph and garbage collection); mounting; protection (access lists, owner/group/others rwx bits,
octal arithmetic); file-system layout (boot block, superblock, inode table, data blocks), VFS one line; allocation
methods: contiguous (external fragmentation, extents), linked (pointer overhead, sequential only), FAT (table size
arithmetic), indexed (index block, linked scheme, multilevel index, combined scheme / UNIX inode); inode max-file-size
and number-of-disk-accesses arithmetic (≥ 4 worked); free-space management (bit vector size, linked list, grouping,
counting); directory implementation (linear list, hash table); consistency, journaling / log-structured (one paragraph).
Widget: inode max-file-size calculator, allocation-method comparison.

### 10 · I/O systems & disk scheduling
I/O hardware (ports, controller, device driver, bus), I/O methods: programmed I/O / polling, interrupt-driven, DMA
(burst / cycle stealing / transparent) with CPU-time percentage arithmetic; application I/O interface (block / character,
blocking / non-blocking / asynchronous); kernel I/O subsystem: I/O scheduling, buffering (single, double, circular),
caching, spooling, device reservation; disk structure (platters, surfaces, tracks, sectors, cylinders, CHS → LBA),
capacity, seek time, rotational latency (average = half rotation), transfer time, access time formulas (≥ 5 worked);
disk scheduling: FCFS, SSTF (starvation), SCAN (elevator), C-SCAN, LOOK, C-LOOK with total head movement (≥ 6 worked);
convention on C-SCAN/C-LOOK return movement; disk formatting, boot block, bad blocks (one line); RAID 0–6 comparison
table (redundancy, capacity, tolerance); stable storage one line. Widget: disk-scheduling simulator with seek chart;
DMA / interrupt overhead calculator through worked examples.

### 11 · Exam toolkit
Master formula sheet (all chapters), master comparison tables (scheduling, page replacement, allocation, disk scheduling,
synchronization solutions, deadlock strategies), privileged-instruction list, top traps, the night-before list, timed
mock test (30 questions, MCQ / MSQ / NAT, GATE marking with negative marks for MCQ, localStorage key `os-mock-v1`).

## Conventions (state them in the chapter where they matter)

- **Times**: CT = completion, TAT = CT − AT, WT = TAT − BT (pure CPU processes), RT = first-run − AT.
- **Ties** in scheduling: earlier arrival first, then lower process index. **Priority**: the question says whether a lower
  number is higher priority; the engine default is "lower number = higher priority".
- **Round robin**: if a new process arrives at the same instant a quantum expires, the new arrival enters the ready queue
  *before* the preempted process (Galvin / most GATE keys). A process that finishes before the quantum ends releases the CPU at once.
- **Context switch**: zero unless stated; when stated, charged between two different processes (and at the start if the question says so).
- **TLB miss**: EMAT = h(t + m) + (1 − h)(t + (k + 1)m) for k-level paging with serial TLB lookup, where t = TLB time and m = memory
  time. If the question says TLB time is negligible or "parallel lookup", drop t on the miss path accordingly.
- **Page fault EAT** = (1 − p)·EMAT + p·(fault service time); dirty victim → service time includes the write-back.
- **Semaphores**: blocking implementation — `wait` decrements then blocks if the value is negative; so a negative value −k
  means k blocked processes. Busy-waiting definition — `wait` loops while S ≤ 0 then decrements; value never negative.
- **Disk**: C-SCAN / C-LOOK — total head movement in GATE keys normally *includes* the return sweep; always state both numbers
  when a question is ambiguous. SCAN goes to the last cylinder (0 or max) before reversing; LOOK reverses at the last request.
- **Units**: 1 KB = 2¹⁰ B in memory / file-system arithmetic; disk rotation speeds in RPM → ms per rotation = 60000 / RPM.

## Master facts (single source of truth — chapters must agree with these)

### Scheduling

| Algorithm | Preemptive? | Starvation? | Notes |
|---|---|---|---|
| FCFS | No | No | Convoy effect; simplest; RR with q → ∞ |
| SJF | No | Yes | Optimal avg WT among non-preemptive (all arrive together) |
| SRTF | Yes | Yes | Optimal avg WT overall; needs burst prediction |
| Priority | Either | Yes | Aging fixes starvation |
| RR | Yes | No | RT ≤ (n − 1)q; small q → overhead |
| HRRN | No | No | Ratio (W + S) / S favours short jobs and ages long ones |
| LJF / LRTF | No / Yes | Yes | Worst avg WT; appears as "trick" algorithm |
| MLQ | Either | Yes | Fixed queues, no movement between queues |
| MLFQ | Yes | Possible (fix by aging / priority boost) | Processes move between queues |

- Exponential averaging: τₙ₊₁ = α·tₙ + (1 − α)·τₙ.
- CPU utilisation with n processes each waiting for I/O a fraction p of the time: 1 − pⁿ.
- RR with quantum q, switch time s (bursts ≥ q): utilisation = q / (q + s).

### Deadlock formulas

- n processes, one resource type, process i needs at most mᵢ units: deadlock impossible iff R ≥ Σ(mᵢ − 1) + 1.
- Same max k for all n processes: R ≥ n(k − 1) + 1; maximum deadlock-free n for R units: ⌊(R − 1)/(k − 1)⌋.
- Single-instance resources: cycle in RAG ⇔ deadlock. Multi-instance: cycle is necessary, not sufficient; knot-free ⇒ no deadlock.
- Banker's safety: O(m·n²) for n processes, m resource types. Detection algorithm uses Request (current) instead of Need.

### Memory

- #pages = 2^(VA bits) / page size; #frames = 2^(PA bits) / page size; page-table size = #pages × PTE size.
- Levels needed = ⌈(VA bits − offset bits) / log₂(page size / PTE size)⌉ (each inner table must fit in a page).
- Inverted page table entries = #frames.
- Optimal page size p* = √(2·s·e) (s = average process size, e = PTE size).
- Internal fragmentation (paging) ≈ half a page per process on average; 50-percent rule: N allocated blocks → 0.5N lost to external fragmentation.
- EMAT (no TLB, k-level) = (k + 1)m. With TLB: see Conventions.
- Belady's anomaly: FIFO (and clock / second chance, random) can show it. OPT and LRU are stack algorithms and cannot.
- FIFO on 1,2,3,4,1,2,5,1,2,3,4,5: 3 frames → 9 faults, 4 frames → 10 faults.
- Thrashing when D = Σ WSSᵢ > total frames.

### File systems / disk

- Max file size (UNIX-style inode, D direct pointers, one single, one double, one triple indirect, block B bytes, pointer p
  bytes, k = B/p): (D + k + k² + k³)·B, but also capped by 2^(pointer bits)·B (addressable blocks).
- Bit-vector size = number of blocks bits. FAT size = number of blocks × entry size.
- Disk capacity = surfaces × tracks/surface × sectors/track × bytes/sector.
- Access time = seek + rotational latency (avg ½ rotation) + transfer (bytes / transfer rate, or sectors/track fraction × rotation).
- DMA cycle stealing / interrupt overhead: CPU fraction = (overhead per transfer × transfers per second).

### System calls / processes

- n sequential `fork()` → 2ⁿ processes, 2ⁿ − 1 children created.
- `fork()` returns 0 in child, child's PID (> 0) in parent, −1 on failure.
- Threads share code, data, heap, open files, signal handlers; each has its own PC, registers, stack, thread id.
- Privileged: I/O instructions, set timer, disable / enable interrupts, load base / limit / page-table base, change mode bit,
  halt, clear memory, modify the interrupt vector, TLB flush. Not privileged: read clock, trap / syscall, read PSW (most ISAs),
  normal arithmetic / loads / stores in user memory.

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the script tag from `01-system-calls.html`.
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/os.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components: `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula` (`.f-name`, `.f-expr`, `.f-where`),
  `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `figure.diagram`, `.widget`, `.q.mcq[data-answer]`
  (MSQ: `data-answer="A,C"`, tag `.q-tag.msq`), `.q.nat[data-answer]` (range `"2.9,3.1"` or `data-tol`), `details.solution`,
  `.radar`, `.quick-rev`, `ol.steps`, `.chip`, `.yes` / `.no` table marks, `.gantt-static` (see below), `pre code`.
- SVG: classes `box c1…c6`, `txt small|tiny|mono|muted|bold|c1…c6`, `mid`, `end`, `ln c1…c6 dash thin thick`, markers
  `url(#arr)`, `url(#arr-c1…c6)`. No hard-coded colours.

### Engine widgets (assets/os.js) — text formats

All widgets are `<div class="NAME" …>TEXT</div>`. Lines starting with `//` are comments.

1. **Scheduler** `<div class="sched-sim" data-algo="rr" data-q="2" data-cs="0">`
   one process per line: `P1 0 5 [prio]` (name, arrival, burst, optional priority).
   Algorithms: `fcfs sjf srtf rr prio prio-p hrrn ljf lrtf`. `data-lock` hides the algorithm selector.
   `data-prio="low|high"` (default low = smaller number is higher priority).
2. **Page replacement** `<div class="page-sim" data-refs="7 0 1 2 0 3" data-frames="3" data-algo="fifo">` (no body text).
   Algorithms: `fifo lru opt clock lfu mru`.
3. **Banker's** `<div class="banker-sim" data-mode="avoid|detect">`
   `avail 3 3 2` · `P0 alloc 0 1 0 max 7 5 3` (avoid) or `P0 alloc 0 1 0 req 0 0 0` (detect) · optional `request P1 1 0 2`.
4. **Disk** `<div class="disk-sim" data-head="53" data-max="199" data-dir="up" data-algo="scan" data-refs="98 183 37 …">`.
   Algorithms: `fcfs sstf scan cscan look clook`.
5. **Allocator** `<div class="alloc-sim" data-holes="100 500 200 300 600" data-reqs="212 417 112 426" data-algo="first">`.
   Algorithms: `first next best worst`.
6. **Address calculator** `<div class="addr-calc" data-va="32" data-pa="30" data-page="4K" data-pte="4">` (no body).
7. **EMAT calculator** `<div class="emat-calc" data-m="100" data-t="20" data-h="0.8" data-levels="1" data-p="0" data-pf="8ms">`.
8. **Inode calculator** `<div class="inode-calc" data-block="4K" data-ptr="4" data-direct="12" data-single="1" data-double="1" data-triple="1">`.
9. **Interleaving explorer** `<div class="inter-sim" data-show="x">`
   `init x=0 s=1` then one process per line `P1: r1 = x; r1 = r1 + 1; x = r1` (statements separated by `;`).
   Statements: `v = expr` (expr: integers, variables, + − *, parentheses), `wait(s)`, `signal(s)`, `P(s)`, `V(s)`.
   Each statement is atomic. Output: number of complete schedules, deadlocked schedules, distribution of final values.
10. **Fork tree** `<div class="fork-sim" data-n="3">` sequential forks tree with counts (slider 1–5).
11. **Drill** `<div class="drill" data-options="A|B" data-title="…"><div class="drill-item" data-a="A" data-why="…">…</div>…</div>`.
12. **Static Gantt** `<div class="gantt-static" data-g="P1:0-3 P2:3-7 idle:7-8 P1:8-10"></div>` renders a Gantt bar without a simulator.
