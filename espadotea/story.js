// Dados da história "Espadotea". Mescla com a config compartilhada (js/config.js).
window.SITE_CONFIG = Object.assign(window.SITE_CONFIG || {}, {
  title: "ESPADOTEA",
  subtitle: "",
  sinopse: [],
  // Prefixo das chaves no Supabase e no localStorage (evita misturar com outras histórias)
  idPrefix: "esp-"
});
