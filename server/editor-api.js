// Backend minimo do editor de capitulos — sem dependencias externas (so Node puro),
// de proposito, pra dar pra rodar no jarvis so com o Node instalado, sem "npm install".
//
// Faz duas coisas:
//   1. Serve os arquivos estaticos do site (substitui o "python -m http.server" nos testes).
//   2. Expoe rotas /api/... que a autora usa pelo editor pra salvar rascunho, atualizar
//      um capitulo que ja existe, ou publicar um capitulo novo.
//
// Autenticacao: todo pedido de escrita manda o token da autora (o mesmo token que o
// Supabase ja devolve no login do site). Este servidor NAO confia em nada que vem do
// navegador sem conferir: ele pergunta pro proprio Supabase "esse token e de verdade,
// e e da autora?" antes de deixar escrever qualquer arquivo.

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const ROOT = path.join(__dirname, ".."); // raiz do site (onde ficam error/, css/, js/)
const DRAFTS_DIR = path.join(__dirname, "data", "drafts");
const PORT = process.env.PORT || 8787;

let cfg = {};
try {
  cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
} catch (e) {
  console.warn("Aviso: server/config.json nao encontrado. Crie um com:");
  console.warn('{ "supabaseUrl": "https://SEUPROJETO.supabase.co", "supabaseAnonKey": "SUA_CHAVE_ANON" }');
}

fs.mkdirSync(DRAFTS_DIR, { recursive: true });

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    let data = "";
    req.on("data", function (chunk) {
      data += chunk;
      if (data.length > 5 * 1024 * 1024) req.destroy(); // trava em 5MB, capitulo nao chega nem perto disso
    });
    req.on("end", function () {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

function getToken(req) {
  const h = req.headers.authorization || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1] : "";
}

// Confirma com o Supabase que o token pertence a autora (app_metadata.role === "author").
function verificarAutora(token) {
  return new Promise(function (resolve) {
    if (!token || !cfg.supabaseUrl || !cfg.supabaseAnonKey) return resolve(false);
    let u;
    try { u = new URL(cfg.supabaseUrl.replace(/\/$/, "") + "/auth/v1/user"); } catch (e) { return resolve(false); }
    const reqOpts = {
      hostname: u.hostname, path: u.pathname, method: "GET",
      headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + token }
    };
    const r = https.request(reqOpts, function (resp) {
      let data = "";
      resp.on("data", function (c) { data += c; });
      resp.on("end", function () {
        try {
          const user = JSON.parse(data);
          resolve(resp.statusCode === 200 && !!user.app_metadata && user.app_metadata.role === "author");
        } catch (e) { resolve(false); }
      });
    });
    r.on("error", function () { resolve(false); });
    r.end();
  });
}

