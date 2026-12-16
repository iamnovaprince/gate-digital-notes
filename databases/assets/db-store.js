/* =====================================================================
   GATE CSE · Databases — storage engine (db-store.js)
   ---------------------------------------------------------------------
   DB.eng.store:
     fileCalc(o)            blocking factor, blocks, index sizes, multilevel levels, costs
     orders(o)              B+ internal / leaf order, B-tree order from block size
     heights(o)             min / max levels for n keys (B+ and B)
     Tree(kind, order, leafMax, bias) .insert(k) .remove(k) .snapshot()   B / B+ tree
     ExtHash(cap, bits, width)  extendible hashing
     erMap(text)            ER spec → relational schema with minimum tables
   Widgets: .idx-calc, .bpt-sim, .hash-sim, .er-map
   ===================================================================== */
(function () {
  "use strict";
  var DB = window.DB, U = DB.util, esc = U.esc;
  function $(s, r) { return (r || document).querySelector(s); }
  var ceil = Math.ceil, floor = Math.floor;
  function log2c(x) { return x <= 1 ? 0 : ceil(Math.log2(x) - 1e-12); }

  /* ---------------- file & index numericals ---------------- */
  function levelsFrom(b1, fo) {
    var lv = [b1];
    while (lv[lv.length - 1] > 1) lv.push(ceil(lv[lv.length - 1] / fo));
    return lv;
  }
  function fileCalc(o) {
    var B = o.b, R = o.r, n = o.n, V = o.k, P = o.p, Pr = o.pr || o.p, out = {};
    out.bfr = o.spanned ? B / R : floor(B / R);
    out.blocks = ceil(n * R / B - 1e-9);
    if (!o.spanned) out.blocks = ceil(n / out.bfr);
    out.linearAvg = out.blocks / 2;
    out.binary = log2c(out.blocks);
    out.entry = V + P;
    out.bfri = floor(B / (V + P));
    out.fo = out.bfri;
    // primary index: one entry per data block
    out.prim = { entries: out.blocks, blocks: ceil(out.blocks / out.bfri) };
    out.prim.cost = log2c(out.prim.blocks) + 1;
    out.prim.levels = levelsFrom(out.prim.blocks, out.fo);
    out.prim.mlCost = out.prim.levels.length + 1;
    // secondary (dense) index on a key: one entry per record (entry uses a block or record pointer)
    var es = V + (o.pr ? Pr : P);
    out.sec = { entry: es, bfri: floor(B / es), entries: n };
    out.sec.blocks = ceil(n / out.sec.bfri);
    out.sec.cost = log2c(out.sec.blocks) + 1;
    out.sec.levels = levelsFrom(out.sec.blocks, out.sec.bfri);
    out.sec.mlCost = out.sec.levels.length + 1;
    if (o.d) { out.clu = { entries: o.d, blocks: ceil(o.d / out.bfri) }; out.clu.cost = log2c(out.clu.blocks) + 1; out.clu.levels = levelsFrom(out.clu.blocks, out.fo); }
    return out;
  }
  function orders(o) {
    var B = o.b, K = o.k, P = o.p, Pr = o.pr || o.p;
    return {
      bpInternal: floor((B + K) / (P + K)),
      bpLeaf: floor((B - P) / (K + Pr)),
      btree: floor((B + K + Pr) / (P + K + Pr))
    };
  }
  function heights(o) {
    var n = o.n, p = o.p, pl = o.leaf || (p - 1), t = ceil(p / 2), tl = ceil(pl / 2), res = {};
    // B+ : levels including the leaf level
    var h = 1; while (Math.pow(p, h - 1) * pl < n) h++;
    res.bpMin = h;
    var H = 1; // max levels: largest h with minimum keys(h) <= n
    function minKeys(h) { return h === 1 ? 1 : 2 * Math.pow(t, h - 2) * tl; }
    while (minKeys(H + 1) <= n) H++;
    res.bpMax = H;
    var hb = 1; while (Math.pow(p, hb) - 1 < n) hb++;
    res.bMin = hb;
    var HB = 1; while (2 * Math.pow(t, HB) - 1 <= n) HB++;
    res.bMax = HB;
    res.table = [];
    for (var L = 1; L <= Math.max(res.bpMax, res.bMax, 1) + 1 && L <= 8; L++) {
      res.table.push({ L: L, bpMaxKeys: Math.pow(p, L - 1) * pl, bpMinKeys: minKeys(L), bMaxKeys: Math.pow(p, L) - 1, bMinKeys: L === 1 ? 1 : 2 * Math.pow(t, L - 1) - 1 });
    }
    return res;
  }

  /* ---------------- B / B+ tree ---------------- */
  function Node(leaf) { this.leaf = leaf; this.keys = []; this.kids = []; }
  function Tree(kind, order, leafMax, bias) {
    this.kind = kind === "btree" ? "btree" : "bplus";
    this.p = order;                     // max children of an internal node
    this.m = order - 1;                 // max keys of an internal node
    this.lm = this.kind === "bplus" ? (leafMax || order - 1) : order - 1;
    this.bias = bias === "right" ? "right" : "left";
    this.root = new Node(true);
    this.log = [];
    this.splits = 0; this.merges = 0;
  }
  Tree.prototype.minKeysInternal = function () { return ceil(this.p / 2) - 1; };
  Tree.prototype.minKeysLeaf = function () { return this.kind === "bplus" ? ceil(this.lm / 2) : ceil(this.p / 2) - 1; };
  Tree.prototype.findPath = function (k) {
    var path = [], n = this.root;
    while (true) {
      var i = 0;
      if (this.kind === "bplus") { while (i < n.keys.length && k >= n.keys[i]) i++; }
      else { while (i < n.keys.length && k > n.keys[i]) i++; if (i < n.keys.length && n.keys[i] === k) { path.push({ n: n, i: i, hit: true }); return path; } }
      path.push({ n: n, i: i });
      if (n.leaf) return path;
      n = n.kids[i];
    }
  };
  Tree.prototype.insert = function (k) {
    var path = this.findPath(k), last = path[path.length - 1], leaf = last.n;
    if (leaf.keys.indexOf(k) >= 0) { this.log.push("Key " + k + " is already present: ignored."); return; }
    var pos = 0; while (pos < leaf.keys.length && leaf.keys[pos] < k) pos++;
    leaf.keys.splice(pos, 0, k);
    var msgs = ["Insert " + k + " into " + (leaf === this.root ? "the root" : "a leaf") + " → [" + leaf.keys.join(", ") + "]"];
    var cap = leaf.leaf ? (this.kind === "bplus" ? this.lm : this.m) : this.m;
    var node = leaf, depth = path.length - 1, carry = null;
    while (node.keys.length > (node.leaf && this.kind === "bplus" ? this.lm : this.m)) {
      this.splits++;
      var right = new Node(node.leaf), up;
      if (node.leaf && this.kind === "bplus") {
        var tot = node.keys.length, L = this.bias === "left" ? ceil(tot / 2) : floor(tot / 2);
        right.keys = node.keys.splice(L);
        right.next = node.next; node.next = right;
        up = right.keys[0];
        msgs.push("Leaf overflows (" + tot + " > " + this.lm + " keys): split into [" + node.keys.join(", ") + "] and [" + right.keys.join(", ") + "]; copy " + up + " up");
      } else {
        var mm = node.keys.length - 1, L2 = this.bias === "left" ? ceil(mm / 2) : floor(mm / 2);
        up = node.keys[L2];
        right.keys = node.keys.splice(L2 + 1);
        node.keys.pop();
        if (!node.leaf) right.kids = node.kids.splice(L2 + 1);
        msgs.push((node.leaf ? "Node" : "Internal node") + " overflows (" + (mm + 1) + " > " + this.m + " keys): left [" + node.keys.join(", ") + "], push " + up + " up, right [" + right.keys.join(", ") + "]");
      }
      if (depth === 0) {
        var nr = new Node(false); nr.keys = [up]; nr.kids = [node, right]; this.root = nr;
        msgs.push("Root split: new root [" + up + "] — height grows by one");
        break;
      }
      var parent = path[depth - 1].n, ci = parent.kids.indexOf(node);
      parent.keys.splice(ci, 0, up); parent.kids.splice(ci + 1, 0, right);
      node = parent; depth--;
    }
    void cap; void carry;
    this.log.push(msgs.join(". ") + ".");
  };
  Tree.prototype.remove = function (k) {
    var path = this.findPath(k), msgs = [];
    var last = path[path.length - 1];
    if (this.kind === "btree") return this.removeB(k, path);
    var leaf = last.n, at = leaf.keys.indexOf(k);
    if (at < 0) { this.log.push("Delete " + k + ": not found."); return; }
    leaf.keys.splice(at, 1);
    msgs.push("Delete " + k + " from leaf → [" + leaf.keys.join(", ") + "]");
    this.fixLeaf(path, path.length - 1, msgs);
    // separators equal to the deleted key are refreshed to the new smallest key of the right subtree
    this.refresh(this.root);
    this.log.push(msgs.join(". ") + ".");
  };
  Tree.prototype.refresh = function (n) {
    if (n.leaf) return n.keys[0];
    var self = this, mins = n.kids.map(function (c) { return self.refresh(c); });
    for (var i = 0; i < n.keys.length; i++) if (mins[i + 1] !== undefined) n.keys[i] = mins[i + 1];
    return mins[0];
  };
  Tree.prototype.fixLeaf = function (path, d, msgs) {
    var node = path[d].n;
    if (d === 0) { if (!node.leaf && node.keys.length === 0 && node.kids.length === 1) { this.root = node.kids[0]; msgs.push("Root has one child: it becomes the new root (height shrinks)"); } return; }
    var min = node.leaf ? this.minKeysLeaf() : this.minKeysInternal();
    if (node.keys.length >= min) return;
    var bpl = node.leaf && this.kind === "bplus";
    var parent = path[d - 1].n, ci = parent.kids.indexOf(node), Ls = parent.kids[ci - 1], Rs = parent.kids[ci + 1];
    var who = node.leaf ? "Leaf" : "Internal node";
    if (Ls && Ls.keys.length > min) {
      if (bpl) { node.keys.unshift(Ls.keys.pop()); parent.keys[ci - 1] = node.keys[0]; }
      else { node.keys.unshift(parent.keys[ci - 1]); parent.keys[ci - 1] = Ls.keys.pop(); if (!node.leaf) node.kids.unshift(Ls.kids.pop()); }
      msgs.push(who + " underflows: borrow from left sibling" + (bpl ? "" : " through the parent") + ", separator becomes " + parent.keys[ci - 1]); return;
    }
    if (Rs && Rs.keys.length > min) {
      if (bpl) { node.keys.push(Rs.keys.shift()); parent.keys[ci] = Rs.keys[0]; }
      else { node.keys.push(parent.keys[ci]); parent.keys[ci] = Rs.keys.shift(); if (!node.leaf) node.kids.push(Rs.kids.shift()); }
      msgs.push(who + " underflows: borrow from right sibling" + (bpl ? "" : " through the parent") + ", separator becomes " + parent.keys[ci]); return;
    }
    this.merges++;
    if (Ls) {
      if (bpl) { Ls.keys = Ls.keys.concat(node.keys); Ls.next = node.next; }
      else { Ls.keys = Ls.keys.concat([parent.keys[ci - 1]], node.keys); Ls.kids = Ls.kids.concat(node.kids); }
      parent.keys.splice(ci - 1, 1); parent.kids.splice(ci, 1);
      msgs.push(who + " underflows and no sibling can lend: merge with left sibling" + (bpl ? "" : " (separator comes down)") + " → [" + Ls.keys.join(", ") + "]");
    } else {
      if (bpl) { node.keys = node.keys.concat(Rs.keys); node.next = Rs.next; }
      else { node.keys = node.keys.concat([parent.keys[ci]], Rs.keys); node.kids = node.kids.concat(Rs.kids); }
      parent.keys.splice(ci, 1); parent.kids.splice(ci + 1, 1);
      msgs.push(who + " underflows and no sibling can lend: merge with right sibling" + (bpl ? "" : " (separator comes down)") + " → [" + node.keys.join(", ") + "]");
    }
    this.fixLeaf(path, d - 1, msgs);
  };
  Tree.prototype.removeB = function (k, path) {
    var msgs = [], last = path[path.length - 1];
    if (!last.hit) { this.log.push("Delete " + k + ": not found."); return; }
    var node = last.n, i = last.i;
    if (!node.leaf) {
      // replace with in-order predecessor
      var p2 = path.slice(), cur = node.kids[i];
      p2.push({ n: cur, i: 0 });
      while (!cur.leaf) { cur = cur.kids[cur.kids.length - 1]; p2.push({ n: cur }); }
      var pred = cur.keys.pop();
      node.keys[i] = pred;
      msgs.push("Delete " + k + " from an internal node: replace it with its in-order predecessor " + pred);
      path = p2;
    } else { node.keys.splice(i, 1); msgs.push("Delete " + k + " from a leaf → [" + node.keys.join(", ") + "]"); }
    this.fixLeaf(path, path.length - 1, msgs);
    this.log.push(msgs.join(". ") + ".");
  };
  Tree.prototype.snapshot = function () {
    function cp(n) { return { leaf: n.leaf, keys: n.keys.slice(), kids: n.kids.map(cp) }; }
    return cp(this.root);
  };
  function stats(s) {
    var nodes = 0, levels = 0, keys = 0, leaves = 0;
    (function walk(n, d) { nodes++; keys += n.keys.length; if (d > levels) levels = d; if (!n.kids.length) leaves++; n.kids.forEach(function (c) { walk(c, d + 1); }); })(s, 1);
    return { nodes: nodes, levels: levels, keys: keys, leaves: leaves, internal: nodes - leaves };
  }
  function treeSVG(s, opt) {
    opt = opt || {};
    var cw = 30, ch = 26, gapX = 16, gapY = 54, levels = [], placed = [];
    (function walk(n, d) { (levels[d] = levels[d] || []).push(n); n.kids.forEach(function (c) { walk(c, d + 1); }); })(s, 0);
    function w(n) { return Math.max(1, n.keys.length) * cw; }
    var x = 10;
    // leaves left to right, parents centred over children
    (function place(n) {
      if (!n.kids.length) { n._x = x; x += w(n) + gapX; return; }
      n.kids.forEach(place);
      var a = n.kids[0], b = n.kids[n.kids.length - 1];
      n._x = (a._x + b._x + w(b)) / 2 - w(n) / 2;
    })(s);
    // fix overlaps on upper levels
    levels.forEach(function (L) { for (var i = 1; i < L.length; i++) { var min = L[i - 1]._x + w(L[i - 1]) + gapX; if (L[i]._x < min) L[i]._x = min; } });
    var minX = Infinity, maxX = 0;
    levels.forEach(function (L, d) { L.forEach(function (n) { n._y = 10 + d * (ch + gapY); minX = Math.min(minX, n._x); maxX = Math.max(maxX, n._x + w(n)); }); });
    var W = maxX - minX + 20, H = levels.length * (ch + gapY) - gapY + 24, dx = 10 - minX;
    var svg = '<svg class="bpt-svg" viewBox="0 0 ' + W + " " + H + '" style="max-width:' + Math.min(W * 1.1, 920) + 'px" role="img" aria-label="' + esc(opt.title || "tree") + '">';
    levels.forEach(function (L) {
      L.forEach(function (n) {
        n.kids.forEach(function (c, i) {
          var px = Math.max(n._x + dx + 3, Math.min(n._x + dx + w(n) - 3, n._x + dx + i * cw));
          svg += '<line class="ln thin" x1="' + px + '" y1="' + (n._y + ch) + '" x2="' + (c._x + dx + w(c) / 2) + '" y2="' + (c._y - 1) + '"/>';
        });
      });
    });
    if (opt.chain) {
      var leaves = levels[levels.length - 1].filter(function (n) { return !n.kids.length; });
      for (var i = 1; i < leaves.length; i++) {
        var a = leaves[i - 1], b = leaves[i];
        svg += '<line class="ln dash c2" x1="' + (a._x + dx + w(a)) + '" y1="' + (a._y + ch / 2) + '" x2="' + (b._x + dx - 2) + '" y2="' + (b._y + ch / 2) + '" marker-end="url(#arr-c2)"/>';
      }
    }
    levels.forEach(function (L) {
      L.forEach(function (n) {
        var x0 = n._x + dx, leaf = !n.kids.length;
        svg += '<rect class="bnode' + (leaf ? " leaf" : "") + (opt.hl && n.keys.indexOf(opt.hl) >= 0 ? " hl" : "") + '" x="' + x0 + '" y="' + n._y + '" width="' + w(n) + '" height="' + ch + '" rx="4"/>';
        n.keys.forEach(function (k, j) {
          if (j) svg += '<line class="bsep" x1="' + (x0 + j * cw) + '" y1="' + n._y + '" x2="' + (x0 + j * cw) + '" y2="' + (n._y + ch) + '"/>';
          svg += '<text class="bkey' + (k === opt.hl ? " hl" : "") + '" x="' + (x0 + j * cw + cw / 2) + '" y="' + (n._y + ch / 2 + 4.5) + '">' + esc(k) + "</text>";
        });
      });
    });
    return svg + "</svg>";
  }

  /* ---------------- extendible hashing ---------------- */
  function ExtHash(cap, bits, width) {
    this.cap = cap; this.msb = bits === "msb"; this.W = width || 8;
    this.g = 0; this.dir = [{ d: 0, keys: [], id: 0 }]; this.nid = 1; this.log = []; this.splits = 0; this.doublings = 0;
  }
  ExtHash.prototype.idx = function (k, g) {
    if (g === 0) return 0;
    return this.msb ? (k >>> (this.W - g)) & ((1 << g) - 1) : k & ((1 << g) - 1);
  };
  ExtHash.prototype.bin = function (k) { var s = (k >>> 0).toString(2); while (s.length < this.W) s = "0" + s; return s; };
  ExtHash.prototype.insert = function (k) {
    var msgs = ["Insert " + k + " (" + this.bin(k) + ")"], guard = 0;
    while (guard++ < 40) {
      var i = this.idx(k, this.g), b = this.dir[i];
      if (b.keys.length < this.cap) { b.keys.push(k); msgs.push("→ directory entry " + (this.g ? i.toString(2).padStart(this.g, "0") : "(none)") + ", bucket has room"); break; }
      if (b.d === this.g) {
        this.g++; this.doublings++;
        var nd = [];
        for (var j = 0; j < (1 << this.g); j++) {
          var old = this.msb ? j >>> 1 : j & ((1 << (this.g - 1)) - 1);
          nd.push(this.dir[old]);
        }
        this.dir = nd;
        msgs.push("bucket full and local depth = global depth → double the directory (global depth " + this.g + ")");
        if (this.g > this.W) { msgs.push("too many identical bits: cannot split further (overflow)"); break; }
        continue;
      }
      // split bucket b
      this.splits++;
      var nb = { d: b.d + 1, keys: [], id: this.nid++ }, self = this;
      b.d++;
      var all = b.keys.concat([]); b.keys = [];
      for (var t = 0; t < this.dir.length; t++) {
        if (this.dir[t] !== b) continue;
        var bit = this.msb ? (t >>> (this.g - b.d)) & 1 : (t >>> (b.d - 1)) & 1;
        if (bit) this.dir[t] = nb;
      }
      all.forEach(function (x) { self.dir[self.idx(x, self.g)].keys.push(x); });
      msgs.push("split the full bucket (local depth now " + b.d + ") and redistribute [" + all.join(", ") + "]");
    }
    this.log.push(msgs.join(" "));
  };
  ExtHash.prototype.snapshot = function () {
    var seen = [], buckets = [];
    var dir = this.dir.map(function (b) { var i = seen.indexOf(b); if (i < 0) { seen.push(b); buckets.push({ d: b.d, keys: b.keys.slice() }); i = seen.length - 1; } return i; });
    return { g: this.g, dir: dir, buckets: buckets };
  };

  /* ---------------- ER → relational ---------------- */
  function parseAttrs(s) {
    // a*, b, {c}, d(e, f), [g]
    var out = [], depth = 0, cur = "";
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (c === "(") depth++; if (c === ")") depth--;
      if (c === "," && depth === 0) { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.map(function (a) {
      var o = { key: /\*$/.test(a) }; a = a.replace(/\*$/, "").trim();
      if (/^\{.*\}$/.test(a)) { o.mv = true; a = a.slice(1, -1).trim(); }
      if (/^\[.*\]$/.test(a)) { o.derived = true; a = a.slice(1, -1).trim(); }
      var m = /^(\w+)\s*\((.*)\)$/.exec(a);
      if (m) { o.name = m[1]; o.parts = parseAttrs(m[2]); } else o.name = a;
      return o;
    });
  }
  function flat(attrs) { var o = []; attrs.forEach(function (a) { if (a.derived || a.mv) return; if (a.parts) flat(a.parts).forEach(function (p) { o.push({ name: p.name, key: a.key || p.key }); }); else o.push({ name: a.name, key: a.key }); }); return o; }
  function erParse(text) {
    var E = {}, order = [], R = [], ISA = [];
    String(text).split("\n").forEach(function (raw) {
      var l = raw.trim(); if (!l || l.indexOf("//") === 0) return;
      var m;
      if ((m = /^(weak\s+)?entity\s+(\w+)\s*\((.*)\)\s*(?:owner\s+(\w+)(?:\s+via\s+(\w+))?)?\s*$/i.exec(l)) || (m = /^(weak)\s+(\w+)\s*\((.*)\)\s*(?:owner\s+(\w+)(?:\s+via\s+(\w+))?)?\s*$/i.exec(l))) {
        var e = { name: m[2], attrs: parseAttrs(m[3]), weak: !!m[1], owner: m[4] || null, via: m[5] || null };
        if (e.weak && !e.owner) throw new Error("weak entity " + e.name + " needs 'owner X'");
        E[e.name] = e; order.push(e.name); return;
      }
      if ((m = /^rel(?:ationship)?\s+(\w+)\s*\(([^;]*)(?:;(.*))?\)\s*$/i.exec(l))) {
        var parts = m[2].split(",").map(function (p) {
          var t = p.trim().split(/\s+/), nm = t[0].split(":");
          var card = (t[1] || "N").toUpperCase(), part = (t[2] || "partial").toLowerCase();
          if (!/^(1|N|M)$/.test(card)) throw new Error("cardinality must be 1, N or M in " + p.trim());
          if (!/^(total|partial)$/.test(part)) throw new Error("participation must be total or partial in " + p.trim());
          return { e: nm[0], role: nm[1] || null, card: card === "M" ? "N" : card, total: part === "total" };
        });
        R.push({ name: m[1], parts: parts, attrs: m[3] ? parseAttrs(m[3]) : [] }); return;
      }
      if ((m = /^isa\s+(\w+)\s*(?:->|→)\s*([\w\s,]+?)\s*(?:\((.*)\))?\s*$/i.exec(l))) {
        ISA.push({ sup: m[1], subs: m[2].split(",").map(function (x) { return x.trim(); }), opts: (m[3] || "").toLowerCase() }); return;
      }
      throw new Error("cannot read ER line: " + l);
    });
    R.forEach(function (r) { r.parts.forEach(function (p) { if (!E[p.e]) throw new Error("relationship " + r.name + " uses unknown entity " + p.e); }); });
    return { E: E, order: order, R: R, ISA: ISA };
  }
  function erMap(text) {
    var M = erParse(text), tables = [], notes = [], tableOf = {};
    function keyOf(name, seen) {
      var e = M.E[name]; seen = seen || {};
      if (seen[name]) throw new Error("cyclic weak-entity ownership at " + name);
      seen[name] = 1;
      var own = flat(e.attrs).filter(function (a) { return a.key; }).map(function (a) { return a.name; });
      var sup = M.ISA.filter(function (i) { return i.subs.indexOf(name) >= 0; })[0];
      if (sup && !own.length) return keyOf(sup.sup, seen);
      if (e.weak) return keyOf(e.owner, seen).concat(own);
      if (!own.length) throw new Error("entity " + name + " has no key attribute (mark one with *)");
      return own;
    }
    // entity tables
    M.order.forEach(function (n) {
      var e = M.E[n], t = { name: n, cols: [], pk: keyOf(n), fks: [], from: [n] };
      if (e.weak) { var ok = keyOf(e.owner); ok.forEach(function (c) { t.cols.push(c); }); t.fks.push({ cols: ok, ref: e.owner }); notes.push(n + " is weak: its table takes the owner key " + ok.join(", ") + " and the identifying relationship" + (e.via ? " " + e.via : "") + " needs no table"); }
      var sup = M.ISA.filter(function (i) { return i.subs.indexOf(n) >= 0; })[0];
      if (sup) { var sk = keyOf(sup.sup); sk.forEach(function (c) { if (t.cols.indexOf(c) < 0) t.cols.push(c); }); t.fks.push({ cols: sk, ref: sup.sup }); }
      flat(e.attrs).forEach(function (a) { if (t.cols.indexOf(a.name) < 0) t.cols.push(a.name); });
      e.attrs.forEach(function (a) { if (a.derived) notes.push(n + "." + a.name + " is derived: not stored"); });
      tables.push(t); tableOf[n] = t;
      e.attrs.forEach(function (a) {
        if (!a.mv) return;
        var k = keyOf(n), cols = k.concat(a.parts ? flat(a.parts).map(function (p) { return p.name; }) : [a.name]);
        tables.push({ name: n + "_" + a.name, cols: cols, pk: cols.slice(), fks: [{ cols: k, ref: n }], from: [] });
        notes.push(n + "." + a.name + " is multivalued: separate table " + n + "_" + a.name);
      });
    });
    // relationships
    M.R.forEach(function (r) {
      var isIdent = M.order.some(function (n) {
        var e = M.E[n]; if (!e.weak) return false;
        if (e.via) return e.via === r.name;
        return r.parts.length === 2 && r.parts.some(function (p) { return p.e === n; }) && r.parts.some(function (p) { return p.e === e.owner; });
      });
      if (isIdent) return;
      var rattrs = flat(r.attrs).map(function (a) { return a.name; });
      function fkCols(p) { return keyOf(p.e).map(function (c) { return p.role ? p.role + "_" + c : (r.parts.filter(function (q) { return q.e === p.e; }).length > 1 ? p.e + "_" + c : c); }); }
      if (r.parts.length === 2) {
        var a = r.parts[0], b = r.parts[1];
        if (a.card === "N" && b.card === "N") {
          var cols = fkCols(a).concat(fkCols(b));
          tables.push({ name: r.name, cols: cols.concat(rattrs), pk: cols.slice(), fks: [{ cols: fkCols(a), ref: a.e }, { cols: fkCols(b), ref: b.e }], from: [r.name] });
          notes.push(r.name + " is M:N → its own table with both keys as the primary key");
          return;
        }
        if (a.card === "1" && b.card === "1") {
          if (a.total && b.total && a.e !== b.e && tableOf[a.e] !== tableOf[b.e]) {
            var ta = tableOf[a.e], tb = tableOf[b.e];
            tb.cols.forEach(function (c) { if (ta.cols.indexOf(c) < 0) ta.cols.push(c); });
            rattrs.forEach(function (c) { ta.cols.push(c); });
            ta.name = ta.name + "_" + tb.name; ta.from = ta.from.concat(tb.from); ta.alt = tb.pk;
            tb.fks.forEach(function (f) { ta.fks.push(f); });
            tables.splice(tables.indexOf(tb), 1);
            M.order.forEach(function (n) { if (tableOf[n] === tb) tableOf[n] = ta; });
            notes.push(r.name + " is 1:1 with total participation on both sides → " + a.e + " and " + b.e + " merge into one table");
            return;
          }
          var side = b.total && !a.total ? b : a, other = side === a ? b : a;
          var t = tableOf[side.e], fc = fkCols(other);
          fc.forEach(function (c) { t.cols.push(c); }); rattrs.forEach(function (c) { t.cols.push(c); });
          t.fks.push({ cols: fc, ref: other.e, unique: true, notnull: side.total });
          notes.push(r.name + " is 1:1 → foreign key (UNIQUE) in " + side.e + (side.total ? " (the total side, so it is never NULL)" : " (either side works)"));
          return;
        }
        var many = a.card === "N" ? a : b, one = many === a ? b : a;
        var tm = tableOf[many.e], fc2 = fkCols(one);
        fc2.forEach(function (c) { tm.cols.push(c); }); rattrs.forEach(function (c) { tm.cols.push(c); });
        tm.fks.push({ cols: fc2, ref: one.e, notnull: many.total });
        notes.push(r.name + " is 1:N → foreign key " + fc2.join(", ") + " in " + many.e + " (the N side)" + (many.total ? ", NOT NULL because participation is total" : ""));
        return;
      }
      var all = [], pk = [], fks = [];
      var ones = r.parts.filter(function (p) { return p.card === "1"; });
      r.parts.forEach(function (p) { var c = fkCols(p); all = all.concat(c); fks.push({ cols: c, ref: p.e }); if (p.card !== "1" || ones.length === r.parts.length) pk = pk.concat(c); });
      if (!pk.length) pk = all.slice();
      tables.push({ name: r.name, cols: all.concat(rattrs), pk: pk, fks: fks, from: [r.name] });
      notes.push(r.name + " has degree " + r.parts.length + " → its own table" + (ones.length ? " (keys of the '1' sides are not needed in the primary key)" : ""));
    });
    M.ISA.forEach(function (i) { notes.push("ISA " + i.sup + " → " + i.subs.join(", ") + (i.opts ? " (" + i.opts + ")" : "") + ": one table per entity set, subclasses keep the superclass key" + (/total/.test(i.opts) && /disjoint/.test(i.opts) ? "; because it is total and disjoint, the superclass table could be dropped (subclass tables repeat its attributes)" : "")); });
    return { tables: tables, notes: notes, count: tables.length };
  }

  DB.eng.store = { fileCalc: fileCalc, orders: orders, heights: heights, Tree: Tree, stats: stats, ExtHash: ExtHash, erMap: erMap, treeSVG: treeSVG };

  /* =====================================================================
     WIDGETS
     ===================================================================== */
  function num(host, a, d) { var v = host.getAttribute(a); return v == null || v === "" ? d : Number(v); }
  DB.register("idx-calc", function (host) {
    var mode = host.getAttribute("data-mode") || "file";
    var F = { file: [["b", "Block size B (bytes)", 1024], ["r", "Record size R", 100], ["n", "Records r", 30000], ["k", "Key field V", 9], ["p", "Block pointer P", 6], ["pr", "Record pointer Pr (0 = use P)", 0], ["d", "Distinct values (clustering; 0 = skip)", 0]],
      order: [["b", "Block size B", 512], ["k", "Key size K", 9], ["p", "Child / block pointer P", 6], ["pr", "Record (data) pointer Pr", 7]],
      height: [["n", "Number of keys n", 1000], ["p", "Order p (max children)", 5], ["leaf", "Max keys per B+ leaf (0 = p − 1)", 0]] }[mode];
    if (!F) throw new Error("data-mode must be file, order or height");
    var body = U.shell(host, { file: "File & index calculator", order: "B / B+ tree order from block size", height: "B / B+ tree height bounds" }[mode]);
    body.innerHTML = '<div class="w-row idx-in">' + F.map(function (f) { return U.field(f[1] + " ", '<input type="number" data-k="' + f[0] + '" value="' + num(host, "data-" + f[0], f[2]) + '" style="width:92px">'); }).join(" ") +
      (mode === "file" ? ' <label class="w-field"><input type="checkbox" class="sp"' + (host.getAttribute("data-spanned") === "1" ? " checked" : "") + "> spanned records</label>" : "") + '</div><div class="idx-out w-out"></div>';
    function val(k) { var e = body.querySelector('[data-k="' + k + '"]'); return e ? Number(e.value) : 0; }
    function run() {
      var o = {}; F.forEach(function (f) { o[f[0]] = val(f[0]); });
      var out = $(".idx-out", body), h = "";
      try {
        if (mode === "file") {
          o.spanned = $(".sp", body).checked;
          var r = fileCalc(o);
          h += '<div class="tbl-wrap"><table class="tbl dense"><tbody>' +
            "<tr><td>Blocking factor bfr</td><td>" + (o.spanned ? "B / R = " + U.fmt(r.bfr) : "⌊" + o.b + " / " + o.r + "⌋ = <b>" + r.bfr + "</b> records/block") + "</td></tr>" +
            "<tr><td>Data blocks b</td><td>⌈" + o.n + (o.spanned ? " × " + o.r + " / " + o.b : " / " + r.bfr) + "⌉ = <b>" + r.blocks + "</b></td></tr>" +
            "<tr><td>Linear search (avg / worst)</td><td>" + U.fmt(r.linearAvg) + " / " + r.blocks + " block accesses</td></tr>" +
            "<tr><td>Binary search on the ordered file</td><td>⌈log₂ " + r.blocks + "⌉ = <b>" + r.binary + "</b> block accesses</td></tr>" +
            "<tr><td>Index entry (V + P)</td><td>" + o.k + " + " + o.p + " = " + r.entry + " bytes · index bfr (fan-out fo) = ⌊" + o.b + " / " + r.entry + "⌋ = <b>" + r.bfri + "</b></td></tr>" +
            "</tbody></table></div>";
          function idxRow(nm, x, extra) {
            return "<tr><td>" + nm + "</td><td>" + x.entries + "</td><td>" + x.blocks + "</td><td>⌈log₂ " + x.blocks + "⌉ + 1 = <b>" + x.cost + "</b></td><td>" + x.levels.join(" → ") + " (" + x.levels.length + " level" + (x.levels.length > 1 ? "s" : "") + ")</td><td><b>" + (x.levels.length + 1) + "</b></td>" + (extra || "") + "</tr>";
          }
          h += '<div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Index</th><th>Entries</th><th>Index blocks</th><th>Search cost (single level)</th><th>Multilevel blocks per level</th><th>Multilevel cost</th></tr></thead><tbody>' +
            idxRow("Primary (sparse, 1 per data block)", r.prim) + idxRow("Secondary on a key (dense, 1 per record)" + (o.pr ? ", entry " + r.sec.entry + " B" : ""), r.sec) + (r.clu ? idxRow("Clustering (1 per distinct value)", r.clu) : "") + "</tbody></table></div>" +
            '<p class="small">Search cost counts index block accesses + 1 data block access. A secondary index on a non-key field needs one more level of indirection (block of record pointers).</p>';
        } else if (mode === "order") {
          var q = orders(o);
          h += '<ul><li><b>B+ internal node</b>: p·' + o.p + " + (p − 1)·" + o.k + " ≤ " + o.b + " ⇒ p ≤ (" + o.b + " + " + o.k + ") / (" + o.p + " + " + o.k + ") ⇒ <b>p = " + q.bpInternal + "</b> (≤ " + (q.bpInternal - 1) + " keys)</li>" +
            "<li><b>B+ leaf node</b>: n·(" + o.k + " + " + o.pr + ") + " + o.p + " ≤ " + o.b + " ⇒ <b>n = " + q.bpLeaf + "</b> keys (one next-leaf pointer)</li>" +
            "<li><b>B-tree node</b>: p·" + o.p + " + (p − 1)·(" + o.k + " + " + o.pr + ") ≤ " + o.b + " ⇒ <b>p = " + q.btree + "</b> (≤ " + (q.btree - 1) + " keys with data pointers)</li></ul>";
        } else {
          var hh = heights(o), pl = o.leaf || o.p - 1;
          h += "<p>B+ tree (order p = " + o.p + ", ≤ " + pl + " keys per leaf, min fill ⌈p/2⌉ = " + Math.ceil(o.p / 2) + " children, ⌈" + pl + "/2⌉ = " + Math.ceil(pl / 2) + " keys per leaf): <b>" + hh.bpMin + "</b> to <b>" + hh.bpMax + "</b> levels for n = " + o.n + ".</p>" +
            "<p>B-tree (order p = " + o.p + "): <b>" + hh.bMin + "</b> to <b>" + hh.bMax + "</b> levels.</p>" +
            '<div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Levels</th><th>B+ max keys p<sup>L−1</sup>·leaf</th><th>B+ min keys 2⌈p/2⌉<sup>L−2</sup>⌈leaf/2⌉</th><th>B max keys p<sup>L</sup> − 1</th><th>B min keys 2⌈p/2⌉<sup>L−1</sup> − 1</th></tr></thead><tbody>' +
            hh.table.map(function (t) { return "<tr><td>" + t.L + "</td><td>" + t.bpMaxKeys + "</td><td>" + t.bpMinKeys + "</td><td>" + t.bMaxKeys + "</td><td>" + t.bMinKeys + "</td></tr>"; }).join("") + "</tbody></table></div>";
        }
        out.innerHTML = h;
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    body.addEventListener("input", run); body.addEventListener("change", run);
    run();
  });

  function parseOps(s) {
    return String(s || "").split(/[\s,]+/).filter(Boolean).map(function (t) {
      var m = /^(d|del|-)(-?\d+)$/i.exec(t); if (m) return { op: "del", k: Number(m[2]) };
      if (!/^-?\d+$/.test(t)) throw new Error("bad key '" + t + "'");
      return { op: "ins", k: Number(t) };
    });
  }
  function runTree(kind, order, leaf, bias, ops) {
    var T = new Tree(kind, order, leaf, bias), frames = [{ snap: T.snapshot(), msg: "Empty tree (order p = " + order + ": ≤ " + (order - 1) + " keys per " + (kind === "bplus" ? "internal node, ≤ " + T.lm + " keys per leaf" : "node") + ")", key: null }];
    ops.forEach(function (o) {
      if (o.op === "ins") T.insert(o.k); else T.remove(o.k);
      frames.push({ snap: T.snapshot(), msg: T.log[T.log.length - 1], key: o.k });
    });
    return { T: T, frames: frames };
  }
  DB.register("bpt-sim", function (host) {
    var kind = host.getAttribute("data-kind") || "bplus", order = num(host, "data-order", 4), leaf = num(host, "data-leaf", 0) || null, bias = host.getAttribute("data-bias") || "left";
    var ops0 = host.getAttribute("data-ops") || host.textContent.trim();
    var body = U.shell(host, kind === "btree" ? "B-tree simulator" : "B+ tree simulator");
    body.innerHTML = '<div class="w-row">' + U.field("Tree ", U.select("t-kind", [["bplus", "B+ tree"], ["btree", "B-tree"]], kind)) + " " +
      U.field("order p ", '<input type="number" class="t-p" min="3" value="' + order + '" style="width:60px">') + " " +
      U.field("leaf keys ", '<input type="number" class="t-l" min="0" value="' + (leaf || 0) + '" style="width:60px" title="0 = p − 1">') + " " +
      U.field("split ", U.select("t-b", [["left", "left-biased"], ["right", "right-biased"]], bias)) + "</div>" +
      '<div class="w-row">' + U.field("Keys (d6 = delete 6) ", '<input type="text" class="t-ops" value="' + esc(ops0) + '" style="min-width:300px">') + ' <button class="btn sm run" type="button">▶ Build</button></div>' +
      '<div class="t-stage"></div>';
    function build() {
      var stage = $(".t-stage", body);
      try {
        var k = $(".t-kind", body).value, p = Number($(".t-p", body).value), l = Number($(".t-l", body).value) || null, b = $(".t-b", body).value;
        if (p < 3) throw new Error("order must be at least 3");
        var R = runTree(k, p, l, b, parseOps($(".t-ops", body).value));
        stage.innerHTML = '<div class="t-view w-canvas"></div><div class="t-msg w-out"></div>';
        var view = $(".t-view", stage), msg = $(".t-msg", stage);
        DB.stepper(stage, R.frames.length, function (i) {
          var f = R.frames[i], st = stats(f.snap);
          view.innerHTML = treeSVG(f.snap, { chain: k === "bplus", hl: f.key, title: "tree after step " + i });
          msg.innerHTML = "<b>Step " + i + ".</b> " + esc(f.msg) + '<div class="small muted">' + st.levels + " level(s) · " + st.nodes + " node(s) (" + st.internal + " internal, " + st.leaves + " leaves) · " + st.keys + " key entries" + (i === R.frames.length - 1 ? " · splits so far: " + R.T.splits + (R.T.merges ? ", merges: " + R.T.merges : "") : "") + "</div>";
        }, { start: R.frames.length - 1, ms: 900 });
      } catch (err) { stage.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", build);
    build();
  });

  DB.register("hash-sim", function (host) {
    var cap = num(host, "data-bucket", 2), bitsMode = host.getAttribute("data-bits") || "lsb", W = num(host, "data-width", 8);
    var keys0 = host.getAttribute("data-keys") || host.textContent.trim();
    var body = U.shell(host, "Extendible hashing");
    body.innerHTML = '<div class="w-row">' + U.field("Bucket capacity ", '<input type="number" class="h-c" min="1" value="' + cap + '" style="width:60px">') + " " +
      U.field("index bits ", U.select("h-m", [["lsb", "low-order (last) bits"], ["msb", "high-order (first) bits"]], bitsMode)) + " " + U.field("key width ", '<input type="number" class="h-w" value="' + W + '" style="width:60px">') + "</div>" +
      '<div class="w-row">' + U.field("Keys ", '<input type="text" class="h-k" value="' + esc(keys0) + '" style="min-width:300px">') + ' <button class="btn sm run" type="button">▶ Build</button></div><div class="h-stage"></div>';
    function build() {
      var stage = $(".h-stage", body);
      try {
        var H = new ExtHash(Number($(".h-c", body).value), $(".h-m", body).value, Number($(".h-w", body).value));
        var ks = $(".h-k", body).value.split(/[\s,]+/).filter(Boolean).map(Number);
        var frames = [{ s: H.snapshot(), msg: "Empty: global depth 0, one bucket" }];
        ks.forEach(function (k) { H.insert(k); frames.push({ s: H.snapshot(), msg: H.log[H.log.length - 1], k: k }); });
        stage.innerHTML = '<div class="h-view"></div><div class="h-msg w-out"></div>';
        DB.stepper(stage, frames.length, function (i) {
          var f = frames[i], s = f.s;
          var h = '<div class="eh"><div class="eh-dir"><div class="eh-t">Directory (global depth ' + s.g + ")</div>" +
            s.dir.map(function (b, j) { return '<div class="eh-slot"><code>' + (s.g ? j.toString(2).padStart(s.g, "0") : "·") + "</code> → B" + (b + 1) + "</div>"; }).join("") + '</div><div class="eh-bk">' +
            s.buckets.map(function (b, j) { return '<div class="eh-b"><div class="eh-t">B' + (j + 1) + " · local depth " + b.d + '</div><div class="eh-keys">' + (b.keys.length ? b.keys.map(function (k) { return '<span class="tok' + (k === f.k ? " kw" : "") + '">' + k + "</span>"; }).join("") : '<span class="muted small">empty</span>') + "</div></div>"; }).join("") + "</div></div>";
          $(".h-view", stage).innerHTML = h;
          $(".h-msg", stage).innerHTML = "<b>Step " + i + ".</b> " + esc(f.msg) + '<div class="small muted">' + s.buckets.length + " bucket(s), directory size " + s.dir.length + (i === frames.length - 1 ? " · splits: " + H.splits + ", doublings: " + H.doublings : "") + "</div>";
        }, { start: frames.length - 1, ms: 900 });
      } catch (err) { stage.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", build);
    build();
  });

  DB.register("er-map", function (host) {
    var src = host.textContent.trim();
    var body = U.shell(host, "ER → relational mapper");
    body.innerHTML = '<textarea class="w-textarea er-src" rows="' + Math.min(10, src.split("\n").length + 1) + '" spellcheck="false">' + esc(src) + '</textarea><div class="w-row"><button class="btn sm run" type="button">▶ Map</button></div><div class="er-out w-out"></div>' +
      '<div class="w-note"><code>entity E(k*, a, {multi}, comp(x, y), [derived])</code> · <code>weak entity W(p*) owner E via R</code> · <code>rel R(E1 1 total, E2 N partial; attr)</code> (label next to an entity = how many of it per one of the other; M = N) · roles <code>Emp:boss 1 partial</code> · <code>isa P -> S, T (disjoint total)</code></div>';
    function run() {
      var out = $(".er-out", body);
      try {
        var r = erMap($(".er-src", body).value);
        out.innerHTML = "<p>Minimum number of tables: <span class=\"chip c2\"><b>" + r.count + "</b></span></p>" +
          '<div class="tbl-wrap"><table class="tbl dense"><thead><tr><th>Table</th><th>Columns (primary key underlined)</th><th>Foreign keys</th></tr></thead><tbody>' +
          r.tables.map(function (t) {
            return "<tr><td><b>" + esc(t.name) + "</b></td><td>" + t.cols.map(function (c) { return t.pk.indexOf(c) >= 0 ? "<u>" + esc(c) + "</u>" : esc(c); }).join(", ") + "</td><td>" +
              (t.fks.length ? t.fks.map(function (f) { return esc(f.cols.join(", ") + " → " + f.ref) + (f.unique ? " (UNIQUE)" : "") + (f.notnull ? " NOT NULL" : ""); }).join("<br>") : "—") + "</td></tr>";
          }).join("") + "</tbody></table></div><ul class=\"small\">" + r.notes.map(function (n) { return "<li>" + esc(n) + "</li>"; }).join("") + "</ul>";
      } catch (err) { out.innerHTML = '<div class="w-err">' + esc(err.message) + "</div>"; }
    }
    $(".run", body).addEventListener("click", run);
    run();
  });

  DB.validate["idx-calc"] = function (text, a) { var m = a["data-mode"] || "file"; return /^(file|order|height)$/.test(m) ? [] : ["data-mode must be file, order or height"]; };
  DB.validate["bpt-sim"] = function (text, a) {
    try { runTree(a["data-kind"] || "bplus", Number(a["data-order"] || 4), Number(a["data-leaf"] || 0) || null, a["data-bias"] || "left", parseOps(a["data-ops"] || text.trim())); return []; } catch (e) { return [e.message]; }
  };
  DB.validate["hash-sim"] = function (text, a) {
    var ks = (a["data-keys"] || text).split(/[\s,]+/).filter(Boolean);
    return ks.every(function (k) { return /^\d+$/.test(k); }) ? [] : ["keys must be non-negative integers"];
  };
  DB.validate["er-map"] = function (text) { try { erMap(text); return []; } catch (e) { return [e.message]; } };
})();
