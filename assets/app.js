{
  "use strict";
  const $ = id => document.getElementById(id);
  const F = window.Firma;
  const font = F.makeFont(window.FONT_DATA);
  const cfg = window.FIRMA_CFG;
  const ZIP_NAME = "FIRMAS_" + cfg.tag + ".zip";
  const S = cfg.sample;
  const EXAMPLE = [
    [S.nombre, S.paterno, S.materno, S.cargo, S.correo, S.celular],
    ["Otro", "Colaborador", "Ejemplo", "Cargo sin celular", "otro.colaborador@" + cfg.dominio, ""],
  ].map(r => r.join("\t")).join("\n");
  const COLS = ["Nombre", "Apellido paterno", "Apellido materno", "Cargo", "Correo", "Celular"];
  const CHIP = { ok: "Lista", info: "Lista", warn: "Revisar", error: "No se puede" };

  // ---- Title in the signature's own typeface
  (function title() {
    const lay = font.layout("Firmas de correo", 1000, 0);
    const w = Math.ceil(lay.inkR) + 20, s = 1, FD = font.FD;
    const used = new Set(), uses = [];
    lay.gids.forEach((g, i) => { if (!FD.glyphs[g][1]) return; used.add(g); uses.push('<use href="#t' + g + '" x="' + lay.pos[i].toFixed(1) + '" transform="scale(1 -1)" y="-840"/>'); });
    const defs = [...used].map(g => '<path id="t' + g + '" d="' + FD.glyphs[g][1] + '"/>').join("");
    $("title").insertAdjacentHTML("beforeend", '<svg aria-hidden="true" viewBox="0 -10 ' + w + ' 1060"><defs>' + defs + '</defs><g fill="currentColor">' + uses.join("") + "</g></svg>");
    $("title").classList.add("drawn");
  })();

  // ---- Preview
  const sigBox = $("sig");
  let shown = null, raf = 0;
  function showPreview(sig) {
    shown = sig; hideManual();
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const s = shown;
      sigBox.innerHTML = F.svgFor(font, s, cfg, { prefix: "v", inline: true, attrs: ' role="img" aria-label="Vista previa de la firma"' });
      $("capFile").textContent = s && s.text.nombre ? s.file : "—";
    });
  }
  $("real").addEventListener("change", e => $("board").classList.toggle("real", e.target.checked));

  // ---- PNG at 600 × 180
  function loadImage(src) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("svg")); im.src = src; });
  }
  const work = document.createElement("canvas"); work.width = cfg.outW; work.height = cfg.outH;
  const wctx = work.getContext("2d");
  async function pngFor(sig) {
    const svg = F.svgFor(font, sig, cfg, { prefix: "p" });
    const im = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    wctx.clearRect(0, 0, work.width, work.height);
    wctx.drawImage(im, 0, 0, cfg.outW, cfg.outH);
    return await new Promise((res, rej) => work.toBlob(b => b ? res(b) : rej(new Error("png")), "image/png"));
  }
  window.__firmaPNG = pngFor; // used by the automated checks

  // ---- Downloads: Claude capability inside Claude, normal browser download elsewhere
  const IN_CLAUDE = !!(window.claude && typeof window.claude.use === "function");
  const dlPromise = IN_CLAUDE ? window.claude.use("downloads").catch(() => null) : Promise.resolve(null);
  const TIMEOUT = {};
  const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(TIMEOUT), ms))]);
  const saveErrors = { declined: "Descarga cancelada.", rate_limited: "Ya hay una descarga esperando tu confirmación.", too_large: "El archivo es demasiado grande para esta vista. Prueba con una lista más corta." };
  const MANUAL = " Guarda la imagen con clic derecho (en el celular, mantenla presionada).";
  function setNote(el, text, kind) { el.textContent = text; el.className = "note" + (kind ? " " + kind : ""); }
  async function saveFile(filename, blob, noteEl) {
    if (!IN_CLAUDE) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = filename; a.hidden = true;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setNote(noteEl, "Descargada: " + filename, "ok");
      return "saved";
    }
    setNote(noteEl, "Abriendo la descarga…", "");
    const dl = await withTimeout(dlPromise, 3000);
    if (!dl || dl === TIMEOUT) { setNote(noteEl, "Esta vista no permite descargar con el botón." + MANUAL, "error"); return "manual"; }
    try {
      const sp = dl.save({ filename, data: blob }); sp.catch(() => {});
      const r = await withTimeout(sp, 9000);
      if (r === TIMEOUT) { setNote(noteEl, "No se abrió la ventana de descarga." + MANUAL, "error"); return "manual"; }
      setNote(noteEl, "Descargada: " + filename, "ok");
      return "saved";
    } catch (e) {
      const code = (e && e.code) || "desconocido";
      if (saveErrors[code]) { setNote(noteEl, saveErrors[code], code === "declined" ? "" : "error"); return "failed"; }
      setNote(noteEl, "No se pudo descargar (código: " + code + ").", "error");
      return "manual";
    }
  }
  function showManual(sig, blob) {
    const img = $("manualImg");
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    const url = URL.createObjectURL(blob);
    img.src = url; img.dataset.url = url; img.alt = "Firma de " + sig.text.nombre + " " + sig.text.apellido;
    img.hidden = false; sigBox.hidden = true;
    $("manualName").textContent = sig.file; $("manual").hidden = false;
  }
  function hideManual() { $("manualImg").hidden = true; sigBox.hidden = false; $("manual").hidden = true; }

  function issuesInto(el, sig) {
    el.replaceChildren();
    const list = sig.issues.length ? sig.issues : [{ level: "ok", msg: "Lista para descargar." }];
    list.forEach(i => {
      const li = document.createElement("li");
      const chip = document.createElement("span");
      chip.className = "chip " + i.level;
      chip.textContent = i.level === "info" ? "Ajustado" : CHIP[i.level];
      const t = document.createElement("span"); t.textContent = i.msg;
      li.append(chip, t); el.append(li);
    });
  }

  // ---- One signature
  const FIELDS = ["nombre", "paterno", "materno", "cargo", "correo", "celular"];
  FIELDS.forEach(k => { $("f-" + k).value = S[k]; });
  const readForm = () => Object.fromEntries(FIELDS.map(k => [k, $("f-" + k).value]));
  function updateOne() {
    const sig = F.prepare(font, readForm(), cfg);
    issuesInto($("oneIssues"), sig);
    $("oneFile").textContent = sig.text.nombre ? sig.file : "—";
    $("oneDownload").disabled = sig.level === "error";
    setNote($("oneNote"), "", "");
    showPreview(sig);
    return sig;
  }
  FIELDS.forEach(k => $("f-" + k).addEventListener("input", updateOne));
  $("oneDownload").addEventListener("click", async () => {
    const sig = F.prepare(font, readForm(), cfg);
    if (sig.level === "error") return;
    const btn = $("oneDownload"); btn.disabled = true;
    try {
      const blob = await pngFor(sig);
      const r = await saveFile(sig.file, blob, $("oneNote"));
      if (r === "manual") showManual(sig, blob);
    } catch (e) { setNote($("oneNote"), "No se pudo generar la imagen. Recarga la página e inténtalo otra vez.", "error"); }
    btn.disabled = false;
  });

  // ---- List pasted from Excel
  const listInput = $("listInput");
  listInput.value = EXAMPLE;
  let entries = [], listTouched = false, currentKey = "";
  function parseList(text) {
    const out = [], seen = new Set();
    text.split(/\r?\n/).forEach((line, i) => {
      if (!line.trim()) return;
      let cells = line.split("\t");
      if (cells.length === 1 && line.includes(";")) cells = line.split(";");
      cells = cells.map(c => F.clean(c));
      if (!cells.some(Boolean)) return;
      const joined = cells.join(" ").toLowerCase();
      if (!out.length && !joined.includes("@") && /nombre/.test(joined) && /(cargo|correo)/.test(joined)) return; // header row
      const raw = { nombre: cells[0], paterno: cells[1], materno: cells[2], cargo: cells[3], correo: cells[4], celular: cells[5] };
      const sig = F.prepare(font, raw, cfg);
      const dup = seen.has(sig.key);
      if (!dup) seen.add(sig.key);
      out.push({ sig, dup });
    });
    return out;
  }
  function updateList() {
    entries = parseList(listInput.value);
    $("exampleBadge").hidden = listTouched;
    const usable = entries.filter(e => !e.dup && e.sig.level !== "error");
    const warn = usable.filter(e => e.sig.level === "warn").length;
    const bad = entries.filter(e => !e.dup && e.sig.level === "error").length;
    const dups = entries.filter(e => e.dup).length;
    const sum = $("listSummary"); sum.replaceChildren();
    const lead = document.createElement("span");
    const strong = document.createElement("strong"); strong.textContent = usable.length;
    lead.append(strong, usable.length === 1 ? " firma lista para descargar" : " firmas listas para descargar");
    sum.append(lead);
    const addChip = (n, cls, label) => { if (!n) return; const c = document.createElement("span"); c.className = "chip " + cls; c.textContent = n + " " + label; sum.append(c); };
    addChip(warn, "warn", "por revisar");
    addChip(bad, "error", bad === 1 ? "no se puede" : "no se pueden");
    addChip(dups, "dup", dups === 1 ? "repetida" : "repetidas");
    const rows = $("rows"); rows.replaceChildren();
    if (!entries.length) {
      const li = document.createElement("li"); li.className = "empty";
      li.textContent = "Pega las filas desde Excel y aparecerán aquí."; rows.append(li);
    }
    entries.forEach((e, i) => {
      const s = e.sig, li = document.createElement("li");
      li.dataset.key = s.key;
      const n = document.createElement("span"); n.className = "n"; n.textContent = String(i + 1).padStart(2, "0");
      const who = document.createElement("button"); who.type = "button"; who.className = "who";
      const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = (s.text.nombre + " " + s.text.apellido).trim() || "Sin nombre";
      const sub = document.createElement("span"); sub.className = "sub";
      const msgs = e.dup ? ["Repetida: se descarga una sola vez."] : s.issues.filter(x => x.level === "error" || x.level === "warn").map(x => x.msg);
      sub.textContent = msgs.length ? msgs.join(" ") : [s.text.cargo, s.text.correo].filter(Boolean).join(" · ");
      if (msgs.length) sub.classList.add(e.dup ? "dupmsg" : s.level);
      who.append(nm, sub);
      who.addEventListener("click", () => { showPreview(s); markCurrent(s.key); $("proof").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
      const chip = document.createElement("span");
      chip.className = "chip " + (e.dup ? "dup" : s.level === "info" ? "ok" : s.level);
      chip.textContent = e.dup ? "Repetida" : CHIP[s.level];
      const one = document.createElement("button"); one.type = "button"; one.className = "ghost"; one.textContent = "PNG";
      one.setAttribute("aria-label", "Descargar " + s.file);
      one.disabled = e.dup || s.level === "error";
      one.addEventListener("click", async () => {
        one.disabled = true;
        try {
          showPreview(s); markCurrent(s.key);
          const blob = await pngFor(s);
          const r = await saveFile(s.file, blob, $("listNote"));
          if (r === "manual") showManual(s, blob);
        } catch (err) { setNote($("listNote"), "No se pudo generar la imagen. Recarga la página e inténtalo otra vez.", "error"); }
        one.disabled = false;
      });
      li.append(n, who, chip, one);
      rows.append(li);
    });
    $("zipDownload").disabled = !usable.length;
    if (!entries.some(e => e.sig.key === currentKey)) {
      const first = usable[0] || entries[0];
      if (first) { showPreview(first.sig); markCurrent(first.sig.key); } else showPreview(null);
    } else markCurrent(currentKey);
  }
  function markCurrent(key) {
    currentKey = key;
    [...$("rows").children].forEach(li => li.classList.toggle("current", li.dataset.key === key));
  }
  listInput.addEventListener("input", () => { listTouched = true; hideGallery(); updateList(); });
  $("copyHeads").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(COLS.join("\t")); setNote($("copyNote"), "Encabezados copiados: pégalos en la primera fila de tu Excel.", "ok"); }
    catch (e) { setNote($("copyNote"), "No se pudo copiar desde esta vista. Escríbelos en ese orden.", "error"); }
  });

  function hideGallery() {
    const grid = $("galleryGrid");
    grid.querySelectorAll("img").forEach(i => URL.revokeObjectURL(i.src));
    grid.replaceChildren(); $("gallery").hidden = true;
  }
  function showGallery(files) {
    hideGallery();
    files.forEach(f => {
      const fig = document.createElement("figure");
      const im = document.createElement("img");
      im.src = URL.createObjectURL(f.blob); im.alt = "Firma " + f.file; im.loading = "lazy"; im.width = 600; im.height = 180;
      const cap = document.createElement("figcaption"); cap.textContent = f.file;
      fig.append(im, cap); $("galleryGrid").append(fig);
    });
    $("gallery").hidden = false;
  }
  $("zipDownload").addEventListener("click", async () => {
    const usable = entries.filter(e => !e.dup && e.sig.level !== "error");
    if (!usable.length) return;
    const btn = $("zipDownload"); btn.disabled = true; setNote($("listNote"), "", ""); hideGallery();
    $("progress").hidden = false;
    try {
      const files = [];
      for (let i = 0; i < usable.length; i++) {
        const s = usable[i].sig;
        $("progressText").textContent = "Generando " + (i + 1) + " de " + usable.length + ": " + s.file;
        $("progressBar").style.width = (i / usable.length * 100) + "%";
        files.push({ file: s.file, blob: await pngFor(s) });
      }
      $("progressBar").style.width = "100%";
      let result = "manual";
      if (typeof JSZip !== "undefined") {
        $("progressText").textContent = "Preparando el ZIP…";
        const zip = new JSZip();
        files.forEach(f => zip.file(f.file, f.blob, { binary: true }));
        const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
        $("progressText").textContent = files.length + (files.length === 1 ? " firma" : " firmas") + " en " + ZIP_NAME;
        result = await saveFile(ZIP_NAME, blob, $("listNote"));
      }
      if (result === "manual") {
        showGallery(files);
        $("progressText").textContent = files.length + (files.length === 1 ? " firma lista" : " firmas listas") + " para guardar a mano, aquí debajo.";
        setNote($("listNote"), "No se pudo descargar el ZIP desde esta vista. Guarda cada imagen de la galería.", "error");
      }
    } catch (e) {
      setNote($("listNote"), "No se pudo armar el ZIP. Recarga la página e inténtalo otra vez.", "error");
    }
    btn.disabled = false;
  });

  // ---- Tabs
  let mode = "one";
  function setMode(m) {
    mode = m;
    $("tab-one").setAttribute("aria-selected", m === "one"); $("tab-list").setAttribute("aria-selected", m === "list");
    $("tab-one").tabIndex = m === "one" ? 0 : -1; $("tab-list").tabIndex = m === "list" ? 0 : -1;
    $("pane-one").hidden = m !== "one"; $("pane-list").hidden = m !== "list";
    if (m === "one") updateOne(); else { currentKey = ""; updateList(); }
  }
  $("tab-one").addEventListener("click", () => setMode("one"));
  $("tab-list").addEventListener("click", () => setMode("list"));
  document.querySelector(".tabs").addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const next = mode === "one" ? "list" : "one"; setMode(next); $(next === "one" ? "tab-one" : "tab-list").focus(); }
  });

  updateOne();
  dlPromise.then(dl => {
    const problems = [];
    if (!dl && IN_CLAUDE) problems.push("esta vista de Claude no permite descargar con los botones; puedes guardar cada imagen con clic derecho");
    if (typeof JSZip === "undefined") problems.push("no se cargó el compresor ZIP");
    if (problems.length) { $("envNote").textContent = "Aviso: " + problems.join("; ") + "."; $("envNote").hidden = false; }
  });
}
