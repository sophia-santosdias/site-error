// Dados da história "Error 404". Mescla com a config compartilhada (js/config.js).
window.SITE_CONFIG = Object.assign(window.SITE_CONFIG || {}, {
  title: "ERROR 404",
  subtitle: "~PAGE~ PHOTO NOT FOUND",
  sinopse: [
    "\"Lo, eu amo sua voz, amo seu jeito, amo o que a gente tem, mas eu cansei de namorar uma tela estática\".",
    "Depois de dez meses, Eduarda conhece quase tudo sobre a mulher por quem está apaixonada.",
    "Tudo, exceto a verdade."
  ],
  // Tweets ficam sempre claros, qualquer que seja o tema. Estes @ ficam escuros (ex.: a Lorena).
  // O @ é o do tweet raiz (1ª linha do bloco ::: tweet Nome | @usuario | data).
  darkTweetHandles: ["@prostradinha"],
  // Prefixo das chaves no Supabase e no localStorage (vazio = mantém os dados já existentes do Error)
  idPrefix: ""
});
