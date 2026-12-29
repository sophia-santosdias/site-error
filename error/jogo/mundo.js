// Regras do jogo: física, caixas, botão, porta, água. Sem nada de tela, de propósito,
// pra dar pra testar em script (tools/jogo/teste-fase1.mjs).
//
// Unidades: pixels do jogo (320 x 180) e "ticks" de 1/60 s.
// Movimento em passos de no máximo 1 px por vez, então nada atravessa parede.

export const T = 32; // tamanho do tile, em pixels do jogo
// Tudo que está em pixels abaixo foi calibrado com T = 16 e é multiplicado por E, então
// mudar T muda o tamanho do jogo sem mudar como ele se comporta (as fases são em blocos).
const E = T / 16;

const GRAVIDADE = 0.25 * E;
const QUEDA_MAX = 4.5 * E;
const VEL = 1.2 * E;
const VEL_EMPURRANDO = 0.7 * E;
const PULO = -4.25 * E; // altura do pulo inteiro: ~2,2 blocos (vence 2 blocos, não vence 3)
const TOLERANCIA_BORDA = 5; // ticks em que ainda dá pra pular depois de sair do chão
const BUFFER_PULO = 6; // ticks em que o pulo "espera" o pé tocar o chão

const J_LARG = 10 * E;
const J_ALT = 26 * E; // 52 px: a personagem desenhada à mão tem 28x52 (ampliação 2x do desenho 14x26)

// ---------- criação ----------
export function criarMundo(fase) {
  const grade = fase.mapa.map((l) => [...l]);
  const m = {
    fase,
    cols: grade[0].length,
    rows: grade.length,
    grade,
    jogador: null,
    caixas: [],
    portaAberta: false, // porta aberta de vez (botão 'u')
    portaTemp: false, // porta aberta só enquanto uma caixa pesa num botão 'U'
    venceu: false,
    morreu: false,
    aviso: { texto: '', ticks: 0 },
    tick: 0,
  };
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      const ch = grade[r][c];
      if (ch === 'P') {
        m.jogador = {
          x: c * T + (T - J_LARG) / 2,
          y: (r + 1) * T - J_ALT,
          w: J_LARG,
          h: J_ALT,
          vx: 0,
          vy: 0,
          dir: 1,
          noChao: false,
          tolerancia: 0,
          buffer: 0,
          subindo: false,
          empurrando: false,
          carregando: null,
          animT: 0,
        };
        grade[r][c] = '.';
      } else if (ch === 'x') {
        m.caixas.push({ x: c * T, y: r * T, w: T, h: T, vy: 0, carregada: false, variante: m.caixas.length % 3 });
        grade[r][c] = '.';
      }
    }
  }
  return m;
}

// ---------- geometria ----------
const cruzam = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const EPS = 1e-6;

function tileSolido(m, c, r) {
  if (c < 0 || c >= m.cols || r < 0 || r >= m.rows) return true;
  const ch = m.grade[r][c];
  if (ch === 'c' || ch === 'm') return true;
  if (ch === 'D') return !(m.portaAberta || m.portaTemp);
  return false;
}

function algumTile(m, ret, teste) {
  const c0 = Math.floor(ret.x / T);
  const c1 = Math.floor((ret.x + ret.w - EPS) / T);
  const r0 = Math.floor(ret.y / T);
  const r1 = Math.floor((ret.y + ret.h - EPS) / T);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (teste(m, c, r)) return true;
  return false;
}

const tocaTileSolido = (m, ret) => algumTile(m, ret, tileSolido);
const tocaAgua = (m, ret) => algumTile(m, ret, (mm, c, r) => r >= 0 && r < mm.rows && c >= 0 && c < mm.cols && mm.grade[r][c] === '~');

function caixasQueCruzam(m, ret, ignorar) {
  return m.caixas.filter((b) => b !== ignorar && !b.carregada && cruzam(ret, b));
}

// retângulos do corpo da personagem (e da caixa nas mãos, logo acima da cabeça)
function retsJogador(j) {
  const rs = [{ x: j.x, y: j.y, w: j.w, h: j.h }];
  // a caixa nas mãos bate nas coisas só com a largura do corpo (desenhada mais larga, mas não prende nos cantos de muro)
  if (j.carregando) rs.push({ x: j.x, y: j.y - T, w: j.w, h: T });
  return rs;
}

function colideJogador(m) {
  const j = m.jogador;
  const res = { tile: false, caixas: [] };
  for (const ret of retsJogador(j)) {
    if (tocaTileSolido(m, ret)) res.tile = true;
    for (const b of caixasQueCruzam(m, ret, j.carregando)) if (!res.caixas.includes(b)) res.caixas.push(b);
  }
  return res;
}

// ---------- caixas ----------
function moverCaixaX(m, b, passo, fundo = 0) {
  if (fundo > 4) return false; // fila de caixas muito longa
  b.x += passo;
  if (tocaTileSolido(m, b)) {
    b.x -= passo;
    return false;
  }
  for (const outra of caixasQueCruzam(m, b, b)) {
    if (!moverCaixaX(m, outra, passo, fundo + 1)) {
      b.x -= passo;
      return false;
    }
  }
  return true;
}

