# GATE CSE — Programming, Data Structures & Algorithms Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file records how the
notes were planned, what each chapter must contain, the conventions and master facts several chapters repeat, and the
shared page / engine contract.

Official syllabus (GATE CSE 2026):
> **Section 4 · Programming and Data Structures.** Programming in C. Recursion. Arrays, stacks, queues, linked lists,
> trees, binary search trees, binary heaps, graphs.
>
> **Section 5 · Algorithms.** Searching, sorting, hashing. Asymptotic worst case time and space complexity. Algorithm
> design techniques: greedy, dynamic programming and divide-and-conquer. Graph traversals, minimum spanning trees,
> shortest paths.

## Syllabus → chapter map

| Syllabus phrase | Chapter file | Group |
|---|---|---|
| Programming in C (types, operators, control flow, functions, storage classes, scope, preprocessor) | `01-c-basics.html` | Programming |
| Programming in C (pointers, arrays ↔ pointers, strings, structures, unions, dynamic memory, parameter passing) | `02-c-pointers.html` | Programming |
| Recursion | `03-recursion.html` | Programming |
| Arrays | `04-arrays.html` | Linear structures |
| Stacks | `05-stacks.html` | Linear structures |
| Queues | `06-queues.html` | Linear structures |
| Linked lists | `07-linked-lists.html` | Linear structures |
| Trees | `08-binary-trees.html` | Trees |
| Binary search trees (+ AVL, the balanced BST GATE asks) | `09-bst-avl.html` | Trees |
| Binary heaps | `10-heaps.html` | Trees |
| Graphs (representation, terminology, counting facts) | `11-graphs.html` | Graphs |
| Asymptotic worst case time and space complexity (+ recurrences) | `12-asymptotics.html` | Analysis |
| Searching (+ selection / min–max / order statistics) | `13-searching.html` | Searching & sorting |
| Sorting | `14-sorting.html` | Searching & sorting |
| Hashing | `15-hashing.html` | Searching & sorting |
| Divide-and-conquer | `16-divide-conquer.html` | Design techniques |
| Greedy | `17-greedy.html` | Design techniques |
| Dynamic programming | `18-dynamic-programming.html` | Design techniques |
| Graph traversals | `19-graph-traversals.html` | Graph algorithms |
| Minimum spanning trees | `20-mst.html` | Graph algorithms |
| Shortest paths | `21-shortest-paths.html` | Graph algorithms |
| Revision: master tables, formula sheet, traps, timed mock | `22-exam-toolkit.html` | Revision |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file | done |
| 1. Design system + engine | `assets/dsa.css`; `assets/dsa-core.js` (shell, questions, drill, tree drawer, stepper); `assets/dsa-ds.js` (data-structure widgets); `assets/dsa-graph.js` (graph algorithms); `assets/dsa-algo.js` (DP, greedy, Huffman, master theorem, growth plot, binary search); `tools/engine_test.js`; `tools/check_page.py` | done (169 engine tests pass) |
| 2. Exemplar chapter | `01-c-basics.html` (quality bar) | done |
| 3. Chapters 02–22 | written in parallel batches, each batch checked | done (2026-12-15) |
| 4. Hub + QA | `index.html`; checker on all pages; no console errors, every widget renders; light/dark; numbers cross-checked with the engine | done: 23 pages pass checker, 118 widgets render, 0 console errors, 715 answer keys match solutions |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: eyebrow (chapter number · group), title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → SVG diagram → table → code → worked example → trap.
4. **Interactive widget(s)**: at least one engine widget per chapter, placed where the concept is taught.
5. **Worked GATE-style problems** (`<section id="worked">`): 10–14 problems, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set** (`<section id="practice">`): 15–20 click-to-check questions with hidden solutions.
7. **Traps** callout list and **Quick revision** (`.quick-rev`, 15–25 one-liners for the night before).

Target size: 55–75 KB of HTML per chapter. Code-tracing chapters (01, 02, 03, 05, 07) lean on many small output questions.

## Content rules

- Accuracy over volume. References: Kernighan & Ritchie (C), CLRS (algorithms), Horowitz–Sahni (DS / algorithms),
  Weiss. Where books differ (height of a single node, quicksort partition scheme, heap build method, BST delete with
  successor vs predecessor, quadratic probing form) state the convention used and the alternative (see "Conventions").
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every numerical answer is computed twice: by hand and with the engine (widget or `node tools/engine_test.js`).
  The number in the text must equal the widget output for the same input.
- C code in `<pre><code>`; assume a 32-bit `int`, 8-bit `char`, 4-byte pointers unless the question states otherwise
  (and say so; also mention the 64-bit / 8-byte pointer case where it changes an answer).
- Undefined behaviour (`i = i++`, modifying a string literal, signed overflow, unsequenced side effects) is named as UB,
  never given a single "answer".
- Every chapter ends with traps and a night-before list.
- Diagrams are inline SVG with theme classes (no hard-coded colours) so they follow light / dark mode.

## Per-chapter checklists

### 01 · C basics
Program structure, compilation stages (preprocess → compile → assemble → link) one figure; tokens, identifiers, keywords;
data types and sizes (char, short, int, long, long long, float, double; signed / unsigned; `sizeof` is compile-time and
does not evaluate its operand, `sizeof` of expressions / literals: `sizeof('a')` = 4 in C), ranges (two's complement
−2ⁿ⁻¹ … 2ⁿ⁻¹ − 1), integer overflow (unsigned wraps mod 2ⁿ, signed overflow UB), char arithmetic and ASCII ('0' = 48,
'A' = 65, 'a' = 97); constants (integer suffixes, octal 0 prefix trap: 010 = 8, hex, char, string, float); type
conversion: integer promotion, usual arithmetic conversions (signed vs unsigned comparison trap: −1 > 1u is true),
explicit casts, truncation float → int toward zero; operators: arithmetic (/ and % with negatives: truncation toward
zero, sign of % follows dividend), relational, logical with short-circuit (side effects skipped), bitwise (&, |, ^, ~, <<,
>>; arithmetic vs logical right shift; x & (x − 1), x & −x tricks; counting set bits loop), assignment / compound,
increment / decrement (pre / post; sequence points; UB cases), conditional ?:, comma operator (value of the last
operand, lowest precedence: `x = (a, b)` vs `x = a, b`), sizeof, address / dereference; full precedence and
associativity table with the high-yield traps (`*p++`, `a & b == c`, `x = y = z`, `a < b < c`); control flow: if / else
dangling else, switch fall-through (no break), default position, loops (for / while / do-while; loop that runs zero
times; counting iterations; `for(;;)`; `break` / `continue`; nested loop output counts), goto (one line); functions:
declaration / definition / prototype, call by value only (pointer to emulate by reference), return types, recursion
pointer to chapter 03, variadic one line; scope (block, function, file, prototype) and lifetime; storage classes: auto,
register (no address), static (local static retains value, initialised once, zero by default; file-level static =
internal linkage), extern (declaration vs definition); global vs local shadowing; static vs dynamic scoping (GATE asks
"output under dynamic scoping" — worked examples with both); preprocessor: #define object / function-like macros and
the missing-parentheses trap (`SQ(x+1)`), `#` / `##` one line, conditional compilation, #include; `printf` /
`scanf` format specifiers, `printf` return value (number of characters), `%d` with char, `%c` with int, `%o %x %u`;
typical GATE output questions (≥ 15 across worked + practice). Widgets: `.bits-calc` (two's complement / unsigned /
shifts), `.drill` (precedence / output prediction), `.rec-sim` code mode for a static-variable function.

