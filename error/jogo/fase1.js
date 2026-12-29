// Fase 1. O mapa é texto: cada letra é uma célula de 16 x 16 px.
//
//   .  ar            c  chão (calçada em cima, terra embaixo)
//   m  muro de pedra  ~  água (reinicia a fase)
//   P  onde a personagem começa
//   x  caixa          u  botão (no chão ou em cima de um bloco): abre a porta de vez
//   U  botão de peso: só uma caixa o aperta, e a porta só fica aberta enquanto ela estiver lá
//   D  porta (2 células de altura, fechada até pisar no botão)
//   E  saída (2 células de altura)
//
// 40 colunas x 11 linhas, em três trechos: (1) subir os degraus e atravessar o lago pulando de
// pedra em pedra (pedra solta no ar é plataforma; cair no lago reinicia); (2) pegar a primeira
// caixa, empurrar a segunda até o pé do muro de 3 blocos e escalar por cima dela sem largar a
// primeira; (3) pular a água com a caixa nas mãos e soltá-la no botão de peso, que segura a porta. A régua abaixo ajuda a contar colunas:
//          0         1         2         3
//          0123456789012345678901234567890123456789

export const fase1 = {
  nome: 'Fase 1',
  mapa: [
    '..................................mmm...',
    '..................................mmm...',
    '..................................mmm...',
    '..................................mmm...',
    '..................................mmm...',
    '...........m......................mmm...',
    '........mm...m..........m.........mmm...',
    '......m.................m..........D..E.',
    '..P..mm............x.x..m......U...D..E.',
    'ccccccc~~~~~~~ccccccccccccc~~ccccccccccc',
    'ccccccc~~~~~~~ccccccccccccc~~ccccccccccc',
  ],
  // Fundo: posições escolhidas à mão. "camada" é a coordenada do próprio fundo, que anda
  // mais devagar que o chão (parallax).
  fundo: {
    pao: [{ x: 120 }, { x: 430 }, { x: 640 }],
    arcos: [-30, 180, 420, 650],
    nuvens: [
      { x: 20, y: 14, v: 'a' }, { x: 170, y: 34, v: 'b' }, { x: 330, y: 10, v: 'b' }, { x: 470, y: 30, v: 'a' },
      { x: 600, y: 12, v: 'b' },
    ],
    // palmeiras plantadas no chão, em coordenada do mundo (nenhuma sobre o lago, colunas 7 a 13)
    palmeiras: [{ x: 22, v: 'a' }, { x: 262, v: 'b' }, { x: 330, v: 'a' }, { x: 490, v: 'b' }, { x: 530, v: 'a' }],
    barcos: [{ x: 60 }, { x: 300 }, { x: 560 }],
    gaivotas: [{ x: 40, y: 20 }, { x: 260, y: 46 }, { x: 420, y: 28 }],
  },
  // detalhes sobre o chão: coluna e tipo (poste, placa, banco, mato_a, mato_b)
  deco: [
    { c: 0, v: 'mato_a' }, { c: 3, v: 'poste' }, { c: 15, v: 'placa' }, { c: 17, v: 'mato_b' }, { c: 22, v: 'poste' },
    { c: 26, v: 'mato_a' }, { c: 29, v: 'banco' }, { c: 30, v: 'mato_b' }, { c: 33, v: 'mato_a' }, { c: 39, v: 'mato_b' },
  ],
};
