/* =====================================================================
   GATE CSE · Digital Logic — combinational circuits engine
   ---------------------------------------------------------------------
   DL.eng.comb  (pure functions, Node-testable)
     parseNetlist(text) → circuit { nodes, inputs, outputs, list, blocks, delays, wave, show, consts }
     evalCircuit(c, assign) → { node: 0/1 }       truthTable(c) → { inputs, outputs, rows, ones }
     analyse(c) → { levels, arrival, critical, delay, counts, outLevel }
     simulate(c, wave?) → { hist, tEnd, changes, glitches }
     layoutSVG(c, opt) → svg string (layered drawing with gate symbols)
     waveSVG(c, sim, names) → timing diagram svg
     muxImpl(fn, selNames) → { sel, res, data, table, netlist, ok }
     decoderImpl(fn) → { ones, zeros, netlist, ok }
     adder({ mode, n, a, b, cin, delay }) → { rows, sum, cn, v, … }      bcdAdd(a, b) → { digits, result }
   Widgets: .circuit  .mux-impl  .adder-sim   (formats in BLUEPRINT.md)
   Netlist names: a letter followed by letters / digits / _. Expression nodes (`n = A'B + C`) read
   their operands with the Boolean parser, so names inside expressions must be one letter + digits.
   ===================================================================== */
