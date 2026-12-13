// Cria (ou atualiza a senha de) uma conta com acesso de autora.
// Uso: node server/criar-usuario.js email@exemplo.com "senha" "Nome exibido"
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { hashSenha } = require("./auth-hash");

const [, , email, senha, nome] = process.argv;
if (!email || !senha) {
  console.error('Uso: node server/criar-usuario.js email@exemplo.com "senha" "Nome exibido"');
  process.exit(1);
}

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
const pool = new Pool(cfg.database || {});

pool.query(
  "insert into users (email, password_hash, name) values ($1, $2, $3) " +
  "on conflict (email) do update set password_hash = excluded.password_hash, name = excluded.name",
  [email.trim().toLowerCase(), hashSenha(senha), nome || "Autora"]
).then(function () {
  console.log("Conta pronta: " + email);
  return pool.end();
}).catch(function (e) {
  console.error("Erro:", e.message);
  process.exit(1);
});
