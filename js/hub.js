// Hub (index.html): painel de sinopse com "Confirmar leitura" para cada banner.
// - Computador: passar o mouse (ou focar pelo teclado) abre o painel, se a obra tiver sinopse.
// - Celular: tocar no banner abre o painel (mesmo sem sinopse) e só o botão leva à história.
// - A chuva de números binários só cai nos banners com data-rain no <li>.
// O texto vem de <obra>/story.js (indicado em data-story no <li>), a mesma fonte da página da história.
(function () {
  "use strict";

  var panel = document.getElementById("synopsis");
  var canvas = document.getElementById("hub-rain");
  if (!panel || !canvas) return;

  var ctx = canvas.getContext("2d");
  var touchQuery = window.matchMedia("(hover: none)");
  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var titleEl = panel.querySelector(".synopsis-title");
  var bodyEl = panel.querySelector(".synopsis-body");
  var confirmBtn = panel.querySelector(".synopsis-confirm");

  // ---- Obras: todo banner com link ----
  var works = Array.prototype.map.call(document.querySelectorAll(".work"), function (item) {
    var link = item.querySelector(".work-link");
    if (!link) return null;
    var img = item.querySelector(".work-cover");
    return {
      item: item,
      link: link,
      href: link.getAttribute("href"),
      story: item.getAttribute("data-story"),
      rain: item.hasAttribute("data-rain"),
      title: (img && img.getAttribute("alt")) || "",
      sinopse: []
    };
  }).filter(Boolean);

  // Carrega os story.js um de cada vez: todos escrevem em window.SITE_CONFIG,
  // então cada um é lido e guardado antes de o próximo rodar.
  function loadStories(i) {
    if (i >= works.length) return;
    var w = works[i];
    if (!w.story) { loadStories(i + 1); return; }
    window.SITE_CONFIG = undefined;
    var s = document.createElement("script");
    function done() {
      var cfg = window.SITE_CONFIG || {};
      if (cfg.title) w.title = cfg.title;
      if (cfg.sinopse && cfg.sinopse.length) w.sinopse = cfg.sinopse;
      window.SITE_CONFIG = undefined;
      loadStories(i + 1);
    }
    s.onload = done;
    s.onerror = done;
    s.src = w.story;
    document.head.appendChild(s);
  }
  loadStories(0);

  // ---- Chuva de binários (canvas transparente, fica atrás do conteúdo) ----
  var FONT = 18, STEP_MS = 60, FADE_MS = 600;
  var cols = 0, drops = [], raf = 0, last = 0, stopTimer = 0, rainColor = "rgb(61, 220, 132)";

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
    ctx.fillStyle = rainColor;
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
  var current = null;

  // Preenche o painel com os dados da obra (sempre como texto puro, nunca como HTML).
  function fill(w) {
    var accent = getComputedStyle(w.item).getPropertyValue("--accent").trim();
    panel.style.setProperty("--accent", accent || "rgb(61, 220, 132)");
    titleEl.textContent = w.title;
    bodyEl.textContent = "";
    w.sinopse.forEach(function (par) {
      var p = document.createElement("p");
      p.textContent = par;
      bodyEl.appendChild(p);
    });
    confirmBtn.setAttribute("href", w.href);
    return accent;
  }

  function open(w) {
    if (current === w) return;
    var wasOpen = !!current;
    var accent = fill(w);
    var hadRain = wasOpen && current.rain;
    current = w;
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    if (w.rain) {
      rainColor = accent || "rgb(61, 220, 132)";
      if (!hadRain) startRain();
    } else if (hadRain) {
      stopRain();
    }
    if (touchQuery.matches) confirmBtn.focus();
  }

  function close(returnFocus) {
    if (!current) return;
    var w = current;
    current = null;
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    if (w.rain) stopRain();
    if (returnFocus) w.link.focus();
  }

  works.forEach(function (w) {
    // Computador: só abre se a obra já tiver sinopse.
    w.item.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse" && w.sinopse.length) open(w);
    });
    w.item.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse" && current === w) close(false);
    });
    w.item.addEventListener("focusin", function () {
      if (!touchQuery.matches && w.sinopse.length && w.link.matches(":focus-visible")) open(w);
    });
    w.item.addEventListener("focusout", function () {
      if (!touchQuery.matches && current === w) close(false);
    });

    // Celular: o toque abre o painel; só o botão de confirmar leva à história.
    w.link.addEventListener("click", function (e) {
      if (!touchQuery.matches) return;
      e.preventDefault();
      open(w);
    });
  });

  document.addEventListener("click", function (e) {
    if (current && touchQuery.matches && !panel.contains(e.target) && !current.item.contains(e.target)) close(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") close(touchQuery.matches);
  });

  window.addEventListener("resize", function () { if (current && current.rain) resize(); });
})();