(function () {
  "use strict";
  var DL = window.DL, U = DL.util, esc = U.esc;
  function Bo() { return DL.eng.bool; }
  function uerr(m) { return U.uerr(m); }
  function lines(text) { return U.srcText({ textContent: String(text) }); }

  /* ---------------- netlist parser ---------------- */
  var GATES = { NOT: 1, BUF: 1, AND: 1, OR: 1, NAND: 1, NOR: 1, XOR: 1, XNOR: 1 };
  var ID = /^[A-Za-z][A-Za-z0-9_]*$/;
  function parseWave(s) {
    var w = { sig: {}, step: 10, order: [] }, m;
    var sm = /\bstep\s*=?\s*(\d+(?:\.\d+)?)/i.exec(s);
    if (sm) { w.step = +sm[1]; s = s.replace(sm[0], ""); }
    var re = /([A-Za-z][A-Za-z0-9_]*)\s*=\s*([01]+)/g;
    while ((m = re.exec(s))) { w.sig[m[1]] = m[2]; w.order.push(m[1]); }
    if (!w.order.length) throw uerr("wave: write e.g. wave: A=0011 B=0101 step 10");
    if (!(w.step > 0)) throw uerr("wave: step must be positive");
    return w;
  }
  function expandLhs(lhs) {
    var m = /^([A-Za-z][A-Za-z_]*)(\d+)\s*\.\.\s*([A-Za-z][A-Za-z_]*)?(\d+)$/.exec(lhs);
    if (m) {
      if (m[3] && m[3] !== m[1]) throw uerr("range " + lhs + " must use one prefix");
      var a = +m[2], b = +m[4], out = [];
      if (b < a) throw uerr("range " + lhs + " must count up");
      for (var i = a; i <= b; i++) out.push(m[1] + i);
      return out;
    }
    var parts = lhs.split(/\s*,\s*/).filter(Boolean);
    parts.forEach(function (p) { if (!ID.test(p)) throw uerr("bad signal name '" + p + "'"); });
    return parts;
  }
  function astOrder(a, acc) {
    acc = acc || [];
    if (a.t === "var") { if (acc.indexOf(a.n) < 0) acc.push(a.n); }
    else if (a.args) a.args.forEach(function (x) { astOrder(x, acc); });
    else { if (a.a) astOrder(a.a, acc); if (a.b) astOrder(a.b, acc); }
    return acc;
  }
  function parseNetlist(text) {
    var c = { nodes: {}, list: [], inputs: null, outputs: null, delays: {}, wave: null, show: null, blocks: [], consts: [], refOrder: [] };
    function def(name, node) {
      if (c.nodes[name]) throw uerr("signal " + name + " is defined twice");
      node.name = name; c.nodes[name] = node; c.list.push(name);
    }
    function ref(arg) {
      arg = arg.trim();
      if (/^[01]$/.test(arg)) {
        if (c.consts.indexOf(arg) < 0) c.consts.push(arg);
        if (!c.nodes[arg]) c.nodes[arg] = { name: arg, type: "CONST", v: +arg, ins: [] };
        return arg;
      }
      var m = /^([A-Za-z][A-Za-z0-9_]*)\s*['′’]$/.exec(arg);
      if (m) {
        var nm = m[1] + "′";
        if (!c.nodes[nm]) { var b = ref(m[1]); def(nm, { type: "NOT", ins: [b], implicit: true }); }
        return nm;
      }
      if (!ID.test(arg)) throw uerr("bad signal '" + arg + "' (use a name, name′ or 0 / 1)");
      if (c.refOrder.indexOf(arg) < 0) c.refOrder.push(arg);
      return arg;
    }
    lines(text).forEach(function (raw) {
      var l = raw.replace(/\s+\/\/.*$/, ""), m;
      if ((m = /^inputs?\s*:\s*(.*)$/i.exec(l))) { c.inputs = U.toks(m[1]); return; }
      if ((m = /^outputs?\s*:\s*(.*)$/i.exec(l))) { c.outputs = U.toks(m[1]); return; }
      if ((m = /^show\s*:\s*(.*)$/i.exec(l))) { c.show = U.toks(m[1]); return; }
      if ((m = /^delay\s+([A-Za-z]+)\s*=\s*(\d+(?:\.\d+)?)$/i.exec(l))) { c.delays[m[1].toUpperCase()] = +m[2]; return; }
      if ((m = /^wave\s*:\s*(.*)$/i.exec(l))) { c.wave = parseWave(m[1]); return; }
      m = /^([^=]+?)\s*=\s*(.+)$/.exec(l);
      if (!m) throw uerr("cannot read line: " + raw);
      var lhs = m[1].trim(), rhs = m[2].trim(), delay = null;
      var dm = /@\s*(\d+(?:\.\d+)?)\s*$/.exec(rhs);
      if (dm) { delay = +dm[1]; rhs = rhs.slice(0, dm.index).trim(); }
      var outs = expandLhs(lhs);
      var gm = /^([A-Za-z]+)\s*\(([\s\S]*)\)$/.exec(rhs), G = gm ? gm[1].toUpperCase() : "";
      if (gm && (GATES[G] || G === "MUX" || G === "DEC")) {
        var body = gm[2];
        if (G === "MUX") {
          if (outs.length !== 1) throw uerr("a MUX has one output");
          var sp = body.split(";");
          if (sp.length !== 2) throw uerr("MUX(select…; d0, d1, …): separate select lines and data inputs with ';'");
          var sel = sp[0].split(",").filter(function (x) { return x.trim(); }).map(ref);
          var dat = sp[1].split(",").filter(function (x) { return x.trim(); }).map(ref);
          if (!sel.length) throw uerr("MUX needs at least one select line");
          if (dat.length > Math.pow(2, sel.length)) throw uerr("MUX with " + sel.length + " select line(s) has at most " + Math.pow(2, sel.length) + " data inputs");
          if (!dat.length) throw uerr("MUX needs data inputs");
          def(outs[0], { type: "MUX", ins: sel.concat(dat), nsel: sel.length, delay: delay });
        } else if (G === "DEC") {
          var sp2 = body.split(";"), en = null, addrTxt = body;
          if (sp2.length === 2) { en = ref(sp2[0]); addrTxt = sp2[1]; }
          else if (sp2.length > 2) throw uerr("DEC(en; a1, a0): at most one ';'");
          var addr = addrTxt.split(",").filter(function (x) { return x.trim(); }).map(ref);
          if (!addr.length) throw uerr("DEC needs address inputs");
          if (outs.length > Math.pow(2, addr.length)) throw uerr("a " + addr.length + "-input decoder has " + Math.pow(2, addr.length) + " outputs, not " + outs.length);
          var blk = { id: "DEC" + (c.blocks.length + 1), en: en, addr: addr, outs: outs, delay: delay };
          c.blocks.push(blk);
          var ins = addr.concat(en ? [en] : []);
          outs.forEach(function (o, i) { def(o, { type: "DECO", ins: ins, block: blk, idx: i, hasEn: !!en, delay: delay }); });
        } else {
          if (outs.length !== 1) throw uerr("a gate has one output");
          var args = body.split(",").filter(function (x) { return x.trim(); }).map(ref);
          if (!args.length) throw uerr(G + " needs inputs");
          if ((G === "NOT" || G === "BUF") && args.length !== 1) throw uerr(G + " takes one input");
          def(outs[0], { type: G, ins: args, delay: delay });
        }
      } else {
        if (outs.length !== 1) throw uerr("an expression defines one signal");
        var ast = Bo().parseExpr(rhs);
        var vs = astOrder(ast).map(ref);
        def(outs[0], { type: "EXPR", ins: vs, ast: ast, src: rhs, delay: delay });
      }
    });
    // resolve inputs
    var undefinedRefs = c.refOrder.filter(function (r) { return !c.nodes[r]; });
    if (c.inputs) {
      undefinedRefs.forEach(function (r) { if (c.inputs.indexOf(r) < 0) throw uerr("signal " + r + " is used but never defined (and is not in inputs:)"); });
      c.inputs.forEach(function (r) { if (c.nodes[r]) throw uerr(r + " is listed as an input but also defined"); });
    } else c.inputs = undefinedRefs;
    c.inputs.forEach(function (r) { c.nodes[r] = { name: r, type: "IN", ins: [] }; });
    if (c.inputs.length > 10) throw uerr("at most 10 primary inputs");
    if (!c.list.length) throw uerr("no gates: write lines like  n1 = NAND(A, B)");
    // topological order + cycle detection
    var state = {}, order = [];
    function visit(n, path) {
      if (state[n] === 2) return;
      if (state[n] === 1) { var k = path.indexOf(n); throw uerr("combinational loop: " + path.slice(k).concat([n]).join(" → ")); }
      state[n] = 1; path.push(n);
      c.nodes[n].ins.forEach(function (x) { visit(x, path); });
      path.pop(); state[n] = 2; order.push(n);
    }
    Object.keys(c.nodes).forEach(function (n) { visit(n, []); });
    c.order = order;
    // readers
    c.readers = {};
    Object.keys(c.nodes).forEach(function (n) { c.readers[n] = []; });
    Object.keys(c.nodes).forEach(function (n) { c.nodes[n].ins.forEach(function (x) { if (c.readers[x].indexOf(n) < 0) c.readers[x].push(n); }); });
    if (c.outputs) c.outputs.forEach(function (o) { if (!c.nodes[o]) throw uerr("output " + o + " is not defined"); });
    else {
      c.outputs = c.list.filter(function (n) { return !c.readers[n].length && !c.nodes[n].implicit; });
      if (!c.outputs.length) c.outputs = [c.list[c.list.length - 1]];
    }
    // delays
    Object.keys(c.nodes).forEach(function (n) {
      var nd = c.nodes[n];
      if (nd.type === "IN" || nd.type === "CONST") { nd.d = 0; return; }
      var key = nd.type === "DECO" ? "DEC" : nd.type;
      nd.d = nd.delay != null ? nd.delay : c.delays[key] != null ? c.delays[key] : c.delays.DEFAULT != null ? c.delays.DEFAULT : 1;
    });
    if (c.wave) c.wave.order.forEach(function (s) { if (c.inputs.indexOf(s) < 0) throw uerr("wave: " + s + " is not a primary input"); });
    return c;
  }

  /* ---------------- evaluation ---------------- */
  function nodeVal(nd, v) {
    var x = nd.ins.map(function (i) { return v[i]; }), k, s;
    switch (nd.type) {
      case "CONST": return nd.v;
      case "NOT": return 1 - x[0];
      case "BUF": return x[0];
      case "AND": return x.every(function (b) { return b; }) ? 1 : 0;
      case "NAND": return x.every(function (b) { return b; }) ? 0 : 1;
      case "OR": return x.some(function (b) { return b; }) ? 1 : 0;
      case "NOR": return x.some(function (b) { return b; }) ? 0 : 1;
      case "XOR": s = 0; x.forEach(function (b) { s ^= b; }); return s;
      case "XNOR": s = 0; x.forEach(function (b) { s ^= b; }); return 1 - s;
      case "MUX":
        k = 0; for (var i = 0; i < nd.nsel; i++) k = 2 * k + x[i];
        return k < nd.ins.length - nd.nsel ? x[nd.nsel + k] : 0;
      case "DECO":
        var na = nd.ins.length - (nd.hasEn ? 1 : 0);
        k = 0; for (i = 0; i < na; i++) k = 2 * k + x[i];
        if (nd.hasEn && !x[na]) return 0;
        return k === nd.idx ? 1 : 0;
      case "EXPR":
        var env = {}; nd.ins.forEach(function (n, j) { env[n] = x[j]; });
        return Bo().evalAst(nd.ast, env);
    }
    throw new Error("bad node type " + nd.type);
  }
  function evalCircuit(c, assign) {
    var v = {};
    c.order.forEach(function (n) {
      var nd = c.nodes[n];
      if (nd.type === "IN") v[n] = assign[n] ? 1 : 0;
      else v[n] = nodeVal(nd, v);
    });
    return v;
  }
  function truthTable(c, extra) {
    var n = c.inputs.length, rows = [], ones = {}, cols = c.outputs.concat(extra || []);
    cols.forEach(function (o) { ones[o] = []; });
    for (var i = 0; i < Math.pow(2, n); i++) {
      var a = {};
      c.inputs.forEach(function (x, j) { a[x] = (i >> (n - 1 - j)) & 1; });
      var v = evalCircuit(c, a);
      rows.push({ i: i, v: v });
      cols.forEach(function (o) { if (v[o]) ones[o].push(i); });
    }
    return { inputs: c.inputs, outputs: c.outputs, cols: cols, rows: rows, ones: ones };
  }
  function analyse(c) {
    var lev = {}, arr = {}, pred = {};
    c.order.forEach(function (n) {
      var nd = c.nodes[n];
      if (!nd.ins.length) { lev[n] = 0; arr[n] = 0; pred[n] = null; return; }
      var ml = 0, ma = -1, mp = null;
      nd.ins.forEach(function (x) { if (lev[x] > ml) ml = lev[x]; if (arr[x] > ma) { ma = arr[x]; mp = x; } });
      lev[n] = ml + 1; arr[n] = ma + nd.d; pred[n] = mp;
    });
    // decoder outputs share their block level
    c.blocks.forEach(function (b) { var L = 0; b.outs.forEach(function (o) { if (lev[o] > L) L = lev[o]; }); b.outs.forEach(function (o) { lev[o] = L; }); });
    var worst = null;
    c.outputs.forEach(function (o) { if (worst === null || arr[o] > arr[worst]) worst = o; });
    var path = [];
    for (var p = worst; p != null; p = pred[p]) path.unshift(p);
    var counts = {};
    Object.keys(c.nodes).forEach(function (n) {
      var nd = c.nodes[n], key;
      if (nd.type === "IN" || nd.type === "CONST" || nd.type === "DECO") return;
      if (nd.type === "MUX") key = "MUX " + Math.pow(2, nd.nsel) + ":1";
      else if (nd.type === "EXPR") key = "expression block";
      else key = nd.ins.length > 2 || (nd.ins.length === 2 && nd.type !== "NOT") ? nd.ins.length + "-input " + nd.type : nd.type;
      if (nd.type === "NOT" || nd.type === "BUF") key = nd.type;
      counts[key] = (counts[key] || 0) + 1;
    });
    c.blocks.forEach(function (b) { var k = "DEC " + b.addr.length + ":" + Math.pow(2, b.addr.length); counts[k] = (counts[k] || 0) + 1; });
    var total = 0; Object.keys(counts).forEach(function (k) { total += counts[k]; });
    var outLevel = 0; c.outputs.forEach(function (o) { if (lev[o] > outLevel) outLevel = lev[o]; });
    return { levels: lev, arrival: arr, pred: pred, critical: path, delay: worst ? arr[worst] : 0, worst: worst, counts: counts, total: total, outLevel: outLevel };
  }

  /* ---------------- event-driven simulation (transport delay) ---------------- */
  function simulate(c, wave) {
    wave = wave || c.wave;
    if (!wave) throw uerr("no wave: line (e.g. wave: A=0011 B=0101 step 10)");
    var L = 0;
    c.inputs.forEach(function (x) { if (wave.sig[x] && wave.sig[x].length > L) L = wave.sig[x].length; });
    function inAt(x, k) { var s = wave.sig[x]; if (!s) return 0; return +s[Math.min(k, s.length - 1)]; }
    var a0 = {}; c.inputs.forEach(function (x) { a0[x] = inAt(x, 0); });
    var cur = evalCircuit(c, a0), proj = {}, hist = {}, q = [], seq = 0;
    Object.keys(cur).forEach(function (n) { proj[n] = cur[n]; hist[n] = [[0, cur[n]]]; });
    for (var k = 1; k < L; k++) c.inputs.forEach(function (x) { var b = inAt(x, k); if (b !== inAt(x, k - 1)) q.push({ t: k * wave.step, n: x, v: b, s: seq++ }); });
    var last = 0, guard = 0;
    while (q.length) {
      if (++guard > 20000) throw uerr("simulation did not settle (oscillation?)");
      q.sort(function (x, y) { return x.t - y.t || x.s - y.s; });
      var t = q[0].t, batch = [];
      while (q.length && q[0].t === t) batch.push(q.shift());
      var changed = {};
      batch.forEach(function (e) {
        if (cur[e.n] === e.v) return;
        cur[e.n] = e.v; changed[e.n] = 1;
        var h = hist[e.n], lastH = h[h.length - 1];
        if (lastH[0] === t) { h.pop(); if (h.length && h[h.length - 1][1] === e.v) {} else h.push([t, e.v]); }
        else h.push([t, e.v]);
        last = Math.max(last, t);
      });
      var touched = {};
      Object.keys(changed).forEach(function (n) { c.readers[n].forEach(function (r) { touched[r] = 1; }); });
      Object.keys(touched).forEach(function (r) {
        var nv = nodeVal(c.nodes[r], cur);
        if (nv !== proj[r]) { proj[r] = nv; q.push({ t: t + c.nodes[r].d, n: r, v: nv, s: seq++ }); }
      });
    }
    var tEnd = Math.max(L * wave.step, last + wave.step);
    var bounds = []; for (k = 0; k < L; k++) bounds.push(k * wave.step);
    var glitches = [];
    c.outputs.forEach(function (o) {
      var h = hist[o];
      bounds.forEach(function (b0, j) {
        var b1 = j + 1 < bounds.length ? bounds[j + 1] : tEnd + 1;
        var ch = h.filter(function (p) { return p[0] > 0 && p[0] >= b0 && p[0] < b1; });
        if (ch.length >= 2) glitches.push({ node: o, from: b0, times: ch.map(function (p) { return p[0]; }), values: ch.map(function (p) { return p[1]; }) });
      });
    });
    return { hist: hist, tEnd: tEnd, step: wave.step, L: L, glitches: glitches };
  }

  /* ---------------- drawing helpers ---------------- */
  var SYM = { AND: "g-and", NAND: "g-nand", OR: "g-or", NOR: "g-nor", XOR: "g-xor", XNOR: "g-xnor", NOT: "g-not", BUF: "g-buf" };
  var BAR = { AND: 5, NAND: 5, OR: 7, NOR: 7, XOR: 8, XNOR: 7 };
  function bodyShape(type, x, y) {
    var t = "translate(" + x + "," + y + ")", s = '<g class="gate" transform="' + t + '">';
    switch (type) {
      case "AND": s += '<path d="M5,4 H26 A16,16 0 0 1 26,36 H5 Z"/><path class="gline" d="M42,20 H60"/>'; break;
      case "NAND": s += '<path d="M5,4 H22 A16,16 0 0 1 22,36 H5 Z"/><circle cx="42" cy="20" r="4"/><path class="gline" d="M46,20 H60"/>'; break;
      case "OR": s += '<path d="M4,4 Q14,20 4,36 Q30,36 44,20 Q30,4 4,4 Z"/><path class="gline" d="M44,20 H60"/>'; break;
      case "NOR": s += '<path d="M4,4 Q14,20 4,36 Q28,36 40,20 Q28,4 4,4 Z"/><circle cx="44" cy="20" r="4"/><path class="gline" d="M48,20 H60"/>'; break;
      case "XOR": s += '<path d="M9,4 Q19,20 9,36 Q34,36 46,20 Q34,4 9,4 Z"/><path class="gline" d="M3,4 Q13,20 3,36 M46,20 H60"/>'; break;
      case "XNOR": s += '<path d="M8,4 Q18,20 8,36 Q32,36 42,20 Q32,4 8,4 Z"/><circle cx="46" cy="20" r="4"/><path class="gline" d="M2,4 Q12,20 2,36 M50,20 H60"/>'; break;
    }
    return s + "</g>";
  }
  function txt(x, y, s, cls, anchor) {
    return '<text class="txt ' + (cls || "small") + '" x="' + r1(x) + '" y="' + r1(y) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : "") + ">" + esc(s) + "</text>";
  }
  function r1(x) { return Math.round(x * 10) / 10; }

  /* layered layout of the circuit → svg */
  function layoutSVG(c, opt) {
    opt = opt || {};
    var A = analyse(c), items = [], itemOf = {}, pinOf = {};
    function add(it) { it.i = items.length; items.push(it); it.outs.forEach(function (o, j) { itemOf[o] = it; pinOf[o] = j; }); }
    c.inputs.forEach(function (x) { add({ kind: "IN", label: x, ins: [], outs: [x], col: 0, w: 36, h: 24 }); });
    c.consts.forEach(function (x) { add({ kind: "CONST", label: x, ins: [], outs: [x], col: 0, w: 36, h: 24 }); });
    var doneBlk = {};
    c.list.forEach(function (n) {
      var nd = c.nodes[n], col = A.levels[n];
      if (nd.type === "DECO") {
        var b = nd.block; if (doneBlk[b.id]) return; doneBlk[b.id] = 1;
        var nin = nd.ins.length, m = Math.pow(2, b.addr.length);
        add({ kind: "DEC", blk: b, ins: nd.ins, outs: b.outs, col: col, w: 62, h: Math.max(nin, m) * 18 + 22, m: m });
      } else if (nd.type === "MUX") {
        var nd2 = nd.ins.length - nd.nsel, h = Math.max(52, 20 * nd2 + 16);
        add({ kind: "MUX", node: nd, ins: nd.ins, outs: [n], col: col, w: 50, h: h, extra: 12 + 9 * nd.nsel });
      } else if (nd.type === "EXPR") {
        var label = Bo().toStr(nd.ast);
        add({ kind: "EXPR", node: nd, label: label, ins: nd.ins, outs: [n], col: col, w: Math.max(66, 7.4 * label.length + 22), h: Math.max(36, 16 * nd.ins.length + 8) });
      } else {
        var k = nd.ins.length;
        add({ kind: "GATE", node: nd, ins: nd.ins, outs: [n], col: col, w: 60, h: k > 2 ? 14 * k + 14 : 40 });
      }
    });
    var maxCol = 0; items.forEach(function (it) { if (it.col > maxCol) maxCol = it.col; });
    var cols = []; for (var ci = 0; ci <= maxCol; ci++) cols.push([]);
    items.forEach(function (it) { cols[it.col].push(it); });
    // pins (relative)
    function inPins(it) {
      var k = it.ins.length, p = [];
      if (it.kind === "GATE") {
        if (k === 1) p.push({ dy: it.h / 2, dir: "L" });
        else if (k === 2) { p.push({ dy: 12, dir: "L" }); p.push({ dy: 28, dir: "L" }); }
        else for (var j = 0; j < k; j++) p.push({ dy: it.h * (j + 1) / (k + 1), dir: "L" });
      } else if (it.kind === "MUX") {
        var ns = it.node.nsel, nd = k - ns;
        for (j = 0; j < ns; j++) { var dx = it.w * (j + 1) / (ns + 1); p.push({ dx: dx, dy: it.h - 12 * dx / it.w, dir: "U", sel: j }); }
        for (j = 0; j < nd; j++) p.push({ dy: it.h * (j + 1) / (nd + 1), dir: "L" });
      } else for (j = 0; j < k; j++) p.push({ dy: it.h * (j + 1) / (k + 1), dir: "L" });
      return p;
    }
    function outDy(it, j) {
      if (it.kind === "DEC") return 22 + (it.h - 26) * (j + 0.5) / it.m;
      return it.h / 2;
    }
    items.forEach(function (it) { it.pins = inPins(it); });
    // y placement
    var vgap = 24, y0 = 12;
    cols[0].forEach(function (it, j) { it.y = y0 + j * 44; });
    for (ci = 1; ci <= maxCol; ci++) {
      cols[ci].forEach(function (it) {
        var s = 0, n = 0;
        it.ins.forEach(function (x) { var src = itemOf[x]; if (src && src.y != null) { s += src.y + outDy(src, pinOf[x]); n++; } });
        it.bary = n ? s / n : 0;
      });
      cols[ci].sort(function (a, b) { return a.bary - b.bary; });
      var bottom = -Infinity;
      cols[ci].forEach(function (it) {
        var y = it.bary - it.h / 2;
        if (y < bottom + vgap) y = bottom + vgap;
        it.y = y; bottom = y + it.h + (it.extra || 0);
      });
    }
    var minY = Infinity; items.forEach(function (it) { if (it.y < minY) minY = it.y; });
    items.forEach(function (it) { it.y += y0 - minY; });
    var maxBottom = 0; items.forEach(function (it) { var b = it.y + it.h + (it.extra || 0); if (b > maxBottom) maxBottom = b; });
    // wires and channels
    var wires = [], chans = {}, lanes = {}, laneN = 0;
    function chan(g, key, y) { chans[g] = chans[g] || {}; if (!chans[g][key]) chans[g][key] = { ys: [], key: key, sy: y }; return chans[g][key]; }
    function blocked(c0, c1, y) {
      for (var k = c0 + 1; k < c1; k++) for (var j = 0; j < cols[k].length; j++) {
        var it = cols[k][j]; if (y > it.y - 6 && y < it.y + it.h + (it.extra || 0) + 6) return true;
      }
      return false;
    }
    items.forEach(function (it) {
      it.ins.forEach(function (x, j) {
        var src = itemOf[x], pin = it.pins[j];
        var sy = src.y + outDy(src, pinOf[x]);
        var w = { src: src, net: x, sy: sy, tgt: it, pin: pin, ty: it.y + pin.dy };
        if (pin.dir === "U") w.yb = it.y + it.h + 10 + 9 * pin.sel;
        if (src.col >= it.col) throw uerr("layout error at " + x);
        if (src.col === it.col - 1 || !blocked(src.col, it.col, sy)) { w.route = "direct"; w.ch = chan(it.col, x, sy); }
        else {
          if (lanes[x] == null) lanes[x] = laneN++;
          w.route = "lane"; w.ch1 = chan(src.col + 1, x, sy); w.ch = chan(it.col, x + "@lane", maxBottom + 16 + 12 * lanes[x]);
          w.laneY = maxBottom + 16 + 12 * lanes[x];
        }
        wires.push(w);
      });
    });
    // column x positions
    var colX = [], colW = [], gapW = [], x = 8;
    for (ci = 0; ci <= maxCol; ci++) {
      var keys = chans[ci] ? Object.keys(chans[ci]) : [];
      keys.sort(function (a, b) { return chans[ci][a].sy - chans[ci][b].sy; });
      keys.forEach(function (k, j) { chans[ci][k].slot = j; });
      gapW[ci] = ci === 0 ? 0 : 26 + 11 * keys.length;
      x += gapW[ci];
      colX[ci] = x;
      colW[ci] = 0; cols[ci].forEach(function (it) { if (it.w > colW[ci]) colW[ci] = it.w; });
      x += colW[ci];
    }
    items.forEach(function (it) { it.x = colX[it.col]; });
    Object.keys(chans).forEach(function (g) {
      Object.keys(chans[g]).forEach(function (k) { var ch = chans[g][k]; ch.x = colX[g] - gapW[g] + 13 + 11 * ch.slot; });
    });
    var W = x + 70, H = maxBottom + 16 + 12 * laneN + 8;
    var s = "", dots = [];
    // wires
    var srcExt = {}; // furthest x reached by each net's source horizontal
    wires.forEach(function (w) {
      var sx = w.src.x + w.src.w, tx = w.tgt.x + (w.pin.dx || 0), d = "M" + r1(sx) + "," + r1(w.sy);
      var ch = w.ch;
      if (w.route === "direct") {
        d += " H" + r1(ch.x);
        srcExt[w.net] = Math.max(srcExt[w.net] || 0, ch.x);
        ch.ys.push(w.sy);
      } else {
        d += " H" + r1(w.ch1.x) + " V" + r1(w.laneY) + " H" + r1(ch.x);
        srcExt[w.net] = Math.max(srcExt[w.net] || 0, w.ch1.x);
        w.ch1.ys.push(w.sy); w.ch1.ys.push(w.laneY); ch.ys.push(w.laneY);
      }
      if (w.pin.dir === "U") { d += " V" + r1(w.yb) + " H" + r1(tx) + " V" + r1(w.ty); ch.ys.push(w.yb); }
      else { d += " V" + r1(w.ty) + " H" + r1(tx); ch.ys.push(w.ty); }
      s += '<path class="wire" d="' + d + '"/>';
      w.ch.entry = w.route === "direct" ? w.sy : w.laneY;
    });
    // junction dots
    Object.keys(chans).forEach(function (g) {
      Object.keys(chans[g]).forEach(function (k) {
        var ch = chans[g][k], ys = ch.ys, lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), seen = {};
        ys.forEach(function (y) { var key = r1(y); if (y > lo + 0.5 && y < hi - 0.5 && !seen[key]) { seen[key] = 1; dots.push([ch.x, y]); } });
        var net = k.replace(/@lane$/, "");
        if (k === net && srcExt[net] > ch.x + 0.5 && hi - lo > 0.5) { var sy0 = ch.sy; if (!seen[r1(sy0)]) dots.push([ch.x, sy0]); }
      });
    });
    // items
    items.forEach(function (it) {
      var X = it.x, Y = it.y;
      if (it.kind === "IN" || it.kind === "CONST") {
        s += txt(X + 14, Y + it.h / 2 + 5, it.label, it.kind === "IN" ? "mono bold" : "mono muted", "end");
        s += '<path class="wire" d="M' + r1(X + 18) + "," + r1(Y + it.h / 2) + " H" + r1(X + it.w) + '"/>';
        s += '<circle class="dot" cx="' + r1(X + 18) + '" cy="' + r1(Y + it.h / 2) + '" r="2.6"/>';
      } else if (it.kind === "GATE") {
        var t = it.node.type, k = it.ins.length;
        if (k <= 2) s += '<use href="#' + SYM[t] + '" x="' + r1(X) + '" y="' + r1(Y + it.h / 2 - 20) + '" width="60" height="40"/>';
        else {
          var by = Y + it.h / 2 - 20, bx = BAR[t] || 5;
          s += bodyShape(t, X, by);
          s += '<path class="wire" d="M' + r1(X + bx) + "," + r1(Y + it.pins[0].dy - 2) + " V" + r1(Y + it.pins[k - 1].dy + 2) + '"/>';
          it.pins.forEach(function (p) { s += '<path class="wire" d="M' + r1(X) + "," + r1(Y + p.dy) + " H" + r1(X + bx) + '"/>'; });
        }
        if (!it.node.implicit && c.outputs.indexOf(it.node.name) < 0) s += txt(X + 24, Y + it.h / 2 - 23, it.node.name, "tiny muted", "middle");
      } else if (it.kind === "MUX") {
        var w = it.w, h = it.h, ns = it.node.nsel;
        s += '<polygon class="box c4" points="' + [[X, Y], [X + w, Y + 12], [X + w, Y + h - 12], [X, Y + h]].map(function (p) { return r1(p[0]) + "," + r1(p[1]); }).join(" ") + '"/>';
        s += txt(X + w / 2 + 3, Y + h / 2 + 4, "MUX", "tiny bold", "middle");
        it.pins.forEach(function (p, j) {
          if (p.dir === "L") s += txt(X + 4, Y + p.dy + 3.5, String(j - ns), "tiny muted");
          else s += txt(X + p.dx, Y + p.dy - 4, "S" + (ns - 1 - p.sel), "tiny muted", "middle");
        });
        if (c.outputs.indexOf(it.node.name) < 0) s += txt(X + w / 2 + 3, Y - 4, it.node.name, "tiny muted", "middle");
      } else if (it.kind === "DEC") {
        var b = it.blk;
        s += '<rect class="box c6" x="' + r1(X) + '" y="' + r1(Y) + '" width="' + it.w + '" height="' + it.h + '" rx="4"/>';
        s += txt(X + it.w / 2, Y + 13, "DEC " + b.addr.length + ":" + it.m, "tiny bold", "middle");
        it.pins.forEach(function (p, j) {
          var lab = j < b.addr.length ? "a" + (b.addr.length - 1 - j) : "EN";
          s += txt(X + 4, Y + p.dy + 3.5, lab, "tiny muted");
        });
        for (var o = 0; o < it.m; o++) {
          var oy = Y + outDy(it, o);
          s += txt(X + it.w - 4, oy + 3.5, String(o), "tiny muted", "end");
          if (o < b.outs.length) s += '<path class="wire" d="M' + r1(X + it.w) + "," + r1(oy) + " H" + r1(X + it.w + 6) + '"/>' + txt(X + it.w + 7, oy - 3, b.outs[o], "tiny muted");
        }
      } else if (it.kind === "EXPR") {
        s += '<rect class="box c6" x="' + r1(X) + '" y="' + r1(Y) + '" width="' + r1(it.w) + '" height="' + it.h + '" rx="8"/>';
        s += txt(X + it.w / 2, Y + it.h / 2 + 4, it.label, "mono small", "middle");
        if (c.outputs.indexOf(it.node.name) < 0) s += txt(X + it.w / 2, Y - 4, it.node.name, "tiny muted", "middle");
      }
    });
    // output terminals
    c.outputs.forEach(function (o) {
      var it = itemOf[o]; if (!it) return;
      var sx = it.x + it.w, sy = it.y + outDy(it, pinOf[o]), lastX = colX[maxCol] + colW[maxCol];
      var ex = it.col === maxCol || !blocked(it.col, maxCol + 1, sy) ? lastX + 22 : sx + 22;
      if (it.kind === "DEC") { sx += 6; }
      s += '<path class="wire hi" d="M' + r1(sx) + "," + r1(sy) + " H" + r1(ex) + '" marker-end="url(#arr-c2)"/>';
      s += txt(ex + 6, sy + 5, o, "mono bold c2");
    });
    dots.forEach(function (p) { s += '<circle class="dot" cx="' + r1(p[0]) + '" cy="' + r1(p[1]) + '" r="3"/>'; });
    var maxLab = 0; c.outputs.forEach(function (o) { if (o.length > maxLab) maxLab = o.length; });
    W += maxLab * 8;
    return '<svg class="circ-svg" viewBox="0 0 ' + r1(W) + " " + r1(H) + '" width="' + r1(W) + '" role="img" aria-label="circuit diagram">' + s + "</svg>";
  }

  /* timing diagram */
  function waveSVG(sim, names, kinds) {
    var lab = 64, plotW = 600, rowH = 34, top = 8, T = sim.tEnd, sc = plotW / T;
    var H = top + names.length * rowH + 24, W = lab + plotW + 14;
    var s = "";
    for (var k = 0; k <= sim.L; k++) {
      var t = k * sim.step; if (t > T) break;
      s += '<line class="tick" x1="' + r1(lab + t * sc) + '" y1="' + top + '" x2="' + r1(lab + t * sc) + '" y2="' + (top + names.length * rowH) + '"/>';
      s += txt(lab + t * sc, H - 8, String(t), "tiny muted", "middle");
    }
    if (T <= 80) for (t = 0; t <= T; t++) s += '<line class="ln thin" x1="' + r1(lab + t * sc) + '" y1="' + (top + names.length * rowH) + '" x2="' + r1(lab + t * sc) + '" y2="' + (top + names.length * rowH + 4) + '"/>';
    names.forEach(function (n, i) {
      var y0 = top + i * rowH, yh = y0 + 6, yl = y0 + rowH - 8, h = sim.hist[n];
      s += txt(lab - 8, y0 + rowH / 2 + 4, n, "mono small bold", "end");
      var d = "M" + lab + "," + (h[0][1] ? yh : yl);
      h.slice(1).forEach(function (p) { d += " H" + r1(lab + p[0] * sc) + " V" + (p[1] ? yh : yl); });
      d += " H" + r1(lab + T * sc);
      s += '<path class="wave ' + (kinds[i] || "") + '" d="' + d + '"/>';
    });
    return '<svg class="wave-svg" viewBox="0 0 ' + W + " " + H + '" style="width:100%;max-width:' + W + 'px;min-width:480px" role="img" aria-label="timing diagram">' + s + "</svg>";
  }

  /* ---------------- MUX / decoder implementation ---------------- */
  function muxImpl(fn, selNames) {
    var B = Bo(), vars = fn.vars, n = vars.length;
    if (!selNames || !selNames.length) selNames = vars.slice(0, Math.max(1, n - 1));
    var si = selNames.map(function (v) { var i = vars.indexOf(v); if (i < 0) throw uerr("select variable " + v + " is not one of " + vars.join(" ")); return i; });
    si.forEach(function (x, j) { if (si.indexOf(x) !== j) throw uerr("select variable repeated"); });
    var ri = []; for (var i = 0; i < n; i++) if (si.indexOf(i) < 0) ri.push(i);
    var s = si.length, k = ri.length, resNames = ri.map(function (i) { return vars[i]; });
    function compose(j, r) {
      var m = 0;
      si.forEach(function (vi, a) { if ((j >> (s - 1 - a)) & 1) m |= 1 << (n - 1 - vi); });
      ri.forEach(function (vi, b) { if ((r >> (k - 1 - b)) & 1) m |= 1 << (n - 1 - vi); });
      return m;
    }
    var data = [], table = [];
    for (var j = 0; j < Math.pow(2, s); j++) {
      var ones = [], dcs = [], cells = [];
      for (var r = 0; r < Math.pow(2, k); r++) {
        var m = compose(j, r), v = fn.tv[m];
        cells.push({ m: m, v: v });
        if (v === 1) ones.push(r); else if (v === 2) dcs.push(r);
      }
      var label, best = null;
      if (k === 0) label = cells[0].v === 1 ? "1" : "0";
      else { var mm = B.minimize(k, ones, dcs, "sop"); best = mm.best; label = B.sopStr(best, resNames); }
      data.push({ j: j, label: label, best: best, ones: ones, dcs: dcs, cells: cells, dcOnly: k === 0 && cells[0].v === 2 });
      table.push(cells);
    }
    // netlist for drawing + verification
    var nl = ["inputs: " + vars.join(" ")], refs = data.map(function (d) {
      var L = d.label;
      if (/^[01]$/.test(L)) return L;
      if (resNames.indexOf(L) >= 0) return L;
      if (/′$/.test(L) && resNames.indexOf(L.slice(0, -1)) >= 0) return L.replace("′", "'");
      nl.push("I" + d.j + " = " + L);
      return "I" + d.j;
    });
    nl.push("F = MUX(" + selNames.join(", ") + "; " + refs.join(", ") + ")");
    nl.push("outputs: F");
    var netlist = nl.join("\n"), circ = parseNetlist(netlist), tt = truthTable(circ), ok = true;
    for (i = 0; i < Math.pow(2, n); i++) if (fn.tv[i] !== 2 && tt.rows[i].v.F !== fn.tv[i]) ok = false;
    return { sel: selNames, res: resNames, data: data, table: table, netlist: netlist, circuit: circ, ok: ok, compose: compose };
  }
  function decoderImpl(fn) {
    var vars = fn.vars, n = vars.length;
    if (n > 5) throw uerr("decoder implementation is drawn for at most 5 variables");
    var outs = "d0..d" + (Math.pow(2, n) - 1);
    var nl = ["inputs: " + vars.join(" "), outs + " = DEC(" + vars.join(", ") + ")"];
    var ones = fn.ones;
    if (!ones.length) nl.push("F = BUF(0)");
    else if (ones.length === 1) nl.push("F = BUF(d" + ones[0] + ")");
    else nl.push("F = OR(" + ones.map(function (m) { return "d" + m; }).join(", ") + ")");
    nl.push("outputs: F");
    var netlist = nl.join("\n"), circ = parseNetlist(netlist), tt = truthTable(circ), ok = true;
    for (var i = 0; i < Math.pow(2, n); i++) if (fn.tv[i] !== 2 && tt.rows[i].v.F !== fn.tv[i]) ok = false;
    return { ones: ones, zeros: fn.zeros, netlist: netlist, circuit: circ, ok: ok };
  }

  /* ---------------- adders ---------------- */
  function parseVal(s, n, signedOk) {
    s = String(s).trim();
    var v;
    if (/^0b[01]+$/i.test(s)) v = parseInt(s.slice(2), 2);
    else if (/^0x[0-9a-f]+$/i.test(s)) v = parseInt(s.slice(2), 16);
    else if (/^[01]+$/.test(s) && s.length === n) v = parseInt(s, 2);
    else if (/^[+-]?\d+$/.test(s)) {
      v = parseInt(s, 10);
      if (v < 0) { if (!signedOk) throw uerr("negative value " + s + " not allowed here"); if (v < -Math.pow(2, n - 1)) throw uerr(s + " does not fit in " + n + "-bit 2's complement"); v += Math.pow(2, n); }
    } else throw uerr("cannot read the value '" + s + "' (binary with " + n + " digits, 0b…, 0x… or decimal)");
    if (v >= Math.pow(2, n)) throw uerr(s + " does not fit in " + n + " bits");
    return v;
  }
  function parseAdderText(text, n, mode) {
    var src = lines(text).join(", "), o = {}, m, re = /([A-Za-z]+)\s*=\s*([^,;\s]+)/g;
    while ((m = re.exec(src))) o[m[1].toLowerCase()] = m[2];
    if (o.a == null || o.b == null) throw uerr("write  A = …, B = …  (and optionally cin = 0/1)");
    if (mode === "bcd") {
      if (!/^\d+$/.test(o.a) || !/^\d+$/.test(o.b)) throw uerr("BCD mode: A and B are non-negative decimal numbers");
      return { a: o.a, b: o.b, cin: o.cin ? +o.cin : 0 };
    }
    var cin = o.cin != null ? o.cin : "0";
    if (!/^[01]$/.test(cin)) throw uerr("cin must be 0 or 1");
    return { a: parseVal(o.a, n, true), b: parseVal(o.b, n, true), cin: +cin };
  }
  function parseDelay(s) {
    var d = { xor: 1, and: 1, or: 1 }, m, re = /(xor|and|or)\s*=\s*(\d+(?:\.\d+)?)/gi;
    while ((m = re.exec(s || ""))) d[m[1].toLowerCase()] = +m[2];
    return d;
  }
  function bitsOf(v, n) { var s = v.toString(2); while (s.length < n) s = "0" + s; return s; }
  function signed(v, n) { return v >= Math.pow(2, n - 1) ? v - Math.pow(2, n) : v; }
  function adder(o) {
    var n = o.n, mode = o.mode || "ripple", D = o.delay || { xor: 1, and: 1, or: 1 };
    var sub = mode === "sub", a = o.a, b = o.b, c0 = sub ? 1 : (o.cin || 0);
    var tB = sub ? D.xor : 0, tP = tB + D.xor, tG = tB + D.and;
    var rows = [], C = [c0], tC = [0], sum = 0;
    for (var i = 0; i < n; i++) {
      var ai = (a >> i) & 1, bi0 = (b >> i) & 1, bi = sub ? 1 - bi0 : bi0;
      var p = ai ^ bi, g = ai & bi, ci = C[i], si = p ^ ci, co = g | (p & ci);
      C.push(co); sum |= si << i;
      var tc;
      if (mode === "cla") tc = Math.max(tP, tG) + D.and + D.or;
      else tc = Math.max(tG, Math.max(tP, tC[i]) + D.and) + D.or;
      tC.push(tc);
      rows.push({ i: i, a: ai, b: bi0, bx: bi, c: ci, p: p, g: g, s: si, co: co, ts: Math.max(tP, tC[i]) + D.xor, tc: tc });
    }
    var cn = C[n], cn1 = C[n - 1], v = cn ^ cn1;
    var exprs = [];
    if (mode === "cla") for (i = 0; i < n; i++) {
      var terms = ["G" + i];
      for (var j = i - 1; j >= -1; j--) {
        var t = ""; for (var k = i; k > j; k--) t += "P" + k;
        terms.push(t + (j >= 0 ? "G" + j : "C0"));
      }
      exprs.push("C" + (i + 1) + " = " + terms.join(" + "));
    }
    var tSum = 0, tCarry = tC[n]; rows.forEach(function (r) { if (r.ts > tSum) tSum = r.ts; });
    return { n: n, mode: mode, a: a, b: b, cin: c0, rows: rows, sum: sum, cn: cn, cn1: cn1, v: v, carries: C, tC: tC, exprs: exprs,
      tSum: tSum, tCarry: tCarry, tDone: Math.max(tSum, tCarry), uA: a, uB: b, sA: signed(a, n), sB: signed(b, n), uS: sum, sS: signed(sum, n) };
  }
  function bcdAdd(A, Bv, cin) {
    var a = String(A), b = String(Bv), L = Math.max(a.length, b.length), digits = [], carry = cin || 0;
    while (a.length < L) a = "0" + a; while (b.length < L) b = "0" + b;
    for (var i = L - 1; i >= 0; i--) {
      var x = +a[i], y = +b[i], z = x + y + carry, K = z >= 16 ? 1 : 0, z4 = z & 15;
      var z8 = (z4 >> 3) & 1, zz4 = (z4 >> 2) & 1, z2 = (z4 >> 1) & 1, C = K | (z8 & zz4) | (z8 & z2);
      var res = C ? (z4 + 6) & 15 : z4;
      digits.unshift({ a: x, b: y, cin: carry, z: z, K: K, z4: z4, corr: C, res: res, cout: C });
      carry = C;
    }
    var out = (carry ? "1" : "") + digits.map(function (d) { return d.res; }).join("");
    return { digits: digits, carry: carry, result: out, bcd: (carry ? "0001 " : "") + digits.map(function (d) { return bitsOf(d.res, 4); }).join(" "), check: (+A) + (+Bv) + (cin || 0) };
  }

  /* ---------------- widget rendering ---------------- */
  function sec(title, html) { return '<div class="w-section"><h5>' + title + "</h5>" + html + "</div>"; }
  function fx(s) { return '<span class="fx">' + esc(s) + "</span>"; }
  function cell(v) { return v === 1 ? '<td class="b1">1</td>' : v === 2 ? '<td class="bx">X</td>' : '<td class="b0">0</td>'; }

  function circuitRun(text, out, host) {
    var c = parseNetlist(text), A = analyse(c), B = Bo();
    var show = (host.getAttribute("data-show") || ("draw table expr delay" + (c.wave ? " wave" : ""))).split(/\s+/);
    var h = "";
    if (show.indexOf("draw") >= 0) h += '<div class="circ-fig">' + layoutSVG(c) + "</div>";
    var extra = show.indexOf("nodes") >= 0 ? c.list.filter(function (n) { return c.outputs.indexOf(n) < 0; }) : [];
    var tt = truthTable(c, extra), n = c.inputs.length;
    if (show.indexOf("table") >= 0) {
      if (n > 6) h += '<p class="w-note">Truth table hidden for more than 6 inputs.</p>';
      else {
        var t = '<div class="tbl-wrap"><table class="tbl tt dense"><thead><tr><th>#</th>' + c.inputs.map(function (x) { return "<th>" + esc(x) + "</th>"; }).join("") +
          tt.cols.map(function (o, j) { return "<th" + (j === 0 ? ' class="res"' : "") + ">" + esc(o) + "</th>"; }).join("") + "</tr></thead><tbody>";
        tt.rows.forEach(function (r) {
          t += '<tr><td class="muted">' + r.i + "</td>" + c.inputs.map(function (x) { return cell(r.v[x]); }).join("") +
            tt.cols.map(function (o, j) { return j === 0 ? cell(r.v[o]).replace("<td", '<td style="border-left:2px solid var(--border-strong)"') : cell(r.v[o]); }).join("") + "</tr>";
        });
        h += t + "</tbody></table></div>";
      }
    }
    if (show.indexOf("expr") >= 0) {
      var rows = c.outputs.map(function (o) {
        var ones = tt.ones[o], m = B.minimize(n, ones, [], "sop");
        return ['<b class="mono">' + esc(o) + "</b>", "Σm(" + (ones.length ? ones.join(", ") : "—") + ")", fx(o + " = " + B.sopStr(m.best, c.inputs)) +
          (m.covers.length > 1 ? ' <span class="muted">(' + m.covers.length + " minimal forms)</span>" : "")];
      });
      h += sec("Output functions (inputs " + esc(c.inputs.join(", ")) + ", first = MSB)", U.table(["output", "minterms", "minimal SOP"], rows));
    }
    if (show.indexOf("delay") >= 0) {
      var cnt = Object.keys(A.counts).map(function (k) { return A.counts[k] + " × " + esc(k); }).join(", ");
      var pathTxt = A.critical.map(function (p) { var nd = c.nodes[p]; return esc(p) + (nd.d ? " <small class=\"muted\">(" + nd.d + ")</small>" : ""); }).join(" → ");
      h += sec("Gates, levels and delay", U.table(null, [
        ["Gates", A.total + " (" + cnt + ")"],
        ["Logic levels (inputs → deepest output)", String(A.outLevel)],
        ["Critical path", pathTxt],
        ["Worst-case delay", "<b>" + A.delay + "</b> time units (sum of gate delays on the critical path)"],
        ["Per output", c.outputs.map(function (o) { return esc(o) + ": level " + A.levels[o] + ", delay " + A.arrival[o]; }).join(" · ")]
      ]));
    }
    if (show.indexOf("wave") >= 0 && c.wave) {
      var sim = simulate(c);
      var internal = c.show ? c.show : (c.list.filter(function (x) { return c.outputs.indexOf(x) < 0; }).length <= 6 ? c.list.filter(function (x) { return c.outputs.indexOf(x) < 0; }) : []);
      internal.forEach(function (x) { if (!c.nodes[x]) throw uerr("show: " + x + " is not a signal"); });
      var names = c.inputs.concat(internal).concat(c.outputs), kinds = names.map(function (x) { return c.inputs.indexOf(x) >= 0 ? "c1" : c.outputs.indexOf(x) >= 0 ? "c2" : "c4"; });
      var g = sim.glitches.length ? "<ul>" + sim.glitches.map(function (gl) {
        return "<li><b>" + esc(gl.node) + "</b> changes " + gl.times.length + " times after the input change at t = " + gl.from + " (at t = " + gl.times.join(", ") + ") → glitch (hazard)</li>";
      }).join("") + "</ul>" : "<p>No glitch on the outputs for this stimulus.</p>";
      h += sec("Timing diagram (transport delays; dashed lines = input changes)", '<div class="wave-fig">' + waveSVG(sim, names, kinds) + "</div>" + g);
    }
    out.innerHTML = h;
  }
  DL.register("circuit", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, "Circuit");
    U.editor(body, src, function (t, out) { circuitRun(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });

  function readFn(text, host) {
    var v = host.getAttribute("data-vars");
    return Bo().parseFunction(lines(text).join(" "), v ? U.toks(v) : null);
  }
  function muxRun(text, out, host) {
    var fn = readFn(text, host), mode = host.getAttribute("data-mode") || "mux", B = Bo(), h = "";
    h += '<p>F(' + esc(fn.vars.join(", ")) + ") = Σm(" + (fn.ones.join(", ") || "—") + ")" + (fn.dcs.length ? " + d(" + fn.dcs.join(", ") + ")" : "") + "</p>";
    if (mode === "decoder") {
      var d = decoderImpl(fn), n = fn.n;
      h += '<div class="circ-fig">' + layoutSVG(d.circuit) + "</div>";
      h += sec("Decoder + OR", "<p>A " + n + ":" + Math.pow(2, n) + " decoder outputs every minterm: D<sub>i</sub> = m<sub>i</sub>. OR the outputs of the 1-rows: " +
        fx("F = " + (d.ones.length ? d.ones.map(function (m) { return "D" + m; }).join(" + ") : "0")) + ".</p>" +
        (d.ones.length > Math.pow(2, n - 1) ? "<p>With more 1s than 0s it is cheaper to NOR the 0-rows: " + fx("F = (" + d.zeros.map(function (m) { return "D" + m; }).join(" + ") + ")′") + ".</p>" : "") +
        "<p>Active-low decoder (outputs D<sub>i</sub>′): use a NAND gate on the same outputs, since (D<sub>a</sub>′ D<sub>b</sub>′ …)′ = D<sub>a</sub> + D<sub>b</sub> + ….</p>" +
        '<p class="' + (d.ok ? "yes" : "no") + '">' + (d.ok ? "✓ Verified by simulating all " + Math.pow(2, n) + " input rows." : "✗ Simulation disagrees with F.") + "</p>");
      out.innerHTML = h; return;
    }
    var selAttr = host.getAttribute("data-sel"), M = muxImpl(fn, selAttr ? U.toks(selAttr) : null);
    var s = M.sel.length, k = M.res.length;
    h += '<div class="circ-fig">' + layoutSVG(M.circuit) + "</div>";
    if (k > 0) {
      var head = [k === 1 ? "" : esc(M.res.join(""))].concat(M.data.map(function (d) { return "I" + d.j; }));
      var rows = [];
      for (var r = 0; r < Math.pow(2, k); r++) {
        var lab = k === 1 ? (r ? M.res[0] : M.res[0] + "′") : B.bin(r, k);
        rows.push(["<b>" + esc(lab) + "</b>"].concat(M.data.map(function (d) {
          var c2 = d.cells[r];
          return c2.v === 1 ? '<span class="ring">' + c2.m + "</span>" : c2.v === 2 ? '<span class="dcm">' + c2.m + "×</span>" : '<span class="muted">' + c2.m + "</span>";
        })));
      }
      rows.push(["<b>input</b>"].concat(M.data.map(function (d) { return fx(d.label); })));
      h += sec("Implementation table (selects " + esc(M.sel.join(", ")) + " · columns I<sub>j</sub> · circled = minterm of F, × = don't care)", U.table(head, rows, { cls: "optab" }));
    }
    var list = M.data.map(function (d) {
      var selBits = B.bin(d.j, s);
      return ["I" + d.j, '<span class="mono">' + esc(M.sel.join("")) + " = " + selBits + "</span>", fx(d.label), k === 1 ? ruleTxt(d) : ""];
    });
    h += sec("Data inputs", U.table(["line", "select", "connect", k === 1 ? "why" : ""], list, { cls: "optab" }));
    h += '<p class="' + (M.ok ? "yes" : "no") + '">' + (M.ok ? "✓ Verified by simulating all " + Math.pow(2, fn.n) + " input rows" + (fn.dcs.length ? " (don't-care rows skipped)" : "") + "." : "✗ Simulation disagrees with F.") + "</p>";
    out.innerHTML = h;
    function ruleTxt(d) {
      var a = d.cells[0].v, b = d.cells[1].v, x = M.res[0];
      function v(t) { return t === 2 ? "X" : String(t); }
      return "F = " + v(a) + " when " + x + " = 0, " + v(b) + " when " + x + " = 1";
    }
  }
  DL.register("mux-impl", function (host) {
    var src = U.widgetSrc(host);
    var body = U.shell(host, host.getAttribute("data-mode") === "decoder" ? "Decoder implementation" : "Multiplexer implementation");
    U.editor(body, src, function (t, out) { muxRun(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });

  function adderRun(text, out, host) {
    var mode = host.getAttribute("data-mode") || "ripple", n = +(host.getAttribute("data-bits") || 4), D = parseDelay(host.getAttribute("data-delay")), h = "";
    var o = parseAdderText(text, n, mode);
    if (mode === "bcd") {
      var r = bcdAdd(o.a, o.b, o.cin);
      var rows = r.digits.map(function (d, i) {
        return [String(r.digits.length - 1 - i), d.a + ' <small class="mono muted">' + bitsOf(d.a, 4) + "</small>", d.b + ' <small class="mono muted">' + bitsOf(d.b, 4) + "</small>", String(d.cin),
          '<span class="mono">' + d.K + " " + bitsOf(d.z4, 4) + "</span> (= " + d.z + ")", d.corr ? '<span class="no">1 → add 0110</span>' : "0",
          '<span class="mono">' + bitsOf(d.res, 4) + "</span> = " + d.res, String(d.cout)];
      });
      h += sec("BCD addition digit by digit (least significant digit last row)", U.table(["digit", "A", "B", "carry in", "K Z (binary)", "C = K+Z₈Z₄+Z₈Z₂", "digit", "C out"], rows, { cls: "optab" }));
      h += "<p>Result: <b>" + r.result + "</b> = <span class=\"bits\">" + r.bcd + "</span> (decimal check " + o.a + " + " + o.b + (o.cin ? " + 1" : "") + " = " + r.check + ").</p>";
      h += '<p class="w-note">A 4-bit binary sum above 9 is not a BCD digit; adding 6 skips the six unused codes 1010–1111 and produces the decimal carry.</p>';
      out.innerHTML = h; return;
    }
    var R = adder({ mode: mode, n: n, a: o.a, b: o.b, cin: o.cin, delay: D });
    var sub = mode === "sub";
    var head = ["i", "A<sub>i</sub>", sub ? "B<sub>i</sub> → B<sub>i</sub>⊕1" : "B<sub>i</sub>", "C<sub>i</sub>", "P<sub>i</sub> = A⊕B", "G<sub>i</sub> = AB", "S<sub>i</sub>", "C<sub>i+1</sub>", "S<sub>i</sub> ready", "C<sub>i+1</sub> ready"];
    var rows2 = R.rows.slice().reverse().map(function (r) {
      return [String(r.i), String(r.a), sub ? r.b + " → " + r.bx : String(r.b), String(r.c), String(r.p), String(r.g), "<b>" + r.s + "</b>", String(r.co), "t = " + r.ts, "t = " + r.tc];
    });
    var title = mode === "cla" ? "Carry-lookahead adder" : sub ? "Adder–subtractor (M = 1: B is XORed, C₀ = 1)" : "Ripple-carry adder";
    h += sec(title + " · " + n + " bits · delays XOR " + D.xor + ", AND " + D.and + ", OR " + D.or, U.table(head, rows2, { cls: "optab" }));
    h += "<p><span class=\"bits\">" + bitsOf(R.a, n) + "</span> " + (sub ? "−" : "+") + " <span class=\"bits\">" + bitsOf(R.b, n) + "</span>" + (!sub && R.cin ? " + 1" : "") +
      " = <span class=\"bits\"><i class=\"g\">" + R.cn + "</i> " + bitsOf(R.sum, n) + "</span> (carry out C<sub>" + n + "</sub> = " + R.cn + ")</p>";
    var uTrue = sub ? R.uA - R.uB : R.uA + R.uB + R.cin, sTrue = sub ? R.sA - R.sB : R.sA + R.sB + R.cin;
    h += U.table(["reading", "A", "B", "true result", n + "-bit result", "verdict"], [
      ["unsigned", String(R.uA), String(R.uB), String(uTrue), String(R.uS), sub ? (R.cn ? '<span class="yes">C = 1: no borrow (A ≥ B)</span>' : '<span class="no">C = 0: borrow (A &lt; B)</span>') : (R.cn ? '<span class="no">carry out: unsigned overflow</span>' : '<span class="yes">fits</span>')],
      ["2's complement", String(R.sA), String(R.sB), String(sTrue), String(R.sS), R.v ? '<span class="no">V = C<sub>' + n + "</sub> ⊕ C<sub>" + (n - 1) + "</sub> = " + R.cn + " ⊕ " + R.cn1 + " = 1: overflow</span>" : '<span class="yes">V = ' + R.cn + " ⊕ " + R.cn1 + " = 0: no overflow</span>"]
    ]);
    if (mode === "cla") h += sec("Lookahead carry equations (each is one AND level + one OR level after P, G)", "<ul>" + R.exprs.map(function (e) { return "<li>" + fx(e) + "</li>"; }).join("") + "</ul>");
    h += '<p class="w-note">All sum bits settle by t = ' + R.tSum + ", the carry out by t = " + R.tCarry + "; the adder is done at t = " + R.tDone + "." +
      (mode === "cla" ? " Every carry is ready at the same time: the delay does not grow with n (but gate fan-in does)." : " The carry ripples: each stage adds an AND + OR delay, so the delay grows linearly with n.") + "</p>";
    out.innerHTML = h;
  }
  DL.register("adder-sim", function (host) {
    var src = U.widgetSrc(host);
    var mode = host.getAttribute("data-mode") || "ripple";
    if (!src.trim()) src = mode === "bcd" ? "A = 8, B = 7" : "A = 1011, B = 0110, cin = 0";
    var body = U.shell(host, mode === "bcd" ? "BCD adder" : mode === "cla" ? "Carry-lookahead adder" : mode === "sub" ? "Adder–subtractor" : "Ripple-carry adder");
    U.editor(body, src, function (t, out) { adderRun(t, out, host); }, { static: host.getAttribute("data-static") === "1" });
  });

  /* ---------------- validators ---------------- */
  function vwrap(f) { return function (text, attrs) { try { f(text, attrs || {}); return []; } catch (e) { return [e.message]; } }; }
  DL.validate.circuit = vwrap(function (text) {
    var c = parseNetlist(text); analyse(c); truthTable(c); layoutSVG(c); if (c.wave) simulate(c);
  });
  DL.validate["mux-impl"] = vwrap(function (text, a) {
    var fn = Bo().parseFunction(lines(text).join(" "), a["data-vars"] ? U.toks(a["data-vars"]) : null);
    var r = a["data-mode"] === "decoder" ? decoderImpl(fn) : muxImpl(fn, a["data-sel"] ? U.toks(a["data-sel"]) : null);
    if (!r.ok) throw new Error("implementation does not match the function");
  });
  DL.validate["adder-sim"] = vwrap(function (text, a) {
    var mode = a["data-mode"] || "ripple", n = +(a["data-bits"] || 4);
    if (["ripple", "cla", "bcd", "sub"].indexOf(mode) < 0) throw new Error("unknown data-mode " + mode);
    if (!String(text).trim()) return;
    parseAdderText(text, n, mode);
  });

  DL.eng.comb = {
    parseNetlist: parseNetlist, evalCircuit: evalCircuit, truthTable: truthTable, analyse: analyse, simulate: simulate,
    layoutSVG: layoutSVG, waveSVG: waveSVG, muxImpl: muxImpl, decoderImpl: decoderImpl,
    adder: adder, bcdAdd: bcdAdd, parseVal: parseVal, parseAdderText: parseAdderText, parseDelay: parseDelay
  };
})();
