// Configurações COMPARTILHADAS por todas as histórias do site.
// Título, sinopse e demais dados de cada história ficam em <historia>/story.js.
// Para desenvolvimento local: copie este arquivo como js/config.local.js
// e preencha url e anonKey lá. O arquivo config.local.js é ignorado pelo git.
window.SITE_CONFIG = {
  // Nome da autora: aparece nas respostas aos comentários (ao lado do selo "autora")
  author: {
    name: "usuária anônima",      // seu nome / apelido
    avatar: ""           // caminho para uma foto (ex: "img/autora.jpg") — deixe "" para usar inicial
  },

  // Comentários/reações/visualizações, via backend próprio (server/editor-api.js).
  // Enquanto "enabled" for false, essa seção não aparece no site (nem tenta chamar a API).
  comments: {
    enabled: false
  }
};
