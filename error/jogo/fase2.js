// Fase 2: mais longa (56 colunas) e com altura. São duas caixas e as duas precisam passar pela
// água, uma de cada vez: a primeira vira degrau no pé do muro de 3 blocos; é preciso voltar,
// pegar a segunda e subir com ela nas mãos. Depois vem uma escadaria de 4 degraus que termina
// numa plataforma, onde a caixa vai pro botão de peso (U) que segura a porta aberta. No fim,
// uma pedra no meio do rio e um morro. Legenda: veja fase1.js.
//
//          0         1         2         3         4         5
//          01234567890123456789012345678901234567890123456789012345

export const fase2 = {
  nome: 'Fase 2',
  mapa: [
    '....................................m...................',
    '....................................m...................',
    '....................................m...................',
    '....................................m...................',
    '..........................U.........m...................',
    '.......................mmmmm........m...................',
    '..................m...mmm...........m...................',
    '..................m..mmmm...........D..........m.....E..',
    '..P..x..x.........m.mmmmm...........D....m....mmm....E..',
    'ccccccccccc~~ccccccccccccccccccccccccccc~~~ccccccccccccc',
    'ccccccccccc~~ccccccccccccccccccccccccccc~~~ccccccccccccc',
  ],
  fundo: {
    pao: [{ x: 70 }, { x: 350 }, { x: 690 }],
    arcos: [-30, 170, 400, 650, 860],
    nuvens: [
      { x: 10, y: 16, v: 'b' }, { x: 160, y: 30, v: 'a' }, { x: 300, y: 8, v: 'a' }, { x: 450, y: 34, v: 'b' },
      { x: 600, y: 14, v: 'a' }, { x: 770, y: 28, v: 'b' }, { x: 900, y: 10, v: 'a' },
    ],
    // palmeiras no chão (nenhuma sobre a água, colunas 11-12 e 40-42)
    palmeiras: [
      { x: 38, v: 'a' }, { x: 150, v: 'b' }, { x: 230, v: 'a' }, { x: 450, v: 'b' }, { x: 520, v: 'a' },
      { x: 700, v: 'b' }, { x: 790, v: 'a' }, { x: 840, v: 'b' },
    ],
    barcos: [{ x: 90 }, { x: 420 }, { x: 760 }],
    gaivotas: [{ x: 60, y: 24 }, { x: 330, y: 44 }, { x: 560, y: 18 }, { x: 800, y: 40 }],
  },
  // detalhes sobre o chão: coluna e tipo (poste, placa, banco, mato_a, mato_b)
  deco: [
    { c: 0, v: 'mato_a' }, { c: 3, v: 'poste' }, { c: 9, v: 'placa' }, { c: 14, v: 'mato_b' }, { c: 16, v: 'poste' },
    { c: 29, v: 'banco' }, { c: 31, v: 'mato_a' }, { c: 34, v: 'poste' }, { c: 38, v: 'mato_b' },
    { c: 44, v: 'placa' }, { c: 50, v: 'poste' }, { c: 51, v: 'mato_a' }, { c: 55, v: 'mato_b' },
  ],
};