### 02 · Pointers, arrays, strings, structures
Pointer basics (declaration, &, *, NULL, void*, pointer size), pointer arithmetic (scaled by pointee size; difference of
pointers = elements; comparison), arrays and pointers (`a[i] ≡ *(a + i) ≡ i[a]`; array name decays except with sizeof, &,
string-literal initialiser; `&a` vs `a` vs `&a[0]` types and +1 behaviour), passing arrays to functions (size lost,
`sizeof` inside the function = pointer size), 2-D arrays (`int a[3][4]`: `a`, `*a`, `a[1]`, `*(a+1)+2`, `**a` values and
types; pointer to array `int (*p)[4]` vs array of pointers `int *p[4]`), reading complex declarations (right–left rule:
`int *(*f)(int)`, `int (*a[5])()`, `char **argv`), pointers to pointers, `const` with pointers (`const int *p`,
`int *const p`), function pointers (declaration, call, array of function pointers), strings (char array vs string
literal, `'\0'`, `strlen` vs `sizeof`, string functions `strcpy strcat strcmp`, modifying a literal is UB, printing
`p + k`, `*p++` on strings), classic string programs (reverse, palindrome, count), structures (declaration, member
access . and ->, nested, arrays of structures, pointers to structures, self-referential structure → linked list node,
structure padding and alignment: sizeof with padding worked ≥ 3 examples, `#pragma pack` one line), unions (size =
largest member rounded to alignment; type punning output), enums (values), typedef, bit-fields one line; dynamic memory
(malloc / calloc / realloc / free, memory layout: text, data, bss, heap, stack; dangling pointer, memory leak, double
free, uninitialised pointer); parameter passing (call by value, by pointer; swap that fails vs works; pointer passed by
value cannot be redirected — need `**`); call by reference / value-result / name as language concepts (GATE has asked
outputs under call-by-reference and call-by-name with worked examples). Widgets: `.arr-addr`, `.drill`.

### 03 · Recursion
Definition, base case, recursive case, how the call stack works (activation record: parameters, locals, return
address; stack frame figure), recursion depth and stack space = O(depth); tracing techniques (call tree, unwinding),
head vs tail recursion (printing before vs after the call → order reversal), tail-call elimination, recursion vs
iteration; classic programs with traces: factorial, Fibonacci (call count F: C(n) = C(n−1) + C(n−2) + 1 = 2F(n+1) − 1),
sum of digits, power (fast exponentiation, multiplications count), GCD (Euclid, number of steps, Lamé), Tower of Hanoi
(2ⁿ − 1 moves, move k), binary representation printing, reverse string / array, palindrome check, nested recursion
(Ackermann one line, McCarthy 91), mutual recursion (`even/odd`), recursion with static / global variables (GATE
favourite: value changes across calls), recursion printing patterns (counting how many times printf runs), recursion
on arrays (max, binary search), permutations / subsets (2ⁿ, n!), Catalan recursion (one line); counting calls and
return values via recurrences; complexity of recursive functions by recurrence (link to ch. 12); GATE patterns: "what
does f(x) return / print", "how many calls", "value of a static counter", "what does this function compute".
Widget: `.rec-sim` (several presets: fib calls, hanoi, static counter, mutual recursion, print-before / after).

### 04 · Arrays
1-D arrays (contiguous storage, address = base + (i − lb)·w, O(1) access), 2-D row-major and column-major address
formulas with arbitrary lower bounds, 3-D / n-D (general formula), worked address problems (≥ 6, include negative
lower bounds and column-major), arrays in C are row-major; special matrices and compact storage: lower / upper
triangular (row-wise and column-wise index formulas, n(n+1)/2 elements), strictly triangular, symmetric, tridiagonal
(3n − 2 elements, index formula), band, diagonal; sparse matrices (triplet / 3-tuple representation, transpose,
space comparison, linked representation one line); array operations and costs (insert / delete shifting, search,
merge two sorted arrays); dynamic arrays (doubling, amortised O(1) append — aggregate argument); classic array
problems GATE uses: prefix sums, two-pointer, max subarray (Kadane), majority element, finding duplicates, rotating,
reversing, missing number; string as char array. Widgets: `.arr-addr` (2-D and 3-D, row / column major).

### 05 · Stacks
ADT and LIFO operations (push, pop, peek, isEmpty, isFull), array implementation (top = −1 convention, overflow /
underflow), linked implementation; two stacks in one array (grow toward each other, overflow condition
top1 = top2 − 1); multiple stacks; applications: balanced parentheses, function calls, undo, backtracking, DFS;
expression notation: infix, prefix (Polish), postfix (reverse Polish), precedence and associativity (^ right-
associative), infix → postfix (operator stack algorithm, full trace table), infix → prefix (reverse method), postfix and
prefix evaluation (operand stack, operand order for − and /), maximum stack size during conversion / evaluation (GATE
asks), expression trees link; stack permutations: valid output sequences for push order 1..n, number = Catalan
Cₙ = (2n choose n)/(n+1), checking a sequence (forbidden 3-1-2 pattern), counting pushes / pops; recursion removal
with an explicit stack; stack using queues (two queues, cost of push / pop variants); min-stack; sequence-of-operations
output questions. Widgets: `.expr-sim` (in2post, in2pre, evalpost, evalpre), `.sq-sim` (stack, perm).

