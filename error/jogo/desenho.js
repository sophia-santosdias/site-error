// Tudo que vai pra tela. Só lê o estado do mundo, nunca muda nada nele.
// Todas as posições são arredondadas pra pixel inteiro: nada fica "entre" dois pixels.
//
// Os números de layout abaixo foram pensados em "pixels de 16 px de bloco" e são multiplicados
// por E (= T / 16), então mudar o tamanho do bloco em mundo.js muda o tamanho de tudo junto.
// A tela do jogo se ajusta ao espaço disponível: a largura e a altura (larg, alt) variam, o
// mapa fica encostado embaixo e, se a tela for baixa, o que sobra do céu em cima é cortado.

import { T, botaoPressionado, botaoApertado } from './mundo.js';

const E = T / 16;
export const LARG = 240 * E; // tamanho mínimo da tela, em pixels do jogo
export const ALT = 135 * E;

// Botões. "hit" é a área que reage ao toque (bem maior que o desenho, pra não errar com o
// dedo); os de baixo valem na metade de baixo da tela, em qualquer ponto.
export function regioes(larg, alt, { toque, tutorial }) {
  const r = [
    { acao: 'sair', x: 3 * E, y: 3 * E, w: 28 * E, h: 14 * E, img: 'botao_sair', rotulo: 'SAIR' },
    { acao: 'reiniciar', x: larg - 64 * E, y: 4 * E, w: 60 * E, h: 14 * E, img: 'botao_reiniciar', rotulo: 'REINICIAR' },
  ];
  if (tutorial) r.push({ acao: 'pulartutorial', x: 3 * E, y: 19 * E, w: 92 * E, h: 14 * E, img: 'botao_pular_tutorial', rotulo: 'PULAR TUTORIAL' });
  for (const g of r) g.hit = { x0: g.x - 4 * E, x1: g.x + g.w + 4 * E, y0: g.y - 4 * E, y1: g.y + g.h + 4 * E };
  if (toque) {
    const y = alt - 27 * E;
    const h = 24 * E;
    const topo = alt * 0.55;
    r.push(
      { acao: 'esq', x: 4 * E, y, w: 28 * E, h, img: 'botao_28', seta: 'seta_esq', hit: { x0: -1e5, x1: 36 * E, y0: topo, y1: 1e5 } },
      { acao: 'dir', x: 36 * E, y, w: 28 * E, h, img: 'botao_28', seta: 'seta_dir', hit: { x0: 36 * E, x1: 80 * E, y0: topo, y1: 1e5 } },
      { acao: 'pegar', x: larg - 80 * E, y, w: 36 * E, h, img: 'botao_36', rotulo: 'PEGAR', hit: { x0: larg - 84 * E, x1: larg - 42 * E, y0: topo, y1: 1e5 } },
      { acao: 'pular', x: larg - 40 * E, y, w: 36 * E, h, img: 'botao_36', rotulo: 'PULAR', hit: { x0: larg - 42 * E, x1: 1e5, y0: topo, y1: 1e5 } },
    );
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
  let larg = LARG; // tamanho atual da tela do jogo, em pixels do jogo
  let alt = ALT;
  const { imgs, cores, texto, largura } = A;
  const AT = A.altura; // altura de uma linha de texto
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

  // o mapa (11 linhas) fica encostado embaixo da tela
  const deslocY = () => alt - 11 * T;
  const chaoY = () => deslocY() + 9 * T; // topo do chão

  function fundo(g, m, cam, tick) {
    const f = m.fase.fundo;
    const chao = chaoY();
    const horizonte = chao - 30 * E;
    ret(g, 'S', 0, 0, larg, alt);
    for (const n of f.nuvens) {
      const x = n.x * E - cam * 0.12;
      if (x > -50 * E && x < larg) img(g, 'fundo_nuvem_' + n.v, x, n.y * E);
    }
    for (const p of f.pao) {
      const x = p.x * E - cam * 0.2;
      if (x > -100 * E && x < larg) img(g, 'fundo_pao_acucar', x, horizonte - 40 * E);
    }
    // mar
    ret(g, 'T', 0, horizonte, larg, alt - horizonte);
    const volta = 360 * E;
    for (let i = 0; i < 26; i++) {
      const bx = (i * 47 + sorteio(i, 3, 23) * 3) * E;
      const by = horizonte + (4 + ((i * 11 + sorteio(i, 9, 7)) % 24)) * E;
      const x = (((bx - cam * 0.3) % volta) + volta) % volta - 20 * E;
      ret(g, 't', x, by, (3 + (i % 3)) * E, E);
    }
    for (const b of f.barcos || []) {
      const i = imgs.fundo_barco;
      const x = b.x * E - cam * 0.3 + Math.sin(tick / 150 + b.x) * 8 * E;
      if (x > -30 * E && x < larg) img(g, 'fundo_barco', x, horizonte + 8 * E - i.height + Math.sin(tick / 40 + b.x) * E);
    }
    for (const gv of f.gaivotas || []) {
      const volta2 = larg + 80 * E;
      const x = ((((gv.x * E + tick * 0.3 * E - cam * 0.15) % volta2) + volta2) % volta2) - 40 * E;
      img(g, 'fundo_gaivota_' + (1 + (((tick >> 4) + gv.x) & 1)), x, gv.y * E + Math.sin(tick / 30 + gv.x) * 2 * E);
    }
    f.arcos.forEach((ax, i) => {
      const x = ax * E - cam * 0.4;
      if (x < -140 * E || x > larg) return;
      img(g, 'fundo_casario_lapa', x, chao - 44 * E);
      img(g, 'fundo_arcos_lapa', x, chao - 44 * E);
      if (i === 1) {
        // o bondinho vai e volta em cima dos arcos, bem devagar
        const curso = (136 - 32) * E;
        const t = (tick * 0.25 * E) % (curso * 2);
        const bx = x + (t < curso ? t : curso * 2 - t);
        if (t < curso) img(g, 'fundo_bonde', bx, chao - 60 * E);
        else imgEsp(g, 'fundo_bonde', bx, chao - 60 * E);
      }
    });
    for (const p of f.palmeiras) {
      const x = p.x * E - cam;
      const i = imgs['fundo_palmeira_' + p.v];
      if (x > -30 * E && x < larg) img(g, 'fundo_palmeira_' + p.v, x, chao - i.height);
    }
  }

  function celulas(g, m, cam, tick) {
    const c0 = Math.max(0, Math.floor(cam / T));
    const c1 = Math.min(m.cols - 1, Math.floor((cam + larg - 1) / T));
    const dy = deslocY();
    for (let r = 0; r < m.rows; r++) {
      for (let c = c0; c <= c1; c++) {
        const ch = m.grade[r][c];
        const x = c * T - cam;
        const y = r * T + dy;
        const acima = r > 0 ? m.grade[r - 1][c] : '.';
        if (ch === 'c') {
          if (acima !== 'c') img(g, 'chao_topo_' + 'ab'[sorteio(c, r, 2)], x, y);
          else img(g, 'chao_miolo_' + 'abc'[sorteio(c, r, 3)], x, y);
        } else if (ch === 'm') img(g, 'muro_' + 'ab'[sorteio(c, r, 2)], x, y);
        else if (ch === '~') {
          if (acima !== '~') img(g, 'agua_topo_' + (1 + (((tick >> 5) + c) & 1)), x, y);
          else img(g, 'agua_miolo', x, y);
        } else if (ch === 'D' && acima !== 'D') {
          if (!(m.portaAberta || m.portaTemp)) img(g, 'porta_fechada', x, y);
          else img(g, 'porta_aberta', x, y);
        } else if (ch === 'E' && acima !== 'E') img(g, 'saida', x, y);
      }
    }
    // detalhes de cenário em cima do chão (colunas indicadas na fase)
    for (const d of m.fase.deco || []) {
      if (d.c < c0 - 1 || d.c > c1 + 1) continue;
      let rChao = d.r ?? 0; // d.r: linha do piso (para detalhes em cima de um andar de pedra)
      if (d.r === undefined) while (rChao < m.rows && m.grade[rChao][d.c] !== 'c') rChao++;
      if (rChao >= m.rows) continue;
      const i = imgs['deco_' + d.v];
      img(g, 'deco_' + d.v, d.c * T - cam + (d.dx || 0) * E, rChao * T + dy - i.height);
    }
    // botão (num laço separado: ele é desenhado em cima da calçada)
    const apertado = botaoPressionado(m);
    for (let r = 0; r < m.rows; r++)
      for (let c = c0; c <= c1; c++)
        if (m.grade[r][c] === 'u') img(g, apertado ? 'botao_pressionado' : 'botao_solto', c * T - cam, r * T + dy);
        else if (m.grade[r][c] === 'U') img(g, botaoApertado(m, c, r, false) ? 'botao_peso_pressionado' : 'botao_peso_solto', c * T - cam, r * T + dy);
  }

  function personagem(g, m, cam) {
    const j = m.jogador;
    let nome = 'personagem_parada';
    if (j.carregando) nome = 'personagem_carregar';
    else if (!j.noChao) nome = j.vy < 0 ? 'personagem_pular' : 'personagem_cair';
    else if (j.empurrando) nome = 'personagem_empurrar_' + (1 + ((j.animT >> 3) & 1));
    else if (j.animT > 0) nome = 'personagem_andar_' + (1 + ((j.animT >> 3) & 3));
    const i = imgs[nome];
    // pés alinhados com a base da área de colisão, centralizada na largura do desenho
    const x = j.x + j.w / 2 - i.width / 2 - cam;
    const y = j.y + j.h - i.height + deslocY();
    if (j.dir < 0) imgEsp(g, nome, x, y);
    else img(g, nome, x, y);
  }

  function botaoDesenhado(g, b, apertado, rotulo, setaNome) {
    const dy = apertado ? 2 * E : 0;
    img(g, apertado ? b.img + '_apertado' : b.img, b.x, b.y);
    if (rotulo) texto(g, rotulo, b.x + Math.floor((b.w - largura(rotulo)) / 2), b.y + Math.floor((b.h - AT) / 2) - E + dy, 'K');
    if (setaNome) {
      const s = imgs[setaNome];
      img(g, setaNome, b.x + Math.floor((b.w - s.width) / 2), b.y + Math.floor((b.h - s.height) / 2) - E + dy);
    }
  }

  function painel(g, linhas, topo) {
    const LH = AT + 2 * E; // altura de cada linha, com respiro
    const w = Math.max(...linhas.map(largura)) + 16 * E;
    const h = linhas.length * LH + 10 * E;
    const x = Math.floor((larg - w) / 2);
    const y = topo !== undefined ? topo : Math.floor((alt - h) / 2) - 10 * E;
    ret(g, 'K', x, y, w, h);
    ret(g, 'W', x + E, y + E, w - 2 * E, h - 2 * E);
    linhas.forEach((l, i) => texto(g, l, x + Math.floor((w - largura(l)) / 2), y + 6 * E + i * LH, 'K'));
  }

  // dica do tutorial: aparece conforme a personagem passa pela zona (colunas de/ate da fase)
  function dica(g, m, toque) {
    const col = (m.jogador.x + m.jogador.w / 2) / T;
    const z = m.fase.dicas.find((d) => col >= d.de && col < d.ate);
    if (!z) return;
    painel(g, toque ? z.toque : z.teclado, 40 * E);
  }

  return {
    definirTamanho(w, h) {
      larg = w;
      alt = h;
    },
    jogo(m, cam, tick, estado) {
      // estado: { segurando(acao), toque, ultima }
      const g = jogoCtx;
      fundo(g, m, cam, tick);
      celulas(g, m, cam, tick);
      for (const b of m.caixas) img(g, 'caixa_' + 'abc'[b.variante], b.x - cam, b.y + deslocY());
      personagem(g, m, cam);

      texto(g, m.fase.nome.toUpperCase(), 36 * E, 5 * E, 'K');
      if (m.fase.tutorial) dica(g, m, estado.toque);
      for (const b of regioes(larg, alt, { toque: estado.toque, tutorial: m.fase.tutorial })) {
        botaoDesenhado(g, b, estado.segurando(b.acao), b.rotulo, b.seta);
      }

      if (m.aviso.ticks > 0) {
        const w = largura(m.aviso.texto) + 8 * E;
        const x = Math.floor((larg - w) / 2);
        ret(g, 'K', x, 26 * E, w, AT + 4 * E);
        texto(g, m.aviso.texto, x + 4 * E, 28 * E, 'W');
      }
      if (m.morreu) painel(g, ['CAIU NA ÁGUA', 'VOLTANDO AO INÍCIO']);
      if (m.venceu) {
        if (estado.ultima) painel(g, ['SAÍDA!', 'FIM DO JOGO', 'R JOGA ESTA FASE DE NOVO']);
        else painel(g, ['SAÍDA!', 'PRÓXIMA FASE...']);
      }
    },
  };
}
