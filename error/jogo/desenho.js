// Tudo que vai pra tela. Só lê o estado do mundo, nunca muda nada nele.
// Todas as posições são arredondadas pra pixel inteiro: nada fica "entre" dois pixels.

import { T, botaoPressionado } from './mundo.js';

export const LARG = 320;
export const ALT = 180;
const DESLOC_Y = ALT - 11 * T; // o mapa tem 11 linhas (176 px); sobram 4 px em cima
const HORIZONTE = 118;

// Botões. Posições em pixels do jogo; os da direita dependem da largura da tela (larg),
// porque em celular deitado o jogo ganha largura extra pra preencher a tela toda.
// "hit" é a área que reage ao toque (bem maior que o desenho, pra não errar com o dedo).
const BORDA = 4;
const ZONA_BAIXO = 100; // toques abaixo dessa linha valem pros botões de andar/pular/pegar

export function regioes(larg, { toque, tutorial }) {
  const r = [
    { acao: 'sair', x: 3, y: 3, w: 28, h: 14, img: 'botao_sair', rotulo: 'SAIR' },
    { acao: 'reiniciar', x: larg - 64, y: 4, w: 60, h: 14, img: 'botao_reiniciar', rotulo: 'REINICIAR' },
  ];
  if (tutorial) r.push({ acao: 'pulartutorial', x: 3, y: 19, w: 92, h: 14, img: 'botao_pular_tutorial', rotulo: 'PULAR TUTORIAL' });
  for (const g of r) g.hit = { x0: g.x - BORDA, x1: g.x + g.w + BORDA, y0: g.y - BORDA, y1: g.y + g.h + BORDA };
  if (toque) {
    const y = ALT - 27;
    const baixo = [
      { acao: 'esq', x: 4, y, w: 28, h: 24, img: 'botao_28', seta: 'seta_esq', hit: { x0: -1e4, x1: 36, y0: ZONA_BAIXO, y1: 1e4 } },
      { acao: 'dir', x: 36, y, w: 28, h: 24, img: 'botao_28', seta: 'seta_dir', hit: { x0: 36, x1: 80, y0: ZONA_BAIXO, y1: 1e4 } },
      { acao: 'pegar', x: larg - 80, y, w: 36, h: 24, img: 'botao_36', rotulo: 'PEGAR', hit: { x0: larg - 84, x1: larg - 42, y0: ZONA_BAIXO, y1: 1e4 } },
      { acao: 'pular', x: larg - 40, y, w: 36, h: 24, img: 'botao_36', rotulo: 'PULAR', hit: { x0: larg - 42, x1: 1e4, y0: ZONA_BAIXO, y1: 1e4 } },
    ];
    r.push(...baixo);
  }
  return r;
}

