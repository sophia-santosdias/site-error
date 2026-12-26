// Monta uma prancha ampliada com os desenhos, pra conferir à vista.
// Uso: node tools/jogo/prancha.mjs saida.png [prefixo ...] [--x4]
// Ex.:  node tools/jogo/prancha.mjs /tmp/personagem.png personagem --x6

import { writeFileSync } from 'node:fs';
import { carregarTodos, rasterizar, codificarPng } from './make-sprites.mjs';

const args = process.argv.slice(2);
const saida = args[0];
const escalaArg = args.find((a) => /^--x\d+$/.test(a));
const escala = escalaArg ? Number(escalaArg.slice(3)) : 4;
const prefixos = args.slice(1).filter((a) => !a.startsWith('--'));
const larguraMax = 1100;

const { todos } = await carregarTodos();
const itens = Object.entries(todos)
  .filter(([nome]) => !prefixos.length || prefixos.some((p) => nome.startsWith(p)))
  .map(([nome, linhas]) => ({ nome, ...rasterizar(nome, linhas) }));

const pad = 6;
let x = pad, y = pad, alturaLinha = 0, larguraTotal = 0;
const pos = [];
for (const it of itens) {
  const w = it.largura * escala, h = it.altura * escala;
  if (x + w + pad > larguraMax) { x = pad; y += alturaLinha + pad; alturaLinha = 0; }
  pos.push({ it, x, y });
  x += w + pad;
  alturaLinha = Math.max(alturaLinha, h);
  larguraTotal = Math.max(larguraTotal, x);
}
const L = larguraTotal, A = y + alturaLinha + pad;
const rgba = Buffer.alloc(L * A * 4);
for (let i = 0; i < L * A; i++) { rgba[i * 4] = 0x8a; rgba[i * 4 + 1] = 0x7f; rgba[i * 4 + 2] = 0x8a; rgba[i * 4 + 3] = 255; }
for (const { it, x: px, y: py } of pos) {
  for (let sy = 0; sy < it.altura; sy++) for (let sx = 0; sx < it.largura; sx++) {
    const si = (sy * it.largura + sx) * 4;
    if (!it.rgba[si + 3]) continue;
    for (let dy = 0; dy < escala; dy++) for (let dx = 0; dx < escala; dx++) {
      const di = ((py + sy * escala + dy) * L + px + sx * escala + dx) * 4;
      it.rgba.copy(rgba, di, si, si + 4);
    }
  }
}
writeFileSync(saida, codificarPng(L, A, rgba));
console.log(itens.map((i) => i.nome).join(' | '));