### 06 · Queues
ADT, FIFO operations, linear array queue (front / rear, wasted space), circular queue (rear = (rear + 1) mod n,
full / empty conditions: one empty slot convention vs count field; number of elements = (rear − front + n) mod n),
linked queue (insert at tail, delete at head, which pointer needed), deque (input-restricted / output-restricted,
which permutations are possible), priority queue (unsorted array / sorted array / linked list / heap costs table),
queue using two stacks (amortised O(1), cost of enqueue / dequeue, number of stack operations for k operations),
stack using two queues, applications (BFS, scheduling, buffers, level order), circular buffer producer–consumer link;
GATE patterns: conditions for full / empty, front / rear after operations, minimum stacks / operations to implement.
Widgets: `.sq-sim` (queue, cqueue, deque, pq-min / pq-max).

### 07 · Linked lists
Node structure in C (self-referential struct), singly linked list operations with code (traverse, insert at head / tail
/ after node / at position, delete head / node / by key, search, length, reverse iterative and recursive), complexity
table vs arrays; head pointer passed by value trap (`struct node **head`); doubly linked list (insert / delete with four
pointer updates, order matters), circular singly / doubly lists (insert at front of a circular list with only a tail
pointer is O(1)); header / sentinel nodes; classic problems: middle node (slow / fast), cycle detection (Floyd),
nth from end, merge two sorted lists, remove duplicates, intersection point, palindrome check, split, swap pairs;
GATE code-tracing (what does this function do to the list: reverse / rearrange / move last to front); complexity of
operations given a pointer (delete a given node in singly list O(n) unless copy-next trick; in doubly O(1)); XOR
list one line; polynomial representation; sparse matrix via lists one line; memory overhead. Widget: `.ll-sim`.

### 08 · Binary trees
Terminology (root, parent, child, sibling, leaf, internal, degree, level, depth, height — conventions), general trees
and k-ary trees (n = k·I + 1 for full k-ary; leaves L = (k − 1)I + 1), binary tree properties: max nodes at level i = 2ⁱ,
max nodes with height h = 2^{h+1} − 1, min height ⌈log₂(n+1)⌉ − 1, n₀ = n₂ + 1, null pointers = n + 1, edges n − 1;
types: full / strict, complete, perfect, degenerate / skewed, balanced; array representation (children at 2i+1, 2i+2
for 0-based; 2i, 2i+1 for 1-based; parent ⌊(i−1)/2⌋), linked representation; traversals: preorder, inorder,
postorder (recursive and iterative with stack), level order (queue), traversal outputs on given trees, reconstruction
from (pre, in), (post, in), (level, in); (pre, post) unique only for full binary trees; counting: number of unlabelled
binary trees with n nodes = Catalan Cₙ, labelled = n!·Cₙ, trees with a given preorder = Cₙ; expression trees (build
from postfix, traversals give the three notations); recursive tree functions (count nodes, leaves, height, mirror,
check identical, sum, max, diameter) with GATE-style code tracing; threaded binary trees (idea + inorder successor
in O(1)); general tree → binary tree (left-child right-sibling). Widgets: `.tree-build` (from traversals and from
array), `.drill`.

### 09 · Binary search trees & AVL
BST property, search / insert / delete (three cases; successor vs predecessor convention), min / max, inorder
successor / predecessor, inorder of a BST is sorted ⇒ given preorder (or postorder) of a BST the tree is unique
(rebuild), checking if a sequence can be the search path / a valid preorder, number of BSTs on n distinct keys = Cₙ,
number of insertion orders giving the same BST (worked count), height: best ⌊log₂ n⌋, worst n − 1, complexities
(avg O(log n), worst O(n)), range query / count keys in range, k-th smallest with sizes, BST from sorted array
(balanced), lowest common ancestor in a BST; AVL: balance factor, rotations LL / RR / LR / RL with figures, insertion
with rebalancing (worked sequences ≥ 3), deletion (may need rotations up to the root), min nodes N(h) = N(h−1) +
N(h−2) + 1 (1, 2, 4, 7, 12, 20, 33, 54 for h = 0 … 7), max height for n nodes ≈ 1.44 log₂ n, max nodes 2^{h+1} − 1;
red-black trees (properties, height ≤ 2 log₂(n+1), one paragraph), B-trees / B⁺-trees pointer to DBMS (one paragraph:
order, min / max keys); comparison table BST / AVL / RB / heap / hash. Widget: `.bst-sim` (bst and avl).

### 10 · Binary heaps
Complete binary tree + heap order (max / min), array representation and index arithmetic, height ⌊log₂ n⌋, leaves are
indices ⌊n/2⌋+1 … n (1-based), insert (sift-up, O(log n), number of swaps), delete-max / extract (last to root,
sift-down; 2 comparisons per level), build-heap: repeated insertion O(n log n) vs bottom-up heapify (Floyd) O(n) with
the Σ h/2ʰ argument, both on the same input give different heaps (worked), decrease / increase key, delete arbitrary
element, heap sort (in-place, not stable, Θ(n log n), passes), k-th largest / k smallest elements costs (O(n + k log n)),
merging heaps O(n), finding min in a max-heap (search the leaves: ⌈n/2⌉), where can the k-th largest be (levels),
checking whether an array is a heap, number of distinct heaps for n keys (recursive formula, values 1, 1, 2, 3, 8, 20, 80
for n = 1 … 7), d-ary heaps (children d·i + 1 … d·i + d (0-based), height log_d n, costs), min-max heap / binomial /
Fibonacci heaps costs table (one line each), priority-queue applications (Dijkstra, Prim, Huffman, scheduling).
Widget: `.heap-sim` (max / min, insert / Floyd, extract, heap-sort steps).

