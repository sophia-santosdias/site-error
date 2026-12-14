// Backend do editor de capitulos + comentarios/reacoes/views do site, com banco
// Postgres proprio no jarvis (substitui o Supabase). Unica dependencia externa: "pg".
//
// Faz tres coisas:
//   1. Serve os arquivos estaticos do site (substitui o "python -m http.server" nos testes).
//   2. Expoe rotas /api/... que a autora usa pelo editor pra salvar rascunho, atualizar
//      um capitulo que ja existe, publicar ou excluir um capitulo.
//   3. Expoe rotas /api/public/... (comentarios, reacoes, visualizacoes) e /api/auth/...
//      (login/logout da autora), ligadas ao banco Postgres (server/schema.sql).
//
// Autenticacao: login proprio (e-mail + senha, hash com scrypt do Node) gera um token de
// sessao guardado na tabela "sessions". Todo pedido de escrita manda esse token; o servidor
// confere no banco se ele e valido antes de aceitar.

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { URL } = require("url");
const { Pool } = require("pg");
const { conferirSenha } = require("./auth-hash");

const ROOT = path.join(__dirname, ".."); // raiz do site (onde ficam error/, css/, js/)
const DRAFTS_DIR = path.join(__dirname, "data", "drafts");
const PORT = process.env.PORT || 8787;
const SESSAO_DIAS = 30;

let cfg = {};
try {
  cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
} catch (e) {
  console.warn("Aviso: server/config.json nao encontrado. Copie server/config.example.json e preencha.");
}

const pool = new Pool(cfg.database || {});

fs.mkdirSync(DRAFTS_DIR, { recursive: true });

// ---------- sessao ----------
async function criarSessao(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSAO_DIAS * 24 * 60 * 60 * 1000);
  await pool.query("insert into sessions (token, user_id, expires_at) values ($1, $2, $3)", [token, userId, expiresAt]);
  return token;
}
// Confere o token de sessao no banco. Retorna o usuario (autora) ou null.
async function autorPorToken(token) {
  if (!token) return null;
  const r = await pool.query(
    "select u.id, u.email, u.name from sessions s join users u on u.id = s.user_id where s.token = $1 and s.expires_at > now()",
    [token]
  );
  return r.rows[0] || null;
}