// slug/arquivo só pode ter letras, números, - e _ — bloqueia qualquer tentativa de sair da pasta
function nomeSeguro(s, maxLen) {
  return typeof s === "string" && new RegExp("^[A-Za-z0-9_-]{1," + (maxLen || 64) + "}$").test(s);
}
function arquivoTxtSeguro(s) {
  return typeof s === "string" && /^[A-Za-z0-9_-]{1,40}\.txt$/.test(s);
}

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8"
};

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith("/")) rel += "index.html";
  const full = path.normalize(path.join(ROOT, rel));
  if (!full.startsWith(ROOT)) { res.writeHead(403); res.end("proibido"); return; }
  fs.readFile(full, function (err, data) {
    if (err) { res.writeHead(404); res.end("nao encontrado"); return; }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer(async function (req, res) {
  const parsed = new URL(req.url, "http://localhost");
  const pathname = parsed.pathname;

  // CORS liberado só pra facilitar teste local (site e backend em portas diferentes).
  // Quando for pro jarvis, isso pode ficar restrito a um domínio só.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  if (!pathname.startsWith("/api/")) {
    return serveStatic(req, res, pathname);
  }

  try {
    // ---------- listar rascunhos ----------
    if (pathname === "/api/drafts" && req.method === "GET") {
      if (!(await verificarAutora(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      const arquivos = fs.readdirSync(DRAFTS_DIR).filter(function (f) { return f.endsWith(".json"); });
      const lista = arquivos.map(function (f) {
        const d = JSON.parse(fs.readFileSync(path.join(DRAFTS_DIR, f), "utf8"));
        return { slug: f.replace(/\.json$/, ""), titulo: d.titulo || "", atualizadoEm: d.atualizadoEm };
      });
      return sendJson(res, 200, lista);
    }

    // ---------- carregar um rascunho ----------
    const mDraftGet = pathname.match(/^\/api\/drafts\/([^/]+)$/);
    if (mDraftGet && req.method === "GET") {
      if (!(await verificarAutora(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      if (!nomeSeguro(mDraftGet[1])) return sendJson(res, 400, { erro: "slug inválido" });
      const fp = path.join(DRAFTS_DIR, mDraftGet[1] + ".json");
      if (!fs.existsSync(fp)) return sendJson(res, 404, { erro: "rascunho não encontrado" });
      return sendJson(res, 200, JSON.parse(fs.readFileSync(fp, "utf8")));
    }

    // ---------- salvar rascunho (cria ou substitui) ----------
    if (pathname === "/api/drafts" && req.method === "POST") {
      if (!(await verificarAutora(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      const body = await readBody(req);
      if (!nomeSeguro(body.slug)) return sendJson(res, 400, { erro: "slug inválido (só letras, números, - e _)" });
      const registro = { titulo: body.titulo || "", conteudo: body.conteudo || "", atualizadoEm: new Date().toISOString() };
      fs.writeFileSync(path.join(DRAFTS_DIR, body.slug + ".json"), JSON.stringify(registro, null, 2));
      return sendJson(res, 200, { ok: true });
    }

    // ---------- atualizar capítulo que já existe ----------
    const mUpdate = pathname.match(/^\/api\/chapters\/([^/]+)$/);
    if (mUpdate && req.method === "PUT") {
      if (!(await verificarAutora(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      const file = mUpdate[1];
      if (!arquivoTxtSeguro(file)) return sendJson(res, 400, { erro: "nome de arquivo inválido" });
      const body = await readBody(req);
      const chaptersJsonPath = path.join(ROOT, "error", "chapters", "chapters.json");
      const lista = JSON.parse(fs.readFileSync(chaptersJsonPath, "utf8"));
      if (!lista.some(function (c) { return c.file === file; })) {
        return sendJson(res, 404, { erro: "esse capítulo não está cadastrado em chapters.json; use publicar" });
      }
      fs.writeFileSync(path.join(ROOT, "error", "chapters", file), body.conteudo || "", "utf8");
      return sendJson(res, 200, { ok: true });
    }

    // ---------- excluir capítulo ----------
    if (mUpdate && req.method === "DELETE") {
      if (!(await verificarAutora(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      const file = mUpdate[1];
      if (!arquivoTxtSeguro(file)) return sendJson(res, 400, { erro: "nome de arquivo inválido" });
      const chaptersJsonPath = path.join(ROOT, "error", "chapters", "chapters.json");
      const lista = JSON.parse(fs.readFileSync(chaptersJsonPath, "utf8"));
      const idx = lista.findIndex(function (c) { return c.file === file; });
      if (idx === -1) return sendJson(res, 404, { erro: "esse capítulo não está cadastrado em chapters.json" });
      lista.splice(idx, 1);
      fs.writeFileSync(chaptersJsonPath, JSON.stringify(lista, null, 2) + "\n", "utf8");
      try { fs.unlinkSync(path.join(ROOT, "error", "chapters", file)); } catch (e) {}
      return sendJson(res, 200, { ok: true });
    }

    // ---------- publicar capítulo novo ----------
    if (pathname === "/api/chapters" && req.method === "POST") {
      if (!(await verificarAutora(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      const body = await readBody(req);
      if (!arquivoTxtSeguro(body.file || "")) return sendJson(res, 400, { erro: "nome de arquivo inválido" });
      if (!body.id || !body.title) return sendJson(res, 400, { erro: "faltou id ou title" });
      if (!nomeSeguro(String(body.id), 20)) return sendJson(res, 400, { erro: "id inválido" });
      const chaptersJsonPath = path.join(ROOT, "error", "chapters", "chapters.json");
      const lista = JSON.parse(fs.readFileSync(chaptersJsonPath, "utf8"));
      if (lista.some(function (c) { return c.id === body.id || c.file === body.file; })) {
        return sendJson(res, 409, { erro: "já existe um capítulo com esse id ou arquivo" });
      }
      fs.writeFileSync(path.join(ROOT, "error", "chapters", body.file), body.conteudo || "", "utf8");
      lista.push({ id: String(body.id), title: body.title, file: body.file });
      fs.writeFileSync(chaptersJsonPath, JSON.stringify(lista, null, 2) + "\n", "utf8");
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { erro: "rota não encontrada" });
  } catch (e) {
    return sendJson(res, 500, { erro: String((e && e.message) || e) });
  }
});

server.listen(PORT, function () {
  console.log("Backend do editor rodando em http://127.0.0.1:" + PORT);
});
