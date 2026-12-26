// Monta o jogo dentro de uma página do site: cria os canvases, liga a entrada e roda o laço.
// O site chama abrir(elemento) ao entrar em #/jogo e fechar() ao sair.

import { criarMundo, atualizar } from './mundo.js';
import { fase1 } from './fase1.js';
import { carregarAssets } from './assets.js';
import { criarEntrada } from './input.js';
import { criarDesenho, LARG, ALT, ALT_PAD, BOTAO_REINICIAR, BOTOES_PAD } from './desenho.js';

const PASSO = 1000 / 60; // a lógica roda sempre a 60 passos por segundo
const ESPERA_MORTE = 50; // passos até recomeçar depois de cair na água

export function abrir(container) {
  let fechado = false;
  let rafId = 0;
  let parar = () => {};

  const wrap = document.createElement('div');
  wrap.className = 'jogo-wrap';
  const msg = document.createElement('p');
  msg.className = 'jogo-ajuda';
  msg.textContent = 'Carregando…';
  wrap.append(msg);
  container.replaceChildren(wrap);

  carregarAssets().then(
    (A) => {
      if (fechado) return;
      parar = iniciar(A, wrap, msg);
    },
    (erro) => {
      msg.textContent = 'O jogo não carregou. ' + erro.message;
    },
  );

  return {
    fechar() {
      fechado = true;
      cancelAnimationFrame(rafId);
      parar();
    },
  };

  function iniciar(A, wrap, ajuda) {
    const cvJogo = document.createElement('canvas');
    cvJogo.width = LARG;
    cvJogo.height = ALT;
    cvJogo.className = 'jogo-tela';
    cvJogo.setAttribute('role', 'img');
    cvJogo.setAttribute('aria-label', 'Jogo de puzzle: empurre e carregue caixas até a saída.');
    const cvPad = document.createElement('canvas');
    cvPad.width = LARG;
    cvPad.height = ALT_PAD;
    cvPad.className = 'jogo-tela jogo-pad';
    cvPad.setAttribute('aria-label', 'Botões de toque');
    const gJogo = cvJogo.getContext('2d', { alpha: false });
    const gPad = cvPad.getContext('2d', { alpha: false });
    gJogo.imageSmoothingEnabled = false;
    gPad.imageSmoothingEnabled = false;

    let toque = window.matchMedia('(pointer: coarse)').matches;
    const regioes = () => (toque ? [BOTAO_REINICIAR, ...BOTOES_PAD] : [BOTAO_REINICIAR]);
    const entrada = criarEntrada({ jogo: cvJogo, pad: cvPad }, regioes, () => {
      if (!toque) {
        toque = true;
        aplicarModo();
        redimensionar();
      }
    });
    const desenho = criarDesenho(A, gJogo, gPad);

    ajuda.textContent = 'Setas ou A e D andam. Espaço pula. E pega e solta a caixa. R reinicia a fase.';
    wrap.replaceChildren(cvJogo, cvPad, ajuda);

    function aplicarModo() {
      cvPad.hidden = !toque;
      ajuda.hidden = toque;
    }

    // escala sempre inteira, contada em pixels do aparelho (não do CSS): assim cada pixel
    // do jogo vira um quadrado de N x N pixels reais, em qualquer tamanho de tela
    function redimensionar() {
      const dpr = window.devicePixelRatio || 1;
      const topo = wrap.getBoundingClientRect().top;
      const disponivelL = wrap.clientWidth * dpr;
      const reservaAjuda = toque ? 0 : 56;
      const disponivelA = (window.innerHeight - Math.max(topo, 0) - reservaAjuda - 8) * dpr;
      const altTotal = ALT + (toque ? ALT_PAD : 0);
      const s = Math.max(1, Math.floor(Math.min(disponivelL / LARG, disponivelA / altTotal)));
      const css = (v) => (v * s) / dpr + 'px';
      for (const [cv, h] of [[cvJogo, ALT], [cvPad, ALT_PAD]]) {
        cv.style.width = css(LARG);
        cv.style.height = css(h);
      }
    }
    aplicarModo();
    redimensionar();
    window.addEventListener('resize', redimensionar);
    window.addEventListener('orientationchange', redimensionar);

    let mundo = criarMundo(fase1);
    let cam = 0;
    let tick = 0;
    let esperaMorte = 0;
    let acumulado = 0;
    let ultimo = performance.now();

    function reiniciar() {
      mundo = criarMundo(fase1);
      esperaMorte = 0;
      cam = alvoCamera();
    }
    function alvoCamera() {
      const j = mundo.jogador;
      const alvo = j.x + j.w / 2 - LARG / 2;
      return Math.max(0, Math.min(mundo.cols * 16 - LARG, alvo));
    }
    cam = alvoCamera();

    function passo() {
      tick++;
      if (entrada.pegarReiniciar()) reiniciar();
      atualizar(mundo, entrada.ler());
      cam += (alvoCamera() - cam) * 0.15;
      if (mundo.morreu && ++esperaMorte > ESPERA_MORTE) reiniciar();
    }

    function quadro(agora) {
      rafId = requestAnimationFrame(quadro);
      acumulado += Math.min(100, agora - ultimo);
      ultimo = agora;
      while (acumulado >= PASSO) {
        passo();
        acumulado -= PASSO;
      }
      desenho.jogo(mundo, Math.round(cam), tick, { reiniciarApertado: entrada.segurando('reiniciar') });
      if (toque) desenho.pad(entrada);
    }
    rafId = requestAnimationFrame(quadro);

    return () => {
      entrada.fechar();
      window.removeEventListener('resize', redimensionar);
      window.removeEventListener('orientationchange', redimensionar);
    };
  }
}
