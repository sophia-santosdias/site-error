// Hub (index.html): painel de sinopse com "Confirmar leitura" para cada banner.
// - Computador: passar o mouse (ou focar pelo teclado) abre o painel, se a obra tiver sinopse.
// - Celular: tocar no banner abre o painel (mesmo sem sinopse) e só o botão leva à história.
// - Efeito de fundo por obra (aparece ao passar o mouse, mesmo sem sinopse): data-rain no <li> faz chover
//   números binários; data-sunset mostra um pôr do sol no mar.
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
      fx: item.hasAttribute("data-rain") ? "rain" : (item.hasAttribute("data-sunset") ? "sunset" : ""),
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
  var glowRGB = "255,138,60", glowA = .55; // cor/opacidade do brilho da capa (--glow), usada na sombra em volta do sol
  var mode = "";          // "rain", "sunset" ou "" (parado)
  var fxWork = null;      // obra que está com o efeito ligado

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    cols = Math.ceil(canvas.width / FONT);
    drops = [];
    for (var i = 0; i < cols; i++) drops.push(Math.floor(Math.random() * canvas.height / FONT));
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

  // ---- Pôr do sol no mar ----
  // Só linhas, todas na cor da obra (--accent): o horizonte, o sol descendo até ficar meio
  // mergulhado e as linhas do mar ondulando, com o reflexo do sol mais forte no meio.
  var SUNSET_MS = 6000;
  var sunT0 = 0, sunP = 0;
  var FAISCAS = 140, faiscaVel = [], faiscaFase = []; // pontas da borda do sol: ritmo e fase de cada uma
  for (var q = 0; q < FAISCAS; q++) { faiscaVel.push(.7 + Math.random() * 1.6); faiscaFase.push(Math.random() * 6.2832); }

  function horizonY() { return canvas.height * .62; }

  // y da linha k do mar (0 = a mais perto do horizonte) na posição x, no instante sec
  function waveY(k, n, x, sec) {
    var t = k / n, hy = horizonY();
    var base = hy + 8 + t * t * (canvas.height - hy - 12);
    return base + Math.sin(x * .012 + sec * (.9 + t * .6) + k * 1.9) * (1 + t * 5);
  }

  function drawSunset(sec) {
    var W = canvas.width, H = canvas.height, hy = horizonY();
    var e = sunP * sunP * (3 - 2 * sunP);
    var r = Math.min(W, H) * .085, sx = W * .5;
    var sy = hy * .45 + (hy + r * .3 - hy * .45) * e;
    var n = 14, k, t, x;

    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = rainColor;
    ctx.fillStyle = rainColor;
    ctx.lineCap = "round";

    // sol, recortado no horizonte (some atrás do mar)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, hy - 1);
    ctx.clip();

    // sombra alaranjada só em volta do sol (o mesmo tom do brilho da capa): dá profundidade.
    // Feita de camadas empilhadas, cada uma maior e mais fraca. O contorno é "faiscado", como a
    // borda do sol de verdade: muitas pontas finas que acendem e apagam cada uma no seu ritmo
    // (quanto mais pra fora a camada, mais comprida a ponta).
    var CAMADAS = 40;
    ctx.fillStyle = "rgb(" + glowRGB + ")";
    ctx.globalAlpha = (glowA / CAMADAS) * (1 - .35 * e);
    for (var j = 0; j < CAMADAS; j++) {
      var raioJ = r * (.9 + 1.6 * Math.pow(1 - j / CAMADAS, 1.6));
      var amp = .06 + .26 * (1 - j / CAMADAS);
      ctx.beginPath();
      for (var s = 0; s < FAISCAS; s++) {
        var ponta = Math.sin(sec * faiscaVel[s] + faiscaFase[s] + j * .12);
        var rr = raioJ * (1 + amp * (ponta * ponta - .3));
        var ang = s / FAISCAS * 6.2832;
        var px = sx + Math.cos(ang) * rr, py = sy + Math.sin(ang) * rr;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    // sol: miolo claro (quase branco) que vai pro laranja da obra na borda
    var disco = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    disco.addColorStop(0, "rgb(255, 246, 215)");
    disco.addColorStop(.55, "rgb(255, 214, 140)");
    disco.addColorStop(1, rainColor);
    ctx.fillStyle = disco;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, 6.2832);
    ctx.fill();
    ctx.restore();

    // horizonte
    ctx.globalAlpha = .9;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, hy);
    ctx.lineTo(W, hy);
    ctx.stroke();

    // mar: cada linha ondula; o reflexo é um trecho mais forte embaixo do sol
    for (k = 0; k < n; k++) {
      t = k / n;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = .38 - .24 * t;
      ctx.beginPath();
      for (x = 0; x <= W; x += 8) {
        if (x === 0) ctx.moveTo(x, waveY(k, n, x, sec)); else ctx.lineTo(x, waveY(k, n, x, sec));
      }
      ctx.stroke();

      var half = r * (.6 + t * 1.8) * (.45 + .55 * Math.abs(Math.sin(sec * .5 + k * 2.3)));
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = (.95 - .5 * t) * (1 - .4 * e);
      ctx.beginPath();
      for (x = sx - half; x <= sx + half; x += 8) {
        if (x === sx - half) ctx.moveTo(x, waveY(k, n, x, sec)); else ctx.lineTo(x, waveY(k, n, x, sec));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function stepSunset(t) {
    if (!sunT0) sunT0 = t;
    sunP = Math.min(1, (t - sunT0) / SUNSET_MS);
    drawSunset(t / 1000);
  }

  function loop(t) {
    if (mode === "sunset") {
      stepSunset(t);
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
    canvas.classList.toggle("is-sunset", kind === "sunset");
    canvas.classList.add("is-on");
    sunT0 = 0; sunP = 0;
    if (reduceQuery.matches) {
      // Sem movimento: uma imagem estática.
      if (kind === "sunset") { sunP = .55; drawSunset(0); }
      else for (var i = 0; i < 40; i++) step();
      return;
    }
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
      canvas.classList.remove("is-sunset");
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
    var glow = (getComputedStyle(w.item).getPropertyValue("--glow").match(/[\d.]+/g) || []);
    if (glow.length >= 3) { glowRGB = glow.slice(0, 3).join(","); glowA = glow.length > 3 ? parseFloat(glow[3]) : 1; }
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

  // Celular: as capas ficam empilhadas feito baralho (ver .works no hub.css): a do meio na
  // frente, uma atrás à esquerda e outra atrás à direita. Deslizar o dedo de lado na tela gira
  // as três, uma de cada vez. "posicoes" tem a posição de cada capa, na mesma ordem de "cartas".
  // Não atrapalha o computador: lá as capas não se sobrepõem, e o data-pos / a animação
  // só valem no layout do celular.
  var cartas = Array.prototype.slice.call(document.querySelectorAll(".work"));
  var posicoes = ["esq", "frente", "dir"];
  function marcarPilha() {
    cartas.forEach(function (it, i) { it.setAttribute("data-pos", posicoes[i]); });
  }
  cartas.forEach(function (it) {
    it.addEventListener("animationend", function () { it.classList.remove("vai-esq", "vai-dir"); });
  });
  marcarPilha();

  // sentido 1 (dedo pra esquerda): a da direita vem pra frente e a da frente sai pela esquerda.
  // sentido -1 (dedo pra direita): o contrário. A terceira passa por trás pro outro lado.
  function girar(sentido) {
    var f = posicoes.indexOf("frente");
    var e = posicoes.indexOf("esq");
    var d = posicoes.indexOf("dir");
    var frente = cartas[f];
    var lado = sentido > 0 ? "esq" : "dir"; // pra onde a da frente vai
    if (sentido > 0) { posicoes[f] = "esq"; posicoes[d] = "frente"; posicoes[e] = "dir"; }
    else { posicoes[f] = "dir"; posicoes[e] = "frente"; posicoes[d] = "esq"; }
    if (current) close(false);
    frente.classList.remove("vai-esq", "vai-dir");
    void frente.offsetWidth; // reinicia a animação se deslizar de novo logo em seguida
    frente.classList.add("vai-" + lado);
    marcarPilha();
  }

  // Deslizar o dedo na horizontal em qualquer lugar da tela (só no layout empilhado).
  var pilhaQuery = window.matchMedia("(max-width: 860px)");
  var toqueIni = null;
  var hubEl = document.querySelector(".hub");
  hubEl.addEventListener("pointerdown", function (e) {
    toqueIni = (e.pointerType !== "mouse" && pilhaQuery.matches) ? { x: e.clientX, y: e.clientY } : null;
  });
  hubEl.addEventListener("pointerup", function (e) {
    if (!toqueIni) return;
    var dx = e.clientX - toqueIni.x, dy = e.clientY - toqueIni.y;
    toqueIni = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) girar(dx < 0 ? 1 : -1);
  });
  hubEl.addEventListener("pointercancel", function () { toqueIni = null; });

  works.forEach(function (w) {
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

// "Em breve": parede quase pronta — só falta um tijolo na última fileira. O caminhão
// chega até esse buraco, entrega o tijolo, e vai embora (hub.css cuida da animação).
(function () {
  "use strict";
  var soon = document.getElementById("work-soon");
  if (!soon) return;

  // No celular (capas empilhadas feito baralho), essa capa também precisa vir pro
  // topo ao tocar — sem isso ela fica sempre atrás, porque não tem link de história
  // e por isso não entra na lista "works" que já faz isso pras outras duas.
  var itemSoon = soon.closest(".work");
  if (itemSoon) {
    itemSoon.addEventListener("pointerdown", function () {
      window.pilhaZTopo = (window.pilhaZTopo || 10) + 1;
      itemSoon.style.zIndex = window.pilhaZTopo;
    });
  }

  var LARGURA = 9, ALTURA = 3.5, GAP = 1; // tudo em % da capa (tijolo bem menor, mais deles)
  var PASSO_X = LARGURA + GAP, PASSO_Y = ALTURA + GAP;
  var LINHAS_CHEIAS = Math.floor(80 / PASSO_Y); // parede só até 80% da altura, não fecha tudo
  var ultimaLinha = LINHAS_CHEIAS; // a última camada, com só 3 tijolos (não a largura toda)

  for (var linha = 0; linha < LINHAS_CHEIAS; linha++) {
    var offset = (linha % 2 === 0) ? 0 : -(PASSO_X / 2);
    for (var x = offset; x < 100; x += PASSO_X) {
      // prende o tijolo dentro da capa (nada de sobrar risco pra fora, mesmo que a
      // fileira comece deslocada) — em vez de confiar só no overflow:hidden do CSS
      var esquerda = Math.max(0, x);
      var direita = Math.min(100, x + LARGURA);
      var largura = direita - esquerda;
      if (largura <= 0) continue;
      var tijolo = document.createElement("span");
      tijolo.className = "work-soon-tijolo";
      tijolo.style.left = esquerda + "%";
      tijolo.style.bottom = (linha * PASSO_Y) + "%";
      tijolo.style.width = largura + "%";
      tijolo.style.height = ALTURA + "%";
      soon.insertBefore(tijolo, soon.firstChild);
    }
  }

  // última camada: só 3 tijolos, encostados na lateral direita (tudo espelhado) —
  // os 2 da direita já prontos, o da esquerda é o buraco (o caminhão vem de ré pela
  // esquerda pra entregar esse)
  var larguraCamada = LARGURA * 3 + GAP * 2;
  var inicioCamada = 100 - larguraCamada - 2; // quase na borda direita da capa
  var buraco = null;
  for (var i = 0; i < 3; i++) {
    var pos = inicioCamada + i * PASSO_X;
    if (i === 0) { buraco = { left: pos, width: LARGURA }; continue; } // o da esquerda é o buraco
    var tijoloPronto = document.createElement("span");
    tijoloPronto.className = "work-soon-tijolo";
    tijoloPronto.style.left = pos + "%";
    tijoloPronto.style.bottom = (ultimaLinha * PASSO_Y) + "%";
    tijoloPronto.style.width = LARGURA + "%";
    tijoloPronto.style.height = ALTURA + "%";
    soon.insertBefore(tijoloPronto, soon.firstChild);
  }

  // o tijolo que falta: começa escondido (ainda "na carroceria"), desliza pro lugar
  // quando o caminhão chega
  var tijoloFinal = document.createElement("span");
  tijoloFinal.className = "work-soon-tijolo work-soon-tijolo--cai";
  tijoloFinal.style.left = buraco.left + "%";
  tijoloFinal.style.bottom = (ultimaLinha * PASSO_Y) + "%";
  tijoloFinal.style.width = buraco.width + "%";
  tijoloFinal.style.height = ALTURA + "%";
  soon.insertBefore(tijoloFinal, soon.firstChild);

  // o caminhão anda na altura da última fileira (não lá embaixo) e para bem em
  // cima do buraco, vindo de ré pela esquerda (ver .work-soon-caminhao no hub.css)
  var pontoEntrega = buraco.left + buraco.width / 2;
  soon.style.setProperty("--pc-entrega", pontoEntrega + "%");
  soon.style.setProperty("--pc-fileira", (ultimaLinha * PASSO_Y) + "%");

  var entregaEmAndamento = false; // enquanto for true, clicar de novo não faz nada —
  // assim nunca tem um caminhão saindo pra entregar outro tijolo onde já tem um
  soon.addEventListener("click", function () {
    if (entregaEmAndamento) return;
    entregaEmAndamento = true;

    // fecha a sinopse de outra capa se tiver aberta, pra não atrapalhar o toque aqui
    var painel = document.getElementById("synopsis");
    if (painel) painel.classList.remove("is-open");

    soon.classList.remove("em-construcao");
    // espera 2 quadros de tela antes de recolocar a classe — mais confiável que forçar
    // reflow quando tem muitos elementos com delay escalonado cada um (caso do celular)
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        soon.classList.add("em-construcao");
        // depois do caminhão entregar e sair, segura um instante e volta sozinho
        // pro buraco de antes, só aí libera clicar de novo
        setTimeout(function () {
          soon.classList.remove("em-construcao");
          entregaEmAndamento = false;
        }, 2800);
      });
    });
  });
})();
