// Carrega os PNGs de sprites/ (a lista vem de sprites/manifest.json) e a fonte de bitmap.
// Tudo é relativo a este arquivo, então funciona em qualquer pasta do site.

const BASE = new URL('./sprites/', import.meta.url);

function carregarImagem(nome) {
  return new Promise((ok, falhou) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => falhou(new Error('Não achei o sprite ' + nome));
    img.src = new URL(nome + '.png', BASE).href;
  });
}

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Não consegui abrir ' + url);
  return r.json();
}

export async function carregarAssets() {
  const [nomes, fonteInfo, paleta] = await Promise.all([
    json(new URL('manifest.json', BASE)),
    json(new URL('fonte.json', BASE)),
    json(new URL('./palette.json', import.meta.url)),
  ]);
  const imgs = {};
  await Promise.all([...nomes, 'fonte'].map(async (n) => (imgs[n] = await carregarImagem(n))));

  const cores = {};
  for (const [letra, c] of Object.entries(paleta.cores)) cores[letra] = c.hex;

  // a fonte é desenhada em "cal" (W); pra cada cor usada, guarda uma cópia tingida
  const tingidas = {};
  function fontePara(letra) {
    if (tingidas[letra]) return tingidas[letra];
    const src = imgs.fonte;
    const cv = document.createElement('canvas');
    cv.width = src.width;
    cv.height = src.height;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = cores[letra];
    g.fillRect(0, 0, cv.width, cv.height);
    return (tingidas[letra] = cv);
  }

  function largura(texto) {
    return texto.length * fonteInfo.largura;
  }

  // x, y: canto de cima à esquerda do texto, em pixels do jogo (sempre inteiros)
  function texto(g, str, x, y, letra = 'K') {
    const atlas = fontePara(letra);
    const L = fonteInfo.largura;
    const A = fonteInfo.altura;
    let cx = Math.round(x);
    for (const ch of str.toUpperCase()) {
      const i = fonteInfo.ordem.indexOf(ch);
      if (i > 0) g.drawImage(atlas, i * L, 0, L, A, cx, Math.round(y), L, A);
      cx += L;
    }
  }

  return { imgs, cores, texto, largura, altura: fonteInfo.altura };
}
