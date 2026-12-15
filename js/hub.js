// Hub (index.html): painel de sinopse com "Confirmar leitura" para cada banner.
// - Computador: passar o mouse (ou focar pelo teclado) abre o painel, se a obra tiver sinopse.
// - Celular: tocar no banner abre o painel (mesmo sem sinopse) e só o botão leva à história.
// - Efeito de fundo por obra (aparece ao passar o mouse, mesmo sem sinopse): data-rain no <li> faz chover
//   números binários; data-leaves faz cair folhas ao pôr do sol.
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
      fx: item.hasAttribute("data-rain") ? "rain" : (item.hasAttribute("data-leaves") ? "leaves" : ""),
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

  // ---- Efeitos de fundo (canvas transparente, fica atrás do conteúdo; um por vez) ----
  var FONT = 18, STEP_MS = 60, FADE_MS = 600;
  var cols = 0, drops = [], raf = 0, last = 0, stopTimer = 0, rainColor = "rgb(61, 220, 132)";
  var mode = "";          // "rain", "leaves" ou "" (parado)
  var fxWork = null;      // obra que está com o efeito ligado

  // Folhas de bordo ao pôr do sol: tons de laranja vívido, âmbar e dourado (r,g,b).
  var PALETTE = ["255,122,24", "255,145,36", "242,95,20", "255,168,50", "230,80,18", "255,135,30"];
  var leaves = [], lastLeaf = 0;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    cols = Math.ceil(canvas.width / FONT);
    drops = [];
    for (var i = 0; i < cols; i++) drops.push(Math.floor(Math.random() * canvas.height / FONT));
    var n = Math.round(Math.min(40, Math.max(14, canvas.width / 38)));
    leaves = [];
    for (var j = 0; j < n; j++) leaves.push(newLeaf(true));
  }

  // ---- Chuva de binários ----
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

  // ---- Folhas caindo ----
  // depth: 0 = longe (pequena, lenta, mais apagada), 1 = perto (grande, rápida). Cai levemente para a direita,
  // balançando, girando e virando de lado (a largura varia com o "flip", como uma folha de verdade).
  function newLeaf(anywhere) {
    var depth = Math.random();
    var size = 10 + depth * 15;
    return {
      x: Math.random() * (canvas.width + 300) - 300,
      y: anywhere ? Math.random() * canvas.height : -size * 2 - Math.random() * canvas.height * .3,
      size: size,
      vy: 28 + depth * 62 + Math.random() * 14,
      drift: 10 + depth * 26,
      amp: 14 + Math.random() * 26,
      freq: .6 + Math.random() * .9,
      phase: Math.random() * 6.28,
      spin: (Math.random() - .5) * 1.4,
      rot: Math.random() * 6.28,
      flip: Math.random() * 6.28,
      flipSpeed: 1 + Math.random() * 2.2,
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      alpha: .4 + depth * .55
    };
  }

  function drawMapleLeafPath() {
    ctx.beginPath();
    ctx.moveTo(0, -1.0);
    ctx.lineTo(0.18, -0.72);
    ctx.lineTo(0.38, -0.68);
    ctx.lineTo(0.28, -0.42);
    ctx.lineTo(0.64, -0.52);
    ctx.lineTo(0.58, -0.32);
    ctx.lineTo(0.92, -0.22);
    ctx.lineTo(0.62, -0.04);
    ctx.lineTo(0.72, 0.12);
    ctx.lineTo(0.42, 0.25);
    ctx.lineTo(0.60, 0.42);
    ctx.lineTo(0.22, 0.60);
    ctx.lineTo(0.04, 0.72);
    ctx.lineTo(0.06, 1.12);
    ctx.lineTo(-0.03, 1.12);
    ctx.lineTo(-0.04, 0.72);
    ctx.lineTo(-0.22, 0.60);
    ctx.lineTo(-0.60, 0.42);
    ctx.lineTo(-0.42, 0.25);
    ctx.lineTo(-0.72, 0.12);
    ctx.lineTo(-0.62, -0.04);
    ctx.lineTo(-0.92, -0.22);
    ctx.lineTo(-0.58, -0.32);
    ctx.lineTo(-0.64, -0.52);
    ctx.lineTo(-0.28, -0.42);
    ctx.lineTo(-0.38, -0.68);
    ctx.lineTo(-0.18, -0.72);
    ctx.closePath();
  }

  function drawMapleLeafVeins() {
    ctx.beginPath();
    ctx.moveTo(0, 0.72);
    ctx.lineTo(0, -0.86);
    ctx.moveTo(0, 0.45);
    ctx.lineTo(0.74, -0.18);
    ctx.moveTo(0, 0.45);
    ctx.lineTo(-0.74, -0.18);
    ctx.moveTo(0, 0.05);
    ctx.lineTo(0.48, -0.45);
    ctx.moveTo(0, 0.05);
    ctx.lineTo(-0.48, -0.45);
    ctx.moveTo(0, 0.58);
    ctx.lineTo(0.44, 0.36);
    ctx.moveTo(0, 0.58);
    ctx.lineTo(-0.44, 0.36);
  }

  function drawLeaves() {
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = 0; i < leaves.length; i++) {
      var l = leaves[i];
      var sx = .25 + .75 * Math.abs(Math.cos(l.flip));
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot + Math.sin(l.phase) * .5);
      ctx.scale(l.size * sx, l.size);

      drawMapleLeafPath();
      ctx.fillStyle = "rgba(" + l.color + "," + l.alpha + ")";
      ctx.fill();

      drawMapleLeafVeins();
      ctx.lineWidth = .05;
      ctx.strokeStyle = "rgba(255, 238, 190," + (l.alpha * .5) + ")";
      ctx.stroke();

      ctx.restore();
    }
  }

  function stepLeaves(t) {
    var dt = lastLeaf ? Math.min(.05, (t - lastLeaf) / 1000) : 0;
    lastLeaf = t;
    for (var i = 0; i < leaves.length; i++) {
      var l = leaves[i];
      l.y += l.vy * dt;
      l.phase += l.freq * dt;
      l.x += (l.drift + Math.cos(l.phase) * l.amp) * dt;
      l.rot += l.spin * dt;
      l.flip += l.flipSpeed * dt;
      if (l.y > canvas.height + l.size * 2) leaves[i] = newLeaf(false);
    }
    drawLeaves();
  }

  function loop(t) {
    if (mode === "leaves") {
      stepLeaves(t);
    } else if (mode === "rain") {
      if (t - last >= STEP_MS) { last = t; step(); }
    } else {
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function startFx(kind) {
    clearTimeout(stopTimer);
    mode = kind;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resize();
    canvas.classList.toggle("is-leaves", kind === "leaves");
    canvas.classList.add("is-on");
    if (reduceQuery.matches) {
      // Sem movimento: uma imagem estática.
      if (kind === "leaves") drawLeaves();
      else for (var i = 0; i < 40; i++) step();
      return;
    }
    lastLeaf = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function stopFx() {
    canvas.classList.remove("is-on");
    clearTimeout(stopTimer);
    stopTimer = setTimeout(function () {
      cancelAnimationFrame(raf);
      mode = "";
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.classList.remove("is-leaves");
    }, FADE_MS);
  }

  // Liga o efeito da obra (ou desliga, com null). Trocar entre obras de efeitos diferentes reinicia o canvas.
  function setFx(w) {
    var kind = (w && w.fx) || "";
    if (!kind) {
      if (fxWork) { fxWork = null; stopFx(); }
      return;
    }
    var accent = getComputedStyle(w.item).getPropertyValue("--accent").trim();
    if (accent) rainColor = accent;
    var same = fxWork && fxWork.fx === kind;
    fxWork = w;
    if (!same) startFx(kind);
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
  }

  function open(w) {
    if (current === w) return;
    fill(w);
    current = w;
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    setFx(w);
    if (touchQuery.matches) confirmBtn.focus();
  }

  function close(returnFocus) {
    if (!current) return;
    var w = current;
    current = null;
    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    setFx(null);
    if (returnFocus) w.link.focus();
  }

  // Computador: obra com sinopse abre o painel (e o efeito); sem sinopse, só o efeito.
  function hoverOn(w) { if (w.sinopse.length) open(w); else setFx(w); }
  function hoverOff(w) { if (current === w) close(false); else if (fxWork === w) setFx(null); }

  // Celular: as capas ficam empilhadas feito baralho (ver .works no hub.css); tocar
  // numa capa traz ela pro topo da pilha. Não atrapalha o computador: lá elas não
  // se sobrepõem, então mudar o z-index não muda nada visualmente.
  var zTopoBaralho = 10;
  function trazerParaTopo(w) {
    zTopoBaralho++;
    w.item.style.zIndex = zTopoBaralho;
  }

  works.forEach(function (w) {
    w.item.addEventListener("pointerdown", function () { trazerParaTopo(w); });
    w.item.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse") hoverOn(w);
    });
    w.item.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse") hoverOff(w);
    });
    w.item.addEventListener("focusin", function () {
      if (!touchQuery.matches && w.link.matches(":focus-visible")) hoverOn(w);
    });
    w.item.addEventListener("focusout", function () {
      if (!touchQuery.matches) hoverOff(w);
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

  window.addEventListener("resize", function () { if (fxWork) resize(); });
})();