### 11 · Graphs
Definitions (vertex, edge, directed / undirected, weighted, simple, multigraph, loop, degree, in / out degree,
path, simple path, cycle, connected, strongly / weakly connected, component, tree, forest, DAG, complete, bipartite,
regular, subgraph, spanning subgraph); counting facts (handshake Σdeg = 2m, number of odd-degree vertices is even,
max edges n(n−1)/2 and n(n−1) directed, number of simple graphs 2^{n(n−1)/2}, tree has n − 1 edges, forest with k
components n − k edges, connected needs ≥ n − 1, a graph with more than (n−1)(n−2)/2 edges is connected, complete
graph Kₙ has n^{n−2} spanning trees (Cayley), Kₘ,ₙ edges m·n); representations: adjacency matrix (space Θ(n²), edge
test O(1)), adjacency list (Θ(n + m)), incidence matrix, edge list; time of common operations per representation table;
dense vs sparse choice; matrix powers count walks (A^k), transpose graph, complement; degree sequences (Havel–Hakimi
one example), Euler path / circuit conditions, Hamiltonian one line, planar (e ≤ 3v − 6) one line; graph questions
that mix with DS (e.g. adjacency-list memory, BFS / DFS cost per representation). Widget: `.graph-sim` repr mode.

### 12 · Asymptotic analysis & recurrences
Why asymptotics; RAM model; O, Ω, Θ, o, ω definitions with constants (prove n² + 3n = Θ(n²)), limit test, properties
(transitivity, reflexivity, symmetry of Θ, transpose symmetry), ordering of common functions (1 < log log n < log n
< (log n)^k < n^ε < n < n log n < n² < n³ < 2ⁿ < 3ⁿ < n! < nⁿ), tricky comparisons via logs (n^{log n} vs 2ⁿ, (log
n)! vs n^k, n^{1/log n} = 2, 2^{log n} = n, log(n!) = Θ(n log n), Stirling), sums (arithmetic, geometric, harmonic
Hₙ = Θ(log n), Σ k^p, Σ log k); loop analysis: nested loops with dependent bounds, i *= 2 loops (log n), i = i²
(log log n), j loops inside (n log n vs n), while loops, counting exact executions of a statement (≥ 8 examples);
best / worst / average case; amortised analysis (aggregate, accounting, potential — dynamic array, binary counter,
multipop stack); recurrences: substitution, recursion tree (with figure), master theorem (three cases + extended
with log^p factor, regularity condition, gaps where it does not apply), T(n) = T(√n) + 1 by substitution m = log n,
T(n) = T(n−1) + n, T(n) = 2T(n−1) + 1, T(n) = T(n/3) + T(2n/3) + n, Akra–Bazzi one line; space complexity (auxiliary
vs total, recursion stack). Widgets: `.master-calc`, `.growth-plot`, `.drill` (compare growth).

### 13 · Searching & selection
Linear search (comparisons: best 1, worst n, average (n+1)/2 successful; sentinel version), binary search (iterative and
recursive code, loop invariant, mid = lo + (hi − lo)/2 overflow note, comparisons ⌊log₂ n⌋ + 1 worst, decision
tree, average successful ≈ log₂ n − 1), variants: first / last occurrence, count of occurrences in O(log n), lower /
upper bound, search in a rotated sorted array, peak element, square root, search in a row-and-column sorted matrix
(O(m + n)); bugs in binary search code (GATE asks which version loops forever); ternary search one line; interpolation
search (O(log log n) average, O(n) worst), exponential / jump search (√n); search lower bound Ω(log n) in comparison
model; selection: min and max separately 2n − 2, simultaneously ⌈3n/2⌉ − 2, second largest n + ⌈log₂ n⌉ − 2
(tournament), k-th smallest via quickselect (avg O(n), worst O(n²)), median of medians O(n) (groups of 5), using
heaps O(n + k log n); searching in a BST / hash pointers. Widget: `.bsearch-sim` (classic, first, last, lower).

### 14 · Sorting
Terminology (in-place, stable, adaptive, online, internal / external, comparison-based); each algorithm with code,
trace, pass outputs, best / average / worst comparisons and swaps: bubble (with early exit: best n − 1 comparisons),
selection (n(n−1)/2 comparisons always, ≤ n − 1 swaps, not stable), insertion (shifts = inversions, best O(n), online,
good for nearly sorted, binary insertion sort comparisons), merge sort (top-down and bottom-up, recurrence, comparisons
in a merge m + n − 1 worst / min(m, n) best, Θ(n) extra space, stable), quick sort (Lomuto and Hoare partition,
pivot choices, worst case on sorted input with first / last pivot, best / average Θ(n log n), randomised, recursion
depth, tail recursion to get O(log n) stack, three-way partition for duplicates), heap sort, counting sort (stable,
Θ(n + k)), radix sort (LSD with stable digit sort, Θ(d(n + k))), bucket sort (uniform input, average Θ(n)), shell sort
(gap sequences, one example); comparison lower bound Ω(n log n) via decision tree (log₂ n! leaves argument; minimum
comparisons to sort 5 elements = 7); inversions (count via merge sort, relation to bubble / insertion swaps);
merging k sorted lists with a heap O(n log k); external sorting (k-way merge passes) one paragraph; master comparison
table (best / avg / worst / space / stable / in-place); GATE patterns: array after k passes, number of swaps /
comparisons, which sort for given constraints, worst case input for quicksort, recurrence of a modified quicksort
(pivot always splits 1:9 → still n log n), median as pivot. Widget: `.sort-sim` (all algorithms, step + pass table).

### 15 · Hashing
Direct-address tables, hash function properties (uniform, deterministic, fast), division method (choose prime m, avoid
powers of 2), multiplication method (A ≈ 0.618), mid-square / folding one line, universal hashing (one paragraph);
collision resolution: separate chaining (load factor α = n/m, unsuccessful search 1 + α, successful 1 + α/2 expected),
open addressing (linear probing: primary clustering; quadratic probing: secondary clustering and the need for prime m /
half-full table; double hashing: h₂ never 0, relatively prime to m), deletion in open addressing (tombstones),
expected probes under uniform hashing (unsuccessful 1/(1 − α), successful (1/α) ln(1/(1 − α))), linear-probing
Knuth formulas (½(1 + 1/(1 − α)²) unsuccessful, ½(1 + 1/(1 − α)) successful), rehashing; probability questions
(probability that k keys all go to distinct slots / first collision / expected number of empty slots m(1 − 1/m)ⁿ,
expected collisions, birthday bound), which insertion orders give a final table (GATE asks: given final table, which
order is possible), total probes / maximum chain length questions, perfect hashing one line, hash vs BST comparison.
Widget: `.hash-sim` (chain, linear, quadratic, double).

