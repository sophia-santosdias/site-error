// Fase 3: dois andares. O piso de cima (pedra) cobre um corredor por onde só dá pra entrar
// caindo pelo buraco do piso. Dois botões de peso (U), um em cada andar, e a porta só abre com
// uma caixa em cada um. Então: as duas caixas sobem a escada, uma vai pro botão de cima, a outra
// é jogada no buraco e empurrada pelo corredor até o botão de baixo. Legenda: veja fase1.js.
//
//          000000000011111111112222222222333333333344444444445555555555
//          012345678901234567890123456789012345678901234567890123456789

export const fase3 = {
  nome: 'Fase 3',
  mapa: [
    '.................................................mmm........',
    '.................................................mmm........',
    '.................................................mmm........',
    '.................................m...............mmm........',
    '.................................m......U........mmm........',
    '................mmmmmmmmmm..mmmmmmmmmmmmmmmmmmm..mmm........',
    '.................................................mmm........',
    '...............m..................................D...E.....',
    '..P..x.x......mm............................U.....D...E.....',
    'cccccccccc~~cccccccccccccccccccccccccccccccccccccccccccccccc',
    'cccccccccc~~cccccccccccccccccccccccccccccccccccccccccccccccc',
  ],
  fundo: {
    pao: [{ x: 80 }, { x: 400 }, { x: 720 }],
    arcos: [-30, 190, 430, 670, 880],
    nuvens: [
      { x: 20, y: 18, v: 'a' }, { x: 170, y: 34, v: 'b' }, { x: 330, y: 10, v: 'a' }, { x: 480, y: 30, v: 'b' },
      { x: 640, y: 14, v: 'a' }, { x: 790, y: 32, v: 'b' }, { x: 900, y: 12, v: 'a' },
    ],
    // palmeiras no chão da esquerda e da direita (nenhuma sobre a água, colunas 10 e 11)
    palmeiras: [{ x: 22, v: 'a' }, { x: 118, v: 'b' }, { x: 770, v: 'a' }, { x: 830, v: 'b' }, { x: 912, v: 'a' }],
    barcos: [{ x: 70 }, { x: 380 }, { x: 700 }],
    gaivotas: [{ x: 50, y: 22 }, { x: 300, y: 40 }, { x: 520, y: 16 }, { x: 780, y: 36 }],
  },
  // detalhes: c = coluna, r = linha do piso quando não é o chão de baixo
  deco: [
    { c: 0, v: 'mato_a' }, { c: 3, v: 'poste' }, { c: 12, v: 'placa' }, { c: 13, v: 'mato_b' },
    { c: 18, v: 'banco', r: 5 }, { c: 22, v: 'mato_a', r: 5 }, { c: 30, v: 'poste', r: 5 }, { c: 36, v: 'mato_b', r: 5 },
    { c: 44, v: 'mato_a', r: 5 }, { c: 47, v: 'placa' }, { c: 56, v: 'mato_b' }, { c: 58, v: 'poste' },
  ],
};
