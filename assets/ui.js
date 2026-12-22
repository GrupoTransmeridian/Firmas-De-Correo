/* Firmas de correo · movimiento de la interfaz (no toca la lógica de app.js) */
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.add("js");
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* barra superior con borde al desplazarse */
  var bar = document.querySelector(".topbar");
  if (bar) {
    var onScroll = function () { bar.classList.toggle("scrolled", window.scrollY > 4); };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
  }

  /* entrada escalonada */
  var items = [].slice.call(document.querySelectorAll("header .wrap > *, .stage, .panel, .card"));
  items.forEach(function (el, i) {
    el.classList.add("reveal");
    el.style.setProperty("--d", (el.classList.contains("card") ? (i % 2) * 0.08 + 0.06 : Math.min(i, 6) * 0.07) + "s");
  });
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    requestAnimationFrame(function () { items.forEach(function (el) { io.observe(el); }); });
  }

  if (reduce || !("MutationObserver" in window)) return;

  /* pulso suave en la firma y en el nombre del archivo cuando cambian */
  var sig = document.getElementById("sig"), cap = document.getElementById("capFile");
  var t1 = 0, ready = false;
  setTimeout(function () { ready = true; }, 900);
  if (sig) new MutationObserver(function () {
    if (!ready) return;
    clearTimeout(t1);
    t1 = setTimeout(function () { sig.classList.remove("tick"); void sig.offsetWidth; sig.classList.add("tick"); }, 120);
  }).observe(sig, { childList: true });
  var last = cap ? cap.textContent : "";
  if (cap) new MutationObserver(function () {
    if (!ready || cap.textContent === last) return;
    last = cap.textContent; cap.classList.remove("flash"); void cap.offsetWidth; cap.classList.add("flash");
  }).observe(cap, { childList: true, characterData: true, subtree: true });

  /* avisos que aparecen con un deslizamiento corto */
  [].forEach.call(document.querySelectorAll(".note"), function (n) {
    new MutationObserver(function () {
      if (!n.textContent.trim()) return;
      n.classList.remove("in"); void n.offsetWidth; n.classList.add("in");
    }).observe(n, { childList: true, characterData: true, subtree: true });
  });
})();
