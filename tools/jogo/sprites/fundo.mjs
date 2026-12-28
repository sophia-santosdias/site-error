// Fundo: silhuetas grandes do Rio, desenhadas à mão por trechos.
// Cada linha do desenho é uma lista de [coluna_inicial, coluna_final, letra] (inclusive).
// Trechos mais abaixo na lista pintam por cima dos anteriores. Tudo fora fica transparente.

function quadro(largura, linhas) {
  return linhas.map((trechos) => {
    const l = new Array(largura).fill('.');
    for (const [a, b, ch] of trechos) for (let x = a; x <= b; x++) if (x >= 0 && x < largura) l[x] = ch;
    return l.join('');
  });
}

// ---- Pão de Açúcar (96 x 44): morro da Urca à esquerda e o Pão à direita ----
const paoLinhas = [
  /* 0 */ [[60, 64, 'V']],
  /* 1 */ [[58, 66, 'V']],
  /* 2 */ [[56, 67, 'V'], [59, 60, 'v']],
  /* 3 */ [[54, 69, 'V'], [57, 59, 'v']],
  /* 4 */ [[53, 70, 'V'], [55, 58, 'v']],
  /* 5 */ [[52, 71, 'V'], [54, 56, 'v']],
  /* 6 */ [[51, 72, 'V'], [53, 55, 'v'], [64, 65, 'v']],
  /* 7 */ [[50, 73, 'V'], [52, 54, 'v']],
  /* 8 */ [[49, 74, 'V'], [51, 53, 'v'], [66, 67, 'v']],
  /* 9 */ [[48, 75, 'V'], [50, 52, 'v']],
  /* 10 */ [[47, 76, 'V'], [49, 51, 'v'], [62, 64, 'v']],
  /* 11 */ [[46, 77, 'V'], [48, 50, 'v']],
  /* 12 */ [[45, 78, 'V'], [47, 49, 'v'], [68, 69, 'v']],
  /* 13 */ [[45, 79, 'V'], [46, 48, 'v']],
  /* 14 */ [[44, 80, 'V'], [46, 47, 'v'], [60, 62, 'v']],
  /* 15 */ [[43, 81, 'V'], [45, 46, 'v']],
  /* 16 */ [[16, 22, 'V'], [43, 82, 'V'], [44, 46, 'v'], [72, 73, 'v']],
  /* 17 */ [[13, 25, 'V'], [42, 83, 'V'], [44, 45, 'v']],
  /* 18 */ [[11, 27, 'V'], [42, 84, 'V'], [13, 16, 'v'], [43, 45, 'v']],
  /* 19 */ [[10, 29, 'V'], [41, 85, 'V'], [12, 14, 'v'], [42, 44, 'v'], [66, 68, 'v']],
  /* 20 */ [[9, 30, 'V'], [41, 85, 'V'], [11, 13, 'v']],
  /* 21 */ [[8, 31, 'V'], [40, 86, 'V'], [10, 12, 'v'], [41, 43, 'v']],
  /* 22 */ [[7, 32, 'V'], [40, 87, 'V'], [9, 11, 'v'], [40, 42, 'v'], [70, 72, 'v']],
  /* 23 */ [[6, 34, 'V'], [39, 87, 'V'], [8, 10, 'v']],
  /* 24 */ [[6, 36, 'V'], [39, 88, 'V'], [7, 9, 'v'], [39, 41, 'v']],
  /* 25 */ [[5, 37, 'V'], [38, 88, 'V'], [6, 8, 'v'], [38, 40, 'v'], [62, 63, 'v']],
  /* 26 */ [[4, 38, 'V'], [38, 89, 'V'], [5, 7, 'v']],
  /* 27 */ [[3, 90, 'V'], [5, 7, 'v'], [37, 39, 'v']],
  /* 28 */ [[2, 91, 'V'], [4, 6, 'v'], [36, 38, 'v'], [74, 76, 'v']],
  /* 29 */ [[1, 92, 'V'], [3, 5, 'v']],
  /* 30 */ [[1, 93, 'V'], [3, 5, 'v'], [35, 36, 'v']],
  /* 31 */ [[0, 93, 'V'], [2, 4, 'v'], [50, 52, 'v']],
  /* 32 */ [[0, 94, 'V'], [2, 3, 'v']],
  /* 33 */ [[0, 95, 'V'], [34, 35, 'v'], [80, 82, 'v']],
  /* 34 */ [[0, 95, 'V'], [1, 2, 'v']],
  /* 35 */ [[0, 95, 'V']],
  /* 36 */ [[0, 95, 'V'], [20, 22, 'v']],
  /* 37 */ [[0, 95, 'V']],
  /* 38 */ [[0, 95, 'V']],
  /* 39 */ [[0, 95, 'V']],
  /* 40 */ [[0, 95, 'V']],
  /* 41 */ [[0, 95, 'V']],
  /* 42 */ [[0, 95, 'V']],
  /* 43 */ [[0, 95, 'V']],
];

