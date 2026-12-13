// Hub (index.html): ao passar o mouse sobre a capa do Error 404 (ou tocar nela, no celular),
// cai uma chuva de números binários no fundo e abre a sinopse embaixo.
// O texto da sinopse vem de error/story.js (mesma fonte da página da história).
(function () {
  "use strict";

  var cfg = window.SITE_CONFIG || {};
  var item = document.querySelector(".work--error");
  var link = item && item.querySelector(".work-link");
  var panel = document.getElementById("sinopse-error");
  var canvas = document.getElementById("hub-rain");
  if (!item || !link || !panel || !canvas || !cfg.sinopse || !cfg.sinopse.length) return;

  var ctx = canvas.getContext("2d");
  var touchQuery = window.matchMedia("(hover: none)");
  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var confirmBtn = panel.querySelector(".synopsis-confirm");

  // Texto da sinopse (sempre como texto puro, nunca como HTML).
  var body = panel.querySelector(".synopsis-body");
  if (cfg.title) panel.querySelector(".synopsis-title").textContent = cfg.title;
  cfg.sinopse.forEach(function (par) {
    var p = document.createElement("p");
    p.textContent = par;
    body.appendChild(p);
  });

  // ---- Chuva de binários (canvas transparente, fica atrás do conteúdo) ----
  var FONT = 18, STEP_MS = 60, FADE_MS = 600;
  var cols = 0, drops = [], raf = 0, last = 0, stopTimer = 0, isOpen = false;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    cols = Math.ceil(canvas.width / FONT);
    drops = [];
    for (var i = 0; i < cols; i++) drops.push(Math.floor(Math.random() * canvas.height / FONT));
  }

  function step() {
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0, 0, 0, .14)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgb(61, 220, 132)";
    ctx.font = FONT + "px monospace";
    for (var i = 0; i < cols; i++) {
      ctx.fillText(Math.random() < .5 ? "0" : "1", i * FONT, drops[i] * FONT);
      if (drops[i] * FONT > canvas.height && Math.random() > .975) drops[i] = 0;
      drops[i]++;
    }
  }

  function loop(t) {
    if (t - last >= STEP_MS) { last = t; step(); }
    raf = requestAnimationFrame(loop);
  }

  function startRain() {
    clearTimeout(stopTimer);
    resize();
    canvas.classList.add("is-on");
    if (reduceQuery.matches) {
      // Sem movimento: uma textura estática.
      for (var i = 0; i < 40; i++) step();
      return;
    }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function stopRain() {
    canvas.classList.remove("is-on");
    clearTimeout(stopTimer);
    stopTimer = setTimeout(function () {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }, FADE_MS);
  }

  // ---- Abrir / fechar ----
  function open() {
    if (isOpen) return;
    isOpen = true;
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    startRain();
    if (touchQuery.matches && confirmBtn) confirmBtn.focus();
  }

  function close(returnFocus) {
    if (!isOpen) return;
    isOpen = false;
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    stopRain();
    if (returnFocus) link.focus();
  }

  // Computador: mouse sobre a capa (ou foco pelo teclado).
  item.addEventListener("pointerenter", function (e) {
    if (e.pointerType === "mouse") open();
  });
  item.addEventListener("pointerleave", function (e) {
    if (e.pointerType === "mouse") close(false);
  });
  item.addEventListener("focusin", function () {
    if (!touchQuery.matches && link.matches(":focus-visible")) open();
  });
  item.addEventListener("focusout", function () {
    if (!touchQuery.matches) close(false);
  });

  // Celular: o toque na capa abre a sinopse; só o botão de confirmar leva à história.
  link.addEventListener("click", function (e) {
    if (!touchQuery.matches) return;
    e.preventDefault();
    open();
  });
  document.addEventListener("click", function (e) {
    if (isOpen && touchQuery.matches && !panel.contains(e.target) && !item.contains(e.target)) close(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close(touchQuery.matches);
  });

  window.addEventListener("resize", function () { if (isOpen) resize(); });
})();