// "aleatório" que sempre dá o mesmo resultado pra mesma célula: o chão não muda de um
// quadro pro outro, mas também não repete num ritmo mecânico
function sorteio(c, r, n) {
  let h = (c * 374761393 + r * 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return Math.abs(h ^ (h >>> 16)) % n;
}

export function criarDesenho(A, jogoCtx) {
  let larg = LARG; // largura atual da tela do jogo, em pixels do jogo
  const { imgs, cores, texto, largura } = A;
  const img = (g, nome, x, y) => g.drawImage(imgs[nome], Math.round(x), Math.round(y));
  const imgEsp = (g, nome, x, y) => {
    // espelhada na horizontal
    const i = imgs[nome];
    g.save();
    g.translate(Math.round(x) + i.width, Math.round(y));
    g.scale(-1, 1);
    g.drawImage(i, 0, 0);
    g.restore();
  };
  const ret = (g, letra, x, y, w, h) => {
    g.fillStyle = cores[letra];
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };

  function fundo(g, m, cam, tick) {
    const f = m.fase.fundo;
    ret(g, 'S', 0, 0, larg, ALT);
    for (const n of f.nuvens) {
      const x = n.x - cam * 0.12;
      if (x > -50 && x < larg) img(g, 'fundo_nuvem_' + n.v, x, n.y);
    }
    for (const p of f.pao) {
      const x = p.x - cam * 0.2;
      if (x > -100 && x < larg) img(g, 'fundo_pao_acucar', x, HORIZONTE - 44 + 4);
    }
    // mar
    ret(g, 'T', 0, HORIZONTE, larg, ALT - HORIZONTE);
    for (let i = 0; i < 26; i++) {
      const bx = (i * 47 + sorteio(i, 3, 23) * 3) % 360;
      const by = HORIZONTE + 4 + ((i * 11 + sorteio(i, 9, 7)) % 24);
      const x = ((bx - cam * 0.3 + tick * 0.0) % 360 + 360) % 360 - 20;
      ret(g, 't', x, by, 3 + (i % 3), 1);
    }
    f.arcos.forEach((ax, i) => {
      const x = ax - cam * 0.4;
      if (x < -140 || x > larg) return;
      img(g, 'fundo_arcos_lapa', x, 148 - 44);
      if (i === 1) {
        // o bondinho vai e volta em cima dos arcos, bem devagar
        const curso = 136 - 32;
        const t = (tick * 0.25) % (curso * 2);
        const andou = t < curso ? t : curso * 2 - t;
        const bx = x + andou;
        if (t < curso) img(g, 'fundo_bonde', bx, 148 - 44 - 16);
        else imgEsp(g, 'fundo_bonde', bx, 148 - 44 - 16);
      }
    });
    for (const p of f.palmeiras) {
      const x = p.x - cam;
      const i = imgs['fundo_palmeira_' + p.v];
      if (x > -30 && x < larg) img(g, 'fundo_palmeira_' + p.v, x, 4 + 9 * T - i.height);
    }
  }

  function celulas(g, m, cam, tick) {
    const c0 = Math.max(0, Math.floor(cam / T));
    const c1 = Math.min(m.cols - 1, Math.floor((cam + larg - 1) / T));
    for (let r = 0; r < m.rows; r++) {
      for (let c = c0; c <= c1; c++) {
        const ch = m.grade[r][c];
        const x = c * T - cam;
        const y = r * T + DESLOC_Y;
        const acima = r > 0 ? m.grade[r - 1][c] : '.';
        if (ch === 'c') {
          if (acima !== 'c') img(g, 'chao_topo_' + 'ab'[sorteio(c, r, 2)], x, y);
          else img(g, 'chao_miolo_' + 'abc'[sorteio(c, r, 3)], x, y);
        } else if (ch === 'm') img(g, 'muro_' + 'ab'[sorteio(c, r, 2)], x, y);
        else if (ch === '~') {
          if (acima !== '~') img(g, 'agua_topo_' + (1 + (((tick >> 5) + c) & 1)), x, y);
          else img(g, 'agua_miolo', x, y);
        } else if (ch === 'D' && acima !== 'D') {
          if (!m.portaAberta) img(g, 'porta_fechada', x, y);
          else img(g, 'porta_aberta', x, y);
        } else if (ch === 'E' && acima !== 'E') img(g, 'saida', x, y);
      }
    }
    // botão (num laço separado: ele é desenhado em cima da calçada)
    const apertado = botaoPressionado(m);
    for (let r = 0; r < m.rows; r++)
      for (let c = c0; c <= c1; c++)
        if (m.grade[r][c] === 'u') img(g, apertado ? 'botao_pressionado' : 'botao_solto', c * T - cam, r * T + DESLOC_Y);
  }

  function personagem(g, m, cam) {
    const j = m.jogador;
    let nome = 'personagem_parada';
    if (j.carregando) nome = 'personagem_carregar';
    else if (!j.noChao) nome = j.vy < 0 ? 'personagem_pular' : 'personagem_cair';
    else if (j.empurrando) nome = 'personagem_empurrar_' + (1 + ((j.animT >> 3) & 1));
    else if (j.animT > 0) nome = 'personagem_andar_' + (1 + ((j.animT >> 3) & 3));
    const i = imgs[nome];
    const x = j.x + j.w / 2 - i.width / 2 - cam;
    const y = j.y + j.h - i.height + DESLOC_Y;
    if (j.dir < 0) imgEsp(g, nome, x, y);
    else img(g, nome, x, y);
  }

  function botaoDesenhado(g, b, apertado, rotulo, setaNome) {
    const dy = apertado ? 2 : 0;
    img(g, apertado ? b.img + '_apertado' : b.img, b.x, b.y + (b.img === 'botao_reiniciar' ? 0 : 0));
    if (rotulo) texto(g, rotulo, b.x + Math.floor((b.w - largura(rotulo)) / 2), b.y + Math.floor((b.h - 11) / 2) - 1 + dy, 'K');
    if (setaNome) {
      const s = imgs[setaNome];
      img(g, setaNome, b.x + Math.floor((b.w - s.width) / 2), b.y + Math.floor((b.h - s.height) / 2) - 1 + dy);
    }
  }

  function painel(g, linhas, topo) {
    const w = Math.max(...linhas.map(largura)) + 16;
    const h = linhas.length * 13 + 10;
    const x = Math.floor((larg - w) / 2);
    const y = topo !== undefined ? topo : Math.floor((ALT - h) / 2) - 10;
    ret(g, 'K', x, y, w, h);
    ret(g, 'W', x + 1, y + 1, w - 2, h - 2);
    linhas.forEach((l, i) => texto(g, l, x + Math.floor((w - largura(l)) / 2), y + 6 + i * 13, 'K'));
  }

  // dica do tutorial: aparece conforme a personagem passa pela zona (colunas de/ate da fase)
  function dica(g, m, toque) {
    const col = (m.jogador.x + m.jogador.w / 2) / T;
    const z = m.fase.dicas.find((d) => col >= d.de && col < d.ate);
    if (!z) return;
    painel(g, toque ? z.toque : z.teclado, 40);
  }

  return {
    definirLargura(w) {
      larg = w;
    },
    jogo(m, cam, tick, estado) {
      // estado: { segurando(acao), toque, ultima }
      const g = jogoCtx;
      fundo(g, m, cam, tick);
      celulas(g, m, cam, tick);
      for (const b of m.caixas) img(g, 'caixa_' + 'abc'[b.variante], b.x - cam, b.y + DESLOC_Y);
      personagem(g, m, cam);

      texto(g, m.fase.nome.toUpperCase(), 36, 5, 'K');
      if (m.fase.tutorial) dica(g, m, estado.toque);
      for (const b of regioes(larg, { toque: estado.toque, tutorial: m.fase.tutorial })) {
        botaoDesenhado(g, b, estado.segurando(b.acao), b.rotulo, b.seta);
      }

      if (m.aviso.ticks > 0) {
        const w = largura(m.aviso.texto) + 8;
        ret(g, 'K', Math.floor((larg - w) / 2), 26, w, 15);
        texto(g, m.aviso.texto, Math.floor((larg - w) / 2) + 4, 28, 'W');
      }
      if (m.morreu) painel(g, ['CAIU NA ÁGUA', 'VOLTANDO AO INÍCIO']);
      if (m.venceu) {
        if (estado.ultima) painel(g, ['SAÍDA!', 'FIM DO JOGO', 'R JOGA ESTA FASE DE NOVO']);
        else painel(g, ['SAÍDA!', 'PRÓXIMA FASE...']);
      }
    },
  };
}