// ---- Arcos da Lapa (136 x 44): dois andares de arcos, cada um de um tamanho ----
// aberturas do andar de baixo: [coluna, largura, altura]; de cima: idem
const arcosBaixo = [[6, 15, 24], [25, 17, 26], [46, 14, 23], [64, 16, 25], [84, 15, 24], [103, 13, 22], [120, 12, 21]];
const arcosCima = [[10, 8, 11], [24, 9, 12], [40, 8, 10], [55, 10, 12], [72, 8, 11], [87, 9, 11], [103, 8, 10], [117, 7, 10]];

function arcosDaLapa() {
  const W = 136;
  const H = 44;
  const g = Array.from({ length: H }, () => new Array(W).fill('.'));
  const pinta = (x, y, ch) => {
    if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch;
  };
  // juntas de pedra marcadas à mão (colunas), uma lista pro andar de cima e outra pro de baixo
  const juntasCima = [3, 8, 22, 35, 38, 53, 68, 70, 85, 99, 101, 115, 131];
  const juntasBaixo = [4, 23, 44, 62, 83, 101, 118, 133];
  // trilho e muro do andar de cima (y 0..3 trilho, 4..17 muro)
  for (let x = 0; x < W; x++) {
    pinta(x, 0, 'D');
    pinta(x, 1, 'M');
    for (let y = 2; y <= 3; y++) pinta(x, y, 'L');
    for (let y = 4; y <= 17; y++) pinta(x, y, juntasCima.includes(x) ? 'L' : 'W');
    for (let y = 18; y <= 19; y++) pinta(x, y, 'M'); // cornija entre os andares
    for (let y = 20; y < H; y++) pinta(x, y, juntasBaixo.includes(x) ? 'L' : 'W');
  }
  // abre um arco: topo arredondado em 3 degraus
  const arco = (col, larg, alt, base) => {
    for (let y = base - alt; y < base; y++) {
      const sobe = y - (base - alt);
      const corte = sobe === 0 ? 4 : sobe === 1 ? 2 : sobe === 2 ? 1 : 0;
      for (let x = col + corte; x < col + larg - corte; x++) pinta(x, y, '.'); // vazado: aparece o céu e o mar atrás
    }
    // borda de lado (pedra média, dá volume ao arco)
    for (let y = base - alt + 3; y < base; y++) pinta(col, y, 'M');
  };
  arcosBaixo.forEach(([c, l, a]) => arco(c, l, a, H));
  arcosCima.forEach(([c, l, a]) => arco(c, l, a, 18));
  // manchas e falhas de reboco, de propósito sem padrão
  [[12, 6], [30, 9], [49, 7], [71, 13], [93, 5], [108, 12], [126, 8], [38, 31], [78, 36], [101, 29], [19, 38]].forEach(([x, y]) => {
    pinta(x, y, 'L');
    pinta(x + 1, y, 'M');
  });
  return g.map((l) => l.join(''));
}

