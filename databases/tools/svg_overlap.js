// Browser QA snippet: paste into the page (or run via a JS tool) to list SVG <text> labels that overlap each other
// or stick out of their SVG. Returns an array of short strings; [] means clean.
(function () {
  var out = [];
  document.querySelectorAll("main svg").forEach(function (svg, si) {
    if (svg.closest(".svg-defs")) return;
    var sb = svg.getBoundingClientRect();
    if (!sb.width) return;
    var texts = Array.prototype.slice.call(svg.querySelectorAll("text")).map(function (t) {
      return { t: t, r: t.getBoundingClientRect(), s: (t.textContent || "").trim().slice(0, 28) };
    }).filter(function (x) { return x.r.width > 0 && x.s; });
    var fig = svg.closest("figure"), cap = fig && fig.querySelector("figcaption b");
    var name = cap ? cap.textContent : "svg#" + si;
    texts.forEach(function (a, i) {
      if (a.r.left < sb.left - 1 || a.r.right > sb.right + 1 || a.r.top < sb.top - 1 || a.r.bottom > sb.bottom + 1)
        out.push(name + ": clipped '" + a.s + "'");
      for (var j = i + 1; j < texts.length; j++) {
        var b = texts[j];
        var w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        var h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w > 2 && h > 2 && w * h > 0.15 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height))
          out.push(name + ": '" + a.s + "' overlaps '" + b.s + "'");
      }
    });
  });
  return out;
})();
