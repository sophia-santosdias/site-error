// Joga a fase 1 sozinho, só com a lógica (sem navegador), pra provar que dá pra vencer
// e que as regras principais funcionam. Uso: node tools/jogo/teste-fase1.mjs

import { criarMundo, atualizar, T } from '../../error/jogo/mundo.js';
import { fase1 } from '../../error/jogo/fase1.js';

const K = T / 16; // os números em pixels abaixo foram escritos para T = 16
let falhas = 0;
const confere = (ok, msg) => {
  console.log(`${ok ? 'ok  ' : 'FALHOU'}  ${msg}`);
  if (!ok) falhas++;
};

const vazio = { esq: false, dir: false, pular: false, pularApertou: false, pegarApertou: false };
const entrada = (o = {}) => ({ ...vazio, ...o });

// avança até a condição (ou estoura o limite de ticks)
function ate(m, cond, fazer, max = 900) {
  for (let i = 0; i < max; i++) {
    if (cond(m)) return true;
    atualizar(m, fazer(m, i));
    if (m.morreu || m.venceu) return cond(m);
  }
  return cond(m);
}
// anda pra direita e pula quando há parede à frente (na altura do corpo) ou quando o chão acaba
// (beira de buraco ou de pedra). Serve pros trechos que não dependem de caixa.
const solido = (m, c, r) => {
  const ch = m.grade[r] && m.grade[r][c];
  return ch === 'c' || ch === 'm' || (ch === 'D' && !(m.portaAberta || m.portaTemp));
};
function corre(m, ateX, max = 1500, pulaCaixa = false) {
  for (let i = 0; i < max; i++) {
    const p = m.jogador;
    if (p.x >= ateX && p.noChao) return true;
    if (m.morreu || m.venceu) return false;
    const frente = Math.floor((p.x + p.w + 4) / T);
    const pe = Math.floor((p.y + p.h - 1) / T);
    const cabeca = Math.floor((p.y + 4) / T);
    const caixaAFrente = pulaCaixa && m.caixas.some((b) => !b.carregada && b.x >= p.x + p.w - 1 && b.x - (p.x + p.w) < 8 * K && b.y < p.y + p.h && b.y + T > p.y + p.h - 4);
    const parede = solido(m, frente, pe) || solido(m, frente, cabeca) || caixaAFrente;
    const semChao = !solido(m, frente, pe + 1) && !solido(m, Math.floor((p.x + p.w - 1) / T), pe + 1);
    atualizar(m, entrada({ dir: true, pular: true, pularApertou: p.noChao && (parede || semChao) }));
  }
  return false;
}
// toca um botão por 1 tick (para "apertou") enquanto segura o resto
const apertarPulo = (m, base) => entrada({ ...base, pular: true, pularApertou: m._pulou !== true && (m._pulou = true) });

// ---------- 1. altura do pulo ----------
{
  const m = criarMundo(fase1);
  ate(m, (x) => x.jogador.noChao || x.tick > 5, () => entrada());
  const y0 = m.jogador.y;
  let topo = y0;
  atualizar(m, entrada({ pular: true, pularApertou: true }));
  for (let i = 0; i < 80; i++) {
    atualizar(m, entrada({ pular: true }));
    topo = Math.min(topo, m.jogador.y);
  }
  const altura = y0 - topo;
  confere(altura >= 34 * K && altura < 40 * K, `pulo inteiro sobe ${altura.toFixed(1)} px (precisa vencer 2 blocos = ${2 * T} e não 3 = ${3 * T})`);
}

// ---------- 2. sem caixa, o muro de 3 blocos não passa ----------
{
  const m = criarMundo(fase1);
  m.caixas = [];
  const chegouAoMuro = corre(m, 40 * T, 1500);
  confere(!chegouAoMuro && !m.morreu && m.jogador.x > 20 * T && m.jogador.x + m.jogador.w <= 24 * T + 1, `sem caixa a personagem atravessa o lago mas não passa do muro (parou em x=${m.jogador.x.toFixed(0)})`);
}

// ---------- 3. a fase inteira ----------
{
  const m = criarMundo(fase1);
  const j = () => m.jogador;
  const [c1, c2] = m.caixas;
  const pePos = () => j().y + j().h;
  // sobe pulando pra direita até o pé ficar na altura pedida (só pula enquanto estiver abaixo dela)
  const sobeEm = (alturaPe, max = 200) =>
    ate(m, () => Math.abs(pePos() - alturaPe) < 0.5 && j().noChao, (mm) => entrada({ dir: true, pular: true, pularApertou: mm.jogador.noChao && pePos() > alturaPe + 1 }), max);

  // trecho 1: degraus e pedras sobre o lago (pulando, sem caixa)
  confere(corre(m, 15 * T, 900), `atravessa o lago de pedra em pedra (x=${j().x.toFixed(0)})`);

  // trecho 2: pega a primeira caixa e empurra a segunda até o pé do muro
  ate(m, () => j().x + j().w >= c1.x - 0.5, () => entrada({ dir: true }), 300);
  atualizar(m, entrada({ pegarApertou: true }));
  confere(j().carregando === c1, 'pega a primeira caixa');
  ate(m, () => c2.x >= 23 * T - 0.1, () => entrada({ dir: true }), 900);
  confere(c2.x >= 23 * T - 0.1 && c2.x < 23 * T + 1 && j().carregando === c1, `empurra a segunda caixa até o pé do muro com a primeira nas mãos (x=${c2.x.toFixed(1)})`);
  confere(sobeEm(c2.y), 'sobe na segunda caixa carregando a primeira');
  confere(sobeEm(6 * T) && j().carregando === c1, 'sobe no topo do muro (3 blocos) sem largar a caixa');

  // trecho 3: desce andando, pula a água com a caixa e solta no botão de peso
  ate(m, () => pePos() >= 9 * T - 0.5 && j().noChao, () => entrada({ dir: true }), 200);
  confere(corre(m, 30 * T, 600) && !m.morreu && j().carregando === c1, `desce do muro e pula a água de 2 blocos com a caixa (x=${j().x.toFixed(0)})`);
  confere(!m.portaTemp, 'porta fechada antes de pôr a caixa no botão');
  atualizar(m, entrada({ pegarApertou: true }));
  ate(m, () => c1.vy === 0, () => entrada(), 60);
  confere(m.portaTemp && !m.portaAberta, 'a caixa no botão de peso abre a porta');

  // pula a caixa, passa pela porta e chega na saída
  corre(m, 99 * T, 900, true);
  confere(m.portaTemp && m.venceu, 'a porta fica aberta (a caixa segue no botão) e a personagem chega na saída');
}