### 16 · Divide and conquer
Paradigm (divide, conquer, combine) and the recurrence it yields; binary search; merge sort; quick sort (link to ch. 14
details); max and min with ⌈3n/2⌉ − 2 comparisons via D&C (T(n) = 2T(n/2) + 2); power aⁿ in O(log n); counting
inversions; maximum subarray (D&C Θ(n log n) vs Kadane Θ(n)); closest pair of points (Θ(n log n), strip argument);
integer multiplication (Karatsuba 3 multiplications: n^{log₂3} ≈ n^1.585); Strassen matrix multiplication (7
multiplications, n^{log₂7} ≈ n^2.81, 18 additions); selection in linear time (median of medians recurrence T(n) =
T(n/5) + T(7n/10) + n); convex hull / FFT one line; recurrences of modified D&C algorithms (unequal splits, extra
work); when D&C is inefficient (overlapping subproblems → DP). Widgets: `.rec-sim` (merge sort call tree, count
multiplications), `.master-calc`.

### 17 · Greedy
Greedy-choice property and optimal substructure; exchange argument; when greedy fails (0/1 knapsack, coin change with
{1, 3, 4}); activity selection (sort by finish time, proof sketch, count selected); fractional knapsack (ratio order,
Θ(n log n)); job sequencing with deadlines (profit order, latest free slot; with unit times); Huffman coding (build with
min-heap, prefix codes, average code length, total bits, number of bits saved vs fixed length, tie conventions, optimality,
Θ(n log n)); optimal merge pattern (two smallest, total record moves = weighted external path length); minimum spanning
tree and Dijkstra as greedy (link to chapters 20, 21); interval scheduling vs interval partitioning (min rooms = max
overlap); coin change greedy works for canonical systems (1, 2, 5, 10 …); egyptian fractions / minimum platforms one
line; matroid one line. Widgets: `.greedy-sim` (activity, jobseq, fracknap, optmerge), `.huffman-sim`.

### 18 · Dynamic programming
Overlapping subproblems + optimal substructure; memoisation (top-down) vs tabulation (bottom-up); Fibonacci; counting
distinct subproblems and table size as the complexity argument; LCS (recurrence, table, traceback, O(mn), number of
LCSs one line, space O(min(m, n)) for length only), edit distance, 0/1 knapsack (O(nW) pseudo-polynomial), unbounded
knapsack / rod cutting, coin change (number of ways vs minimum coins), subset sum / partition, matrix-chain
multiplication (m[i,j] recurrence, s table, parenthesisation, number of parenthesisations = Cₙ₋₁, O(n³)), longest
increasing subsequence (O(n²) and O(n log n) one line), optimal BST (cost recurrence, O(n³)), multistage graph shortest
path, Floyd–Warshall and Bellman–Ford as DP (link to ch. 21), travelling salesman DP O(n²2ⁿ) one line, longest path in
DAG, counting paths in a grid (binomial), egg dropping one line; GATE patterns: fill a cell of a given table, value of
m[1][n], which recurrence is correct, time / space of a given DP. Widget: `.dp-sim` (lcs, editdist, knap01, mcm,
coin-ways, coin-min, lis, subset, rodcut, obst).

### 19 · Graph traversals
BFS (queue, colours, distance = shortest edge count, BFS tree, levels, O(V + E) list / O(V²) matrix), DFS (stack /
recursion, discovery / finish times, parenthesis theorem, white-path theorem), edge classification (tree, back,
forward, cross; undirected graphs only tree and back), cycle detection (directed: back edge; undirected: non-tree edge),
topological sort (DFS decreasing finish time; Kahn's in-degree algorithm; number of topological orders of small DAGs;
a DAG has a unique topological order iff it has a Hamiltonian path), connected components (BFS / DFS count),
strongly connected components (Kosaraju: DFS, transpose, DFS in decreasing finish order; Tarjan one line; condensation
DAG), bipartite check by BFS 2-colouring (odd cycle), articulation points and bridges (low values idea, examples),
valid BFS / DFS order questions (which sequences are possible), BFS / DFS tree height properties, traversal on
grids / implicit graphs; iterative deepening one line. Widget: `.graph-sim` (bfs, dfs, topo, scc, components,
bipartite, articulation).

### 20 · Minimum spanning trees
Spanning tree, MST definition, number of spanning trees (Kirchhoff matrix tree theorem one example, Cayley nⁿ⁻²),
cut property, cycle property, uniqueness when weights are distinct, generic MST; Kruskal (sort + union-find,
O(E log E), union by rank + path compression, union-find trace), Prim (from a vertex, key array, binary heap O(E log V),
Fibonacci heap O(E + V log V), adjacency matrix O(V²)), Borůvka one paragraph, reverse-delete one line; properties GATE
asks: max-weight edge of a cycle not in MST (if unique), min edge of every cut is in some MST, MST contains the
lightest edge, effect of adding a constant / squaring weights (MST unchanged), negative weights fine, MST ≠ shortest path
tree, second-best MST idea, bottleneck spanning tree, MST weight bounds, edges selected order in Prim vs Kruskal, number of
distinct MSTs with equal weights. Widget: `.graph-sim` (prim, kruskal).

### 21 · Shortest paths
Single-source vs all-pairs, relaxation, optimal substructure of shortest paths, negative edges / negative cycles;
BFS for unweighted; Dijkstra (correctness for non-negative weights, O(V²) array / O((V + E) log V) heap / O(E + V log V)
Fibonacci heap; order of vertex finalisation; failure with negative edges — worked counter example), Bellman–Ford
(V − 1 passes, edge order effects on intermediate values, negative-cycle detection, O(VE)), DAG shortest / longest
path via topological order O(V + E), Floyd–Warshall (D⁽ᵏ⁾ recurrence, O(V³), Θ(V²) space, predecessor matrix,
negative cycle when D[i][i] < 0), Warshall's transitive closure, Johnson's algorithm one paragraph, shortest path tree,
effect of transformations (adding constant to every edge changes shortest paths; multiplying by positive constant does
not), number of shortest paths counting, single-destination by reversing edges. Widget: `.graph-sim` (dijkstra,
bellman, floyd).

