// Monta o jogo dentro de uma página do site: cria os canvases, liga a entrada e roda o laço.
// O site chama abrir(elemento) ao entrar em #/jogo e fechar() ao sair.

import { criarMundo, atualizar } from './mundo.js';
import { FASES } from './fases.js';
import { carregarAssets } from './assets.js';
import { criarEntrada } from './input.js';
import { criarDesenho, LARG, ALT, ALT_PAD, BOTAO_REINICIAR, BOTAO_SAIR, BOTAO_PULAR_TUTORIAL, BOTOES_PAD } from './desenho.js';

const PASSO = 1000 / 60; // a lógica roda sempre a 60 passos por segundo
const ESPERA_MORTE = 50; // passos até recomeçar depois de cair na água
const ESPERA_FIM = 110; // passos mostrando "saída" antes de ir pra próxima fase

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
    const regioes = () => {
      const r = [BOTAO_REINICIAR, BOTAO_SAIR];
      if (mundo.fase.tutorial) r.push(BOTAO_PULAR_TUTORIAL);
      return toque ? [...r, ...BOTOES_PAD] : r;
    };
    const entrada = criarEntrada({ jogo: cvJogo, pad: cvPad }, regioes, () => {
      if (!toque) {
        toque = true;
        aplicarModo();
        redimensionar();
      }
    });
    const desenho = criarDesenho(A, gJogo, gPad);

    ajuda.textContent = 'Setas ou A e D andam. Espaço pula. E pega e solta a caixa. R reinicia a fase. Enter pula o tutorial.';
    wrap.replaceChildren(cvJogo, cvPad, ajuda);

    function aplicarModo() {
      cvPad.hidden = !toque;
      ajuda.hidden = toque;
    }

    // escala sempre inteira, contada em pixels do aparelho (não do CSS): assim cada pixel
    // do jogo vira um quadrado de N x N pixels reais, em qualquer tamanho de tela
    function redimensionar() {
      const dpr = window.devicePixelRatio || 1;
      // em tela cheia (celular) a página é fixa e o jogo fica centralizado: a altura útil é a tela toda
      const fixa = getComputedStyle(wrap.closest('#view') || document.body).position === 'fixed';
      const topo = fixa ? 0 : wrap.getBoundingClientRect().top;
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

    // `mundo` é usado por regioes() acima só depois do primeiro quadro, então pode ser declarado aqui
    let indice = 0; // 0 = tutorial
    let mundo = criarMundo(FASES[indice]);
    let cam = 0;
    let tick = 0;
    let esperaMorte = 0;
    let acumulado = 0;
    let ultimo = performance.now();

    let esperaFim = 0;
    function irParaFase(i) {
      indice = i;
      mundo = criarMundo(FASES[indice]);
      esperaMorte = 0;
      esperaFim = 0;
      cam = alvoCamera();
    }
    const reiniciar = () => irParaFase(indice);
    const ultima = () => indice === FASES.length - 1;
    function alvoCamera() {
      const j = mundo.jogador;
      const alvo = j.x + j.w / 2 - LARG / 2;
      return Math.max(0, Math.min(mundo.cols * 16 - LARG, alvo));
    }
    cam = alvoCamera();

    function passo() {
      tick++;
      if (entrada.pegarSair()) location.hash = '#/';
      if (entrada.pegarReiniciar()) reiniciar();
      if (entrada.pegarPularTutorial() && mundo.fase.tutorial) irParaFase(indice + 1);
      atualizar(mundo, entrada.ler());
      cam += (alvoCamera() - cam) * 0.15;
      if (mundo.morreu && ++esperaMorte > ESPERA_MORTE) reiniciar();
      if (mundo.venceu && !ultima() && ++esperaFim > ESPERA_FIM) irParaFase(indice + 1);
    }

    function quadro(agora) {
      rafId = requestAnimationFrame(quadro);
      acumulado += Math.min(100, agora - ultimo);
      ultimo = agora;
      while (acumulado >= PASSO) {
        passo();
        acumulado -= PASSO;
      }
      desenho.jogo(mundo, Math.round(cam), tick, {
        reiniciarApertado: entrada.segurando('reiniciar'),
        sairApertado: entrada.segurando('sair'),
        pularTutorialApertado: entrada.segurando('pulartutorial'),
        toque,
        ultima: ultima(),
      });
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
