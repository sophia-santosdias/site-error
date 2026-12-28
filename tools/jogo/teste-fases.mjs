// Joga o tutorial e a fase 2 sozinho, só com a lógica, pra provar que dá pra vencer.
// Uso: node tools/jogo/teste-fases.mjs

import { criarMundo, atualizar, T } from '../../error/jogo/mundo.js';
import { tutorial } from '../../error/jogo/tutorial.js';
import { fase2 } from '../../error/jogo/fase2.js';

const K = T / 16; // os números em pixels abaixo foram escritos para T = 16
let falhas = 0;
const confere = (ok, msg) => {
  console.log(`${ok ? 'ok  ' : 'FALHOU'}  ${msg}`);
  if (!ok) falhas++;
};
const vazio = { esq: false, dir: false, pular: false, pularApertou: false, pegarApertou: false };
const ent = (o = {}) => ({ ...vazio, ...o });

function ate(m, cond, fazer, max = 900) {
  for (let i = 0; i < max; i++) {
    if (cond(m)) return true;
    atualizar(m, fazer(m, i));
    if (m.morreu || m.venceu) return cond(m);
  }
  return cond(m);
}
const j = (m) => m.jogador;
const chaoEm = (m, x, r = 9) => m.grade[r] && ['c', 'm'].includes(m.grade[r][Math.floor(x / T)]);
// anda pra direita; pula quando falta chão logo à frente (buraco) ou há um degrau de 1 bloco
function direita(m, ateX, max = 1200) {
  return ate(m, (mm) => j(mm).x >= ateX && j(mm).noChao, (mm) => {
    const p = j(mm);
    const frente = p.x + p.w + 5;
    const buraco = p.noChao && !chaoEm(mm, frente) && !chaoEm(mm, p.x + p.w - 1);
    const degrau = p.noChao && mm.grade[8][Math.floor(frente / T)] === 'm' && mm.grade[7][Math.floor(frente / T)] !== 'm';
    return ent({ dir: true, pular: true, pularApertou: p.noChao && (buraco || degrau) && !chaoEm(mm, p.x + p.w + 2) ? true : degrau });
  }, max);
}
const pePos = (m) => j(m).y + j(m).h;
const sobeEm = (m, alturaPe, max = 200) =>
  ate(m, () => Math.abs(pePos(m) - alturaPe) < 0.5 && j(m).noChao, (mm) => ent({ dir: true, pular: true, pularApertou: j(mm).noChao }), max);

// ---------- tutorial ----------
{
  const m = criarMundo(tutorial);
  const [c1, c2] = m.caixas;
  confere(!!j(m), 'tutorial: a personagem existe');
  // vai até a água e pula
  direita(m, 12 * T + 4 * K);
  confere(!m.morreu && j(m).x > 12 * T, 'tutorial: pula a primeira água');
  // empurra a caixa 1 até o muro (coluna 22)
  ate(m, () => c1.x >= 21 * T - 0.5, () => ent({ dir: true }), 900);
  confere(Math.abs(c1.x - 21 * T) < 1, `tutorial: caixa empurrada até o muro (x=${c1.x.toFixed(1)})`);
  sobeEm(m, c1.y);
  confere(sobeEm(m, 6 * T), 'tutorial: sobe no muro usando a caixa');
  // desce até a caixa 2 e pega
  ate(m, () => j(m).x + j(m).w >= c2.x - 0.5 && j(m).noChao, () => ent({ dir: true }), 400);
  atualizar(m, ent({ pegarApertou: true }));
  confere(j(m).carregando === c2, 'tutorial: pega a caixa 2');
  // pula a água com a caixa
  ate(m, () => j(m).x > 29 * T + 6 * K && j(m).noChao, (mm) => {
    const p = j(mm);
    const quer = p.noChao && p.x + p.w >= 28 * T - 4 * K;
    return ent({ dir: true, pular: true, pularApertou: quer });
  }, 400);
  confere(!m.morreu && j(m).carregando === c2, `tutorial: pula a água carregando a caixa (x=${j(m).x.toFixed(0)})`);
  // solta no pé do muro (coluna 33) e sobe
  ate(m, () => j(m).x + j(m).w >= 33 * T - 17 * K, () => ent({ dir: true }), 200);
  atualizar(m, ent({ pegarApertou: true }));
  confere(!j(m).carregando, 'tutorial: solta a caixa perto do muro');
  ate(m, () => c2.x + T >= 33 * T - 0.5 && c2.vy === 0, () => ent({ dir: true }), 200);
  sobeEm(m, c2.y);
  confere(sobeEm(m, 6 * T), 'tutorial: sobe no segundo muro');
  // botão, porta e saída
  confere(!m.portaAberta, 'tutorial: porta fechada antes do botão');
  ate(m, (mm) => mm.venceu, () => ent({ dir: true }), 900);
  confere(m.portaAberta && m.venceu, 'tutorial: chega na saída com a porta aberta');
}

