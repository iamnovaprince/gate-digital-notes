# GATE CSE — Engineering Mathematics (Linear Algebra + Calculus) Notes · Build Blueprint

This file is the build plan for the HTML notes in this folder. Open `index.html` to study. This file
records how the notes were planned, what each chapter must contain, the single source of truth for the
facts that several chapters repeat, and the shared conventions. Probability, statistics and discrete
mathematics are separate GATE sections and are NOT covered here.

Official syllabus (GATE CSE, Section 1: Engineering Mathematics, the two parts covered here):
> **Linear Algebra:** Matrices, determinants, system of linear equations, eigenvalues and eigenvectors, LU decomposition.
> **Calculus:** Limits, continuity and differentiability, Maxima and minima, Mean value theorem, Integration.

## Syllabus → chapter map

| Syllabus phrase | Chapter file |
|---|---|
| Matrices (types, algebra, special matrices, trace, transpose, inverse properties, elementary operations, rank) | `01-matrices.html` |
| Determinants (expansion, properties, special determinants, adjoint, inverse, Cramer's rule, geometry) | `02-determinants.html` |
| System of linear equations (+ the vector-space ideas GATE asks with it: span, independence, basis, dimension, null space, rank–nullity) | `03-linear-systems.html` |
| Eigenvalues and eigenvectors (+ Cayley–Hamilton, diagonalisation, similarity, special matrices, definiteness) | `04-eigenvalues.html` |
| LU decomposition (Doolittle, Crout, Cholesky, PA = LU, solving, cost) | `05-lu-decomposition.html` |
| Limits | `06-limits.html` |
| Continuity and differentiability | `07-continuity-differentiability.html` |
| Maxima and minima | `08-maxima-minima.html` |
| Mean value theorem (+ Rolle, Cauchy, Taylor) | `09-mean-value-theorems.html` |
| Integration | `10-integration.html` |
| Revision: formula sheet, master tables, traps, mixed mock test | `11-exam-toolkit.html` |

## Phases

| Phase | Output | Status |
|---|---|---|
| 1. Decompose syllabus | this file: chapter map, ownership, checklists, master facts, contract | done |
| 2. Design system + engine | `assets/em.css`, `assets/em.js` (shell, KaTeX, plot engine, matrix engine, labs), `tools/check_page.py`, `tools/check_widgets.js`, `tools/emcalc.js`, `_template.html` | done |
| 3. Linear algebra chapters | `01`–`05`, written one at a time | done |
| 4. Calculus chapters | `06`–`10`, written one at a time | done |
| 5. Revision + hub | `11-exam-toolkit.html` (formula sheets, 4 flowcharts, theorem table, 50 traps, timed 32-question mock with GATE marking), `index.html` | done |
| 6. QA | structure check on all pages, zero KaTeX errors, zero console errors, every widget renders, light/dark check, every answer recomputed, tables cross-checked against the master facts below | done: both checkers pass on all 12 pages; 0 KaTeX errors, 0 widget errors, 0 SVG labels outside their figure; mock grading, save/restore and auto-submit tested; light and dark checked |

## Standard chapter anatomy (every chapter, in this order)

1. **Hero**: chapter number, title, lede, chips (syllabus line, GATE weight, reading time).
2. **Exam radar**: what GATE asks from this chapter, with a relative-frequency bar per pattern.
3. **Concept sections** (`<section id>` + `<h2>`): definition → intuition → picture → table → worked example → trap.
4. **Interactive widgets**: at least two per chapter (engine widgets, or inline vanilla JS using `window.EM`).
5. **Worked GATE-style problems**: at least 10, 1-mark and 2-mark, MCQ / MSQ / NAT, full step-by-step solutions.
6. **Practice set**: 15–20 click-to-check questions with hidden solutions.
7. **Traps**: the mistakes that cost marks (a dedicated section or callout cluster).
8. **Quick revision**: 15–25 one-liners for the night before the exam.

## Content rules

- Accuracy over volume. Every number in every worked example and question is recomputed with
  `node tools/emcalc.js …` (exact fractions; see its header) or plain Python with `fractions.Fraction` before it is written down.
- Validation per page: `python tools/check_page.py FILE` and `node tools/check_widgets.js FILE` must both print OK.
- Standard references: Strang (Linear Algebra), Kreyszig / Grewal (Engineering Mathematics), Apostol / Thomas (Calculus).
  Where books differ (e.g. "Doolittle vs Crout" naming, whether "maximum" means local or global), say so and state the convention GATE uses.
- Do not attach a GATE year to a question unless certain; label questions "GATE-style" or "PYQ pattern".
- Every shortcut gets a one-line reason (why it works) and its conditions (when it fails).
- Every chapter has at least 4 visuals (SVG figures or engine plots) and at least 2 interactive widgets.
- Every chapter ends with traps and a quick-revision list.

## Topic ownership (to avoid duplication: the owner teaches it, others link to it)

| Topic | Owner | Others |
|---|---|---|
| Elementary row/column operations, elementary matrices | 01 | 02 (effect on det), 03 (elimination) |
| Rank (minors, echelon form, rank inequalities) | 01 | 03 (consistency), 04 (rank & zero eigenvalues) |
| Inverse: properties, 2×2 formula, special inverses | 01 | 02 (adjoint method), 03 (Gauss–Jordan) |
| Adjoint & cofactors | 02 | 04 (eigenvalues of adj A) |
| Orthogonal / unitary matrices | 01 | 04 (eigenvalues on unit circle) |
| Vector spaces, span, independence, basis, rank–nullity | 03 | 04 (eigenspaces) |
| Gaussian elimination | 03 | 05 (LU is elimination recorded) |
| Eigenvalues of every special matrix, Cayley–Hamilton, diagonalisation, definiteness | 04 | 05 (Cholesky needs SPD) |
| Standard expansions (Maclaurin series table) | 06 (as a limit tool) | 09 (theory: Taylor's theorem with remainder) |
| L'Hôpital's rule | 06 | 09 (proof via Cauchy MVT) |
| Intermediate value theorem | 07 | 09 (contrast with MVT) |
| Derivative rules & table | 07 | 08, 09, 10 |
| Increasing / decreasing, concavity | 08 | 09 (proof via LMVT) |
| Partial derivatives (as needed for two-variable extrema) | 08 | 10 (multiple integrals) |
| Riemann sums, FTC, Leibniz rule, improper integrals, Gamma/Beta, multiple integrals | 10 | — |

## Per-chapter checklists

### 01 · Matrices
Definition, order, notation a_ij; types (row, column, square, rectangular, zero, identity, scalar, diagonal,
upper/lower triangular, strictly triangular, symmetric, skew-symmetric, Hermitian, skew-Hermitian, orthogonal,
unitary, normal, idempotent, nilpotent (index), involutory, periodic, tridiagonal, band, permutation, stochastic,
circulant, Toeplitz, block/partitioned, all-ones J); equality, addition, scalar multiplication, multiplication
(conditions, row-by-column, column view, outer-product view, cost m·n·p multiplications), non-commutativity,
AB = 0 with A, B ≠ 0, cancellation fails, (A+B)² ≠ A²+2AB+B² unless AB = BA, commuting matrices;
transpose & conjugate transpose rules ((AB)^T = B^T A^T …); every square matrix = symmetric + skew-symmetric
(unique), and Hermitian + skew-Hermitian; diagonal of skew-symmetric = 0, of skew-Hermitian = purely imaginary;
products of symmetric matrices (AB symmetric iff AB = BA), A^T A and A A^T symmetric; trace (linearity,
tr(AB) = tr(BA) even for rectangular A_{m×n}, B_{n×m}; tr(ABC) cyclic not arbitrary; tr(A^T A) = Σ a_ij²);
powers of matrices (patterns: idempotent, nilpotent, rotation, [[1,1],[0,1]]^n, diagonal, A² = kA ⇒ A^n = k^{n−1}A,
binomial expansion when matrices commute, (I + N)^n with N nilpotent); inverse (definition, uniqueness, 2×2 formula,
(AB)^{-1} = B^{-1}A^{-1}, (A^T)^{-1}, (kA)^{-1}, inverse of diagonal / triangular / orthogonal / permutation /
block-diagonal, (I − N)^{-1} = I + N + N² + … for nilpotent N, sum of singular can be non-singular and vice versa);
elementary operations & elementary matrices (three types, their inverses, det of each), row-equivalence;
rank (definition via largest non-zero minor and via number of pivots in echelon form, row rank = column rank,
rank of special matrices: uv^T = 1, J = 1, zero = 0, identity = n; rank inequalities: rank(AB) ≤ min,
rank(A+B) ≤ rank A + rank B, Sylvester rank(A)+rank(B)−n ≤ rank(AB), rank(A^T A) = rank(A),
rank(A) ≤ min(m, n), full rank); counting problems (number of symmetric / skew-symmetric / diagonal /
upper-triangular matrices with entries from a k-set, number of 2×2 0/1 invertible matrices = 6);
matrices from formulas (a_ij = i − j is skew-symmetric, a_ij = (i − j)³ skew-symmetric, sum of all entries);
adjacency matrix connection (A² counts walks of length 2, A^k walks of length k, a permutation-matrix inverse).
Widgets: matrix calculator (`matcalc`), multiplication-view explorer or 2×2 transformation lab (`mat2d`).

### 02 · Determinants
Definition (2×2, 3×3 Sarrus, cofactor/Laplace expansion along any row/column, permutation (Leibniz) formula
with n! terms); minors, cofactors, sign pattern; properties (transpose, row swap, scaling a row, |kA| = k^n|A|,
adding multiple of a row, two equal/proportional rows, zero row, linearity in one row (splitting),
|AB| = |A||B|, |A^n| = |A|^n, |A^{-1}| = 1/|A|, |A^T| = |A|, |A + B| ≠ |A| + |B|); special determinants
(triangular/diagonal = product of diagonal, block triangular = product of block dets, skew-symmetric of odd order = 0,
orthogonal = ±1, idempotent ∈ {0,1}, nilpotent = 0, involutory = ±1, Vandermonde = Π(x_j − x_i),
circulant 3×3, all-ones J = 0 for n ≥ 2, J − I, aI + bJ: (a)^{n−1}(a + nb), tridiagonal recurrence,
anti-diagonal (exchange) matrix: (−1)^{n(n−1)/2}, permutation matrix: sign of permutation);
factor theorem for determinants with variables ((a − b)(b − c)(c − a) type), evaluation tricks
(row/column operations to create zeros, take common factors, R1 → R1 + R2 + R3 when rows sum equal);
row/column operations GATE-style ("add row 3 to row 2, subtract column 3 from column 1: new det?");
adjoint (definition = transpose of cofactor matrix, A·adj A = |A| I, adj A for 2×2,
|adj A| = |A|^{n−1}, adj(adj A) = |A|^{n−2} A, |adj(adj A)| = |A|^{(n−1)²}, adj(AB) = adj B adj A,
adj(kA) = k^{n−1} adj A, adj(A^T) = (adj A)^T, adj of a singular matrix has rank ≤ 1 (rank 1 when rank A = n−1, 0 when rank A ≤ n−2));
inverse via adjoint A^{-1} = adj A / |A|; singular vs non-singular and all equivalent conditions;
Cramer's rule (formula, when it applies, D = 0 cases: D = 0 and all D_i = 0 ⇒ infinite or none — careful);
geometry: |det| = area of parallelogram / volume of parallelepiped, sign = orientation, area of a triangle
from vertices, collinearity test, det = product of eigenvalues (link to 04); determinant of a rank-1 update
(matrix determinant lemma: det(I + uv^T) = 1 + v^T u) as a GATE-useful trick.
Widgets: 2×2 area lab (`mat2d`), cofactor expansion stepper / calculator (`matcalc` with det steps).

### 03 · Systems of linear equations & vector spaces
Matrix form Ax = b, augmented matrix [A|b]; geometric picture (2 lines, 3 planes: unique / infinite / none,
all plane configurations); Gaussian elimination (forward elimination, back substitution), Gauss–Jordan,
echelon (REF) and reduced (RREF) forms, pivots, pivot and free variables, operation counts ~ n³/3;
Rouché–Capelli consistency theorem (rank A = rank [A|b] = n unique; = r < n infinite with n − r free parameters;
rank A < rank [A|b] none); homogeneous systems (always consistent, trivial solution, non-trivial iff rank < n,
iff det = 0 for square A; m < n ⇒ non-trivial always exists; solution set is a subspace of dimension n − rank);
non-homogeneous: x = x_p + x_h, solution set never a subspace (unless b = 0), if two solutions then infinitely many;
parameter questions (for which k / λ, μ does the system have unique / infinite / no solution);
m vs n statements (m < n: never unique; may be inconsistent; m > n: may still be consistent);
vector space axioms (just enough), subspace test (contains 0, closed under + and scalar ·), examples and non-examples
(lines through origin, {x : x1 + x2 + x3 = 0}, {x : x1 + x2 = 1} not a subspace, union of subspaces usually not);
linear combination, span, linear independence (definition, test by rank/det, any set with 0 is dependent,
more than n vectors in R^n are dependent), basis, dimension (dim of R^n, of symmetric n×n = n(n+1)/2,
of skew-symmetric = n(n−1)/2, of polynomials of degree ≤ n = n+1, of upper-triangular), coordinates;
four fundamental subspaces (column space, row space, null space, left null space, their dimensions r, r, n − r, m − r),
rank–nullity theorem, orthogonality of row space and null space; linear transformations (matrix of a map,
kernel, image, one-one iff kernel = {0}, onto iff rank = m), examples (rotation, projection, reflection);
iterative methods (Jacobi / Gauss–Seidel) only as a one-paragraph "not in current syllabus" note.
Widgets: row-reduction stepper (`rref-lab`) with consistency verdict, 3-plane / 2-line picture (SVG or `plot`).

### 04 · Eigenvalues & eigenvectors
Definition Av = λv, v ≠ 0; geometric meaning (directions only stretched); characteristic equation det(A − λI) = 0,
characteristic polynomial coefficients (λ^n − (tr A)λ^{n−1} + … + (−1)^n det A; for 3×3: λ³ − tr λ² + (sum of principal
2×2 minors) λ − det); 2×2 shortcut λ² − (tr)λ + det = 0; eigenspace = null space of A − λI;
algebraic vs geometric multiplicity (1 ≤ GM ≤ AM), defective matrices; eigenvectors for distinct eigenvalues are
independent; properties: Σλ = trace, Πλ = det, singular ⇔ 0 is an eigenvalue, number of non-zero eigenvalues vs rank
(rank ≥ number of non-zero eigenvalues counted with AM; equal for diagonalisable matrices), eigenvalues of
A^T, A^k, A^{-1}, kA, A + kI, p(A), adj A, P^{-1}AP (same eigenvalues, eigenvector P^{-1}v), AB vs BA (same non-zero eigenvalues);
eigenvalues of special matrices: triangular/diagonal (diagonal entries), real symmetric (real, orthogonal eigenvectors,
always diagonalisable), Hermitian (real), skew-symmetric / skew-Hermitian (0 or purely imaginary), orthogonal / unitary
(|λ| = 1), idempotent (0 or 1, rank = trace), nilpotent (all 0), involutory (±1), rank-1 uv^T (v^T u and 0 with
multiplicity n−1), all-ones J_n (n, 0…0), aI + bJ (a + nb, a … a), J − I (n − 1, −1 …), permutation & exchange matrices,
rotation matrix (e^{±iθ}), stochastic matrix (1 is an eigenvalue), block-triangular (union of blocks' eigenvalues),
circulant (DFT), 2×2 [[a, b],[b, a]] (a ± b); complex eigenvalues of real matrices come in conjugate pairs;
real matrix of odd order has at least one real eigenvalue; Cayley–Hamilton theorem (statement, A^{-1} via CH,
reducing A^n, minimal polynomial and diagonalisability); similarity and diagonalisation (A = PDP^{-1}, conditions,
A^n = PD^nP^{-1}, symmetric ⇒ orthogonal diagonalisation A = QΛQ^T); spectral radius; quadratic forms and
definiteness (all eigenvalues > 0 ⇔ positive definite ⇔ all leading principal minors > 0 for symmetric matrices;
semi-definite; indefinite), eigenvector "checking" trick (multiply A·v, see if it is a multiple of v);
Gershgorin discs (quick bound, one paragraph); power method (one paragraph); singular values (one paragraph, not syllabus).
Widgets: 2×2 eigen-direction lab (`mat2d`), matrix calculator with eigen panel (`matcalc`), eigenvalue-property drill.

### 05 · LU decomposition
Idea (A = LU, L lower, U upper, elimination multipliers stored in L); Doolittle (l_ii = 1) with entry formulas;
Crout (u_ii = 1) with entry formulas; LDU and its uniqueness, relation Crout = (LD)(U'), Doolittle = L(DU');
existence and uniqueness (all leading principal minors non-zero ⇔ LU without pivoting for invertible A;
counter-example [[0,1],[1,0]]); partial pivoting and PA = LU, permutation matrix bookkeeping;
solving Ax = b: Ly = b forward substitution, Ux = y back substitution, multiple right-hand sides, inverse via LU,
determinant via LU (product of u_ii, sign from P); Cholesky A = LL^T for symmetric positive-definite (formulas,
l_jj = √(a_jj − Σ l_jk²)), failure of Cholesky signals not PD; costs: LU ~ 2n³/3 flops (≈ n³/3 multiplications),
each solve ~ 2n² flops, Cholesky ~ n³/3 flops; tridiagonal (Thomas algorithm, O(n)) one paragraph;
LU of 2×2 general symbolic formulas for speed (Doolittle: l21 = c/a, u22 = d − bc/a; Crout: l11 = a, l21 = c,
l22 = d − bc/a, u12 = b/a); GATE-style questions: find a given entry of L or U, find x after LU, which matrices
have an LU, number of operations.
Widgets: LU lab (`lu-lab`, Doolittle / Crout / Cholesky, step-by-step with solve), matrix calculator.

### 06 · Limits
Intuition and ε–δ definition (just enough to read it), left-hand and right-hand limits, existence; limit laws;
standard limits (sin x / x, tan x / x, (1 − cos x)/x², (e^x − 1)/x, (a^x − 1)/x, ln(1 + x)/x, (1 + x)^{1/x},
(1 + a/x)^x, (x^n − a^n)/(x − a), ((1 + x)^n − 1)/x, x^{1/x} → 1 at ∞, x ln x → 0 at 0⁺, x^x → 1 at 0⁺);
indeterminate forms (0/0, ∞/∞, 0·∞, ∞ − ∞, 1^∞, 0^0, ∞^0) and the conversion for each;
algebraic manipulation (factorise, rationalise, divide by highest power), rational functions at ∞ (degree rule);
L'Hôpital's rule (statement, conditions, repeated use, when it fails or cycles: (x + sin x)/x, √(x²+1)/x);
series expansions as a limit tool (Maclaurin table: e^x, sin, cos, tan, ln(1+x), (1+x)^n, arcsin, arctan, sinh, cosh);
1^∞ form: lim f^g = e^{lim g(f − 1)}; 0^0, ∞^0 via logs; sandwich (squeeze) theorem (x sin(1/x), sin x / x at ∞);
limits that do not exist (sin(1/x), 1/x at 0, e^{1/x} at 0, [x] at integers, |x|/x, oscillation); floor / ceiling /
fractional-part limits; limits at infinity and growth-rate ladder (ln n ≪ n^ε ≪ n^k ≪ a^n ≪ n! ≪ n^n, Stirling);
limits of sequences (n^{1/n}, (1 + 1/n)^n, (n!)^{1/n}/n → 1/e, Riemann-sum limits → link to 10); limits of the
form Σ / n² etc.; two-variable limits (path dependence, one paragraph).
Widgets: limit explorer (`plot` with `limit` table + zoom), series lab (`series-lab`) to expand numerator/denominator.

### 07 · Continuity & differentiability
Continuity at a point (three conditions), on an interval, one-sided continuity; algebra of continuous functions,
composition; types of discontinuity (removable, jump (first kind), infinite, oscillatory (second kind)) with pictures;
classic functions (|x|, [x], {x}, sgn x, sin(1/x), x sin(1/x), x² sin(1/x), Dirichlet function, x·Dirichlet continuous only
at 0, Thomae idea one line); finding parameters for continuity of piecewise functions; properties of continuous functions
on [a, b] (boundedness, extreme value theorem, intermediate value theorem and its GATE use: f(y) = f(y + 1) type,
root location); differentiability (definition via limit, LHD and RHD, geometric meaning: tangent, corner, cusp,
vertical tangent), differentiable ⇒ continuous, not conversely; differentiability of |f(x)|, max/min of functions,
x^n|x|, x|x| (differentiable at 0), |x|³, [x] and {x}, x^a sin(1/x) by exponent a (continuous / differentiable /
C¹ thresholds), counting non-differentiable points (|x − 1| + |x − 2|, |x² − 3x + 2|, max(x, x²), |sin x| on an interval);
finding a, b so that a piecewise function is differentiable; derivative rules (sum, product, quotient, chain),
standard derivatives table, implicit, parametric (dy/dx = (dy/dt)/(dx/dt), second derivative of parametric),
logarithmic differentiation (x^x, x^{sin x}), derivatives of inverse functions and inverse trig, higher-order
derivatives and Leibniz's rule for (uv)^{(n)}, n-th derivatives of standard functions; Darboux property of
derivatives (one line); even/odd and derivative parity (derivative of even is odd: the GATE f(x) + f(−x) question);
polynomial degree questions; a function continuous everywhere but differentiable nowhere (Weierstrass, one line).
Widgets: continuity / differentiability explorer (`plot` with sliders and LHD/RHD readouts), classification drill.

### 08 · Maxima & minima
Increasing/decreasing via sign of f′ (strict vs non-strict, f′ ≥ 0 with isolated zeros still increasing: x³);
critical points (f′ = 0 or f′ undefined); local vs global (absolute) extrema; first-derivative test (sign change);
second-derivative test (f″ < 0 max, f″ > 0 min, f″ = 0 inconclusive) and the higher-order test (first non-vanishing
derivative: even order ⇒ extremum, odd order ⇒ inflection); global extrema on [a, b] (critical points + endpoints,
closed-interval method), on open intervals / R (may not exist); extreme value theorem; concavity and points of
inflection (f″ changes sign; f″ = 0 not sufficient: x⁴); counting extrema (3x⁴ − 16x³ + 24x² + 37 has exactly one),
cubic: two extrema iff discriminant of f′ > 0, extrema of polynomials, of |f|, of functions with |x| or max/min,
of x^x, x^{1/x}, x e^{−x}, ln x / x, sin x + cos x (a sin + b cos: ±√(a²+b²)), x + 1/x; AM–GM as a shortcut;
optimisation word problems (rectangle of max area with fixed perimeter, box from a sheet, closest point on a line,
cylinder in a sphere, etc.); functions of two variables: partial derivatives, stationary points f_x = f_y = 0,
Hessian test with r = f_xx, s = f_xy, t = f_yy (rt − s² > 0 & r < 0 max, r > 0 min; rt − s² < 0 saddle;
= 0 inconclusive), examples (x² + y², x² − y² saddle, x³ + y³ − 3axy, x⁴ + y⁴); Lagrange multipliers (method,
one or two examples); constrained extremum by substitution.
Widgets: extrema explorer (`plot` with `critical`, derivative curve, sign chart), two-variable surface contour (SVG or `plot` levels), optimisation slider demo.

### 09 · Mean value theorems
Rolle's theorem (statement, conditions, geometric meaning, find c, conditions that fail: |x| on [−1, 1],
x^{2/3}, discontinuous endpoints), consequence: between two roots of f lies a root of f′ (root counting:
f with n distinct real roots ⇒ f′ has ≥ n − 1; e^x = 1 + x has one root), Lagrange MVT (statement,
geometric meaning: tangent parallel to the secant, find c: quadratic gives midpoint, x(x−1)(x−2) on [0, 1/2] gives
1 − √21/6, cubic x³ on [a, b], ln x, √x, e^x), bounds from LMVT (if m ≤ f′ ≤ M then m(b − a) ≤ f(b) − f(a) ≤ M(b − a);
f(−3) = 7, f′ ∈ [−2, 1] ⇒ f(3) ≤ 13), inequalities (sin x ≤ x, e^x ≥ 1 + x, ln(1 + x) ≤ x, |sin a − sin b| ≤ |a − b|),
f′ = 0 ⇒ constant, f′ = g′ ⇒ differ by a constant, f′ > 0 ⇒ increasing (proof); Cauchy MVT (statement, find c,
geometric meaning for parametric curves, proof of L'Hôpital); Taylor's theorem with Lagrange remainder,
Maclaurin's theorem, error bounds (how many terms for a given accuracy), Taylor polynomial of a function at a point,
MVT for integrals (average value: f(c) = (1/(b − a))∫f), relation between IVT, Rolle, LMVT, Cauchy, Taylor
(a hierarchy diagram); the "c lies in (a, b), open interval" subtleties; Darboux; GATE MCQ patterns: "which function
satisfies Rolle's conditions on …", "value of c", "which statement must be true".
Widgets: MVT lab (`plot` with secant, sliding tangent and slope readouts), Rolle checker, Taylor approximation lab (`plot` with `taylor`).

### 10 · Integration
Antiderivative and indefinite integral, standard integrals table; methods: substitution (with the classic forms
f′/f → ln|f|, f′ f^n, f′ e^f), integration by parts (ILATE / LIATE, tabular method, ∫e^x(f + f′) = e^x f, cyclic integrals
∫e^{ax} sin bx), partial fractions (distinct, repeated, irreducible quadratic), trigonometric integrals (powers of
sin/cos, products to sums), standard algebraic forms (1/(x² ± a²), 1/√(a² − x²), √(x² ± a²) …); definite integrals:
Riemann sum definition, fundamental theorem of calculus (both parts), properties (linearity, reversal, additivity,
∫_a^b f(x) dx = ∫_a^b f(a + b − x) dx (King), ∫_0^a f(x) = ∫_0^a f(a − x), ∫_{−a}^{a} even/odd, ∫_0^{2a} with
f(2a − x) = ±f(x), periodic functions ∫_0^{nT} = n∫_0^T, comparison/bounds), absolute value and floor integrands
(∫|x sin x|, ∫[x], ∫|x − 1|), Wallis' formula for ∫_0^{π/2} sin^n x and sin^m cos^n, reduction formulas idea;
Leibniz rule (d/dx ∫_{a(x)}^{b(x)} f(t) dt = f(b)b′ − f(a)a′, and differentiating under the integral sign one example);
limit of a sum as an integral (lim (1/n) Σ f(k/n) = ∫_0^1 f, Σ 1/(n + k) → ln 2, Σ k²/n³ → 1/3); improper integrals
(types I and II, convergence, p-test: ∫_1^∞ x^{−p} converges iff p > 1, ∫_0^1 x^{−p} iff p < 1, comparison test,
∫_0^∞ e^{−ax}, ∫_{−∞}^{∞} e^{−x²} = √π, ∫_0^∞ sin x / x = π/2 as a known value); Gamma function (Γ(n + 1) = nΓ(n) = n!,
Γ(1/2) = √π, ∫_0^∞ x^n e^{−ax} dx = n!/a^{n+1}), Beta function and its relation to Γ, ∫_0^{π/2} sin^m cos^n via Beta;
applications: area under a curve and between curves (y = x² and y = x: 1/6), area enclosed by |x| + |y| = a etc.,
average value, volume of revolution (disc method, one or two examples), arc length (formula, one example);
multiple integrals (double integrals as iterated integrals, Fubini, change of order of integration with region sketch,
polar coordinates (dx dy = r dr dθ), triple integral of odd functions over symmetric boxes = 0 — a GATE question type);
numerical integration (trapezoidal and Simpson's 1/3 rules with error orders) as a short "earlier syllabi" section.
Widgets: Riemann-sum lab (`plot` with `riemann`, left/right/mid/trap), area-between-curves explorer, property drill.

### 11 · Exam toolkit
Master formula sheet (all tables below), every theorem in one line, traps list (40+), decision flowcharts
(system consistency, eigenvalue shortcut picker, limit-form picker, extrema procedure), mixed mock test
(30+ questions, MCQ / MSQ / NAT, timed feel, all solutions).

## Master facts (single source of truth: chapters must agree with these)

### Determinant & adjoint (A is n×n)

| Fact | Value |
|---|---|
| \|kA\| | k^n \|A\| |
| \|AB\|, \|A^T\|, \|A^{-1}\|, \|A^m\| | \|A\|\|B\|, \|A\|, 1/\|A\|, \|A\|^m |
| A · adj A = adj A · A | \|A\| I |
| \|adj A\| | \|A\|^{n−1} |
| adj(adj A) | \|A\|^{n−2} A |
| \|adj(adj A)\| | \|A\|^{(n−1)²} |
| adj(AB), adj(kA), adj(A^T), adj(A^{-1}) | adj B · adj A, k^{n−1} adj A, (adj A)^T, (adj A)^{-1} = A/\|A\| |
| rank(adj A) | n if rank A = n; 1 if rank A = n − 1; 0 if rank A ≤ n − 2 (n ≥ 2) |
| Skew-symmetric, odd n | \|A\| = 0 |
| Orthogonal / involutory / idempotent / nilpotent | ±1 / ±1 / 0 or 1 / 0 |
| Vandermonde with nodes x1 … xn | Π_{i<j} (x_j − x_i) |
| aI_n + bJ_n | a^{n−1}(a + nb) |
| Exchange (anti-identity) matrix J̃_n | (−1)^{n(n−1)/2} |
| det(I_n + uv^T) | 1 + v^T u |

### Rank

- rank A = rank A^T = rank(A^T A) = rank(A A^T); rank A ≤ min(m, n).
- rank(AB) ≤ min(rank A, rank B); rank(A + B) ≤ rank A + rank B; Sylvester: rank A + rank B − n ≤ rank(AB) (A m×n, B n×p).
- Multiplying by an invertible matrix does not change rank. rank(uv^T) = 1 for non-zero u, v.
- rank A = number of pivots = number of non-zero rows in echelon form = order of largest non-zero minor.
- Rank–nullity: rank A + nullity A = n (number of columns).

### Linear systems (A is m×n, r = rank A, r′ = rank [A | b])

| Condition | Result |
|---|---|
| r < r′ | inconsistent (no solution) |
| r = r′ = n | unique solution |
| r = r′ < n | infinitely many, n − r free parameters |
| Homogeneous Ax = 0 | always consistent; non-trivial solution iff r < n; solution space dimension n − r |
| Square A, det A ≠ 0 | unique solution for every b (Ax = 0 only trivial) |
| m < n | never a unique solution; homogeneous always has non-trivial solutions; non-homogeneous may be inconsistent |
| Two distinct solutions exist | infinitely many solutions (every point on the line through them) |

### Eigenvalue transformation table (Av = λv)

| Matrix | Eigenvalue | Eigenvector |
|---|---|---|
| A^T | λ | (generally different) |
| A^k (k ≥ 1) | λ^k | v |
| A^{-1} (A invertible) | 1/λ | v |
| kA | kλ | v |
| A + kI | λ + k | v |
| p(A), p a polynomial | p(λ) | v |
| adj A (A invertible) | \|A\|/λ | v |
| P^{-1} A P | λ | P^{-1} v |
| AB vs BA | same non-zero eigenvalues (with multiplicity); for square matrices same characteristic polynomial | — |

Sum of eigenvalues = trace; product = determinant; 3×3 characteristic polynomial:
λ³ − (tr A)λ² + (M11 + M22 + M33)λ − det A, where M_ii are the principal 2×2 minors.

### Eigenvalues of special matrices

| Matrix | Eigenvalues |
|---|---|
| Triangular / diagonal | diagonal entries |
| Real symmetric / Hermitian | all real; eigenvectors of distinct eigenvalues orthogonal; always diagonalisable |
| Real skew-symmetric / skew-Hermitian | 0 or purely imaginary |
| Orthogonal / unitary | \|λ\| = 1 (real ones are ±1) |
| Idempotent (A² = A) | 0 or 1 (and rank = trace) |
| Nilpotent (A^k = 0) | all 0 |
| Involutory (A² = I) | ±1 |
| uv^T (n×n, u, v ≠ 0) | v^T u once, 0 with multiplicity n − 1 |
| J_n (all ones) | n once, 0 (n − 1 times) |
| aI + bJ_n | a + nb once, a (n − 1 times) |
| J_n − I_n (complete-graph adjacency) | n − 1 once, −1 (n − 1 times) |
| [[a, b], [b, a]] | a + b, a − b |
| 2D rotation by θ | cos θ ± i sin θ |
| Row-stochastic | 1 is an eigenvalue; all \|λ\| ≤ 1 |
| Positive definite (symmetric) | all > 0 |

### Standard limits

| Limit | Value |
|---|---|
| sin x / x, tan x / x, sin⁻¹x / x, tan⁻¹x / x as x → 0 | 1 |
| (1 − cos x)/x² as x → 0 | 1/2 |
| (e^x − 1)/x, ln(1 + x)/x as x → 0 | 1 |
| (a^x − 1)/x as x → 0 | ln a |
| (1 + x)^{1/x} as x → 0; (1 + 1/x)^x as x → ∞ | e |
| (1 + a/x)^{bx} as x → ∞ | e^{ab} |
| (x^n − a^n)/(x − a) as x → a | n a^{n−1} |
| ((1 + x)^n − 1)/x as x → 0 | n |
| x^{1/x} as x → ∞; n^{1/n} as n → ∞ | 1 |
| x ln x, x^x as x → 0⁺ | 0, 1 |
| x^k / e^x as x → ∞ (any k); (ln x)^k / x as x → ∞ | 0 |
| (n!)^{1/n} / n as n → ∞ | 1/e |
| 1^∞ form lim f^g | e^{lim g(f − 1)} |

### Maclaurin expansions (around 0)

- e^x = 1 + x + x²/2! + x³/3! + …
- sin x = x − x³/3! + x⁵/5! − …; cos x = 1 − x²/2! + x⁴/4! − …
- tan x = x + x³/3 + 2x⁵/15 + …
- ln(1 + x) = x − x²/2 + x³/3 − … (|x| < 1, and x = 1)
- (1 + x)^n = 1 + nx + n(n − 1)x²/2! + … (|x| < 1 for non-integer n)
- 1/(1 − x) = 1 + x + x² + … (|x| < 1)
- sin⁻¹x = x + x³/6 + 3x⁵/40 + …; tan⁻¹x = x − x³/3 + x⁵/5 − …
- sinh x = x + x³/3! + …; cosh x = 1 + x²/2! + …

### Derivatives

d/dx of: x^n → n x^{n−1}; e^x → e^x; a^x → a^x ln a; ln x → 1/x; log_a x → 1/(x ln a); sin → cos; cos → −sin;
tan → sec²; cot → −csc²; sec → sec tan; csc → −csc cot; sin⁻¹x → 1/√(1 − x²); cos⁻¹x → −1/√(1 − x²);
tan⁻¹x → 1/(1 + x²); \|x\| → x/\|x\| (x ≠ 0); x^x → x^x(1 + ln x).

### Integrals

∫x^n = x^{n+1}/(n + 1) (n ≠ −1); ∫1/x = ln\|x\|; ∫e^{ax} = e^{ax}/a; ∫a^x = a^x/ln a; ∫sin = −cos; ∫cos = sin;
∫sec² = tan; ∫tan = ln\|sec x\|; ∫sec = ln\|sec x + tan x\|; ∫1/(a² + x²) = (1/a)tan⁻¹(x/a);
∫1/√(a² − x²) = sin⁻¹(x/a); ∫1/(x² − a²) = (1/2a) ln\|(x − a)/(x + a)\|; ∫1/√(x² ± a²) = ln\|x + √(x² ± a²)\|;
∫√(a² − x²) = (x/2)√(a² − x²) + (a²/2) sin⁻¹(x/a); ∫e^x(f + f′) = e^x f; ∫e^{ax} sin bx = e^{ax}(a sin bx − b cos bx)/(a² + b²).

Definite: ∫_a^b f(x) dx = ∫_a^b f(a + b − x) dx; ∫_{−a}^{a} f = 2∫_0^a f (even), 0 (odd);
∫_0^{2a} f = 2∫_0^a f if f(2a − x) = f(x), 0 if f(2a − x) = −f(x); ∫_0^{nT} f = n∫_0^T f for period T.
Wallis: ∫_0^{π/2} sin^n x dx = ∫_0^{π/2} cos^n x dx = ((n − 1)/n)((n − 3)/(n − 2))… × (π/2 if n even, 1 if n odd).
Γ(n + 1) = n!, Γ(1/2) = √π, ∫_0^∞ x^n e^{−ax} dx = n!/a^{n+1}, ∫_0^∞ e^{−x²} dx = √π/2, B(m, n) = Γ(m)Γ(n)/Γ(m + n).
∫_0^{2π} \|x sin x\| dx = 4π. ∫_0^{π/4} (1 − tan x)/(1 + tan x) dx = (1/2) ln 2.

### Extrema & MVT facts

- Second-derivative test: f′(c) = 0, f″(c) < 0 ⇒ local max; > 0 ⇒ local min; = 0 ⇒ use the first-derivative test or higher-order test.
- Two variables at a stationary point: D = f_xx f_yy − f_xy²; D > 0 and f_xx < 0 ⇒ max, D > 0 and f_xx > 0 ⇒ min, D < 0 ⇒ saddle, D = 0 ⇒ inconclusive.
- a sin x + b cos x ranges over [−√(a² + b²), √(a² + b²)].
- LMVT for a quadratic on [a, b]: c = (a + b)/2. For f = x(x − 1)(x − 2) on [0, 1/2]: c = 1 − √21/6 ≈ 0.236.
- Rolle needs: continuous on [a, b], differentiable on (a, b), f(a) = f(b). LMVT drops f(a) = f(b).

## Design system contract (for anyone adding pages)

- Page skeleton: copy `_template.html` (head with the KaTeX links, `svg.svg-defs`, `.app` wrapper, script tags).
- `<body data-page="NN">` where NN matches the `CHAPTERS` array in `assets/em.js`.
- Sections: `<section id="kebab-id"><h2>Title</h2>…</section>`; sub-heads `<h3>`. TOC, sidebar, pager are auto-built.
- Components (same as the CN / TOC notes): `.callout.def|.tip|.trap|.exam|.note|.remember|.thm|.proof`, `.formula`
  (`.f-name`, `.f-expr`, `.f-where`), `.formula-grid`, `.grid-2/.grid-3`, `.card`, `table.tbl` inside `.tbl-wrap`,
  `figure.diagram` + `figcaption`, `.widget` (`.widget-head`, `.widget-body`), `.mcq[data-answer]` (MSQ: `data-answer="A,C"`),
  `.nat[data-answer]` (range: `data-answer="0.23,0.24"`; or `data-tol`), `details.solution`, `.radar`, `.quick-rev`,
  `ol.steps`, `.chip`, `.yes` / `.no` table marks, `.vs`, `.drill`.
- **Maths is KaTeX**: inline `\( … \)`, display `\[ … \]`. Never write a raw `<` inside maths: use `\lt` (and `\gt`)
  or `&lt;`. Matrices: `\begin{bmatrix} a & b \\ c & d \end{bmatrix}`, determinants `vmatrix`, augmented
  `\left[\begin{array}{cc|c} … \end{array}\right]`. Macros available: `\R \C \N \Z \Q \adj \rank \tr \diag \nullity \Span \sgn \dd`.
  No maths inside SVG `<text>` (use Unicode there: x², √, π, ∫, λ, ≤).
- SVG: classes `box c1…c6`, `txt small|mono|muted|bold|c1…c6`, `ln c1…c6 dash`, `dotm`, markers `url(#arr)`, `url(#arr-c1…c6)`,
  `area c1…c6` (translucent fill). No hard-coded colours, so diagrams follow light/dark mode.

### Engine widgets (assets/em.js)

All are written as a `<div>` whose text content is the spec; the engine replaces it with the live widget.
See the comment block at the top of `em.js` and the live examples in `_template.html` for the exact syntax.

- `<div class="plot">`: function plotter (functions, points, holes, asymptotes, tangent, secant, area,
  Riemann sums, critical points, roots, Taylor polynomials, sequences, sliders, live readouts, limit tables).
- `<div class="mat2d" data-m="a,b;c,d">`: 2×2 linear-map lab (grid, unit square → parallelogram,
  det as area, eigen-directions, test vector v and Av, presets).
- `<div class="matcalc" data-m="rows;separated">`: exact (fraction) matrix calculator: det (with cofactor steps), rank,
  inverse, adjoint, RREF, transpose, trace, A^k, characteristic polynomial, eigenvalues (numeric, complex allowed), LU.
- `<div class="rref-lab" data-m="…" data-aug="k">`: Gaussian/Gauss–Jordan stepper with consistency verdict.
- `<div class="lu-lab" data-m="…" data-b="…" data-method="doolittle|crout|cholesky">`: LU step-by-step and solve.
- `<div class="series-lab" data-f="expr" data-a="0" data-n="6">`: Taylor coefficients of an expression (exact-looking fractions).
- `<div class="drill" data-options="A|B|C">` with `.drill-item[data-a][data-why]`: classification drill.
- `window.EM` exposes helpers for inline page scripts: `EM.compile(expr)`, `EM.typeset(node)`, `EM.Frac`,
  `EM.texMatrix(rows)`, `EM.det`, `EM.rank`, `EM.rref`, `EM.inverse`, `EM.charPoly`, `EM.eigen`, `EM.lu`, `EM.taylor`.
