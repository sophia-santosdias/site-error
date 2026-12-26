// Entrada: teclado + toque. Cada dedo é seguido pelo seu pointerId, então dá pra segurar
// "direita" e apertar "pular" ao mesmo tempo (multitoque).
//
// Os botões de toque são retângulos em coordenadas do jogo (320 largura). Cada região diz
// em qual canvas está ("jogo" ou "pad") e qual ação dispara.

const TECLAS = {
  ArrowLeft: 'esq', KeyA: 'esq',
  ArrowRight: 'dir', KeyD: 'dir',
  ArrowUp: 'pular', KeyW: 'pular', Space: 'pular',
  KeyE: 'pegar',
  KeyR: 'reiniciar',
  Enter: 'pulartutorial',
  Escape: 'pulartutorial',
};

export function criarEntrada(canvases, regioes, aoTocar) {
  const teclas = new Set(); // ações seguradas pelo teclado
  const dedos = new Map(); // pointerId -> ação
  const apertou = { pular: false, pegar: false, reiniciar: false, pulartutorial: false, sair: false };

  function ativa(acao) {
    if (teclas.has(acao)) return true;
    for (const a of dedos.values()) if (a === acao) return true;
    return false;
  }

  function marcarApertou(acao) {
    if (acao in apertou) apertou[acao] = true;
  }

  function onKeyDown(e) {
    if (e.target && e.target.matches && e.target.matches('input, textarea, select')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Enter em link ou botão focado continua funcionando como sempre
    if (e.code === 'Enter' && e.target && e.target.closest && e.target.closest('a, button')) return;
    const acao = TECLAS[e.code];
    if (!acao) return;
    e.preventDefault();
    if (e.repeat) return;
    teclas.add(acao);
    marcarApertou(acao);
  }
  function onKeyUp(e) {
    const acao = TECLAS[e.code];
    if (acao) teclas.delete(acao);
  }
  function soltarTudo() {
    teclas.clear();
    dedos.clear();
  }

  function achar(nome, e) {
    const cv = canvases[nome];
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * cv.width;
    const y = ((e.clientY - r.top) / r.height) * cv.height;
    const MARGEM = 4; // a área de toque é um pouco maior que o desenho
    for (const g of regioes()) {
      if (g.canvas !== nome) continue;
      if (x >= g.x - MARGEM && x < g.x + g.w + MARGEM && y >= g.y - MARGEM && y < g.y + g.h + MARGEM) return g.acao;
    }
    return null;
  }

  const ouvintes = [];
  for (const nome of Object.keys(canvases)) {
    const cv = canvases[nome];
    const aoApertar = (e) => {
      if (e.pointerType !== 'mouse') aoTocar();
      const acao = achar(nome, e);
      if (!acao) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* sem captura, tudo bem */ }
      dedos.set(e.pointerId, acao);
      marcarApertou(acao);
    };
    const aoMover = (e) => {
      if (!dedos.has(e.pointerId)) return;
      // dedo que desliza de um botão pra outro troca de ação
      const acao = achar(nome, e);
      const antes = dedos.get(e.pointerId);
      if (acao && acao !== antes) {
        dedos.set(e.pointerId, acao);
        marcarApertou(acao);
      } else if (!acao) dedos.delete(e.pointerId);
    };
    const aoSoltar = (e) => dedos.delete(e.pointerId);
    cv.addEventListener('pointerdown', aoApertar);
    cv.addEventListener('pointermove', aoMover);
    cv.addEventListener('pointerup', aoSoltar);
    cv.addEventListener('pointercancel', aoSoltar);
    cv.addEventListener('lostpointercapture', aoSoltar);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    ouvintes.push([cv, 'pointerdown', aoApertar], [cv, 'pointermove', aoMover], [cv, 'pointerup', aoSoltar], [cv, 'pointercancel', aoSoltar], [cv, 'lostpointercapture', aoSoltar]);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', soltarTudo);

  return {
    // chamado uma vez por tick; os "apertou" valem só pro primeiro tick depois do toque
    ler() {
      const e = {
        esq: ativa('esq'),
        dir: ativa('dir'),
        pular: ativa('pular'),
        pularApertou: apertou.pular,
        pegarApertou: apertou.pegar,
      };
      apertou.pular = false;
      apertou.pegar = false;
      return e;
    },
    pegarReiniciar() {
      const r = apertou.reiniciar;
      apertou.reiniciar = false;
      return r;
    },
    pegarSair() {
      const r = apertou.sair;
      apertou.sair = false;
      return r;
    },
    pegarPularTutorial() {
      const r = apertou.pulartutorial;
      apertou.pulartutorial = false;
      return r;
    },
    segurando: ativa,
    fechar() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', soltarTudo);
      for (const [cv, tipo, fn] of ouvintes) cv.removeEventListener(tipo, fn);
    },
  };
}