### 22 · Exam toolkit
Master complexity tables (data structures operations; sorting; graph algorithms; searching; hashing), formula sheet
(counting: Catalan, tree / heap / AVL counts; recurrences; probabilities), C precedence table, top traps, the
night-before list, a rapid-fire 20-question check, and a timed 35-question mock (MCQ / MSQ / NAT, GATE marking: 1-mark
MCQ −1/3, 2-mark MCQ −2/3, no negatives for MSQ / NAT), 90 minutes, saved in localStorage key `dsa-mock-v1`
(copy the mock implementation from `../operating-system/11-exam-toolkit.html` and adapt).

## Conventions (state them in the chapter where they matter)

- **C model**: `int` 4 bytes, `char` 1, `short` 2, `long` 8 on 64-bit Linux (4 on Windows) — avoid `long` in numeric answers;
  pointers 4 bytes unless stated (GATE usually states); `float` 4, `double` 8; two's complement; right shift of a negative
  signed value is implementation-defined (arithmetic in practice).
- **Height / depth**: height of a single node = 0, empty tree = −1 (CLRS). Some questions use "levels" (single node = level 1)
  — when a GATE question says "height" it normally means the edge count; state the alternative where it changes the answer.
- **Levels** are numbered from 0 at the root unless stated.
- **Array indexing** in pseudo-code: say whether 0- or 1-based. Heaps: 1-based in formulas (children 2i, 2i + 1); the
  widgets show both.
- **BST delete** of a node with two children: replace by the **inorder successor** (default) — mention predecessor variant.
- **BST / AVL insert** of a duplicate key: ignored.
- **AVL**: balance factor = height(left) − height(right); rebalance at the lowest unbalanced ancestor.
- **Heap build**: "build heap" without a method means bottom-up heapify (Floyd, O(n)); "insert one by one" is stated
  explicitly in questions that want it.
- **Quicksort**: `quick` = Lomuto, last element pivot (CLRS); `quick-hoare` = Hoare partition, first element pivot.
  A "pass" of quicksort = one partition call.
- **Bubble sort** pass = one sweep that bubbles the largest to the end; early exit when a pass makes no swap.
- **Selection sort** finds the minimum and swaps it to the front (even if it is already there, the swap counts as 0 if i = min).
- **Insertion sort** pass k inserts a[k] into the sorted prefix a[0..k−1].
- **Merge sort** top-down splits at mid = ⌊(lo + hi)/2⌋ (left half gets the extra element).
- **Hashing**: h(k) = k mod m unless stated; linear probing (h + i) mod m; quadratic (h + i²) mod m; double hashing
  (h₁ + i·h₂) mod m; probe count = number of slots examined (the first slot counts as 1).
- **Graphs**: adjacency lists are in increasing vertex order (alphabetical / numeric) unless the question gives them;
  BFS / DFS break ties by that order. DFS start vertex given; restarts from the smallest unvisited vertex.
- **Dijkstra** ties: smallest vertex label first. **Kruskal** ties: input order of edges after a stable sort by weight.
- **Huffman** ties: when two trees have equal weight, the one created earlier (or the original symbol earlier in input)
  is taken first; the first extracted becomes the left child (bit 0). Code lengths (and so the average length) do not depend
  on tie-breaking for total cost, but individual codes can.
- **log** means log₂ in complexity counts unless stated; lg = log₂.
- **Units**: comparisons counted as key comparisons (not index comparisons).

## Master facts (single source of truth)

### Counting

- Catalan Cₙ = (2n choose n)/(n + 1): 1, 1, 2, 5, 14, 42, 132, 429, 1430 (n = 0 … 8). Counts: binary trees with n unlabelled
  nodes, BSTs on n keys, stack permutations of 1..n, ways to parenthesise n + 1 factors (MCM with n + 1 matrices),
  triangulations of an (n + 2)-gon, Dyck paths.
- Labelled binary trees with n nodes = n!·Cₙ.
- Distinct heaps (max-heaps) on n distinct keys: 1, 1, 2, 3, 8, 20, 80, 210, 896, 3360 (n = 1 … 10).
  H(n) = C(n − 1, L)·H(L)·H(R), L = size of left subtree.
- AVL minimum nodes N(h) (height h in edges): 1, 2, 4, 7, 12, 20, 33, 54, 88 (h = 0 … 8); N(h) = N(h−1) + N(h−2) + 1.
- Binary tree: n₀ = n₂ + 1; null links = n + 1; max nodes of height h = 2^{h+1} − 1; min height = ⌈log₂(n + 1)⌉ − 1.
- Full k-ary tree with I internal nodes: n = kI + 1, leaves = (k − 1)I + 1.
- Spanning trees of Kₙ: n^{n−2}. Simple labelled graphs on n vertices: 2^{n(n−1)/2}.
- Fibonacci recursion calls for fib(n) (fib(0)=0, fib(1)=1, base n ≤ 1): C(n) = 2·F(n+1) − 1 → n = 5 → 15 calls.
- Tower of Hanoi: 2ⁿ − 1 moves.

### Complexity

| Structure | Search | Insert | Delete | Notes |
|---|---|---|---|---|
| Unsorted array | O(n) | O(1) end | O(n) | |
| Sorted array | O(log n) | O(n) | O(n) | |
| Singly linked list | O(n) | O(1) head | O(1) after a known node; O(n) a given node | |
| Stack / queue | — | O(1) | O(1) | |
| BST | O(h): avg O(log n), worst O(n) | O(h) | O(h) | |
| AVL / red–black | O(log n) | O(log n) | O(log n) | |
| Binary heap | O(n) (find-min O(1)) | O(log n) | extract O(log n) | build O(n) |
| Hash table | O(1) avg, O(n) worst | O(1) avg | O(1) avg | |

| Sort | Best | Average | Worst | Space | Stable | In-place |
|---|---|---|---|---|---|---|
| Bubble (early exit) | n | n² | n² | 1 | yes | yes |
| Selection | n² | n² | n² | 1 | no | yes |
| Insertion | n | n² | n² | 1 | yes | yes |
| Merge | n log n | n log n | n log n | n | yes | no |
| Quick | n log n | n log n | n² | log n (avg stack) | no | yes |
| Heap | n log n | n log n | n log n | 1 | no | yes |
| Counting | n + k | n + k | n + k | n + k | yes | no |
| Radix (LSD) | d(n + k) | d(n + k) | d(n + k) | n + k | yes | no |
| Bucket | n + k | n + k | n² | n + k | yes | no |