// Manda pro GitHub o que foi escrito pelo editor (os capítulos ficam só no disco do jarvis
// até alguém rodar isso; ver botão "Sincronizar com GitHub" no editor).
function gitSync() {
  execFileSync("git", ["add", "-A"], { cwd: ROOT });
  let commitou = true;
  try {
    execFileSync("git", ["commit", "-m", "Sincronizar capitulos (via editor)"], { cwd: ROOT });
  } catch (e) {
    const saida = String((e.stdout || "") + (e.stderr || ""));
    if (!/nothing to commit|nada a submeter/i.test(saida)) throw e;
    commitou = false;
  }
  execFileSync("git", ["push"], { cwd: ROOT });
  return commitou;
}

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
    // css/js/html mudam o tempo todo aqui; sem isso o navegador guarda cópia antiga
    // por conta própria e não busca a nova mesmo depois de "limpar cache".
    const semCache = ext === ".css" || ext === ".js" || ext === ".html";
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": semCache ? "no-cache" : "public, max-age=3600"
    });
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
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  if (!pathname.startsWith("/api/")) {
    return serveStatic(req, res, pathname);
  }

  try {
    // ---------- listar rascunhos ----------
    if (pathname === "/api/drafts" && req.method === "GET") {
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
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
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      if (!nomeSeguro(mDraftGet[1])) return sendJson(res, 400, { erro: "slug inválido" });
      const fp = path.join(DRAFTS_DIR, mDraftGet[1] + ".json");
      if (!fs.existsSync(fp)) return sendJson(res, 404, { erro: "rascunho não encontrado" });
      return sendJson(res, 200, JSON.parse(fs.readFileSync(fp, "utf8")));
    }

    // ---------- salvar rascunho (cria ou substitui) ----------
    if (pathname === "/api/drafts" && req.method === "POST") {
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      const body = await readBody(req);
      if (!nomeSeguro(body.slug)) return sendJson(res, 400, { erro: "slug inválido (só letras, números, - e _)" });
      const registro = { titulo: body.titulo || "", conteudo: body.conteudo || "", atualizadoEm: new Date().toISOString() };
      fs.writeFileSync(path.join(DRAFTS_DIR, body.slug + ".json"), JSON.stringify(registro, null, 2));
      return sendJson(res, 200, { ok: true });
    }

    // ---------- atualizar capítulo que já existe ----------
    const mUpdate = pathname.match(/^\/api\/chapters\/([^/]+)$/);
    if (mUpdate && req.method === "PUT") {
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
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
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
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
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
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

    // ---------- login da autora ----------
    if (pathname === "/api/auth/login" && req.method === "POST") {
      const body = await readBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const r = await pool.query("select id, password_hash, name from users where email = $1", [email]);
      const user = r.rows[0];
      if (!user || !conferirSenha(String(body.password || ""), user.password_hash)) {
        return sendJson(res, 401, { erro: "e-mail ou senha incorretos" });
      }
      const token = await criarSessao(user.id);
      return sendJson(res, 200, { token: token, name: user.name });
    }

    // ---------- logout da autora ----------
    if (pathname === "/api/auth/logout" && req.method === "POST") {
      const token = getToken(req);
      if (token) await pool.query("delete from sessions where token = $1", [token]);
      return sendJson(res, 200, { ok: true });
    }

    // ---------- comentários: listar (público) ----------
    if (pathname === "/api/public/comments" && req.method === "GET") {
      const chapterId = parsed.searchParams.get("chapter_id") || "";
      const paraParam = parsed.searchParams.get("paragraph_index");
      if (!nomeSeguro(chapterId, 20)) return sendJson(res, 400, { erro: "chapter_id inválido" });
      const campos = "id, chapter_id, paragraph_index, author, body, parent_id, is_author, created_at";
      const r = paraParam != null
        ? await pool.query(
            "select " + campos + " from comments where chapter_id = $1 and paragraph_index = $2 order by created_at asc",
            [chapterId, parseInt(paraParam, 10) || 0]
          )
        : await pool.query(
            "select " + campos + " from comments where chapter_id = $1 order by created_at asc",
            [chapterId]
          );
      return sendJson(res, 200, r.rows);
    }

    // ---------- comentários: leitor comenta (público, sem login) ----------
    if (pathname === "/api/public/comments" && req.method === "POST") {
      const body = await readBody(req);
      const chapterId = String(body.chapter_id || "");
      const author = String(body.author || "").trim();
      const texto = String(body.body || "").trim();
      const paraIdx = Number.isInteger(body.paragraph_index) ? body.paragraph_index : -1;
      if (!nomeSeguro(chapterId, 20)) return sendJson(res, 400, { erro: "chapter_id inválido" });
      if (author.length < 1 || author.length > 50) return sendJson(res, 400, { erro: "nome inválido" });
      if (texto.length < 1 || texto.length > 2000) return sendJson(res, 400, { erro: "comentário inválido" });
      const r = await pool.query(
        "insert into comments (chapter_id, paragraph_index, author, body) values ($1, $2, $3, $4) returning id, created_at",
        [chapterId, paraIdx, author, texto]
      );
      return sendJson(res, 200, { id: r.rows[0].id, created_at: r.rows[0].created_at });
    }

    // ---------- comentários: resposta da autora ----------
    if (pathname === "/api/comments/reply" && req.method === "POST") {
      const autor = await autorPorToken(getToken(req));
      if (!autor) return sendJson(res, 401, { erro: "não autorizada" });
      const body = await readBody(req);
      const chapterId = String(body.chapter_id || "");
      const texto = String(body.body || "").trim();
      const paraIdx = Number.isInteger(body.paragraph_index) ? body.paragraph_index : -1;
      const parentId = Number(body.parent_id);
      if (!nomeSeguro(chapterId, 20)) return sendJson(res, 400, { erro: "chapter_id inválido" });
      if (!Number.isInteger(parentId)) return sendJson(res, 400, { erro: "parent_id inválido" });
      if (texto.length < 1 || texto.length > 2000) return sendJson(res, 400, { erro: "resposta inválida" });
      try {
        const r = await pool.query(
          "insert into comments (chapter_id, paragraph_index, author, body, parent_id, is_author) " +
          "values ($1, $2, $3, $4, $5, true) returning id, created_at",
          [chapterId, paraIdx, autor.name, texto, parentId]
        );
        return sendJson(res, 200, { id: r.rows[0].id, created_at: r.rows[0].created_at });
      } catch (e) {
        return sendJson(res, 400, { erro: "resposta inválida (comentário original não encontrado ou não é raiz)" });
      }
    }

    // ---------- comentários: apagar (autora) ----------
    const mComment = pathname.match(/^\/api\/comments\/(\d+)$/);
    if (mComment && req.method === "DELETE") {
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      await pool.query("delete from comments where id = $1", [Number(mComment[1])]);
      return sendJson(res, 200, { ok: true });
    }

    // ---------- reações: listar (público) ----------
    if (pathname === "/api/public/reactions" && req.method === "GET") {
      const chapterId = parsed.searchParams.get("chapter_id") || "";
      if (!nomeSeguro(chapterId, 20)) return sendJson(res, 400, { erro: "chapter_id inválido" });
      const r = await pool.query(
        "select emoji, count(*)::int as total from reactions where chapter_id = $1 group by emoji",
        [chapterId]
      );
      return sendJson(res, 200, r.rows);
    }

    // ---------- reações: reagir (público) ----------
    if (pathname === "/api/public/reactions" && req.method === "POST") {
      const body = await readBody(req);
      const chapterId = String(body.chapter_id || "");
      const emoji = String(body.emoji || "");
      if (!nomeSeguro(chapterId, 20)) return sendJson(res, 400, { erro: "chapter_id inválido" });
      if (["💔", "😭", "👀", "🔥", "🥺", "❤️"].indexOf(emoji) === -1) return sendJson(res, 400, { erro: "emoji inválido" });
      await pool.query("insert into reactions (chapter_id, emoji) values ($1, $2)", [chapterId, emoji]);
      return sendJson(res, 200, { ok: true });
    }

    // ---------- visualizações: ler contagem (público) ----------
    if (pathname === "/api/public/views" && req.method === "GET") {
      const chapterId = parsed.searchParams.get("chapter_id") || "";
      if (!nomeSeguro(chapterId, 20)) return sendJson(res, 400, { erro: "chapter_id inválido" });
      const r = await pool.query("select count(*)::int as total from views where chapter_id = $1", [chapterId]);
      return sendJson(res, 200, { total: r.rows[0].total });
    }

    // ---------- visualizações: registrar (público) ----------
    if (pathname === "/api/public/views" && req.method === "POST") {
      const body = await readBody(req);
      const chapterId = String(body.chapter_id || "");
      if (!nomeSeguro(chapterId, 20)) return sendJson(res, 400, { erro: "chapter_id inválido" });
      await pool.query("insert into views (chapter_id) values ($1)", [chapterId]);
      return sendJson(res, 200, { ok: true });
    }

    // ---------- computador da Lorena: arquivos (público, só leitura por enquanto) ----------
    if (pathname === "/api/public/pc-arquivos" && req.method === "GET") {
      const r = await pool.query(
        "select id, pasta_pai, nome, tipo, conteudo, caminho_imagem from pc_arquivos order by pasta_pai nulls first, ordem, nome"
      );
      return sendJson(res, 200, r.rows);
    }

    // ---------- computador da Lorena: diário (público, só leitura por enquanto) ----------
    if (pathname === "/api/public/pc-diario" && req.method === "GET") {
      const autores = (await pool.query("select id, nome from pc_diario_autores order by ordem, nome")).rows;
      const entradas = (await pool.query(
        "select id, autor_id, data, titulo, paginas from pc_diario_entradas order by autor_id, ordem"
      )).rows;
      const porAutor = {};
      entradas.forEach(function (e) {
        (porAutor[e.autor_id] = porAutor[e.autor_id] || []).push(e);
      });
      const resultado = autores.map(function (a) {
        return { id: a.id, nome: a.nome, entradas: porAutor[a.id] || [] };
      });
      return sendJson(res, 200, resultado);
    }

    // ---------- sincronizar capítulos com o GitHub ----------
    if (pathname === "/api/sync" && req.method === "POST") {
      if (!(await autorPorToken(getToken(req)))) return sendJson(res, 401, { erro: "não autorizada" });
      try {
        const commitou = gitSync();
        return sendJson(res, 200, { ok: true, commitou: commitou });
      } catch (e) {
        return sendJson(res, 500, { erro: "falha ao sincronizar: " + String((e && e.message) || e) });
      }
    }

    return sendJson(res, 404, { erro: "rota não encontrada" });
  } catch (e) {
    return sendJson(res, 500, { erro: String((e && e.message) || e) });
  }
});

server.listen(PORT, function () {
  console.log("Backend do editor rodando em http://127.0.0.1:" + PORT);
});
