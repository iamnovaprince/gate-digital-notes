# GATE CSE — Databases Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study; this file records how the notes
were planned, what each chapter must contain, the answer-key conventions and master facts that several chapters repeat, and
the shared page / engine contract.

Official syllabus (GATE CSE 2026, Section 9, Databases):
> ER-model. Relational model: relational algebra, tuple calculus, SQL. Integrity constraints, normal forms. File
> organization, indexing (e.g., B and B+ trees). Transactions and concurrency control.

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| ER-model | `01-er-model.html` |
| Relational model (structure, keys) + Integrity constraints | `02-relational-model-keys.html` |
| relational algebra | `03-relational-algebra.html` |
| tuple calculus (+ domain calculus, safety, equivalence with RA) | `04-relational-calculus.html` |
| SQL I: DDL, DML, single-block queries, NULLs, aggregation, grouping | `05-sql-basics.html` |
| SQL II: joins, nested / correlated subqueries, set operations, views, constraints, triggers, output questions | `06-sql-advanced.html` |
| normal forms — foundations: functional dependencies, closures, keys, covers | `07-functional-dependencies.html` |
| normal forms — 1NF…5NF, decomposition (lossless, dependency preserving), algorithms | `08-normalization.html` |
| File organization, indexing (records, blocking, heap/sorted/hash files, primary/clustering/secondary, dense/sparse, multilevel, hashing) | `09-file-organization-indexing.html` |
| indexing (e.g., B and B+ trees) | `10-b-bplus-trees.html` |
| Transactions (ACID, states, schedules, serializability, recoverability) | `11-transactions-serializability.html` |
| concurrency control (locking, 2PL, deadlock handling, timestamp ordering, MVCC, granularity, + recovery basics) | `12-concurrency-control.html` |
| Revision: formula sheet, master tables, traps, timed mock test | `13-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 0. Decompose syllabus | this file: chapter map, checklists, conventions, master facts | done |
| 1. Design system + engine | `assets/db.css`, `assets/db-core.js`, `assets/db-rel.js`, `assets/db-fd.js`, `assets/db-store.js`, `assets/db-tx.js`, `tools/*` | done (160 engine checks) |
| 2. Exemplar chapter | `01-er-model.html`: the quality bar | done |
| 3. Remaining chapters | `02`–`12` (parallel writers) | done |
| 4. Revision + hub | `13-exam-toolkit.html`, `index.html` | done (mock verified 45/45 with the engine) |
| 5. QA | checker on all pages, engine tests, widgets render, no console errors, light/dark check | done: 14 pages, 478 questions, 94 widgets, 168 engine checks, SVG label scan clean |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → SVG diagram → table → worked example → trap.
4. **Interactive widget(s)**: at least two engine widgets per chapter, placed where the concept is taught.
5. **Worked GATE-style problems** (`<section id="worked">`): 14–18 problems, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set** (`<section id="practice">`): 18–22 click-to-check questions with solutions.
7. **Traps** callout list and **Quick revision** (`<section id="revision">` with `.quick-rev`, 18–25 one-liners).

## Content rules

- Accuracy over volume. Standard references: Silberschatz–Korth–Sudarshan "Database System Concepts" 6th/7th ed. (the
  reference most GATE keys follow), Elmasri–Navathe "Fundamentals of Database Systems" 7th ed. (file organisation, B/B+ order
  formulas, ER notation), Ramakrishnan–Gehrke "Database Management Systems" 3rd ed. Where books differ, say so and state the
  convention used below.
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every computed answer (query results, tuple counts, closures, keys, covers, normal forms, decompositions, block accesses,
  B/B+ tree shapes, schedule classes, counts of schedules, timestamp traces) is checked with the engine (Node test or the
  page widget for the same input). The text must agree with the widget for the same input.
- Relations shown as `table.tbl.rel` (header row = attribute names, key attributes underlined with `<u>`), SQL in
  `<pre><code class="sql">`, RA as inline `<span class="ra">σ<sub>…</sub>(R)</span>`, FDs as `<span class="fd">AB → C</span>`,
  schedules as `<span class="sch">R1(A) W2(A) C1</span>`.
- Every chapter ends with traps: the mistakes that cost marks.
- Diagrams are inline SVG using the theme classes (no hard-coded colours) so they work in light and dark mode.

## Per-chapter checklists

### 01 · ER model
Why conceptual design, the design process (requirements → conceptual ER → logical schema → physical); entity, entity set,
entity type vs instance; attributes: simple vs composite, single- vs multivalued, stored vs derived, key attributes, NULL;
notation table (Chen: rectangle, double rectangle, ellipse, double ellipse, dashed ellipse, underline, dashed underline,
diamond, double diamond, double line = total participation) with an SVG legend; relationship sets, degree (unary/recursive with
role names, binary, ternary), relationship attributes (where they can migrate); mapping cardinalities 1:1, 1:N, N:1, M:N with
SVG instance diagrams; participation (total / partial), (min,max) structural constraints and how they read the opposite way
from Chen cardinality labels (trap); keys of relationship sets (primary key of R by cardinality); weak entity sets: partial key
(discriminator), identifying relationship, owner, always total participation, PK = owner PK + discriminator; ternary vs
three binaries (not equivalent, example); specialization / generalization (ISA): disjoint vs overlapping, total vs partial,
attribute inheritance, three mapping options with trade-offs; aggregation; ER → relational mapping rules for every construct
(strong, weak, composite, multivalued, derived, 1:1, 1:N, M:N, n-ary, recursive, ISA, aggregation) with worked mappings; the GATE
"minimum number of tables" pattern with ≥ 8 worked cases (1:1 both partial / one total / both total, 1:N with/without total,
M:N, multivalued, weak); designing an ER diagram from a description (≥ 2 case studies: university, library/hospital);
UML class-diagram correspondence one table; ER design issues (entity vs attribute, entity vs relationship, binary vs n-ary).
Widgets: `.er-map` (ER spec → relational schema + minimum tables), drill (cardinality / participation / which construct).

### 02 · Relational model, keys & integrity constraints
Relation as a set of tuples, domain, attribute, degree (arity), cardinality, schema vs instance, relation properties (no
duplicate tuples, unordered tuples/attributes, atomic values), NULL meaning; keys: superkey, candidate key, primary key,
alternate key, composite key, prime / non-prime attribute, foreign key; counting superkeys (≥ 6 worked: one key, two keys
with/without overlap, three keys via inclusion–exclusion; formula 2^(n−k) and the union rule); integrity constraints: domain,
key, entity integrity (PK not NULL), referential integrity (FK value must exist or be NULL), semantic/general constraints;
which operations violate which constraint (insert/delete/update on referencing and referenced relations) master table;
referential actions ON DELETE / ON UPDATE CASCADE, SET NULL, SET DEFAULT, RESTRICT / NO ACTION with worked cascade chains (the
GATE pattern: deleting a tuple and counting cascaded deletions, self-referencing FK), minimum tuples to delete; FK referencing
same relation; Codd's rules one table (brief); relational vs other models one paragraph.
Widgets: `.key-calc` (via `.fd-calc data-show="keys superkeys"`), `.fk-cascade` (cascade simulator), drill.

### 03 · Relational algebra
Procedural query language, closure property; fundamental operators σ, π, ∪, −, ×, ρ; derived ∩, ⋈ (θ, equi, natural), ÷,
assignment; extended: outer joins ⟕ ⟖ ⟗, semijoin ⋉, antijoin ▷, generalized projection, aggregation γ; set semantics (π
removes duplicates); union compatibility; each operator with a picture and a small table example; tuple-count bounds table
(min/max of |σ|, |π|, |R × S|, |R ∪ S|, |R − S|, |R ⋈ S| with FK→PK, |R ÷ S|) and ≥ 6 worked count problems; natural join with
no common attributes = ×; division defined via π, ×, − with the full derivation and the "for all" query pattern; RA equivalences
(selection cascade/commute, push σ through ⋈, π cascade, join commutative/associative) and query-tree optimisation heuristics
one section; translating English → RA (≥ 10 queries on a Student/Course/Enroll schema: max via self-join and difference,
"at least two", "exactly one", "all", "none"); RA output problems (≥ 8 given a DB, compute the result). Widget: `.ra-calc`
(expression → result + step tree), drill (which operator / tuple count).

### 04 · Relational calculus
Declarative vs procedural; TRC: `{ t | P(t) }`, atoms, ∧ ∨ ¬ ⇒, ∃ ∀, free vs bound variables, ∀ via ¬∃¬, implication trick
for "for all" queries; DRC: `{ ⟨x1…xn⟩ | P }`; QBE one paragraph; safety (unsafe `{ t | ¬R(t) }`), domain of a formula, safe
expressions; expressive power: RA = safe TRC = safe DRC (relational completeness); translations RA ↔ TRC ↔ DRC for selection,
projection, join, union, difference, division (≥ 10 side-by-side); GATE pattern "which of these expressions is equivalent to the
query" (≥ 6 worked); evaluating calculus queries on a small DB (≥ 6). Widget: `.trc-calc` (TRC and DRC evaluator on a DB),
`.ra-calc` for comparison, drill (safe / unsafe; equivalent / not).

### 05 · SQL I
DDL: CREATE TABLE with types, PRIMARY KEY, UNIQUE, NOT NULL, DEFAULT, CHECK, FOREIGN KEY … REFERENCES … ON DELETE; ALTER,
DROP vs DELETE vs TRUNCATE; DML: INSERT, UPDATE (with expressions on itself, order independence), DELETE (set-at-a-time
semantics trap); SELECT–FROM–WHERE semantics (FROM = ×, WHERE = σ, SELECT = π without duplicate removal), conceptual
evaluation order (FROM → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT), DISTINCT, aliases, string ops
LIKE `%` `_`, BETWEEN (inclusive), IN list, ORDER BY multi-key ASC/DESC; NULL: three-valued logic truth tables for AND/OR/NOT,
comparisons with NULL, IS NULL, WHERE keeps only TRUE; aggregates COUNT(*), COUNT(col), COUNT(DISTINCT col), SUM, AVG, MIN,
MAX and their NULL rules, aggregates on empty input; GROUP BY / HAVING (grouping NULLs together, columns allowed in SELECT,
WHERE vs HAVING), ≥ 15 output questions on a given database (counts, sums with NULLs, group-by results). Widget: `.sql-run`
(editable query on a DB, with step view), drill (valid / invalid query; TRUE / FALSE / UNKNOWN).

### 06 · SQL II
Joins in SQL: inner (ON / USING / NATURAL), LEFT / RIGHT / FULL OUTER with NULL padding, cross join, self join; nested
subqueries: IN / NOT IN (NULL trap), EXISTS / NOT EXISTS, comparison with ANY/SOME and ALL (empty-set rules: `> ALL ∅` is
TRUE, `> ANY ∅` is FALSE), scalar subqueries; correlated subqueries (evaluation per outer row) with traces; "for all" queries
(division) with NOT EXISTS … EXCEPT and double NOT EXISTS; nth highest salary patterns; UNION / INTERSECT / EXCEPT with and
without ALL (bag counts min/max/difference); subqueries in FROM, WITH (CTE); views (definition, updatable views, materialised
one line), WITH CHECK OPTION one line; integrity in SQL: CHECK, assertions, triggers (row/statement, BEFORE/AFTER, a trigger
output question); GRANT/REVOKE one table; SQL equivalent-query questions (≥ 6: which queries return the same result); ≥ 15
output questions mixing joins, subqueries and NULLs. Widgets: `.sql-run` (several), drill (equivalent / not).

### 07 · Functional dependencies
Definition X → Y (on all legal instances; an instance can only refute an FD), trivial / non-trivial / completely non-trivial;
checking whether an FD holds in a given instance (≥ 4 worked); Armstrong's axioms (reflexivity, augmentation, transitivity:
sound and complete) and derived rules (union, decomposition, pseudotransitivity) with proofs; attribute closure X⁺ algorithm
(≥ 6 worked); uses: superkey test, FD implication test, F⁺; closure of an FD set (size questions); candidate keys: attributes
never on a RHS are in every key, attributes only on RHS are in no key, then extend (≥ 8 worked including 3–5 keys); prime
attributes; counting superkeys from candidate keys; equivalence of FD sets (F covers G and G covers F; ≥ 4 worked);
extraneous attributes, canonical / minimal cover (algorithm, non-uniqueness, ≥ 5 worked); projection of FDs onto a
sub-schema; FDs from an ER design / instance; MVDs X ↠ Y defined here briefly (with complementation, every FD is an MVD).
Widget: `.fd-calc` (closure, keys, superkey count, minimal cover, equivalence, projection), drill (does FD hold / implied?).

### 08 · Normalization
Anomalies (insert, delete, update) with a worked table; 1NF (atomic values, repeating groups); partial dependency, transitive
dependency; 2NF; 3NF (X superkey or A prime), BCNF (X superkey), the relation between them; "highest normal form" with ≥ 10
worked relations; every two-attribute relation is BCNF; BCNF ⇒ 3NF ⇒ 2NF ⇒ 1NF; decomposition properties: lossless join (binary
test R1 ∩ R2 → R1 or R2; chase / tableau test for n-way, ≥ 4 worked), spurious tuples demo, dependency preservation (closure
test, ≥ 4 worked); 3NF synthesis algorithm (always lossless + dependency preserving) and BCNF decomposition (always lossless,
may lose dependencies; classic `R(A,B,C)`, `AB → C, C → B`); count of relations produced; denormalisation one paragraph; MVDs,
4NF (worked: course–teacher–book), join dependencies and 5NF (brief, with the lossless 3-way decomposition example);
normal-form quick-identify flowchart SVG. Widgets: `.fd-calc data-show="nf"`, `.decomp-calc` (chase tableau, dependency
preservation, NF of each part, BCNF / 3NF algorithms), drill (which NF).

### 09 · File organization & indexing
Storage hierarchy one paragraph; disk block, record, fixed vs variable length records, blocking factor bfr = ⌊B/R⌋
(unspanned) vs spanned, number of blocks; file organisations: heap (unordered), sorted (sequential), hashed; cost table for
search/insert/delete; binary search ⌈log₂ b⌉ block accesses; indexes: primary (on ordering key, sparse, one entry per block),
clustering (ordering non-key field, one entry per distinct value), secondary (non-ordering field, dense; on key vs non-key with
the indirection level); dense vs sparse; index entry size, index bfr, index blocks, access cost (⌈log₂ bᵢ⌉ + 1); multilevel
index: fan-out fo = bfrᵢ, levels t = ⌈log_fo r₁⌉, access t + 1 (≥ 6 worked numericals); comparison table of index types; static
hashing, bucket overflow chains, extendible hashing (global/local depth, directory doubling, worked insertion sequence),
linear hashing one paragraph; hash vs B+ tree for range queries; RAID one table (optional mention). Widgets: `.idx-calc`
(file + index numericals), `.hash-sim` (extendible hashing), drill (dense or sparse; which index type).

### 10 · B and B+ trees
Why balanced multiway trees; B-tree of order p (definition: ≤ p children, ≤ p−1 keys, non-root ≥ ⌈p/2⌉ children, root ≥ 2,
all leaves at the same level, keys + data pointers in every node); B+ tree (internal nodes only route, leaves hold all keys and
data pointers, leaves linked); order computation from block size (internal: p·P + (p−1)·K ≤ B; leaf: n(K + Pr) + P ≤ B;
B-tree node: p·P + (p−1)(K + Pr) ≤ B; ≥ 6 worked); min/max keys and nodes at each level, min/max height for n keys (≥ 6
worked), fill-factor (69 %) capacity examples; search, range query cost; insertion with splits (leaf: copy up, internal: push
up) — ≥ 4 full worked sequences with SVG per step; deletion (borrow / merge) with ≥ 2 worked cases; B-tree insertion ≥ 2 worked;
bulk loading one paragraph; B vs B+ comparison table; counting splits / nodes after inserting a sequence (GATE pattern).
Widgets: `.bpt-sim` (B+ / B-tree insertion & deletion with stepper), `.idx-calc data-mode="order"`.

### 11 · Transactions & serializability
Transaction concept, ACID (who ensures each: recovery manager → A, D; concurrency control → I; programmer/constraints → C),
transaction states diagram SVG (active, partially committed, committed, failed, aborted); why concurrency, anomalies (lost
update, dirty read, unrepeatable read, phantom, incorrect summary) with schedules; schedules, serial schedules, number of
schedules ((Σnᵢ)! / Πnᵢ!), number of serial schedules (n!); conflict operations, conflict equivalence, conflict serializability via
precedence graph (≥ 8 worked, including equivalent serial orders count), view equivalence (initial read, read-from, final
write), view serializability (blind writes, ≥ 4 worked), CSR ⊂ VSR; recoverability: recoverable, cascadeless (ACA), strict
(≥ 8 worked classifications), hierarchy diagram serial ⊂ strict ⊂ ACA ⊂ recoverable and serializability vs recoverability
Venn; SQL isolation levels table (read uncommitted … serializable, which anomalies each allows); counting CSR / VSR schedules
for two small transactions (GATE pattern). Widgets: `.sched-calc` (classification, precedence graph, view check),
`.sched-count` (enumerate interleavings), drill.

### 12 · Concurrency control & recovery
Lock-based protocols: shared/exclusive locks, compatibility matrix, lock manager; 2PL (growing/shrinking, lock point,
ensures CSR, serial order = lock-point order), basic / conservative / strict / rigorous 2PL with what each guarantees
(deadlock freedom, cascadelessness, strictness) table; lock upgrade/downgrade; "can this schedule be produced by 2PL / strict
2PL" (≥ 6 worked); deadlocks: wait-for graph, detection, prevention (ordering, conservative 2PL), wait-die and wound-wait with
timestamp examples (≥ 4), timeout, starvation; timestamp-ordering protocol (W-TS, R-TS rules, rollback), Thomas write rule
(view-serializable schedules), ≥ 4 worked traces; multiversion timestamp ordering and MV2PL / snapshot isolation (brief);
validation-based (optimistic) protocol; multiple-granularity locking (IS, IX, S, SIX, X matrix and rules); tree protocol (brief);
phantom problem and index locking (brief); protocol comparison table (CSR? deadlock-free? cascadeless?); recovery basics: log
records, WAL rule, deferred vs immediate update, undo/redo lists after a crash with checkpoints (≥ 3 worked), ARIES one
paragraph, shadow paging one paragraph. Widgets: `.sched-calc data-show="2pl"`, `.ts-sim` (basic TO / Thomas), `.dl-sim`
(wait-die / wound-wait), `.log-recover` (undo/redo from a log), drill.

### 13 · Exam toolkit
Master formula sheet (tuple-count bounds, superkey counting, closure / key / cover algorithms, NF tests, decomposition tests,
file/index formulas, B/B+ order and height, schedule counts), master comparison tables, top 40 traps, night-before list,
timed mock test (30 questions, MCQ / MSQ / NAT, GATE marking with negative marks for MCQ, localStorage key `db-mock-v1`).

## Conventions (state them in the chapter where they matter)

- **Relational algebra** uses set semantics (π and ∪ remove duplicates). **SQL** uses bag semantics unless DISTINCT / UNION /
  INTERSECT / EXCEPT (without ALL) is used.
- **Natural join** joins on all common attribute names and keeps one copy of each; with no common attributes it is ×.
- **Tuple counts**: |R| = m, |S| = n. |R × S| = mn; 0 ≤ |R ⋈ S| ≤ mn; if R.fk → S.pk and fk NOT NULL, |R ⋈ S| = m; |R ∪ S| ∈
  [max(m,n), m+n]; |R ∩ S| ∈ [0, min]; |R − S| ∈ [0, m]; |σ(R)| ∈ [0, m]; |π(R)| ∈ [1, m] for m ≥ 1 (= m if the projection keeps a key).
- **Superkeys**: n attributes; with one candidate key of k attributes the count is 2^(n−k); with several, inclusion–exclusion
  over the unions of keys.
- **Minimum tables (ER → relational)**: strong entity → 1 table; weak entity → 1 table (owner PK + discriminator, identifying
  relationship absorbed); multivalued attribute → 1 extra table; composite → flattened; derived → not stored; M:N → separate
  table; 1:N → FK on the N side (no table); 1:1 → FK on either side, and **one** table for both entities when both sides are
  total; a 1:1 / 1:N relationship with total participation on the N (or one) side merges into that side. n-ary (n ≥ 3) →
  separate table. Questions say "minimum number of tables" for this count; state the assumption that the merged table avoids
  NULLs when merging is optional.
- **Referential actions**: default is NO ACTION / RESTRICT (reject) unless the question names CASCADE / SET NULL.
- **FD notation**: single-letter attribute names may be concatenated (`AB → C`); multi-letter names are separated by commas or
  spaces. `X⁺` is the attribute closure. Minimal cover: (1) split right sides, (2) remove extraneous left attributes (left to
  right), (3) remove redundant FDs (in the order listed); the result may depend on the order — say so.
- **Normal forms**: 2NF = no non-prime attribute partially dependent on a candidate key; 3NF = for every non-trivial X → A,
  X is a superkey or A is prime; BCNF = for every non-trivial X → Y, X is a superkey. Normal forms are tested against F⁺ (the
  engine tests every subset X, not just the listed FDs). Single-attribute keys ⇒ 2NF automatically.
- **BCNF decomposition**: split on the first violating FD X → X⁺ − X (engine: X → (X⁺ − X) ∩ R); results can differ by order.
  **3NF synthesis**: one relation per FD group of the canonical cover, add a candidate key if none present, drop relations
  contained in others.
- **Lossless join (binary)**: R1 ∩ R2 → R1 or R1 ∩ R2 → R2 is in F⁺. n-way: chase tableau.
- **Dependency preservation**: (F1 ∪ … ∪ Fk)⁺ = F⁺, tested per FD with the restricted-closure algorithm.
- **File/index numericals**: block size B, record size R, unspanned bfr = ⌊B/R⌋, blocks b = ⌈r/bfr⌉; index entry = key + block
  pointer; primary index has one entry per data block (sparse, anchor records); clustering index has one per distinct value;
  secondary index on a key has one per record (dense). Binary search on b blocks costs ⌈log₂ b⌉ block accesses; single-level
  index search ⌈log₂ bᵢ⌉ + 1; multilevel index with t levels costs t + 1. Sizes: 1 KB = 1024 bytes unless stated.
- **B / B+ tree order p** (Elmasri / Korth convention): p = maximum number of **child pointers** of an internal node, so at most
  p − 1 keys. B+ internal: p·P + (p − 1)·K ≤ B. B+ leaf: p_leaf·(K + Pr) + P ≤ B (p_leaf = max keys in a leaf). B-tree:
  p·P + (p − 1)(K + Pr) ≤ B. Non-root internal nodes have ≥ ⌈p/2⌉ children; root ≥ 2. Leaves of a B+ tree hold ≥ ⌈p_leaf/2⌉ keys.
  Some questions define order as the minimum degree t (CLRS: 2t children) or as max keys; convert first.
- **B+ insertion split** (engine default `data-bias="left"`): a leaf that overflows to m + 1 keys (m = max keys) keeps ⌈(m+1)/2⌉
  keys on the left and the rest on the right; the first key of the right leaf is **copied** up. An internal node that overflows
  to m + 1 keys keeps the first ⌈m/2⌉ keys on the left, pushes the next key **up** (not kept), the rest go right. B-tree nodes
  split like internal nodes. `data-bias="right"` puts the larger half on the left side's sibling instead (⌊⌋ instead of ⌈⌉).
  When a question uses a different split rule, say which one and use the widget's bias option.
- **Schedules**: `R1(A)` read, `W1(A)` write, `C1` commit, `A1` abort (also accepted `r1(A)`, `w1[A]`, `c1`). Transactions are
  numbered by subscript; for timestamp protocols TS(Ti) < TS(Tj) iff i < j unless given.
- **Conflict**: two operations of different transactions on the same item, at least one a write. Precedence graph edge Ti → Tj
  when an operation of Ti conflicts with a later operation of Tj.
- **View serializability**: same initial reads, same reads-from, same final writes as some serial schedule (engine tries all n!
  orders). Blind write = a write without a preceding read of that item by the same transaction.
- **Recoverability**: Tj reads from Ti ⇒ Ci before Cj (recoverable); reads only committed values (cascadeless / ACA); no read or
  write of an item written by an uncommitted transaction (strict). A schedule without commits is judged assuming each
  transaction commits right after its last operation, in that order, only if the question says so; otherwise the engine
  reports "commits missing".
- **2PL test** (can the schedule be produced by 2PL with S/X locks and upgrades?): choose a lock point for each transaction such
  that, for each conflicting pair Ti before Tj on X, Ti releases X after its last access to X and after its lock point, and Tj
  acquires the conflicting lock before its first conflicting access and before its lock point. Strict 2PL additionally needs Ti's
  commit before Tj's conflicting access when Ti wrote X; rigorous needs it for every conflict.
- **Timestamp ordering**: read(X) by Ti rejected if TS(Ti) < W-TS(X); write rejected if TS(Ti) < R-TS(X) or TS(Ti) < W-TS(X)
  (Thomas: the second case is ignored instead of rolled back). A rolled-back transaction's later operations are skipped.
- **Wait-die**: older requester waits, younger dies. **Wound-wait**: older requester wounds (aborts) the holder, younger waits.
  Older = smaller timestamp.
- **SQL NULLs**: comparisons with NULL are UNKNOWN; WHERE / HAVING keep TRUE only; COUNT(*) counts rows, COUNT(col) skips
  NULLs; SUM/AVG/MIN/MAX skip NULLs and return NULL on empty input; COUNT on empty input is 0; GROUP BY puts all NULLs in one
  group; DISTINCT treats NULLs as equal; `x NOT IN (…NULL…)` is never TRUE; `> ALL (empty)` is TRUE, `> ANY (empty)` is FALSE;
  ORDER BY places NULLs first in ascending order (engine; real systems differ — PostgreSQL last, MySQL first). Integer / integer
  in the engine is exact division (avoid relying on integer division in questions); AVG is exact.

## Master facts (single source of truth — chapters must agree with these)

### Model & keys
- Every relation has at least one candidate key (the whole schema is a superkey). Primary key: chosen candidate key, no NULLs.
- Foreign key values are NULL or match a referenced key value; the referenced attributes must be a candidate (usually primary) key.
- Weak entity: total participation in its identifying relationship; PK = owner PK + partial key.

### Algebra & calculus
- Fundamental RA operators: σ, π, ∪, −, ×, ρ. ∩ = R − (R − S); ⋈ = π(σ(×)); ÷ = π(R) − π((π(R) × S) − R).
- Safe TRC = safe DRC = RA in expressive power (relational completeness). SQL without aggregates/recursion ⊇ RA.
- RA cannot express transitive closure (recursion).

### SQL
- Conceptual order: FROM, WHERE, GROUP BY, HAVING, SELECT, DISTINCT, ORDER BY.
- A non-aggregated column in SELECT must appear in GROUP BY.
- UNION/INTERSECT/EXCEPT remove duplicates; with ALL: counts m+n, min(m,n), max(m−n, 0).

### Dependencies & normal forms
- Armstrong's axioms are sound and complete. X is a superkey iff X⁺ = R.
- BCNF ⇒ 3NF ⇒ 2NF ⇒ 1NF. Every binary relation is in BCNF. A relation whose every candidate key is a single attribute is in 2NF.
- If every attribute is prime, the relation is in 3NF.
- 3NF synthesis is always lossless and dependency preserving; BCNF decomposition is always lossless but not always dependency
  preserving; a lossless, dependency-preserving BCNF decomposition may not exist.
- 4NF ⇒ BCNF. Every FD is an MVD.

### Storage & indexing
- At most one primary or clustering index per file (it depends on the physical order); any number of secondary indexes.
- Primary index: sparse; secondary index: dense (on a key); clustering index: sparse (one entry per distinct value).
- B+ tree leaves are linked → efficient range queries; internal fan-out of a B+ tree ≥ that of a B-tree with the same block size.
- Height of a B+ tree with n keys grows as log_{⌈p/2⌉} n (worst) and log_p n (best).

### Transactions
- CSR ⊂ VSR ⊂ all serializable schedules; every CSR schedule is VSR; a VSR schedule that is not CSR has a blind write.
- Strict ⊂ cascadeless ⊂ recoverable. Serial schedules are strict (with commits after each transaction).
- 2PL ⇒ conflict serializable (not deadlock-free, not cascadeless). Strict 2PL ⇒ strict schedules. Conservative 2PL ⇒ no
  deadlock. Timestamp ordering ⇒ CSR, deadlock-free, may starve / cascade. Thomas write rule ⇒ view serializable, not always CSR.
- Wait-die and wound-wait are deadlock-free and starvation-free (a restarted transaction keeps its original timestamp).

## Design system contract (for anyone adding pages)

- Page skeleton: copy the head, `svg.svg-defs`, `.app` wrapper and the five script tags from `01-er-model.html`.
  Scripts in order: `assets/db-core.js`, `assets/db-rel.js`, `assets/db-fd.js`, `assets/db-store.js`, `assets/db-tx.js`.
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/db-core.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (same as the CD/COA notes): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm`, `.formula` (`.f-name`,
  `.f-expr`, `.f-where`), `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`, `table.tbl.rel` for relation instances,
  `figure.diagram`, `.widget`, `.q.mcq[data-answer]` (MSQ: `data-answer="A,C"`, tag `.q-tag.msq`), `.q.nat[data-answer]` (range
  `"2.9,3.1"` or `data-tol`), `details.solution`, `.radar`, `.quick-rev`, `ol.steps`, `.chip`, `.yes` / `.no` table marks,
  `pre code`, `.ra`, `.fd`, `.sch`, `.set`.
- SVG: classes `box c1…c6 plain`, `txt small|tiny|mono|muted|bold|c1…c6`, `mid`, `end`, `ln c1…c6 dash thin thick`, markers
  `url(#arr)`, `url(#arr-c1…c6)`. ER shapes: `er-ent` (rectangle), `er-weak` (draw two rects), `er-attr` (ellipse), `er-rel`
  (diamond polygon), `er-key` text underline via `text-decoration` or a line. No hard-coded colours.

### Engine widgets — text formats

All widgets are `<div class="NAME" …>TEXT</div>`; lines starting with `//` are comments.

**Database text** (shared by `ra-calc`, `sql-run`, `trc-calc`, `fk-cascade`): a table header line `Name(a, b, c)` followed by
one row per line, values separated by `|` (or `,`); numbers are numbers, `NULL` is NULL, quotes are optional for strings.
A blank line or the next header ends a table. Instead of repeating a database, put it once in
`<script type="text/plain" class="db-data" id="uni">…</script>` and give the widget `data-db="uni"` (the widget body can still add
tables). The queries come after a line `---`.

**db-rel.js**
1. **RA calculator** `<div class="ra-calc" data-db="uni">--- \n query</div>` → result table, operator tree, per-step
   intermediate results. Syntax (Unicode or ASCII): `σ[cond](R)` / `select[cond](R)`, `π[a, b](R)` / `project[…]`,
   `ρ[S](R)` / `ρ[S(x, y)](R)` / `rename[…]`, binary `∪ union`, `∩ intersect`, `− - minus`, `× cross`, `⋈ join` (natural),
   `⋈[cond]` (theta), `÷ divide`, `⟕ ljoin`, `⟖ rjoin`, `⟗ fjoin`, `⋉ semijoin`, `▷ antijoin`; `γ[g; count(*) as n](R)`
   aggregation; `T ← expr` (or `T := expr`) assignment lines. Binary operators are left-associative with equal precedence —
   parenthesise. Conditions: `= <> != < <= > >= and or not`, `∧ ∨ ¬`, string constants in quotes.
2. **SQL runner** `<div class="sql-run" data-db="uni">--- \n SELECT …;</div>` → editable query box, result table, optional
   `data-steps="1"` showing FROM/WHERE/GROUP/HAVING/SELECT intermediates. Several queries separated by `;` give tabs.
3. **Relational calculus** `<div class="trc-calc" data-db="uni">--- \n { t.name | Student(t) and exists s (Enroll(s) and s.sid = t.sid) }</div>`
   TRC: `{ t | … }` or `{ t.a, s.b | … }`, `R(t)` or `t ∈ R`, `exists v (…)`, `forall v (…)`, `∃ ∀ ∧ ∨ ¬ ⇒`, `implies`.
   DRC: `{ <x, y> | exists z (Student(x, y, z) and z = 'CS') }`. Evaluated over the active domain; reports unsafe queries.
4. **FK cascade** `<div class="fk-cascade" data-delete="Emp: eid=2">` body: tables + lines `fk Emp(mgr) -> Emp(eid) on delete cascade`
   → step-by-step deletions / nullifications / rejection.

**db-fd.js**
5. **FD calculator** `<div class="fd-calc" data-show="closure keys superkeys cover nf equiv project" data-x="AB" data-g="…" data-sub="ABC">`
   body: `R(A, B, C, D)` line (optional; default = all attributes mentioned) then FDs, one per line or `;`-separated: `AB -> C`,
   `A → BC`, `emp_id, dept -> salary`. Output: closure of data-x, all candidate keys, prime attributes, number of superkeys,
   minimal cover with steps, highest normal form with violations, equivalence with data-g, FDs projected onto data-sub.
6. **Decomposition** `<div class="decomp-calc" data-into="AB; BC; CD" data-algo="bcnf|3nf">` body: as fd-calc → chase tableau
   steps, lossless verdict, dependency-preservation per FD, NF of each part; with data-algo it runs the algorithm instead.

**db-store.js**
7. **Index / file calculator** `<div class="idx-calc" data-mode="file|order|height" data-b="1024" data-r="100" data-n="30000" data-k="9" data-p="6" data-pr="7">`
   → blocking factor, blocks, binary-search cost, primary / clustering / secondary index sizes, multilevel levels and costs; B /
   B+ orders; min/max height for n keys. Unknown attributes are shown as inputs the reader can change.
8. **B / B+ tree simulator** `<div class="bpt-sim" data-kind="bplus|btree" data-order="4" data-leaf="3" data-bias="left" data-ops="10 20 5 6 12 30 7 17 d6">`
   → stepper through insertions (`d6` = delete 6), SVG per step, split / merge notes, final node / level counts.
9. **Extendible hashing** `<div class="hash-sim" data-bucket="2" data-bits="lsb|msb" data-keys="16 4 6 22 24 10 31 7 9 20 26">`
   → directory + buckets per step, global/local depth, splits and doublings.
10. **ER mapper** `<div class="er-map">` body lines: `entity Student(sid*, name, {phone}, address(street, city), [age])`
    (`*` key, `{}` multivalued, `()` composite, `[]` derived), `weak entity Dependent(dname*) owner Employee via has`,
    `rel Enroll(Student N total, Course M partial; grade)`, `isa Person -> Student, Teacher (disjoint total)`. Output: tables
    with keys / FKs, minimum number of tables, which merges were applied.

**db-tx.js**
11. **Schedule analyser** `<div class="sched-calc" data-show="csr vsr rec 2pl">R1(A) W2(A) W1(A) C1 C2</div>` → operation timeline
    grid, conflicting pairs, precedence graph SVG, CSR + all equivalent serial orders, VSR (with witness order), reads-from,
    recoverable / cascadeless / strict with the offending pair, 2PL / strict 2PL / rigorous feasibility with a lock placement.
12. **Schedule counter** `<div class="sched-count">T1: R(A) W(A)\nT2: R(A) W(A)</div>` → total interleavings, how many are
    serial, CSR, VSR, recoverable, cascadeless, strict (commits optional), with a browsable list.
13. **Timestamp simulator** `<div class="ts-sim" data-rule="basic|thomas" data-ts="T1=5 T2=10">schedule</div>` → per-operation
    trace with R-TS / W-TS changes, rollbacks and ignored writes.
14. **Deadlock prevention** `<div class="dl-sim" data-scheme="wait-die|wound-wait|both" data-ts="T1=5 T2=10 T3=15">` body: lock
    requests `T2 X(A)`, `T1 S(B)`, `T2 req X(B)` … → wait / die / wound decisions and a wait-for graph.
15. **Log recovery** `<div class="log-recover">` body: log lines `<T1 start>`, `<T1, A, 10, 20>`, `<T1 commit>`,
    `<checkpoint {T2}>`, `CRASH` → undo list, redo list, final values (immediate update with undo/redo).

**db-core.js**
16. **Drill** `<div class="drill" data-options="A|B" data-title="…"><div class="drill-item" data-a="A" data-why="…">…</div>…</div>`.
