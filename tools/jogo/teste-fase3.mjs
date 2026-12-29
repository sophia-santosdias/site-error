// Joga a fase 3 (dois andares) sozinho, só com a lógica, pra provar que dá pra vencer.
// Uso: node tools/jogo/teste-fase3.mjs

import { criarMundo, atualizar, T } from '../../error/jogo/mundo.js';
import { fase3 } from '../../error/jogo/fase3.js';

const K = T / 16;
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
const pePos = (m) => j(m).y + j(m).h;
const solido = (m, c, r) => {
  const ch = m.grade[r] && m.grade[r][c];
  return ch === 'c' || ch === 'm' || (ch === 'D' && !(m.portaAberta || m.portaTemp));
};
// anda na direção dada e pula quando há parede à frente, buraco ou caixa no caminho
function corre(m, ateX, { max = 1500, dir = 1, pulaCaixa = false } = {}) {
  for (let i = 0; i < max; i++) {
    const p = j(m);
    if ((dir > 0 ? p.x >= ateX : p.x <= ateX) && p.noChao) return true;
    if (m.morreu || m.venceu) return false;
    const borda = dir > 0 ? p.x + p.w + 4 : p.x - 4;
    const frente = Math.floor(borda / T);
    const pe = Math.floor((p.y + p.h - 1) / T);
    const cabeca = Math.floor((p.y + 4) / T);
    const caixaAFrente =
      pulaCaixa &&
      m.caixas.some((b) => {
        if (b.carregada || b.y >= p.y + p.h || b.y + T <= p.y + p.h - 4) return false;
        const folga = dir > 0 ? b.x - (p.x + p.w) : p.x - (b.x + b.w);
        return folga >= -1 && folga < 8 * K;
      });
    const parede = solido(m, frente, pe) || solido(m, frente, cabeca) || caixaAFrente;
    const semChao = !solido(m, frente, pe + 1) && !solido(m, Math.floor((dir > 0 ? p.x + p.w - 1 : p.x) / T), pe + 1);
    atualizar(m, ent({ [dir > 0 ? 'dir' : 'esq']: true, pular: true, pularApertou: p.noChao && (parede || semChao) }));
  }
  return false;
}
// encosta numa caixa (do lado em que está a caminhar) e pega
function pega(m, c, dir) {
  ate(m, () => (dir > 0 ? j(m).x + j(m).w >= c.x - 0.5 : j(m).x <= c.x + T + 0.5) && j(m).noChao, () => ent(dir > 0 ? { dir: true } : { esq: true }), 500);
  atualizar(m, ent({ pegarApertou: true }));
  return j(m).carregando === c;
}

// ---------- a fase inteira ----------
{
  const m = criarMundo(fase3);
  const [cA, cB] = m.caixas;
  confere(m.caixas.length === 2, 'fase 3: duas caixas');

  // viagem 1: caixa A pela escada, por cima do piso, até o botão de cima
  confere(pega(m, cA, 1), 'pega a primeira caixa');
  confere(corre(m, 20 * T, { pulaCaixa: true }) && !m.morreu && j(m).carregando === cA && pePos(m) <= 5 * T + 1, `sobe a água e a escada com a caixa e chega no piso de cima (x=${j(m).x.toFixed(0)}, pé em ${(pePos(m) / T).toFixed(1)})`);
  confere(corre(m, 39.2 * T) && !m.morreu && j(m).carregando === cA, `atravessa o piso de cima (buraco e pilar) com a caixa (x=${j(m).x.toFixed(0)})`);
  atualizar(m, ent({ pegarApertou: true }));
  ate(m, () => cA.vy === 0, () => ent(), 60);
  confere(!m.portaTemp, 'só um botão apertado: a porta continua fechada');

  // volta pra buscar a segunda (anda pra esquerda no piso de cima e desce a escada)
  confere(corre(m, 8 * T, { dir: -1, pulaCaixa: false }) && !m.morreu, `volta pelo piso de cima, desce a escada e pula a água (x=${j(m).x.toFixed(0)})`);
  confere(pega(m, cB, -1), 'pega a segunda caixa');

  // viagem 2: B sobe, vai até o buraco e é solta nele
  confere(corre(m, 20 * T, { pulaCaixa: true }) && !m.morreu && pePos(m) <= 5 * T + 1, 'sobe a escada com a segunda caixa');
  ate(m, () => j(m).x + j(m).w >= 26 * T + 2 * K, () => ent({ dir: true }), 400);
  atualizar(m, ent({ pegarApertou: true }));
  ate(m, () => cB.vy === 0 && cB.y > 8 * T, () => ent(), 120);
  confere(!j(m).carregando && Math.abs(cB.y + T - 9 * T) < 0.5, `solta a caixa no buraco e ela cai no corredor (y=${cB.y.toFixed(0)})`);

  // desce pelo buraco (anda pra direita e cai), passa pro lado esquerdo da caixa (pulando por
  // cima se for preciso) e empurra até o botão de baixo
  const xCaixaSolta = cB.x;
  ate(m, () => pePos(m) >= 9 * T - 0.5 && j(m).noChao, () => ent({ dir: true }), 200);
  confere(!m.morreu && cB.x === xCaixaSolta, 'a caixa fica no lugar quando a personagem cai do lado dela');
  if (j(m).x + j(m).w > cB.x) corre(m, cB.x - 3 * T, { dir: -1, pulaCaixa: true });
  confere(!m.morreu && pePos(m) >= 9 * T - 0.5 && j(m).x + j(m).w <= cB.x, 'fica atrás da caixa, no corredor');
  ate(m, () => m.portaTemp, () => ent({ dir: true }), 1500);
  confere(m.portaTemp && !m.portaAberta, `a caixa chega ao botão de baixo e a porta abre (x da caixa=${cB.x.toFixed(0)})`);

  // sai do corredor pulando a caixa e vai até a saída
  corre(m, 99 * T, { max: 2500, pulaCaixa: true });
  confere(m.venceu && !m.morreu, 'passa pela porta e chega na saída');
}

// ---------- só a caixa de baixo não basta ----------
{
  const m = criarMundo(fase3);
  m.caixas = [m.caixas[0]];
  m.caixas[0].x = 44 * T;
  m.caixas[0].y = 8 * T;
  ate(m, () => false, () => ent(), 40);
  confere(!m.portaTemp, 'um botão só (o de baixo) não abre a porta');
}

// ---------- sem caixa, o piso de cima não se alcança ----------
{
  const m = criarMundo(fase3);
  m.caixas = [];
  corre(m, 60 * T, { max: 900 });
  confere(!m.venceu && j(m).x + j(m).w <= 50 * T + 1, 'sem caixas a porta fechada barra o caminho');
}

if (falhas) {
  console.error(`\n${falhas} verificação(ões) falharam`);
  process.exit(1);
}
console.log('\ntudo certo');
