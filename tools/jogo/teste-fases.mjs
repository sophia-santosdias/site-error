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
// anda pra direita e pula quando há parede à frente (na altura do corpo) ou quando o chão acaba
// (beira de buraco ou de pedra). Serve pros trechos que não dependem de caixa.
const solido = (m, c, r) => {
  const ch = m.grade[r] && m.grade[r][c];
  return ch === 'c' || ch === 'm' || (ch === 'D' && !(m.portaAberta || m.portaTemp));
};
function corre(m, ateX, max = 1500, pulaCaixa = false) {
  for (let i = 0; i < max; i++) {
    const p = j(m);
    if (p.x >= ateX && p.noChao) return true;
    if (m.morreu || m.venceu) return false;
    const frente = Math.floor((p.x + p.w + 4) / T);
    const pe = Math.floor((p.y + p.h - 1) / T);
    const cabeca = Math.floor((p.y + 4) / T);
    const caixaAFrente = pulaCaixa && m.caixas.some((b) => !b.carregada && b.x >= p.x + p.w - 1 && b.x - (p.x + p.w) < 8 * K && b.y < p.y + p.h && b.y + T > p.y + p.h - 4);
    const parede = solido(m, frente, pe) || solido(m, frente, cabeca) || caixaAFrente;
    const semChao = !solido(m, frente, pe + 1) && !solido(m, Math.floor((p.x + p.w - 1) / T), pe + 1);
    atualizar(m, ent({ dir: true, pular: true, pularApertou: p.noChao && (parede || semChao) }));
  }
  return false;
}

// sobe pulando pra direita até o pé ficar na altura pedida (só pula enquanto estiver abaixo dela)
const sobeEm = (m, alturaPe, max = 200) =>
  ate(m, () => Math.abs(pePos(m) - alturaPe) < 0.5 && j(m).noChao, (mm) => ent({ dir: true, pular: true, pularApertou: j(mm).noChao && pePos(mm) > alturaPe + 1 }), max);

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
  const [cA, cB] = m.caixas;
  confere(m.caixas.length === 2, 'fase 2: duas caixas (uma vira degrau, a outra segura o botão de peso)');
  const pega = (c, sentido) => {
    ate(m, () => (sentido > 0 ? j(m).x + j(m).w >= c.x - 0.5 : j(m).x <= c.x + T + 0.5) && j(m).noChao, () => ent(sentido > 0 ? { dir: true } : { esq: true }), 500);
    atualizar(m, ent({ pegarApertou: true }));
    return j(m).carregando === c;
  };
  const passaAgua = () =>
    ate(m, () => j(m).x > 13 * T && j(m).noChao, (mm) => {
      const p = j(mm);
      const caixaNaFrente = m.caixas.some((b) => !b.carregada && b.x >= p.x + p.w - 1 && b.x - (p.x + p.w) < 8 * K && b.y + T > p.y + p.h - 4);
      return ent({ dir: true, pular: true, pularApertou: p.noChao && (caixaNaFrente || p.x + p.w >= 11 * T - 4) });
    }, 400);
  // viagem 1: a primeira caixa atravessa a água e é empurrada até o pé do muro
  confere(pega(cA, 1), 'fase 2: pega a primeira caixa');
  passaAgua();
  confere(!m.morreu && j(m).carregando === cA && j(m).x > 13 * T, `fase 2: atravessa a água com a primeira caixa (x=${j(m).x.toFixed(0)})`);
  ate(m, () => j(m).x > 14 * T, () => ent({ dir: true }), 200);
  atualizar(m, ent({ pegarApertou: true }));
  ate(m, () => cA.x + T >= 18 * T - 0.5 && cA.vy === 0, () => ent({ dir: true }), 400);
  confere(cA.x + T >= 18 * T - 0.5, `fase 2: empurra a primeira caixa até o pé do muro (x=${cA.x.toFixed(0)})`);
  // volta pro outro lado da água (pulando) pra buscar a segunda
  ate(m, () => j(m).x < 10.5 * T && j(m).noChao, (mm) => {
    const p = j(mm);
    return ent({ esq: true, pular: true, pularApertou: p.noChao && p.x <= 13 * T + 6 && p.x > 12 * T });
  }, 500);
  confere(!m.morreu && j(m).x < 10.5 * T, 'fase 2: volta pro outro lado da água');
  // viagem 2: a segunda caixa nas mãos, sobe na primeira e passa por cima do muro
  confere(pega(cB, -1), 'fase 2: pega a segunda caixa');
  passaAgua();
  confere(!m.morreu && j(m).carregando === cB && j(m).x > 13 * T, 'fase 2: atravessa a água com a segunda caixa');
  ate(m, () => j(m).x + j(m).w >= cA.x - 0.5, () => ent({ dir: true }), 400);
  confere(sobeEm(m, cA.y), 'fase 2: sobe na primeira caixa com a segunda nas mãos');
  confere(sobeEm(m, 6 * T) && j(m).carregando === cB, 'fase 2: passa pro topo do muro de 3 blocos sem largar a caixa');
  ate(m, () => pePos(m) >= 9 * T - 0.5 && j(m).noChao, () => ent({ dir: true }), 200);
  confere(!m.portaAberta && !m.portaTemp, 'fase 2: porta fechada antes do botão');
  // escadaria e plataforma: a caixa pesa no botão
  confere(corre(m, 25 * T, 1500) && !m.morreu && j(m).carregando === cB, `fase 2: sobe a escadaria até a plataforma carregando a caixa (x=${j(m).x.toFixed(0)})`);
  atualizar(m, ent({ pegarApertou: true }));
  ate(m, () => cB.vy === 0, () => ent(), 60);
  confere(m.portaTemp && !m.portaAberta, 'fase 2: a caixa no botão de peso abre a porta');
  atualizar(m, ent({ pegarApertou: true }));
  confere(!m.portaTemp, 'fase 2: tirando a caixa do botão a porta fecha de novo');
  atualizar(m, ent({ pegarApertou: true }));
  ate(m, () => cB.vy === 0, () => ent(), 60);
  confere(m.portaTemp, 'fase 2: soltando a caixa de novo a porta reabre');
  corre(m, 99 * T, 2500, true);
  confere(m.venceu && !m.morreu, 'fase 2: passa pela porta, pela pedra do rio, pelo morro e chega na saída');
}