function moverCaixaY(m, b, passo) {
  b.y += passo;
  let bateu = tocaTileSolido(m, b) || caixasQueCruzam(m, b, b).length > 0;
  if (!bateu && passo > 0) {
    // caixa caindo não atravessa a personagem
    bateu = retsJogador(m.jogador).some((ret) => cruzam(ret, b));
  }
  if (bateu) {
    b.y -= passo;
    return false;
  }
  return true;
}

function atualizarCaixas(m) {
  for (const b of m.caixas) {
    if (b.carregada) continue;
    b.vy = Math.min(QUEDA_MAX, b.vy + GRAVIDADE);
    if (!andarAte(b.vy, (p) => moverCaixaY(m, b, p))) b.vy = 0;
  }
  // caixa que cai na água afunda
  m.caixas = m.caixas.filter((b) => b.carregada || !tocaAgua(m, { x: b.x + 4 * E, y: b.y + 4 * E, w: b.w - 8 * E, h: b.h - 8 * E }));
}

// ---------- personagem ----------
// Anda "resto" pixels em passos de até 1 px. Se um passo bate em algo, tenta metade, metade
// da metade... até encostar de verdade (sem sobrar frestinha de fração de pixel).
// tentar(passo) devolve true se conseguiu andar esse passo.
function andarAte(resto, tentar) {
  while (resto > EPS) {
    let passo = Math.min(1, resto);
    let andou = false;
    for (let i = 0; i < 5; i++) {
      if (tentar(passo)) {
        andou = true;
        break;
      }
      passo /= 2;
    }
    if (!andou) return false;
    resto -= passo;
  }
  return true;
}

function tentarPassoX(m, passo) {
  const j = m.jogador;
  j.x += passo;
  let col = colideJogador(m);
  if (col.tile) {
    j.x -= passo;
    return false;
  }
  if (col.caixas.length) {
    const ok = col.caixas.every((b) => moverCaixaX(m, b, passo));
    col = colideJogador(m);
    if (ok && !col.tile && !col.caixas.length) {
      j.empurrando = true;
      return true;
    }
    j.x -= passo;
    return false;
  }
  return true;
}

function moverJogadorX(m, dx) {
  const j = m.jogador;
  j.empurrando = false;
  const sinal = Math.sign(dx);
  if (!andarAte(Math.abs(dx), (p) => tentarPassoX(m, sinal * p))) j.vx = 0;
}

function moverJogadorY(m, dy) {
  const j = m.jogador;
  const sinal = Math.sign(dy);
  const livre = andarAte(Math.abs(dy), (p) => {
    j.y += sinal * p;
    const col = colideJogador(m);
    if (col.tile || col.caixas.length) {
      j.y -= sinal * p;
      return false;
    }
    return true;
  });
  if (!livre) j.vy = 0;
}

function temChaoEmbaixo(m) {
  const j = m.jogador;
  j.y += 1;
  const col = colideJogador(m);
  j.y -= 1;
  return col.tile || col.caixas.length > 0;
}

function aviso(m, texto) {
  m.aviso = { texto, ticks: 70 };
}

// Caixa ao alcance: perto do pé (até ~8 px de folga na frente ou atrás, e até meio bloco de
// diferença de altura). Primeiro olha pro lado em que a personagem está virada; se não tem
// nada ali, pega a do outro lado (e vira pra ela).
function caixaPegavel(m) {
  const j = m.jogador;
  const pePosicao = j.y + j.h;
  const achar = (lado) => {
    let melhor = null;
    let menor = Infinity;
    for (const b of m.caixas) {
      if (b.carregada) continue;
      if (Math.abs(b.y + b.h - pePosicao) > 12 * E) continue;
      const folga = lado > 0 ? b.x - (j.x + j.w) : j.x - (b.x + b.w);
      if (folga < -3 * E || folga > 8 * E) continue;
      if (folga < menor) {
        menor = folga;
        melhor = b;
      }
    }
    return melhor;
  };
  const frente = achar(j.dir);
  if (frente) return frente;
  const atras = achar(-j.dir);
  if (atras) j.dir = -j.dir;
  return atras;
}

function pegarOuSoltar(m) {
  const j = m.jogador;
  if (j.carregando) {
    const b = j.carregando;
    // tenta soltar na frente, no nível do pé; depois na frente um bloco acima (em cima de outra
    // caixa ou de um degrau); depois atrás, nos dois níveis
    const semMao = { ...j, carregando: null };
    for (const [lado, alto] of [[j.dir, 0], [j.dir, 1], [-j.dir, 0], [-j.dir, 1]]) {
      const x = lado > 0 ? j.x + j.w : j.x - b.w;
      const alvo = { x, y: j.y + j.h - b.h - alto * T, w: b.w, h: b.h };
      if (tocaTileSolido(m, alvo)) continue;
      if (caixasQueCruzam(m, alvo, b).length) continue;
      if (retsJogador(semMao).some((ret) => cruzam(ret, alvo))) continue;
      b.x = alvo.x;
      b.y = alvo.y;
      b.vy = 0;
      b.carregada = false;
      j.carregando = null;
      return;
    }
    aviso(m, 'Sem espaço');
    return;
  }
  const b = caixaPegavel(m);
  if (!b) return;
  const acima = { x: j.x + j.w / 2 - T / 2, y: j.y - T, w: T, h: T };
  if (tocaTileSolido(m, acima) || caixasQueCruzam(m, acima, b).length) {
    aviso(m, 'Sem espaço');
    return;
  }
  b.carregada = true;
  b.vy = 0;
  j.carregando = b;
}

