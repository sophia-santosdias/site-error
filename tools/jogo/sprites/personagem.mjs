// Personagem: 16 x 24 px, virada pra direita (o jogo espelha pra esquerda).
// Cada quadro é cabeça+tronco (15 linhas) + pernas (9 linhas), desenhados à mão.
// Os quadros de andar "balançam" 1 px: a cabeça desce uma linha e as pernas encurtam.
//
//   régua:  0123456789ABCDEF

const CABECA = [
  '.....KKKKKK.....', // 0
  '....KHHHHHHK....',
  '...KHHHHHHHHK...',
  '..KHHHhHHHHHHK..',
  '.KHHHHHHHHPPPK..',
  '.KHHhHHHHPPKPK..',
  '.KHHHHHHPPPPPK..',
  '..KHHHHHPPPPpK..',
  '..KHHhHHPPPPK...',
  '..KHHHKKPPPK....', // 9
];

const TRONCO_BRACO_BAIXO = [
  '..KHHK.KBBBBK...', // 10
  '...KKKKBBbBBBK..',
  '....KHKBBBBBBK..',
  '....KHKBBBBPpK..',
  '.....KBBBBBPpK..',
];

const TRONCO_BRACO_FRENTE = [
  '..KHHK.KBBBBK...',
  '...KKKKBBbBBPK..',
  '....KHKBBBBPPK..',
  '....KHKBBBBPK...',
  '.....KBBBBBK....',
];

const TRONCO_BRACO_TRAS = [
  '..KHHK.KBBBBK...',
  '...KKKKBBbBBBK..',
  '...KpKKBBBBBBK..',
  '...KpKKBBBBBK...',
  '.....KBBBBBK....',
];

const PERNAS_PARADA = [
  '.....KJJJJJK....', // 15
  '.....KJJJJJK....',
  '.....KJJjJJK....',
  '.....KJJ.JJK....',
  '.....KJJ.JJK....',
  '.....KJJ.JJK....',
  '.....KyyKyyK....',
  '....KKKKKKKKK...',
];

const PERNAS_PASSO_A = [
  '.....KJJJJJK....',
  '....KJJJJJJK....',
  '....KJJjKJJK....',
  '...KJJK.KJJK....',
  '...KJJK..KJK....',
  '..KyyK...KJK....',
  '..KKKK...KyyK...',
  '..........KKKK..',
];

const PERNAS_CRUZA = [
  '.....KJJJJJK....',
  '.....KJJJJJK....',
  '.....KJJjJJK....',
  '.....KJJKJJK....',
  '.....KJJKJJK....',
  '.....KyyKyyK....',
  '....KKKKKKKK....',
  '................',
];

const PERNAS_PASSO_B = [
  '.....KJJJJJK....',
  '....KJJJJJJK....',
  '....KJJKjJJK....',
  '....KJJK.KJJK...',
  '....KJK..KJJK...',
  '....KJK...KyyK..',
  '...KyyK...KKKK..',
  '...KKKK.........',
];

const PERNAS_PULO = [
  '.....KJJJJJK....',
  '.....KJJJJJK....',
  '....KJJjJJJK....',
  '....KJJKKJJK....',
  '...KJJK..KJJK...',
  '...KyyK..KyyK...',
  '...KKKK..KKKK...',
  '................',
];

const PERNAS_QUEDA = [
  '.....KJJJJJK....',
  '.....KJJJJJK....',
  '.....KJJjJJK....',
  '.....KJJ.JJK....',
  '....KJJK.KJJK...',
  '....KyyK.KyyK...',
  '....KKKK.KKKK...',
  '................',
];

const PERNAS_EMPURRA_A = [
  '.....KJJJJJK....',
  '....KJJJJJJK....',
  '....KJJjKJJK....',
  '...KJJK..KJJK...',
  '...KJJK...KJJK..',
  '..KyyK....KyyK..',
  '..KKKK....KKKK..',
  '................',
];

const PERNAS_EMPURRA_B = [
  '.....KJJJJJK....',
  '.....KJJJJJK....',
  '.....KJJjJJK....',
  '.....KJJKJJK....',
  '....KJJK.KJJK...',
  '....KyyK.KyyK...',
  '....KKKK.KKKK...',
  '................',
];

// Para os quadros que "balançam", a cabeça desce 1 px: linha vazia no topo e uma
// linha a menos nas pernas.
const desce = (cabecaTronco, pernas) => ['................', ...cabecaTronco, ...pernas.slice(0, -1)];

const parada = [...CABECA, ...TRONCO_BRACO_BAIXO, ...PERNAS_PARADA];

export const sprites = {
  personagem_parada: parada,
  personagem_andar_1: [...CABECA, ...TRONCO_BRACO_FRENTE, ...PERNAS_PASSO_A],
  personagem_andar_2: desce([...CABECA, ...TRONCO_BRACO_BAIXO], PERNAS_CRUZA),
  personagem_andar_3: [...CABECA, ...TRONCO_BRACO_TRAS, ...PERNAS_PASSO_B],
  personagem_andar_4: desce([...CABECA, ...TRONCO_BRACO_BAIXO], PERNAS_CRUZA),
  personagem_pular: [...CABECA, ...TRONCO_BRACO_FRENTE, ...PERNAS_PULO],
  personagem_cair: [...CABECA, ...TRONCO_BRACO_TRAS, ...PERNAS_QUEDA],
  personagem_empurrar_1: [...CABECA, ...TRONCO_BRACO_FRENTE, ...PERNAS_EMPURRA_A],
  personagem_empurrar_2: [...CABECA, ...TRONCO_BRACO_FRENTE, ...PERNAS_EMPURRA_B],
  // segurando caixa: as mãos aparecem nos cantos da base da caixa (a caixa é desenhada
  // pelo jogo, logo acima da cabeça)
  personagem_carregar: ['...PPKKKKKKPP...', ...CABECA.slice(1), ...TRONCO_BRACO_FRENTE, ...PERNAS_PARADA],
};