| Graph algorithm | Time | Notes |
|---|---|---|
| BFS / DFS | O(V + E) list, O(V²) matrix | |
| Topological sort | O(V + E) | DAG only |
| Kosaraju SCC | O(V + E) | two DFS |
| Dijkstra | O(V²) array; O((V + E) log V) binary heap; O(E + V log V) Fibonacci heap | non-negative weights |
| Bellman–Ford | O(VE) | negative edges; detects negative cycles |
| Floyd–Warshall | O(V³) time, O(V²) space | all pairs |
| Prim | O(V²) matrix; O(E log V) heap; O(E + V log V) Fib heap | |
| Kruskal | O(E log E) = O(E log V) | union-find |
| DAG shortest path | O(V + E) | |

### Recurrences (memorise)

- T(n) = T(n/2) + 1 → Θ(log n); T(n) = T(n/2) + n → Θ(n); T(n) = 2T(n/2) + 1 → Θ(n); T(n) = 2T(n/2) + n → Θ(n log n);
  T(n) = 2T(n/2) + n log n → Θ(n log² n); T(n) = T(n − 1) + 1 → Θ(n); T(n) = T(n − 1) + n → Θ(n²);
  T(n) = 2T(n − 1) + 1 → Θ(2ⁿ); T(n) = T(√n) + 1 → Θ(log log n); T(n) = 2T(√n) + log n → Θ(log n · log log n);
  T(n) = T(n/3) + T(2n/3) + n → Θ(n log n); T(n) = 7T(n/2) + n² → Θ(n^{log₂7}); T(n) = 3T(n/2) + n → Θ(n^{log₂3}).
- Master theorem with f(n) = Θ(n^k log^p n), compare k with log_b a:
  k < log_b a → Θ(n^{log_b a}); k = log_b a: p > −1 → Θ(n^k log^{p+1} n), p = −1 → Θ(n^k log log n), p < −1 → Θ(n^k);
  k > log_b a: p ≥ 0 → Θ(n^k log^p n), p < 0 → Θ(n^k).

### Selection / searching

- Binary search worst comparisons: ⌊log₂ n⌋ + 1 (three-way compare counted once).
- Min and max together: ⌈3n/2⌉ − 2. Second largest: n + ⌈log₂ n⌉ − 2. Min alone: n − 1.
- Comparison sorting lower bound ⌈log₂ n!⌉: n = 3 → 3, 4 → 5, 5 → 7, 6 → 10.

### Hashing

- Chaining, simple uniform hashing: unsuccessful Θ(1 + α), successful 1 + α/2 − α/(2n).
- Open addressing, uniform hashing: unsuccessful ≤ 1/(1 − α), successful ≤ (1/α) ln(1/(1 − α)).
- Expected empty slots after n keys into m slots: m(1 − 1/m)ⁿ. Probability no collision: Π_{i=0}^{n−1} (m − i)/m.

### Reference engine values (engine_test.js must reproduce)

- infix `a+b*(c^d-e)^(f+g*h)-i` → postfix `abcd^e-fgh*+^*+i-`.
- LCS("ABCBDAB", "BDCABA") = 4. Edit distance("kitten", "sitting") = 3.
- MCM dims 10 20 30 40 30 → 30000; dims 40 20 30 10 30 → 26000.
- 0/1 knapsack W = 5, items (w:v) 2:3 3:4 4:5 5:6 → 7.
- Huffman a:45 b:13 c:12 d:16 e:9 f:5 → total cost 224 (×1000 bits in CLRS), average 2.24 bits.
- Dijkstra CLRS graph (s t 10, s y 5, t x 1, t y 2, y t 3, y x 9, y z 2, x z 4, z x 6, z s 7) from s: t 8, x 9, y 5, z 7.
- Heap build (Floyd) on 4 1 3 2 16 9 10 14 8 7 (max) → 16 14 10 8 7 9 3 2 4 1.
- Linear probing m = 10, keys 12 18 13 2 3 23 5 15 (h = k mod 10) → table [-,-,12,13,2,3,23,5,18,15].

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the four script tags from `01-c-basics.html`.
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/dsa-core.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (from the shared CSS): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula` (`.f-name`,
  `.f-expr`, `.f-where`), `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `figure.diagram`, `.widget`,
  `.q.mcq[data-answer]` (MSQ: `data-answer="A,C"` + tag `.q-tag.msq`), `.q.nat[data-answer]` (range `"2.9,3.1"` or
  `data-tol`), `details.solution`, `.radar`, `.quick-rev`, `ol.steps`, `.chip`, `.yes` / `.no` table marks, `pre code`,
  `.arr-strip` (static array cells: `<div class="arr-strip"><span>5</span><span class="hl">3</span>…</div>`, optional
  `data-idx="0"` on the strip to print indices from 0 / 1).
- Question markup:
  ```html
  <div class="q mcq" data-answer="B">
    <div class="q-head"><span class="q-num">Q1</span><span class="q-tag">MCQ</span><span class="q-marks">1 mark</span></div>
    <p>Question text</p>
    <ol class="opts"><li>…</li><li>…</li><li>…</li><li>…</li></ol>
    <details class="solution"><summary>Solution</summary><div>… <p class="ans">Answer: (B)</p></div></details>
  </div>
  ```
- SVG: classes `box c1…c6`, `txt small|tiny|mono|muted|bold|c1…c6`, `mid`, `end`, `ln c1…c6 dash thin thick`, markers
  `url(#arr)`, `url(#arr-c1…c6)`. Tree nodes in hand-drawn SVG: `<circle class="tn c1" r="16">` + `<text class="txt mid">`.
  No hard-coded colours.

### Engine widgets — text formats

All widgets are `<div class="NAME" data-…>BODY</div>`. Body lines starting with `//` are comments. Every widget is
wrapped by the core in `.widget` with a header; `data-title` overrides the header text. `data-lock` hides the algorithm /
mode selector so the widget stays on the taught case.

**Core (`dsa-core.js`)**
1. **Drill** `<div class="drill" data-options="A|B" data-title="…"><div class="drill-item" data-a="A" data-why="…">…</div>…</div>`.