function posicionarCaixaCarregada(j) {
  if (!j.carregando) return;
  j.carregando.x = j.x + j.w / 2 - T / 2;
  j.carregando.y = j.y - T;
}

// 'u' = botão que abre a porta de vez (personagem ou caixa).
// 'U' = botão de peso: só uma caixa o aperta, e a porta fecha de novo quando a caixa sai.
// Quando a fase tem vários 'U', todos precisam estar apertados ao mesmo tempo.
export function botaoApertado(m, c, r, comJogador) {
  const placa = { x: c * T, y: r * T + 12 * E, w: T, h: 4 * E };
  if (comJogador && retsJogador({ ...m.jogador, carregando: null }).some((ret) => cruzam(ret, placa))) return true;
  return m.caixas.some((b) => !b.carregada && cruzam(b, placa));
}

function todosBotoes(m, tipo, comJogador, todos) {
  let achou = false;
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      if (m.grade[r][c] !== tipo) continue;
      const ap = botaoApertado(m, c, r, comJogador);
      if (todos && !ap) return false;
      if (!todos && ap) return true;
      achou = true;
    }
  }
  return todos ? achou : false;
}

export const botaoPressionado = (m) => todosBotoes(m, 'u', true, false);
export const pesoPressionado = (m) => todosBotoes(m, 'U', false, true);

// a porta de peso não fecha com alguém (ou uma caixa) passando por ela
function algoNaPorta(m) {
  const rets = [...retsJogador(m.jogador), ...m.caixas.filter((b) => !b.carregada)];
  for (let r = 0; r < m.rows; r++)
    for (let c = 0; c < m.cols; c++)
      if (m.grade[r][c] === 'D' && rets.some((ret) => cruzam(ret, { x: c * T, y: r * T, w: T, h: T }))) return true;
  return false;
}

function naSaida(m) {
  const j = m.jogador;
  const cx = j.x + j.w / 2;
  const cy = j.y + j.h / 2;
  const c = Math.floor(cx / T);
  const r = Math.floor(cy / T);
  return m.grade[r] && m.grade[r][c] === 'E';
}

// ---------- um tick de jogo ----------
// entrada: { esq, dir, pular (segurando), pularApertou, pegarApertou }
export function atualizar(m, entrada) {
  m.tick++;
  if (m.aviso.ticks > 0) m.aviso.ticks--;
  if (m.venceu || m.morreu) return;
  const j = m.jogador;

  const andar = (entrada.dir ? 1 : 0) - (entrada.esq ? 1 : 0);
  if (andar) j.dir = andar;

  j.noChao = temChaoEmbaixo(m);
  j.tolerancia = j.noChao ? TOLERANCIA_BORDA : Math.max(0, j.tolerancia - 1);
  j.buffer = entrada.pularApertou ? BUFFER_PULO : Math.max(0, j.buffer - 1);

  if (j.buffer > 0 && j.tolerancia > 0) {
    j.vy = PULO;
    j.buffer = 0;
    j.tolerancia = 0;
    j.noChao = false;
    j.subindo = true;
  }
  if (!entrada.pular && j.subindo && j.vy < 0) {
    j.vy *= 0.45; // soltou o botão: pulo mais curto
    j.subindo = false;
  }
  if (j.vy >= 0) j.subindo = false;

  if (entrada.pegarApertou) pegarOuSoltar(m);

  // horizontal: mais devagar quando empurra
  const vel = j.empurrando ? VEL_EMPURRANDO : VEL;
  j.vx = andar * vel;
  if (j.vx) moverJogadorX(m, j.vx);
  if (!andar) j.empurrando = false;

  // vertical
  j.vy = Math.min(QUEDA_MAX, j.vy + GRAVIDADE);
  moverJogadorY(m, j.vy);

  posicionarCaixaCarregada(j);
  atualizarCaixas(m);
  posicionarCaixaCarregada(j);

  if (andar && j.noChao) j.animT++;
  else if (!andar) j.animT = 0;

  if (!m.portaAberta && botaoPressionado(m)) m.portaAberta = true;
  m.portaTemp = pesoPressionado(m) || (m.portaTemp && algoNaPorta(m));

  if (tocaAgua(m, { x: j.x, y: j.y, w: j.w, h: j.h }) || j.y > m.rows * T + 32 * E) m.morreu = true;
  else if (naSaida(m)) m.venceu = true;
}