// ---------- 4. a água reinicia ----------
{
  const m = criarMundo(fase1);
  m.jogador.x = 10 * T + 3 * K; // no vão entre duas pedras do lago (coluna 10)
  m.jogador.y = 5 * T - m.jogador.h;
  ate(m, (mm) => mm.morreu, () => entrada(), 120);
  confere(m.morreu, 'cair na água marca a fase pra reiniciar');
}

// ---------- 5. botão de peso: só a caixa abre, e a porta fecha quando ela sai ----------
{
  const m = criarMundo(fase1);
  m.caixas[0].x = 31 * T; // em cima do botão de peso
  m.caixas[0].y = 8 * T;
  ate(m, (mm) => mm.portaTemp, () => entrada(), 60);
  confere(m.portaTemp, 'uma caixa em cima do botão de peso abre a porta');
  m.caixas[0].x = 29 * T;
  ate(m, () => false, () => entrada(), 5);
  confere(!m.portaTemp, 'tirando a caixa de cima do botão a porta fecha de novo');
  const n = criarMundo(fase1);
  n.caixas = [];
  n.jogador.x = 31 * T + 6 * K;
  n.jogador.y = 9 * T - n.jogador.h;
  ate(n, () => false, () => entrada(), 30);
  confere(!n.portaTemp && !n.portaAberta, 'só a personagem em cima do botão de peso não abre a porta');
}

// ---------- 6. pegar e soltar ----------
{
  const m = criarMundo(fase1);
  const [c1] = m.caixas;
  m.jogador.x = 15 * T; // depois do lago (o trecho do lago já é testado acima)
  ate(m, (mm) => mm.jogador.noChao, () => entrada(), 30);
  // anda até encostar na primeira caixa
  ate(m, () => m.jogador.x + m.jogador.w >= c1.x - 0.5, () => entrada({ dir: true }), 300);
  atualizar(m, entrada({ pegarApertou: true }));
  confere(m.jogador.carregando === c1, 'pegar a caixa encostada');
  // anda um pouco com ela e solta
  for (let i = 0; i < 20; i++) atualizar(m, entrada({ esq: true }));
  atualizar(m, entrada({ pegarApertou: true }));
  confere(!m.jogador.carregando && !c1.carregada, 'soltar a caixa');
  for (let i = 0; i < 20; i++) atualizar(m, entrada());
  confere(Math.abs(c1.y + T - 9 * T) < 0.5, 'a caixa solta cai no chão');
}

// ---------- 7. pegar ficou mais folgado ----------
{
  const m = criarMundo(fase1);
  const [c1, c2] = m.caixas;
  m.jogador.x = 15 * T;
  ate(m, (mm) => mm.jogador.noChao, () => entrada(), 30);
  const j = m.jogador;
  // a caixa está atrás (personagem virada pro outro lado) e a 6 px de distância
  j.dir = 1;
  c1.x = j.x - c1.w - 6 * K;
  c2.x = 30 * T; // longe
  ate(m, () => false, () => entrada(), 5);
  atualizar(m, entrada({ pegarApertou: true }));
  confere(j.carregando === c1 && j.dir === -1, 'pega a caixa que está atrás, a uns 6 px, virando pra ela');
  // solta em cima de outra caixa que está na frente
  c2.x = j.x - T + 0 * K;
  c2.y = 8 * T;
  j.dir = -1;
  atualizar(m, entrada({ pegarApertou: true }));
  ate(m, () => false, () => entrada(), 40);
  confere(!j.carregando && Math.abs(c1.y + T - c2.y) < 0.5, `solta a caixa em cima da outra quando a frente está ocupada (y=${c1.y.toFixed(0)})`);
  // longe demais não pega
  const n = criarMundo(fase1);
  n.jogador.x = 15 * T;
  ate(n, (mm) => mm.jogador.noChao, () => entrada(), 30);
  n.caixas[0].x = n.jogador.x + n.jogador.w + 14 * K;
  n.caixas[0].y = 8 * T;
  atualizar(n, entrada({ pegarApertou: true }));
  confere(!n.jogador.carregando, 'caixa a 14 px não é pega (precisa estar ao alcance)');
}

if (falhas) {
  console.error(`\n${falhas} verificação(ões) falharam`);
  process.exit(1);
}
console.log('\ntudo certo');