**Data structures (`dsa-ds.js`)**
2. **Sorting** `<div class="sort-sim" data-algo="insertion" data-arr="5 2 4 6 1 3">`.
   Algorithms: `bubble selection insertion merge quick quick-hoare heap counting radix shell`.
   Shows bars, step-by-step controls, comparison / swap counters, and the "array after each pass" table.
3. **BST / AVL** `<div class="bst-sim" data-mode="bst|avl" data-keys="50 30 70 20 40" data-ops="del 30; ins 45">`.
   Interactive insert / delete / search; traversals, height, rotation log.
4. **Heap** `<div class="heap-sim" data-type="max|min" data-build="floyd|insert" data-keys="4 1 3 2 16 9 10 14 8 7">`.
   Insert / extract buttons; heap-sort stepping; swap counts; array + tree view.
5. **Hashing** `<div class="hash-sim" data-m="10" data-method="linear|quadratic|double|chain" data-keys="12 18 13"
   data-h1="k mod 10" data-h2="7 - (k mod 7)">`. Expressions may use `k`, `m`, `i`, integers, `+ - * / mod %` and
   parentheses; `/` is integer division. Table, probes per key, average probes.
6. **Expression** `<div class="expr-sim" data-mode="in2post|in2pre|evalpost|evalpre" data-expr="a+b*(c-d)">`.
   Operators `+ - * / % ^` (^ right-associative, highest); evaluation operands are integers separated by spaces
   (e.g. `data-expr="6 2 3 + - 3 8 2 / + * 2 ^ 3 +"`). Step table: symbol, stack, output.
7. **Stack / queue** `<div class="sq-sim" data-kind="stack|queue|cqueue|deque|pq-min|pq-max|perm" data-size="5">BODY</div>`.
   Body: operations separated by `;` or new lines: `push 5`, `pop`, `peek`, `enq 5` (alias `enqueue`), `deq`
   (`dequeue`), deque: `pushf x`, `pushb x`, `popf`, `popb`; pq: `ins x`, `del`. `perm`: `data-n="4"
   data-seq="3 2 4 1"` (checks whether the sequence is a stack permutation of 1..n and shows the push / pop script).
8. **Linked list** `<div class="ll-sim" data-kind="singly|doubly|circular" data-init="1 2 3 4">BODY</div>`.
   Body ops: `ins-head x`, `ins-tail x`, `ins-after k x`, `del k`, `del-head`, `del-tail`, `reverse`, `search k`.
9. **Tree builder** `<div class="tree-build" data-in="D B E A F C" data-pre="A B D E C F">` (or `data-post`,
   `data-level`), or `data-arr="1 2 3 - 4"` (level-order array with `-` for empty). Shows tree, all traversals, counts.
10. **Array address** `<div class="arr-addr" data-base="1000" data-w="4" data-dims="1:10, 1:15" data-index="5, 7"
    data-order="row|col">` (any number of dimensions).
11. **Bits** `<div class="bits-calc" data-value="-5" data-bits="8">` (two's complement, unsigned value, hex, shifts, ~).
12. **Recursion tracer** `<div class="rec-sim" data-call="fib(5)" data-trace="fib">BODY</div>`. Body = JavaScript
    (functions, globals; the page shows the C original separately). `print(…)` appends to the output. Traced functions
    get a call tree, call counts, max depth and return values. Editable in the page (textarea + Run). `data-max="200"`
    caps nodes drawn.

**Graphs (`dsa-graph.js`)**
13. **Graph** `<div class="graph-sim" data-algo="bfs" data-directed="0" data-start="A">BODY</div>`.
    Body lines: `A B` or `A B 4` (edge u v [w]), `node X` (isolated vertex), `pos A 120 60` (optional layout in a
    600 × 360 box; otherwise circular layout). Algorithms: `repr bfs dfs topo topo-kahn scc components bipartite
    articulation dijkstra bellman floyd prim kruskal`. Neighbours are processed in increasing label order unless
    `data-order="input"`. Step controls highlight the current vertex / edge; each algorithm has its result table (BFS
    order + distance + parent; DFS discovery / finish + edge classes; Dijkstra iteration table; Bellman–Ford distances
    after each pass in body edge order; Floyd D⁽ᵏ⁾ matrices; Prim / Kruskal edge order + weight).

**Algorithm design (`dsa-algo.js`)**
14. **DP** `<div class="dp-sim" data-problem="lcs" data-x="ABCBDAB" data-y="BDCABA">`. Problems and attributes:
    `lcs` / `editdist` (`data-x`, `data-y`), `knap01` (`data-W`, `data-items="2:3 3:4"` as weight:value), `mcm`
    (`data-dims="10 20 30 40"`), `coin-ways` / `coin-min` (`data-coins`, `data-n`), `lis` (`data-arr`), `subset`
    (`data-arr`, `data-sum`), `rodcut` (`data-prices` for lengths 1..n, `data-n`), `obst` (`data-keys`, `data-p`
    successful-search frequencies). Shows the full table, the traceback, the answer and the reconstructed solution.
15. **Greedy** `<div class="greedy-sim" data-problem="activity|jobseq|fracknap|optmerge">BODY</div>`.
    activity: lines `A1 1 4` (name start finish); jobseq: lines `J1 2 100` (name deadline profit); fracknap: first line
    `W 50`, then `I1 10 60` (name weight value); optmerge: one line of sizes `20 30 10 5 30`.
16. **Huffman** `<div class="huffman-sim">a:45 b:13 c:12 d:16 e:9 f:5</div>`. Tree, codes, average length, total bits.
17. **Master theorem** `<div class="master-calc" data-a="2" data-b="2" data-k="1" data-p="0">` (f(n) = n^k log^p n).
18. **Growth plot** `<div class="growth-plot" data-fns="n^2; n*log2(n); 2^n" data-max="64">` (log-scale plot + table).
    Functions use `n`, `log2()`, `log()`, `sqrt()`, `^`, `!` via `fact(n)`.
19. **Binary search** `<div class="bsearch-sim" data-arr="2 4 4 4 7 9" data-key="4" data-variant="classic|first|last|lower">`.

`window.DSA.eng` exposes the pure functions for `tools/engine_test.js` (Node).