// ---------- tutorial: as dicas cobrem o caminho todo ----------
{
  const colunas = new Set();
  for (const d of tutorial.dicas) for (let c = Math.floor(d.de); c < d.ate; c++) colunas.add(c);
  let faltando = [];
  for (let c = 0; c < 48; c++) if (!colunas.has(c) && c !== 33) faltando.push(c);
  confere(faltando.length === 0, `tutorial: toda coluna tem uma dica (faltam: ${faltando.join(',') || 'nenhuma'})`);
}

// ---------- fase 2 ----------
{
  const m = criarMundo(fase2);
  const [c1, c2] = m.caixas;
  ate(m, () => j(m).x + j(m).w >= c1.x - 0.5 && j(m).noChao, () => ent({ dir: true }), 400);
  atualizar(m, ent({ pegarApertou: true }));
  confere(j(m).carregando === c1, 'fase 2: pega a caixa 1');
  ate(m, () => j(m).x > 13 * T && j(m).noChao, (mm) => {
    const p = j(mm);
    return ent({ dir: true, pular: true, pularApertou: p.noChao && p.x + p.w >= 11 * T - 4 });
  }, 400);
  confere(!m.morreu && j(m).carregando === c1 && j(m).x > 13 * T, `fase 2: atravessa a água com a caixa (x=${j(m).x.toFixed(0)})`);
  ate(m, () => j(m).x + j(m).w >= 18 * T - 17 * K, () => ent({ dir: true }), 200);
  atualizar(m, ent({ pegarApertou: true }));
  ate(m, () => c1.x + T >= 18 * T - 0.5 && c1.vy === 0, () => ent({ dir: true }), 200);
  sobeEm(m, c1.y);
  confere(sobeEm(m, 6 * T), 'fase 2: sobe no primeiro muro');
  // desce, vai até a caixa 2 e empurra até o pilar
  ate(m, () => j(m).x > 20 * T && j(m).noChao, () => ent({ dir: true }), 300);
  ate(m, () => c2.x >= 26 * T - 0.5, () => ent({ dir: true }), 900);
  confere(Math.abs(c2.x - 26 * T) < 1, `fase 2: caixa empurrada até o pilar (x=${c2.x.toFixed(1)})`);
  sobeEm(m, c2.y);
  confere(sobeEm(m, 6 * T), 'fase 2: sobe no pilar');
  confere(m.portaAberta, 'fase 2: o botão no alto do pilar abre a porta');
  // resto do caminho: porta, duas águas, degraus, saída
  direita(m, 38 * T, 600);
  confere(!m.morreu && j(m).x >= 38 * T, 'fase 2: passa pela porta aberta');
  direita(m, 47 * T, 900);
  confere(!m.morreu && j(m).x >= 47 * T, `fase 2: pula as duas águas (x=${j(m).x.toFixed(0)})`);
  ate(m, (mm) => mm.venceu, (mm) => {
    const p = j(mm);
    const f = Math.floor((p.x + p.w + 5) / T);
    return ent({ dir: true, pular: true, pularApertou: p.noChao && mm.grade[8][f] === 'm' });
  }, 900);
  confere(m.venceu, 'fase 2: chega na saída');
}

if (falhas) {
  console.error(`\n${falhas} verificação(ões) falharam`);
  process.exit(1);
}
console.log('\ntudo certo');