// ---------- fase 2: pisar no botão de peso não adianta ----------
{
  const m = criarMundo(fase2);
  m.caixas = [];
  j(m).x = 26 * T + 6 * K;
  j(m).y = 5 * T - j(m).h;
  ate(m, () => false, () => ent(), 40);
  confere(!m.portaTemp && !m.portaAberta, 'fase 2: só a personagem em cima do botão de peso não abre a porta');
}

// ---------- fase 2: a porta de peso não fecha em cima de quem passa ----------
{
  const m = criarMundo(fase2);
  m.caixas = [];
  m.portaTemp = true;
  j(m).x = 36 * T + 6 * K;
  j(m).y = 9 * T - j(m).h;
  ate(m, () => false, () => ent(), 20);
  confere(m.portaTemp, 'fase 2: a porta continua aberta enquanto a personagem está passando');
}

// ---------- fase 2: sem a caixa o muro não passa ----------
{
  const m = criarMundo(fase2);
  m.caixas = [];
  const passou = corre(m, 56 * T, 900);
  confere(!passou && !m.morreu && j(m).x > 14 * T && j(m).x + j(m).w <= 18 * T + 1, `fase 2: sem caixa a personagem pula a água mas não passa do muro (x=${j(m).x.toFixed(0)})`);
}

// ---------- fase 2: a porta fechada barra o caminho ----------
{
  const m = criarMundo(fase2);
  m.caixas = [];
  j(m).x = 32 * T;
  j(m).y = 9 * T - j(m).h;
  ate(m, (mm) => j(mm).noChao, () => ent(), 30);
  const passou = corre(m, 56 * T, 700);
  confere(!passou && !m.portaAberta && j(m).x + j(m).w <= 36 * T + 1, `fase 2: sem o botão, a porta fechada barra o caminho (x=${j(m).x.toFixed(0)})`);
}

if (falhas) {
  console.error(`\n${falhas} verificação(ões) falharam`);
  process.exit(1);
}
console.log('\ntudo certo');
