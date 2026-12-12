(function () {
  "use strict";
  // Protótipo de editor de capítulos: edita em "blocos" (parágrafo, tweet, whatsapp...)
  // em vez da sintaxe ::: crua, e gera o .txt no formato que o site já lê.
  // Cobre por enquanto: parágrafo, ponto de vista, separador de cena, tweet (com respostas),
  // whatsapp individual, nota da autora, imagem. Grupo/instagram/story/spotify ficam como
  // "bloco bruto" (texto livre) até ganharem formulário próprio.

  var cfg = window.SITE_CONFIG || {};

  // ---------- auth da autora (igual js/app.js, copiado pq app.js não exporta essas funções) ----------
  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) { return null; }
  }
  var SESSION_KEY = "author_session";
  function readSession() { try { return JSON.parse(store(SESSION_KEY) || "null"); } catch (e) { return null; } }
  function saveSession(s) { store(SESSION_KEY, s ? JSON.stringify(s) : ""); }
  function jwtClaims(token) {
    try { return JSON.parse(atob(String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); }
    catch (e) { return null; }
  }
  function authorLoggedIn() {
    var s = readSession();
    var cl = s && jwtClaims(s.access_token);
    return !!(cl && cl.app_metadata && cl.app_metadata.role === "author");
  }
  function authApi(path, body) {
    var c = cfg.comments || {};
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 10000);
    return fetch(c.url + "/auth/v1/" + path, {
      method: "POST",
      headers: { apikey: c.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify(body || {}), signal: ctrl.signal
    }).then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error("http"); return r; });
  }
  function storeTokens(d) {
    saveSession({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (d.expires_in || 3600) });
  }
  function authorLogin(email, password) {
    return authApi("token?grant_type=password", { email: email, password: password })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        storeTokens(d);
        if (!authorLoggedIn()) { saveSession(null); throw new Error("not author"); }
      });
  }
  // token válido pra chamar o backend (renova pelo refresh_token se estiver perto de expirar)
  function freshToken() {
    var s = readSession();
    if (!s) return Promise.reject(new Error("sem sessão"));
    if (s.expires_at - 60 > Date.now() / 1000) return Promise.resolve(s.access_token);
    return authApi("token?grant_type=refresh_token", { refresh_token: s.refresh_token })
      .then(function (r) { return r.json(); })
      .then(function (d) { storeTokens(d); return d.access_token; })
      .catch(function (e) { saveSession(null); throw e; });
  }

  // ---------- backend do editor (server/editor-api.js) ----------
  // Endereço do backend: enquanto roda local, aponta pra porta do Node; quando migrar
  // pro jarvis, troca só isso (ou configura window.EDITOR_API_BASE no editor.html).
  var API_BASE = typeof window.EDITOR_API_BASE === "string" ? window.EDITOR_API_BASE : "http://127.0.0.1:8787";
  function apiEditor(path, options) {
    return freshToken().then(function (tok) {
      options = options || {};
      options.headers = Object.assign({ Authorization: "Bearer " + tok }, options.headers || {});
      return fetch(API_BASE + path, options).then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) throw new Error(data.erro || "erro no servidor");
          return data;
        });
      });
    });
  }

  // ========================================================================
  // MODELO: cada capítulo é um array de blocos. Tipos:
  // paragrafo{text} | pov{nome} | separador{} | nota{texto} | imagem{caminho,legenda}
  // tweet{nome,handle,data,foto,privada,interativo,texto,img,stats,respostas:[{...}]}
  // whatsapp{contato,foto,fundo,eu,mensagens:[{tipo,autor,texto,hora,fav,status}]}
  // raw{kind,titulo,conteudo}  (grupo, instagram, story, spotify, ou qualquer outro)
  // ========================================================================

  function novoBloco(type) {
    switch (type) {
      case "paragrafo": return { type: "paragrafo", text: "" };
      case "pov": return { type: "pov", nome: "" };
      case "separador": return { type: "separador" };
      case "nota": return { type: "nota", texto: "" };
      case "imagem": return { type: "imagem", caminho: "", legenda: "" };
      case "tweet": return { type: "tweet", nome: "", handle: "", data: "", foto: "", privada: false, interativo: false, texto: "", img: "", stats: "", respostas: [] };
      case "whatsapp": return { type: "whatsapp", contato: "", foto: "", fundo: "", eu: "", mensagens: [] };
      case "grupo": return { type: "grupo", idOrName: "", nomeOverride: "", fotoOverride: "", fundo: "", eu: "", mensagens: [] };
      case "spotify": return { type: "spotify", url: "", legenda: "" };
      case "story": return { type: "story", usuario: "", foto: "", slides: [{ imagem: "", texto: "", hora: "" }] };
      case "raw": return { type: "raw", kind: "grupo", titulo: "", conteudo: "" };
      default: return { type: "raw", kind: type, titulo: "", conteudo: "" };
    }
  }

  // ---------- SERIALIZAÇÃO: blocos -> texto .txt ----------
  function msgLine(m) {
    if (m.tipo === "data") return "= " + m.texto;
    var marcadores = "";
    if (m.tipo === "out" && m.status) marcadores += " | " + m.status;
    if (m.fav) marcadores += " | fav";
    var prefixo;
    if (m.tipo === "out") {
      prefixo = "> ";
    } else {
      var tag = m.autor || "";
      if (m.autorFoto) tag += " :foto " + m.autorFoto;
      if (m.autorCor) tag += " :cor " + m.autorCor;
      prefixo = tag ? "<" + tag + "> " : "< ";
    }
    return prefixo + m.texto + " | " + (m.hora || "") + marcadores;
  }

  function tweetGroupLines(g, isRoot) {
    var header = (isRoot ? "::: tweet " : ":resposta ") +
      [g.nome, g.handle, g.data].filter(function (v) { return v; }).join(" | ") +
      (!isRoot && g.alvo ? " | " + g.alvo : "");
    var lines = [header];
    if (g.foto) lines.push(":foto " + g.foto);
    if (g.privada) lines.push(":privada");
    if (isRoot && g.interativo) lines.push(":respostas");
    if (g.texto) lines.push(g.texto);
    if (g.img) lines.push(":img " + g.img);
    if (g.stats) lines.push("+ " + g.stats);
    return lines;
  }

  function serializeBlock(b) {
    switch (b.type) {
      case "paragrafo": return b.text || "";
      case "pov": return "== Ponto de Vista: " + (b.nome || "") + " ==";
      case "separador": return "---";
      case "nota": return "::: nota\n" + (b.texto || "") + "\n:::";
      case "imagem": return "::: imagem " + (b.caminho || "") + "\n" + (b.legenda || "") + "\n:::";
      case "tweet": {
        var parts = tweetGroupLines(b, true);
        (b.respostas || []).forEach(function (r) {
          parts.push("");
          parts = parts.concat(tweetGroupLines(r, false));
        });
        parts.push(":::");
        return parts.join("\n");
      }
      case "whatsapp": {
        var wlines = ["::: whatsapp " + (b.contato || "")];
        if (b.foto) wlines.push(":foto " + b.foto);
        if (b.fundo) wlines.push(":fundo " + b.fundo);
        if (b.eu) wlines.push(":eu " + b.eu);
        (b.mensagens || []).forEach(function (m) { wlines.push(msgLine(m)); });
        wlines.push(":::");
        return wlines.join("\n");
      }
      case "grupo": {
        var headerParts = [b.idOrName || ""];
        if (b.nomeOverride || b.fotoOverride) {
          headerParts.push(b.nomeOverride || "");
          if (b.fotoOverride) headerParts.push(b.fotoOverride);
        }
        var glines = ["::: grupo " + headerParts.join(" | ")];
        if (b.fundo) glines.push(":fundo " + b.fundo);
        if (b.eu) glines.push(":eu " + b.eu);
        (b.mensagens || []).forEach(function (m) { glines.push(msgLine(m)); });
        glines.push(":::");
        return glines.join("\n");
      }
      case "spotify":
        return "::: spotify " + (b.url || "") + (b.legenda ? "\n" + b.legenda : "") + "\n:::";
      case "story": {
        var slines = ["::: story " + (b.usuario || "")];
        if (b.foto) slines.push(":foto " + b.foto);
        (b.slides || []).forEach(function (s, i) {
          if (i > 0) slines.push(":slide");
          if (s.imagem) slines.push(":imagem " + s.imagem);
          if (s.texto) slines.push(":texto " + s.texto);
          if (s.hora) slines.push(":hora " + s.hora);
        });
        slines.push(":::");
        return slines.join("\n");
      }
      case "raw":
        return "::: " + (b.kind || "grupo") + (b.titulo ? " " + b.titulo : "") + "\n" + (b.conteudo || "") + "\n:::";
      default: return "";
    }
  }

  function serializeChapter(blocks) {
    return blocks.map(serializeBlock).join("\n\n") + "\n";
  }

  // ---------- PARSER: texto .txt -> blocos ----------
  function splitTimeParse(s) {
    var fav = false, status = "";
    var again = true;
    while (again) {
      again = false;
      s = s.replace(/\s+\|\s*(fav|enviada|entregue|lido)\s*$/i, function (_, w) {
        w = w.toLowerCase();
        if (w === "fav") fav = true; else status = w;
        again = true;
        return "";
      });
    }
    var i = s.lastIndexOf(" | ");
    if (i === -1) return { text: s.trim(), time: "", fav: fav, status: status };
    return { text: s.slice(0, i).trim(), time: s.slice(i + 3).trim(), fav: fav, status: status };
  }

  function parseTweetGroupLines(lines) {
    var g = { foto: "", privada: false, interativo: false, texto: "", img: "", stats: "" };
    var textoLinhas = [];
    lines.forEach(function (l) {
      var lt = l.trim();
      var mFoto = lt.match(/^:foto\s+(\S+)$/i);
      var mImg = lt.match(/^:img\s+(\S+)$/i);
      if (mFoto) g.foto = mFoto[1];
      else if (mImg) g.img = mImg[1];
      else if (/^:(?:privada|privado|cadeado)$/i.test(lt)) g.privada = true;
      else if (/^:(?:respostas|comentarios|interativo|comentar)$/i.test(lt)) g.interativo = true;
      else if (/^\+\s/.test(lt)) g.stats = lt.slice(1).trim();
      else textoLinhas.push(l);
    });
    g.texto = textoLinhas.join("\n").trim();
    return g;
  }

  function parseTweetBlock(titulo, inner) {
    var groups = [{ title: titulo, lines: [] }];
    inner.forEach(function (l) {
      var m = l.trim().match(/^:(?:resposta|tweet|post)\s+(.+)$/i);
      if (m) groups.push({ title: m[1].trim(), lines: [] });
      else groups[groups.length - 1].lines.push(l);
    });
    var rootParts = groups[0].title.split("|").map(function (s) { return s.trim(); });
    var root = parseTweetGroupLines(groups[0].lines);
    root.type = "tweet"; root.nome = rootParts[0] || ""; root.handle = rootParts[1] || ""; root.data = rootParts[2] || "";
    root.respostas = groups.slice(1).map(function (g) {
      var parts = g.title.split("|").map(function (s) { return s.trim(); });
      var r = parseTweetGroupLines(g.lines);
      r.nome = parts[0] || ""; r.handle = parts[1] || ""; r.data = parts[2] || ""; r.alvo = parts[3] || "";
      return r;
    });
    return root;
  }

  function parseGrupoBlock(titulo, inner) {
    var parts = titulo.split("|").map(function (s) { return s.trim(); });
    var b = { type: "grupo", idOrName: parts[0] || "", nomeOverride: parts[1] || "", fotoOverride: parts[2] || "", fundo: "", eu: "", mensagens: [] };
    inner.forEach(function (line) {
      var lt = line.trim();
      if (!lt) return;
      var mNome = lt.match(/^:nome\s+(.+)$/i);
      var mFoto = lt.match(/^:foto\s+(\S+)$/i);
      var mFundo = lt.match(/^:(?:fundo|wallpaper)\s+(\S+)$/i);
      var mEu = lt.match(/^:eu\s+(.+)$/i);
      if (mNome) { b.nomeOverride = mNome[1].trim(); return; }
      if (mFoto) { b.fotoOverride = mFoto[1]; return; }
      if (mFundo) { b.fundo = mFundo[1]; return; }
      if (mEu) { b.eu = mEu[1].trim(); return; }
      if (lt.charAt(0) === "=") { b.mensagens.push({ tipo: "data", texto: lt.slice(1).trim() }); return; }
      var mOut = lt.match(/^>\s*(?:Você:?\s*)?(.*)$/i);
      if (mOut) {
        var tOut = splitTimeParse(mOut[1]);
        b.mensagens.push({ tipo: "out", texto: tOut.text, hora: tOut.time, fav: tOut.fav, status: tOut.status });
        return;
      }
      var mIn = lt.match(/^<([^>]+)>\s*(.*)$/);
      if (mIn) {
        var senderRaw = mIn[1].trim();
        var tIn = splitTimeParse(mIn[2]);
        var senderName = senderRaw, senderPhoto = "", senderColor = "";
        var mSenderFoto = senderRaw.match(/:foto\s+(\S+)/i);
        var mSenderCor = senderRaw.match(/:cor\s+(#[a-fA-F0-9]{3,8}|\S+)/i);
        if (mSenderFoto) { senderPhoto = mSenderFoto[1]; senderName = senderName.replace(mSenderFoto[0], ""); }
        if (mSenderCor) { senderColor = mSenderCor[1]; senderName = senderName.replace(mSenderCor[0], ""); }
        senderName = senderName.trim();
        b.mensagens.push({ tipo: "in", autor: senderName, autorFoto: senderPhoto, autorCor: senderColor, texto: tIn.text, hora: tIn.time, fav: tIn.fav });
        return;
      }
      var mInSimple = lt.match(/^<\s*(.*)$/);
      if (mInSimple) {
        var tSimple = splitTimeParse(mInSimple[1]);
        b.mensagens.push({ tipo: "in", texto: tSimple.text, hora: tSimple.time, fav: tSimple.fav });
      }
    });
    return b;
  }

  function parseStoryBlock(titulo, inner) {
    var b = { type: "story", usuario: titulo, foto: "", slides: [{ imagem: "", texto: "", hora: "" }] };
    inner.forEach(function (line) {
      var lt = line.trim();
      if (!lt) return;
      if (/^:slide$/i.test(lt)) { b.slides.push({ imagem: "", texto: "", hora: "" }); return; }
      var cur = b.slides[b.slides.length - 1];
      var m;
      if ((m = lt.match(/^:foto\s+(\S+)$/i))) { b.foto = m[1]; return; }
      if ((m = lt.match(/^:imagem\s+(\S+)$/i))) { cur.imagem = m[1]; return; }
      if ((m = lt.match(/^:texto\s+(.+)$/i))) { cur.texto = m[1]; return; }
      if ((m = lt.match(/^:hora\s+(.+)$/i))) { cur.hora = m[1]; return; }
    });
    return b;
  }

  function parseWhatsappBlock(titulo, inner) {
    var b = { type: "whatsapp", contato: titulo, foto: "", fundo: "", eu: "", mensagens: [] };
    inner.forEach(function (line) {
      var lt = line.trim();
      if (!lt) return;
      var mFoto = lt.match(/^:foto\s+(\S+)$/i);
      var mFundo = lt.match(/^:(?:fundo|wallpaper)\s+(\S+)$/i);
      var mEu = lt.match(/^:eu\s+(.+)$/i);
      if (mFoto) { b.foto = mFoto[1]; return; }
      if (mFundo) { b.fundo = mFundo[1]; return; }
      if (mEu) { b.eu = mEu[1].trim(); return; }
      if (lt.charAt(0) === "=") { b.mensagens.push({ tipo: "data", texto: lt.slice(1).trim() }); return; }
      var m;
      if ((m = lt.match(/^<(?:([^\s>][^>]{0,29})>)?\s*(.*)$/))) {
        var tin = splitTimeParse(m[2]);
        b.mensagens.push({ tipo: "in", autor: m[1] || "", texto: tin.text, hora: tin.time, fav: tin.fav });
      } else if ((m = lt.match(/^>\s*(.*)$/))) {
        var tout = splitTimeParse(m[1]);
        b.mensagens.push({ tipo: "out", texto: tout.text, hora: tout.time, fav: tout.fav, status: tout.status });
      }
    });
    return b;
  }

  function flushTextBuffer(buf, out) {
    var text = buf.join("\n");
    text.split(/\n{2,}/).forEach(function (par) {
      par = par.trim();
      if (!par) return;
      var mPov = par.match(/^==\s*Ponto de Vista:\s*(.+?)\s*==$/i);
      if (mPov) { out.push({ type: "pov", nome: mPov[1] }); return; }
      if (par === "---") { out.push({ type: "separador" }); return; }
      out.push({ type: "paragrafo", text: par });
    });
  }

  function parseChapter(raw) {
    var lines = String(raw || "").replace(/\r/g, "").split("\n");
    var out = [];
    var buf = [];
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(/^:::\s*([\w-]+)\s*(.*)$/);
      if (!m) { buf.push(lines[i]); continue; }
      var inner = [];
      for (i++; i < lines.length && lines[i].trim() !== ":::"; i++) inner.push(lines[i]);
      flushTextBuffer(buf, out); buf = [];
      var kind = m[1].toLowerCase(), titulo = m[2].trim();
      if (kind === "tweet" || kind === "twitter" || kind === "thread") {
        out.push(parseTweetBlock(titulo, inner));
      } else if (kind === "whatsapp") {
        out.push(parseWhatsappBlock(titulo, inner));
      } else if (kind === "grupo" || kind === "whatsapp-grupo" || kind === "wagrupo") {
        out.push(parseGrupoBlock(titulo, inner));
      } else if (kind === "nota") {
        out.push({ type: "nota", texto: inner.join("\n").trim() });
      } else if (kind === "imagem" || kind === "image" || kind === "img") {
        out.push({ type: "imagem", caminho: titulo, legenda: inner.join(" ").trim() });
      } else if (kind === "spotify") {
        out.push({ type: "spotify", url: titulo, legenda: inner.join(" ").trim() });
      } else if (kind === "story" || kind === "stories") {
        out.push(parseStoryBlock(titulo, inner));
      } else {
        out.push({ type: "raw", kind: kind, titulo: titulo, conteudo: inner.join("\n") });
      }
    }
    flushTextBuffer(buf, out);
    return out;
  }

  // ========================================================================
  // UI
  // ========================================================================
  var blocks = [];
  var blocksList = document.getElementById("blocks-list");
  var emptyMsg = document.getElementById("empty-msg");
  var statusText = document.getElementById("status-text");

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "class") n.className = attrs[k]; else n.setAttribute(k, attrs[k]);
    });
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function field(label, value, onInput, multiline) {
    var wrap = el("div", { class: "ed-field" });
    wrap.appendChild(el("label", null, label));
    var input = el(multiline ? "textarea" : "input", multiline ? null : { type: "text" });
    input.value = value || "";
    input.addEventListener("input", function () { onInput(input.value); renderPreview(); });
    wrap.appendChild(input);
    return wrap;
  }

  // ---------- seletor de imagens (lê error/img/manifest.json, gerado por um script) ----------
  var _imgManifest = null;
  function loadImageManifest() {
    if (_imgManifest) return Promise.resolve(_imgManifest);
    return fetch("img/manifest.json").then(function (r) { return r.json(); })
      .then(function (list) { _imgManifest = list; return list; })
      .catch(function () { _imgManifest = []; return []; });
  }

  function openImagePicker(onPick) {
    var overlay = el("div", { class: "ed-picker-overlay" });
    var box = el("div", { class: "ed-picker-box" });
    var head = el("div", { class: "ed-picker-head" });
    head.appendChild(el("span", null, "Escolher imagem"));
    var search = el("input", { type: "text", placeholder: "filtrar por nome ou pasta..." });
    head.appendChild(search);
    var closeBtn = el("button", { type: "button" }, "×");
    closeBtn.addEventListener("click", function () { overlay.remove(); });
    head.appendChild(closeBtn);
    box.appendChild(head);
    var grid = el("div", { class: "ed-picker-grid" });
    box.appendChild(grid);
    overlay.appendChild(box);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
    search.focus();

    loadImageManifest().then(function (list) {
      function paint(filter) {
        grid.innerHTML = "";
        var f = (filter || "").toLowerCase();
        var shown = list.filter(function (p) { return p.toLowerCase().indexOf(f) !== -1; });
        if (!shown.length) { grid.appendChild(el("p", { class: "ed-picker-empty" }, "nenhuma imagem encontrada")); return; }
        shown.forEach(function (path) {
          var item = el("div", { class: "ed-picker-item", title: path });
          var thumbWrap = el("div", { class: "ed-picker-thumb-wrap" });
          thumbWrap.appendChild(el("img", { src: path, loading: "lazy" }));
          item.appendChild(thumbWrap);
          var nome = path.split("/").pop();
          item.appendChild(el("span", null, nome));
          item.addEventListener("click", function () { onPick(path); overlay.remove(); });
          grid.appendChild(item);
        });
      }
      paint("");
      search.addEventListener("input", function () { paint(search.value); });
    });
  }

  function imageField(label, value, onInput) {
    var wrap = el("div", { class: "ed-field" });
    wrap.appendChild(el("label", null, label));
    var row = el("div", { class: "ed-img-field-row" });
    var input = el("input", { type: "text" });
    input.value = value || "";
    input.addEventListener("input", function () { onInput(input.value); syncThumb(); renderPreview(); });
    var thumb = el("img", { class: "ed-img-field-thumb" });
    function syncThumb() { thumb.src = input.value || ""; thumb.style.display = input.value ? "block" : "none"; }
    syncThumb();
    var pickBtn = el("button", { type: "button" }, "Escolher…");
    pickBtn.addEventListener("click", function () {
      openImagePicker(function (path) { input.value = path; onInput(path); syncThumb(); renderPreview(); });
    });
    row.appendChild(thumb); row.appendChild(input); row.appendChild(pickBtn);
    wrap.appendChild(row);
    return wrap;
  }

  function checkbox(label, checked, onChange) {
    var wrap = el("label", { class: "ed-check" });
    var input = el("input", { type: "checkbox" });
    input.checked = !!checked;
    input.addEventListener("change", function () { onChange(input.checked); renderPreview(); });
    wrap.appendChild(input);
    wrap.appendChild(document.createTextNode(label));
    return wrap;
  }

  function renderBlockBody(body, b) {
    if (b.type === "paragrafo") {
      var toolbar = el("div", { class: "ed-par-toolbar" });
      var ta = el("textarea", { class: "ed-par-text" });
      ta.value = b.text || "";
      ta.addEventListener("input", function () { b.text = ta.value; renderPreview(); });
      function wrap(mark) {
        var start = ta.selectionStart, end = ta.selectionEnd;
        var sel = ta.value.slice(start, end) || "texto";
        ta.value = ta.value.slice(0, start) + mark + sel + mark + ta.value.slice(end);
        b.text = ta.value; ta.focus(); renderPreview();
      }
      var bBold = el("button", { type: "button", title: "Negrito" }, "B");
      bBold.addEventListener("click", function () { wrap("**"); });
      var bItal = el("button", { type: "button", title: "Itálico" }, "I");
      bItal.addEventListener("click", function () { wrap("*"); });
      toolbar.appendChild(bBold); toolbar.appendChild(bItal);
      body.appendChild(toolbar); body.appendChild(ta);
    } else if (b.type === "pov") {
      body.appendChild(field("Nome do ponto de vista", b.nome, function (v) { b.nome = v; }));
    } else if (b.type === "separador") {
      body.appendChild(el("p", { style: "color:var(--muted);margin:0;" }, "Marca uma troca de cena (---). Sem campos."));
    } else if (b.type === "nota") {
      body.appendChild(field("Texto da nota", b.texto, function (v) { b.texto = v; }, true));
    } else if (b.type === "imagem") {
      body.appendChild(imageField("Caminho da imagem", b.caminho, function (v) { b.caminho = v; }));
      body.appendChild(field("Legenda (opcional)", b.legenda, function (v) { b.legenda = v; }));
    } else if (b.type === "tweet") {
      renderTweetForm(body, b);
    } else if (b.type === "whatsapp") {
      renderWhatsappForm(body, b);
    } else if (b.type === "grupo") {
      renderGrupoForm(body, b);
    } else if (b.type === "spotify") {
      renderSpotifyForm(body, b);
    } else if (b.type === "story") {
      renderStoryForm(body, b);
    } else if (b.type === "raw") {
      var row = el("div", { class: "ed-row" });
      row.appendChild(field("Tipo (grupo, instagram, story, spotify...)", b.kind, function (v) { b.kind = v; }));
      row.appendChild(field("Título / cabeçalho", b.titulo, function (v) { b.titulo = v; }));
      body.appendChild(row);
      body.appendChild(field("Conteúdo (sintaxe crua)", b.conteudo, function (v) { b.conteudo = v; }, true));
    }
  }

  function renderTweetGroupFields(container, g, isResposta) {
    var row = el("div", { class: "ed-row" });
    row.appendChild(field("Nome", g.nome, function (v) { g.nome = v; }));
    row.appendChild(field("@handle", g.handle, function (v) { g.handle = v; }));
    row.appendChild(field("Data/hora", g.data, function (v) { g.data = v; }));
    container.appendChild(row);
    if (isResposta) container.appendChild(field("Em resposta a @ (opcional)", g.alvo, function (v) { g.alvo = v; }));
    container.appendChild(checkbox("Conta privada (cadeado)", g.privada, function (v) { g.privada = v; }));
    container.appendChild(imageField("Foto de perfil (opcional)", g.foto, function (v) { g.foto = v; }));
    container.appendChild(field("Texto do tweet", g.texto, function (v) { g.texto = v; }, true));
    container.appendChild(imageField("Imagem anexada (opcional)", g.img, function (v) { g.img = v; }));
    container.appendChild(field("Estatísticas (ex.: 1.594 Visualizações · 16 Retweets)", g.stats, function (v) { g.stats = v; }));
  }

  function renderTweetForm(body, b) {
    renderTweetGroupFields(body, b, false);
    body.appendChild(checkbox("Permitir respostas públicas dos leitores", b.interativo, function (v) { b.interativo = v; }));
    var sub = el("div", { class: "ed-sublist" });
    (b.respostas || []).forEach(function (r, idx) {
      var item = el("div", { class: "ed-subitem" });
      var rm = el("button", { type: "button", class: "rm" }, "remover");
      rm.addEventListener("click", function () { b.respostas.splice(idx, 1); renderAll(); });
      item.appendChild(rm);
      renderTweetGroupFields(item, r, true);
      sub.appendChild(item);
    });
    body.appendChild(sub);
    var addBtn = el("button", { type: "button", class: "ed-add-sub" }, "+ resposta na thread");
    addBtn.addEventListener("click", function () {
      b.respostas.push({ nome: "", handle: "", data: "", alvo: "", foto: "", privada: false, texto: "", img: "", stats: "" });
      renderAll();
    });
    body.appendChild(addBtn);
  }

  // reaproveitado pelo WhatsApp individual e pelo grupo; isGrupo liga os campos de
  // foto/cor por remetente (só fazem sentido quando tem mais de um remetente possível).
  function renderMensagensList(body, mensagens, isGrupo) {
    var sub = el("div", { class: "ed-sublist" });
    mensagens.forEach(function (m, idx) {
      var item = el("div", { class: "ed-subitem" });
      var rm = el("button", { type: "button", class: "rm" }, "remover");
      rm.addEventListener("click", function () { mensagens.splice(idx, 1); renderAll(); });
      item.appendChild(rm);

      var r1 = el("div", { class: "ed-row" });
      var tipoWrap = el("div", { class: "ed-field" });
      tipoWrap.appendChild(el("label", null, "Tipo"));
      var sel = el("select");
      [["in", "Recebida"], ["out", "Enviada"], ["data", "Chip de data"]].forEach(function (opt) {
        var o = el("option", { value: opt[0] }, opt[1]);
        if (m.tipo === opt[0]) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener("change", function () { m.tipo = sel.value; renderAll(); });
      tipoWrap.appendChild(sel);
      r1.appendChild(tipoWrap);
      if (m.tipo !== "data") r1.appendChild(field("Hora", m.hora, function (v) { m.hora = v; }));
      item.appendChild(r1);

      item.appendChild(field(m.tipo === "data" ? "Texto do chip" : "Mensagem", m.texto, function (v) { m.texto = v; }, true));

      if (m.tipo === "in") {
        item.appendChild(field(isGrupo ? "Nome do remetente" : "Nome do remetente (deixe vazio pra não mostrar nome — conversa individual normalmente não usa)", m.autor, function (v) { m.autor = v; }));
        if (isGrupo) {
          var rowSender = el("div", { class: "ed-row" });
          rowSender.appendChild(imageField("Foto desse remetente (opcional, senão usa a cadastrada)", m.autorFoto, function (v) { m.autorFoto = v; }));
          rowSender.appendChild(field("Cor do nome (opcional, ex: #25d366)", m.autorCor, function (v) { m.autorCor = v; }));
          item.appendChild(rowSender);
        }
      }
      if (m.tipo === "out") {
        var selWrap = el("div", { class: "ed-field" });
        selWrap.appendChild(el("label", null, "Tique"));
        var selStatus = el("select");
        [["", "Lido (padrão)"], ["entregue", "Entregue"], ["enviada", "Enviada"]].forEach(function (opt) {
          var o = el("option", { value: opt[0] }, opt[1]);
          if ((m.status || "") === opt[0]) o.selected = true;
          selStatus.appendChild(o);
        });
        selStatus.addEventListener("change", function () { m.status = selStatus.value; renderPreview(); });
        selWrap.appendChild(selStatus);
        item.appendChild(selWrap);
      }
      if (m.tipo !== "data") item.appendChild(checkbox("Favoritada (estrelinha)", m.fav, function (v) { m.fav = v; }));

      sub.appendChild(item);
    });
    body.appendChild(sub);
    var addBtn = el("button", { type: "button", class: "ed-add-sub" }, "+ mensagem");
    addBtn.addEventListener("click", function () {
      mensagens.push({ tipo: "in", autor: "", autorFoto: "", autorCor: "", texto: "", hora: "", fav: false, status: "" });
      renderAll();
    });
    body.appendChild(addBtn);
  }

  function renderWhatsappForm(body, b) {
    var row = el("div", { class: "ed-row" });
    row.appendChild(field("Nome do contato", b.contato, function (v) { b.contato = v; }));
    row.appendChild(field("Quem é \"eu\" (dono do celular)", b.eu, function (v) { b.eu = v; }));
    body.appendChild(row);
    var row2 = el("div", { class: "ed-row" });
    row2.appendChild(imageField("Foto do contato (opcional)", b.foto, function (v) { b.foto = v; }));
    row2.appendChild(imageField("Fundo do chat (opcional)", b.fundo, function (v) { b.fundo = v; }));
    body.appendChild(row2);
    renderMensagensList(body, b.mensagens, false);
  }

  // ---------- grupos cadastrados (pra sugerir no campo "ID ou nome do grupo") ----------
  var _gruposDatalistId = "ed-grupos-cadastrados";
  var _gruposCarregados = false;
  function ensureGruposDatalist() {
    if (_gruposCarregados || !window.SiteRenderer) return;
    _gruposCarregados = true;
    window.SiteRenderer.loadPersonagensData().then(function (pData) {
      var vistos = {};
      var dl = document.getElementById(_gruposDatalistId);
      if (!dl) { dl = el("datalist", { id: _gruposDatalistId }); document.body.appendChild(dl); }
      dl.innerHTML = "";
      (pData.nucleos || []).forEach(function (n) {
        var gList = n.grupos ? (Array.isArray(n.grupos) ? n.grupos : [n.grupos]) : (n.grupo ? [n.grupo] : []);
        gList.forEach(function (g) {
          if (g.id && !vistos[g.id]) { vistos[g.id] = true; dl.appendChild(el("option", { value: g.id }, g.nome || g.id)); }
        });
      });
    });
  }

  function renderGrupoForm(body, b) {
    ensureGruposDatalist();
    var row = el("div", { class: "ed-field" });
    row.appendChild(el("label", null, "ID do grupo já cadastrado (ex: manezinhas) ou nome novo pra criar um"));
    var input = el("input", { type: "text", list: _gruposDatalistId });
    input.value = b.idOrName || "";
    input.addEventListener("input", function () { b.idOrName = input.value; renderPreview(); });
    row.appendChild(input);
    body.appendChild(row);

    body.appendChild(field("Nome exibido nessa cena (opcional — troca só aqui, não no cadastro)", b.nomeOverride, function (v) { b.nomeOverride = v; }));
    var row2 = el("div", { class: "ed-row" });
    row2.appendChild(imageField("Foto do grupo nessa cena (opcional)", b.fotoOverride, function (v) { b.fotoOverride = v; }));
    row2.appendChild(imageField("Fundo do chat (opcional)", b.fundo, function (v) { b.fundo = v; }));
    body.appendChild(row2);
    body.appendChild(field("Quem é \"eu\" (dono do celular nessa cena)", b.eu, function (v) { b.eu = v; }));

    renderMensagensList(body, b.mensagens, true);
  }

  function renderSpotifyForm(body, b) {
    body.appendChild(field("Link do Spotify (track, album ou playlist)", b.url, function (v) { b.url = v; }));
    body.appendChild(field("Legenda (opcional)", b.legenda, function (v) { b.legenda = v; }));
  }

  function renderStoryForm(body, b) {
    var row = el("div", { class: "ed-row" });
    row.appendChild(field("Usuário (@...)", b.usuario, function (v) { b.usuario = v; }));
    row.appendChild(imageField("Avatar (opcional, senão usa o do perfil do Instagram)", b.foto, function (v) { b.foto = v; }));
    body.appendChild(row);

    var sub = el("div", { class: "ed-sublist" });
    b.slides.forEach(function (s, idx) {
      var item = el("div", { class: "ed-subitem" });
      var rm = el("button", { type: "button", class: "rm" }, "remover tela");
      rm.addEventListener("click", function () {
        b.slides.splice(idx, 1);
        if (!b.slides.length) b.slides.push({ imagem: "", texto: "", hora: "" });
        renderAll();
      });
      item.appendChild(rm);
      item.appendChild(el("div", { style: "font-size:11px;color:var(--muted);margin-bottom:6px;" }, "Tela " + (idx + 1)));
      item.appendChild(imageField("Imagem", s.imagem, function (v) { s.imagem = v; }));
      item.appendChild(field("Texto sobre a imagem (opcional)", s.texto, function (v) { s.texto = v; }));
      item.appendChild(field("Hora (ex: 2h)", s.hora, function (v) { s.hora = v; }));
      sub.appendChild(item);
    });
    body.appendChild(sub);
    var addBtn = el("button", { type: "button", class: "ed-add-sub" }, "+ tela");
    addBtn.addEventListener("click", function () {
      b.slides.push({ imagem: "", texto: "", hora: "" });
      renderAll();
    });
    body.appendChild(addBtn);
  }

  var TIPO_LABEL = {
    paragrafo: "Parágrafo", pov: "Ponto de vista", separador: "Separador de cena",
    tweet: "Tweet", whatsapp: "WhatsApp", grupo: "Grupo de WhatsApp",
    nota: "Nota da autora", imagem: "Imagem", spotify: "Spotify", story: "Story", raw: "Bloco bruto"
  };

  function renderBlocksList() {
    blocksList.innerHTML = "";
    emptyMsg.hidden = blocks.length > 0;
    blocks.forEach(function (b, idx) {
      var wrap = el("div", { class: "ed-block", "data-idx": String(idx) });
      var head = el("div", { class: "ed-block-head", "data-type": b.type });
      head.style.cursor = "pointer";
      head.title = "Clique pra ir até esse trecho na pré-visualização";
      head.addEventListener("click", function (e) {
        if (e.target.closest(".ed-block-actions")) return;
        jumpPreviewTo(idx);
      });
      head.appendChild(el("span", { class: "tipo" }, TIPO_LABEL[b.type] || b.type));
      var actions = el("div", { class: "ed-block-actions" });
      var up = el("button", { type: "button" }, "↑");
      up.addEventListener("click", function () { if (idx > 0) { blocks.splice(idx - 1, 0, blocks.splice(idx, 1)[0]); renderAll(); } });
      var down = el("button", { type: "button" }, "↓");
      down.addEventListener("click", function () { if (idx < blocks.length - 1) { blocks.splice(idx + 1, 0, blocks.splice(idx, 1)[0]); renderAll(); } });
      var del = el("button", { type: "button", class: "del" }, "excluir");
      del.addEventListener("click", function () { blocks.splice(idx, 1); renderAll(); });
      actions.appendChild(up); actions.appendChild(down); actions.appendChild(del);
      head.appendChild(actions);
      wrap.appendChild(head);
      var body = el("div", { class: "ed-block-body" });
      renderBlockBody(body, b);
      wrap.appendChild(body);
      blocksList.appendChild(wrap);
    });
  }

  // ---------- preview: reaproveita o render de verdade (js/app.js + css/style.css) ----------
  // dentro de um <iframe> isolado (error/preview-frame.html), pra ficar idêntico ao site publicado
  // — inclusive os blocos que ainda não têm formulário próprio (grupo, instagram, spotify, story).
  var previewFrame = document.getElementById("preview-frame");
  var previewReady = false;

  function markPreviewReady() {
    if (previewReady) return;
    previewReady = true;
    renderPreview();
  }
  previewFrame.addEventListener("load", markPreviewReady);
  // em rede real (ao contrário do localhost), o <iframe> às vezes termina de carregar
  // antes desse script rodar — o evento "load" passa batido e nunca mais dispara.
  // Então checamos aqui também se ele já tinha terminado.
  (function checkIfAlreadyLoaded() {
    try {
      var doc = previewFrame.contentDocument;
      if (doc && doc.readyState === "complete" && doc.getElementById("pv-root")) {
        markPreviewReady();
      }
    } catch (e) {}
  })();

  // Renderiza cada bloco em uma chamada separada (em vez do capítulo inteiro de uma vez),
  // e marca o resultado de cada um com data-idx — assim dá pra pular direto pro trecho certo
  // clicando na barra do bloco, em vez de tentar acompanhar a rolagem (que nunca batia certinho).
  function renderPreview() {
    if (!previewReady || !window.SiteRenderer) return;
    Promise.all([
      window.SiteRenderer.loadPersonagensData(),
      window.SiteRenderer.loadInstagramData()
    ]).then(function (res) {
      var doc = previewFrame.contentDocument;
      var root = doc && doc.getElementById("pv-root");
      if (!root) return;
      root.innerHTML = "";
      var article = doc.createElement("article");
      article.className = "chapter";
      blocks.forEach(function (b, idx) {
        var raw = serializeBlock(b);
        if (!raw.trim()) return;
        var node = window.SiteRenderer.renderText(raw, "preview-" + idx, res[0], res[1]);
        doc.adoptNode(node);
        node.dataset.idx = String(idx);
        article.appendChild(node);
      });
      root.appendChild(article);
    });
  }

  function renderAll() { renderBlocksList(); renderPreview(); }

  // ---------- clique na barra do bloco pula a pré-visualização pro trecho dele ----------
  var blocksCol = document.getElementById("blocks-col");
  function jumpPreviewTo(idx) {
    if (!previewReady) return;
    var doc = previewFrame.contentDocument;
    var target = doc.querySelector('[data-idx="' + idx + '"]');
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  document.querySelectorAll("[data-add]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      blocks.push(novoBloco(btn.getAttribute("data-add")));
      renderAll();
    });
  });

  // ---------- carregar / exportar capítulos ----------
  var chapterSelect = document.getElementById("chapter-select");
  var currentFile = "";

  fetch("chapters/chapters.json").then(function (r) { return r.json(); }).then(function (list) {
    chapterSelect.appendChild(el("option", { value: "" }, "— novo capítulo —"));
    list.forEach(function (c) {
      chapterSelect.appendChild(el("option", { value: c.file }, c.title + " (" + c.file + ")"));
    });
  }).catch(function () { statusText.textContent = "não consegui ler chapters.json"; });

  document.getElementById("btn-load").addEventListener("click", function () {
    var file = chapterSelect.value;
    if (!file) { blocks = []; currentFile = ""; renderAll(); return; }
    currentFile = file;
    statusText.textContent = "carregando " + file + "...";
    fetch("chapters/" + encodeURIComponent(file)).then(function (r) { return r.text(); }).then(function (txt) {
      blocks = parseChapter(txt);
      statusText.textContent = blocks.length + " blocos carregados de " + file;
      renderAll();
    }).catch(function () { statusText.textContent = "erro ao carregar " + file; });
  });

  // ---------- salvar rascunho / atualizar / publicar (via server/editor-api.js) ----------
  var draftSlug = "";

  document.getElementById("btn-draft").addEventListener("click", function () {
    if (!draftSlug) {
      var sugestao = (currentFile || "capitulo").replace(/\.txt$/, "");
      draftSlug = prompt("Nome pra esse rascunho (só letras, números, - e _):", sugestao) || "";
      draftSlug = draftSlug.trim();
      if (!draftSlug) return;
    }
    statusText.textContent = "salvando rascunho...";
    apiEditor("/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: draftSlug, titulo: currentFile || draftSlug, conteudo: serializeChapter(blocks) })
    }).then(function () {
      statusText.textContent = "rascunho \"" + draftSlug + "\" salvo";
    }).catch(function (e) {
      statusText.textContent = "erro ao salvar rascunho: " + e.message;
    });
  });

  document.getElementById("btn-update").addEventListener("click", function () {
    if (!currentFile) {
      statusText.textContent = "carregue um capítulo já publicado antes de atualizar (pra capítulo novo, use Publicar)";
      return;
    }
    if (!confirm("Isso substitui o conteúdo publicado de " + currentFile + ". Continuar?")) return;
    statusText.textContent = "atualizando " + currentFile + "...";
    apiEditor("/api/chapters/" + encodeURIComponent(currentFile), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conteudo: serializeChapter(blocks) })
    }).then(function () {
      statusText.textContent = currentFile + " atualizado";
    }).catch(function (e) {
      statusText.textContent = "erro ao atualizar: " + e.message;
    });
  });

  document.getElementById("btn-publish").addEventListener("click", function () {
    var id = (prompt("ID do capítulo novo (só letras, números, - e _, ex: 5):") || "").trim();
    if (!id) return;
    var title = (prompt("Título do capítulo:") || "").trim();
    if (!title) return;
    var file = (prompt("Nome do arquivo (ex: 05.txt):", id.replace(/\D/g, "").padStart(2, "0") + ".txt") || "").trim();
    if (!file) return;
    statusText.textContent = "publicando " + file + "...";
    apiEditor("/api/chapters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: id, title: title, file: file, conteudo: serializeChapter(blocks) })
    }).then(function () {
      currentFile = file;
      statusText.textContent = file + " publicado (adicionado ao chapters.json)";
    }).catch(function (e) {
      statusText.textContent = "erro ao publicar: " + e.message;
    });
  });

  document.getElementById("btn-delete").addEventListener("click", function () {
    if (!currentFile) {
      statusText.textContent = "carregue um capítulo já publicado antes de excluir";
      return;
    }
    if (!confirm("Isso apaga " + currentFile + " de vez (arquivo e entrada em chapters.json). Continuar?")) return;
    if (!confirm("Tem certeza? Não tem como desfazer.")) return;
    statusText.textContent = "excluindo " + currentFile + "...";
    apiEditor("/api/chapters/" + encodeURIComponent(currentFile), { method: "DELETE" }).then(function () {
      statusText.textContent = currentFile + " excluído";
      var opt = chapterSelect.querySelector('option[value="' + currentFile + '"]');
      if (opt) opt.remove();
      currentFile = "";
      blocks = [];
      renderAll();
    }).catch(function (e) {
      statusText.textContent = "erro ao excluir: " + e.message;
    });
  });

  // ---------- login ----------
  var gate = document.getElementById("login-gate");
  var appEl = document.getElementById("editor-app");
  function showApp() { gate.hidden = true; appEl.hidden = false; }

  if (authorLoggedIn()) showApp();

  document.getElementById("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var notice = document.getElementById("login-notice");
    notice.textContent = "Entrando...";
    authorLogin(document.getElementById("login-email").value.trim(), document.getElementById("login-pass").value)
      .then(showApp)
      .catch(function () { notice.textContent = "Não foi possível entrar (confira e-mail/senha, ou se js/config.local.js está preenchido)."; });
  });

  document.getElementById("btn-logout").addEventListener("click", function () {
    saveSession(null);
    location.reload();
  });
})();
