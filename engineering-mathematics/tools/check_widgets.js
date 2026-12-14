#!/usr/bin/env node
/* Widget-spec checker for the Engineering Mathematics notes.
   Usage:  node tools/check_widgets.js 06-limits.html [more.html …]
   Compiles every expression in every .plot spec (same grammar as assets/em.js), evaluates each function
   at a few points of the view, parses every matrix (data-m / data-b) and runs every series-lab.
   Exit code 1 if any ERROR is found. */
"use strict";
const fs = require("fs");
const path = require("path");
const C = require(path.join(__dirname, "..", "assets", "em-core.js"));

function decode(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}
function attrs(s) { const o = {}; s.replace(/([a-z-]+)(?:="([^"]*)")?/g, (_, k, v) => { o[k] = v == null ? "" : decode(v); return ""; }); return o; }
function splitParts(line) { return line.split(/\s*(?<!\|)\|(?!\|)\s*/); }
function opts(parts) {
  const o = { cls: [], kv: {}, range: null };
  parts.forEach(p => { p = p.trim(); if (!p) return; const m = /^([A-Za-z_]\w*)\s*=\s*([\s\S]*)$/.exec(p); if (m) { o.kv[m[1].toLowerCase()] = m[2].trim(); return; } if (/\.\./.test(p)) { o.range = p; return; } p.split(/\s+/).forEach(f => o.cls.push(f)); });
  return o;
}

function checkPlot(spec, a, errs, where) {
  const funcs = {}, env = {}, vars = ["x"];
  const lines = spec.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith("//"));
  const E = (msg, line) => errs.push(where + ": " + (line ? "«" + line + "» → " : "") + msg);
  const ev0 = s => C.compile(s, { vars: [] })({});
  let xr = [-5, 5];
  try { if (a["data-x"]) xr = C.splitTop(a["data-x"]).map(ev0); } catch (e) { E("data-x: " + e.message); }
  try { if (a["data-y"] && a["data-y"] !== "auto") C.splitTop(a["data-y"]).map(ev0); } catch (e) { E("data-y: " + e.message); }
  lines.forEach(line => {
    const parts = splitParts(line), m = /^slider\s+([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(parts[0]);
    if (!m) return;
    try {
      const o = opts(parts.slice(1)); env[m[1]] = ev0(m[2]); vars.push(m[1]);
      const r = (o.range || o.kv.range || "").split("..");
      if (r.length !== 2) E("slider needs a range like 0..5", line); else r.forEach(ev0);
    } catch (e) { E(e.message, line); }
  });
  const cx = (s, extra) => C.compile(s, { vars: vars.concat(extra || []), funcs, consts: {} });
  let anon = 0, nItems = 0;
  lines.forEach(line => {
    const parts = splitParts(line), head = parts[0].replace(/^fn\s+/, "");
    if (/^slider\s/.test(parts[0])) return;
    let m, name = null, param = "x", body = null;
    if ((m = /^([A-Za-z_]\w*)\s*\(\s*([A-Za-z_]\w*)\s*\)\s*=\s*([\s\S]+)$/.exec(head))) { name = m[1]; param = m[2]; body = m[3]; }
    else if ((m = /^y\s*=\s*([\s\S]+)$/.exec(head))) { name = "_y" + (++anon); body = m[1]; }
    else if (/^fn\s/.test(parts[0])) { name = "_y" + (++anon); body = head; }
    if (!name) return;
    try {
      const F = C.defineFunc(name, param, body, { vars, funcs, consts: {} });
      let finite = 0;
      for (let i = 0; i <= 40; i++) { const x = xr[0] + (xr[1] - xr[0]) * i / 40, y = F.fn(x, Object.assign({}, env)); if (isFinite(y)) finite++; }
      if (!finite) E("function is never finite on the x-range (check the expression)", line);
      const o = opts(parts.slice(1)); if (o.kv.domain) o.kv.domain.split("..").forEach(s => cx(s));
      nItems++;
    } catch (e) { E(e.message, line); }
  });
  const need = n => { if (!funcs[n]) throw new Error("unknown function '" + n + "' (define it first)"); };
  lines.forEach(line => {
    const parts = splitParts(line), head = parts[0], o = opts(parts.slice(1));
    if (/^slider\s/.test(head) || /^fn\s/.test(head) || /^([A-Za-z_]\w*)\s*\(\s*[A-Za-z_]\w*\s*\)\s*=/.test(head) || /^y\s*=/.test(head)) return;
    try {
      const kw = (/^(\w+)/.exec(head) || [])[1], rest = head.slice(kw ? kw.length : 0).trim();
      let m;
      switch (kw) {
        case "pt": case "point": case "open": { const q = C.splitTop(rest); if (q.length !== 2) throw new Error("needs x, y"); q.forEach(s => cx(s)); break; }
        case "vline": case "hline": cx(rest); break;
        case "band": C.splitTop(rest).forEach(s => cx(s)); break;
        case "tangent": case "taylor": case "limit":
          m = /^([A-Za-z_]\w*)\s*@\s*(.+)$/.exec(rest); if (!m) throw new Error("use: " + kw + " f @ a"); need(m[1]); cx(m[2]);
          if (kw === "taylor") {
            cx(o.kv.n || o.kv.deg || "3");
            const a0 = cx(m[2])(Object.assign({}, env));
            C.taylorAst({ k: "call", f: m[1], d: 0, args: [{ k: "var", n: "x" }] }, { vars, funcs, consts: {}, param: "x", env: Object.assign({}, env) }, a0, 4);
          }
          break;
        case "secant": case "area": case "riemann":
          m = /^([A-Za-z_]\w*)\s*@\s*(.+)$/.exec(rest); if (!m) throw new Error("use: " + kw + " f @ a, b"); need(m[1]);
          { const q = C.splitTop(m[2]); if (q.length !== 2) throw new Error("needs a, b"); q.forEach(s => cx(s)); }
          if (kw === "riemann") { cx(o.kv.n || "6"); if (o.kv.mode && !/^(left|right|mid|trap)$/.test(o.kv.mode)) throw new Error("mode must be left|right|mid|trap"); }
          break;
        case "between":
          m = /^([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s*@\s*(.+)$/.exec(rest); if (!m) throw new Error("use: between f, g @ a, b"); need(m[1]); need(m[2]); C.splitTop(m[3]).forEach(s => cx(s)); break;
        case "critical": case "roots": case "inflect": need(rest); break;
        case "seq": cx(rest, ["n"]); (o.kv.n || "1..20").split("..").forEach(s => cx(s)); break;
        case "curve": { const q = C.splitTop(rest); if (q.length !== 2) throw new Error("use: curve X(t), Y(t) | t=a..b"); q.forEach(s => cx(s, ["t"])); (o.kv.t || "0..1").split("..").forEach(s => cx(s)); break; }
        case "seg": case "arrow": { const q = C.splitTop(rest); if (q.length !== 4) throw new Error("needs x1, y1, x2, y2"); q.forEach(s => cx(s)); break; }
        case "text": { const q = C.splitTop(rest); if (q.length !== 2) throw new Error("needs x, y"); q.forEach(s => cx(s)); if (!o.kv.label) throw new Error("text needs | label=…"); break; }
        case "show": cx(rest); break;
        default: throw new Error("unknown item '" + (kw || head) + "'");
      }
      o.cls.forEach(c => { if (!/^(c[1-6]|dash|dot|thick|thin|muted|neg|hide|noread|nolabel|nice)$/.test(c)) E("unknown option '" + c + "'", line); });
      nItems++;
    } catch (e) { E(e.message, line); }
  });
  return nItems;
}

function main(files) {
  let bad = false;
  files.forEach(file => {
    const src = fs.readFileSync(file, "utf8"), errs = [];
    let nPlot = 0, nItems = 0, nMat = 0, nSeries = 0;
    const re = /<div\s+class="([^"]*)"([^>]*)>([\s\S]*?)<\/div>/g;
    let m;
    while ((m = re.exec(src))) {
      const cls = m[1].split(/\s+/), a = attrs(m[2]);
      const line = src.slice(0, m.index).split("\n").length;
      if (cls.includes("plot")) { nPlot++; nItems += checkPlot(decode(m[3]), a, errs, "plot@" + line); }
      if (cls.some(c => ["mat2d", "matcalc", "rref-lab", "lu-lab"].includes(c))) {
        nMat++;
        ["data-m", "data-b"].forEach(k => {
          if (a[k] == null || a[k] === "") return;
          if (k === "data-b" && cls.includes("lu-lab")) { try { a[k].split(/[,\s]+/).map(C.Frac.parse); } catch (e) { errs.push(cls[0] + "@" + line + " " + k + ": " + e.message); } return; }
          try { const M = C.parseMatrix(a[k]); if (cls.includes("mat2d") && (M.length !== 2 || M[0].length !== 2)) throw new Error("mat2d needs a 2×2 matrix"); }
          catch (e) { errs.push(cls[0] + "@" + line + " " + k + ": " + e.message); }
        });
        if (cls.includes("lu-lab") && a["data-method"] && !/^(doolittle|crout|cholesky|pivot)$/.test(a["data-method"])) errs.push("lu-lab@" + line + ": bad data-method");
      }
      if (cls.includes("series-lab")) {
        nSeries++;
        try { const at = C.compile(a["data-a"] || "0", { vars: [] })({}); C.laurent(a["data-f"] || "sin(x)/x", {}, at, parseInt(a["data-n"] || "6", 10)); }
        catch (e) { errs.push("series-lab@" + line + ": " + e.message); }
      }
    }
    console.log(file + ": " + nPlot + " plots (" + nItems + " items), " + nMat + " matrix widgets, " + nSeries + " series labs");
    errs.forEach(e => console.log("  ERROR: " + e));
    if (errs.length) bad = true; else console.log("  OK");
  });
  process.exit(bad ? 1 : 0);
}
main(process.argv.slice(2));
