// Firmas de correo del Grupo Transmeridian: data cleanup, text layout (PP Formula Extended Regular + HarfBuzz
// kerning) and SVG. Each company is a config object (cfg). Plain script: window.Firma in the page, module.exports in Node.
(function (root) {
  "use strict";

  const LONG = {
    nombre: "El nombre es muy largo: choca con los íconos de redes.",
    apellido: "El apellido es muy largo: pasa el margen derecho.",
    cargo: "El cargo es muy largo: pasa el margen derecho.",
    celular: "El celular es muy largo: pasa el margen derecho.",
    correo: "El correo es muy largo: pasa el margen derecho.",
  };

  function makeFont(FD) {
    const lc = FD.kern.lc, rc = FD.kern.rc;
    const rows = FD.kern.m.map(r => { const m = new Map(); for (let i = 0; i < r.length; i += 2) m.set(r[i], r[i + 1]); return m; });
    const kern = (l, r) => { const a = lc[l], b = rc[r]; return a && b ? (rows[a - 1].get(b) || 0) : 0; };
    function glyphsOf(text) {
      const chars = Array.from(text), gids = [], missing = [];
      for (let i = 0; i < chars.length; i++) {
        const c = chars[i], n = chars[i + 1];
        if (c === "f" && (n === "i" || n === "l")) { gids.push(FD.ligs["f" + n]); i++; continue; } // standard ligatures, as Illustrator
        const g = FD.cmap[c];
        if (g === undefined) { if (!missing.includes(c)) missing.push(c); continue; }
        gids.push(g);
      }
      return { gids, missing };
    }
    function layout(text, size, track) {
      const { gids, missing } = glyphsOf(text);
      const s = size / FD.upm, pos = [];
      let x = 0, inkL = Infinity, inkR = -Infinity;
      gids.forEach((g, i) => {
        const [adv, , xmin, xmax] = FD.glyphs[g];
        pos.push(x);
        if (xmax > xmin) { inkL = Math.min(inkL, x + xmin * s); inkR = Math.max(inkR, x + xmax * s); }
        x += (adv + (i < gids.length - 1 ? kern(g, gids[i + 1]) : 0) + track) * s;
      });
      return { gids, pos, missing, inkL, inkR, size };
    }
    return { FD, kern, glyphsOf, layout };
  }

  // ---- Cleanup of what people type or paste
  const clean = s => String(s == null ? "" : s).normalize("NFC")
    .replace(/[\u0000-\u001f\u00a0\u200b-\u200d\u2028\u2029\ufeff]/g, " ").replace(/\s+/g, " ").trim();
  const PARTICLES = new Set(["de", "del", "la", "las", "los", "y", "e", "da", "das", "do", "dos", "di", "van", "von"]);
  function fixCase(s) {
    const letters = s.replace(/[^\p{L}]/gu, "");
    if (letters.length < 2) return { text: s, changed: false };
    const up = letters === letters.toLocaleUpperCase("es"), low = letters === letters.toLocaleLowerCase("es");
    if (!up && !low) return { text: s, changed: false };
    const out = s.toLocaleLowerCase("es").split(" ").map((w, i) => {
      if (i > 0 && PARTICLES.has(w)) return w;
      return w.replace(/(^|[-'’])(\p{L})/gu, (m, p, c) => p + c.toLocaleUpperCase("es"));
    }).join(" ");
    return { text: out, changed: out !== s };
  }
  // phone: { cc: "51", len: 9, first: "9", groups: [3,3,3] } gives "+51 936 990 509"; groups [] gives "+591 74160076"
  function formatCelular(raw, phone) {
    const t = clean(raw);
    if (!t) return { text: "", ok: true };
    const d = t.replace(/\D/g, "");
    const local = new RegExp("^[" + phone.first + "]\\d{" + (phone.len - 1) + "}$");
    let m = null;
    if (local.test(d)) m = d;
    else if (d.startsWith(phone.cc) && local.test(d.slice(phone.cc.length))) m = d.slice(phone.cc.length);
    else if (d.startsWith("00" + phone.cc) && local.test(d.slice(phone.cc.length + 2))) m = d.slice(phone.cc.length + 2);
    if (!m) return { text: t, ok: false };
    let body = m;
    if (phone.groups && phone.groups.length) { let i = 0; body = phone.groups.map(n => m.slice(i, i += n)).join(" "); }
    return { text: "+" + phone.cc + " " + body, ok: true };
  }

  // raw: { nombre, paterno, materno, cargo, correo, celular } gives the normalized signature and its issues
  function prepare(font, raw, cfg) {
    const issues = [];
    const add = (level, msg) => issues.push({ level, msg });
    const n = fixCase(clean(raw.nombre)), p = fixCase(clean(raw.paterno)), mat = clean(raw.materno);
    if (n.changed || p.changed) add("info", "Ajusté las mayúsculas del nombre: revísalo en la vista previa.");
    const inicial = mat ? Array.from(mat.replace(/[^\p{L}]/gu, ""))[0] : "";
    const nombre = n.text, paterno = p.text;
    const apellido = paterno + (inicial ? " " + inicial.toLocaleUpperCase("es") + "." : "");
    const cargo = clean(raw.cargo).toLocaleUpperCase("es");
    const correo = clean(raw.correo).replace(/\s/g, "").toLocaleLowerCase("es");
    const cel = formatCelular(raw.celular, cfg.phone);

    if (!nombre) add("error", "Falta el nombre.");
    if (!paterno) add("error", "Falta el apellido paterno.");
    if (!cargo) add("error", "Falta el cargo.");
    if (!correo) add("error", "Falta el correo.");
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) add("error", "El correo no es válido. Si pegaste desde Excel, revisa el orden de las columnas.");
    else if (correo.split("@")[1] !== cfg.dominio) add("warn", "El correo no termina en @" + cfg.dominio + ".");
    if (paterno && !inicial) add("warn", "Sin apellido materno: la segunda línea va sin inicial.");
    if (!cel.ok) add("warn", "El celular no tiene " + cfg.phone.len + " dígitos: saldrá tal como lo escribiste.");

    const text = { nombre, apellido, cargo, celular: cel.text, correo };
    const lines = {};
    const missing = new Set();
    for (const key of ["nombre", "apellido", "cargo", "celular", "correo"]) {
      if (!text[key]) continue;
      const L = cfg.lines[key];
      const lay = font.layout(text[key], L.size, L.track);
      lay.missing.forEach(c => missing.add(c));
      lines[key] = lay;
      if (L.max && L.x + lay.inkR > L.max + 0.01) add("warn", LONG[key]);
    }
    if (missing.size) add("error", "La tipografía no tiene " + [...missing].map(c => "«" + c + "»").join(" ") + ". Cámbialo para poder descargarla.");
    const order = { error: 3, warn: 2, info: 1, ok: 0 };
    const level = issues.reduce((a, i) => order[i.level] > order[a] ? i.level : a, "ok");
    const base = (nombre + " " + paterno).toLocaleUpperCase("es").replace(/[\\/:*?"<>|.,;]/g, "").trim().replace(/\s+/g, "_") + "_" + cfg.tag;
    return { text, lines, issues, level, file: base + ".png", key: base };
  }

  // ---- SVG. Glyph ids get a prefix so several SVGs can live in one page (the artwork's own ids are prefixed at build time).
  const r2 = v => Math.round(v * 100) / 100;
  function svgFor(font, sig, cfg, opts) {
    const o = opts || {}, pre = (o.prefix || "g") + cfg.id, FD = font.FD;
    const used = new Set(), uses = [];
    const fixed = {
      empresa: font.layout(cfg.empresa, cfg.lines.empresa.size, cfg.lines.empresa.track),
      web: font.layout(cfg.web, cfg.lines.web.size, cfg.lines.web.track),
    };
    const all = Object.assign({}, fixed, sig ? sig.lines : {});
    for (const [key, lay] of Object.entries(all)) {
      const L = cfg.lines[key], s = lay.size / FD.upm;
      lay.gids.forEach((g, i) => {
        if (!FD.glyphs[g][1]) return; // space
        used.add(g);
        uses.push('<use href="#' + pre + g + '" transform="translate(' + r2(L.x + lay.pos[i]) + " " + L.y + ") scale(" + s + " -" + s + ')"/>');
      });
    }
    const defs = [...used].map(g => '<path id="' + pre + g + '" d="' + FD.glyphs[g][1] + '"/>').join("");
    const size = o.inline ? "" : ' width="' + cfg.outW + '" height="' + cfg.outH + '"';
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + cfg.W + " " + cfg.H +
      '" preserveAspectRatio="none"' + size + (o.attrs || "") + "><defs>" + cfg.art.defs + defs + "</defs>" + cfg.art.body +
      '<g fill="' + cfg.ink + '">' + uses.join("") + "</g></svg>";
  }

  const api = { makeFont, prepare, svgFor, fixCase, formatCelular, clean };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Firma = api;
})(typeof window !== "undefined" ? window : globalThis);
