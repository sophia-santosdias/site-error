(function () {
  "use strict";

  var BUILD_VER = window.BUILD_VER || "";
  var _bv = BUILD_VER ? "?v=" + BUILD_VER : "";

  var cfg = window.SITE_CONFIG;
  // Prefixo por história: separa comentários/reações/views (backend próprio) e o progresso (localStorage)
  // entre histórias. Vazio na história "Error" para manter os dados já existentes.
  var P = cfg.idPrefix || "";
  var view = document.getElementById("view");
  var progress = document.getElementById("progress");
  var chapters = [];

  // ---------- armazenamento (preferências e progresso) ----------
  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) { return null; }
  }
  function readSet() {
    try { return JSON.parse(store(P + "read") || "[]"); } catch (e) { return []; }
  }
  function markRead(id) {
    var s = readSet();
    if (s.indexOf(id) === -1) { s.push(id); store(P + "read", JSON.stringify(s)); }
  }

  // ---------- helpers de DOM (sem innerHTML => sem XSS) ----------
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // Converte **negrito** e *itálico* em nós de DOM.
  function inline(parent, text) {
    text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).forEach(function (part) {
      if (!part) return;
      if (part.indexOf("**") === 0 && part.length > 4) parent.appendChild(el("strong", null, part.slice(2, -2)));
      else if (part.charAt(0) === "*" && part.length > 2) parent.appendChild(el("em", null, part.slice(1, -1)));
      else parent.appendChild(document.createTextNode(part));
    });
  }

  // Igual a inline(), mas o "\n" literal (barra + n) vira quebra de linha dentro do balão do WhatsApp.
  function waInline(parent, text) {
    String(text).split("\\n").forEach(function (part, i) {
      if (i > 0) parent.appendChild(document.createElement("br"));
      inline(parent, part);
    });
  }

  // Separa " | 14:32" do final de uma linha.
  // Aceita também "| fav" no fim (mensagem favoritada): "texto | 22:29 | fav"
  // e o estado dos tiques das mensagens enviadas: "| enviada" (1 cinza), "| entregue" (2 cinzas); sem marcador = lido (2 azuis).
  // Os marcadores podem vir em qualquer ordem depois do horário.
  function splitTime(s) {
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

  // ::: whatsapp Contato
  //   :foto https://url.jpg             (opcional — foto de perfil)
  //   < recebida | 14:32      <Fulano> recebida (grupo)      > enviada | 14:33      = Hoje
  function renderWhatsapp(title, lines) {
    // extrai :foto, :fundo e :eu (quem está na 1ª pessoa do chat)
    var photoUrl = "";
    var bgUrl = "";
    var euNome = "";
    var contentLines = [];
    lines.forEach(function (line) {
      var m = line.trim().match(/^:foto\s+(\S+)$/i);
      var mf = line.trim().match(/^:(?:fundo|wallpaper)\s+(\S+)$/i);
      var me = line.trim().match(/^:eu\s+(.+)$/i);
      if (m) { photoUrl = m[1]; }
      else if (mf) { bgUrl = mf[1]; }
      else if (me) { euNome = me[1].trim(); }
      else { contentLines.push(line); }
    });

    // Conversa individual usa o mesmo card do grupo (cabeçalho, fundo fixo com rolagem, balões escuros e barra de mensagem)
    var msgs = [];
    contentLines.forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var m, t;
      if (line.charAt(0) === "=") {
        msgs.push({ tipo: "data", texto: line.slice(1).trim() });
      } else if ((m = line.match(/^<(?:([^\s>][^>]{0,29})>)?\s*(.*)$/))) {
        t = splitTime(m[2]);
        msgs.push({ tipo: "in", autor: m[1] || "", texto: t.text, hora: t.time, fav: t.fav });
      } else if ((m = line.match(/^>\s*(.*)$/))) {
        t = splitTime(m[1]);
        msgs.push({ tipo: "out", texto: t.text, hora: t.time, fav: t.fav, status: t.status });
      } else {
        msgs.push({ tipo: "data", texto: line });
      }
    });
    return renderWhatsappGrupo({
      nome: title || "Conversa",
      foto: photoUrl,
      fundo: bgUrl,
      eu: euNome,
      individual: true,
      mensagens: msgs
    });
  }
  // Aceita só caminhos relativos do site ou URLs https (bloqueia javascript:, data:, etc.)
  function safeImgSrc(u) {
    u = (u || "").trim();
    if (!u) return "";
    if (/^https:\/\//i.test(u)) return u;
    if (/^[a-z][a-z0-9+.\-]*:/i.test(u) || u.indexOf("//") === 0) return "";
    return u;
  }

  // "[sticker img/stickers/gato.webp]" -> "img/stickers/gato.webp" (ou "" se não for sticker)
  function stickerSrc(text) {
    var m = (text || "").trim().match(/^\[sticker\s+([^\]\s]+)\]$/i);
    return m ? safeImgSrc(m[1]) : "";
  }

  // "[foto img/whatsapp/jantar.jpg] Legenda opcional" -> { src, caption } (ou null)
  function photoParts(text) {
    var m = (text || "").trim().match(/^\[foto\s+([^\]\s]+)\]\s*([\s\S]*)$/i);
    if (!m) return null;
    var src = safeImgSrc(m[1]);
    return src ? { src: src, caption: m[2].trim() } : null;
  }

  function photoEl(src) {
    return el("img", { "class": "wa-photo", src: src, alt: "Foto enviada", loading: "lazy" });
  }

  // Cache de personagens e grupos
  var _personagensCache = null;
  function loadPersonagensData() {
    if (_personagensCache) return Promise.resolve(_personagensCache);
    return fetch("personagens.json" + _bv)
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function (nucleos) {
        var gruposById = {};
        var sendersMap = {}; // autor_lower -> { foto, cor }

        var defaultColors = ["#b842bd", "#8fa31e", "#2196f3", "#e67e22", "#e91e63", "#00bcd4", "#9c27b0", "#4caf50"];
        var colorIdx = 0;

        nucleos.forEach(function (n) {
          if (n.personagens) {
            n.personagens.forEach(function (p) {
              var c = defaultColors[colorIdx % defaultColors.length];
              colorIdx++;
              if (p.nome) {
                var kName = p.nome.toLowerCase();
                sendersMap[kName] = { foto: p.foto, cor: c };
                var firstWord = kName.split(/\s+/)[0];
                if (!sendersMap[firstWord]) sendersMap[firstWord] = { foto: p.foto, cor: c };
              }
              // "apelido" (texto) e/ou "apelidos" (lista): todos viram remetentes válidos no WhatsApp
              var apelidos = [].concat(p.apelido || [], p.apelidos || []);
              apelidos.forEach(function (ap) {
                var kAp = String(ap).toLowerCase();
                if (kAp && !sendersMap[kAp]) sendersMap[kAp] = { foto: p.foto, cor: c };
              });
            });
          }
          var gList = n.grupos ? (Array.isArray(n.grupos) ? n.grupos : [n.grupos]) : (n.grupo ? [n.grupo] : []);
          gList.forEach(function (g) {
            if (g.id) gruposById[g.id.toLowerCase()] = g;
            if (g.nome) gruposById[g.nome.toLowerCase()] = g;

            if (g.mensagens) {
              g.mensagens.forEach(function (m) {
                if (m.autor) {
                  var k = m.autor.toLowerCase();
                  if (!sendersMap[k] || m.foto || m.autor_cor) {
                    sendersMap[k] = {
                      foto: m.foto || (sendersMap[k] ? sendersMap[k].foto : ""),
                      cor: m.autor_cor || (sendersMap[k] ? sendersMap[k].cor : "#25d366")
                    };
                  }
                }
              });
            }
          });
        });

        _personagensCache = {
          nucleos: nucleos,
          gruposById: gruposById,
          sendersMap: sendersMap
        };
        return _personagensCache;
      })
      .catch(function () {
        return { nucleos: [], gruposById: {}, sendersMap: {} };
      });
  }

  var WA_WALLPAPERS = {
    "lorena": "img/personagens/apresentacao/wallpaper-ferette.webp",
    "ferette": "img/personagens/apresentacao/wallpaper-ferette.webp",
    "duda": "img/personagens/apresentacao/wallpaper-fragoso.webp",
    "eduarda": "img/personagens/apresentacao/wallpaper-fragoso.webp",
    "fragoso": "img/personagens/apresentacao/wallpaper-fragoso.webp"
  };

  // Cor do balão de quem está na 1ª pessoa do chat (":eu nome")
  var WA_OUT_COLORS = {
    "eduarda": "#405334", "duda": "#405334", "fragoso": "#405334",
    "lorena": "#66635e", "lo": "#66635e", "ferette": "#66635e",
    "emilia": "#1c6f94", "emília": "#1c6f94", "emi": "#1c6f94"
  };

  // ---------- responder (citar) e favoritar mensagens ----------
  var WA_EU_COR = "#b48cf2";      // cor de "Eu" nas citações
  var WA_CONTATO_COR = "#53bdeb"; // cor do contato em conversa individual (sem nome por mensagem)

  function waNorm(s) {
    s = String(s || "").toLowerCase().replace(/\*/g, "");
    try { s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (e) {}
    return s.replace(/\s+/g, " ").trim();
  }

  // texto "de prévia" de uma mensagem (para citar)
  function waPreview(m) {
    var raw = String(m.texto || "").trim();
    if (m.sticker || stickerSrc(raw)) return "Figurinha";
    var ph = m.foto_msg ? { caption: raw } : photoParts(raw);
    if (ph) return ph.caption || "Foto";
    return raw.replace(/\s+/g, " ").slice(0, 200);
  }

  // Sintaxe: "[resp começo da mensagem] resposta" ou "[resp Autor: começo] resposta".
  // Procura para trás a mensagem mais recente que começa com esse trecho e anexa m.resp.
  function waPrepareMessages(g) {
    var src = g.mensagens || [];
    var out = [];
    var authorOf = function (m) {
      if (m.tipo === "out" || (!m.tipo && !m.autor)) return "Eu";
      return m.autor || g.nome || "";
    };
    var colorOf = function (m) {
      if (m.tipo === "out" || (!m.tipo && !m.autor)) return WA_EU_COR;
      return m.autor ? (m.autor_cor || "") : WA_CONTATO_COR;
    };
    var knownAuthors = { "eu": 1, "voce": 1 };
    src.forEach(function (m) { if (m.tipo !== "data" && m.tipo !== "divider") knownAuthors[waNorm(authorOf(m))] = 1; });

    src.forEach(function (orig) {
      var m = Object.assign({}, orig);
      if (m.favorita) m.fav = true;
      var spec = m.responde_a ? String(m.responde_a) : "";
      var mr = String(m.texto || "").match(/^\[resp\s+([^\]]+)\]\s*([\s\S]*)$/i);
      if (mr) { spec = mr[1].trim(); m.texto = mr[2]; }
      if (spec && m.tipo !== "data" && m.tipo !== "divider") {
        var who = "", frag = spec;
        var ci = spec.indexOf(":");
        if (ci > 0) {
          var head = waNorm(spec.slice(0, ci));
          if (knownAuthors[head]) { who = head; frag = spec.slice(ci + 1).trim(); }
        }
        var nf = waNorm(frag), hit = null;
        for (var j = out.length - 1; j >= 0 && !hit; j--) {
          var c = out[j];
          if (c.tipo === "data" || c.tipo === "divider") continue;
          if (who && waNorm(authorOf(c)) !== who && !(who === "voce" && authorOf(c) === "Eu")) continue;
          if (waNorm(waPreview(c)).indexOf(nf) === 0) hit = c;
        }
        m.resp = hit
          ? { autor: authorOf(hit), cor: colorOf(hit), texto: waPreview(hit) }
          : { autor: "", cor: "", texto: frag };
      }
      out.push(m);
    });
    return out;
  }

  function waQuoteEl(r) {
    var q = el("div", { "class": "wa-quote" });
    if (r.cor) q.style.borderLeftColor = r.cor;
    if (r.autor) {
      var a = el("div", { "class": "wa-quote-author" }, r.autor);
      if (r.cor) a.style.color = r.cor;
      q.appendChild(a);
    }
    q.appendChild(el("div", { "class": "wa-quote-text" }, r.texto));
    return q;
  }

  // Tiques das mensagens enviadas: "enviada" = 1 cinza, "entregue" = 2 cinzas, "lido" (padrão) = 2 azuis
  function waTicksSvg(status) {
    var st = String(status || "lido").toLowerCase();
    var cor = st === "lido" ? "#53bdeb" : "#8fa6a1";
    var a = 'stroke="' + cor + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
    var p1 = '<path d="M11.5 1L5.5 8L2 4.5" ' + a + '/>';
    var p2 = '<path d="M14.5 1L8.5 8L7 6.5" ' + a + '/>';
    return '<svg viewBox="0 0 16 11" width="16" height="11" fill="none">' + p1 + (st === "enviada" ? "" : p2) + '</svg>';
  }
  function waFavEl() {
    var s = el("span", { "class": "wa-fav", "aria-label": "Favoritada" });
    s.innerHTML = '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
    return s;
  }
  // Renderiza grupo do WhatsApp no estilo celular/dark mode
  function renderWhatsappGrupo(g) {
    var card = el("div", { "class": "wa-group-card" });

    // Cabeçalho
    var head = el("div", { "class": "wa-group-head" });

    var back = el("span", { "class": "wa-group-back", "aria-hidden": "true" });
    back.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z"/></svg>';
    head.appendChild(back);

    var avatarWrap = el("div", { "class": "wa-group-avatar" });
    if (g.foto) {
      avatarWrap.appendChild(el("img", { src: g.foto, alt: g.nome || "Grupo", loading: "lazy" }));
    } else {
      avatarWrap.appendChild(el("span", { "class": "wa-group-avatar-initial" }, (g.nome || "?").charAt(0).toUpperCase()));
    }
    head.appendChild(avatarWrap);

    var info = el("div", { "class": "wa-group-info" });
    info.appendChild(el("div", { "class": "wa-group-title" }, g.nome || "Grupo"));
    if (g.membros || g.subtitulo) {
      info.appendChild(el("div", { "class": "wa-group-members" }, g.membros || g.subtitulo));
    }
    head.appendChild(info);

    var actions = el("div", { "class": "wa-group-actions" });
    var phone = el("span", { "class": "wa-group-action-btn", "aria-label": "Chamada de voz" });
    phone.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>';
    actions.appendChild(phone);

    var video = el("span", { "class": "wa-group-action-btn", "aria-label": "Chamada de vídeo" });
    video.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>';
    actions.appendChild(video);

    head.appendChild(actions);
    card.appendChild(head);

    // Corpo
    var body = el("div", { "class": "wa-group-body" });

    // Imagem de fundo personalizada ou arte padrão (Nuvem + Chuva Binária)
    var bgImg = g.fundo || g.wallpaper || g.imagem_fundo;
    // atalhos: "lorena" (wallpaper Ferette) e "duda" (wallpaper Fragoso)
    var bgKey = typeof bgImg === "string" ? bgImg.trim().toLowerCase() : "";
    if (WA_WALLPAPERS[bgKey]) bgImg = WA_WALLPAPERS[bgKey];
    if (typeof bgImg === "string" && bgImg !== "nuvem" && bgImg !== "padrao" && bgImg !== "none") {
      bgImg = safeImgSrc(bgImg).replace(/['"()\\\s]/g, function (ch) {
        return "%" + ("0" + ch.charCodeAt(0).toString(16).toUpperCase()).slice(-2);
      });
    }
    if (bgImg && bgImg !== "nuvem" && bgImg !== "padrao") {
      body.style.backgroundImage = "url('" + bgImg + "')";
      body.style.backgroundSize = g.fundo_fit || "cover";
      body.style.backgroundPosition = g.fundo_posicao || "center";
      body.style.backgroundRepeat = "no-repeat";
    } else if (bgImg !== false && bgImg !== "none") {
      var bgArt = el("div", { "class": "wa-group-bg-art", "aria-hidden": "true" });
      var cloudSvg = '<svg class="wa-cloud-svg" viewBox="0 0 150 75" width="150" height="75"><path d="M 30 54 A 18 18 0 0 1 20 22 A 28 28 0 0 1 72 10 A 34 34 0 0 1 125 24 A 20 20 0 0 1 116 54 Z" fill="#424242"/></svg>';
      var binaryRain = '<div class="wa-binary-rain">' +
        '<div>0 1 0 1 1 0 1 0</div>' +
        '<div>0 1 0 1 0 1 0 1</div>' +
        '<div>0 1 0 0 1 1 1 0</div>' +
        '<div>0 1 0 0 0 0 0 1</div>' +
        '<div>0 1 0 1 1 0 0 1</div>' +
        '<div>0 1 0 0 0 1 0 1</div>' +
        '<div>0 1 0 0 0 1 0 0</div>' +
        '<div>0 0 0 0 1 0 1 0</div>' +
        '<div>0 1 0 0 1 0 0 0</div>' +
        '<div>0 1 0 0 0 0 0 1</div>' +
        '</div>';
      bgArt.innerHTML = cloudSvg + binaryRain;
      body.appendChild(bgArt);
    }

    // Mensagens
    var msgsBox = el("div", { "class": "wa-group-messages" });
    var outColor = WA_OUT_COLORS[String(g.eu || "").trim().toLowerCase()] || "";
    var msgs = waPrepareMessages(g);
    msgs.forEach(function (m) {
      if (m.tipo === "data" || m.tipo === "divider") {
        msgsBox.appendChild(el("div", { "class": "wa-date" }, m.texto || m.data));
        return;
      }

      var stk = m.sticker ? safeImgSrc(m.sticker) : stickerSrc(m.texto);
      var ph = null;
      if (!stk) {
        if (m.foto_msg) { var fsrc = safeImgSrc(m.foto_msg); ph = fsrc ? { src: fsrc, caption: (m.texto || "").trim() } : null; }
        else ph = photoParts(m.texto);
      }
      var phCls = ph ? " wa-group-photo" + (ph.caption ? "" : " wa-photo-only") : "";
      var isOut = m.tipo === "out" || (!m.tipo && !m.autor);
      if (isOut) {
        var bubbleOut = el("div", { "class": "wa-group-bubble out" + (stk ? " wa-group-sticker" : "") + phCls });
        if (outColor && !stk) bubbleOut.style.background = outColor;
        if (m.resp && !stk) { bubbleOut.classList.add("wa-has-quote"); bubbleOut.appendChild(waQuoteEl(m.resp)); }
        if (stk) {
          bubbleOut.appendChild(el("img", { "class": "wa-sticker", src: stk, alt: "Sticker", loading: "lazy" }));
        } else if (ph) {
          bubbleOut.appendChild(photoEl(ph.src));
          if (ph.caption) {
            var capOut = el("span", { "class": "wa-group-msg-text" });
            waInline(capOut, ph.caption);
            bubbleOut.appendChild(capOut);
          }
        } else {
          var txtOut = el("span", { "class": "wa-group-msg-text" });
          waInline(txtOut, m.texto || "");
          bubbleOut.appendChild(txtOut);
        }

        var metaOut = el("span", { "class": "wa-group-msg-meta" });
        if (m.fav) metaOut.appendChild(waFavEl());
        if (m.hora) metaOut.appendChild(el("span", { "class": "wa-group-msg-time" }, m.hora));
        var checkSvg = el("span", { "class": "wa-group-checks" });
        checkSvg.innerHTML = waTicksSvg(m.status);
        metaOut.appendChild(checkSvg);
        bubbleOut.appendChild(metaOut);

        msgsBox.appendChild(bubbleOut);
      } else {
        var rowIn = el("div", { "class": "wa-group-msg-row in" });
        if (!g.individual) {
          var senderAvatar = el("div", { "class": "wa-group-sender-avatar" });
          if (m.foto) {
            senderAvatar.appendChild(el("img", { src: m.foto, alt: m.autor || "", loading: "lazy" }));
          } else {
            senderAvatar.appendChild(el("span", null, (m.autor || "?").charAt(0).toUpperCase()));
          }
          rowIn.appendChild(senderAvatar);
        }

        var bubbleIn = el("div", { "class": "wa-group-bubble in" + (stk ? " wa-group-sticker" : "") + phCls });
        if (m.autor) {
          var authorEl = el("div", { "class": "wa-group-msg-author" }, m.autor);
          if (m.autor_cor) authorEl.style.color = m.autor_cor;
          bubbleIn.appendChild(authorEl);
        }
        if (m.resp && !stk) { bubbleIn.classList.add("wa-has-quote"); bubbleIn.appendChild(waQuoteEl(m.resp)); }
        if (stk) {
          bubbleIn.appendChild(el("img", { "class": "wa-sticker", src: stk, alt: "Sticker", loading: "lazy" }));
        } else if (ph) {
          bubbleIn.appendChild(photoEl(ph.src));
          if (ph.caption) {
            var capIn = el("span", { "class": "wa-group-msg-text" });
            waInline(capIn, ph.caption);
            bubbleIn.appendChild(capIn);
          }
        } else {
          var txtIn = el("span", { "class": "wa-group-msg-text" });
          waInline(txtIn, m.texto || "");
          bubbleIn.appendChild(txtIn);
        }

        var metaIn = el("span", { "class": "wa-group-msg-meta" });
        if (m.fav) metaIn.appendChild(waFavEl());
        if (m.hora) metaIn.appendChild(el("span", { "class": "wa-group-msg-time" }, m.hora));
        bubbleIn.appendChild(metaIn);

        rowIn.appendChild(bubbleIn);
        msgsBox.appendChild(rowIn);
      }
    });

    // Ajusta o balão ao texto: se quebra em várias linhas, encolhe até a linha mais comprida;
    // se cabe em uma linha só, o horário vai ao lado do texto (balão mais fino)
    function fitBubbles() {
      var bubbles = msgsBox.querySelectorAll(".wa-group-bubble:not(.wa-group-sticker):not(.wa-group-photo)");
      var info = [];
      Array.prototype.forEach.call(bubbles, function (b) {
        var s = b.querySelector(":scope > .wa-group-msg-text");
        if (!s) return;
        s.style.width = "";
        b.classList.remove("wa-inline-time");
      });
      Array.prototype.forEach.call(bubbles, function (b) {
        var s = b.querySelector(":scope > .wa-group-msg-text");
        if (!s) return;
        var r = document.createRange();
        r.selectNodeContents(s);
        var rects = Array.prototype.filter.call(r.getClientRects(), function (q) { return q.width > 0; });
        if (!rects.length) return;
        var min = Infinity, max = 0, firstBottom = Infinity;
        rects.forEach(function (q) {
          if (q.left < min) min = q.left;
          if (q.right > max) max = q.right;
          if (q.bottom < firstBottom) firstBottom = q.bottom;
        });
        var multi = rects.some(function (q) { return q.top >= firstBottom - 2; });
        info.push({ b: b, s: s, multi: multi, w: Math.ceil(max - min) + 1 });
      });
      info.forEach(function (i) {
        if (i.multi) i.s.style.width = i.w + "px";
        else if (!i.b.classList.contains("wa-has-quote")) i.b.classList.add("wa-inline-time");
      });
    }    if (typeof ResizeObserver === "function") new ResizeObserver(fitBubbles).observe(card);
    body.appendChild(msgsBox);
    card.appendChild(body);

    // Barra de mensagem decorativa (emoji, campo, clipe, câmera e microfone)
    var composer = el("div", { "class": "wa-group-composer", "aria-hidden": "true" });
    var field = el("div", { "class": "wa-composer-field" });
    field.innerHTML =
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M8 14.2c1 1.4 2.4 2.1 4 2.1s3-.7 4-2.1"/><circle cx="9" cy="9.8" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="9.8" r=".9" fill="currentColor" stroke="none"/></svg>' +
      '<span class="wa-composer-placeholder">Mensagem</span>' +
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.6l-8.1 8.1a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/></svg>' +
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.3-2h6l1.3 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.4"/></svg>';
    composer.appendChild(field);
    var mic = el("div", { "class": "wa-composer-mic" });
    mic.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 14.5a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5.5a3 3 0 0 0 3 3zm5.3-3a5.3 5.3 0 0 1-10.6 0H5a7 7 0 0 0 6 6.9V21h2v-2.6a7 7 0 0 0 6-6.9z"/></svg>';
    composer.appendChild(mic);
    card.appendChild(composer);
    return card;
  }

  // Processa bloco de grupo no capítulo (::: grupo id | nome | foto)
  function parseChapterWhatsappGrupo(title, lines, pData) {
    var parts = (title || "").split("|").map(function (s) { return s.trim(); });
    var idOrName = parts[0] || "";
    var customName = parts[1] || "";
    var customPhoto = parts[2] || "";

    var base = null;
    if (pData && pData.gruposById && idOrName) {
      base = pData.gruposById[idOrName.toLowerCase()] || null;
    }

    var grupoObj = {
      id: base ? base.id : idOrName,
      nome: customName || (base ? base.nome : idOrName) || "Grupo",
      foto: customPhoto || (base ? base.foto : ""),
      membros: base ? (base.membros || base.subtitulo || "") : "",
      fundo: base ? (base.fundo || base.wallpaper || "") : "",
      fundo_posicao: base ? base.fundo_posicao : "",
      fundo_fit: base ? base.fundo_fit : "",
      mensagens: []
    };

    var contentLines = [];
    lines.forEach(function (line) {
      var lt = line.trim();
      if (!lt) return;
      var mNome = lt.match(/^:nome\s+(.+)$/i);
      var mFoto = lt.match(/^:foto\s+(\S+)$/i);
      var mMembros = lt.match(/^:(?:membros|subtitulo)\s+(.+)$/i);
      var mFundo = lt.match(/^:(?:fundo|wallpaper)\s+(\S+)$/i);
      var mEu = lt.match(/^:eu\s+(.+)$/i);
      if (mEu) { grupoObj.eu = mEu[1].trim(); }
      else if (mNome) { grupoObj.nome = mNome[1].trim(); }
      else if (mFoto) { grupoObj.foto = mFoto[1].trim(); }
      else if (mMembros) { grupoObj.membros = mMembros[1].trim(); }
      else if (mFundo) { grupoObj.fundo = mFundo[1].trim(); }
      else { contentLines.push(line); }
    });

    if (contentLines.length > 0) {
      contentLines.forEach(function (line) {
        line = line.trim();
        if (!line) return;
        if (line.charAt(0) === "=") {
          grupoObj.mensagens.push({ tipo: "data", texto: line.slice(1).trim() });
          return;
        }

        var mOut = line.match(/^>\s*(?:Você:?\s*)?(.*)$/i);
        if (mOut) {
          var tOut = splitTime(mOut[1]);
          grupoObj.mensagens.push({
            tipo: "out",
            texto: tOut.text,
            hora: tOut.time,
            fav: tOut.fav,
            status: tOut.status || "lido"
          });
          return;
        }

        var mIn = line.match(/^<([^>]+)>\s*(.*)$/);
        if (mIn) {
          var senderRaw = mIn[1].trim();
          var tIn = splitTime(mIn[2]);

          var senderName = senderRaw;
          var senderPhoto = "";
          var senderColor = "";

          var mSenderFoto = senderRaw.match(/:foto\s+(\S+)/i);
          var mSenderCor = senderRaw.match(/:cor\s+(#[a-fA-F0-9]{3,8}|\S+)/i);
          if (mSenderFoto) {
            senderPhoto = mSenderFoto[1];
            senderName = senderName.replace(mSenderFoto[0], "");
          }
          if (mSenderCor) {
            senderColor = mSenderCor[1];
            senderName = senderName.replace(mSenderCor[0], "");
          }
          senderName = senderName.trim();

          if (!senderPhoto || !senderColor) {
            var sKey = senderName.toLowerCase();
            if (pData && pData.sendersMap && pData.sendersMap[sKey]) {
              var sInfo = pData.sendersMap[sKey];
              if (!senderPhoto && sInfo.foto) senderPhoto = sInfo.foto;
              if (!senderColor && sInfo.cor) senderColor = sInfo.cor;
            }
          }

          grupoObj.mensagens.push({
            tipo: "in",
            autor: senderName,
            autor_cor: senderColor || "#25d366",
            foto: senderPhoto,
            texto: tIn.text,
            hora: tIn.time,
            fav: tIn.fav
          });
          return;
        }

        var mInSimple = line.match(/^<\s*(.*)$/);
        if (mInSimple) {
          var tSimple = splitTime(mInSimple[1]);
          grupoObj.mensagens.push({
            tipo: "in",
            texto: tSimple.text,
            hora: tSimple.time,
            fav: tSimple.fav
          });
          return;
        }

        grupoObj.mensagens.push({ tipo: "data", texto: line });
      });
    } else if (base && base.mensagens) {
      grupoObj.mensagens = base.mensagens;
    }

    return renderWhatsappGrupo(grupoObj);
  }

  // ::: tweet Nome | @usuario | 08:42 · 01 jun. 26
  //   :foto https://url.jpg             (opcional — foto de perfil)
  //   texto do post (várias linhas)
  //   :img https://url.jpg              (opcional — imagem no corpo)
  //   + 2,4 mil Visualizações · 340 Retweets   (opcional)
  //
  //   :resposta Nome | @handle | hora   (zero ou mais respostas encadeadas)
  //   :foto https://url.jpg
  //   Texto da resposta
  //   + stats

  function inlineTweet(parent, text) {
    text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|@[a-zA-Z0-9_]+|#[a-zA-Z0-9_]+)/).forEach(function (part) {
      if (!part) return;
      if (part.indexOf("**") === 0 && part.length > 4) {
        parent.appendChild(el("strong", null, part.slice(2, -2)));
      } else if (part.charAt(0) === "*" && part.length > 2) {
        parent.appendChild(el("em", null, part.slice(1, -1)));
      } else if (part.charAt(0) === "@" && part.length > 1) {
        parent.appendChild(el("span", { "class": "tw-mention" }, part));
      } else if (part.charAt(0) === "#" && part.length > 1) {
        parent.appendChild(el("span", { "class": "tw-hashtag" }, part));
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }

  function createTwAction(type, svgHtml, label) {
    var btn = el("span", { "class": "tw-act-btn tw-act-" + type, "aria-label": label });
    btn.innerHTML = svgHtml;
    return btn;
  }

  var _readerColors = ["#1d9bf0", "#794bc4", "#e0245e", "#ffad1f", "#00ba7c", "#f45d22", "#17bf63", "#0088cc"];
  function getReaderAvatarColor(str) {
    var hash = 0;
    for (var i = 0; i < (str || "").length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return _readerColors[Math.abs(hash) % _readerColors.length];
  }

  // Constrói card de resposta do leitor no formato Twitter/X
  function buildReaderReplyCard(c) {
    var rawAuthor = (c.author || "").trim();
    var name = "Anônimo";
    var handle = "@leitor";

    if (rawAuthor.indexOf("|") !== -1) {
      var ap = rawAuthor.split("|").map(function (s) { return s.trim(); });
      name = ap[0] || "Anônimo";
      handle = ap[1] || "";
    } else if (rawAuthor.match(/^(.*?)\s*\((@?[^)]+)\)$/)) {
      var mParen = rawAuthor.match(/^(.*?)\s*\((@?[^)]+)\)$/);
      name = mParen[1].trim() || "Anônimo";
      handle = mParen[2].trim() || "";
    } else {
      name = rawAuthor || "Anônimo";
      var clean = name.toLowerCase().replace(/[^a-z0-9_]/g, "");
      handle = clean ? "@" + clean : "@leitor";
    }

    if (handle && handle.charAt(0) !== "@") handle = "@" + handle;
    if (!handle) handle = "@" + name.toLowerCase().replace(/[^a-z0-9_]/g, "");

    var card = el("div", { "class": "tw-card tw-reply tw-reader-reply" });
    var left = el("div", { "class": "tw-left" });
    var av = el("div", { "class": "tw-avatar-wrap tw-avatar-wrap-reader" });
    av.style.backgroundColor = getReaderAvatarColor(name + handle);
    var initial = name.charAt(0).toUpperCase();
    av.appendChild(el("span", { "class": "avatar tw-avatar-placeholder tw-avatar-reader" }, initial));
    left.appendChild(av);
    card.appendChild(left);

    var main = el("div", { "class": "tw-main" });
    var head = el("div", { "class": "tw-head" });
    var authInfo = el("div", { "class": "tw-author-info" });
    authInfo.appendChild(el("span", { "class": "tw-name" }, name));
    authInfo.appendChild(el("span", { "class": "tw-user" }, handle));
    authInfo.appendChild(el("span", { "class": "tw-dot" }, "·"));
    var dateStr = c.created_at ? new Date(c.created_at).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }) : "agora";
    authInfo.appendChild(el("span", { "class": "tw-date-inline" }, dateStr));
    head.appendChild(authInfo);
    main.appendChild(head);

    var content = el("div", { "class": "tw-content" });
    var p = el("p", { "class": "tw-text" });
    inlineTweet(p, c.body || "");
    content.appendChild(p);
    main.appendChild(content);

    card.appendChild(main);
    return card;
  }

  // Constrói um único card de tweet
  function buildTweetCard(title, lines, isReply, parentHandle, replyCountRef) {
    var parts = title.split("|").map(function (s) { return s.trim(); });
    var name = parts[0] || "Anônimo";
    var handle = parts[1] || "";
    var datetime = parts[2] || "";

    var photoUrl = "";
    var imgUrl = "";
    var stats = "";
    var isPrivate = false;
    var textLines = [];
    lines.forEach(function (l) {
      var lt = l.trim();
      var mPhoto = lt.match(/^:foto\s+(\S+)$/i);
      var mImg   = lt.match(/^:img\s+(\S+)$/i);
      if (mPhoto) { photoUrl = mPhoto[1]; }
      else if (mImg) { imgUrl = mImg[1]; }
      else if (/^:(?:privada|privado|cadeado)$/i.test(lt)) { isPrivate = true; }
      else if (/^\+\s/.test(lt)) { stats = lt.slice(1).trim(); }
      else if (!/^:(?:respostas|comentarios|interativo|comentar)$/i.test(lt)) {
        textLines.push(l);
      }
    });

    var card = el("div", { "class": isReply ? "tw-card tw-reply" : "tw-card" });

    // coluna esquerda: avatar + fio
    var leftCol = el("div", { "class": "tw-left" });
    var avatarWrap = el("div", { "class": "tw-avatar-wrap" });
    if (photoUrl) {
      avatarWrap.appendChild(el("img", { "class": "avatar tw-avatar-img", src: photoUrl, alt: name, loading: "lazy" }));
    } else {
      avatarWrap.appendChild(el("span", { "class": "avatar tw-avatar-placeholder" }, name.charAt(0).toUpperCase()));
    }
    leftCol.appendChild(avatarWrap);
    card.appendChild(leftCol);

    var main = el("div", { "class": "tw-main" });

    // cabeçalho: Nome + Handle + Data + Logo X
    var head = el("div", { "class": "tw-head" });
    var authorInfo = el("div", { "class": "tw-author-info" });
    authorInfo.appendChild(el("span", { "class": "tw-name" }, name));
    if (isPrivate) {
      var lockIcon = el("span", { "class": "tw-lock", role: "img", "aria-label": "conta privada" });
      lockIcon.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>';
      authorInfo.appendChild(lockIcon);
    }
    if (handle) {
      authorInfo.appendChild(el("span", { "class": "tw-user" }, handle));
    }
    if (datetime) {
      authorInfo.appendChild(el("span", { "class": "tw-dot" }, "·"));
      authorInfo.appendChild(el("span", { "class": "tw-date-inline" }, datetime));
    }
    head.appendChild(authorInfo);

    if (!isReply) {
      var xLogo = el("span", { "class": "tw-x-logo", "aria-hidden": "true" });
      xLogo.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
      head.appendChild(xLogo);
    }
    main.appendChild(head);

    // Se for resposta, indica "Em resposta a @handle"
    if (isReply && parentHandle) {
      var replyingTo = el("div", { "class": "tw-replying-to" });
      replyingTo.appendChild(document.createTextNode("Em resposta a "));
      replyingTo.appendChild(el("span", { "class": "tw-mention" }, parentHandle));
      main.appendChild(replyingTo);
    }

    // texto do tweet
    var textBox = el("div", { "class": "tw-content" });
    textLines.join("\n").split(/\n{2,}/).forEach(function (par) {
      par = par.trim();
      if (!par) return;
      var p = el("p", { "class": "tw-text" });
      inlineTweet(p, par.replace(/\n/g, " "));
      textBox.appendChild(p);
    });
    main.appendChild(textBox);

    // mídia / imagem
    if (imgUrl) {
      var imgWrap = el("div", { "class": "tw-img-wrap" });
      imgWrap.appendChild(el("img", { src: imgUrl, alt: "Imagem do post", loading: "lazy", "class": "tw-img" }));
      main.appendChild(imgWrap);
    }

    // stats
    if (stats) {
      var statsEl = el("div", { "class": "tw-stats" });
      var items = stats.split("·").map(function (s) { return s.trim(); });
      items.forEach(function (item, idx) {
        if (idx > 0) statsEl.appendChild(el("span", { "class": "tw-stats-dot" }, "·"));
        var mItem = item.match(/^([\d.,]+(?:mil|k|m|b)?)\s+(.*)$/i);
        var statSpan = el("span", { "class": "tw-stat-item" });
        if (mItem) {
          statSpan.appendChild(el("strong", null, mItem[1]));
          statSpan.appendChild(document.createTextNode(" " + mItem[2]));
        } else {
          statSpan.appendChild(document.createTextNode(item));
        }
        statsEl.appendChild(statSpan);
      });
      main.appendChild(statsEl);
    }

    // barra de ações (Reply, Retweet, Like, Bookmark, Share)
    var actionsBar = el("div", { "class": "tw-actions" });
    var replyBtn = createTwAction("reply", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>', "Responder");
    if (replyCountRef) {
      var countSpan = el("span", { "class": "tw-reply-count" });
      replyBtn.appendChild(countSpan);
      replyCountRef.el = countSpan;
    }
    actionsBar.appendChild(replyBtn);
    actionsBar.appendChild(createTwAction("retweet", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>', "Repostar"));
    actionsBar.appendChild(createTwAction("like", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>', "Curtir"));
    actionsBar.appendChild(createTwAction("bookmark", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>', "Salvar"));
    actionsBar.appendChild(createTwAction("share", '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>', "Compartilhar"));
    main.appendChild(actionsBar);

    card.appendChild(main);
    return card;
  }

  // Quebra as linhas em grupos: [{ title, lines }, ...]
  function splitTweetGroups(title, lines) {
    var groups = [{ title: title, lines: [] }];
    lines.forEach(function (l) {
      var m = l.trim().match(/^:(?:resposta|tweet|post)\s+(.+)$/i);
      if (m) { groups.push({ title: m[1].trim(), lines: [] }); }
      else { groups[groups.length - 1].lines.push(l); }
    });
    return groups;
  }

  function renderTweet(title, lines, chapterId, paraIdx) {
    var allowInteractive = lines.some(function (l) {
      return /^:(?:respostas|comentarios|interativo|comentar)$/i.test(l.trim());
    });

    var groups = splitTweetGroups(title, lines);
    var hasReplies = groups.length > 1;

    var wrapper = el("div", { "class": "tw-wrapper" + (hasReplies ? " tw-thread" : "") + (allowInteractive ? " tw-interactive-thread" : "") });
    if (allowInteractive) wrapper.dataset.interactive = "true";

    var rootHandle = (groups[0].title.split("|")[1] || "").trim();
    var replyCountRef = allowInteractive ? { el: null } : null;

    // Tweets são sempre claros; só os de quem está em darkTweetHandles (story.js) ficam escuros
    var darkHandles = (cfg.darkTweetHandles || []).map(function (h) { return String(h).trim().toLowerCase(); });
    if (rootHandle && darkHandles.indexOf(rootHandle.toLowerCase()) !== -1) wrapper.classList.add("tw-dark");

    groups.forEach(function (g, i) {
      var isReply = i > 0;
      var nextTarget = i < groups.length - 1 ? (groups[i + 1].title.split("|")[3] || "").trim() : "";
      var curHandle = (g.title.split("|")[1] || "").trim();
      // com @alvo explícito, o fio só liga a resposta que responde a este card (e não ao tweet original)
      var hasNext = nextTarget
        ? (i > 0 && nextTarget.toLowerCase() === curHandle.toLowerCase())
        : (i < groups.length - 1) || allowInteractive;
      var prevHandle = i > 0 ? (groups[i - 1].title.split("|")[1] || rootHandle).trim() : rootHandle;
      var explicitTarget = i > 0 ? (g.title.split("|")[3] || "").trim() : "";
      if (explicitTarget) prevHandle = explicitTarget;
      var card = buildTweetCard(g.title, g.lines, isReply, prevHandle, i === groups.length - 1 ? replyCountRef : null);
      if (hasNext) card.classList.add("tw-has-next");
      wrapper.appendChild(card);
    });

    // Se o tweet permitir respostas públicas de leitores e comentários estiverem habilitados
    if (allowInteractive && commentsEnabled() && chapterId != null && paraIdx != null) {
      var repliesContainer = el("div", { "class": "tw-reader-replies-list" });
      wrapper.appendChild(repliesContainer);

      var replyBox = el("div", { "class": "tw-interactive-reply-box" });
      var form = el("form", { "class": "tw-interactive-reply-form", autocomplete: "off" });

      var repHeader = el("div", { "class": "tw-replying-header" });
      repHeader.appendChild(document.createTextNode("Respondendo a "));
      repHeader.appendChild(el("span", { "class": "tw-mention" }, rootHandle || "@autor"));
      form.appendChild(repHeader);

      var inputsRow = el("div", { "class": "tw-reply-inputs-row" });
      var nameInput = el("input", {
        type: "text",
        maxlength: "35",
        required: "required",
        placeholder: "Seu nome",
        "class": "tw-reply-name-input",
        value: store("author_name") || store("author") || ""
      });
      var handleInput = el("input", {
        type: "text",
        maxlength: "25",
        placeholder: "@usuario",
        "class": "tw-reply-handle-input",
        value: store("author_handle") || ""
      });
      inputsRow.appendChild(nameInput);
      inputsRow.appendChild(handleInput);
      form.appendChild(inputsRow);

      var bodyInput = el("textarea", {
        maxlength: "2000",
        required: "required",
        rows: "2",
        placeholder: "Postar sua resposta...",
        "class": "tw-reply-body-input"
      });
      form.appendChild(bodyInput);

      var footer = el("div", { "class": "tw-reply-footer" });
      var notice = el("span", { "class": "tw-reply-notice" });
      var submitBtn = el("button", { type: "submit", "class": "tw-btn-submit" }, "Responder");
      footer.appendChild(notice);
      footer.appendChild(submitBtn);
      form.appendChild(footer);

      replyBox.appendChild(form);
      wrapper.appendChild(replyBox);

      var replyCount = 0;
      function updateCount(delta) {
        replyCount += delta;
        if (replyCountRef && replyCountRef.el) {
          replyCountRef.el.textContent = replyCount > 0 ? String(replyCount) : "";
        }
      }

      // Carrega as respostas
      api("/api/public/comments?chapter_id=" + encodeURIComponent(chapterId) + "&paragraph_index=" + paraIdx)
        .then(function (r) { return r.json(); })
        .then(function (rows) {
          replyCount = rows.length;
          if (replyCountRef && replyCountRef.el && replyCount > 0) {
            replyCountRef.el.textContent = String(replyCount);
          }
          rows.forEach(function (row) {
            repliesContainer.appendChild(buildReaderReplyCard(row));
          });
        })
        .catch(function () {});

      // Envio de nova resposta
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var nameVal = nameInput.value.trim();
        var handleVal = handleInput.value.trim();
        var bodyVal = bodyInput.value.trim();
        if (!nameVal || !bodyVal) return;

        if (handleVal && handleVal.charAt(0) !== "@") handleVal = "@" + handleVal;
        if (!handleVal) handleVal = "@" + nameVal.toLowerCase().replace(/[^a-z0-9_]/g, "");

        var authorCombined = nameVal + " | " + handleVal;

        store("author_name", nameVal);
        store("author_handle", handleVal);
        store("author", nameVal);

        submitBtn.disabled = true;
        submitBtn.textContent = "Postando...";
        notice.textContent = "";

        api("/api/public/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chapter_id: chapterId,
            paragraph_index: paraIdx,
            author: authorCombined,
            body: bodyVal
          })
        }).then(function () {
          var newCard = buildReaderReplyCard({ author: authorCombined, body: bodyVal, created_at: new Date().toISOString() });
          repliesContainer.appendChild(newCard);
          bodyInput.value = "";
          submitBtn.disabled = false;
          submitBtn.textContent = "Responder";
          updateCount(1);
          newCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }).catch(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = "Responder";
          notice.textContent = "Erro ao postar. Tente novamente.";
        });
      });
    }

    return wrapper;
  }

  var _paraCount = 0;

  function resetParaCount() { _paraCount = 0; }

  // Envolve qualquer elemento DOM em um .para-wrap com botão de comentário
  function wrapWithComment(node, chapterId) {
    var idx = _paraCount++;
    var wrap = el("div", { "class": "para-wrap" });
    if (commentsEnabled() && chapterId != null) {
      var btn = el("button", { type: "button", "class": "para-comment-btn", "aria-label": "Comentar este trecho", "data-idx": String(idx) });
      btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
      btn.addEventListener("click", function () { toggleParaPanel(wrap, chapterId, idx); });
      wrap.appendChild(btn);
    }
    wrap.appendChild(node);
    return wrap;
  }

  function renderParagraphs(box, lines, chapterId) {
    lines.join("\n").split(/\n{2,}/).forEach(function (block) {
      block = block.trim();
      if (!block) return;
      if (block === "---") { box.appendChild(el("hr")); return; }
      // == Ponto de Vista: Nome == → marcador especial
      var pvMatch = block.match(/^==\s*(.+?)\s*==$/);
      if (pvMatch) {
        var pv = el("div", { "class": "ponto-de-vista" });
        pv.appendChild(el("span", { "class": "pdv-label" }, "Ponto de Vista"));
        pv.appendChild(el("span", { "class": "pdv-nome" }, pvMatch[1]));
        box.appendChild(pv);
        return;
      }
      var p = el("p");
      inline(p, block.replace(/\n/g, " "));
      box.appendChild(wrapWithComment(p, chapterId));
    });
  }

  // ::: imagem caminho/da/imagem.jpg
  //   Legenda opcional (uma linha)
  // :::
  // Não entra na contagem de parágrafos (sem botão de comentário), para não deslocar comentários já feitos.
  function renderImagem(title, inner) {
    var src = safeImgSrc(title);
    if (!src) return null;
    var caption = inner.join(" ").trim();
    var fig = el("figure", { "class": "text-figure" });
    fig.appendChild(el("img", { src: src, alt: caption.slice(0, 120), loading: "lazy" }));
    if (caption) {
      var cap = el("figcaption");
      inline(cap, caption);
      fig.appendChild(cap);
    }
    return fig;
  }
  function renderSpotify(title, inner) {
    // título é a URL ou ID do Spotify (track, album, playlist, episode)
    // inner pode ter uma linha de legenda opcional
    var url = title.trim();
    // aceita URL completa ou URI spotify:type:id
    var embedUrl = "";
    var m = url.match(/spotify\.com\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/);
    if (m) {
      embedUrl = "https://open.spotify.com/embed/" + m[1] + "/" + m[2] + "?utm_source=generator&theme=0";
    } else {
      var uri = url.match(/spotify:(track|album|playlist|episode|show):([A-Za-z0-9]+)/);
      if (uri) embedUrl = "https://open.spotify.com/embed/" + uri[1] + "/" + uri[2] + "?utm_source=generator&theme=0";
    }
    if (!embedUrl) return el("div"); // URL inválida, retorna vazio
    var caption = inner.join(" ").trim();
    // altura: track/episode = 152px, playlist/album = 352px
    var isCompact = /\/(track|episode)\//.test(embedUrl);
    var wrap = el("div", { "class": "spotify-wrap" });
    var iframe = document.createElement("iframe");
    iframe.style.borderRadius = "12px";
    iframe.setAttribute("src", embedUrl);
    iframe.setAttribute("width", "100%");
    iframe.setAttribute("height", isCompact ? "152" : "352");
    iframe.setAttribute("frameBorder", "0");
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("allow", "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture");
    iframe.setAttribute("loading", "lazy");
    wrap.appendChild(iframe);
    if (caption) {
      var leg = el("p", { "class": "spotify-caption" }, caption);
      wrap.appendChild(leg);
    }
    return wrap;
  }

  // Cada bloco de tweet tem o seu próprio índice e o seu próprio painel de comentários.
  // Fica em função separada para que wrap/pIdx não sejam compartilhados entre os blocos (closure).
  function buildTweetBlock(title, inner, chapterId) {
    var pIdx = _paraCount++;
    var twNode = renderTweet(title, inner, chapterId, pIdx);
    var wrap = el("div", { "class": "para-wrap" });
    if (twNode.dataset.interactive !== "true" && commentsEnabled() && chapterId != null) {
      var btn = el("button", { type: "button", "class": "para-comment-btn", "aria-label": "Comentar este trecho", "data-idx": String(pIdx) });
      btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
      btn.addEventListener("click", function () { toggleParaPanel(wrap, chapterId, pIdx); });
      wrap.appendChild(btn);
    }
    wrap.appendChild(twNode);
    return wrap;
  }

  function renderText(raw, chapterId, pData, igData) {
    resetParaCount();
    var box = el("div", { "class": "text" });
    var buf = [];
    var lines = raw.replace(/\r/g, "").split("\n");
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(/^:::\s*([\w-]+)\s*(.*)$/);
      if (!m) { buf.push(lines[i]); continue; }
      var inner = [];
      for (i++; i < lines.length && lines[i].trim() !== ":::"; i++) inner.push(lines[i]);
      renderParagraphs(box, buf, chapterId); buf = [];
      var kind = m[1].toLowerCase(), title = m[2].trim();
      if (kind === "grupo" || kind === "whatsapp-grupo" || kind === "wagrupo") {
        box.appendChild(wrapWithComment(parseChapterWhatsappGrupo(title, inner, pData), chapterId));
      }
      else if (kind === "whatsapp") box.appendChild(wrapWithComment(renderWhatsapp(title, inner), chapterId));
      else if (kind === "tweet" || kind === "twitter" || kind === "thread") {
        box.appendChild(buildTweetBlock(title, inner, chapterId));
      }
      else if (kind === "instagram" || kind === "insta" || kind === "ig") {
        var igNode = renderIgBlock(title, inner, igData);
        if (igNode) box.appendChild(igNode);
      }
      else if (kind === "perfil" || kind === "profile") {
        var pfNode = renderIgPerfilBlock(title, inner, igData);
        if (pfNode) box.appendChild(pfNode);
      }
      else if (kind === "story" || kind === "stories") {
        var stNode = renderStory(title, inner, igData);
        if (stNode) box.appendChild(stNode);
      }
      else if (kind === "imagem" || kind === "image" || kind === "img") {
        var figNode = renderImagem(title, inner);
        if (figNode) box.appendChild(figNode);
      }
      else if (kind === "spotify") box.appendChild(renderSpotify(title, inner));
      else if (kind === "nota") {
        var note = renderAuthorNote(inner);
        if (note) box.appendChild(note);
      }
      else renderParagraphs(box, inner, chapterId);
    }
    renderParagraphs(box, buf, chapterId);
    return box;
  }

  // Protótipo do editor (js/editor.js): reaproveita o render de verdade pra pré-visualização,
  // em vez de duplicar a lógica. Não roda o resto do app (roteador, tema, etc.) nessa página.
  if (window.__EDITOR_PREVIEW__) {
    window.SiteRenderer = {
      renderText: renderText,
      loadPersonagensData: loadPersonagensData,
      loadInstagramData: loadInstagramData
    };
    return;
  }

  // ---------- preferências ----------
  var fs = parseInt(store("fs"), 10) || 19;
  function applyFont() { document.documentElement.style.setProperty("--fs", fs + "px"); }
  function applyTheme(t) {
    if (["light", "dark", "claro", "acessivel"].indexOf(t) === -1) t = "light";
    document.body.setAttribute("data-theme", t);
    document.getElementById("theme").value = t;
    store("theme", t);
  }
  applyFont();
  applyTheme(store("theme") || "light");

  document.getElementById("font-up").addEventListener("click", function () { fs = Math.min(30, fs + 1); store("fs", fs); applyFont(); });
  document.getElementById("font-down").addEventListener("click", function () { fs = Math.max(14, fs - 1); store("fs", fs); applyFont(); });
  document.getElementById("theme").addEventListener("change", function (e) {
    applyTheme(e.target.value);
  });

  // ---------- comentários/reações/views (backend próprio, server/editor-api.js) ----------
  // Leitores comentam sem login. Só a autora entra (e-mail + senha, conta criada com
  // server/criar-usuario.js). A senha nunca é guardada aqui: o backend devolve um token
  // de sessão, e quem decide o que a autora pode fazer são as checagens no próprio backend.
  function api(path, options) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 10000);
    options = options || {};
    options.signal = ctrl.signal;
    return fetch(path, options).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("http");
      return r;
    });
  }

  function commentsEnabled() {
    var c = cfg.comments;
    return !!(c && c.enabled);
  }

  var SESSION_KEY = "author_session"; // compartilhada entre as histórias (sem prefixo)

  function readSession() {
    try { return JSON.parse(store(SESSION_KEY) || "null"); } catch (e) { return null; }
  }
  function saveSession(s) { store(SESSION_KEY, s ? JSON.stringify(s) : ""); }
  function authorLoggedIn() { return !!readSession(); }

  function authorLogin(email, password) {
    return api("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email, password: password })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) { saveSession({ token: d.token, name: d.name }); });
  }
  function authorLogout() {
    var s = readSession();
    saveSession(null);
    if (s) api("/api/auth/logout", { method: "POST", headers: { Authorization: "Bearer " + s.token } }).catch(function () {});
  }

  // como api(), mas autenticada como autora
  function authorApi(path, options) {
    var s = readSession();
    if (!s) return Promise.reject(new Error("no session"));
    options = options || {};
    options.headers = Object.assign({ Authorization: "Bearer " + s.token }, options.headers || {});
    return api(path, options);
  }

  // ctx = { chapterId, paraIdx, reload }. replies = lista de respostas (null = já é uma resposta).
  function commentItem(c, replies, ctx) {
    var li = el("li", { "class": "comment" + (c.is_author ? " comment-author" : "") });
    var head = el("div", { "class": "comment-head" });
    var who = el("span");
    who.appendChild(el("strong", null, c.author));
    if (c.is_author) who.appendChild(el("span", { "class": "comment-badge" }, "autora"));
    head.appendChild(who);
    head.appendChild(el("span", { "class": "comment-date" }, new Date(c.created_at).toLocaleDateString("pt-BR")));
    li.appendChild(head);
    li.appendChild(el("p", null, c.body));

    if (ctx && c.id != null && authorLoggedIn()) {
      var actions = el("div", { "class": "comment-actions" });
      var replyForm = null;
      if (replies) { // só comentário raiz recebe resposta (uma camada)
        var rbtn = el("button", { type: "button", "class": "comment-action" }, "Responder");
        rbtn.addEventListener("click", function () {
          if (replyForm) { replyForm.remove(); replyForm = null; return; }
          replyForm = buildReplyForm(c, ctx);
          li.appendChild(replyForm);
          replyForm.querySelector("textarea").focus({ preventScroll: true });
        });
        actions.appendChild(rbtn);
      }
      var dbtn = el("button", { type: "button", "class": "comment-action comment-action-del" }, "Apagar");
      dbtn.addEventListener("click", function () {
        if (!window.confirm(replies && replies.length ? "Apagar este comentário e as respostas dele?" : "Apagar este comentário?")) return;
        dbtn.disabled = true;
        authorApi("/api/comments/" + encodeURIComponent(c.id), { method: "DELETE" })
          .then(function () { ctx.reload(); })
          .catch(function () { dbtn.disabled = false; dbtn.textContent = "Erro ao apagar"; });
      });
      actions.appendChild(dbtn);
      li.appendChild(actions);
    }

    if (replies && replies.length) {
      var ul = el("ul", { "class": "comment-replies" });
      replies.forEach(function (r) { ul.appendChild(commentItem(r, null, ctx)); });
      li.appendChild(ul);
    }
    return li;
  }

  function buildReplyForm(parent, ctx) {
    var form = el("form", { "class": "comment-form comment-reply-form", autocomplete: "off" });
    var ta = el("textarea", { maxlength: "2000", required: "required", rows: "2", placeholder: "Responder como autora...", "aria-label": "Resposta" });
    var btn = el("button", { type: "submit", "class": "btn primary" }, "Publicar resposta");
    var msg = el("p", { "class": "notice", role: "status" });
    [ta, btn, msg].forEach(function (n) { form.appendChild(n); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = ta.value.trim();
      if (!text) return;
      btn.disabled = true;
      msg.textContent = "Enviando...";
      authorApi("/api/comments/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapter_id: ctx.chapterId, paragraph_index: ctx.paraIdx,
          body: text, parent_id: parent.id
        })
      }).then(function () { ctx.reload(); })
        .catch(function () { msg.textContent = "Erro ao responder. Entre de novo e tente outra vez."; btn.disabled = false; });
    });
    return form;
  }

  // ---------- comentários por parágrafo ----------
  function toggleParaPanel(wrap, chapterId, paraIdx) {
    var existing = wrap.querySelector(".para-panel");
    if (existing) { existing.remove(); return; }
    var panel = buildParaPanel(chapterId, paraIdx);
    wrap.appendChild(panel);
    // preventScroll: o foco não pode rolar a página por conta própria (com scroll suave ele passava do ponto).
    // Depois, rolagem mínima e instantânea só se o painel estiver cortado.
    var nameInput = panel.querySelector(".para-panel-name");
    if (nameInput) nameInput.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "nearest", behavior: "instant" });
  }

  function buildParaPanel(chapterId, paraIdx) {
    var panel = el("div", { "class": "para-panel" });

    var closeBar = el("div", { "class": "para-panel-close-bar" });
    var closeBtn = el("button", { type: "button", "class": "para-panel-close", "aria-label": "Fechar comentários" }, "×");
    closeBtn.addEventListener("click", function () { panel.remove(); });
    closeBar.appendChild(closeBtn);
    panel.appendChild(closeBar);

    var list = el("ul", { "class": "comment-list para-comment-list" });
    var status = el("p", { "class": "notice" }, "Carregando...");
    panel.appendChild(status);
    panel.appendChild(list);

    function loadComments() {
      list.innerHTML = "";
      status.textContent = "Carregando...";
      api("/api/public/comments?chapter_id=" + encodeURIComponent(chapterId) + "&paragraph_index=" + paraIdx)
        .then(function (r) { return r.json(); })
        .then(function (rows) {
          status.textContent = rows.length ? "" : "Nenhum comentário ainda.";
          var kids = {};
          rows.forEach(function (row) {
            if (row.parent_id != null) (kids[row.parent_id] = kids[row.parent_id] || []).push(row);
          });
          var ctx = { chapterId: chapterId, paraIdx: paraIdx, reload: loadComments };
          rows.forEach(function (row) {
            if (row.parent_id == null) list.appendChild(commentItem(row, kids[row.id] || [], ctx));
          });
        })
        .catch(function () { status.textContent = "Não foi possível carregar."; });
    }
    loadComments();

    var form = el("form", { "class": "comment-form", autocomplete: "off" });
    var name = el("input", { type: "text", maxlength: "50", required: "required", placeholder: "Seu nome ou apelido", "aria-label": "Nome", "class": "para-panel-name" });
    var body = el("textarea", { maxlength: "2000", required: "required", rows: "3", placeholder: "Comente este trecho...", "aria-label": "Comentário" });
    var trap = el("input", { type: "text", name: "site", tabindex: "-1", autocomplete: "off", "aria-hidden": "true", "class": "trap" });
    var btn = el("button", { type: "submit", "class": "btn primary" }, "Enviar");
    var msg = el("p", { "class": "notice", role: "status" });
    [name, body, trap, btn, msg].forEach(function (n) { form.appendChild(n); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (trap.value) return;
      var last = parseInt(store("lastComment"), 10) || 0;
      if (Date.now() - last < 30000) { msg.textContent = "Aguarde alguns segundos."; return; }
      var author = name.value.trim(), text = body.value.trim();
      if (!author || !text) return;
      btn.disabled = true;
      msg.textContent = "Enviando...";
      api("/api/public/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapter_id: chapterId, paragraph_index: paraIdx, author: author, body: text })
      }).then(function () {
        store("lastComment", String(Date.now()));
        body.value = "";
        msg.textContent = "Comentário enviado!";
        loadComments();
      }).catch(function () {
        msg.textContent = "Erro ao enviar. Tente novamente.";
      }).then(function () { btn.disabled = false; });
    });

    panel.appendChild(form);
    return panel;
  }

  // ---------- reações por capítulo ----------
  // emoji = valor salvo no banco (nao muda); icone = desenho 2D fixo, pra nao depender
  // de como cada aparelho desenha o emoji nativo (Windows, Android, iPhone ficam bem diferentes).
  var REACTIONS = [
    { emoji: "❤️", icone: "img/reacoes/coracao.svg", rotulo: "Amei" },
    { emoji: "😭", icone: "img/reacoes/choro.svg", rotulo: "Chorei" },
    { emoji: "👀", icone: "img/reacoes/olhos.svg", rotulo: "De olho" },
    { emoji: "🔥", icone: "img/reacoes/fogo.svg", rotulo: "Pegando fogo" },
    { emoji: "🥺", icone: "img/reacoes/implorando.svg", rotulo: "Imploro" }
  ];

  function reactionsEnabled() { return commentsEnabled(); }

  function loadedReactions(chapterId, btns, counts) {
    btns.forEach(function (btn) {
      var emoji = btn.dataset.emoji;
      var n = counts[emoji] || 0;
      btn.querySelector(".rx-count").textContent = n > 0 ? (n >= 1000 ? (n / 1000).toFixed(1) + "k" : n) : "";
    });
  }

  function renderReactions(chapter) {
    if (!reactionsEnabled()) return document.createDocumentFragment();

    var wrap = el("div", { "class": "reactions-wrap" });
    wrap.appendChild(el("p", { "class": "reactions-label" }, "O que você achou?"));
    var bar = el("div", { "class": "reactions-bar" });

    var voted = store("rx_" + chapter.id); // emoji já votado neste capítulo

    var btns = REACTIONS.map(function (r) {
      var btn = el("button", {
        "class": "rx-btn" + (voted === r.emoji ? " rx-active" : ""),
        "data-emoji": r.emoji,
        "aria-label": "Reagir com " + r.rotulo,
        "type": "button"
      });
      btn.appendChild(el("img", { src: r.icone, alt: "", loading: "lazy", "class": "rx-icone" }));
      var cnt = el("span", { "class": "rx-count" });
      btn.appendChild(cnt);
      bar.appendChild(btn);
      return btn;
    });

    wrap.appendChild(bar);

    // carrega contagens
    function fetchCounts() {
      api("/api/public/reactions?chapter_id=" + encodeURIComponent(chapter.id))
        .then(function (r) { return r.json(); })
        .then(function (rows) {
          var map = {};
          rows.forEach(function (row) { map[row.emoji] = row.total; });
          loadedReactions(chapter.id, btns, map);
        })
        .catch(function () {}); // silencioso — contagens não são críticas
    }

    // clique numa reação
    btns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var emoji = btn.dataset.emoji;
        var prev = store("rx_" + chapter.id);

        // já votou no mesmo: desfaz localmente, não remove do servidor (sem DELETE por segurança)
        if (prev === emoji) {
          store("rx_" + chapter.id, "");
          btns.forEach(function (b) { b.classList.remove("rx-active"); });
          return;
        }

        // marca como votado localmente
        store("rx_" + chapter.id, emoji);
        btns.forEach(function (b) { b.classList.toggle("rx-active", b.dataset.emoji === emoji); });

        api("/api/public/reactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chapter_id: chapter.id, emoji: emoji })
        }).then(function () {
          fetchCounts();
        }).catch(function () {});
      });
    });

    fetchCounts();
    return wrap;
  }

  // Comentários do capítulo inteiro, no fim da página (paragraph_index = -1, o padrão da tabela).
  // Os comentários por parágrafo usam índices >= 0, então não se misturam.
  function renderComments(chapter) {
    if (!commentsEnabled()) return document.createDocumentFragment();
    var wrap = el("section", { "class": "chapter-comments" });
    var btn = el("button", { type: "button", "class": "btn chapter-comments-btn" }, "Comentar o capítulo");
    btn.addEventListener("click", function () { toggleParaPanel(wrap, chapter.id, -1); });
    wrap.appendChild(btn);
    return wrap;
  }

  // ---------- nota da autora ----------
  function renderAuthorNote(lines) {
    if (!lines.length) return null;

    var wrap = el("details", { "class": "author-note" });
    var summary = el("summary", { "class": "author-note-header" });
    summary.appendChild(el("span", { "class": "author-note-label" }, "Nota da autora"));
    summary.appendChild(el("span", { "class": "author-note-chevron" }, "▾"));
    wrap.appendChild(summary);

    var body = el("div", { "class": "author-note-body" });
    lines.join("\n").split(/\n{2,}/).forEach(function (par) {
      par = par.trim();
      if (par) body.appendChild(el("p", null, par.replace(/\n/g, " ")));
    });
    wrap.appendChild(body);
    return wrap;
  }

  // ---------- visualizações por capítulo ----------
  function trackView(chapterId, viewEl) {
    if (!commentsEnabled()) return;

    // mostra contagem
    function showCount(n) {
      if (n > 0) {
        viewEl.textContent = " · " + (n >= 1000 ? (n / 1000).toFixed(1) + "k" : n) + " leituras";
      }
    }

    // busca contagem atual
    api("/api/public/views?chapter_id=" + encodeURIComponent(chapterId))
      .then(function (r) { return r.json(); })
      .then(function (d) { showCount(d.total + 1); }) // +1 pela visita atual
      .catch(function () {});

    // registra visita (sem await — dispara e esquece)
    api("/api/public/views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapter_id: chapterId })
    }).then(function () {
      // após registrar, busca contagem atualizada
      api("/api/public/views?chapter_id=" + encodeURIComponent(chapterId))
        .then(function (r) { return r.json(); })
        .then(function (d) { showCount(d.total); })
        .catch(function () {});
    }).catch(function () {});
  }

  // ---------- personagens ----------
  function personagensPage() {
    document.title = "Personagens · " + cfg.title;
    loadPersonagensData()
      .then(function (pData) {
        var nucleos = pData.nucleos;
        var box = el("section", { "class": "personagens-page" });
        box.appendChild(el("h1", { "class": "personagens-titulo" }, "Personagens"));
        nucleos.forEach(function (nucleo) {
          var sec = el("div", { "class": "nucleo" });
          sec.appendChild(el("h2", { "class": "nucleo-nome" }, nucleo.nucleo));
          nucleo.personagens.forEach(function (p) {
            // card: foto + descrição
            var card = el("div", { "class": "char-card" });
            var fotoWrap = el("div", { "class": "char-foto-wrap" });
            fotoWrap.appendChild(el("img", { src: p.foto, alt: p.nome, "class": "char-foto", loading: "lazy" }));
            card.appendChild(fotoWrap);
            var info = el("div", { "class": "char-info" });
            info.appendChild(el("h3", { "class": "char-nome" }, p.nome));
            p.descricao.forEach(function (par) {
              info.appendChild(el("p", { "class": "char-desc" }, par));
            });
            card.appendChild(info);
            sec.appendChild(card);

            // perfil(s) do Twitter — aceita objeto único ou array
            if (p.twitter) {
              var twList = Array.isArray(p.twitter) ? p.twitter : [p.twitter];
              twList.forEach(function (tw) {
                var perfil = el("div", { "class": "char-twitter" });
                if (tw.banner) {
                  var banner = el("div", { "class": "char-tw-banner" });
                  var bannerImg = el("img", { src: tw.banner, alt: "", loading: "lazy" });
                  if (tw.banner_position) bannerImg.style.objectPosition = tw.banner_position;
                  if (tw.banner_fit === "contain") bannerImg.style.objectFit = "contain";
                  banner.appendChild(bannerImg);
                  perfil.appendChild(banner);
                }
                var twHead = el("div", { "class": "char-tw-head" });
                var twAvatar = el("div", { "class": "char-tw-avatar" });
                if (tw.avatar) twAvatar.appendChild(el("img", { src: tw.avatar, alt: p.nome, loading: "lazy" }));
                twHead.appendChild(twAvatar);
                var twNomeWrap = el("div", { "class": "char-tw-nome-wrap" });
                var twNome = el("span", { "class": "char-tw-nome" });
                twNome.appendChild(document.createTextNode(tw.nome_exibicao || p.nome));
                twNomeWrap.appendChild(twNome);
                if (tw.privada) {
                  var lockSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                  lockSvg.setAttribute("viewBox", "0 0 24 24"); lockSvg.setAttribute("width", "14"); lockSvg.setAttribute("height", "14");
                  lockSvg.setAttribute("aria-label", "conta privada"); lockSvg.setAttribute("class", "char-tw-lock");
                  lockSvg.innerHTML = '<path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/>';
                  twNomeWrap.appendChild(lockSvg);
                }
                twHead.appendChild(twNomeWrap);
                if (tw.handle) twHead.appendChild(el("div", { "class": "char-tw-handle" }, tw.handle));
                if (tw.bio) twHead.appendChild(el("div", { "class": "char-tw-bio" }, tw.bio));
                if (tw.localizacao || tw.link) {
                  var metaRow = el("div", { "class": "char-tw-meta-row" });
                  if (tw.localizacao) {
                    var loc = el("div", { "class": "char-tw-loc" });
                    var pinSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                    pinSvg.setAttribute("viewBox", "0 0 24 24"); pinSvg.setAttribute("width", "14"); pinSvg.setAttribute("height", "14");
                    pinSvg.setAttribute("aria-hidden", "true"); pinSvg.setAttribute("class", "char-tw-loc-icon");
                    pinSvg.innerHTML = '<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>';
                    loc.appendChild(pinSvg);
                    loc.appendChild(document.createTextNode(" " + tw.localizacao));
                    metaRow.appendChild(loc);
                  }
                  if (tw.link) {
                    var linkWrap = el("div", { "class": "char-tw-loc" });
                    var linkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
                    linkSvg.setAttribute("viewBox", "0 0 24 24"); linkSvg.setAttribute("width", "14"); linkSvg.setAttribute("height", "14");
                    linkSvg.setAttribute("aria-hidden", "true"); linkSvg.setAttribute("class", "char-tw-loc-icon");
                    linkSvg.innerHTML = '<path d="M17 7h-4v2h4c1.65 0 3 1.35 3 3s-1.35 3-3 3h-4v2h4c2.76 0 5-2.24 5-5s-2.24-5-5-5zm-6 8H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-2zm-1-4h8v2H10z"/>';
                    linkWrap.appendChild(linkSvg);
                    var linkLabel = tw.link_label || tw.link.replace(/^https?:\/\//, "");
                    var linkA = el("a", { href: tw.link, target: "_blank", rel: "noopener noreferrer", "class": "char-tw-link" }, " " + linkLabel);
                    linkWrap.appendChild(linkA);
                    metaRow.appendChild(linkWrap);
                  }
                  twHead.appendChild(metaRow);
                }
                perfil.appendChild(twHead);
                if (tw.seguindo || tw.seguidores) {
                  var twStats = el("div", { "class": "char-tw-stats" });
                  var s1 = el("span"); s1.appendChild(el("b", null, tw.seguindo)); s1.appendChild(document.createTextNode(" Seguindo"));
                  var s2 = el("span"); s2.appendChild(el("b", null, tw.seguidores)); s2.appendChild(document.createTextNode(" Seguidores"));
                  twStats.appendChild(s1);
                  twStats.appendChild(s2);
                  perfil.appendChild(twStats);
                }
                sec.appendChild(perfil);
              });
            }
          });

          // Apresentação dos Grupos do Núcleo
          if (nucleo.grupos || nucleo.grupo) {
            var gruposList = nucleo.grupos ? (Array.isArray(nucleo.grupos) ? nucleo.grupos : [nucleo.grupos]) : [nucleo.grupo];
            gruposList.forEach(function (g) {
              sec.appendChild(renderWhatsappGrupo(g));
            });
          }

          box.appendChild(sec);
        });
        view.replaceChildren(box);
        window.scrollTo(0, 0);
      })
      .catch(function () {
        view.replaceChildren(el("p", { "class": "notice" }, "Não foi possível carregar os personagens."));
      });
  }
  // ---------- Instagram ----------
  var _igCache = null;
  function loadInstagramData() {
    if (_igCache) return Promise.resolve(_igCache);
    return fetch("instagram.json" + _bv)
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function (d) {
        d.perfil = d.perfil || {};
        d.posts = Array.isArray(d.posts) ? d.posts : [];
        d.byId = {};
        d.posts.forEach(function (p) { if (p && p.id) d.byId[String(p.id).toLowerCase()] = p; });
        _igCache = d;
        return d;
      })
      .catch(function () { return { perfil: {}, posts: [], byId: {} }; });
  }

  var IG_SVG = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  var IG_ICONS = {
    logo: '<svg ' + IG_SVG + ' width="22" height="22"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    heart: '<svg ' + IG_SVG + ' width="24" height="24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    comment: '<svg ' + IG_SVG + ' width="24" height="24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    prev: '<svg ' + IG_SVG + ' width="18" height="18"><polyline points="15 18 9 12 15 6"/></svg>',
    next: '<svg ' + IG_SVG + ' width="18" height="18"><polyline points="9 18 15 12 9 6"/></svg>',
    multi: '<svg ' + IG_SVG + ' width="18" height="18"><rect x="7" y="7" width="13" height="13" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/></svg>'
  };
  function igIcon(name) {
    var s = el("span", { "class": "ig-icon", "aria-hidden": "true" });
    s.innerHTML = IG_ICONS[name];
    return s;
  }

  function igImages(post) {
    var list = post.imagens || (post.imagem ? [post.imagem] : []);
    return list.map(safeImgSrc).filter(Boolean);
  }

  // Imagem(ns) do post, com carrossel quando houver mais de uma
  function buildIgMedia(post) {
    var imgs = igImages(post);
    var media = el("div", { "class": "ig-media" });
    var slides = [], dots = [], cur = 0;
    if (!imgs.length) imgs = [""];
    imgs.forEach(function (src, i) {
      var slide = el("div", { "class": "ig-slide" + (i === 0 ? " active" : "") });
      function missing() { slide.classList.add("ig-missing"); slide.appendChild(igIcon("logo")); }
      if (src) {
        var im = el("img", { src: src, alt: (post.legenda || "Foto").slice(0, 80), loading: "lazy" });
        im.addEventListener("error", function () { im.remove(); missing(); });
        slide.appendChild(im);
      } else { missing(); }
      media.appendChild(slide);
      slides.push(slide);
    });
    if (slides.length > 1) {
      var dotsBox = el("div", { "class": "ig-dots" });
      slides.forEach(function (s, i) {
        var d = el("span", { "class": "ig-dot" + (i === 0 ? " active" : "") });
        dots.push(d); dotsBox.appendChild(d);
      });
      var go = function (n) {
        cur = (n + slides.length) % slides.length;
        slides.forEach(function (s, i) {
          s.classList.toggle("active", i === cur);
          dots[i].classList.toggle("active", i === cur);
        });
      };
      var prev = el("button", { type: "button", "class": "ig-nav ig-nav-prev", "aria-label": "Foto anterior" });
      prev.appendChild(igIcon("prev"));
      prev.addEventListener("click", function () { go(cur - 1); });
      var next = el("button", { type: "button", "class": "ig-nav ig-nav-next", "aria-label": "Próxima foto" });
      next.appendChild(igIcon("next"));
      next.addEventListener("click", function () { go(cur + 1); });
      media.appendChild(prev); media.appendChild(next); media.appendChild(dotsBox);
    }
    return media;
  }

  function igCommentItem(c) {
    var raw = (c.author || "Anônimo").trim();
    var name = raw.indexOf("|") !== -1 ? (raw.split("|")[1] || raw.split("|")[0]).trim() : raw;
    var li = el("li", { "class": "ig-comment" });
    li.appendChild(el("strong", null, name.replace(/^@/, "")));
    li.appendChild(document.createTextNode(" "));
    var t = el("span");
    inlineTweet(t, c.body || "");
    li.appendChild(t);
    return li;
  }

  // Post completo (usado na aba, no modal e nos capítulos)
  // opts.comments: mostra lista e formulário de comentários dos leitores
  function buildIgPost(post, perfil, opts) {
    opts = opts || {};
    var id = String(post.id || "");
    var cid = /^[A-Za-z0-9_-]{1,17}$/.test(id) ? "ig-" + id : "";
    var online = !!cid && commentsEnabled();
    var user = perfil.usuario || "usuario";
    var card = el("article", { "class": "ig-post" });

    var head = el("div", { "class": "ig-head" });
    var av = el("div", { "class": "ig-avatar" });
    var foto = safeImgSrc(perfil.foto);
    if (foto) av.appendChild(el("img", { src: foto, alt: user, loading: "lazy" }));
    else av.textContent = user.charAt(0).toUpperCase();
    head.appendChild(av);
    var who = el("div", { "class": "ig-who" });
    who.appendChild(el("span", { "class": "ig-user" }, user));
    if (post.local) who.appendChild(el("span", { "class": "ig-local" }, post.local));
    head.appendChild(who);
    card.appendChild(head);

    card.appendChild(buildIgMedia(post));

    // ações + curtidas
    var actions = el("div", { "class": "ig-actions" });
    var likeBtn = el("button", { type: "button", "class": "ig-like", "aria-label": "Curtir" });
    likeBtn.appendChild(igIcon("heart"));
    actions.appendChild(likeBtn);
    actions.appendChild(igIcon("comment"));
    card.appendChild(actions);

    var likesEl = el("div", { "class": "ig-likes" });
    card.appendChild(likesEl);

    var base = parseInt(post.curtidas_base, 10) || 0;
    var real = 0;
    var lk = "ig_l_" + id, pk = "ig_p_" + id;
    var liked = store(lk) === "1", posted = store(pk) === "1";
    function paintLikes() {
      var n = Math.max(0, base + real - (posted && !liked ? 1 : 0));
      likesEl.textContent = n === 1 ? "1 curtida" : n.toLocaleString("pt-BR") + " curtidas";
      likeBtn.classList.toggle("liked", liked);
    }
    paintLikes();
    if (online) {
      api("/api/public/reactions?chapter_id=" + cid)
        .then(function (r) { return r.json(); })
        .then(function (rows) {
          var row = rows.filter(function (r) { return r.emoji === "\u2764\uFE0F"; })[0];
          real = row ? row.total : 0;
          paintLikes();
        })
        .catch(function () {});
    }
    likeBtn.addEventListener("click", function () {
      if (!liked) {
        liked = true;
        if (!posted) {
          posted = true; real++; store(pk, "1");
          if (online) {
            api("/api/public/reactions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chapter_id: cid, emoji: "\u2764\uFE0F" })
            }).catch(function () {});
          }
        }
      } else { liked = false; }
      store(lk, liked ? "1" : "0");
      paintLikes();
    });

    // legenda e data
    if (post.legenda) {
      var cap = el("div", { "class": "ig-caption" });
      cap.appendChild(el("strong", null, user));
      cap.appendChild(document.createTextNode(" "));
      var capText = el("span");
      inlineTweet(capText, post.legenda);
      cap.appendChild(capText);
      card.appendChild(cap);
    }
    if (post.data) card.appendChild(el("div", { "class": "ig-date" }, post.data));

    // comentários dos leitores
    if (opts.comments && online) {
      var list = el("ul", { "class": "ig-comments" });
      card.appendChild(list);
      api("/api/public/comments?chapter_id=" + cid + "&paragraph_index=0")
        .then(function (r) { return r.json(); })
        .then(function (rows) { rows.forEach(function (row) { list.appendChild(igCommentItem(row)); }); })
        .catch(function () {});

      var form = el("form", { "class": "ig-form", autocomplete: "off" });
      var nameIn = el("input", { type: "text", maxlength: "35", required: "required", placeholder: "Seu nome ou @usuario", "aria-label": "Nome", "class": "ig-form-name", value: store("author_handle") || store("author_name") || store("author") || "" });
      var row = el("div", { "class": "ig-form-row" });
      var bodyIn = el("input", { type: "text", maxlength: "500", required: "required", placeholder: "Adicione um comentário...", "aria-label": "Comentário", "class": "ig-form-body" });
      var send = el("button", { type: "submit", "class": "ig-form-send" }, "Publicar");
      row.appendChild(bodyIn); row.appendChild(send);
      var msg = el("p", { "class": "ig-form-msg", role: "status" });
      form.appendChild(nameIn); form.appendChild(row); form.appendChild(msg);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var last = parseInt(store("lastComment"), 10) || 0;
        if (Date.now() - last < 30000) { msg.textContent = "Aguarde alguns segundos."; return; }
        var author = nameIn.value.trim(), text = bodyIn.value.trim();
        if (!author || !text) return;
        send.disabled = true; msg.textContent = "";
        api("/api/public/comments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chapter_id: cid, paragraph_index: 0, author: author, body: text })
        }).then(function () {
          store("lastComment", String(Date.now()));
          store("author", author);
          list.appendChild(igCommentItem({ author: author, body: text }));
          bodyIn.value = "";
        }).catch(function () {
          msg.textContent = "Erro ao publicar. Tente novamente.";
        }).then(function () { send.disabled = false; });
      });
      card.appendChild(form);
    }
    return card;
  }

  // Modal com o post expandido
  function openIgModal(post, perfil) {
    var prevFocus = document.activeElement;
    var overlay = el("div", { "class": "ig-modal", role: "dialog", "aria-modal": "true", "aria-label": "Post do Instagram" });
    var box = el("div", { "class": "ig-modal-box" });
    var closeBtn = el("button", { type: "button", "class": "ig-modal-close", "aria-label": "Fechar" }, "×");
    box.appendChild(closeBtn);
    box.appendChild(buildIgPost(post, perfil, { comments: true }));
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    document.body.classList.add("ig-modal-open");
    function close() {
      overlay.remove();
      document.body.classList.remove("ig-modal-open");
      document.removeEventListener("keydown", onKey);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    closeBtn.addEventListener("click", close);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
    closeBtn.focus();
  }

  // Cabeçalho do perfil + grade 3 colunas (usado na aba Instagram e no bloco ::: perfil)
  // opts.posts: lista de posts a exibir; opts.actions: mostra os botões Seguir/Mensagem
  function buildIgProfile(d, opts) {
      var p = d.perfil;
      var posts = opts.posts;
      var page = el("section", { "class": opts.actions ? "ig-page ig-page-inline" : "ig-page" });

      var top = el("header", { "class": "ig-profile" });
      var av = el("div", { "class": "ig-profile-avatar" });
      var foto = safeImgSrc(p.foto);
      if (foto) av.appendChild(el("img", { src: foto, alt: p.usuario || "", loading: "lazy" }));
      else av.appendChild(igIcon("logo"));
      top.appendChild(av);

      var info = el("div", { "class": "ig-profile-info" });
      info.appendChild(el("h1", { "class": "ig-profile-user" }, p.usuario || "instagram"));
      var stats = el("div", { "class": "ig-profile-stats" });
      [[p.posts != null ? p.posts : d.posts.length, "posts"], [p.seguidores, "seguidores"], [p.seguindo, "seguindo"]].forEach(function (s) {
        if (s[0] == null || s[0] === "") return;
        var sp = el("span");
        sp.appendChild(el("b", null, String(s[0])));
        sp.appendChild(document.createTextNode(" " + s[1]));
        stats.appendChild(sp);
      });
      info.appendChild(stats);
      if (p.nome) info.appendChild(el("div", { "class": "ig-profile-name" }, p.nome));
      if (p.bio) {
        var bio = el("div", { "class": "ig-profile-bio" });
        String(p.bio).split("\n").forEach(function (line, i) {
          if (i) bio.appendChild(el("br"));
          inlineTweet(bio, line);
        });
        info.appendChild(bio);
      }
      top.appendChild(info);
      page.appendChild(top);

      if (opts.actions) {
        var acts = el("div", { "class": "ig-profile-actions" });
        acts.appendChild(el("span", { "class": "ig-btn ig-btn-follow" }, "Seguir"));
        acts.appendChild(el("span", { "class": "ig-btn" }, "Mensagem"));
        page.appendChild(acts);
      }

      if (!posts.length) {
        page.appendChild(el("p", { "class": "notice" }, "Nenhum post ainda."));
      } else {
        var grid = el("div", { "class": "ig-grid" });
        posts.forEach(function (post) {
          var cell = el("button", { type: "button", "class": "ig-cell", "aria-label": "Abrir post: " + (post.legenda || post.id || "").slice(0, 60) });
          var imgs = igImages(post);
          if (imgs.length) {
            var im = el("img", { src: imgs[0], alt: "", loading: "lazy" });
            im.addEventListener("error", function () { im.remove(); cell.classList.add("ig-missing"); cell.appendChild(igIcon("logo")); });
            cell.appendChild(im);
          } else {
            cell.classList.add("ig-missing");
            cell.appendChild(igIcon("logo"));
          }
          if (imgs.length > 1) {
            var mk = igIcon("multi"); mk.classList.add("ig-cell-multi");
            cell.appendChild(mk);
          }
          cell.addEventListener("click", function () { openIgModal(post, p); });
          grid.appendChild(cell);
        });
        page.appendChild(grid);
      }
      return page;
  }

  function instagramPage() {
    document.title = "Instagram · " + cfg.title;
    loadInstagramData().then(function (d) {
      view.replaceChildren(buildIgProfile(d, { posts: d.posts }));
      window.scrollTo(0, 0);
    });
  }

  // ---------- Computador da Lorena (desktop Arch Linux simulado) ----------
  // Conteúdo real (comandos do terminal, arquivos, textos, página do navegador) vem de
  // error/computador.json — o que está aqui é só a moldura; o texto de cada app é dela.
  var _pcCache = null;
  function loadComputadorData() {
    if (_pcCache) return Promise.resolve(_pcCache);
    return fetch("computador.json" + _bv)
      .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
      .then(function (d) { _pcCache = d; return d; })
      .catch(function () { return {}; });
  }

  // Sistema de arquivos do computador da Lorena (banco de dados, via server/editor-api.js).
  // Vem em lista plana (cada item sabe sua pasta-mãe); aqui vira uma árvore navegável.
  var _pcFsCache = null;
  function loadPcArquivos() {
    if (_pcFsCache) return Promise.resolve(_pcFsCache);
    return api("/api/public/pc-arquivos")
      .then(function (r) { return r.json(); })
      .catch(function () { return []; })
      .then(function (linhas) {
        var porId = {};
        linhas.forEach(function (l) { porId[l.id] = Object.assign({}, l, { filhos: [] }); });
        var raiz = [];
        linhas.forEach(function (l) {
          var no = porId[l.id];
          if (l.pasta_pai != null && porId[l.pasta_pai]) porId[l.pasta_pai].filhos.push(no);
          else raiz.push(no);
        });
        var fs = { porId: porId, raiz: raiz };
        _pcFsCache = fs;
        return fs;
      });
  }

  var _pcDiarioCache = null;
  function loadPcDiario() {
    if (_pcDiarioCache) return Promise.resolve(_pcDiarioCache);
    return api("/api/public/pc-diario")
      .then(function (r) { return r.json(); })
      .catch(function () { return []; })
      .then(function (autores) { _pcDiarioCache = autores; return autores; });
  }

  var PC_APPS = [
    { id: "terminal", nome: "Terminal", glifo: ">_", dica: "digite \"help\" dentro do terminal pra ver a lista de comandos" },
    { id: "vscode", nome: "VS Code", glifo: "{ }", dica: "clique num arquivo na lateral pra abrir ele" },
    { id: "arquivos", nome: "Arquivos", glifo: "▤", dica: "clique numa pasta pra entrar, num arquivo pra ler, ou em \"..\" pra voltar" },
    { id: "editor", nome: "Editor de Texto", glifo: "✎", dica: "clique numa aba pra trocar de pessoa, e numa entrada da lista pra ler" },
    { id: "navegador", nome: "Tor Browser", glifo: "🧅", dica: "" }
  ];

  function pcClock() {
    var d = new Date();
    function dois(n) { return String(n).padStart(2, "0"); }
    return dois(d.getHours()) + ":" + dois(d.getMinutes());
  }

  function pcEhTelaPequena() {
    return window.matchMedia("(max-width: 520px), (max-height: 520px)").matches;
  }

  // curativo colado em cima da câmera da moldura: quase sai do lugar, mas volta. enquanto
  // ele sobe, a luz azul da câmera (que fica exposta) acende, e apaga quando ele volta.
  var PC_CURATIVO_DURACAO_MS = 1300;
  function buildPcCurativo() {
    var wrap = el("div", { "class": "pc-cam-wrap" });
    var led = el("span", { "class": "pc-cam-led" });
    var curativo = el("div", { "class": "pc-curativo", title: "ela não deixa tirar" });
    var segA = el("div", { "class": "pc-cur-seg pc-cur-seg-a" });
    var segB = el("div", { "class": "pc-cur-seg pc-cur-seg-b" });
    var segC = el("div", { "class": "pc-cur-seg pc-cur-seg-c" });
    segB.appendChild(el("span", { "class": "pc-curativo-pad" }));
    segB.appendChild(segC);
    segA.appendChild(segB);
    curativo.appendChild(segA);
    curativo.addEventListener("pointerdown", function () {
      curativo.classList.remove("pc-curativo-mexe");
      led.classList.remove("pc-cam-led-aceso");
      void curativo.offsetWidth;
      curativo.classList.add("pc-curativo-mexe");
      led.classList.add("pc-cam-led-aceso");
      setTimeout(function () { led.classList.remove("pc-cam-led-aceso"); }, PC_CURATIVO_DURACAO_MS);
    });
    wrap.appendChild(led);
    wrap.appendChild(curativo);
    return wrap;
  }

  // onAbrirApp: chamado no clique de um ícone, só fora do celular (no celular continua navegando
  // pro link normal, em tela cheia, que é mais fácil no toque).
  function buildPcDesktop(onAbrirApp) {
    var wrap = el("div", { "class": "pc-desktop" });
    var icons = el("div", { "class": "pc-icons" });
    PC_APPS.forEach(function (app) {
      var icon = el("a", { "class": "pc-icon", href: "#/computador/" + app.id });
      var glyphBox = el("span", { "class": "pc-icon-glyph" });
      var img = el("img", { src: "img/computador/" + app.id + ".svg", alt: "", loading: "lazy" });
      var fallback = el("span", { "class": "pc-icon-fallback" }, app.glifo);
      fallback.hidden = true;
      img.addEventListener("error", function () { img.hidden = true; fallback.hidden = false; });
      glyphBox.appendChild(img);
      glyphBox.appendChild(fallback);
      icon.appendChild(glyphBox);
      icon.appendChild(el("span", { "class": "pc-icon-label" }, app.nome));
      if (onAbrirApp) {
        icon.addEventListener("click", function (e) {
          if (pcEhTelaPequena()) return;
          e.preventDefault();
          onAbrirApp(app.id);
        });
      }
      icons.appendChild(icon);
    });
    wrap.appendChild(icons);

    var bar = el("div", { "class": "pc-bar" });
    var btnDesligar = el("a", { href: "#/", "class": "pc-desligar", "aria-label": "Sair do computador" });
    btnDesligar.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v8"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></svg>';
    btnDesligar.addEventListener("click", pcDesligarComputador);
    bar.appendChild(btnDesligar);
    bar.appendChild(el("span", { "class": "pc-bar-user" }, "lorena@archlinux"));
    bar.appendChild(el("div", { "class": "pc-bar-janelas" }));
    var linkWindows = el("a", { href: "#/computador2", "class": "pc-bar-skin", title: "ver versão Windows" }, "⊞");
    linkWindows.addEventListener("click", function () { pcSistemaEscolhido = "windows"; });
    bar.appendChild(linkWindows);
    bar.appendChild(el("span", { "class": "pc-bar-clock" }, pcClock()));
    wrap.appendChild(bar);

    return wrap;
  }

  // mesmo computador da Lorena, só que com visual Windows 11 em vez de Arch Linux —
  // mesmos 5 aplicativos, mesmos dados (arquivos/diário vêm do mesmo banco).
  function buildWinDesktop(onAbrirApp) {
    var wrap = el("div", { "class": "win-desktop" });
    var icons = el("div", { "class": "win-icons" });
    PC_APPS.forEach(function (app) {
      var icon = el("a", { "class": "win-icon", href: "#/computador2/" + app.id });
      var glyphBox = el("span", { "class": "win-icon-glyph" });
      var img = el("img", { src: "img/computador/" + app.id + ".svg", alt: "", loading: "lazy" });
      var fallback = el("span", { "class": "win-icon-fallback" }, app.glifo);
      fallback.hidden = true;
      img.addEventListener("error", function () { img.hidden = true; fallback.hidden = false; });
      glyphBox.appendChild(img);
      glyphBox.appendChild(fallback);
      icon.appendChild(glyphBox);
      icon.appendChild(el("span", { "class": "win-icon-label" }, app.nome));
      if (onAbrirApp) {
        icon.addEventListener("click", function (e) {
          if (pcEhTelaPequena()) return;
          e.preventDefault();
          onAbrirApp(app.id);
        });
      }
      icons.appendChild(icon);
    });
    wrap.appendChild(icons);
    wrap.appendChild(el("div", { "class": "pc-bar-janelas", hidden: "" }));

    var taskbar = el("div", { "class": "win-taskbar" });
    var startMenu = el("div", { "class": "win-startmenu" });
    startMenu.hidden = true;

    function abrir(appId) {
      startMenu.hidden = true;
      btnStart.classList.remove("ativo");
      if (onAbrirApp) onAbrirApp(appId);
    }

    PC_APPS.forEach(function (app) {
      var item = el("a", { href: "#/computador2/" + app.id });
      var img = el("img", { src: "img/computador/" + app.id + ".svg", alt: "", loading: "lazy" });
      var fallback = el("span", {}, app.glifo);
      fallback.hidden = true;
      img.addEventListener("error", function () { img.hidden = true; fallback.hidden = false; });
      item.appendChild(img);
      item.appendChild(fallback);
      item.appendChild(el("span", {}, app.nome));
      if (onAbrirApp) {
        item.addEventListener("click", function (e) {
          if (pcEhTelaPequena()) return;
          e.preventDefault();
          abrir(app.id);
        });
      }
      startMenu.appendChild(item);
    });

    // botão de desligar: dentro do menu Iniciar, igual no Windows de verdade (não solto na barra)
    var rodapeMenu = el("div", { "class": "win-startmenu-rodape" });
    var btnSair = el("a", { href: "#/", "class": "win-startmenu-sair", "aria-label": "Sair do computador" });
    btnSair.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v8"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></svg>';
    btnSair.addEventListener("click", pcDesligarComputador);
    rodapeMenu.appendChild(btnSair);
    startMenu.appendChild(rodapeMenu);

    var btnStart = el("button", { type: "button", "class": "win-start", "aria-label": "Menu iniciar" });
    btnStart.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="2" y="2" width="9" height="9"/><rect x="13" y="2" width="9" height="9"/><rect x="2" y="13" width="9" height="9"/><rect x="13" y="13" width="9" height="9"/></svg>';
    btnStart.addEventListener("click", function () {
      startMenu.hidden = !startMenu.hidden;
      btnStart.classList.toggle("ativo", !startMenu.hidden);
    });
    taskbar.appendChild(btnStart);

    PC_APPS.forEach(function (app) {
      var chip = el("a", {
        href: "#/computador2/" + app.id, "class": "win-taskbar-icon",
        "aria-label": app.nome, title: app.nome
      });
      var img = el("img", { src: "img/computador/" + app.id + ".svg", alt: "", loading: "lazy" });
      img.addEventListener("error", function () { chip.textContent = app.glifo; });
      chip.appendChild(img);
      if (onAbrirApp) {
        chip.addEventListener("click", function (e) {
          if (pcEhTelaPequena()) return;
          e.preventDefault();
          abrir(app.id);
        });
      }
      taskbar.appendChild(chip);
    });

    var linkLinux = el("a", { href: "#/computador", "class": "win-taskbar-icon", title: "ver versão Arch Linux" }, "🐧");
    linkLinux.addEventListener("click", function () { pcSistemaEscolhido = "linux"; });
    taskbar.appendChild(linkLinux);
    taskbar.appendChild(el("span", { "class": "win-clock" }, pcClock()));
    taskbar.appendChild(startMenu);
    wrap.appendChild(taskbar);

    return wrap;
  }

  // ---------- sistema de arquivos (terminal + gerenciador de arquivos) ----------
  function pcFsFilhos(fs, pastaId) {
    if (pastaId == null) return fs.raiz;
    var no = fs.porId[pastaId];
    return no ? no.filhos : [];
  }
  function pcFsCaminho(fs, pastaId) {
    var partes = [];
    var atual = pastaId;
    while (atual != null) {
      var no = fs.porId[atual];
      if (!no) break;
      partes.unshift(no.nome);
      atual = no.pasta_pai;
    }
    return "~" + (partes.length ? "/" + partes.join("/") : "");
  }
  function pcFsAchar(fs, pastaId, nome) {
    return pcFsFilhos(fs, pastaId).filter(function (n) { return n.nome === nome; })[0];
  }

  var PC_NEOFETCH = [
    "       /\\         lorena@archlinux",
    "      /  \\        ------------------",
    "     /\\   \\       OS: Arch Linux x86_64",
    "    /      \\      Kernel: 6.12.9-arch1-1",
    "   /   ,,   \\     Shell: zsh 5.9",
    "  /   |  |   \\    WM: i3",
    " /_-''    ''-_\\   Terminal: foot"
  ];

  var PC_HELP = [
    "ls        lista os arquivos e pastas da pasta atual",
    "cd        entra numa pasta (cd .. volta, cd sozinho vai pra raiz)",
    "pwd       mostra o caminho da pasta atual",
    "cat       mostra o conteúdo de um arquivo de texto",
    "whoami    mostra o usuário atual",
    "clear     limpa a tela",
    "echo      repete de volta o texto digitado",
    "mkdir     cria uma pasta nova",
    "touch     cria um arquivo de texto vazio",
    "rm        apaga um arquivo ou pasta",
    "history   mostra os comandos já digitados",
    "neofetch  mostra informações do sistema",
    "help      mostra esta lista"
  ];

  function pcExecutar(fs, estado, linha) {
    var partes = linha.trim().split(/\s+/).filter(Boolean);
    var cmd = partes[0] || "";
    var args = partes.slice(1);
    if (cmd === "") return [];
    if (cmd === "pwd") return [pcFsCaminho(fs, estado.cwdId)];
    if (cmd === "whoami") return ["lorena"];
    if (cmd === "clear") { estado.limpar = true; return []; }
    if (cmd === "echo") return [args.join(" ")];
    if (cmd === "history") return estado.historico.map(function (c, i) { return (i + 1) + "  " + c; });
    if (cmd === "neofetch") return PC_NEOFETCH.slice();
    if (cmd === "help") return PC_HELP.slice();
    if (cmd === "ls") {
      var filhos = pcFsFilhos(fs, estado.cwdId);
      if (!filhos.length) return [];
      return [filhos.map(function (n) { return n.tipo === "pasta" ? n.nome + "/" : n.nome; }).join("  ")];
    }
    if (cmd === "cd") {
      var alvo = args[0];
      if (!alvo || alvo === "~") { estado.cwdId = null; return []; }
      if (alvo === "..") {
        var atualNo = fs.porId[estado.cwdId];
        estado.cwdId = atualNo ? atualNo.pasta_pai : null;
        return [];
      }
      var noCd = pcFsAchar(fs, estado.cwdId, alvo);
      if (!noCd) return ["bash: cd: " + alvo + ": Arquivo ou diretório inexistente"];
      if (noCd.tipo !== "pasta") return ["bash: cd: " + alvo + ": Not a directory"];
      estado.cwdId = noCd.id;
      return [];
    }
    if (cmd === "cat") {
      if (!args[0]) return ["cat: faltou um nome de arquivo"];
      var noCat = pcFsAchar(fs, estado.cwdId, args[0]);
      if (!noCat) return ["cat: " + args[0] + ": Arquivo ou diretório inexistente"];
      if (noCat.tipo === "pasta") return ["cat: " + args[0] + ": É um diretório"];
      if (noCat.tipo === "imagem") return ["cat: " + args[0] + ": (arquivo binário, abra pelo Arquivos)"];
      return (noCat.conteudo || "").split("\n");
    }
    if (cmd === "mkdir") {
      if (!args[0]) return ["mkdir: faltou um nome"];
      if (pcFsAchar(fs, estado.cwdId, args[0])) return ["mkdir: não foi possível criar o diretório '" + args[0] + "': Arquivo existe"];
      var novaPasta = { id: "tmp" + Date.now() + Math.random(), pasta_pai: estado.cwdId, nome: args[0], tipo: "pasta", filhos: [] };
      pcFsFilhos(fs, estado.cwdId).push(novaPasta);
      fs.porId[novaPasta.id] = novaPasta;
      return [];
    }
    if (cmd === "touch") {
      if (!args[0]) return ["touch: faltou um nome"];
      if (pcFsAchar(fs, estado.cwdId, args[0])) return [];
      var novoArq = { id: "tmp" + Date.now() + Math.random(), pasta_pai: estado.cwdId, nome: args[0], tipo: "texto", conteudo: "", filhos: [] };
      pcFsFilhos(fs, estado.cwdId).push(novoArq);
      fs.porId[novoArq.id] = novoArq;
      return [];
    }
    if (cmd === "rm") {
      if (!args[0]) return ["rm: faltou um nome"];
      var listaAtual = pcFsFilhos(fs, estado.cwdId);
      var idxRm = listaAtual.findIndex(function (n) { return n.nome === args[0]; });
      if (idxRm === -1) return ["rm: não é possível remover '" + args[0] + "': Arquivo ou diretório inexistente"];
      listaAtual.splice(idxRm, 1);
      return [];
    }
    return ["bash: " + cmd + ": comando não encontrado"];
  }

  function buildPcTerminal(d, fs) {
    var box = el("div", { "class": "pc-app pc-terminal" });
    var saida = el("div", { "class": "pc-term-saida" });
    box.appendChild(saida);

    var estado = { cwdId: null, historico: [] };
    function linhaPrompt() { return "lorena@archlinux:" + pcFsCaminho(fs, estado.cwdId) + "$ "; }

    var formLinha = el("div", { "class": "pc-term-line pc-term-input-line" });
    var promptEl = el("span", { "class": "pc-term-prompt" }, linhaPrompt());
    var input = el("input", {
      "class": "pc-term-input", type: "text", autocomplete: "off",
      autocapitalize: "off", spellcheck: "false", "aria-label": "Comando"
    });
    formLinha.appendChild(promptEl);
    formLinha.appendChild(input);

    // a linha de digitar fica sempre como a última da saída, como um terminal de verdade
    saida.appendChild(formLinha);

    var historicoIdx = -1;
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        var texto = input.value;
        input.value = "";

        var linhaFeita = el("div", { "class": "pc-term-line" });
        linhaFeita.appendChild(el("span", { "class": "pc-term-prompt" }, linhaPrompt()));
        linhaFeita.appendChild(el("span", { "class": "pc-term-cmd" }, texto));
        saida.insertBefore(linhaFeita, formLinha);

        if (texto.trim()) estado.historico.push(texto.trim());
        historicoIdx = estado.historico.length;
        var resultado = pcExecutar(fs, estado, texto);
        if (estado.limpar) {
          saida.replaceChildren(formLinha);
          estado.limpar = false;
        } else {
          resultado.forEach(function (l) { saida.insertBefore(el("pre", { "class": "pc-term-out" }, l), formLinha); });
        }
        promptEl.textContent = linhaPrompt();
        saida.scrollTop = saida.scrollHeight;
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (historicoIdx > 0) { historicoIdx--; input.value = estado.historico[historicoIdx] || ""; }
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (historicoIdx < estado.historico.length - 1) { historicoIdx++; input.value = estado.historico[historicoIdx] || ""; }
        else { historicoIdx = estado.historico.length; input.value = ""; }
      }
    });
    box.addEventListener("click", function () { input.focus(); });
    setTimeout(function () { input.focus(); }, 50);

    return box;
  }

  var PC_EXT_COLORS = {
    py: "#3572A5", js: "#f0db4f", ts: "#3178c6", json: "#cbcb41",
    md: "#9e9e9e", html: "#e44d26", css: "#264de4", txt: "#9e9e9e"
  };
  function pcFileExt(nome) {
    var m = /\.([a-z0-9]+)$/i.exec(nome || "");
    return m ? m[1].toLowerCase() : "";
  }

  // número da linha + comentário (# ou //) destacado à parte; sem interpretar o resto da sintaxe
  function buildPcCode(conteudo) {
    var box = el("div", { "class": "pc-code" });
    (conteudo || "").split("\n").forEach(function (linha, i) {
      var row = el("div", { "class": "pc-code-line" });
      row.appendChild(el("span", { "class": "pc-code-num" }, String(i + 1)));
      var idx = linha.search(/#|\/\//);
      var codigo = idx === -1 ? linha : linha.slice(0, idx);
      var comentario = idx === -1 ? "" : linha.slice(idx);
      row.appendChild(el("span", { "class": "pc-code-text" }, codigo));
      if (comentario) row.appendChild(el("span", { "class": "pc-code-comment" }, comentario));
      box.appendChild(row);
    });
    return box;
  }

  function buildPcVscode(d) {
    var v = d.vscode || {};
    var arquivos = v.arquivos || [];
    var box = el("div", { "class": "pc-app pc-vscode" });

    var activity = el("div", { "class": "pc-vscode-activity" });
    ["▤", "⌕", "⎇", "▦"].forEach(function (g, i) {
      activity.appendChild(el("span", { "class": "pc-vscode-activity-icon" + (i === 0 ? " ativo" : "") }, g));
    });
    box.appendChild(activity);

    var sidebar = el("div", { "class": "pc-vscode-sidebar" });
    sidebar.appendChild(el("div", { "class": "pc-vscode-projeto" }, v.projeto || "projeto"));
    var lista = el("ul", { "class": "pc-vscode-files" });
    arquivos.forEach(function (f, i) {
      var li = el("li", { "class": "pc-vscode-file" + (i === 0 ? " ativo" : "") });
      li.appendChild(el("span", {
        "class": "pc-vscode-file-dot",
        style: "background:" + (PC_EXT_COLORS[pcFileExt(f.nome)] || "var(--muted)")
      }));
      li.appendChild(document.createTextNode(f.nome));
      lista.appendChild(li);
    });
    sidebar.appendChild(lista);
    box.appendChild(sidebar);

    var mainCol = el("div", { "class": "pc-vscode-main-col" });
    var primeiro = arquivos[0];
    if (primeiro) {
      var tabs = el("div", { "class": "pc-vscode-tabs" });
      tabs.appendChild(el("span", { "class": "pc-vscode-tab ativo" }, primeiro.nome));
      mainCol.appendChild(tabs);
      mainCol.appendChild(buildPcCode(primeiro.conteudo || ""));
    }
    box.appendChild(mainCol);
    return box;
  }

  var PC_FOLDER_SVG = '<svg viewBox="0 0 24 24" width="40" height="40"><path fill="#64a8e0" d="M3 6a2 2 0 0 1 2-2h4.5l2 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z"/></svg>';

  function buildPcArquivos(d, fs) {
    var box = el("div", { "class": "pc-app pc-arquivos" });
    var trilha = el("div", { "class": "pc-arq-trilha" });
    var grid = el("div", { "class": "pc-pastas-grid" });
    var leitor = el("div", { "class": "pc-arq-leitor" });
    leitor.hidden = true;
    var leitorTitulo = el("div", { "class": "pc-arq-leitor-titulo" });
    var leitorVoltar = el("a", { href: "#", "class": "pc-arq-leitor-voltar" }, "← voltar");
    var leitorTexto = el("pre", { "class": "pc-arq-leitor-texto" });
    leitor.appendChild(leitorVoltar);
    leitor.appendChild(leitorTitulo);
    leitor.appendChild(leitorTexto);
    box.appendChild(trilha);
    box.appendChild(grid);
    box.appendChild(leitor);

    var cwdId = null;

    function abrirTexto(no) {
      leitorTitulo.textContent = no.nome;
      leitorTexto.textContent = no.conteudo || "";
      leitor.hidden = false;
      grid.hidden = true;
    }
    leitorVoltar.addEventListener("click", function (e) {
      e.preventDefault();
      leitor.hidden = true;
      grid.hidden = false;
    });

    function render() {
      trilha.textContent = pcFsCaminho(fs, cwdId);
      grid.replaceChildren();
      if (cwdId != null) {
        var voltar = el("div", { "class": "pc-pasta-tile" });
        voltar.appendChild(el("span", { "class": "pc-pasta-icone pc-pasta-icone-voltar", "aria-hidden": "true" }, "←"));
        voltar.appendChild(el("span", { "class": "pc-pasta-nome" }, ".."));
        voltar.addEventListener("click", function () {
          var atual = fs.porId[cwdId];
          cwdId = atual ? atual.pasta_pai : null;
          render();
        });
        grid.appendChild(voltar);
      }
      var filhos = pcFsFilhos(fs, cwdId);
      filhos.forEach(function (no) {
        var tile = el("div", { "class": "pc-pasta-tile" });
        var icone = el("span", { "class": "pc-pasta-icone", "aria-hidden": "true" });
        if (no.tipo === "pasta") {
          icone.innerHTML = PC_FOLDER_SVG;
          tile.addEventListener("click", function () { cwdId = no.id; render(); });
        } else if (no.tipo === "imagem") {
          var src = safeImgSrc(no.caminho_imagem);
          if (src) icone.appendChild(el("img", { src: src, alt: no.nome, loading: "lazy" }));
          tile.addEventListener("click", function () { if (src) window.open(src, "_blank"); });
        } else {
          icone.textContent = "▤";
          tile.addEventListener("click", function () { abrirTexto(no); });
        }
        tile.appendChild(icone);
        tile.appendChild(el("span", { "class": "pc-pasta-nome" }, no.nome));
        grid.appendChild(tile);
      });
      if (!filhos.length) grid.appendChild(el("span", { "class": "pc-pasta-vazia" }, "(vazia)"));
    }
    render();
    return box;
  }

  // Diário: abas por pessoa, lista de entradas, leitor com páginas (dados de server/seed-pc-diario.sql)
  function buildPcEditor(d, fs, diario) {
    var box = el("div", { "class": "pc-app pc-diario" });
    var autores = diario || [];

    var abas = el("div", { "class": "pc-diario-abas" });
    var corpo = el("div", { "class": "pc-diario-corpo" });
    var lista = el("div", { "class": "pc-diario-lista" });
    var leitor = el("div", { "class": "pc-diario-leitor" });
    corpo.appendChild(lista);
    corpo.appendChild(leitor);
    box.appendChild(abas);
    box.appendChild(corpo);

    var autorAtivo = autores[0] || null;
    var entradaAtiva = null;
    var paginaAtual = 0;

    function renderLeitor() {
      leitor.replaceChildren();
      if (!entradaAtiva) {
        leitor.appendChild(el("p", { "class": "pc-diario-vazio" }, "Selecione uma entrada ao lado."));
        return;
      }
      var paginas = entradaAtiva.paginas || [];
      var pagina = el("div", { "class": "pc-diario-pagina" });
      pagina.appendChild(el("p", { "class": "pc-diario-texto" }, paginas[paginaAtual] || ""));
      leitor.appendChild(pagina);

      if (paginas.length > 1) {
        var nav = el("div", { "class": "pc-diario-nav" });
        var prev = el("button", { type: "button", "class": "pc-diario-nav-btn" }, "◄");
        var cont = el("span", { "class": "pc-diario-nav-contador" }, (paginaAtual + 1) + "/" + paginas.length);
        var next = el("button", { type: "button", "class": "pc-diario-nav-btn" }, "►");
        prev.disabled = paginaAtual === 0;
        next.disabled = paginaAtual >= paginas.length - 1;
        prev.addEventListener("click", function () { paginaAtual--; renderLeitor(); });
        next.addEventListener("click", function () { paginaAtual++; renderLeitor(); });
        nav.appendChild(prev);
        nav.appendChild(cont);
        nav.appendChild(next);
        leitor.appendChild(nav);
      }
    }

    function renderLista() {
      lista.replaceChildren();
      var entradas = (autorAtivo && autorAtivo.entradas) || [];
      if (!entradas.length) { lista.appendChild(el("p", { "class": "pc-diario-vazio" }, "(sem entradas)")); return; }
      entradas.forEach(function (e) {
        var item = el("div", { "class": "pc-diario-item" + (entradaAtiva === e ? " ativo" : "") });
        item.appendChild(el("span", { "class": "pc-diario-item-data" }, e.data || ""));
        item.appendChild(el("span", { "class": "pc-diario-item-titulo" }, e.titulo || "(sem título)"));
        item.addEventListener("click", function () {
          entradaAtiva = e;
          paginaAtual = 0;
          renderLista();
          renderLeitor();
        });
        lista.appendChild(item);
      });
    }

    function renderAbas() {
      abas.replaceChildren();
      autores.forEach(function (a) {
        var aba = el("button", { type: "button", "class": "pc-diario-aba" + (autorAtivo === a ? " ativa" : "") }, a.nome);
        aba.addEventListener("click", function () {
          autorAtivo = a;
          entradaAtiva = null;
          paginaAtual = 0;
          renderAbas();
          renderLista();
          renderLeitor();
        });
        abas.appendChild(aba);
      });
    }

    renderAbas();
    renderLista();
    renderLeitor();
    return box;
  }

  function buildPcNavegador(d) {
    var n = d.navegador || {};
    var box = el("div", { "class": "pc-app pc-navegador" });
    var barra = el("div", { "class": "pc-nav-barra" });
    barra.appendChild(el("span", { "class": "pc-nav-cadeado" }, "🧅"));
    barra.appendChild(el("span", { "class": "pc-nav-url" }, n.url || ""));
    box.appendChild(barra);
    var pagina = el("div", { "class": "pc-nav-pagina" });
    if (n.titulo) pagina.appendChild(el("h2", null, n.titulo));
    pagina.appendChild(el("p", null, n.conteudo || ""));
    box.appendChild(pagina);
    return box;
  }

  var PC_BUILDERS = {
    terminal: buildPcTerminal, vscode: buildPcVscode, arquivos: buildPcArquivos,
    editor: buildPcEditor, navegador: buildPcNavegador
  };

  function buildPcRotateAviso() {
    var aviso = el("div", { "class": "pc-rotate-aviso" });
    aviso.appendChild(el("div", { "class": "pc-rotate-icone", "aria-hidden": "true" }, "⟳"));
    aviso.appendChild(el("p", null, "Para melhor experiência no celular, vire a tela"));
    aviso.appendChild(el("a", { href: "#/", "class": "pc-rotate-voltar" }, "← voltar para a história"));
    return aviso;
  }

  // ---------- gerenciador de janelas do computador (só fora do celular) ----------
  var PC_JANELA_MIN_W = 260, PC_JANELA_MIN_H = 180;

  function criarGerenciadorJanelas(desktopEl, d, fs, diario, skin) {
    var janelas = {}; // appId -> estado da janela
    var zTopo = 10;
    var taskbar = desktopEl.querySelector(".pc-bar-janelas");

    function trazerParaFrente(janelaEl) {
      zTopo++;
      janelaEl.style.zIndex = zTopo;
    }

    function atualizarTaskbar() {
      taskbar.replaceChildren();
      Object.keys(janelas).forEach(function (appId) {
        var app = PC_APPS.filter(function (a) { return a.id === appId; })[0];
        var j = janelas[appId];
        var chip = el("button", {
          type: "button",
          "class": "pc-taskbar-chip" + (j.minimizado ? "" : " ativo")
        }, app ? app.nome : appId);
        chip.addEventListener("click", function () {
          if (j.minimizado) { j.minimizado = false; j.el.hidden = false; trazerParaFrente(j.el); }
          else { j.minimizado = true; j.el.hidden = true; }
          atualizarTaskbar();
        });
        taskbar.appendChild(chip);
      });
    }

    function fecharJanela(appId) {
      var j = janelas[appId];
      if (!j) return;
      j.el.remove();
      delete janelas[appId];
      atualizarTaskbar();
    }

    function abrirJanela(appId) {
      if (janelas[appId]) {
        var existente = janelas[appId];
        existente.minimizado = false;
        existente.el.hidden = false;
        trazerParaFrente(existente.el);
        atualizarTaskbar();
        return;
      }
      var app = PC_APPS.filter(function (a) { return a.id === appId; })[0];
      var builder = PC_BUILDERS[appId];

      var idx = Object.keys(janelas).length;
      var janela = el("div", { "class": skin === "windows" ? "pc-win pc-win--win11" : "pc-win" });
      janela.style.left = (24 + idx * 26) + "px";
      janela.style.top = (16 + idx * 22) + "px";
      janela.style.width = "60%";
      janela.style.height = "60%";

      var barra = el("div", { "class": "pc-win-barra" });
      barra.appendChild(el("span", { "class": "pc-win-titulo" }, app ? app.nome : appId));
      var botoes = el("div", { "class": "pc-win-botoes" });
      var btnMin = el("button", { type: "button", "class": "pc-win-botao pc-win-min", "aria-label": "Minimizar" }, "–");
      var btnMax = el("button", { type: "button", "class": "pc-win-botao pc-win-max", "aria-label": "Maximizar" }, "□");
      var btnFechar = el("button", { type: "button", "class": "pc-win-botao pc-win-fechar", "aria-label": "Fechar" }, "×");
      botoes.appendChild(btnMin);
      botoes.appendChild(btnMax);
      botoes.appendChild(btnFechar);
      barra.appendChild(botoes);
      janela.appendChild(barra);

      var corpo = el("div", { "class": "pc-win-corpo" });
      corpo.appendChild(builder ? builder(d, fs, diario) : el("p", { "class": "notice" }, "Aplicativo não encontrado."));
      janela.appendChild(corpo);

      var alca = el("div", { "class": "pc-win-resize", "aria-hidden": "true" });
      janela.appendChild(alca);

      desktopEl.appendChild(janela);
      var estado = { el: janela, minimizado: false, maximizado: false, rectAnterior: null };
      janelas[appId] = estado;
      trazerParaFrente(janela);

      janela.addEventListener("pointerdown", function () { trazerParaFrente(janela); });

      // arrastar pela barra
      var arrastando = null;
      barra.addEventListener("pointerdown", function (e) {
        if (e.target.closest(".pc-win-botao") || estado.maximizado) return;
        arrastando = { x: e.clientX, y: e.clientY, left: janela.offsetLeft, top: janela.offsetTop };
        barra.setPointerCapture(e.pointerId);
      });
      barra.addEventListener("pointermove", function (e) {
        if (!arrastando) return;
        var maxLeft = Math.max(0, desktopEl.clientWidth - 60);
        var maxTop = Math.max(0, desktopEl.clientHeight - 32);
        var novoLeft = Math.max(0, Math.min(maxLeft, arrastando.left + (e.clientX - arrastando.x)));
        var novoTop = Math.max(0, Math.min(maxTop, arrastando.top + (e.clientY - arrastando.y)));
        janela.style.left = novoLeft + "px";
        janela.style.top = novoTop + "px";
      });
      function pararArraste() { arrastando = null; }
      barra.addEventListener("pointerup", pararArraste);
      barra.addEventListener("pointercancel", pararArraste);

      // redimensionar pela alça do canto
      var redimensionando = null;
      alca.addEventListener("pointerdown", function (e) {
        if (estado.maximizado) return;
        redimensionando = { x: e.clientX, y: e.clientY, w: janela.offsetWidth, h: janela.offsetHeight };
        alca.setPointerCapture(e.pointerId);
        e.stopPropagation();
      });
      alca.addEventListener("pointermove", function (e) {
        if (!redimensionando) return;
        var novaLargura = Math.max(PC_JANELA_MIN_W, redimensionando.w + (e.clientX - redimensionando.x));
        var novaAltura = Math.max(PC_JANELA_MIN_H, redimensionando.h + (e.clientY - redimensionando.y));
        janela.style.width = novaLargura + "px";
        janela.style.height = novaAltura + "px";
      });
      function pararRedim() { redimensionando = null; }
      alca.addEventListener("pointerup", pararRedim);
      alca.addEventListener("pointercancel", pararRedim);

      btnMin.addEventListener("click", function () {
        estado.minimizado = true;
        janela.hidden = true;
        atualizarTaskbar();
      });
      btnMax.addEventListener("click", function () {
        if (!estado.maximizado) {
          estado.rectAnterior = { left: janela.style.left, top: janela.style.top, width: janela.style.width, height: janela.style.height };
          janela.style.left = "0px";
          janela.style.top = "0px";
          janela.style.width = "100%";
          janela.style.height = "100%";
          estado.maximizado = true;
        } else {
          var r = estado.rectAnterior;
          if (r) { janela.style.left = r.left; janela.style.top = r.top; janela.style.width = r.width; janela.style.height = r.height; }
          estado.maximizado = false;
        }
        trazerParaFrente(janela);
      });
      btnFechar.addEventListener("click", function () { fecharJanela(appId); });

      atualizarTaskbar();
    }

    return { abrirJanela: abrirJanela };
  }

  // sair do computador (power) zera a escolha de sistema e os dois boots, pra tudo
  // acontecer de novo (seleção + animação) na próxima vez que ela entrar.
  function pcDesligarComputador() {
    pcSistemaEscolhido = null;
    pcJaBotou = false;
    pcJaBotouWindows = false;
  }

  // boot simulado (login do Arch Linux) antes da área de trabalho aparecer;
  // só roda na primeira vez que ela entra no Computador nesta visita ao site.
  var pcJaBotou = false;
  var PC_BOOT_LINHAS = [
    "[  OK  ] Started Load Kernel Modules.",
    "[  OK  ] Mounted /boot.",
    "[  OK  ] Started Network Manager.",
    "[  OK  ] Started PostgreSQL diario sync.",
    "[  OK  ] Reached target Multi-User System.",
    "",
    "archlinux login: lorena",
    "Password: ********",
    "Last login: " + new Date().toLocaleString("pt-BR")
  ];

  function buildPcBoot(aoTerminar) {
    var tela = el("div", { "class": "pc-boot" });
    var corpo = el("div", { "class": "pc-boot-linhas" });
    tela.appendChild(corpo);

    var i = 0;
    function proxima() {
      if (i > 0) corpo.lastChild.classList.remove("pc-boot-cursor");
      if (i >= PC_BOOT_LINHAS.length) { setTimeout(aoTerminar, 500); return; }
      var linha = el("div", { "class": "pc-boot-linha pc-boot-cursor" }, PC_BOOT_LINHAS[i] || " ");
      corpo.appendChild(linha);
      i++;
      setTimeout(proxima, 90 + Math.random() * 110);
    }
    proxima();
    return tela;
  }

  // boot do Windows: logo + pontinhos carregando, antes da área de trabalho aparecer.
  var pcJaBotouWindows = false;
  function buildWinBoot(aoTerminar) {
    var tela = el("div", { "class": "win-boot" });
    var logo = el("div", { "class": "win-boot-logo" });
    logo.innerHTML = '<svg viewBox="0 0 24 24" width="36" height="36" fill="#00ADEF" aria-hidden="true"><path d="M0,0H11.377V11.372H0ZM12.623,0H24V11.372H12.623ZM0,12.623H11.377V24H0Zm12.623,0H24V24H12.623"/></svg>';
    tela.appendChild(logo);
    var pontos = el("div", { "class": "win-boot-pontos" });
    for (var i = 0; i < 5; i++) pontos.appendChild(el("span", null));
    tela.appendChild(pontos);
    var reduzMovimento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(aoTerminar, reduzMovimento ? 200 : 1500);
    return tela;
  }

  // tela de escolha do sistema (dual boot): aparece uma vez por visita, antes de entrar
  // no Computador; cada ícone leva pra uma versão diferente (Arch Linux ou Windows).
  // sair do computador (power) zera tudo, pra reaparecer na próxima entrada.
  var pcSistemaEscolhido = null; // null | "linux" | "windows"
  function buildPcBootSelector(aoEscolher) {
    var tela = el("div", { "class": "pc-boot pc-boot-selecao" });
    tela.appendChild(el("p", { "class": "pc-boot-selecao-titulo" }, "escolha o sistema"));
    var opcoes = el("div", { "class": "pc-boot-selecao-opcoes" });

    [
      { id: "linux", nome: "Linux", src: "img/computador/linux.svg", glifo: "🐧" },
      { id: "windows", nome: "Windows", src: "img/computador/windows.svg", glifo: "⊞" }
    ].forEach(function (sistema) {
      var btn = el("button", { type: "button", "class": "pc-boot-selecao-opcao" });
      var img = el("img", { src: sistema.src, alt: "" });
      var fallback = el("span", { "class": "pc-boot-selecao-fallback" }, sistema.glifo);
      fallback.hidden = true;
      img.addEventListener("error", function () { img.hidden = true; fallback.hidden = false; });
      btn.appendChild(img);
      btn.appendChild(fallback);
      btn.appendChild(el("span", { "class": "pc-boot-selecao-nome" }, sistema.nome));
      btn.addEventListener("click", function () { aoEscolher(sistema.id); });
      opcoes.appendChild(btn);
    });

    tela.appendChild(opcoes);
    return tela;
  }

  // ponto de entrada único do Computador: mostra a escolha de sistema na primeira vez
  // (nesta visita) e depois manda pra versão certa, lembrando a escolha pro resto da visita.
  function computadorEntradaPage(appId) {
    if (appId) {
      if (pcSistemaEscolhido === "windows") computador2Page(appId);
      else computadorPage(appId);
      return;
    }
    if (pcSistemaEscolhido === "windows") { computador2Page(null); return; }
    if (pcSistemaEscolhido === "linux") { computadorPage(null); return; }

    document.title = "Computador · " + cfg.title;
    var pagina = el("div", { "class": "pc-page-wrap" });
    pagina.appendChild(buildPcRotateAviso());
    var bezelSel = el("div", { "class": "pc-bezel" });
    var conteudoSel = el("div", { "class": "pc-bezel-conteudo" });
    bezelSel.appendChild(conteudoSel);
    bezelSel.appendChild(buildPcCurativo());
    conteudoSel.appendChild(buildPcBootSelector(function (escolha) {
      pcSistemaEscolhido = escolha;
      if (escolha === "windows") computador2Page(null); else computadorPage(null);
    }));
    pagina.appendChild(bezelSel);
    view.replaceChildren(pagina);
    window.scrollTo(0, 0);
  }

  function computadorPage(appId) {
    Promise.all([loadComputadorData(), loadPcArquivos(), loadPcDiario()]).then(function (res) {
      var d = res[0], fs = res[1], diario = res[2];
      var pagina = el("div", { "class": "pc-page-wrap" });
      pagina.appendChild(buildPcRotateAviso());

      if (!appId) {
        document.title = "Computador · " + cfg.title;
        var gerenciador = null;
        var bezelDesktop = el("div", { "class": "pc-bezel" });
        var conteudoDesktop = el("div", { "class": "pc-bezel-conteudo" });
        bezelDesktop.appendChild(conteudoDesktop);
        bezelDesktop.appendChild(buildPcCurativo());
        pagina.appendChild(bezelDesktop);
        view.replaceChildren(pagina);
        window.scrollTo(0, 0);

        function montarDesktop() {
          var desktopEl = buildPcDesktop(function (idApp) { if (gerenciador) gerenciador.abrirJanela(idApp); });
          conteudoDesktop.replaceChildren(desktopEl);
          gerenciador = criarGerenciadorJanelas(desktopEl, d, fs, diario);
        }

        var reduzMovimento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (pcJaBotou || reduzMovimento) {
          montarDesktop();
        } else {
          pcJaBotou = true;
          conteudoDesktop.appendChild(buildPcBoot(montarDesktop));
        }
        return;
      }
      var app = PC_APPS.filter(function (a) { return a.id === appId; })[0];
      document.title = (app ? app.nome : "Computador") + " · " + cfg.title;
      var builder = PC_BUILDERS[appId];

      var wrap = el("div", { "class": "pc-screen" });
      var barra = el("div", { "class": "pc-janela-barra" });
      barra.appendChild(el("span", { "class": "pc-janela-titulo" }, app ? app.nome : "Computador"));
      var botoes = el("div", { "class": "pc-janela-botoes" });
      botoes.appendChild(el("a", { href: "#/computador", "class": "pc-janela-botao pc-janela-min", "aria-label": "Minimizar" }, "–"));
      if (app && app.dica) {
        var dicaPopup = el("div", { "class": "pc-janela-dica" }, app.dica);
        dicaPopup.hidden = true;
        var botaoDica = el("button", { type: "button", "class": "pc-janela-botao pc-janela-ajuda", "aria-label": "Ajuda" }, "?");
        botaoDica.addEventListener("click", function () { dicaPopup.hidden = !dicaPopup.hidden; });
        botoes.appendChild(botaoDica);
        barra.appendChild(dicaPopup);
      }
      botoes.appendChild(el("a", { href: "#/computador", "class": "pc-janela-botao pc-janela-fechar", "aria-label": "Fechar" }, "×"));
      barra.appendChild(botoes);
      wrap.appendChild(barra);

      wrap.appendChild(builder ? builder(d, fs, diario) : el("p", { "class": "notice" }, "Aplicativo não encontrado."));
      var bezelApp = el("div", { "class": "pc-bezel" });
      bezelApp.appendChild(buildPcCurativo());
      bezelApp.appendChild(wrap);
      pagina.appendChild(bezelApp);
      view.replaceChildren(pagina);
      window.scrollTo(0, 0);
    });
  }

  // mesmo computador da Lorena (mesma moldura, câmera e curativo, mesmos dados), só que
  // com visual Windows 11 em vez de Arch Linux. Sem a animação de boot por enquanto.
  function computador2Page(appId) {
    Promise.all([loadComputadorData(), loadPcArquivos(), loadPcDiario()]).then(function (res) {
      var d = res[0], fs = res[1], diario = res[2];
      var pagina = el("div", { "class": "pc-page-wrap" });
      pagina.appendChild(buildPcRotateAviso());

      if (!appId) {
        document.title = "Computador · " + cfg.title;
        var gerenciador = null;
        var bezelDesktop = el("div", { "class": "pc-bezel" });
        var conteudoDesktop = el("div", { "class": "pc-bezel-conteudo" });
        bezelDesktop.appendChild(conteudoDesktop);
        bezelDesktop.appendChild(buildPcCurativo());
        pagina.appendChild(bezelDesktop);
        view.replaceChildren(pagina);
        window.scrollTo(0, 0);

        function montarDesktop() {
          var desktopEl = buildWinDesktop(function (idApp) { if (gerenciador) gerenciador.abrirJanela(idApp); });
          conteudoDesktop.replaceChildren(desktopEl);
          gerenciador = criarGerenciadorJanelas(desktopEl, d, fs, diario, "windows");
        }

        if (pcJaBotouWindows) {
          montarDesktop();
        } else {
          pcJaBotouWindows = true;
          conteudoDesktop.appendChild(buildWinBoot(montarDesktop));
        }
        return;
      }
      var app = PC_APPS.filter(function (a) { return a.id === appId; })[0];
      document.title = (app ? app.nome : "Computador") + " · " + cfg.title;
      var builder = PC_BUILDERS[appId];

      var wrap = el("div", { "class": "pc-screen pc-win--win11" });
      var barra = el("div", { "class": "pc-janela-barra" });
      barra.appendChild(el("span", { "class": "pc-janela-titulo" }, app ? app.nome : "Computador"));
      var botoes = el("div", { "class": "pc-janela-botoes" });
      botoes.appendChild(el("a", { href: "#/computador2", "class": "pc-janela-botao pc-janela-min", "aria-label": "Minimizar" }, "–"));
      if (app && app.dica) {
        var dicaPopup = el("div", { "class": "pc-janela-dica" }, app.dica);
        dicaPopup.hidden = true;
        var botaoDica = el("button", { type: "button", "class": "pc-janela-botao pc-janela-ajuda", "aria-label": "Ajuda" }, "?");
        botaoDica.addEventListener("click", function () { dicaPopup.hidden = !dicaPopup.hidden; });
        botoes.appendChild(botaoDica);
        barra.appendChild(dicaPopup);
      }
      botoes.appendChild(el("a", { href: "#/computador2", "class": "pc-janela-botao pc-janela-fechar", "aria-label": "Fechar" }, "×"));
      barra.appendChild(botoes);
      wrap.appendChild(barra);

      wrap.appendChild(builder ? builder(d, fs, diario) : el("p", { "class": "notice" }, "Aplicativo não encontrado."));
      var bezelApp = el("div", { "class": "pc-bezel" });
      bezelApp.appendChild(buildPcCurativo());
      bezelApp.appendChild(wrap);
      pagina.appendChild(bezelApp);
      view.replaceChildren(pagina);
      window.scrollTo(0, 0);
    });
  }

  // ---------- Celular da Duda (simulador de Android) ----------
  var CEL_APPS = [
    { id: "mensagens", nome: "Mensagens", glifo: "✉" },
    { id: "telefone", nome: "Telefone", glifo: "☎" },
    { id: "camera", nome: "Câmera", glifo: "◉" },
    { id: "galeria", nome: "Galeria", glifo: "▦" },
    { id: "instagram", nome: "Instagram", glifo: "◈" },
    { id: "navegador", nome: "Navegador", glifo: "◎" },
    { id: "config", nome: "Configurações", glifo: "⚙" }
  ];

  function buildCelHome() {
    var wrap = el("div", { "class": "cel-home" });
    wrap.appendChild(el("span", { "class": "cel-hora" }, pcClock()));

    var grid = el("div", { "class": "cel-icons" });
    CEL_APPS.forEach(function (app) {
      var icon = el("a", { "class": "cel-icon", href: "#/celular/" + app.id });
      var glyphBox = el("span", { "class": "cel-icon-glyph" });
      var img = el("img", { src: "img/celular/" + app.id + ".svg", alt: "", loading: "lazy" });
      var fallback = el("span", { "class": "cel-icon-fallback" }, app.glifo);
      fallback.hidden = true;
      img.addEventListener("error", function () { img.hidden = true; fallback.hidden = false; });
      glyphBox.appendChild(img);
      glyphBox.appendChild(fallback);
      icon.appendChild(glyphBox);
      icon.appendChild(el("span", { "class": "cel-icon-label" }, app.nome));
      grid.appendChild(icon);
    });
    wrap.appendChild(grid);
    return wrap;
  }

  function buildCelApp(appId) {
    var app = CEL_APPS.filter(function (a) { return a.id === appId; })[0];
    var box = el("div", { "class": "cel-app" });
    var topo = el("div", { "class": "cel-app-topo" });
    topo.appendChild(el("a", { href: "#/celular", "class": "cel-app-voltar", "aria-label": "Voltar" }, "←"));
    topo.appendChild(el("span", { "class": "cel-app-titulo" }, app ? app.nome : "Celular"));
    box.appendChild(topo);
    var corpo = el("div", { "class": "cel-app-corpo" });
    corpo.appendChild(el("p", { "class": "cel-app-placeholder" }, "Em construção — logo esse aplicativo funciona de verdade."));
    box.appendChild(corpo);
    return box;
  }

  function celularPage(appId) {
    var app = CEL_APPS.filter(function (a) { return a.id === appId; })[0];
    document.title = (appId ? (app ? app.nome : "Celular") : "Celular") + " · " + cfg.title;
    var wrap = el("div", { "class": "cel-wrap" });
    wrap.appendChild(el("a", { href: "#/", "class": "cel-sair-fora", "aria-label": "Sair do celular" }, "×"));
    var bezel = el("div", { "class": "cel-bezel" });
    var tela = el("div", { "class": "cel-tela" });
    tela.appendChild(appId ? buildCelApp(appId) : buildCelHome());
    bezel.appendChild(tela);
    wrap.appendChild(bezel);
    view.replaceChildren(wrap);
    window.scrollTo(0, 0);
  }

  // ::: perfil ig01 ig03 ig02   (prévia do perfil com a grade; sem ids mostra todos os posts)
  function renderIgPerfilBlock(title, inner, igData) {
    if (!igData || !igData.posts) return null;
    var ids = (title || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
    var posts = ids.length
      ? ids.map(function (id) { return igData.byId[id]; }).filter(Boolean)
      : igData.posts;
    var wrap = el("div", { "class": "ig-wrapper ig-wrapper-perfil" });
    wrap.appendChild(buildIgProfile(igData, { posts: posts, actions: true }));
    return wrap;
  }

  // ::: instagram ig01   (comentários sempre ativos; compartilhados com a aba Instagram)
  function renderIgBlock(title, inner, igData) {
    var id = (title || "").trim().split(/\s+/)[0].toLowerCase();
    var post = igData && igData.byId ? igData.byId[id] : null;
    if (!post) return null;
    var wrap = el("div", { "class": "ig-wrapper" });
    wrap.appendChild(buildIgPost(post, igData.perfil, { comments: true }));
    return wrap;
  }

  // ::: story usuario
  //   :foto img/x.jpg   (opcional)
  //   :imagem img/instagram/stories/s1.jpg
  //   :texto Legenda sobre a imagem
  //   :hora 2h
  //   :slide            (separa os slides)
  function renderStory(title, inner, igData) {
    var user = (title || "").trim().replace(/^@/, "") || (igData && igData.perfil.usuario) || "usuario";
    var foto = (igData && igData.perfil.usuario === user) ? igData.perfil.foto : "";
    var slides = [{}];
    inner.forEach(function (l) {
      var lt = l.trim(), m;
      if (/^:slide$/i.test(lt)) { slides.push({}); return; }
      var cur = slides[slides.length - 1];
      if ((m = lt.match(/^:foto\s+(\S+)$/i))) foto = m[1];
      else if ((m = lt.match(/^:imagem\s+(\S+)$/i))) cur.imagem = m[1];
      else if ((m = lt.match(/^:texto\s+(.+)$/i))) cur.texto = m[1];
      else if ((m = lt.match(/^:hora\s+(.+)$/i))) cur.hora = m[1];
    });
    slides = slides.filter(function (s) { return s.imagem || s.texto; });
    if (!slides.length) return null;

    var story = el("div", { "class": "ig-story" });
    var bars = el("div", { "class": "ig-story-bars" });
    var barEls = slides.map(function () {
      var b = el("span", { "class": "ig-story-bar" });
      bars.appendChild(b);
      return b;
    });
    story.appendChild(bars);

    var head = el("div", { "class": "ig-story-head" });
    var av = el("div", { "class": "ig-avatar ig-story-ring" });
    var fotoSafe = safeImgSrc(foto);
    if (fotoSafe) av.appendChild(el("img", { src: fotoSafe, alt: user, loading: "lazy" }));
    else av.textContent = user.charAt(0).toUpperCase();
    head.appendChild(av);
    head.appendChild(el("span", { "class": "ig-user" }, user));
    var horaEl = el("span", { "class": "ig-story-hora" });
    head.appendChild(horaEl);
    story.appendChild(head);

    var stage = el("div", { "class": "ig-story-stage" });
    var imgEl = null;
    var textEl = el("div", { "class": "ig-story-text" });
    story.appendChild(stage);

    var cur = 0;
    function show(n) {
      cur = Math.max(0, Math.min(slides.length - 1, n));
      var s = slides[cur];
      stage.replaceChildren();
      var src = safeImgSrc(s.imagem);
      if (src) {
        imgEl = el("img", { src: src, alt: s.texto || "Story", loading: "lazy" });
        imgEl.addEventListener("error", function () { imgEl.remove(); stage.classList.add("ig-missing"); });
        stage.classList.remove("ig-missing");
        stage.appendChild(imgEl);
      } else { stage.classList.add("ig-missing"); }
      textEl.textContent = s.texto || "";
      textEl.style.display = s.texto ? "" : "none";
      stage.appendChild(textEl);
      horaEl.textContent = s.hora || "";
      barEls.forEach(function (b, i) { b.classList.toggle("done", i <= cur); });
    }
    if (slides.length > 1) {
      var prev = el("button", { type: "button", "class": "ig-story-tap ig-story-tap-prev", "aria-label": "Story anterior" });
      var next = el("button", { type: "button", "class": "ig-story-tap ig-story-tap-next", "aria-label": "Próximo story" });
      prev.addEventListener("click", function () { show(cur - 1); });
      next.addEventListener("click", function () { show(cur + 1); });
      story.appendChild(prev); story.appendChild(next);
    }
    show(0);
    var wrap = el("div", { "class": "ig-story-wrap" });
    wrap.appendChild(story);
    return wrap;
  }

  // ---------- páginas ----------
  function home() {
    document.title = cfg.title;
    var box = el("section", { "class": "home" });
    box.appendChild(el("h1", null, cfg.title));
    // subtítulo com efeito de digitação
    var subEl = el("p", { "class": "sub" });
    box.appendChild(subEl);
    if (cfg.subtitle) {
      // parse: converte ~texto~ em segmentos marcados
      var segments = [];
      cfg.subtitle.split(/(~[^~]+~)/).forEach(function (part) {
        if (!part) return;
        if (part.charAt(0) === "~" && part.length > 2) {
          segments.push({ text: part.slice(1, -1), strike: true });
        } else {
          segments.push({ text: part, strike: false });
        }
      });

      // constrói a sequência de "quadros" do efeito:
      // 1) digita tudo sem risco
      // 2) apaga o trecho que vai ficar riscado
      // 3) redigita com risco
      var plainFull = segments.map(function (s) { return s.text; }).join("");
      var strikeSegs = segments.filter(function (s) { return s.strike; });
      var strikeText = strikeSegs.length ? strikeSegs[0].text : "";
      var strikeStart = strikeSegs.length ? plainFull.indexOf(strikeText) : -1;

      // nó de texto antes do risco, <s>, nó de texto depois
      var beforeNode = document.createTextNode("");
      var strikeNode = el("s");
      var strikeInner = document.createTextNode("");
      strikeNode.appendChild(strikeInner);
      var afterNode  = document.createTextNode("");
      var cursor     = el("span", { "class": "type-cursor" }, "|");

      subEl.appendChild(beforeNode);
      subEl.appendChild(strikeNode);
      subEl.appendChild(afterNode);
      subEl.appendChild(cursor);

      var PREFIX  = strikeStart >= 0 ? plainFull.slice(0, strikeStart) : plainFull;
      var STRIKE  = strikeText;
      var SUFFIX  = strikeStart >= 0 ? plainFull.slice(strikeStart + strikeText.length) : "";
      var SPEED   = 55;   // ms por caractere digitando
      var DEL     = 35;   // ms por caractere apagando
      var PAUSE   = 600;  // ms de pausa antes de apagar/redigitar

      // fase 1: digita PREFIX + STRIKE em beforeNode (sem risco ainda)
      function phase1(i) {
        var full = PREFIX + STRIKE;
        if (i <= full.length) {
          beforeNode.nodeValue = full.slice(0, i);
          setTimeout(function () { phase1(i + 1); }, SPEED);
        } else {
          if (STRIKE) setTimeout(phase2, PAUSE);
          else phase4(0);
        }
      }

      // fase 2: apaga só a parte STRIKE de beforeNode
      function phase2() {
        var cur = STRIKE;
        function del() {
          if (cur.length > 0) {
            cur = cur.slice(0, -1);
            beforeNode.nodeValue = PREFIX + cur;
            setTimeout(del, DEL);
          } else {
            setTimeout(phase3, PAUSE);
          }
        }
        del();
      }

      // fase 3: redigita STRIKE dentro do <s> (agora riscado)
      function phase3() {
        var i = 0;
        function type() {
          if (i <= STRIKE.length) {
            strikeInner.nodeValue = STRIKE.slice(0, i);
            i++;
            setTimeout(type, SPEED);
          } else {
            phase4(0);
          }
        }
        type();
      }

      // fase 4: digita SUFFIX em afterNode
      function phase4(i) {
        if (i <= SUFFIX.length) {
          afterNode.nodeValue = SUFFIX.slice(0, i);
          setTimeout(function () { phase4(i + 1); }, SPEED);
        } else {
          cursor.classList.add("type-done");
        }
      }

      // Se a tela de erro 404 (error/index.html) ainda estiver cobrindo a página, espera ela
      // começar a sumir (evento "intro-fim") pra digitar; senão a animação acabava por trás dela.
      var intro = document.getElementById("intro-overlay");
      var introAtiva = intro && !intro.classList.contains("intro-out") && !intro.classList.contains("intro-gone");
      if (introAtiva) {
        document.addEventListener("intro-fim", function () { setTimeout(function () { phase1(0); }, 300); }, { once: true });
      } else {
        setTimeout(function () { phase1(0); }, 300);
      }
    }

    if (cfg.sinopse && cfg.sinopse.length) {
      var sinopseEl = el("div", { "class": "sinopse" });
      cfg.sinopse.forEach(function (par) {
        sinopseEl.appendChild(el("p", null, par));
      });
      box.appendChild(sinopseEl);
    }

    var last = store(P + "last");
    var target = chapters.filter(function (c) { return c.id === last; })[0];
    if (target) box.appendChild(el("a", { "class": "btn primary", href: "#/cap/" + target.id }, "Continuar: " + target.title));
    else if (chapters.length) box.appendChild(el("a", { "class": "btn primary", href: "#/cap/" + chapters[0].id }, "Começar a ler"));

    var done = readSet();
    var ul = el("ul", { "class": "chapter-list" });
    chapters.forEach(function (c, i) {
      var li = el("li");
      var a = el("a", { href: "#/cap/" + c.id });
      a.appendChild(el("span", null, c.title));
      if (done.indexOf(c.id) !== -1) a.appendChild(el("span", { "class": "read" }, "lido"));
      li.appendChild(a);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    view.replaceChildren(box);
    window.scrollTo(0, 0);
  }

  function navLink(label, chapter) {
    if (!chapter) return el("a", { "class": "btn", "aria-disabled": "true", href: "#/" }, label);
    return el("a", { "class": "btn", href: "#/cap/" + chapter.id }, label);
  }

  function chapterPage(id) {
    var idx = -1;
    chapters.forEach(function (c, i) { if (c.id === id) idx = i; });
    if (idx === -1) { location.hash = "#/"; return; }
    var c = chapters[idx];
    document.title = c.title + " · " + cfg.title;
    store(P + "last", c.id);

    Promise.all([loadPersonagensData(), loadInstagramData()]).then(function (res) {
      var pData = res[0], igData = res[1];
      return fetch("chapters/" + encodeURIComponent(c.file) + _bv)
        .then(function (r) { if (!r.ok) throw new Error("http"); return r.text(); })
        .then(function (raw) {
          var art = el("article", { "class": "chapter" });
          art.appendChild(el("h1", null, c.title));
          var metaEl = el("div", { "class": "meta" });
          metaEl.appendChild(document.createTextNode("Capítulo " + (idx + 1) + " de " + chapters.length));
          var viewsEl = el("span", { "class": "meta-views" });
          metaEl.appendChild(viewsEl);
          art.appendChild(metaEl);
          var cid = P + c.id; // chapter_id usado no banco de comentários/reações/views
          art.appendChild(renderText(raw, cid, pData, igData));
          trackView(cid, viewsEl);

          art.appendChild(renderReactions({ id: cid }));

          var nav = el("nav", { "class": "nav" });
          nav.appendChild(navLink("← Anterior", chapters[idx - 1]));
          nav.appendChild(el("a", { "class": "btn", href: "#/" }, "Índice"));
          nav.appendChild(navLink("Próximo →", chapters[idx + 1]));
          art.appendChild(nav);
          art.appendChild(renderComments({ id: cid }));

          view.replaceChildren(art);
          window.scrollTo(0, 0);
          view.focus();
          onScroll();
        });
    })
    .catch(function () {
        view.replaceChildren(el("p", { "class": "notice" }, "Não foi possível carregar este capítulo."));
      });
  }

  // ---------- progresso de leitura ----------
  function onScroll() {
    var art = document.querySelector(".chapter .text");
    if (!art) { progress.style.width = "0"; return; }
    var rect = art.getBoundingClientRect();
    var total = rect.height - window.innerHeight * 0.5;
    var pct = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
    progress.style.width = (pct * 100) + "%";
    if (pct > 0.9) markRead(location.hash.replace("#/cap/", ""));
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  // ---------- barra mobile ----------
  function updateMobileBar() {
    var mbHome  = document.getElementById("mb-home");
    var mbChars = document.getElementById("mb-chars");
    var mbIg = document.getElementById("mb-ig");
    var mbPc = document.getElementById("mb-pc");
    var mbCel = document.getElementById("mb-cel");
    var mbJogo = document.getElementById("mb-jogo");
    if (!mbHome) return;
    var isChars = location.hash === "#/personagens";
    var isIg = location.hash === "#/instagram";
    var isPc = /^#\/computador/.test(location.hash);
    var isCel = /^#\/celular/.test(location.hash);
    var isJogo = location.hash === "#/jogo";
    mbHome.classList.toggle("active", !isChars && !isIg && !isPc && !isCel && !isJogo);
    if (mbChars) mbChars.classList.toggle("active", isChars);
    if (mbIg) mbIg.classList.toggle("active", isIg);
    if (mbPc) mbPc.classList.toggle("active", isPc);
    if (mbCel) mbCel.classList.toggle("active", isCel);
    if (mbJogo) mbJogo.classList.toggle("active", isJogo);
  }

  var mbTheme = document.getElementById("mb-theme-toggle");
  var mbThemeIcon = document.getElementById("mb-theme-icon");
  var themes = ["light", "dark", "claro", "acessivel"];
  if (mbTheme) {
    mbTheme.addEventListener("click", function (e) {
      e.preventDefault();
      var cur = themes.indexOf(store("theme") || "light");
      applyTheme(themes[(cur + 1) % themes.length]);
    });
  }

  // Tela cheia de verdade (esconde a barra do próprio navegador), não só o CSS da página.
  // Precisa de gesto do usuário pra funcionar; se o navegador recusar, ignora silenciosamente.
  // iPhone (Safari) não permite isso fora de vídeo — limitação da Apple, sem contorno.
  // aoEntrar: chamado só depois que a tela cheia realmente ligar (precisa esperar, porque
  // travar a orientação da tela só funciona depois que a tela cheia já está ativa).
  function pcFullscreenEnter(aoEntrar) {
    var raiz = document.documentElement;
    try {
      if (raiz.requestFullscreen) {
        raiz.requestFullscreen().then(function () { if (aoEntrar) aoEntrar(); }).catch(function () {});
      } else if (raiz.webkitRequestFullscreen) {
        raiz.webkitRequestFullscreen();
        if (aoEntrar) aoEntrar();
      }
    } catch (e) {}
  }
  function pcFullscreenExit() {
    try {
      if (!document.fullscreenElement) return;
      if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (e) {}
  }

  // Trava a orientação em paisagem (só funciona com a tela já em tela cheia; não existe no
  // Safari do iPhone — a Apple nunca liberou essa função ali).
  function pcOrientacaoTravar() {
    try {
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(function () {});
    } catch (e) {}
  }
  function pcOrientacaoDestravar() {
    try {
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    } catch (e) {}
  }

  // ---------- botão de tela cheia do site (independente do Computador) ----------
  var fsToggle = document.getElementById("fullscreen-toggle");
  if (fsToggle) {
    var atualizarFsToggle = function () {
      var ativo = !!document.fullscreenElement;
      fsToggle.textContent = ativo ? "⤢" : "⛶";
      fsToggle.setAttribute("aria-label", ativo ? "Sair da tela cheia" : "Tela cheia");
    };
    fsToggle.addEventListener("click", function () {
      if (document.fullscreenElement) pcFullscreenExit(); else pcFullscreenEnter();
    });
    document.addEventListener("fullscreenchange", atualizarFsToggle);
    atualizarFsToggle();
  }

  // Liga a tela cheia sozinha no primeiro toque na página, em qualquer lugar (o navegador
  // exige algum toque real pra permitir tela cheia; isso faz parecer automático).
  if (pcEhTelaPequena()) {
    document.addEventListener("click", function primeiraInteracao() {
      document.removeEventListener("click", primeiraInteracao);
      if (!document.fullscreenElement) pcFullscreenEnter();
    }, { once: true });
  }

  // ---------- roteamento ----------
  var pcComputadorAberto = false; // pra saber quando está SAINDO do Computador (destravar orientação)
  // Jogo (#/jogo): o código fica em error/jogo/ e só é baixado quando a aba é aberta.
  var jogoAtivo = null;
  function jogoPage() {
    document.title = "Jogo · " + cfg.title;
    // mesma moldura do Computador: no celular vira tela cheia, trava na horizontal e, em pé,
    // mostra o aviso de virar a tela (as regras estão no css, em body.pc-fullscreen)
    var area = el("div", { "class": "pc-page-wrap jogo-area" });
    area.appendChild(buildPcRotateAviso());
    var palco = el("div", { "class": "jogo-palco" });
    area.appendChild(palco);
    view.replaceChildren(area);
    window.scrollTo(0, 0);
    var url = new URL("jogo/main.js", document.baseURI).href;
    import(url).then(function (mod) {
      if (location.hash !== "#/jogo" || !area.isConnected) return;
      jogoAtivo = mod.abrir(palco);
    }).catch(function (err) {
      area.replaceChildren(el("p", { "class": "jogo-ajuda" }, "O jogo não carregou. " + err.message));
    });
  }

  function route() {
    if (jogoAtivo) { jogoAtivo.fechar(); jogoAtivo = null; }
    var ehJogo = location.hash === "#/jogo";
    view.classList.toggle("jogo-page", ehJogo);
    updateMobileBar();
    var mPc = location.hash.match(/^#\/(computador2?)(?:\/([\w-]+))?$/);
    var telaCheia = !!mPc || ehJogo; // Computador e Jogo se comportam igual no celular
    view.classList.toggle("pc-page", telaCheia);
    document.body.classList.toggle("pc-fullscreen", telaCheia);
    // a tela cheia agora é independente da navegação: só entra sozinha aqui, dentro do
    // Computador; só sai pelo botão de tela cheia do site (nunca sozinha ao navegar).
    if (telaCheia && pcEhTelaPequena()) {
      if (!document.fullscreenElement) pcFullscreenEnter(pcOrientacaoTravar);
      else pcOrientacaoTravar();
    } else if (pcComputadorAberto) {
      pcOrientacaoDestravar();
    }
    pcComputadorAberto = telaCheia;
    if (location.hash === "#/personagens") { personagensPage(); return; }
    if (location.hash === "#/instagram") { instagramPage(); return; }
    if (location.hash === "#/jogo") { jogoPage(); return; }
    if (mPc) {
      if (mPc[1] === "computador2") computador2Page(mPc[2] || null);
      else computadorEntradaPage(mPc[2] || null);
      return;
    }
    var mCel = location.hash.match(/^#\/celular(?:\/([\w-]+))?$/);
    if (mCel) { celularPage(mCel[1] || null); return; }
    var m = location.hash.match(/^#\/cap\/([\w-]+)$/);
    if (m) chapterPage(m[1]); else home();
  }
  window.addEventListener("hashchange", route);

  // setas do teclado
  document.addEventListener("keydown", function (e) {
    var m = location.hash.match(/^#\/cap\/([\w-]+)$/);
    if (!m || e.target.matches("input, textarea, select")) return;
    var idx = -1;
    chapters.forEach(function (c, i) { if (c.id === m[1]) idx = i; });
    if (e.key === "ArrowRight" && chapters[idx + 1]) location.hash = "#/cap/" + chapters[idx + 1].id;
    if (e.key === "ArrowLeft" && chapters[idx - 1]) location.hash = "#/cap/" + chapters[idx - 1].id;
  });

  document.getElementById("brand").textContent = cfg.title;

  // ---------- login da autora (rodapé) ----------
  function initAuthorLogin() {
    var foot = document.querySelector(".footer");
    if (!foot || !commentsEnabled()) return;
    var box = el("div", { "class": "author-login" });
    foot.appendChild(box);

    if (authorLoggedIn()) {
      var sessao = readSession();
      box.appendChild(el("span", null, (sessao && sessao.name ? sessao.name : "autora") + " conectada · "));
      box.appendChild(el("a", { href: "editor.html", "class": "author-login-link" }, "editar capítulos"));
      box.appendChild(document.createTextNode(" · "));
      var out = el("button", { type: "button", "class": "author-login-link" }, "sair");
      out.addEventListener("click", function () { authorLogout(); location.reload(); });
      box.appendChild(out);
      return;
    }

    var open = el("button", { type: "button", "class": "author-login-link" }, "entrar (autora)");
    box.appendChild(open);
    open.addEventListener("click", function () {
      open.remove();
      var form = el("form", { "class": "author-login-form" });
      var email = el("input", { type: "email", required: "required", autocomplete: "username", placeholder: "e-mail", "aria-label": "E-mail" });
      var pass = el("input", { type: "password", required: "required", autocomplete: "current-password", placeholder: "senha", "aria-label": "Senha" });
      var go = el("button", { type: "submit", "class": "btn" }, "Entrar");
      var msg = el("p", { "class": "notice", role: "status" });
      [email, pass, go, msg].forEach(function (n) { form.appendChild(n); });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        go.disabled = true;
        msg.textContent = "";
        authorLogin(email.value.trim(), pass.value)
          .then(function () { location.reload(); })
          .catch(function () { msg.textContent = "Não foi possível entrar."; go.disabled = false; });
      });
      box.appendChild(form);
      email.focus();
    });
  }
  initAuthorLogin();

  fetch("chapters/chapters.json" + _bv)
    .then(function (r) { if (!r.ok) throw new Error("http"); return r.json(); })
    .then(function (list) { chapters = list; route(); })
    .catch(function () {
      view.replaceChildren(el("p", { "class": "notice" }, "Não foi possível carregar a lista de capítulos."));
    });
})();
