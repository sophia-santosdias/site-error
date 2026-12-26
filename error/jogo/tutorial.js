// Tutorial. Mesma ideia da fase 1, mas cada trecho ensina uma coisa, com uma dica na
// tela. As dicas aparecem conforme a personagem passa pela zona (de/ate em colunas).
// Legenda e régua de colunas: veja fase1.js.
//
//          0         1         2         3         4
//          012345678901234567890123456789012345678901234567

export const tutorial = {
  nome: 'Tutorial',
  tutorial: true,
  mapa: [
    '........................................m.......',
    '........................................m.......',
    '........................................m.......',
    '........................................m.......',
    '........................................m.......',
    '........................................m.......',
    '......................m..........m......m.......',
    '......................m..........m......D...E...',
    '..P..............x....m..x.......m...u..D...E...',
    'cccccccccc~~cccccccccccccccc~~cccccccccccccccccc',
    'cccccccccc~~cccccccccccccccc~~cccccccccccccccccc',
  ],
  // teclado = o que aparece no computador; toque = o que aparece quando os botões de toque estão na tela
  dicas: [
    { de: 0, ate: 8, teclado: ['ANDE COM AS SETAS OU A E D'], toque: ['TOQUE NAS SETAS PARA ANDAR'] },
    { de: 8, ate: 13, teclado: ['PULE A ÁGUA COM A BARRA DE ESPAÇO', 'CAIR NA ÁGUA REINICIA A FASE'], toque: ['TOQUE EM PULAR PARA PULAR A ÁGUA', 'CAIR NA ÁGUA REINICIA A FASE'] },
    { de: 13, ate: 19.5, teclado: ['EMPURRE A CAIXA ANDANDO CONTRA ELA', 'ATÉ O PÉ DO MURO'], toque: ['EMPURRE A CAIXA ANDANDO CONTRA ELA', 'ATÉ O PÉ DO MURO'] },
    { de: 19.5, ate: 24, teclado: ['PULE EM CIMA DA CAIXA', 'E DEPOIS EM CIMA DO MURO'], toque: ['PULE EM CIMA DA CAIXA', 'E DEPOIS EM CIMA DO MURO'] },
    { de: 24, ate: 28, teclado: ['ENCOSTE NA CAIXA E APERTE E', 'PARA PEGAR'], toque: ['ENCOSTE NA CAIXA E TOQUE EM PEGAR'] },
    { de: 28, ate: 33, teclado: ['PULE A ÁGUA COM A CAIXA NAS MÃOS', 'SOLTE NO MURO COM E E SUBA'], toque: ['PULE A ÁGUA COM A CAIXA NAS MÃOS', 'SOLTE NO MURO COM PEGAR E SUBA'] },
    { de: 34, ate: 40, teclado: ['PISE NO BOTÃO: A PORTA ABRE', 'E FICA ABERTA'], toque: ['PISE NO BOTÃO: A PORTA ABRE', 'E FICA ABERTA'] },
    { de: 40, ate: 48, teclado: ['ENTRE NA SAÍDA'], toque: ['ENTRE NA SAÍDA'] },
  ],
  fundo: {
    pao: [{ x: 90 }, { x: 380 }],
    arcos: [-30, 190, 410],
    nuvens: [{ x: 20, y: 14, v: 'a' }, { x: 190, y: 36, v: 'b' }, { x: 340, y: 12, v: 'b' }, { x: 480, y: 30, v: 'a' }],
    palmeiras: [{ x: 30, v: 'a' }, { x: 205, v: 'b' }, { x: 300, v: 'a' }, { x: 520, v: 'b' }, { x: 700, v: 'a' }],
  },
};
