// Entrada: teclado + toque. Cada dedo é seguido pelo seu pointerId, então dá pra segurar
// "direita" e apertar "pular" ao mesmo tempo (multitoque).
//
// Os botões de toque são retângulos em coordenadas do jogo (320 largura). Cada região diz
// qual ação dispara (veja regioes() em desenho.js).

const TECLAS = {
  ArrowLeft: 'esq', KeyA: 'esq',
  ArrowRight: 'dir', KeyD: 'dir',
  ArrowUp: 'pular', KeyW: 'pular', Space: 'pular',
  KeyE: 'pegar',
  KeyR: 'reiniciar',
  Enter: 'pulartutorial',
  Escape: 'pulartutorial',
};

export function criarEntrada(canvas, alvo, regioes, aoTocar) {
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

  // as coordenadas são do canvas (pixels do jogo), mas o toque vale em qualquer ponto de "alvo"
  // (a tela toda); por isso x e y podem cair fora de 0..largura.
  function achar(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * canvas.width;
    const y = ((e.clientY - r.top) / r.height) * canvas.height;
    for (const g of regioes()) {
      const h = g.hit;
      if (x >= h.x0 && x < h.x1 && y >= h.y0 && y < h.y1) return g.acao;
    }
    return null;
  }

  const aoApertar = (e) => {
    if (e.pointerType !== 'mouse') aoTocar();
    const acao = achar(e);
    if (!acao) return;
    e.preventDefault();
    try { alvo.setPointerCapture(e.pointerId); } catch (_) { /* sem captura, tudo bem */ }
    dedos.set(e.pointerId, acao);
    marcarApertou(acao);
  };
  const aoMover = (e) => {
    if (!dedos.has(e.pointerId)) return;
    // dedo que desliza de um botão pra outro troca de ação
    const acao = achar(e);
    const antes = dedos.get(e.pointerId);
    if (acao && acao !== antes) {
      dedos.set(e.pointerId, acao);
      marcarApertou(acao);
    } else if (!acao) dedos.delete(e.pointerId);
  };
  const aoSoltar = (e) => dedos.delete(e.pointerId);
  const semMenu = (e) => e.preventDefault();
  const ouvintes = [
    [alvo, 'pointerdown', aoApertar], [alvo, 'pointermove', aoMover], [alvo, 'pointerup', aoSoltar],
    [alvo, 'pointercancel', aoSoltar], [alvo, 'lostpointercapture', aoSoltar], [alvo, 'contextmenu', semMenu],
  ];
  for (const [el, tipo, fn] of ouvintes) el.addEventListener(tipo, fn);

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
