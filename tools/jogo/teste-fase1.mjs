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
  let x = 0;
  ate(m, (mm) => mm.jogador.x > 150 * K, () => {
    const pular = true;
    const apertou = m.jogador.noChao;
    return entrada({ dir: true, pular, pularApertou: apertou });
  }, 600);
  confere(m.jogador.x < 176 * K, `sem caixa a personagem não passa do muro (parou em x=${m.jogador.x.toFixed(0)})`);
}

// ---------- 3. a fase inteira ----------
{
  const m = criarMundo(fase1);
  const quadro = (cond) => cond;
  const j = () => m.jogador;
  const [c1, c2] = m.caixas;

  // empurra as duas caixas até o pé do muro
  ate(m, () => c2.x >= 10 * T - 0.1, () => entrada({ dir: true }), 900);
  confere(c2.x >= 10 * T - 0.1 && c2.x < 10 * T + 1, `caixa empurrada até o pé do muro (x=${c2.x.toFixed(1)})`);

  // sobe: caixa 1, caixa 2, topo do muro
  const topoMuro = 6 * T;
  const pePos = () => j().y + j().h;
  const sobeEm = (alturaPe, max = 200) =>
    ate(m, () => Math.abs(pePos() - alturaPe) < 0.5 && j().noChao, (mm) => entrada({ dir: true, pular: true, pularApertou: mm.jogador.noChao }), max);
  confere(sobeEm(c1.y), 'sobe na primeira caixa');
  confere(sobeEm(c2.y), 'sobe na segunda caixa');
  confere(sobeEm(topoMuro), 'sobe no topo do muro (3 blocos) usando a caixa como degrau');

  // desce do outro lado e anda até perto da água
  ate(m, () => j().x > 258 * K && j().noChao, () => entrada({ dir: true }), 600);
  const naAguaAntes = m.morreu;
  confere(!naAguaAntes, `chegou à beira da água (x=${j().x.toFixed(0)})`);

  // pula a água
  let pulou = false;
  ate(m, () => j().x > 310 * K && j().noChao, (mm) => {
    const quer = mm.jogador.noChao && mm.jogador.x + 10 * K >= 268 * K;
    return entrada({ dir: true, pular: true, pularApertou: quer });
  }, 300);
  confere(!m.morreu && j().x > 304 * K, `pulou a água de 2 tiles (x=${j().x.toFixed(0)})`);

  // botão abre a porta
  confere(!m.portaAberta, 'porta ainda fechada antes do botão');
  ate(m, () => m.portaAberta, () => entrada({ dir: true }), 400);
  confere(m.portaAberta, 'pisar no botão abre a porta');

  // continua até a saída e confere que a porta fica aberta
  ate(m, () => m.venceu, () => entrada({ dir: true }), 900);
  confere(m.portaAberta && m.venceu, 'porta continua aberta e a personagem chega na saída');
}

// ---------- 4. a água reinicia ----------
{
  const m = criarMundo(fase1);
  m.jogador.x = 17 * T + 3 * K;
  m.jogador.y = 8 * T - m.jogador.h;
  ate(m, (mm) => mm.morreu, () => entrada(), 120);
  confere(m.morreu, 'cair na água marca a fase pra reiniciar');
}

// ---------- 5. caixa em cima do botão também abre a porta ----------
{
  const m = criarMundo(fase1);
  m.caixas[0].x = 22 * T;
  m.caixas[0].y = 8 * T;
  ate(m, (mm) => mm.portaAberta, () => entrada(), 60);
  confere(m.portaAberta, 'uma caixa em cima do botão abre a porta');
}

// ---------- 6. pegar e soltar ----------
{
  const m = criarMundo(fase1);
  const [c1] = m.caixas;
  ate(m, () => c1.x > 6 * T && false, () => entrada(), 3);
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

if (falhas) {
  console.error(`\n${falhas} verificação(ões) falharam`);
  process.exit(1);
}
console.log('\ntudo certo');
