/* =====================================================================
   GATE CSE · DSA notes — data-structure widgets (needs dsa-core.js)
     .sort-sim    sorting visualiser (bars, steps, counters, pass table)
     .bst-sim     BST / AVL insert, delete, search, traversals, rotations
     .heap-sim    binary heap (max / min; insert / Floyd build; extract; heap sort)
     .hash-sim    hashing (chaining, linear, quadratic, double)
     .expr-sim    infix → postfix / prefix, postfix / prefix evaluation
     .sq-sim      stack, queue, circular queue, deque, priority queue, stack permutation
     .ll-sim      singly / doubly / circular linked list operations
     .tree-build  binary tree from traversals or a level-order array
     .arr-addr    n-D array address (row / column major)
     .bits-calc   two's complement / unsigned / shifts
     .rec-sim     recursion tracer (call tree, counts, depth, output)
   Pure functions on DSA.eng.ds for tools/test_ds.js.
   ===================================================================== */
(function () {
  "use strict";
  var D = window.DSA, U = D.util;
  var $ = U.$, $$ = U.$$, el = U.el, esc = U.esc, fmt = U.fmt, nums = U.nums, toks = U.toks;

  function stepArea(body) {
    var wrap = el("div", { class: "step-area" });
    wrap.innerHTML = '<div class="sa-view"></div><div class="step-note"></div><div class="sa-ctl"></div><div class="sa-extra"></div>';
    body.appendChild(wrap);
    return { view: $(".sa-view", wrap), note: $(".step-note", wrap), ctl: $(".sa-ctl", wrap), extra: $(".sa-extra", wrap) };
  }
  function runStepper(area, frames, render, opt) {
    area.ctl.innerHTML = "";
    return D.stepper(area.ctl, frames.length, function (i) { render(frames[i], i); }, opt);
  }
  function cellsHTML(arr, cls, opt) {
    opt = opt || {};
    var base = opt.base == null ? 0 : opt.base;
    return '<div class="cells indexed' + (opt.ptr ? " has-ptr" : "") + '">' + arr.map(function (v, i) {
      var c = cls ? cls(i) : "";
      var p = opt.ptr ? opt.ptr(i) : "";
      return '<span class="' + (c || "") + (p ? " ptr" : "") + '" data-i="' + (i + base) + '"' + (p ? ' data-ptr="' + esc(p) + '"' : "") + ">" + (v == null ? "" : esc(v)) + "</span>";
    }).join("") + "</div>";
  }
  function err(body, msg) { body.innerHTML = '<div class="w-err">' + esc(msg) + "</div>"; }

  /* ================================================================
     SORTING
     ================================================================ */
  function sortTrace(input, algo) {
    var a = input.slice(), n = a.length, frames = [], passes = [], comps = 0, swaps = 0, done = {};
    function F(o) {
      o.a = a.slice(); o.c = comps; o.s = swaps; o.done = Object.keys(done).map(Number);
      frames.push(o);
    }
    function P(label) { passes.push({ label: label, a: a.slice() }); }
    function sw(i, j) { var t = a[i]; a[i] = a[j]; a[j] = t; }
    F({ note: "Initial array." });
    if (algo === "bubble") {
      for (var i = 0; i < n - 1; i++) {
        var swapped = false;
        for (var j = 0; j < n - 1 - i; j++) {
          comps++;
          F({ cmp: [j, j + 1], note: "Pass " + (i + 1) + ": compare a[" + j + "] = " + a[j] + " with a[" + (j + 1) + "] = " + a[j + 1] + "." });
          if (a[j] > a[j + 1]) { sw(j, j + 1); swaps++; swapped = true; F({ swp: [j, j + 1], note: "Out of order → swap." }); }
        }
        done[n - 1 - i] = 1;
        P("Pass " + (i + 1));
        F({ note: "End of pass " + (i + 1) + ": the largest remaining value has bubbled to index " + (n - 1 - i) + (swapped ? "." : ". No swap in this pass → stop early.") });
        if (!swapped) break;
      }
      for (var k = 0; k < n; k++) done[k] = 1;
    } else if (algo === "selection") {
      for (var i2 = 0; i2 < n - 1; i2++) {
        var m = i2;
        for (var j2 = i2 + 1; j2 < n; j2++) {
          comps++;
          F({ cmp: [m, j2], piv: m, note: "Pass " + (i2 + 1) + ": current minimum a[" + m + "] = " + a[m] + " vs a[" + j2 + "] = " + a[j2] + "." });
          if (a[j2] < a[m]) m = j2;
        }
        if (m !== i2) { sw(i2, m); swaps++; F({ swp: [i2, m], note: "Swap the minimum into position " + i2 + "." }); }
        else F({ piv: i2, note: "Minimum already at position " + i2 + " (no swap)." });
        done[i2] = 1;
        P("Pass " + (i2 + 1));
      }
      done[n - 1] = 1;
    } else if (algo === "insertion") {
      done[0] = 1;
      for (var i3 = 1; i3 < n; i3++) {
        var key = a[i3], j3 = i3 - 1;
        F({ piv: i3, note: "Pass " + i3 + ": insert key = " + key + " into the sorted prefix a[0.." + (i3 - 1) + "]." });
        while (j3 >= 0) {
          comps++;
          F({ cmp: [j3, j3 + 1], note: "Compare a[" + j3 + "] = " + a[j3] + " with key " + key + "." });
          if (a[j3] > key) { a[j3 + 1] = a[j3]; swaps++; a[j3] = key; F({ swp: [j3, j3 + 1], note: a[j3 + 1] + " > key → shift it right." }); j3--; }
          else break;
        }
        a[j3 + 1] = key;
        P("Pass " + i3);
      }
      for (var k3 = 0; k3 < n; k3++) done[k3] = 1;
    } else if (algo === "merge") {
      var ms = function (lo, hi) {
        if (lo >= hi) return;
        var mid = Math.floor((lo + hi) / 2);
        ms(lo, mid); ms(mid + 1, hi);
        var L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1), x = 0, y = 0, k = lo;
        F({ range: [lo, hi], note: "Merge a[" + lo + ".." + mid + "] = [" + L.join(", ") + "] with a[" + (mid + 1) + ".." + hi + "] = [" + R.join(", ") + "]." });
        while (x < L.length && y < R.length) {
          comps++;
          var lv = L[x], rv = R[y];
          if (lv <= rv) a[k] = L[x++]; else a[k] = R[y++];
          swaps++;
          F({ range: [lo, hi], swp: [k, k], note: "Compare " + lv + " (left) with " + rv + " (right) → write " + a[k] + " to a[" + k + "]" + (lv === rv ? " (tie → left first: stable)." : ".") });
          k++;
        }
        while (x < L.length) { a[k] = L[x++]; swaps++; k++; }
        while (y < R.length) { a[k] = R[y++]; swaps++; k++; }
        P("Merge [" + lo + ".." + hi + "]");
        F({ range: [lo, hi], note: "Merged a[" + lo + ".." + hi + "] = [" + a.slice(lo, hi + 1).join(", ") + "]." });
      };
      ms(0, n - 1);
      for (var k4 = 0; k4 < n; k4++) done[k4] = 1;
    } else if (algo === "quick") {
      var qs = function (lo, hi) {
        if (lo > hi) return;
        if (lo === hi) { done[lo] = 1; return; }
        var p = a[hi], i = lo - 1;
        F({ range: [lo, hi], piv: hi, note: "Partition a[" + lo + ".." + hi + "] around pivot a[" + hi + "] = " + p + " (Lomuto)." });
        for (var j = lo; j < hi; j++) {
          comps++;
          F({ range: [lo, hi], piv: hi, cmp: [j, hi], note: "a[" + j + "] = " + a[j] + (a[j] <= p ? " ≤ " : " > ") + "pivot " + p + "." });
          if (a[j] <= p) { i++; if (i !== j) { sw(i, j); swaps++; F({ range: [lo, hi], piv: hi, swp: [i, j], note: "Grow the ≤ region: swap a[" + i + "] and a[" + j + "]." }); } }
        }
        if (i + 1 !== hi) { sw(i + 1, hi); swaps++; }
        done[i + 1] = 1;
        F({ range: [lo, hi], swp: [i + 1, hi], note: "Place pivot " + p + " at index " + (i + 1) + "." });
        P("Partition [" + lo + ".." + hi + "], pivot " + p + " → index " + (i + 1));
        qs(lo, i); qs(i + 2, hi);
      };
      qs(0, n - 1);
      for (var k5 = 0; k5 < n; k5++) done[k5] = 1;
    } else if (algo === "quick-hoare") {
      var qh = function (lo, hi) {
        if (lo > hi) return;
        if (lo === hi) { done[lo] = 1; return; }
        var p = a[lo], i = lo, j = hi + 1;
        F({ range: [lo, hi], piv: lo, note: "Partition a[" + lo + ".." + hi + "] around the first element " + p + " (two pointers i →, ← j)." });
        while (true) {
          do { i++; if (i <= hi) comps++; } while (i <= hi && a[i] < p);
          do { j--; comps++; } while (a[j] > p);
          F({ range: [lo, hi], piv: lo, cmp: [Math.min(i, hi), j], note: "i stops at " + (i <= hi ? "a[" + i + "] = " + a[i] + " (≥ pivot)" : "the end") + ", j stops at a[" + j + "] = " + a[j] + " (≤ pivot)." });
          if (i >= j) break;
          sw(i, j); swaps++;
          F({ range: [lo, hi], piv: lo, swp: [i, j], note: "i < j → swap a[" + i + "] and a[" + j + "]." });
        }
        if (j !== lo) { sw(lo, j); swaps++; }
        done[j] = 1;
        F({ range: [lo, hi], swp: [lo, j], note: "Pointers crossed → swap pivot into index " + j + "." });
        P("Partition [" + lo + ".." + hi + "], pivot " + p + " → index " + j);
        qh(lo, j - 1); qh(j + 1, hi);
      };
      qh(0, n - 1);
      for (var k6 = 0; k6 < n; k6++) done[k6] = 1;
    } else if (algo === "heap") {
      var sift = function (i, size) {
        while (true) {
          var l = 2 * i + 1, r = l + 1, big = i;
          if (l < size) { comps++; if (a[l] > a[big]) big = l; }
          if (r < size) { comps++; if (a[r] > a[big]) big = r; }
          if (big === i) return;
          sw(i, big); swaps++;
          F({ swp: [i, big], note: "Sift down: swap a[" + i + "] and a[" + big + "]." });
          i = big;
        }
      };
      for (var s = Math.floor(n / 2) - 1; s >= 0; s--) { F({ piv: s, note: "Build max-heap: heapify at index " + s + "." }); sift(s, n); }
      P("Max-heap built");
      for (var e = n - 1; e > 0; e--) {
        sw(0, e); swaps++; done[e] = 1;
        F({ swp: [0, e], note: "Move the maximum " + a[e] + " to index " + e + "; heap size becomes " + e + "." });
        sift(0, e);
        P("After extraction " + (n - e));
      }
      done[0] = 1;
    } else if (algo === "counting") {
      var mx = Math.max.apply(null, a), mn = Math.min.apply(null, a.concat([0]));
      if (mn < 0) throw new Error("Counting sort here expects non-negative integers.");
      var C = []; for (var c = 0; c <= mx; c++) C.push(0);
      a.forEach(function (v) { C[v]++; });
      passes.push({ label: "Counts C[0.." + mx + "]", a: C.slice() });
      for (var c2 = 1; c2 <= mx; c2++) C[c2] += C[c2 - 1];
      passes.push({ label: "Cumulative C", a: C.slice() });
      var B = new Array(n);
      for (var q = n - 1; q >= 0; q--) { B[C[a[q]] - 1] = a[q]; C[a[q]]--; swaps++; F({ cmp: [q, q], note: "Place a[" + q + "] = " + a[q] + " at output index " + C[a[q]] + " (scan right to left → stable)." }); }
      a = B; passes.push({ label: "Output", a: a.slice() });
      for (var k7 = 0; k7 < n; k7++) done[k7] = 1;
    } else if (algo === "radix") {
      var mx2 = Math.max.apply(null, a), d = String(Math.max(mx2, 1)).length;
      if (Math.min.apply(null, a) < 0) throw new Error("Radix sort here expects non-negative integers.");
      for (var t = 0, ex = 1; t < d; t++, ex *= 10) {
        var buckets = [[], [], [], [], [], [], [], [], [], []];
        a.forEach(function (v) { buckets[Math.floor(v / ex) % 10].push(v); });
        a = [].concat.apply([], buckets); swaps += n;
        F({ note: "Pass " + (t + 1) + ": stable distribution on the " + ["units", "tens", "hundreds", "thousands", "10⁴", "10⁵"][t] + " digit." });
        P("Digit pass " + (t + 1) + " (" + ["units", "tens", "hundreds", "thousands", "10⁴", "10⁵"][t] + ")");
      }
      for (var k8 = 0; k8 < n; k8++) done[k8] = 1;
    } else if (algo === "shell") {
      for (var gap = Math.floor(n / 2); gap > 0; gap = Math.floor(gap / 2)) {
        for (var i9 = gap; i9 < n; i9++) {
          var tmp = a[i9], j9 = i9;
          while (j9 >= gap) {
            comps++;
            F({ cmp: [j9 - gap, j9], note: "Gap " + gap + ": compare a[" + (j9 - gap) + "] = " + a[j9 - gap] + " with " + tmp + "." });
            if (a[j9 - gap] > tmp) { a[j9] = a[j9 - gap]; a[j9 - gap] = tmp; swaps++; j9 -= gap; F({ swp: [j9, j9 + gap], note: "Shift by the gap." }); }
            else break;
          }
          a[j9] = tmp;
        }
        P("Gap " + gap);
      }
      for (var k9 = 0; k9 < n; k9++) done[k9] = 1;
    } else throw new Error("Unknown sorting algorithm " + algo);
    F({ note: "Sorted. Comparisons = " + comps + ", " + (algo === "insertion" || algo === "shell" ? "shifts" : algo === "merge" || algo === "counting" || algo === "radix" ? "writes" : "swaps") + " = " + swaps + "." });
    return { frames: frames, passes: passes, comps: comps, swaps: swaps, sorted: a.slice() };
  }

  var SORTS = [["bubble", "Bubble sort"], ["selection", "Selection sort"], ["insertion", "Insertion sort"], ["merge", "Merge sort (top-down)"],
    ["quick", "Quick sort (Lomuto, last pivot)"], ["quick-hoare", "Quick sort (first-element pivot, two pointers)"], ["heap", "Heap sort"],
    ["counting", "Counting sort"], ["radix", "Radix sort (LSD, base 10)"], ["shell", "Shell sort (gaps n/2, n/4 …)"]];
  function setupSort(host) {
    var algo = host.getAttribute("data-algo") || "insertion", arr = host.getAttribute("data-arr") || "5 2 4 6 1 3";
    var lock = host.hasAttribute("data-lock");
    var body = U.shell(host, "Sorting visualiser");
    body.innerHTML = '<div class="w-row">' +
      (lock ? "" : U.field("Algorithm ", U.select("s-algo", SORTS, algo))) +
      U.field("Array ", '<input type="text" class="s-arr" size="28" value="' + esc(arr) + '">') +
      '<button class="btn sm s-go" type="button">Load</button></div>';
    var area = stepArea(body);
    function run() {
      var a = nums($(".s-arr", body).value);
      if (!a.length || a.some(isNaN)) { area.view.innerHTML = '<div class="w-err">Enter numbers separated by spaces.</div>'; return; }
      if (a.length > 24) { area.view.innerHTML = '<div class="w-err">Use at most 24 values.</div>'; return; }
      var al = lock ? algo : $(".s-algo", body).value;
      var t;
      try { t = sortTrace(a, al); } catch (e) { area.view.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; area.ctl.innerHTML = ""; area.extra.innerHTML = ""; return; }
      var mx = Math.max.apply(null, a.map(Math.abs).concat([1]));
      var movesName = (al === "insertion" || al === "shell") ? "shifts" : (al === "merge" || al === "counting" || al === "radix") ? "writes" : "swaps";
      area.extra.innerHTML = "<h4 style=\"margin:10px 0 4px\">Array after each pass</h4>" +
        U.table(["Pass", "Array"], t.passes.map(function (p) { return [esc(p.label), '<span class="mono">' + p.a.join("  ") + "</span>"]; })) +
        '<div class="w-note">Totals: <b>' + t.comps + "</b> key comparisons, <b>" + t.swaps + "</b> " + movesName + ".</div>";
      runStepper(area, t.frames, function (f) {
        var d = {}; f.done.forEach(function (x) { d[x] = 1; });
        var html = '<div class="bars">' + f.a.map(function (v, i) {
          var c = [];
          if (f.swp && (f.swp[0] === i || f.swp[1] === i)) c.push("swp");
          else if (f.cmp && (f.cmp[0] === i || f.cmp[1] === i)) c.push("cmp");
          else if (f.piv === i) c.push("piv");
          else if (d[i]) c.push("done");
          if (f.range && (i < f.range[0] || i > f.range[1])) c.push("dim");
          return '<div class="' + c.join(" ") + '"><b>' + v + '</b><i style="height:' + Math.max(3, 100 * Math.abs(v) / mx * 0.82) + '%"></i></div>';
        }).join("") + '</div><div class="bar-idx">' + f.a.map(function (_, i) { return "<span>" + i + "</span>"; }).join("") + "</div>" +
          '<div class="counters"><span>comparisons <b>' + f.c + "</b></span><span>" + movesName + " <b>" + f.s + '</b></span><span class="legend"><i class="legend-dot" style="background:var(--c3)"></i>compare <i class="legend-dot" style="background:var(--c5)"></i>swap / write <i class="legend-dot" style="background:var(--c4)"></i>pivot / key <i class="legend-dot" style="background:var(--c2)"></i>final</span></div>';
        area.view.innerHTML = html;
        area.note.textContent = f.note;
      }, { ms: 550 });
    }
    $(".s-go", body).addEventListener("click", run);
    $(".s-arr", body).addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    if (!lock) $(".s-algo", body).addEventListener("change", run);
    run();
  }

  /* ================================================================
     BST / AVL
     ================================================================ */
  function H(n) { return n ? n.h : -1; }
  function upd(n) { n.h = 1 + Math.max(H(n.l), H(n.r)); return n; }
  function clone(n) { return n ? { k: n.k, h: n.h, l: clone(n.l), r: clone(n.r) } : null; }
  function rotR(y) { var x = y.l; y.l = x.r; x.r = y; upd(y); upd(x); return x; }
  function rotL(x) { var y = x.r; x.r = y.l; y.l = x; upd(x); upd(y); return y; }
  function bf(n) { return n ? H(n.l) - H(n.r) : 0; }
  function rebalance(n, log) {
    upd(n);
    var b = bf(n);
    if (b > 1) {
      if (bf(n.l) >= 0) { log.push("LL imbalance at " + n.k + " → right rotation at " + n.k); return rotR(n); }
      log.push("LR imbalance at " + n.k + " → left rotation at " + n.l.k + ", then right rotation at " + n.k);
      n.l = rotL(n.l); return rotR(n);
    }
    if (b < -1) {
      if (bf(n.r) <= 0) { log.push("RR imbalance at " + n.k + " → left rotation at " + n.k); return rotL(n); }
      log.push("RL imbalance at " + n.k + " → right rotation at " + n.r.k + ", then left rotation at " + n.k);
      n.r = rotR(n.r); return rotL(n);
    }
    return n;
  }
  function bstInsert(n, k, avl, log, path) {
    if (!n) { path.push(k); return { k: k, h: 0, l: null, r: null }; }
    path.push(n.k);
    if (k < n.k) n.l = bstInsert(n.l, k, avl, log, path);
    else if (k > n.k) n.r = bstInsert(n.r, k, avl, log, path);
    else { log.push(k + " already present (duplicates ignored)"); return n; }
    return avl ? rebalance(n, log) : upd(n);
  }
  function bstDelete(n, k, avl, log, pred) {
    if (!n) { log.push(k + " not found"); return null; }
    if (k < n.k) n.l = bstDelete(n.l, k, avl, log, pred);
    else if (k > n.k) n.r = bstDelete(n.r, k, avl, log, pred);
    else {
      if (!n.l || !n.r) {
        log.push("delete " + k + ": " + (!n.l && !n.r ? "leaf, remove it" : "one child, splice the child up"));
        return n.l || n.r;
      }
      if (pred) {
        var p = n.l; while (p.r) p = p.r;
        log.push("delete " + k + ": two children → copy inorder predecessor " + p.k + ", delete it from the left subtree");
        n.k = p.k; n.l = bstDelete(n.l, p.k, avl, log, pred);
      } else {
        var s = n.r; while (s.l) s = s.l;
        log.push("delete " + k + ": two children → copy inorder successor " + s.k + ", delete it from the right subtree");
        n.k = s.k; n.r = bstDelete(n.r, s.k, avl, log, pred);
      }
    }
    return avl ? rebalance(n, log) : upd(n);
  }
  function trav(n, kind, out) {
    out = out || [];
    if (!n) return out;
    if (kind === "pre") out.push(n.k);
    trav(n.l, kind, out);
    if (kind === "in") out.push(n.k);
    trav(n.r, kind, out);
    if (kind === "post") out.push(n.k);
    return out;
  }
  function level(n) {
    var out = [], q = n ? [n] : [];
    while (q.length) { var x = q.shift(); out.push(x.k); if (x.l) q.push(x.l); if (x.r) q.push(x.r); }
    return out;
  }
  function countNodes(n) { return n ? 1 + countNodes(n.l) + countNodes(n.r) : 0; }
  function countLeaves(n) { return !n ? 0 : (!n.l && !n.r) ? 1 : countLeaves(n.l) + countLeaves(n.r); }
  function toDraw(n, hl, opt) {
    if (!n) return null;
    opt = opt || {};
    var cls = hl && hl[n.k] ? hl[n.k] : (!n.l && !n.r && opt.leaf ? "leaf" : "");
    return { label: n.k, cls: cls, sub: opt.bf ? "bf " + bf(n) : null, kids: [toDraw(n.l, hl, opt), toDraw(n.r, hl, opt)] };
  }
  function bstBuild(keys, mode, ops) {
    var avl = mode === "avl", root = null, log = [], frames = [];
    keys.forEach(function (k) { var path = [], l2 = []; root = bstInsert(root, k, avl, l2, path); log = log.concat(l2); frames.push({ root: clone(root), op: "insert " + k, log: l2, path: path, key: k }); });
    (ops || []).forEach(function (o) {
      var l3 = [], path = [];
      if (o[0] === "ins") root = bstInsert(root, o[1], avl, l3, path);
      else if (o[0] === "del") root = bstDelete(root, o[1], avl, l3, false);
      log = log.concat(l3);
      frames.push({ root: clone(root), op: (o[0] === "ins" ? "insert " : "delete ") + o[1], log: l3, path: path, key: o[1] });
    });
    return { root: root, log: log, frames: frames, pre: trav(root, "pre"), ino: trav(root, "in"), post: trav(root, "post"), level: level(root), height: H(root) };
  }
  function parseOps(s) {
    return String(s || "").split(/[;\n]+/).map(function (x) { return x.trim().split(/\s+/); }).filter(function (x) { return x[0]; })
      .map(function (x) { return [x[0].toLowerCase().slice(0, 3), Number(x[1])]; });
  }
  function setupBst(host) {
    var mode = host.getAttribute("data-mode") || "bst";
    var keys = nums(host.getAttribute("data-keys") || "50 30 70 20 40 60 80");
    var ops = parseOps(host.getAttribute("data-ops"));
    var body = U.shell(host, mode === "avl" ? "AVL tree simulator" : "Binary search tree simulator");
    body.innerHTML = '<div class="w-row">' +
      U.field("Tree ", U.select("b-mode", [["bst", "plain BST"], ["avl", "AVL"]], mode)) +
      U.field("Insert keys in order ", '<input type="text" class="b-keys" size="26" value="' + esc(keys.join(" ")) + '">') +
      '<button class="btn sm b-load" type="button">Build</button></div>' +
      '<div class="w-row">' + U.field("Key ", '<input type="number" class="b-k" style="width:90px">') +
      '<button class="btn sm" type="button" data-b="ins">Insert</button> <button class="btn sm" type="button" data-b="del">Delete</button> ' +
      '<button class="btn ghost sm" type="button" data-b="find">Search</button> ' +
      U.field(" delete uses ", U.select("b-del", [["succ", "inorder successor"], ["pred", "inorder predecessor"]], "succ")) + "</div>";
    var area = stepArea(body);
    var state = { frames: [], root: null };
    function info(root) {
      return '<div class="kv-row"><span>nodes <b>' + countNodes(root) + "</b></span><span>leaves <b>" + countLeaves(root) + "</b></span><span>height (edges) <b>" + H(root) + "</b></span></div>" +
        U.table(null, [["Preorder", '<span class="mono">' + trav(root, "pre").join(" ") + "</span>"], ["Inorder", '<span class="mono">' + trav(root, "in").join(" ") + "</span>"],
          ["Postorder", '<span class="mono">' + trav(root, "post").join(" ") + "</span>"], ["Level order", '<span class="mono">' + level(root).join(" ") + "</span>"]]);
    }
    function show(goLast) {
      var fr = state.frames;
      if (!fr.length) { area.view.innerHTML = '<div class="w-note">(empty tree)</div>'; area.note.textContent = ""; area.ctl.innerHTML = ""; area.extra.innerHTML = ""; return; }
      var st = runStepper(area, fr, function (f) {
        var hl = {}; (f.path || []).forEach(function (k) { hl[k] = "c1"; }); if (f.key != null && /insert|search/.test(f.op)) hl[f.key] = f.found === false ? "bad" : "hl";
        area.view.innerHTML = D.treeSVG(toDraw(f.root, hl, { bf: $(".b-mode", body).value === "avl" }), { binary: true, title: "tree after " + f.op, dy: 62 });
        area.note.innerHTML = "<b>" + esc(f.op) + "</b>" + (f.log && f.log.length ? " — " + f.log.map(esc).join("; ") : "") + (f.path && f.path.length && !/delete/.test(f.op) ? " · path: " + f.path.join(" → ") : "");
        area.extra.innerHTML = info(f.root);
      });
      if (goLast) st.go(fr.length - 1);
    }
    function build() {
      var m = $(".b-mode", body).value, ks = nums($(".b-keys", body).value).filter(function (x) { return !isNaN(x); });
      var r = bstBuild(ks, m, ops);
      ops = [];
      state.frames = r.frames; state.root = r.root;
      show(true);
    }
    body.addEventListener("click", function (e) {
      var b = e.target.getAttribute && e.target.getAttribute("data-b"); if (!b) return;
      var k = parseFloat($(".b-k", body).value); if (isNaN(k)) return;
      var avl = $(".b-mode", body).value === "avl", log = [], path = [];
      var root = clone(state.root);
      if (b === "ins") root = bstInsert(root, k, avl, log, path);
      else if (b === "del") root = bstDelete(root, k, avl, log, $(".b-del", body).value === "pred");
      else {
        var n = root, found = false; while (n) { path.push(n.k); if (k === n.k) { found = true; break; } n = k < n.k ? n.l : n.r; }
        state.frames.push({ root: root, op: "search " + k, log: [found ? "found after " + path.length + " comparisons" : "not found after " + path.length + " comparisons"], path: path, key: found ? k : null, found: found });
        show(true); return;
      }
      state.root = root;
      state.frames.push({ root: clone(root), op: (b === "ins" ? "insert " : "delete ") + k, log: log, path: path, key: k });
      show(true);
    });
    $(".b-load", body).addEventListener("click", build);
    $(".b-mode", body).addEventListener("change", build);
    build();
  }

  /* ================================================================
     HEAP
     ================================================================ */
  function heapOps(type) {
    var better = type === "min" ? function (x, y) { return x < y; } : function (x, y) { return x > y; };
    return better;
  }
  function heapBuild(keys, type, method) {
    var better = heapOps(type), a = [], swaps = 0, comps = 0, frames = [];
    function F(note, hl) { frames.push({ a: a.slice(), note: note, hl: hl || {} }); }
    function up(i) {
      while (i > 0) {
        var p = Math.floor((i - 1) / 2); comps++;
        if (better(a[i], a[p])) { var t = a[i]; a[i] = a[p]; a[p] = t; swaps++; F("Swap " + a[p] + " up past " + a[i] + ".", hlOf([p, i])); i = p; } else break;
      }
    }
    function down(i, n) {
      while (true) {
        var l = 2 * i + 1, r = l + 1, b = i;
        if (r < n) { comps++; var c = better(a[r], a[l]) ? r : l; comps++; if (better(a[c], a[i])) b = c; }
        else if (l < n) { comps++; if (better(a[l], a[i])) b = l; }
        if (b === i) return;
        var t = a[i]; a[i] = a[b]; a[b] = t; swaps++;
        F("Swap " + a[b] + " down with " + a[i] + ".", hlOf([i, b]));
        i = b;
      }
    }
    if (method === "insert") {
      keys.forEach(function (k) { a.push(k); F("Insert " + k + " at index " + a.length + " (1-based).", hlOf([a.length - 1])); up(a.length - 1); });
    } else {
      a = keys.slice();
      F("Floyd's build: start from the array as it is.");
      for (var i = Math.floor(a.length / 2) - 1; i >= 0; i--) { F("Heapify at index " + (i + 1) + " (value " + a[i] + ").", hlOf([i], "c1")); down(i, a.length); }
    }
    F("Heap built: " + swaps + " swaps, " + comps + " comparisons.");
    return { arr: a, swaps: swaps, comps: comps, frames: frames, down: down, up: up };
  }
  function hlOf(idx, c) { var h = {}; idx.forEach(function (i) { h[i] = c || "hl"; }); return h; }
  function heapExtract(arr, type) {
    var better = heapOps(type), a = arr.slice(), swaps = 0, comps = 0;
    var top = a[0]; a[0] = a[a.length - 1]; a.pop();
    var i = 0, n = a.length;
    while (true) {
      var l = 2 * i + 1, r = l + 1, b = i;
      if (r < n) { comps += 2; var c = better(a[r], a[l]) ? r : l; if (better(a[c], a[i])) b = c; }
      else if (l < n) { comps++; if (better(a[l], a[i])) b = l; }
      if (b === i) break;
      var t = a[i]; a[i] = a[b]; a[b] = t; swaps++; i = b;
    }
    return { top: top, arr: a, swaps: swaps, comps: comps };
  }
  function heapTree(a, i, hl, sorted) {
    if (i >= a.length) return null;
    return { label: a[i], cls: hl[i] || (sorted && sorted[i] ? "dim" : ""), sub: "[" + (i + 1) + "]", kids: [heapTree(a, 2 * i + 1, hl, sorted), heapTree(a, 2 * i + 2, hl, sorted)].map(function (k) { return k; }) };
  }
  function setupHeap(host) {
    var type = host.getAttribute("data-type") || "max", method = host.getAttribute("data-build") || "floyd";
    var keys = host.getAttribute("data-keys") || "4 1 3 2 16 9 10 14 8 7";
    var body = U.shell(host, "Binary heap simulator");
    body.innerHTML = '<div class="w-row">' + U.field("Heap ", U.select("h-type", [["max", "max-heap"], ["min", "min-heap"]], type)) +
      U.field("Build by ", U.select("h-meth", [["floyd", "bottom-up heapify (O(n))"], ["insert", "inserting one by one"]], method)) +
      U.field("Keys ", '<input type="text" class="h-keys" size="30" value="' + esc(keys) + '">') + '<button class="btn sm h-go" type="button">Build</button></div>' +
      '<div class="w-row">' + U.field("Key ", '<input type="number" class="h-k" style="width:90px">') +
      '<button class="btn sm" type="button" data-h="ins">Insert</button> <button class="btn sm" type="button" data-h="ext">Extract root</button> <button class="btn ghost sm" type="button" data-h="sort">Heap sort steps</button></div>';
    var area = stepArea(body);
    var frames = [], cur = [];
    function render(f) {
      var sortedMark = f.sorted || null;
      area.view.innerHTML = D.treeSVG(heapTree(f.a, 0, f.hl || {}, sortedMark), { binary: true, title: "heap", dy: 64 }) +
        cellsHTML(f.full || f.a, function (i) { return (f.hl && f.hl[i]) ? f.hl[i] : (f.full && i >= f.a.length ? "ok" : ""); }, { base: 1 });
      area.note.textContent = f.note;
    }
    function show() { var st = runStepper(area, frames, render, { ms: 650 }); st.go(frames.length - 1); }
    function build() {
      var ks = nums($(".h-keys", body).value).filter(function (x) { return !isNaN(x); });
      var r = heapBuild(ks, $(".h-type", body).value, $(".h-meth", body).value);
      frames = r.frames; cur = r.arr.slice();
      area.extra.innerHTML = '<div class="w-note">Array (1-based): <span class="mono">' + cur.join(" ") + "</span> · swaps " + r.swaps + " · comparisons " + r.comps + "</div>";
      var st = runStepper(area, frames, render, { ms: 650 }); st.go(0);
    }
    body.addEventListener("click", function (e) {
      var b = e.target.getAttribute && e.target.getAttribute("data-h"); if (!b) return;
      var t = $(".h-type", body).value;
      if (b === "ins") {
        var k = parseFloat($(".h-k", body).value); if (isNaN(k)) return;
        var a = cur.concat([k]), better = heapOps(t), i = a.length - 1, sw = 0;
        frames = [{ a: a.slice(), note: "Insert " + k + " at the next free index " + a.length + ".", hl: hlOf([i]) }];
        while (i > 0) { var p = Math.floor((i - 1) / 2); if (better(a[i], a[p])) { var x = a[i]; a[i] = a[p]; a[p] = x; sw++; frames.push({ a: a.slice(), note: "Sift up: swap with parent.", hl: hlOf([p, i]) }); i = p; } else break; }
        frames.push({ a: a.slice(), note: "Done: " + sw + " swap(s).", hl: hlOf([i], "ok") });
        cur = a;
      } else if (b === "ext") {
        if (!cur.length) return;
        var res = heapExtract(cur, t);
        frames = [{ a: cur.slice(), note: "Remove the root " + cur[0] + "; move the last element " + cur[cur.length - 1] + " to the root.", hl: hlOf([0, cur.length - 1]) },
          { a: res.arr.slice(), note: "After sift-down: " + res.swaps + " swap(s), " + res.comps + " comparisons. Extracted " + res.top + ".", hl: {} }];
        cur = res.arr;
      } else if (b === "sort") {
        var a2 = cur.slice(), n = a2.length, better2 = heapOps(t), fr = [{ a: a2.slice(), full: a2.slice(), note: "Heap sort: repeatedly swap the root with the last heap element and shrink the heap.", hl: {} }];
        for (var e2 = n - 1; e2 > 0; e2--) {
          var tmp = a2[0]; a2[0] = a2[e2]; a2[e2] = tmp;
          var i2 = 0;
          while (true) { var l = 2 * i2 + 1, r2 = l + 1, bb = i2; if (l < e2 && better2(a2[l], a2[bb])) bb = l; if (r2 < e2 && better2(a2[r2], a2[bb])) bb = r2; if (bb === i2) break; var y = a2[i2]; a2[i2] = a2[bb]; a2[bb] = y; i2 = bb; }
          fr.push({ a: a2.slice(0, e2), full: a2.slice(), note: "Swap root to index " + (e2 + 1) + ", sift down. Sorted tail: " + a2.slice(e2).join(" "), hl: {} });
        }
        fr.push({ a: [], full: a2.slice(), note: "Sorted (" + (t === "max" ? "ascending" : "descending") + "): " + a2.join(" "), hl: {} });
        frames = fr;
      }
      area.extra.innerHTML = '<div class="w-note">Current heap (1-based): <span class="mono">' + cur.join(" ") + "</span></div>";
      show();
    });
    $(".h-go", body).addEventListener("click", build);
    $(".h-type", body).addEventListener("change", build);
    $(".h-meth", body).addEventListener("change", build);
    build();
  }

  /* ================================================================
     integer expression compiler (hashing): k, m, i, ints, + - * / % mod ( )
     / is integer division (truncation), mod / % give a non-negative result for m > 0
     ================================================================ */
  function compileInt(src) {
    var s = String(src).replace(/\bmod\b/g, "%"), t = [], m;
    var re = /\s*(\d+|[a-z]\w*|[-+*\/%()])/gy;
    re.lastIndex = 0;
    while (re.lastIndex < s.length) {
      m = re.exec(s);
      if (!m) { if (/^\s*$/.test(s.slice(re.lastIndex))) break; throw new Error("Cannot read expression: " + src); }
      t.push(m[1]);
    }
    var p = 0;
    function peek() { return t[p]; }
    function expr() { var v = term(); while (peek() === "+" || peek() === "-") { var o = t[p++], r = term(), l = v; v = o === "+" ? add(l, r) : sub(l, r); } return v; }
    function add(l, r) { return function (e) { return l(e) + r(e); }; }
    function sub(l, r) { return function (e) { return l(e) - r(e); }; }
    function term() {
      var v = unary();
      while (peek() === "*" || peek() === "/" || peek() === "%") {
        var o = t[p++], r = unary(), l = v;
        v = (function (o, l, r) { return function (e) { var x = l(e), y = r(e); if (o === "*") return x * y; if (y === 0) throw new Error("division by zero"); if (o === "/") return Math.trunc(x / y); return ((x % y) + Math.abs(y)) % Math.abs(y); }; })(o, l, r);
      }
      return v;
    }
    function unary() { if (peek() === "-") { p++; var u = unary(); return function (e) { return -u(e); }; } return atom(); }
    function atom() {
      var x = t[p++];
      if (x === "(") { var v = expr(); if (t[p++] !== ")") throw new Error("missing ) in " + src); return v; }
      if (/^\d+$/.test(x)) { var c = +x; return function () { return c; }; }
      if (/^[a-z]\w*$/.test(x)) return function (e) { if (!(x in e)) throw new Error("unknown name " + x); return e[x]; };
      throw new Error("Cannot read expression: " + src);
    }
    var f = expr();
    if (p < t.length) throw new Error("Unexpected '" + t[p] + "' in " + src);
    return f;
  }

  /* ================================================================
     HASHING
     ================================================================ */
  function hashInsert(keys, o) {
    var m = o.m, method = o.method || "linear";
    var h1 = compileInt(o.h1 || "k mod m"), h2 = o.h2 ? compileInt(o.h2) : null;
    var table = [], log = [], total = 0, i;
    for (i = 0; i < m; i++) table.push(method === "chain" ? [] : null);
    keys.forEach(function (k) {
      var base = h1({ k: k, m: m, i: 0 });
      if (method === "chain") {
        var b = ((base % m) + m) % m; table[b].push(k);
        log.push({ k: k, seq: [b], placed: b, probes: table[b].length });
        total += 1;
        return;
      }
      var step = h2 ? h2({ k: k, m: m, i: 0 }) : 0, seq = [];
      if (method === "double" && (!h2 || step % m === 0)) { log.push({ k: k, seq: [], placed: -1, err: "h2(k) = " + step + " (must not be 0 mod m)" }); return; }
      for (var j = 0; j < m; j++) {
        var slot = method === "linear" ? base + j : method === "quadratic" ? base + j * j : base + j * step;
        slot = ((slot % m) + m) % m;
        seq.push(slot);
        if (table[slot] === null) { table[slot] = k; log.push({ k: k, seq: seq, placed: slot, probes: seq.length }); total += seq.length; return; }
      }
      log.push({ k: k, seq: seq, placed: -1, err: "no free slot found in " + m + " probes" });
    });
    return { table: table, log: log, total: total };
  }
  function setupHash(host) {
    var m = +(host.getAttribute("data-m") || 10), method = host.getAttribute("data-method") || "linear";
    var keys = host.getAttribute("data-keys") || "12 18 13 2 3 23 5 15";
    var h1 = host.getAttribute("data-h1") || "k mod " + m, h2 = host.getAttribute("data-h2") || "7 - (k mod 7)";
    var body = U.shell(host, "Hash table simulator");
    body.innerHTML = '<div class="w-row">' + U.field("Method ", U.select("x-meth", [["chain", "separate chaining"], ["linear", "linear probing"], ["quadratic", "quadratic probing"], ["double", "double hashing"]], method)) +
      U.field("m ", '<input type="number" class="x-m" style="width:70px" value="' + m + '">') +
      U.field("h(k) = ", '<input type="text" class="x-h1" size="12" value="' + esc(h1) + '">') +
      U.field(" h₂(k) = ", '<input type="text" class="x-h2" size="12" value="' + esc(h2) + '">') + "</div>" +
      '<div class="w-row">' + U.field("Keys in order ", '<input type="text" class="x-keys" size="34" value="' + esc(keys) + '">') + '<button class="btn sm x-go" type="button">Insert all</button></div>' +
      '<div class="w-note x-form"></div>';
    var area = stepArea(body);
    function run() {
      var mm = +$(".x-m", body).value, me = $(".x-meth", body).value, ks = nums($(".x-keys", body).value).filter(function (x) { return !isNaN(x); });
      $(".x-form", body).innerHTML = "Probe sequence: <b>" + { chain: "slot h(k); append to that chain", linear: "(h(k) + i) mod m", quadratic: "(h(k) + i²) mod m", double: "(h(k) + i·h₂(k)) mod m" }[me] + "</b>, i = 0, 1, 2, …";
      var r;
      try { r = hashInsert(ks, { m: mm, method: me, h1: $(".x-h1", body).value, h2: me === "double" ? $(".x-h2", body).value : null }); }
      catch (e) { area.view.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; area.ctl.innerHTML = ""; area.extra.innerHTML = ""; return; }
      var frames = [{ upto: 0 }]; r.log.forEach(function (_, i) { frames.push({ upto: i + 1 }); });
      area.extra.innerHTML = U.table(["Key", "Probe sequence", "Placed at", "Probes"], r.log.map(function (l) {
        return [l.k, '<span class="mono">' + l.seq.join(" → ") + "</span>", l.placed >= 0 ? l.placed : '<span class="bad">' + esc(l.err) + "</span>", l.probes || "—"];
      })) + '<div class="w-note">Total probes for insertion = <b>' + r.total + "</b>; average = <b>" + fmt(r.total / Math.max(1, r.log.length)) + "</b>; load factor α = n/m = <b>" + fmt(ks.length / mm) + "</b>.</div>";
      runStepper(area, frames, function (f) {
        var part = hashInsert(ks.slice(0, f.upto), { m: mm, method: me, h1: $(".x-h1", body).value, h2: me === "double" ? $(".x-h2", body).value : null });
        var last = f.upto ? part.log[f.upto - 1] : null;
        var html = '<div class="hash-view">';
        part.table.forEach(function (v, i) {
          html += '<div class="hi">' + i + '</div><div class="hv">';
          if (me === "chain") html += v.map(function (k, j) { return (j ? '<span class="arrow">→</span>' : "") + '<span class="k' + (last && last.k === k && last.placed === i && j === v.length - 1 ? " new" : "") + '">' + k + "</span>"; }).join("");
          else if (v !== null) html += '<span class="k' + (last && last.placed === i ? " new" : "") + '">' + v + "</span>";
          if (last && last.seq.indexOf(i) >= 0 && last.placed !== i) html += ' <span class="tomb">✗ probe ' + (last.seq.indexOf(i) + 1) + "</span>";
          html += "</div>";
        });
        area.view.innerHTML = html + "</div>";
        area.note.textContent = last ? ("Insert " + last.k + ": probes " + last.seq.join(" → ") + (last.placed >= 0 ? " → stored in slot " + last.placed + "." : " → " + last.err)) : "Empty table of " + mm + " slots.";
      }, { ms: 800 }).go(frames.length - 1);
    }
    $(".x-go", body).addEventListener("click", run);
    $(".x-meth", body).addEventListener("change", run);
    run();
  }

  /* ================================================================
     EXPRESSIONS
     ================================================================ */
  var PREC = { "^": 3, "*": 2, "/": 2, "%": 2, "+": 1, "-": 1 };
  function tokenize(s) {
    var t = [], re = /\s*(\d+|[A-Za-z_]\w*|[-+*\/%^()])/g, m, last = 0;
    while ((m = re.exec(s))) { if (m.index !== last && s.slice(last, m.index).trim()) throw new Error("Cannot read '" + s.slice(last, m.index).trim() + "'"); t.push(m[1]); last = re.lastIndex; }
    if (s.slice(last).trim()) throw new Error("Cannot read '" + s.slice(last).trim() + "'");
    return t;
  }
  function in2post(expr, forPrefix) {
    var t = tokenize(expr), st = [], out = [], steps = [], maxSt = 0;
    if (forPrefix) t = t.reverse().map(function (x) { return x === "(" ? ")" : x === ")" ? "(" : x; });
    t.forEach(function (x) {
      var act;
      if (x === "(") { st.push(x); act = "push ("; }
      else if (x === ")") {
        var popped = [];
        while (st.length && st[st.length - 1] !== "(") { var o = st.pop(); out.push(o); popped.push(o); }
        if (!st.length) throw new Error("Unbalanced parentheses");
        st.pop(); act = "pop to ( : output " + (popped.join(" ") || "nothing");
      } else if (PREC[x]) {
        var popped2 = [];
        while (st.length && st[st.length - 1] !== "(") {
          var top = st[st.length - 1], pt = PREC[top], px = PREC[x];
          var rightAssoc = x === "^";
          var pop = forPrefix ? (pt > px || (pt === px && rightAssoc)) : (pt > px || (pt === px && !rightAssoc));
          if (!pop) break;
          popped2.push(st.pop()); out.push(popped2[popped2.length - 1]);
        }
        st.push(x); act = (popped2.length ? "pop " + popped2.join(" ") + ", " : "") + "push " + x;
      } else { out.push(x); act = "operand → output"; }
      if (st.length > maxSt) maxSt = st.length;
      steps.push({ sym: x, stack: st.slice(), out: out.slice(), act: act });
    });
    var rest = [];
    while (st.length) { var o2 = st.pop(); if (o2 === "(") throw new Error("Unbalanced parentheses"); out.push(o2); rest.push(o2); }
    steps.push({ sym: "end", stack: [], out: out.slice(), act: rest.length ? "pop remaining " + rest.join(" ") : "stack empty" });
    var res = forPrefix ? out.slice().reverse() : out;
    return { tokens: t, steps: steps, result: res.join(""), resultTokens: res, maxStack: maxSt };
  }
  function applyOp(o, a, b) {
    if (o === "+") return a + b; if (o === "-") return a - b; if (o === "*") return a * b;
    if (o === "/") { if (b === 0) throw new Error("division by zero"); return Math.trunc(a / b); }
    if (o === "%") return a % b; if (o === "^") return Math.pow(a, b);
    throw new Error("bad operator " + o);
  }
  function evalFix(expr, prefix) {
    var t = /\s/.test(expr.trim()) ? expr.trim().split(/\s+/) : expr.trim().split("");
    if (prefix) t = t.slice().reverse();
    var st = [], steps = [], maxSt = 0;
    t.forEach(function (x) {
      var act;
      if (PREC[x]) {
        if (st.length < 2) throw new Error("Not enough operands for " + x);
        var p1 = st.pop(), p2 = st.pop(), a = prefix ? p1 : p2, b = prefix ? p2 : p1, v = applyOp(x, a, b);
        st.push(v); act = "pop " + p1 + ", pop " + p2 + " → " + a + " " + x + " " + b + " = " + v;
      } else if (/^-?\d+$/.test(x)) { st.push(+x); act = "push " + x; }
      else throw new Error("Operands must be integers (got " + x + ")");
      if (st.length > maxSt) maxSt = st.length;
      steps.push({ sym: x, stack: st.slice(), act: act });
    });
    if (st.length !== 1) throw new Error("Malformed expression: " + st.length + " values left on the stack");
    return { steps: steps, value: st[0], maxStack: maxSt };
  }
  function setupExpr(host) {
    var mode = host.getAttribute("data-mode") || "in2post", ex = host.getAttribute("data-expr") || "a+b*(c^d-e)^(f+g*h)-i";
    var body = U.shell(host, "Expression converter / evaluator");
    body.innerHTML = '<div class="w-row">' + U.field("Mode ", U.select("e-mode", [["in2post", "infix → postfix"], ["in2pre", "infix → prefix"], ["evalpost", "evaluate postfix"], ["evalpre", "evaluate prefix"]], mode)) +
      U.field("Expression ", '<input type="text" class="e-x" size="34" value="' + esc(ex) + '">') + '<button class="btn sm e-go" type="button">Run</button></div>';
    var area = stepArea(body);
    function run() {
      var md = $(".e-mode", body).value, x = $(".e-x", body).value, r;
      try { r = md === "in2post" ? in2post(x) : md === "in2pre" ? in2post(x, true) : evalFix(x, md === "evalpre"); }
      catch (e) { area.view.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; area.ctl.innerHTML = ""; area.extra.innerHTML = ""; area.note.textContent = ""; return; }
      var isConv = md.indexOf("in2") === 0;
      var head = isConv ? ["#", "Symbol", "Action", "Stack (bottom → top)", "Output so far"] : ["#", "Symbol", "Action", "Stack (bottom → top)"];
      var rows = r.steps.map(function (s, i) { var row = [i + 1, '<span class="mono">' + esc(s.sym) + "</span>", esc(s.act), '<span class="mono">' + esc(s.stack.join(" ")) + "</span>"]; if (isConv) row.push('<span class="mono">' + esc(s.out.join("")) + "</span>"); return row; });
      area.extra.innerHTML = '<div class="w-out">' + (isConv ? (md === "in2pre" ? "Prefix: " : "Postfix: ") + '<span class="hl">' + esc(r.result) + "</span>" : 'Value: <span class="hl">' + r.value + "</span>") +
        " · maximum stack depth <b>" + r.maxStack + "</b>" + (md === "in2pre" ? "<br>Method: reverse the infix (swapping ( and )), convert (for ^ pop on equal precedence, for left-associative operators only on higher), then reverse the output." : md === "evalpre" ? "<br>Prefix is scanned right to left; the first value popped is the left operand." : md === "evalpost" ? "<br>Postfix is scanned left to right; the first value popped is the right operand. / is C integer division." : "") + "</div>";
      runStepper(area, r.steps, function (s, i) {
        area.view.innerHTML = U.table(head, rows.slice(0, i + 1), { hl: function (k) { return k === i; } });
        area.note.textContent = "Symbol " + s.sym + ": " + s.act;
      }, { ms: 650 }).go(r.steps.length - 1);
    }
    $(".e-go", body).addEventListener("click", run);
    $(".e-mode", body).addEventListener("change", run);
    $(".e-x", body).addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    run();
  }

  /* ================================================================
     STACK / QUEUE / DEQUE / PQ / PERMUTATION
     ================================================================ */
  function sqRun(kind, opsText, size) {
    var ops = String(opsText || "").split(/[;\n]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x && x.indexOf("//") !== 0; });
    var s = [], out = [], frames = [], n = size || 5, cq = new Array(n).fill(null), front = 0, rear = 0;
    frames.push({ op: "start", s: [], out: [], cq: cq.slice(), f: front, r: rear, msg: kind === "cqueue" ? "Circular queue of size " + n + ": front = rear = 0. Full when (rear + 1) mod n = front (one slot always empty), empty when rear = front." : "Empty." });
    ops.forEach(function (o) {
      var p = o.split(/\s+/), c = p[0].toLowerCase(), v = p[1] != null ? (isNaN(+p[1]) ? p[1] : +p[1]) : null, msg = "";
      if (kind === "stack") {
        if (c === "push") { s.push(v); msg = "push " + v; }
        else if (c === "pop") { if (!s.length) msg = "pop on empty stack → underflow"; else { var x = s.pop(); out.push(x); msg = "pop → " + x; } }
        else if (c === "peek" || c === "top") msg = s.length ? "top = " + s[s.length - 1] : "empty";
        else msg = "unknown op " + c;
      } else if (kind === "queue") {
        if (c === "enq" || c === "enqueue" || c === "push") { s.push(v); msg = "enqueue " + v; }
        else if (c === "deq" || c === "dequeue" || c === "pop") { if (!s.length) msg = "dequeue on empty queue → underflow"; else { var y = s.shift(); out.push(y); msg = "dequeue → " + y; } }
        else if (c === "peek" || c === "front") msg = s.length ? "front = " + s[0] : "empty";
        else msg = "unknown op " + c;
      } else if (kind === "cqueue") {
        if (c === "enq" || c === "enqueue" || c === "push") {
          if ((rear + 1) % n === front) msg = "enqueue " + v + " → queue full ((rear + 1) mod " + n + " = front)";
          else { rear = (rear + 1) % n; cq[rear] = v; msg = "enqueue " + v + ": rear = " + rear; }
        } else if (c === "deq" || c === "dequeue" || c === "pop") {
          if (front === rear) msg = "dequeue → queue empty (front = rear)";
          else { front = (front + 1) % n; var z = cq[front]; cq[front] = null; out.push(z); msg = "dequeue → " + z + ": front = " + front; }
        } else msg = "unknown op " + c;
      } else if (kind === "deque") {
        if (c === "pushf") { s.unshift(v); msg = "insert " + v + " at front"; }
        else if (c === "pushb" || c === "push") { s.push(v); msg = "insert " + v + " at rear"; }
        else if (c === "popf") { if (!s.length) msg = "empty"; else { var w = s.shift(); out.push(w); msg = "delete front → " + w; } }
        else if (c === "popb" || c === "pop") { if (!s.length) msg = "empty"; else { var w2 = s.pop(); out.push(w2); msg = "delete rear → " + w2; } }
        else msg = "unknown op " + c;
      } else if (kind === "pq-min" || kind === "pq-max") {
        if (c === "ins" || c === "insert" || c === "push" || c === "enq") { s.push(v); msg = "insert " + v; }
        else if (c === "del" || c === "pop" || c === "deq" || c === "extract") {
          if (!s.length) msg = "empty";
          else { var best = 0; s.forEach(function (x, i) { if (kind === "pq-min" ? x < s[best] : x > s[best]) best = i; }); var bv = s.splice(best, 1)[0]; out.push(bv); msg = "delete " + (kind === "pq-min" ? "min" : "max") + " → " + bv; }
        } else msg = "unknown op " + c;
      }
      frames.push({ op: o, s: s.slice(), out: out.slice(), cq: cq.slice(), f: front, r: rear, msg: msg });
    });
    return { frames: frames, out: out, final: kind === "cqueue" ? cq : s };
  }
  function stackPerm(n, seq) {
    var st = [], next = 1, script = [], ok = true, why = "";
    for (var i = 0; i < seq.length; i++) {
      var x = seq[i];
      while (next <= x) { st.push(next); script.push("push " + next); next++; }
      if (st.length && st[st.length - 1] === x) { st.pop(); script.push("pop → " + x); }
      else { ok = false; why = "needs " + x + " but the top of the stack is " + (st.length ? st[st.length - 1] : "nothing") + " (" + x + " is buried)"; break; }
    }
    if (ok && seq.length !== n) { ok = false; why = "sequence length is not " + n; }
    return { ok: ok, script: script, why: why };
  }
  function setupSq(host) {
    var kind = host.getAttribute("data-kind") || "stack", size = +(host.getAttribute("data-size") || 5);
    var body0 = U.srcText(host).join("; ");
    var body = U.shell(host, { stack: "Stack simulator", queue: "Queue simulator", cqueue: "Circular queue (array) simulator", deque: "Deque simulator", "pq-min": "Priority queue (min) simulator", "pq-max": "Priority queue (max) simulator", perm: "Stack-permutation checker" }[kind] || "Stack / queue");
    if (kind === "perm") {
      body.innerHTML = '<div class="w-row">' + U.field("n ", '<input type="number" class="p-n" style="width:60px" value="' + (host.getAttribute("data-n") || 4) + '">') +
        U.field("Output sequence ", '<input type="text" class="p-s" size="18" value="' + esc(host.getAttribute("data-seq") || "3 2 4 1") + '">') + '<button class="btn sm p-go" type="button">Check</button></div><div class="w-out p-o"></div>';
      var go = function () {
        var n = +$(".p-n", body).value, sq = nums($(".p-s", body).value), r = stackPerm(n, sq);
        var cat = 1; for (var i = 0; i < n; i++) cat = cat * 2 * (2 * i + 1) / (i + 2);
        $(".p-o", body).innerHTML = (r.ok ? '<span class="ok">✓ Valid stack permutation.</span>' : '<span class="bad">✗ Not obtainable: ' + esc(r.why) + ".</span>") +
          "<br>Operations: <span class=\"mono\">" + esc(r.script.join(", ")) + "</span><br>Pushes happen in the order 1, 2, …, " + n + ". Number of valid permutations of " + n + " = Catalan C<sub>" + n + "</sub> = <b>" + Math.round(cat) + "</b>.";
      };
      $(".p-go", body).addEventListener("click", go); go();
      return;
    }
    body.innerHTML = '<div class="w-row">' + (kind === "cqueue" ? U.field("size n ", '<input type="number" class="q-n" style="width:60px" value="' + size + '">') : "") +
      U.field("Operations ", '<input type="text" class="q-ops" size="46" value="' + esc(body0) + '">') + '<button class="btn sm q-go" type="button">Run</button></div>';
    var area = stepArea(body);
    function run() {
      var n = kind === "cqueue" ? +$(".q-n", body).value : size;
      var r = sqRun(kind, $(".q-ops", body).value.replace(/;/g, "\n"), n);
      area.extra.innerHTML = '<div class="w-note">Output sequence (values removed, in order): <b class="mono">' + (r.out.join(" ") || "—") + "</b></div>";
      runStepper(area, r.frames, function (f) {
        var v;
        if (kind === "stack") v = '<div class="stack-view">' + f.s.map(function (x, i) { return '<span class="' + (i === f.s.length - 1 ? "top" : "") + '">' + esc(x) + "</span>"; }).join("") + "</div>" + ' <span class="w-note">top →' + (f.s.length ? " " + f.s[f.s.length - 1] : " (empty)") + "</span>";
        else if (kind === "cqueue") v = cellsHTML(f.cq, function (i) { return f.cq[i] == null ? "empty" : "c1"; }, { ptr: function (i) { return (i === f.f ? "F" : "") + (i === f.r ? (i === f.f ? "," : "") + "R" : ""); } }) +
          '<div class="w-note">front = ' + f.f + ", rear = " + f.r + ", count = (rear − front + n) mod n = " + ((f.r - f.f + n) % n) + "</div>";
        else v = cellsHTML(f.s, function () { return "c1"; }, { ptr: function (i) { return kind === "queue" || kind === "deque" ? (i === 0 ? "front" : "") + (i === f.s.length - 1 ? (i === 0 ? "/" : "") + "rear" : "") : ""; } }) + (f.s.length ? "" : '<div class="w-note">(empty)</div>');
        area.view.innerHTML = v + (f.out.length ? '<div class="w-note">removed so far: <span class="mono">' + f.out.join(" ") + "</span></div>" : "");
        area.note.textContent = f.op === "start" ? f.msg : f.op + " → " + f.msg;
      }, { ms: 650 }).go(r.frames.length - 1);
    }
    $(".q-go", body).addEventListener("click", run);
    run();
  }

  /* ================================================================
     LINKED LIST
     ================================================================ */
  function llRun(kind, init, opsText) {
    var L = init.slice(), frames = [{ op: "initial list", L: L.slice(), hl: -1, msg: "" }];
    String(opsText || "").split(/[;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (o) {
      var p = o.split(/\s+/), c = p[0].toLowerCase(), a1 = p[1] != null ? (isNaN(+p[1]) ? p[1] : +p[1]) : null, a2 = p[2] != null ? (isNaN(+p[2]) ? p[2] : +p[2]) : null, hl = -1, msg = "";
      if (c === "ins-head") { L.unshift(a1); hl = 0; msg = "new node → next = head; head = new node (O(1))"; }
      else if (c === "ins-tail") { L.push(a1); hl = L.length - 1; msg = kind === "circular" ? "walk to the last node (or keep a tail pointer), link it, new node → next = head" : "walk to the last node (O(n) without a tail pointer), last → next = new node"; }
      else if (c === "ins-after") { var i = L.indexOf(a1); if (i < 0) msg = a1 + " not found"; else { L.splice(i + 1, 0, a2); hl = i + 1; msg = kind === "doubly" ? "4 pointer updates: new→next, new→prev, (old next)→prev, node→next" : "new→next = p→next; p→next = new (order matters)"; } }
      else if (c === "del") { var j = L.indexOf(a1); if (j < 0) msg = a1 + " not found"; else { L.splice(j, 1); msg = kind === "doubly" ? "p→prev→next = p→next; p→next→prev = p→prev; free(p)" : "find the predecessor q (O(n)); q→next = p→next; free(p)"; } }
      else if (c === "del-head") { L.shift(); msg = "head = head→next" + (kind === "circular" ? "; last→next = new head" : ""); }
      else if (c === "del-tail") { L.pop(); msg = kind === "doubly" ? "with a tail pointer O(1)" : "needs the second-last node: O(n) in a singly list"; }
      else if (c === "reverse") { L.reverse(); msg = "iterative: prev = NULL; while (cur) { next = cur→next; cur→next = prev; prev = cur; cur = next; } head = prev"; }
      else if (c === "search") { var k = L.indexOf(a1); hl = k; msg = k < 0 ? "not found after " + L.length + " comparisons" : "found after " + (k + 1) + " comparisons"; }
      else msg = "unknown op " + c;
      frames.push({ op: o, L: L.slice(), hl: hl, msg: msg });
    });
    return frames;
  }
  function llHTML(kind, L, hl) {
    if (!L.length) return '<div class="ll-view"><span class="head-lbl">head</span><span class="null">NULL</span></div>';
    var h = '<div class="ll-view"><span class="head-lbl">head →</span>';
    L.forEach(function (v, i) {
      h += '<span class="node' + (i === hl ? " hl" : "") + '">' + (kind === "doubly" ? '<span class="ptr prev">' + (i === 0 ? "∅" : "•") + "</span>" : "") + "<span>" + esc(v) + '</span><span class="ptr">' + (i === L.length - 1 && kind !== "circular" ? "∅" : "•") + "</span></span>";
      if (i < L.length - 1) h += '<span class="arrow">' + (kind === "doubly" ? "⇄" : "→") + "</span>";
    });
    if (kind === "circular") h += '<span class="arrow">↩ back to head (' + esc(L[0]) + ")</span>";
    else h += '<span class="arrow">→</span><span class="null">NULL</span>';
    return h + "</div>";
  }
  function setupLL(host) {
    var kind = host.getAttribute("data-kind") || "singly", init = toks(host.getAttribute("data-init") || "1 2 3 4").map(function (x) { return isNaN(+x) ? x : +x; });
    var ops = U.srcText(host).join("; ");
    var body = U.shell(host, "Linked list simulator");
    body.innerHTML = '<div class="w-row">' + U.field("List ", U.select("l-kind", [["singly", "singly linked"], ["doubly", "doubly linked"], ["circular", "circular singly"]], kind)) +
      U.field("Initial ", '<input type="text" class="l-init" size="14" value="' + esc(init.join(" ")) + '">') +
      U.field("Operations ", '<input type="text" class="l-ops" size="40" value="' + esc(ops) + '">') + '<button class="btn sm l-go" type="button">Run</button></div>' +
      '<div class="w-note">Ops: ins-head x · ins-tail x · ins-after k x · del k · del-head · del-tail · reverse · search k (separate with ;)</div>';
    var area = stepArea(body);
    function run() {
      var k = $(".l-kind", body).value;
      var fr = llRun(k, toks($(".l-init", body).value).map(function (x) { return isNaN(+x) ? x : +x; }), $(".l-ops", body).value);
      runStepper(area, fr, function (f) { area.view.innerHTML = llHTML(k, f.L, f.hl); area.note.textContent = f.op + (f.msg ? " — " + f.msg : ""); }, { ms: 900 }).go(fr.length - 1);
    }
    $(".l-go", body).addEventListener("click", run);
    $(".l-kind", body).addEventListener("change", run);
    run();
  }

  /* ================================================================
     TREE BUILDER (from traversals / level-order array)
     ================================================================ */
  function fromPreIn(pre, ino) {
    var pos = {}; ino.forEach(function (v, i) { if (v in pos) throw new Error("Labels must be distinct (" + v + " repeats)"); pos[v] = i; });
    var p = 0;
    function b(lo, hi) {
      if (lo > hi) return null;
      if (p >= pre.length) throw new Error("Traversals do not match");
      var v = pre[p++]; if (!(v in pos) || pos[v] < lo || pos[v] > hi) throw new Error("Traversals are inconsistent at " + v);
      var n = { k: v }; n.l = b(lo, pos[v] - 1); n.r = b(pos[v] + 1, hi); return n;
    }
    var r = b(0, ino.length - 1); if (p !== pre.length) throw new Error("Traversals do not match"); return r;
  }
  function fromPostIn(post, ino) {
    var pos = {}; ino.forEach(function (v, i) { if (v in pos) throw new Error("Labels must be distinct (" + v + " repeats)"); pos[v] = i; });
    var p = post.length - 1;
    function b(lo, hi) {
      if (lo > hi) return null;
      if (p < 0) throw new Error("Traversals do not match");
      var v = post[p--]; if (!(v in pos) || pos[v] < lo || pos[v] > hi) throw new Error("Traversals are inconsistent at " + v);
      var n = { k: v }; n.r = b(pos[v] + 1, hi); n.l = b(lo, pos[v] - 1); return n;
    }
    var r = b(0, ino.length - 1); if (p !== -1) throw new Error("Traversals do not match"); return r;
  }
  function fromLevelIn(lev, ino) {
    var pos = {}; ino.forEach(function (v, i) { pos[v] = i; });
    function b(levSub, lo, hi) {
      if (lo > hi || !levSub.length) return null;
      var v = levSub[0]; if (!(v in pos)) throw new Error("Traversals are inconsistent at " + v);
      var n = { k: v }, i = pos[v];
      n.l = b(levSub.filter(function (x) { return pos[x] >= lo && pos[x] < i; }), lo, i - 1);
      n.r = b(levSub.filter(function (x) { return pos[x] > i && pos[x] <= hi; }), i + 1, hi);
      return n;
    }
    return b(lev, 0, ino.length - 1);
  }
  function fromArr(arr) {
    function b(i) { if (i >= arr.length || arr[i] === "-" || arr[i] === "null") return null; return { k: arr[i], l: b(2 * i + 1), r: b(2 * i + 2) }; }
    return b(0);
  }
  function treeStats(n) {
    var s = { nodes: 0, leaves: 0, one: 0, two: 0 };
    (function w(x) { if (!x) return; s.nodes++; var c = (x.l ? 1 : 0) + (x.r ? 1 : 0); if (!c) s.leaves++; else if (c === 1) s.one++; else s.two++; w(x.l); w(x.r); })(n);
    s.height = (function h(x) { return x ? 1 + Math.max(h(x.l), h(x.r)) : -1; })(n);
    return s;
  }
  function setupTreeBuild(host) {
    var body = U.shell(host, "Binary tree builder");
    var get = function (a) { return host.getAttribute(a) || ""; };
    var mode = get("data-arr") ? "arr" : get("data-post") ? "post" : get("data-level") ? "level" : "pre";
    body.innerHTML = '<div class="w-row">' + U.field("Build from ", U.select("t-mode", [["pre", "preorder + inorder"], ["post", "postorder + inorder"], ["level", "level order + inorder"], ["arr", "level-order array (- = empty)"]], mode)) + "</div>" +
      '<div class="w-row">' + U.field('<span class="t-l1">Preorder</span> ', '<input type="text" class="t-a" size="30">') +
      '<span class="t-inwrap">' + U.field(" Inorder ", '<input type="text" class="t-b" size="30">') + "</span>" + '<button class="btn sm t-go" type="button">Build</button></div><div class="t-out"></div>';
    var vals = { pre: get("data-pre") || "A B D E C F", post: get("data-post") || "D E B F C A", level: get("data-level") || "A B C D E F", arr: get("data-arr") || "1 2 3 - 4 5 6" };
    var ino = get("data-in") || "D B E A F C";
    function sync() {
      var m = $(".t-mode", body).value;
      $(".t-l1", body).textContent = { pre: "Preorder", post: "Postorder", level: "Level order", arr: "Array" }[m];
      $(".t-a", body).value = vals[m]; $(".t-b", body).value = ino;
      $(".t-inwrap", body).style.display = m === "arr" ? "none" : "";
    }
    function run() {
      var m = $(".t-mode", body).value, A = toks($(".t-a", body).value), B = toks($(".t-b", body).value), root;
      vals[m] = $(".t-a", body).value; if (m !== "arr") ino = $(".t-b", body).value;
      try {
        if (m !== "arr" && A.length !== B.length) throw new Error("The two traversals have different lengths.");
        root = m === "pre" ? fromPreIn(A, B) : m === "post" ? fromPostIn(A, B) : m === "level" ? fromLevelIn(A, B) : fromArr(A);
      } catch (e) { $(".t-out", body).innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; return; }
      var s = treeStats(root);
      $(".t-out", body).innerHTML = D.treeSVG(toDraw(root, {}, { leaf: true }), { binary: true, title: "binary tree" }) +
        '<div class="kv-row"><span>nodes <b>' + s.nodes + "</b></span><span>leaves n₀ <b>" + s.leaves + "</b></span><span>one child n₁ <b>" + s.one + "</b></span><span>two children n₂ <b>" + s.two + "</b></span><span>height (edges) <b>" + s.height + "</b></span><span>null links <b>" + (s.nodes + 1) + "</b></span></div>" +
        U.table(null, [["Preorder", '<span class="mono">' + trav(root, "pre").join(" ") + "</span>"], ["Inorder", '<span class="mono">' + trav(root, "in").join(" ") + "</span>"],
          ["Postorder", '<span class="mono">' + trav(root, "post").join(" ") + "</span>"], ["Level order", '<span class="mono">' + level(root).join(" ") + "</span>"]]);
    }
    $(".t-mode", body).addEventListener("change", function () { sync(); run(); });
    $(".t-go", body).addEventListener("click", run);
    sync(); run();
  }

  /* ================================================================
     ARRAY ADDRESS
     ================================================================ */
  function parseDims(s) {
    return String(s).split(",").map(function (d) {
      d = d.trim(); var m = /^(-?\d+)\s*(?::|\.\.)\s*(-?\d+)$/.exec(d);
      if (m) return { lo: +m[1], hi: +m[2] };
      if (/^\d+$/.test(d)) return { lo: 0, hi: +d - 1 };
      throw new Error("Bad dimension '" + d + "' (use lo:hi or a size)");
    });
  }
  function arrAddr(base, w, dims, idx, order) {
    var n = dims.map(function (d) { return d.hi - d.lo + 1; }), k = dims.length, off = 0, terms = [];
    idx.forEach(function (x, i) { if (x < dims[i].lo || x > dims[i].hi) throw new Error("Index " + x + " is outside " + dims[i].lo + ".." + dims[i].hi); });
    for (var i = 0; i < k; i++) {
      var mult = 1, fac = [];
      if (order === "row") for (var j = i + 1; j < k; j++) { mult *= n[j]; fac.push(n[j]); }
      else for (var j2 = 0; j2 < i; j2++) { mult *= n[j2]; fac.push(n[j2]); }
      off += (idx[i] - dims[i].lo) * mult;
      terms.push("(" + idx[i] + " − " + dims[i].lo + ")" + (fac.length ? "·" + fac.join("·") : ""));
    }
    return { offset: off, addr: base + off * w, terms: terms, sizes: n, total: n.reduce(function (a, b) { return a * b; }, 1) };
  }
  function setupArrAddr(host) {
    var g = function (a, d) { return host.getAttribute(a) || d; };
    var body = U.shell(host, "Array address calculator");
    body.innerHTML = '<div class="w-row">' + U.field("Base ", '<input type="number" class="a-b" style="width:90px" value="' + g("data-base", "1000") + '">') +
      U.field("Element size w ", '<input type="number" class="a-w" style="width:60px" value="' + g("data-w", "4") + '">') +
      U.field("Dimensions (lo:hi, …) ", '<input type="text" class="a-d" size="16" value="' + esc(g("data-dims", "1:10, 1:15")) + '">') +
      U.field("Index ", '<input type="text" class="a-i" size="8" value="' + esc(g("data-index", "5, 7")) + '">') + "</div><div class=\"a-o\"></div>";
    function run() {
      try {
        var b = +$(".a-b", body).value, w = +$(".a-w", body).value, dims = parseDims($(".a-d", body).value), idx = nums($(".a-i", body).value);
        if (idx.length !== dims.length) throw new Error("Give one index per dimension (" + dims.length + ").");
        var R = arrAddr(b, w, dims, idx, "row"), C = arrAddr(b, w, dims, idx, "col"), pref = g("data-order", "row");
        var line = function (r, name) { return "<tr" + (pref === (name === "Row-major" ? "row" : "col") ? ' class="hl"' : "") + "><td>" + name + '</td><td class="mono">' + b + " + [" + r.terms.join(" + ") + "] × " + w + '</td><td class="mono">' + b + " + " + r.offset + " × " + w + " = <b>" + r.addr + "</b></td></tr>"; };
        $(".a-o", body).innerHTML = '<div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Order</th><th>Formula</th><th>Address</th></tr></thead><tbody>' + line(R, "Row-major") + line(C, "Column-major") + "</tbody></table></div>" +
          '<div class="w-note">Sizes ' + R.sizes.join(" × ") + " = " + R.total + " elements = " + R.total * w + " bytes (last address " + (b + (R.total - 1) * w) + "). Row-major: the last index changes fastest (C). Column-major: the first index changes fastest (Fortran).</div>";
      } catch (e) { $(".a-o", body).innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; }
    }
    $$("input", body).forEach(function (i) { i.addEventListener("input", run); });
    run();
  }

  /* ================================================================
     BITS
     ================================================================ */
  function bitsInfo(v, bits) {
    var M = Math.pow(2, bits), u = ((v % M) + M) % M, s = u >= M / 2 ? u - M : u;
    function wrapU(x) { return ((x % M) + M) % M; }
    function sgn(x) { x = wrapU(x); return x >= M / 2 ? x - M : x; }
    var bin = u.toString(2); while (bin.length < bits) bin = "0" + bin;
    var pop = bin.replace(/0/g, "").length;
    return { u: u, s: s, bin: bin, hex: u.toString(16).toUpperCase(), oct: u.toString(8), pop: pop,
      not: sgn(M - 1 - u), neg: sgn(-u), shl: sgn(u * 2), sar: Math.floor(s / 2), shr: Math.floor(u / 2), andm1: sgn(u & (u - 1) >>> 0) };
  }
  function setupBits(host) {
    var body = U.shell(host, "Bit-pattern calculator (two's complement)");
    body.innerHTML = '<div class="w-row">' + U.field("Value ", '<input type="number" class="k-v" style="width:120px" value="' + (host.getAttribute("data-value") || "-5") + '">') +
      U.field("Width ", U.select("k-b", [["8", "8-bit (char)"], ["16", "16-bit (short)"], ["32", "32-bit (int)"]], host.getAttribute("data-bits") || "8")) + '</div><div class="k-o"></div>';
    function run() {
      var v = Math.trunc(+$(".k-v", body).value), b = +$(".k-b", body).value, r = bitsInfo(v, b);
      var bitsHtml = '<div class="bits-row">' + r.bin.split("").map(function (c, i) { return '<span class="' + (i === 0 ? "sign " : "") + (c === "1" ? "one" : "") + '">' + c + "</span>"; }).join("") + "</div>";
      var inRange = v >= -Math.pow(2, b - 1) && v <= Math.pow(2, b) - 1;
      $(".k-o", body).innerHTML = bitsHtml + (inRange ? "" : '<div class="w-note bad">' + v + " does not fit in " + b + " bits: only the low " + b + " bits are kept (value mod 2^" + b + ").</div>") +
        U.table(["Quantity", "Value"], [["As signed (two's complement)", "<b>" + r.s + "</b>"], ["As unsigned", "<b>" + r.u + "</b>"], ["Hex / octal", "0x" + r.hex + " / 0" + r.oct], ["Set bits (popcount)", r.pop],
          ["~x (signed)", r.not + "  (= −x − 1)"], ["−x", r.neg], ["x << 1 (signed result)", r.shl], ["x >> 1 arithmetic (signed)", r.sar], ["x >> 1 logical (unsigned)", r.shr], ["x & (x − 1) (clears lowest set bit)", r.andm1],
          ["Range of signed " + b + "-bit", "−" + Math.pow(2, b - 1) + " … " + (Math.pow(2, b - 1) - 1)], ["Range of unsigned " + b + "-bit", "0 … " + (Math.pow(2, b) - 1)]]);
    }
    $(".k-v", body).addEventListener("input", run); $(".k-b", body).addEventListener("change", run);
    run();
  }

  /* ================================================================
     RECURSION TRACER
     ================================================================ */
  function recRun(code, call, names, cap) {
    cap = cap || 5000;
    var root = { name: "main", args: [], kids: [], order: 0 }, stack = [root], counts = {}, calls = 0, maxDepth = 0, out = [], events = [];
    function wrap(name, fn) {
      if (typeof fn !== "function") throw new Error(name + " is not a function in the code");
      return function () {
        var args = Array.prototype.slice.call(arguments);
        calls++; if (calls > cap) throw new Error("STOP: more than " + cap + " calls (infinite recursion?)");
        var node = { name: name, args: args, kids: [], order: calls, depth: stack.length };
        stack[stack.length - 1].kids.push(node); stack.push(node);
        if (stack.length - 1 > maxDepth) maxDepth = stack.length - 1;
        counts[name] = (counts[name] || 0) + 1;
        events.push({ t: "call", node: node });
        try { var r = fn.apply(this, args); node.ret = r; node.done = true; events.push({ t: "ret", node: node }); return r; }
        finally { stack.pop(); }
      };
    }
    function print() { out.push({ text: Array.prototype.slice.call(arguments).join(" "), ev: events.length }); }
    var src = code + "\n;" + names.map(function (n) { return n + " = __rec(" + JSON.stringify(n) + ", " + n + ");"; }).join("\n") + "\nreturn function () { return (" + call + "); };";
    var runner = new Function("__rec", "print", "printf", src)(wrap, print, print);
    var value, error = null;
    try { value = runner(); } catch (e) { error = e.message; }
    return { value: value, calls: calls, counts: counts, maxDepth: maxDepth, out: out, tree: root.kids, events: events, error: error };
  }
  function setupRec(host) {
    var call = host.getAttribute("data-call") || "fib(5)", names = toks(host.getAttribute("data-trace") || "fib"), cap = +(host.getAttribute("data-max") || 160);
    var code = (host.textContent || "").replace(/^\n+|\s+$/g, "");
    var ind = /^[ \t]*/.exec(code.split("\n").filter(function (l) { return l.trim(); })[0] || "")[0].length;
    code = code.split("\n").map(function (l) { return l.slice(Math.min(ind, /^[ \t]*/.exec(l)[0].length)); }).join("\n");
    var body = U.shell(host, "Recursion tracer");
    body.innerHTML = '<textarea class="code-edit r-code" spellcheck="false" aria-label="Code (JavaScript, mirrors the C program)"></textarea>' +
      '<div class="w-row">' + U.field("Call ", '<input type="text" class="r-call" size="16" value="' + esc(call) + '">') +
      U.field(" trace ", '<input type="text" class="r-names" size="10" value="' + esc(names.join(" ")) + '">') + '<button class="btn sm r-go" type="button">Run</button>' +
      '<span class="w-note"> The code is JavaScript written to mirror the C program; <code>print(…)</code> stands for printf.</span></div>';
    $(".r-code", body).value = code;
    $(".r-code", body).rows = Math.min(16, code.split("\n").length + 1);
    var area = stepArea(body);
    function label(n, multi) { return (multi ? n.name : "") + (multi ? "(" : "") + n.args.map(function (a) { return Array.isArray(a) ? "[…]" : String(a); }).join(",") + (multi ? ")" : ""); }
    function run() {
      var nm = toks($(".r-names", body).value), r;
      try { r = recRun($(".r-code", body).value, $(".r-call", body).value, nm); }
      catch (e) { area.view.innerHTML = '<div class="w-err">' + esc(e.message) + "</div>"; area.ctl.innerHTML = ""; area.extra.innerHTML = ""; area.note.textContent = ""; return; }
      var multi = nm.length > 1 || (r.tree[0] && r.tree[0].args.length !== 1);
      var top = r.tree[0];
      var summary = '<div class="kv-row">' + (r.error ? '<span class="bad">' + esc(r.error) + "</span>" : "<span>returns <b>" + esc(String(r.value)) + "</b></span>") +
        "<span>total calls <b>" + r.calls + "</b></span>" + Object.keys(r.counts).map(function (k) { return "<span>" + esc(k) + " called <b>" + r.counts[k] + "</b>×</span>"; }).join("") +
        "<span>max depth <b>" + r.maxDepth + "</b> (frames on the stack at once)</span></div>" +
        (r.out.length ? '<div class="w-note">Output:</div><div class="out-lines">' + esc(r.out.map(function (o) { return o.text; }).join(" ")) + "</div>" : "");
      area.extra.innerHTML = summary;
      if (!top || r.calls > cap) {
        area.ctl.innerHTML = ""; area.note.textContent = "";
        area.view.innerHTML = '<div class="w-note">' + (top ? "Call tree has " + r.calls + " nodes — too many to draw (limit " + cap + ")." : "No traced call happened.") + "</div>";
        return;
      }
      var maxLen = 1;
      (function w(n) { var l = label(n, multi).length; if (l > maxLen) maxLen = l; n.kids.forEach(w); })(top);
      var dx = Math.max(40, maxLen * 8 + 16);
      var evs = r.events.length > 600 ? null : r.events;
      function draw(upto) {
        var active = {}, seen = {};
        if (evs) {
          for (var i = 0; i <= upto && i < evs.length; i++) { var e = evs[i]; seen[e.node.order] = e.t === "ret" ? "ret" : "act"; }
        }
        var cur = evs && evs[upto] ? evs[upto].node.order : -1;
        function conv(n) {
          var st = evs ? seen[n.order] : "ret";
          return { label: label(n, multi), cls: n.order === cur ? "hl" : st === "act" ? "c1" : st === "ret" ? "ok" : "dim",
            sub: st === "ret" && n.ret !== undefined ? "→ " + (typeof n.ret === "number" ? fmt(n.ret) : String(n.ret)) : null, kids: n.kids.map(conv) };
        }
        void active;
        return D.treeSVG(conv(top), { dx: dx, dy: 60, title: "recursion tree", r: 16 });
      }
      if (!evs) { area.ctl.innerHTML = ""; area.view.innerHTML = draw(0); area.note.textContent = "Final call tree (too many events to step)."; return; }
      runStepper(area, evs, function (e, i) {
        area.view.innerHTML = draw(i);
        var printed = r.out.filter(function (o) { return o.ev <= i + 1; }).map(function (o) { return o.text; });
        area.note.innerHTML = (e.t === "call" ? "Call " : "Return from ") + "<b>" + esc(label(e.node, true)) + "</b>" + (e.t === "ret" && e.node.ret !== undefined ? " = " + esc(String(e.node.ret)) : "") +
          " · depth " + e.node.depth + (printed.length ? ' · output so far: <span class="mono">' + esc(printed.join(" ")) + "</span>" : "");
      }, { ms: 500 }).go(evs.length - 1);
    }
    $(".r-go", body).addEventListener("click", run);
    run();
  }

  /* ================================================================
     register + exports
     ================================================================ */
  D.register("sort-sim", setupSort);
  D.register("bst-sim", setupBst);
  D.register("heap-sim", setupHeap);
  D.register("hash-sim", setupHash);
  D.register("expr-sim", setupExpr);
  D.register("sq-sim", setupSq);
  D.register("ll-sim", setupLL);
  D.register("tree-build", setupTreeBuild);
  D.register("arr-addr", setupArrAddr);
  D.register("bits-calc", setupBits);
  D.register("rec-sim", setupRec);
  D.eng.ds = {
    sortTrace: sortTrace, bstBuild: bstBuild, heapBuild: heapBuild, heapExtract: heapExtract, hashInsert: hashInsert, compileInt: compileInt,
    in2post: in2post, in2pre: function (x) { return in2post(x, true); }, evalFix: evalFix, sqRun: sqRun, stackPerm: stackPerm, llRun: llRun,
    fromPreIn: fromPreIn, fromPostIn: fromPostIn, fromLevelIn: fromLevelIn, fromArr: fromArr, trav: trav, level: level, treeStats: treeStats,
    arrAddr: arrAddr, parseDims: parseDims, bitsInfo: bitsInfo, recRun: recRun
  };
})();
