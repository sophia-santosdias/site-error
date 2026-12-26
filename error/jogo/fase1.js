// Fase 1. O mapa é texto: cada letra é uma célula de 16 x 16 px.
//
//   .  ar            c  chão (calçada em cima, terra embaixo)
//   m  muro de pedra  ~  água (reinicia a fase)
//   P  onde a personagem começa
//   x  caixa          u  botão no chão
//   D  porta (2 células de altura, fechada até pisar no botão)
//   E  saída (2 células de altura)
//
// 36 colunas x 11 linhas. A régua abaixo ajuda a contar colunas:
//          0         1         2         3
//          012345678901234567890123456789012345

export const fase1 = {
  nome: 'Fase 1',
  mapa: [
    '...........................mmm......',
    '...........................mmm......',
    '...........................mmm......',
    '...........................mmm......',
    '...........................mmm......',
    '...........................mmm......',
    '...........m...............mmm......',
    '...........m................D...E...',
    '..P...x.x..m..........u.....D...E...',
    'ccccccccccccccccc~~ccccccccccccccccc',
    'ccccccccccccccccc~~ccccccccccccccccc',
  ],
  // Fundo: posições escolhidas à mão. "camada" é a coordenada do próprio fundo, que anda
  // mais devagar que o chão (parallax).
  fundo: {
    pao: [{ x: 120 }, { x: 430 }],
    arcos: [-30, 180, 420],
    nuvens: [
      { x: 20, y: 14, v: 'a' }, { x: 170, y: 34, v: 'b' }, { x: 330, y: 10, v: 'b' }, { x: 470, y: 30, v: 'a' },
    ],
    // palmeiras plantadas no chão, em coordenada do mundo
    palmeiras: [{ x: 22, v: 'a' }, { x: 118, v: 'b' }, { x: 214, v: 'a' }, { x: 338, v: 'b' }, { x: 462, v: 'a' }, { x: 540, v: 'b' }],
  },
};
