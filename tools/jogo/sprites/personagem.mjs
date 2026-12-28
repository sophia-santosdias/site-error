// Personagem chibi de 16 x 30 px (cabeça grande, corpo curto), virada pra direita, no estilo de
// personagens de jogos de fazenda em pixel art: cabelo ruivo em 3 tons com contorno vinho,
// franja com uma mecha apontando pra frente, olho grande castanho, blusa preta e jeans.
// Desenhada pixel a pixel (cada letra é uma cor da paleta) e ampliada 2x por repetição de
// pixel, sem suavizar, no tamanho final de 32 x 60 px. O jogo espelha pra esquerda.
//
//   E contorno vinho   I cabelo luz   H cabelo   h cabelo sombra   P pele   p pele sombra
//   Q olho   y olho claro   W brilho   K contorno escuro   B blusa   b blusa luz
//   J jeans   j jeans sombra   y bota   Q sola
//
//   régua:  0123456789ABCDEF

// ---- cabeça: linhas 0 a 13 (igual em todos os quadros) ----
const CABECA = [
  '.....EEEEE......', // 0
  '...EEIIIIHHEE...',
  '..EIIIIHHHHHHE..',
  '.EIIIHHHHHHHHHE.',
  '.EIIHHHHHHHHHHHE',
  'EIIIHHHHHHhhhhEE', // 5
  'EIIHHHHHhhPPPPhE',
  'EIHHHHHHhPEEEPhE',
  'EHHHHHHhhPQQWPpE',
  'EHHhHHHhhPQyQPpE',
  'EHHHHHhhPPpPPPE.', // 10
  'EHHHHHhhhPPPhPE.',
  '.EHHHhhhEPPPE...',
  '.EHHHhhEEPPEE...', // 13
];

// ---- tronco: linhas 14 a 20 ----
const TRONCO_BRACO_BAIXO = [
  '.EHHKBBBBBBBK...', // 14
  '..EHKBBBKBBBK...',
  '..EhKBBBKBbBK...',
  '...EKBBBKBbBK...',
  '....KBBBKBBBK...',
  '....KBBBKPPPK...', // 19
  '....KBBBBPpPK...', // 20
];

// braço esticado pra frente (empurrar, pular)
const TRONCO_BRACO_FRENTE = [
  '.EHHKBBBBBBBK...', // 14
  '..EHKBBBBBBBBBKK',
  '..EhKBBBBBBBBBPP',
  '...EKBBBBBBBBBPP',
  '....KBBBBBBBBKpp',
  '....KBBBBBBBK...',
  '....KBBBBBBBK...',
];

// ---- pernas: montadas por função (traço de 3 px do quadril até o pé + bota) ----
const L = 16;
const A = 30;
const nova = () => Array.from({ length: A }, () => Array(L).fill('.'));
const poe = (c, x, y, ch) => {
  if (x >= 0 && x < L && y >= 0 && y < A) c[y][x] = ch;
};
const ret = (c, x, y, w, h, ch) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) poe(c, x + i, y + j, ch);
};

function perna(c, xh, xf, yf, ch, sombra) {
  for (let y = 21; y <= yf; y++) {
    const t = yf === 21 ? 0 : (y - 21) / (yf - 21);
    const xc = Math.round(xh + (xf - xh) * t);
    ret(c, xc - 1, y, 3, 1, ch);
    poe(c, xc - 1, y, sombra);
  }
  ret(c, xf - 1, yf + 1, 5, 2, 'y'); // bota, com a ponta virada pra frente
  ret(c, xf - 1, yf + 3, 5, 1, 'Q'); // sola
}

// contorno escuro de 1 px em volta só das pernas
function contornoPernas(c) {
  const cp = c.map((l) => [...l]);
  for (let y = 21; y < A; y++)
    for (let x = 0; x < L; x++) {
      if (cp[y][x] !== '.') continue;
      const v = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([a, b]) => b >= 21 && a >= 0 && a < L && b < A && cp[b][a] !== '.');
      if (v) c[y][x] = 'K';
    }
}

function quadro({ cabeca = CABECA, tronco = TRONCO_BRACO_BAIXO, dy = 0, perto, longe, maos }) {
  const pernas = nova();
  perna(pernas, 6, longe[0], longe[1], 'j', 'j');
  perna(pernas, 10, perto[0], perto[1], 'J', 'j');
  contornoPernas(pernas);
  const c = nova();
  // pernas por baixo
  for (let y = 21; y < A; y++) for (let x = 0; x < L; x++) c[y][x] = pernas[y][x];
  // cabeça e tronco, com balanço opcional (dy) pra cima
  [...cabeca, ...tronco].forEach((linha, i) => {
    const y = i - dy;
    if (y < 0 || y >= A) return;
    [...linha].forEach((ch, x) => {
      if (ch !== '.') c[y][x] = ch;
    });
  });
  if (maos) for (const [x, y, ch] of maos) poe(c, x, y, ch);
  return c.map((l) => l.join(''));
}

// mãos erguidas segurando a caixa: aparecem por cima da caixa, nas duas pontas
const MAOS_CAIXA = [
  [0, 0, 'P'], [1, 0, 'P'], [0, 1, 'P'], [1, 1, 'P'], [0, 2, 'B'], [1, 2, 'B'], [0, 3, 'B'], [1, 3, 'b'],
  [14, 0, 'P'], [15, 0, 'P'], [14, 1, 'P'], [15, 1, 'P'], [14, 2, 'B'], [15, 2, 'B'], [14, 3, 'B'], [15, 3, 'b'],
];

const base = {
  parada: quadro({ perto: [10, 25], longe: [6, 25] }),
  andar_1: quadro({ perto: [12, 25], longe: [4, 25] }),
  andar_2: quadro({ dy: -1, perto: [10, 25], longe: [9, 22] }),
  andar_3: quadro({ perto: [8, 25], longe: [8, 25] }),
  andar_4: quadro({ dy: -1, perto: [9, 22], longe: [6, 25] }),
  pular: quadro({ tronco: TRONCO_BRACO_FRENTE, perto: [11, 22], longe: [7, 24] }),
  cair: quadro({ perto: [12, 24], longe: [4, 24] }),
  empurrar_1: quadro({ tronco: TRONCO_BRACO_FRENTE, perto: [12, 25], longe: [4, 25] }),
  empurrar_2: quadro({ tronco: TRONCO_BRACO_FRENTE, perto: [11, 25], longe: [5, 25] }),
  carregar: quadro({ perto: [10, 25], longe: [6, 25], maos: MAOS_CAIXA }),
};

// ampliação 2x por repetição de pixel (sem suavizar)
const ampliar = (linhas) => linhas.flatMap((l) => {
  const dobro = [...l].map((ch) => ch + ch).join('');
  return [dobro, dobro];
});

export const sprites = Object.fromEntries(Object.entries(base).map(([n, l]) => ['personagem_' + n, ampliar(l)]));

// já estão no tamanho final: o gerador não amplia estes
export const finais = Object.keys(sprites);
