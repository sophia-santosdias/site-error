// Hash de senha com scrypt (embutido no Node, sem biblioteca extra).
// Usado pelo editor-api.js (conferir login) e pelo criar-usuario.js (cadastro).
const crypto = require("crypto");

function hashSenha(senha) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(senha, salt, 64).toString("hex");
  return salt + ":" + hash;
}

function conferirSenha(senha, armazenado) {
  const partes = String(armazenado || "").split(":");
  if (partes.length !== 2) return false;
  const hashTentativa = crypto.scryptSync(senha, partes[0], 64);
  const hashSalvo = Buffer.from(partes[1], "hex");
  return hashTentativa.length === hashSalvo.length && crypto.timingSafeEqual(hashTentativa, hashSalvo);
}

module.exports = { hashSenha, conferirSenha };
