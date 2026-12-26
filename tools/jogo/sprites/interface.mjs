// Botões de toque. A moldura (face) tem cantos cortados e um degrau de luz/sombra;
// as setas são desenhadas à mão. Os rótulos ("PULAR", "PEGAR", "REINICIAR") vêm da
// fonte em pixel, escritos pelo jogo em cima da face.

function face(largura, altura, apertado) {
  const linhas = [];
  const meio = 'K'.repeat(largura - 2);
  linhas.push('.' + meio + '.');
  for (let y = 1; y < altura - 1; y++) {
    let miolo;
    if (apertado) miolo = y === 1 ? 'D' : 'M';
    else miolo = y === 1 ? 'W' : y >= altura - 3 ? 'M' : 'L';
    linhas.push('K' + miolo.repeat(largura - 2) + 'K');
  }
  linhas.push('.' + meio + '.');
  return linhas;
}

export const sprites = {
  botao_28: face(28, 24, false),
  botao_28_apertado: face(28, 24, true),
  botao_36: face(36, 24, false),
  botao_36_apertado: face(36, 24, true),
  botao_reiniciar: face(60, 14, false),
  botao_reiniciar_apertado: face(60, 14, true),
  botao_sair: face(28, 14, false),
  botao_sair_apertado: face(28, 14, true),
  botao_pular_tutorial: face(92, 14, false),
  botao_pular_tutorial_apertado: face(92, 14, true),

  seta_esq: [
    '......K.......',
    '.....KK.......',
    '....KKKKKKKKK.',
    '...KKKKKKKKKK.',
    '..KKKKKKKKKKK.',
    '...KKKKKKKKKK.',
    '....KKKKKKKKK.',
    '.....KK.......',
    '......K.......',
  ],
  seta_dir: [
    '.......K......',
    '.......KK.....',
    '.KKKKKKKKKK...',
    '.KKKKKKKKKKK..',
    '.KKKKKKKKKKKK.',
    '.KKKKKKKKKKK..',
    '.KKKKKKKKKK...',
    '.......KK.....',
    '.......K......',
  ],
};