// ---- Casario da Lapa (136 x 44): sobrados vistos de longe, pelos arcos ----
// Calmo de propósito: paredes lisas e janelas discretas, sem morro nem mato por trás
// (pelos arcos de cima aparece o céu e só o telhado das casas mais altas).
function casarioDaLapa() {
  const W = 136;
  const H = 44;
  const g = Array.from({ length: H }, () => new Array(W).fill('.'));
  const pinta = (x, y, ch) => {
    if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = ch;
  };
  // [largura, andares, cor da parede]: casas coladas, de alturas diferentes
  const casas = [
    [10, 2, 'Y'], [9, 4, 's'], [11, 2, 'v'], [10, 3, 'N'], [9, 2, 'Y'], [11, 4, 'v'],
    [10, 2, 's'], [9, 3, 'Y'], [11, 2, 'N'], [10, 4, 's'], [9, 2, 'v'], [11, 3, 'Y'], [10, 2, 'N'],
  ];
  let x0 = 0;
  casas.forEach(([w, andares, parede]) => {
    const alturaParede = andares * 9;
    const topo = H - alturaParede;
    // telhado: 3 degraus de telha e a beirada mais escura
    for (let k = 0; k < 3; k++) for (let x = x0 + k; x < x0 + w - 1 - k; x++) pinta(x, topo - 3 + k, 'O');
    for (let x = x0; x < x0 + w - 1; x++) pinta(x, topo, 'R');
    // parede lisa
    for (let y = topo + 1; y < H; y++) for (let x = x0; x < x0 + w - 1; x++) pinta(x, y, parede);
    // divisa com a casa do lado: um traço de pedra clara
    for (let y = topo + 1; y < H; y++) pinta(x0 + w - 2, y, 'M');
    // janelas: 2 colunas por casa, um retângulo de pedra média por andar (a de baixo é porta)
    for (let a = 0; a < andares; a++) {
      const y = topo + 2 + a * 9;
      for (const jx of [x0 + 2, x0 + w - 5]) {
        const alta = a === andares - 1 ? 3 : 5; // térreo: porta baixa
        for (let yy = y; yy < y + alta; yy++) for (let xx = jx; xx < jx + 2; xx++) pinta(xx, yy, 'V');
      }
    }
    x0 += w - 1;
  });
  return g.map((l) => l.join(''));
}

// ---- Palmeira A (24 x 40) ----
const trongoA = [10, 10, 10, 10, 10, 10, 9, 9, 9, 9, 9, 8, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10, 10, 10, 9, 9, 9, 9, 10, 10, 10, 11, 11];
function palmeiraA() {
  const linhas = [
    /* 0 */ [[10, 13, 'g']],
    /* 1 */ [[6, 9, 'g'], [10, 13, 'G'], [14, 16, 'g']],
    /* 2 */ [[3, 6, 'g'], [7, 12, 'G'], [13, 14, 'g'], [15, 19, 'G'], [20, 21, 'g']],
    /* 3 */ [[1, 4, 'g'], [5, 10, 'G'], [11, 13, 'K'], [14, 19, 'G'], [20, 23, 'g']],
    /* 4 */ [[0, 2, 'g'], [3, 9, 'G'], [10, 13, 'g'], [14, 18, 'G'], [19, 22, 'g']],
    /* 5 */ [[0, 1, 'g'], [2, 7, 'G'], [8, 9, 'g'], [10, 13, 'Q'], [14, 16, 'g'], [17, 21, 'G'], [22, 23, 'g']],
    /* 6 */ [[1, 3, 'g'], [4, 7, 'g'], [10, 13, 'y'], [16, 19, 'g'], [20, 23, 'G']],
    /* 7 */ [[1, 2, 'g'], [10, 13, 'y'], [19, 22, 'g']],
    /* 8 */ [[0, 1, 'g'], [10, 13, 'y'], [20, 22, 'g']],
  ];
  for (let i = 0; i < trongoA.length; i++) {
    const a = trongoA[i];
    const anel = [2, 5, 9, 12, 16, 20, 25, 29].includes(i);
    linhas.push([[a, a + 3, anel ? 'Q' : 'y'], [a + 3, a + 3, 'Q'], [a, a, anel ? 'Q' : 'y']]);
  }
  return quadro(24, linhas.slice(0, 40));
}

