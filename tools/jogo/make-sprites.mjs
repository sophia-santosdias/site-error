// Gera os PNGs de error/jogo/sprites/ a partir dos desenhos em tools/jogo/sprites/*.mjs.
//
// Cada desenho é um array de linhas de texto. Cada letra é uma cor da paleta
// (error/jogo/palette.json) e '.' é transparente. Os pixels foram escolhidos à mão
// nesses arquivos; este script só converte o texto em PNG (sem suavização, sem efeito).
//
// Uso: node tools/jogo/make-sprites.mjs                 (grava em error/jogo/sprites/)
//      node tools/jogo/make-sprites.mjs --so-validar    (só confere os desenhos)

import { deflateSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const pastaJogo = join(aqui, '..', '..', 'error', 'jogo');
const paleta = JSON.parse(readFileSync(join(pastaJogo, 'palette.json'), 'utf8')).cores;

const cor = {};
for (const [letra, { hex }] of Object.entries(paleta)) {
  cor[letra] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// ---- PNG mínimo (RGBA, 8 bits), sem dependências ----
const tabelaCrc = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = tabelaCrc[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pedaco(tipo, dados) {
  const t = Buffer.from(tipo, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(dados.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, dados])));
  return Buffer.concat([len, t, dados, crc]);
}
export function codificarPng(largura, altura, rgba) {
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(largura, 0);
  cab.writeUInt32BE(altura, 4);
  cab[8] = 8; // 8 bits por canal
  cab[9] = 6; // RGBA
  const passo = largura * 4 + 1;
  const linhas = Buffer.alloc(passo * altura);
  for (let y = 0; y < altura; y++) {
    linhas[y * passo] = 0; // filtro "nenhum"
    rgba.copy(linhas, y * passo + 1, y * largura * 4, (y + 1) * largura * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pedaco('IHDR', cab),
    pedaco('IDAT', deflateSync(linhas, { level: 9 })),
    pedaco('IEND', Buffer.alloc(0)),
  ]);
}

// ---- desenhos -> pixels ----
export function rasterizar(nome, linhas) {
  const altura = linhas.length;
  const largura = linhas[0].length;
  const erros = [];
  const rgba = Buffer.alloc(largura * altura * 4);
  linhas.forEach((linha, y) => {
    if (linha.length !== largura) {
      erros.push(`${nome}: linha ${y} tem ${linha.length} colunas, esperado ${largura}`);
      return;
    }
    [...linha].forEach((letra, x) => {
      if (letra === '.') return;
      const c = cor[letra];
      if (!c) {
        erros.push(`${nome}: letra '${letra}' (linha ${y}, coluna ${x}) não existe na paleta`);
        return;
      }
      const i = (y * largura + x) * 4;
      rgba[i] = c[0];
      rgba[i + 1] = c[1];
      rgba[i + 2] = c[2];
      rgba[i + 3] = 255;
    });
  });
  return { largura, altura, rgba, erros };
}

export async function carregarTodos() {
  const grupos = await Promise.all(
    ['personagem', 'cenario', 'fundo', 'interface', 'fonte'].map((g) => import(`./sprites/${g}.mjs`)),
  );
  const todos = {};
  const arquivos = {};
  for (const g of grupos) {
    for (const [nome, linhas] of Object.entries(g.sprites)) {
      if (todos[nome]) throw new Error(`nome de sprite repetido: ${nome}`);
      todos[nome] = linhas;
    }
    Object.assign(arquivos, g.arquivos || {});
  }
  return { todos, arquivos };
}

// só roda como script (não quando outro arquivo importa as funções acima)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { todos, arquivos } = await carregarTodos();
  const soValidar = process.argv.includes('--so-validar');
  const saida = join(pastaJogo, 'sprites');
  if (!soValidar) mkdirSync(saida, { recursive: true });

  let falhas = 0;
  let gravados = 0;
  for (const [nome, linhas] of Object.entries(todos)) {
    const r = rasterizar(nome, linhas);
    if (r.erros.length) {
      falhas += r.erros.length;
      r.erros.forEach((e) => console.error('ERRO', e));
      continue;
    }
    if (!soValidar) {
      writeFileSync(join(saida, `${nome}.png`), codificarPng(r.largura, r.altura, r.rgba));
      gravados++;
    }
  }
  if (!soValidar) {
    for (const [nome, texto] of Object.entries(arquivos)) writeFileSync(join(saida, nome), texto);
    writeFileSync(join(saida, 'manifest.json'), JSON.stringify(Object.keys(todos), null, 2) + '\n');
  }
  if (falhas) {
    console.error(`\n${falhas} problema(s) nos desenhos. Corrija e rode de novo.`);
    process.exit(1);
  }
  console.log(soValidar ? `ok: ${Object.keys(todos).length} desenhos válidos` : `ok: ${gravados} PNGs em error/jogo/sprites/`);
}
