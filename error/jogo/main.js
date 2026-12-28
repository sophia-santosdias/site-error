// Monta o jogo dentro de uma página do site: cria os canvases, liga a entrada e roda o laço.
// O site chama abrir(elemento) ao entrar em #/jogo e fechar() ao sair.

import { criarMundo, atualizar, T } from './mundo.js';
import { FASES } from './fases.js';
import { carregarAssets } from './assets.js';
import { criarEntrada } from './input.js';
import { criarDesenho, regioes as regioesDeToque, LARG, ALT } from './desenho.js';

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
    const gJogo = cvJogo.getContext('2d', { alpha: false });
    gJogo.imageSmoothingEnabled = false;

    // em aparelho de toque os botões aparecem desenhados em cima do jogo (na faixa de chão,
    // embaixo), e o toque vale na tela toda
    let toque = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
    let larg = LARG;
    let alt = ALT;
    const entrada = criarEntrada(cvJogo, wrap, () => regioesDeToque(larg, alt, { toque, tutorial: !!mundo.fase.tutorial }), () => {
      toque = true;
    });
    const desenho = criarDesenho(A, gJogo);

    ajuda.textContent = 'Setas ou A e D andam. Espaço pula. E pega e solta a caixa. R reinicia a fase. Enter pula o tutorial.';
    wrap.replaceChildren(cvJogo, ajuda);

    // escala sempre inteira, contada em pixels do aparelho (não do CSS): cada pixel do jogo vira
    // um quadrado de N x N pixels reais. Escolhida a escala, a tela do jogo ganha a largura e a
    // altura que sobrarem, pra preencher o espaço disponível sem faixa preta.
    function redimensionar() {
      const dpr = window.devicePixelRatio || 1;
      const fixa = getComputedStyle(wrap.closest('#view') || document.body).position === 'fixed';
      ajuda.hidden = toque || fixa;
      const topo = fixa ? 0 : Math.max(wrap.getBoundingClientRect().top, 0);
      const dispL = (fixa ? window.innerWidth : wrap.clientWidth) * dpr;
      const dispA = (fixa ? window.innerHeight : window.innerHeight - topo - (ajuda.hidden ? 0 : 56) - 8) * dpr;
      const s = Math.max(1, Math.floor(Math.min(dispL / LARG, dispA / ALT)));
      const novaLarg = Math.max(LARG, Math.min(1000, Math.floor(dispL / s)));
      const novaAlt = Math.max(ALT, Math.min(11 * T + 2 * T, Math.floor(dispA / s)));
      if (cvJogo.width !== novaLarg || cvJogo.height !== novaAlt) {
        larg = novaLarg;
        alt = novaAlt;
        cvJogo.width = larg; // mudar o tamanho limpa o canvas e zera a opção de suavização
        cvJogo.height = alt;
        gJogo.imageSmoothingEnabled = false;
        desenho.definirTamanho(larg, alt);
      }
      cvJogo.style.width = (larg * s) / dpr + 'px';
      cvJogo.style.height = (alt * s) / dpr + 'px';
    }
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
      const alvo = j.x + j.w / 2 - larg / 2;
      return Math.max(0, Math.min(mundo.cols * T - larg, alvo));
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
        segurando: entrada.segurando,
        toque,
        ultima: ultima(),
      });
    }
    rafId = requestAnimationFrame(quadro);

    return () => {
      entrada.fechar();
      window.removeEventListener('resize', redimensionar);
      window.removeEventListener('orientationchange', redimensionar);
    };
  }
}