// ---- Palmeira B (20 x 36): mais fina e torta pro lado ----
function palmeiraB() {
  const linhas = [
    /* 0 */ [[9, 11, 'g']],
    /* 1 */ [[5, 8, 'g'], [9, 12, 'G'], [13, 15, 'g']],
    /* 2 */ [[2, 5, 'g'], [6, 10, 'G'], [11, 13, 'K'], [14, 18, 'G'], [19, 19, 'g']],
    /* 3 */ [[0, 3, 'g'], [4, 9, 'G'], [10, 12, 'g'], [13, 17, 'G'], [18, 19, 'g']],
    /* 4 */ [[0, 2, 'g'], [3, 7, 'g'], [9, 11, 'Q'], [13, 16, 'g'], [17, 19, 'G']],
    /* 5 */ [[1, 3, 'g'], [9, 11, 'y'], [15, 18, 'g']],
    /* 6 */ [[0, 1, 'g'], [9, 11, 'y'], [17, 19, 'g']],
  ];
  const off = [9, 9, 9, 10, 10, 10, 10, 11, 11, 11, 11, 11, 12, 12, 12, 12, 12, 11, 11, 11, 11, 10, 10, 10, 10, 9, 9, 9, 9, 9];
  off.forEach((a, i) => {
    const anel = [1, 4, 8, 13, 17, 22, 27].includes(i);
    linhas.push([[a, a + 2, anel ? 'Q' : 'y'], [a + 2, a + 2, 'Q']]);
  });
  return quadro(20, linhas.slice(0, 36));
}

// ---- Bonde de Santa Teresa (30 x 17): amarelo, aberto dos lados ----
const bonde = [
  '...........KK...................',
  '...........KK...................',
  '.......KKKKKKKKKKKKKKKK.........',
  '.....KKyyyyyyyyyyyyyyyyKK.......',
  '....KyyyyyyyyyyyyyyyyyyyyK......',
  '....KKKKKKKKKKKKKKKKKKKKKK......',
  '....KYYYYYYYYYYYYYYYYYYYYK......',
  '....KYKKKYYKKKYYKKKYYKKKYK......',
  '....KYKKKYYKKKYYKKKYYKKKYK......',
  '....KYKPKYYKPKYYKPKYYKKKYK......',
  '....KYKKKYYKKKYYKKKYYKKKYK......',
  '....KYYYYYYYYYYYYYYYYYYYYK......',
  '....KRRRRRRRRRRRRRRRRRRRRK......',
  '....KKKKKKKKKKKKKKKKKKKKKK......',
  '.....KKK..KKKKK....KKKKK.KKK....',
  '....KDDDK.KDDDK...KDDDK.KDDK....',
  '.....KKK...KKK.....KKK...KK.....',
];

// ---- nuvens: achatadas, sem contorno, cada uma de um jeito ----
const nuvemA = quadro(40, [
  [], [], [],
  [[10, 18, 's'], [24, 28, 's']],
  [[6, 22, 's'], [23, 31, 's']],
  [[2, 36, 's']],
  [[0, 39, 's']],
  [[4, 30, 's'], [33, 38, 's']],
  [[10, 24, 's']],
]);
const nuvemB = quadro(26, [
  [], [],
  [[8, 14, 's']],
  [[4, 20, 's']],
  [[1, 24, 's']],
  [[0, 25, 's']],
  [[5, 17, 's']],
]);

export const sprites = {
  fundo_pao_acucar: quadro(96, paoLinhas),
  fundo_casario_lapa: casarioDaLapa(),
  fundo_arcos_lapa: arcosDaLapa(),
  fundo_palmeira_a: palmeiraA(),
  fundo_palmeira_b: palmeiraB(),
  fundo_bonde: bonde,
  fundo_nuvem_a: nuvemA,
  fundo_nuvem_b: nuvemB,
};
