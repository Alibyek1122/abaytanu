(function () {
  "use strict";
  var W = window.QARA_SOZ, TOPICS = window.ABAI_TOPICS, CFG = window.ABAI_CONFIG, TRIAD = window.ABAI_TRIAD;
  var app = document.getElementById("app");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var portraitUrl = window.ABAI_PORTRAIT;
  var runToken = 0;
  var lastLiveResult = null;

  /* ---------- Утилиталар ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function norm(s) { return String(s).replace(/\s+/g, " ").trim(); }
  function topicById(id) { return TOPICS.filter(function (t) { return t.id === id; })[0]; }
  function word(n) { return W[n - 1]; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, reduceMotion ? Math.min(ms, 120) : ms); }); }
  var memStore = {};
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return memStore[k] !== undefined ? memStore[k] : d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { memStore[k] = v; } }
  };
  var MONTHS = ["қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым", "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан"];
  function fmtDate(ts) { var d = new Date(ts); return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear(); }

  var I = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M5 20h14"/></svg>',
    empty: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle cx="24" cy="24" r="15"/><path d="M10 19q14-5 28 0M9 24q15-5 30 0M10 29q14-5 28 0" opacity=".7"/></svg>'
  };
  var SHANYRAK = '<svg viewBox="-100 -100 200 200" fill="none" stroke="currentColor" aria-hidden="true"><circle r="92" stroke-width="1.4"/><circle r="80" stroke-width="0.8"/><g stroke-width="1"><path d="M-78 -24 Q0 -38 78 -24"/><path d="M-80 0 Q0 -14 80 0"/><path d="M-78 24 Q0 10 78 24"/><path d="M-24 -78 Q-38 0 -24 78"/><path d="M0 -80 Q-14 0 0 80"/><path d="M24 -78 Q10 0 24 78"/></g></svg>';

  function toast(html) {
    var w = $("#toasts"), t = document.createElement("div");
    t.className = "toast"; t.innerHTML = html; w.appendChild(t);
    setTimeout(function () { t.remove(); }, 4200);
  }

  /* ---------- Дереккөз тексеру ---------- */
  var joined = W.map(function (w) { return norm(w.p.join(" ")); });
  function verifyExcerpt(n, text) { return Number.isInteger(n) && n >= 1 && n <= 45 && !!norm(text) && !!word(n) && joined[n - 1].indexOf(norm(text)) !== -1; }
  function validWeb(e) { return e && e.kind === "web" && typeof e.text === "string" && e.text.trim().length > 0 && typeof e.title === "string" && /^(Өлең|Поэма)$/.test(e.genre) && /^https:\/\/wikisource\.org\/w\/index\.php\?oldid=\d+$/.test(e.url || ""); }
  function readLink(e, topic) { return e.kind === "web" ? esc(e.url) : "#/soz/" + e.n + "?hl=" + encodeURIComponent(e.text) + (topic ? "&amp;t=" + encodeURIComponent(topic) : ""); }
  function readTarget(e) { return e.kind === "web" ? ' target="_blank" rel="noopener noreferrer"' : ''; }
  function webNote(status) { var msg = status === "unavailable" ? "Интернет жинағына қосылу сәтсіз болды. Қолда бар 45 қара сөз пайдаланылды." : status === "partial" ? "Интернет деректерінің бір бөлігі қолжетімсіз. Тек алынған үзінділер қолданылды." : status === "no_keywords" ? "Бұл сұрақ бойынша интернет іздеуіне қолайлы әдеби кілт сөз анықталмады. Қара сөздер қарастырылды." : status === "no_results" ? "Интернет жинағынан сәйкес мәтін алынбады. Қара сөздер қарастырылды." : ""; return msg ? '<p class="disclaimer">' + I.info + '<span>' + esc(msg) + '</span></p>' : ''; }

  /* ---------- Деректер: күнделік, оқу ---------- */
  function journal() { return store.get("abai.journal", []); }
  function saveJournal(list) { store.set("abai.journal", list); }
  function addEntry(e) {
    var list = journal();
    e.id = "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    e.created = Date.now(); e.type = e.type || "note";
    list.unshift(e); saveJournal(list);
    toast("Ой күнделігіне сақталды. <a href=\"#/journal\">Ашу</a>");
    return e;
  }
  function markRead(n) { var r = store.get("abai.read", {}); r[n] = Date.now(); store.set("abai.read", r); store.set("abai.last", n); }

  /* ---------- Талдау қозғалтқышы ---------- */
  function matchTopic(q) {
    var ql = q.toLowerCase(), best = null, bestScore = 0;
    TOPICS.forEach(function (t) {
      var s = 0;
      t.stems.forEach(function (st) { if (ql.indexOf(st) !== -1) s += st.length > 4 ? 2 : 1; });
      if (s > bestScore) { bestScore = s; best = t; }
    });
    return best;
  }
  function analyze(q, topicId) {
    if (CFG.analyzeEndpoint) {
      return fetch(CFG.analyzeEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, topic: topicId || null }) })
        .then(function (r) { return r.json().then(function (data) { if (!r.ok) throw new Error(data.error || "HTTP " + r.status); return data; }); });
    }
    var t = topicId ? topicById(topicId) : matchTopic(q);
    if (!t) return Promise.resolve({ status: "none" });
    return Promise.resolve({ status: "ok", mode: "demo", topic: t.id, excerpts: t.excerpts, analysis: t.analysis, example: t.example, reflect: t.reflect });
  }

  /* ---------- Ортақ бөліктер ---------- */
  function topicChips(active, attr) {
    return TOPICS.map(function (t) { return '<button type="button" class="chip" ' + attr + '="' + t.id + '" aria-pressed="' + (active === t.id) + '">' + esc(t.name) + "</button>"; }).join("");
  }
  function askForm(value, id) {
    return '<form class="ask-form" id="' + id + '" novalidate>' +
      '<label class="sr-only" for="' + id + '-q">Сұрағың</label>' +
      '<textarea id="' + id + '-q" name="q" rows="2" maxlength="400" placeholder="Мысалы: Неге мен бастаған ісімді соңына дейін жеткізе алмаймын?">' + esc(value || "") + "</textarea>" +
      '<div class="row"><span class="counter" aria-live="polite"><span data-count>' + (value || "").length + "</span>/400</span>" +
      '<button class="btn btn-primary" type="submit">Абайдан сұрау ' + I.arrow + "</button></div>" +
      '<p class="muted" style="font-size:.78rem;margin:4px 12px 8px">Сұрағың Gemini қызметіне жіберіледі. Құпия немесе жеке мәлімет енгізбе.</p><p class="sr-only" role="alert" data-err></p></form>';
  }
  function bindAskForm(form, getTopic) {
    var ta = form.querySelector("textarea"), cnt = form.querySelector("[data-count]"), err = form.querySelector("[data-err]");
    ta.addEventListener("input", function () { cnt.textContent = ta.value.length; err.className = "sr-only"; err.textContent = ""; });
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !(e.isComposing || e.keyCode === 229)) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit")); }
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = ta.value.trim();
      if (q.length < 3) { err.className = "muted"; err.style.margin = "0 12px 8px"; err.style.fontSize = ".85rem"; err.textContent = "Сұрағыңды кемінде 3 таңбамен жаз."; ta.focus(); return; }
      var t = getTopic ? getTopic() : "";
      go("/ask?q=" + encodeURIComponent(q) + (t ? "&t=" + t : ""));
    });
  }
  function quoteCard(e, opts) {
    opts = opts || {};
    if (validWeb(e)) return '<article class="quote-card"><blockquote style="white-space:pre-line">' + esc(e.text) + '</blockquote><div class="quote-meta"><span class="quote-src"><strong>' + esc(e.title) + '</strong> · ' + esc(e.genre) + ' · Wikisource</span><span class="row"><span class="badge badge-verified">' + I.check + ' Дереккөзден алынған</span><a class="btn btn-sm" href="' + readLink(e) + '"' + readTarget(e) + '>Толық оқу ' + I.ext + '</a></span></div></article>';
    var w = word(e.n);
    return '<article class="quote-card"><blockquote>' + esc(e.text) + "</blockquote>" +
      '<div class="quote-meta"><span class="quote-src"><strong>' + esc(w.title) + "</strong> · Абай Құнанбайұлы, «Қара сөздер»</span>" +
      '<span class="row"><span class="badge badge-verified" title="Үзінді түпнұсқа мәтінмен сөзбе-сөз салыстырылды">' + I.check + " Жинақ мәтінімен салыстырылды</span>" +
      '<a class="btn btn-sm" href="#/soz/' + e.n + "?hl=" + encodeURIComponent(e.text) + (opts.topic ? "&t=" + opts.topic : "") + '">Толық оқу ' + I.arrow + "</a></span></div></article>";
  }
  function triadSvg() {
    return '<svg class="triad-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g stroke="currentColor" stroke-opacity=".28" fill="none" stroke-width="1" vector-effect="non-scaling-stroke"><path d="M18 16 L82 16 L50 86 Z" vector-effect="non-scaling-stroke"/></g></svg>';
  }
  function triad(content, core) {
    var keys = ["akyl", "qairat", "zhurek"];
    return '<div class="triad tri">' + triadSvg() + keys.map(function (k) {
      return '<section class="pillar" data-k="' + k + '" aria-labelledby="p-' + k + '"><div class="pillar-head"><span class="pillar-dot" aria-hidden="true"></span><h3 id="p-' + k + '">' + TRIAD[k].name + "</h3></div>" +
        '<span class="gloss">' + esc(TRIAD[k].gloss) + "</span>" + content(k) + "</section>";
    }).join("") + '<div class="triad-core">' + core + "</div></div>";
  }
  function sourceLine() {
    return '<p class="disclaimer">' + I.info + "<span>Түпнұсқа мәтін: " + esc(CFG.sourceName) + '. <a href="' + CFG.sourceSite + '" target="_blank" rel="noopener">Дереккөзді ашу</a></span></p>';
  }
  function aiNote(mode) {
    return '<p class="disclaimer">' + I.info + "<span>Түсіндірме — әдеби талдау" + (mode === "live" ? "" : " (алдын ала дайындалған үлгі)") + ". Ол Абайдың сөзі емес. Шешімді түпнұсқаны оқып, өзің қабылда.</span></p>";
  }
  function emptyState(title, text, actions) {
    return '<div class="state"><span class="state-icon">' + I.empty + '</span><h2 class="h3">' + title + '</h2><p class="lede">' + text + '</p><div class="row">' + (actions || "") + "</div></div>";
  }

  /* ---------- Беттер ---------- */
  function viewHome() {
    var d = dailyToday(), trChip = topicChips("", "data-home-topic");
    app.innerHTML =
      '<section class="hero"><div class="wrap hero-grid">' +
        '<figure class="hero-figure reveal d1"><span class="shanyrak-ring">' + SHANYRAK + '</span><img id="heroPortrait" src="' + portraitUrl + '" alt="Абай Құнанбайұлының тарихи фотосуреті" width="480" height="608"><figcaption>Тарихи фото · <a href="' + CFG.portrait.url + '" target="_blank" rel="noopener">Wikimedia Commons</a>, қоғамдық игілік</figcaption></figure>' +
        '<div class="hero-copy"><span class="eyebrow reveal">Абай Құнанбайұлы · 1845–1904</span>' +
          '<h1 class="h1 reveal d1">Сұрағыңды қой. <span class="serif" style="color:var(--gold);font-style:italic">Абаймен</span> бірге ойлан.</h1>' +
          '<p class="lede reveal d2">Өмірлік сұрағыңа Абайдың түпнұсқа сөздерінен үзінді тауып, оны Ақыл, Қайрат және Жүрек тұрғысынан талдаймыз. Әр үзінді дереккөзімен салыстырылады.</p>' +
          '<div class="reveal d3">' + askForm("", "homeAsk") + "</div>" +
          '<div class="stack reveal d4" style="gap:10px"><span class="label">Немесе тақырыпты таңда</span><div class="row">' + trChip + "</div></div>" +
        "</div></div></section>" +
      '<section class="section"><div class="wrap"><div class="head-block"><span class="eyebrow">Он жетінші сөз</span><h2 class="h2">Ақыл, Қайрат, Жүрек — үшеуі бір адамда</h2><p class="lede">Әр талдау Абайдың 17-сөзіндегі үш қасиетке сүйенеді. Ғылым олардың таласын шешіп, билікті жүрекке береді.</p></div>' +
        triad(function (k) { return "<blockquote>«" + esc(TRIAD[k].text) + "»</blockquote>"; }, '<span class="eyebrow">Ғылым</span><p class="h3" style="font-size:1.35rem">«' + esc(TRIAD.ghylym.text) + '»</p><a class="muted" style="font-size:.85rem" href="#/soz/17?hl=' + encodeURIComponent(TRIAD.ghylym.text) + '">17-сөзді оқу</a>') +
      "</div></section>" +
      '<section class="section"><div class="wrap grid grid-2" style="align-items:center;gap:40px"><div class="stack"><span class="eyebrow" id="homeDailyDate">Күннің хикметі · ' + fmtDate(Date.now()) + '</span><p class="daily-quote" id="homeDailyQuote" style="font-size:clamp(1.8rem,4vw,2.8rem)">' + esc(d ? d.text : 'Бүгінгі расталған үзінді әзірге жоқ.') + '</p><p class="muted" id="homeDailyTitle">' + esc(d ? word(d.n).title : '') + '</p><div class="row"><a class="btn btn-primary" href="#/hikmet">Бүгінгі ойды ашу ' + I.arrow + '</a></div></div>' +
        '<div class="stack"><span class="eyebrow">Сұрақтан әрекетке</span><ol class="path" style="grid-template-columns:1fr">' +
        [["Сұрақ", "Өзіңді толғандырған нәрсені жаз."], ["Үзінді", "Абайдың расталған сөзін оқы."], ["Түсіндірме", "Ақыл, Қайрат, Жүрек тұрғысынан."], ["Ой", "Күнделігіңе өз тұжырымыңды жаз."], ["Әрекет", "Бір нақты қадамды мақсат етіп қой."]].map(function (s) { return "<li><b>" + s[0] + "</b><span>" + s[1] + "</span></li>"; }).join("") +
        "</ol></div></div></section>" +
      '<section class="section"><div class="wrap"><div class="grid grid-4">' +
        [["#/library", "Кітапхана", "45 қара сөздің толық мәтіні. Нөмір, тақырып немесе кілт сөз бойынша ізде."], ["#/journal", "Ой күнделігі", "Сақталған үзінділер, жазбаларың және мақсаттарың бір жерде."], ["#/magazine", "Біздің журнал", "Мақалалар, зерттеулер және редакция таңдаған оқулар."], ["#/projects", "Командалық жобалар", "Олжастың хикаясы және Асадбектің боты."]].map(function (c) { return '<a class="card link-card" href="' + c[0] + '"><h3 class="h3">' + c[1] + '</h3><p class="muted" style="margin:0">' + c[2] + '</p><span class="arrow">Ашу ' + I.arrow + "</span></a>"; }).join("") +
      "</div></div></section>";
    bindAskForm($("#homeAsk"));
    $$("[data-home-topic]").forEach(function (b) { b.onclick = function () { var t = topicById(b.dataset.homeTopic); go("/ask?q=" + encodeURIComponent(t.questions[0]) + "&t=" + t.id); }; });
  }

  function viewAsk(params) {
    var q = params.q || "", tId = params.t || "";
    var token = ++runToken;
    var suggestions = ["Неге мен бастаған ісімді соңына дейін жеткізе алмаймын?", "Нағыз достық деген не?", "Уақытымды қалай дұрыс пайдаланамын?", "Жалқаулықты қалай жеңемін?", "Әділетсіздікке қалай жауап беремін?", "Топтық жұмыста жауапкершілікті қалай әділ бөлеміз?", "Өзімді қалай жақсырақ танып, дамыта аламын?"];
    var selected = tId;
    var formBlock = '<div class="stack">' + askForm(q, "askForm") + '<div class="stack" style="gap:10px"><span class="label" id="tf-l">Тақырып сүзгісі (міндетті емес)</span><div class="row" role="group" aria-labelledby="tf-l">' + topicChips(selected, "data-filter") + "</div></div></div>";
    if (!q) {
      app.innerHTML = '<div class="wrap"><div class="ask-hero"><span class="eyebrow">Сұрақ қою</span><h1 class="h2">Сені не толғандырады?</h1><p class="lede">Сұрағыңды өз сөзіңмен жаз. Абайдың қара сөздері мен интернеттегі өлеңдерінен сәйкес үзінді іздейміз. Дереккөзді ашып, өзің тексере аласың.</p>' + formBlock + "</div>" +
        '<section class="result-block"><h2>Ұсынылған сұрақтар</h2><div class="suggest">' + suggestions.map(function (s) { return '<button type="button" data-sug="' + esc(s) + '">' + esc(s) + "</button>"; }).join("") + "</div></section></div>";
      bindAsk(); $$("[data-sug]").forEach(function (b) { b.onclick = function () { go("/ask?q=" + encodeURIComponent(b.dataset.sug) + (selected ? "&t=" + selected : "")); }; });
      return;
    }
    var steps = ["Қара сөздер және интернеттегі әдеби жинақ қарастырылуда", "Жауаптағы үзінділер дереккөздерден алынуда"];
    app.innerHTML = '<div class="wrap"><div class="result-head"><a class="btn btn-ghost btn-sm" href="#/ask" style="align-self:flex-start">' + I.back + ' Жаңа сұрақ</a><span class="eyebrow">Сенің сұрағың</span><h1 class="your-q">' + esc(q) + '</h1></div><div id="askOut" aria-live="polite"><div class="loading"><ol class="steps-live">' +
      steps.map(function (s) { return '<li><span class="tick"></span><span>' + s + "…</span></li>"; }).join("") + "</ol></div></div></div>";
    var lis = $$(".steps-live li");
    function step(i) { lis.forEach(function (li, j) { li.className = j < i ? "done" : j === i ? "on" : ""; if (j < i) li.querySelector(".tick").innerHTML = I.check; }); }
    step(0);
    analyze(q, tId).then(function (result) {
      if (token !== runToken) return;
      step(1);
      if (result.status === "ok") result.verified = (result.excerpts || []).filter(function (e) { return e.kind === "web" ? result.mode === "live" && validWeb(e) : verifyExcerpt(e.n, e.text); });
      step(2);
      if (result.mode === "live" && result.verified && result.verified.length) lastLiveResult = { question:q, result:result };
      renderResult(q, result);
    })
      .catch(function (err) {
        if (token !== runToken) return;
        $("#askOut").innerHTML = emptyState("Талдау уақытша қолжетімсіз", "Қате (" + esc(err.message || "белгісіз қате") + "). Қайта байқап көр.", '<button class="btn btn-primary" id="retry">Қайталау</button><a class="btn" href="#/library">Кітапханаға өту</a>');
        $("#retry").onclick = function () { viewAsk(params); };
      });

    function renderResult(q, r) {
      var out = $("#askOut");
      if (r.status !== "ok" || !r.verified || !r.verified.length) {
        out.innerHTML = emptyState("Сәйкес үзінді табылмады", "Бұл сұраққа қатысты жинақтағы мәтінмен сәйкес үзіндіні таба алмадық. Біз ойдан шығарылған дәйексөз көрсетпейміз. Төмендегі тақырыптардың бірін таңдап, қайта сұрап көр.", topicChips("", "data-retry")) +
          webNote(r.web_status) + '<div style="padding:24px 0">' + formBlock + "</div>";
        bindAsk();
        $$("[data-retry]").forEach(function (b) { b.onclick = function () { go("/ask?q=" + encodeURIComponent(q) + "&t=" + b.dataset.retry); }; });
        return;
      }
      var t = topicById(r.topic) || { name: "", id: "" };
      out.innerHTML =
        '<div class="row" style="padding-bottom:28px"><span class="badge">Тақырып: ' + esc(t.name) + '</span><span class="badge badge-verified">' + I.check + " " + r.verified.length + " үзінді дереккөзден алынды</span>" + (r.mode === "demo" ? '<span class="badge badge-ai">Демо түсіндірме</span>' : '<span class="badge badge-ai">Gemini · ЖИ талдауы</span>') + "</div>" +
        '<section class="result-block"><h2>Абай не дейді</h2><div class="stack">' + r.verified.map(function (e) { return quoteCard(e, { topic: t.id }); }).join("") + "</div>" + (r.verified.some(function(e){return e.kind !== "web";}) ? sourceLine() : "") + webNote(r.web_status) + "</section>" +
        '<section class="result-block"><h2>Ақыл · Қайрат · Жүрек</h2>' +
          triad(function (k) { return '<span class="badge badge-ai" style="align-self:flex-start">ЖИ түсіндірмесі</span><p>' + esc(r.analysis[k]) + "</p>"; }, '<span class="eyebrow">Ғылым</span><p class="serif" style="margin:0;font-size:1.2rem;line-height:1.35">Үшеуін тең ұста, билікті жүрекке бер.</p><span class="muted" style="font-size:.78rem">17-сөз негізінде</span>') +
          aiNote(r.mode) + "</section>" +
        '<section class="result-block"><h2>Заманауи мысал</h2><p class="example">' + esc(r.example) + "</p></section>" +
        '<section class="result-block"><h2>Өзіңе сұрақ</h2><ul class="reflect-list">' + r.reflect.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
          '<div class="field"><label for="askNote">Осы сұрақ бойынша өз ойың</label><textarea class="textarea" id="askNote" maxlength="2000" placeholder="Не түйдің? Ертең нені өзгертесің?"></textarea></div>' +
          '<div class="row"><button class="btn btn-primary" id="saveAsk">Ой күнделігіне сақтау</button><a class="btn" href="' + readLink(r.verified[0],t.id) + '"' + readTarget(r.verified[0]) + '>Мәтінге оралу ' + I.arrow + "</a></div></section>";
      $("#saveAsk").onclick = function () {
        var first = r.verified[0];
        addEntry({ question:q, topic:t.id, n:first.n || null, excerpt:first.text, sourceTitle:first.title || "", sourceUrl:first.url || "", text:$("#askNote").value.trim(), analysis:r.analysis, example:r.example, reflect:r.reflect, mode:r.mode });
        this.disabled = true; this.textContent = "Сақталды";
      };
    }
    function bindAsk() {
      bindAskForm($("#askForm"), function () { return selected; });
      $$("[data-filter]").forEach(function (b) {
        b.onclick = function () { selected = selected === b.dataset.filter ? "" : b.dataset.filter; $$("[data-filter]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.filter === selected); }); };
      });
    }
  }

  function viewRead(n, params) {
    var w = word(n);
    if (!w) return viewNotFound();
    markRead(n);
    var hl = params.hl ? norm(params.hl) : "";
    var size = store.get("abai.fontsize", 1.3);
    var related = TOPICS.filter(function (t) { return t.excerpts.some(function (e) { return e.n === n; }); });
    var t = params.t ? topicById(params.t) : null;
    if (!t || !t.excerpts.some(function (e) { return e.n === n; })) t = related[0] || null;
    var found = false;
    var paras = w.p.map(function (p) {
      var e = esc(p);
      if (hl) { var he = esc(hl), i = e.indexOf(he); if (i !== -1) { found = true; e = e.slice(0, i) + '<mark id="hl">' + he + "</mark>" + e.slice(i + he.length); } }
      return "<p>" + e + "</p>";
    }).join("");
    var aside = "";
    var live = lastLiveResult && lastLiveResult.result.verified.some(function (e) { return e.n === n && norm(e.text) === hl; }) ? lastLiveResult : null;
    if (live) {
      aside += '<div class="aside-block"><h3>Сенің сұрағың</h3><p>' + esc(live.question) + '</p></div>' +
        '<div class="aside-block"><h3>ЖИ түсіндірмесі</h3><div class="mini-triad">' + ["akyl", "qairat", "zhurek"].map(function (k) { return "<div><b>" + TRIAD[k].name + "</b><span>" + esc(live.result.analysis[k]) + "</span></div>"; }).join("") + '</div></div>' +
        '<div class="aside-block"><h3>Заманауи мысал</h3><p>' + esc(live.result.example) + '</p></div>' +
        '<div class="aside-block"><h3>Ойлануға сұрақ</h3>' + live.result.reflect.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join("") + '</div>';
    } else if (t) {
      aside += '<div class="aside-block"><h3>Тақырып</h3><p class="h3" style="font-size:1.5rem;color:var(--ivory)">' + esc(t.name) + '</p><p>' + esc(t.line) + "</p></div>" +
        '<div class="aside-block"><h3>Алдын ала дайындалған түсіндірме</h3><div class="mini-triad">' + ["akyl", "qairat", "zhurek"].map(function (k) { return "<div><b>" + TRIAD[k].name + "</b><span class=\"muted\" style=\"color:var(--ink-2)\">" + esc(t.analysis[k]) + "</span></div>"; }).join("") + "</div></div>" +
        '<div class="aside-block"><h3>Заманауи мысал</h3><p>' + esc(t.example) + "</p></div>" +
        '<div class="aside-block"><h3>Ойлануға сұрақ</h3>' + t.reflect.map(function (x) { return '<p class="serif" style="font-size:1.2rem;color:var(--ivory)">' + esc(x) + "</p>"; }).join("") + "</div>";
    } else {
      aside += '<div class="aside-block"><h3>Түсіндірме</h3><p>Бұл сөзге арналған түсіндірме әлі дайындалмаған. Мәтінді өзің оқып, ойыңды жаз немесе сұрақ қой.</p><a class="btn btn-sm" href="#/ask" style="align-self:flex-start">Сұрақ қою</a></div>';
    }
    aside += '<div class="aside-block"><h3>Дереккөз</h3><p>' + esc(CFG.sourceName) + '</p><a class="btn btn-sm" href="' + w.url + '" target="_blank" rel="noopener" style="align-self:flex-start">Түпнұсқаны ашу ' + I.ext + "</a></div>" +
      '<div class="aside-block"><h3>Осы шығармадан қандай ой түйдің?</h3><label class="sr-only" for="readNote">Өз ойың</label><textarea class="textarea" id="readNote" maxlength="2000" placeholder="Өз ойыңды жаз…"></textarea><button class="btn btn-primary" id="saveRead" style="align-self:flex-start">Ой күнделігіне қосу</button></div>';

    app.innerHTML = '<div class="wrap"><div class="reader"><article><div class="stack" style="gap:10px;margin-bottom:8px"><a class="btn btn-ghost btn-sm" href="#/library" style="align-self:flex-start;margin-left:-12px">' + I.back + ' Кітапхана</a><span class="eyebrow">Абай Құнанбайұлы · Қара сөздер</span><h1 class="h2">' + esc(w.title) + "</h1></div>" +
      '<div class="reader-tools"><span class="muted" style="font-size:.85rem">' + (hl ? (found ? '<span class="badge badge-verified">' + I.check + " Үзінді мәтінде белгіленді</span>" : "Үзінді осы мәтіннен табылмады") : w.p.length + " абзац") + '</span><span class="row" role="group" aria-label="Қаріп өлшемі"><button class="btn btn-sm" data-fs="-1" aria-label="Қаріпті кішірейту">A−</button><button class="btn btn-sm" data-fs="1" aria-label="Қаріпті үлкейту">A+</button></span></div>' +
      '<div class="reader-text" id="readerText" style="--read-size:' + size + 'rem">' + paras + "</div>" +
      '<nav class="pager" aria-label="Шығармалар арасында">' + (n > 1 ? '<a class="btn" href="#/soz/' + (n - 1) + '">' + I.back + " " + esc(word(n - 1).title) + "</a>" : "<span></span>") + (n < 45 ? '<a class="btn" href="#/soz/' + (n + 1) + '">' + esc(word(n + 1).title) + " " + I.arrow + "</a>" : "") + "</nav></article>" +
      '<aside class="reader-aside" aria-label="Түсіндірме мен дереккөз">' + aside + "</aside></div></div>";
    $$("[data-fs]").forEach(function (b) { b.onclick = function () { size = Math.max(1, Math.min(2, +(size + b.dataset.fs * 0.1).toFixed(2))); store.set("abai.fontsize", size); $("#readerText").style.setProperty("--read-size", size + "rem"); }; });
    $("#saveRead").onclick = function () {
      var v = $("#readNote").value.trim();
      if (!v) { $("#readNote").focus(); toast("Алдымен өз ойыңды жаз."); return; }
      addEntry({ n: n, topic: t ? t.id : "", excerpt: found ? hl : "", text: v, question: "" });
      $("#readNote").value = "";
    };
    if (found) setTimeout(function () { var m = $("#hl"); m && m.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" }); }, 60);
  }

  function viewLibrary(params) {
    var tab = params.tab || "qara", mode = params.view || "list", q = params.q || "";
    var read = store.get("abai.read", {}), last = store.get("abai.last", 0);
    var tabs = [["qara", "Қара сөздер", 45], ["olen", "Өлеңдер", 0], ["poema", "Поэмалар", 0], ["audarma", "Аудармалар", 0]];
    function topicsOf(n) { return TOPICS.filter(function (t) { return t.excerpts.some(function (e) { return e.n === n; }); }); }
    function results(query) {
      var ql = query.toLowerCase().trim();
      if (!ql) return W.map(function (w) { return { w: w, snip: esc(w.p[0]) }; });
      var num = parseInt(ql, 10);
      return W.map(function (w, i) {
        if (!isNaN(num) && String(num) === ql) return num === w.n ? { w: w, snip: esc(w.p[0]) } : null;
        if (w.title.toLowerCase().indexOf(ql) !== -1) return { w: w, snip: esc(w.p[0]) };
        if (topicsOf(w.n).some(function (t) { return t.name.toLowerCase().indexOf(ql) !== -1; })) return { w: w, snip: esc(w.p[0]) };
        var text = joined[i], idx = text.toLowerCase().indexOf(ql);
        if (idx === -1) return null;
        var s = Math.max(0, idx - 60), frag = text.slice(s, idx + ql.length + 100);
        var ei = esc(frag), m = esc(text.slice(idx, idx + ql.length));
        return { w: w, snip: (s > 0 ? "…" : "") + ei.replace(m, "<mark>" + m + "</mark>") };
      }).filter(Boolean);
    }
    app.innerHTML = '<div class="wrap section" style="padding-top:40px"><div class="head-block"><span class="eyebrow">Кітапхана</span><h1 class="h2">Абай шығармалары</h1><p class="lede">Қара сөздердің толық мәтіні «Тіл-Қазына» орталығының басылымы бойынша берілген.</p></div>' +
      (last && tab === "qara" ? '<div class="continue"><span>Соңғы оқығаның: <strong class="serif" style="font-size:1.2rem">' + esc(word(last).title) + '</strong></span><a class="btn btn-sm btn-primary" href="#/soz/' + last + '">Жалғастыру ' + I.arrow + "</a></div>" : "") +
      '<div class="tabs" role="tablist" aria-label="Шығарма түрлері">' + tabs.map(function (t) { return '<button class="tab" role="tab" aria-selected="' + (t[0] === tab) + '" data-tab="' + t[0] + '">' + t[1] + '<span class="count">' + t[2] + "</span></button>"; }).join("") + "</div>" +
      '<div id="libBody" role="tabpanel"></div></div>';
    $$("[data-tab]").forEach(function (b) { b.onclick = function () { go("/library?tab=" + b.dataset.tab, true); }; });
    var body = $("#libBody");
    if (tab !== "qara") {
      body.innerHTML = emptyState("Бұл бөлім әлі толтырылмаған", "Мәтіндер расталған дереккөзден тексеріліп, кейін қосылады. Біз тексерілмеген мәтінді жарияламаймыз.", '<button class="btn" data-tab-go="qara">Қара сөздерге өту</button>');
      $("[data-tab-go]").onclick = function () { go("/library", true); };
      return;
    }
    body.innerHTML = '<div class="toolbar"><div class="search-wrap">' + I.search + '<label class="sr-only" for="libQ">Іздеу</label><input class="input" id="libQ" type="search" placeholder="Нөмір, атау, тақырып немесе кілт сөз" value="' + esc(q) + '"></div>' +
      '<div class="row" role="group" aria-label="Көрініс"><button class="chip" data-mode="list" aria-pressed="' + (mode === "list") + '">Тізім</button><button class="chip" data-mode="map" aria-pressed="' + (mode === "map") + '">Тақырып картасы</button></div></div><div id="libList" aria-live="polite"></div>';
    function draw() {
      var list = $("#libList");
      if (mode === "map") {
        list.innerHTML = '<div class="topic-map">' + TOPICS.map(function (t) {
          var nums = t.excerpts.map(function (e) { return e.n; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
          return '<div class="topic-node"><div class="row" style="justify-content:space-between"><h2 class="h3">' + esc(t.name) + '</h2><a class="btn btn-sm" href="#/ask?q=' + encodeURIComponent(t.questions[0]) + "&t=" + t.id + '">Сұрақ қою</a></div><p class="muted" style="margin:0">' + esc(t.line) + '</p><div class="row">' + nums.map(function (n) { return '<a class="chip" href="#/soz/' + n + "?t=" + t.id + '">' + esc(word(n).title) + "</a>"; }).join("") + "</div></div>";
        }).join("") + "</div>";
        return;
      }
      var res = results($("#libQ").value);
      if (!res.length) { list.innerHTML = emptyState("Ештеңе табылмады", "«" + esc($("#libQ").value) + "» бойынша нәтиже жоқ. Басқа сөзбен немесе нөмірмен (мыс. 17) іздеп көр."); return; }
      list.innerHTML = '<p class="muted" style="font-size:.85rem">' + res.length + " шығарма</p><ul class=\"word-list\">" + res.map(function (r) {
        var tp = topicsOf(r.w.n);
        return '<li><a class="word-item" href="#/soz/' + r.w.n + '"><span class="word-num">' + r.w.n + '</span><span><span class="word-title">' + esc(r.w.title) + (read[r.w.n] ? '<span class="read-dot" title="Оқылды"></span><span class="sr-only">оқылды</span>' : "") + tp.map(function (t) { return '<span class="badge">' + esc(t.name) + "</span>"; }).join("") + '</span><span class="word-snip">' + r.snip + "</span></span></a></li>";
      }).join("") + "</ul>";
    }
    var timer;
    $("#libQ").addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { history.replaceState(null, "", "#/library?q=" + encodeURIComponent($("#libQ").value)); draw(); }, 140); });
    $$("[data-mode]").forEach(function (b) { b.onclick = function () { mode = b.dataset.mode; $$("[data-mode]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.mode === mode); }); draw(); }; });
    draw();
  }

  // Calendar-day rotation, independent of Gemini and of daylight-saving changes.
  function dailyDay(now) { return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000); }
  function dailyToday(now) {
    now = now || new Date();
    var list = window.ABAI_DAILY.filter(function (d) { return verifyExcerpt(d.n, d.text); });
    var day = dailyDay(now);
    return list.length ? list[((day % list.length) + list.length) % list.length] : null;
  }
  function notifyPermission() { return window.isSecureContext && 'Notification' in window ? Notification.permission : 'unsupported'; }
  var dailyNotificationBusy = false;
  var notifyWorker = null;
  function sendDailyNotification(d) {
    if (!d || notifyPermission() !== 'granted') return Promise.reject(new Error('Хабарламаға рұқсат жоқ.'));
    var options = { body: '«' + d.text + '» — Абай, ' + word(d.n).title, tag: 'abai-daily-' + dailyDay(new Date()), data: { url: new URL('./#/hikmet', location.href).href } };
    function desktop() { var n = new Notification('Күннің хикметі', options); n.onclick = function () { window.focus(); go('/hikmet'); n.close(); }; }
    if (!('serviceWorker' in navigator)) return Promise.resolve().then(desktop);
    if (!notifyWorker) notifyWorker = navigator.serviceWorker.register('./js/daily-sw.js').then(function (reg) {
      if (reg.active) return reg;
      return new Promise(function (resolve, reject) {
        var worker = reg.installing || reg.waiting;
        if (!worker) { reject(new Error('Service worker unavailable')); return; }
        var timer = setTimeout(function () { reject(new Error('Service worker timeout')); }, 5000);
        function check() { if (worker.state === 'activated') { clearTimeout(timer); resolve(reg); } else if (worker.state === 'redundant') { clearTimeout(timer); reject(new Error('Service worker failed')); } }
        worker.addEventListener('statechange', check); check();
      });
    }).catch(function () { notifyWorker = null; return null; });
    return notifyWorker.then(function (reg) { return reg ? reg.showNotification('Күннің хикметі', options) : desktop(); });
  }
  function checkDailyReminder() {
    if (dailyNotificationBusy || notifyPermission() !== 'granted') return;
    var pref = store.get('abai.notify', {on:false,time:'08:00'}), now = new Date(), day = dailyDay(now);
    var hm = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    if (!pref.on || hm < (pref.time || '08:00') || store.get('abai.notify.last', null) === day) return;
    dailyNotificationBusy = true;
    function deliver() {
      if (store.get('abai.notify.last', null) === day || !store.get('abai.notify', {}).on) return Promise.resolve();
      return sendDailyNotification(dailyToday(now)).then(function () { store.set('abai.notify.last', day); });
    }
    var job = navigator.locks ? navigator.locks.request('abai-daily-notification', deliver) : Promise.resolve().then(deliver);
    job.catch(function () {}).finally(function () { dailyNotificationBusy = false; });
  }
  function updateNotifyStatus() {
    var node = $('#nStatus'); if (!node) return;
    var p = notifyPermission();
    node.textContent = p === 'granted' ? 'Браузер рұқсат берді.' : p === 'denied' ? 'Хабарламаға рұқсат берілмеген. Браузер баптауынан өзгерте аласың.' : p === 'unsupported' ? 'Бұл браузерде хабарлама қолжетімсіз. HTTPS немесе localhost қажет.' : 'Хабарлама үшін браузерден рұқсат сұралады.';
  }
  function viewDaily() {
    var d = dailyToday();
    if (!d) { app.innerHTML = '<div class="wrap section">' + emptyState("Бүгінгі хикмет дайын емес", "Расталған үзінді табылмады. Кітапханадан өзің таңдап оқи аласың.", '<a class="btn" href="#/library">Кітапхана</a>') + "</div>"; return; }
    var notif = store.get("abai.notify", { on: false, time: "08:00" });
    app.innerHTML = '<div class="wrap"><div class="daily"><div class="stack" style="gap:28px"><span class="eyebrow">Күннің хикметі · ' + fmtDate(Date.now()) + '</span><p class="daily-quote">' + esc(d.text) + '</p><div class="row"><span class="quote-src muted">' + esc(word(d.n).title) + '</span><span class="badge badge-verified">' + I.check + " Жинақ мәтінімен салыстырылды</span></div>" +
      '<div class="daily-sec"><h3>Редакциялық түсіндірме</h3><p>' + esc(d.interp) + '</p></div><div class="daily-sec"><h3>Бүгінгі өмірдегі мағынасы</h3><p>' + esc(d.today) + '</p></div><div class="daily-sec"><h3>Өзіңе сұрақ</h3><p class="serif" style="font-size:1.5rem;color:var(--ivory);line-height:1.3">' + esc(d.question) + "</p></div>" + '<p class="disclaimer">Түсіндірме — редакциялық мәтін, Абайдың түпнұсқа сөзі емес.</p><a class="muted" href="' + esc(CFG.sourceSite) + '" target="_blank" rel="noopener noreferrer">Дереккөз: ' + esc(CFG.sourceName) + '</a>' +
      '<div class="row"><a class="btn btn-primary" href="#/soz/' + d.n + "?hl=" + encodeURIComponent(d.text) + "&t=" + d.topic + '">Толық оқу ' + I.arrow + '</a><button class="btn" id="dAdd">' + I.plus + ' Ой күнделігіне қосу</button><button class="btn" id="dShare">' + I.share + " Бөлісу</button></div></div>" +
      '<aside class="stack" style="gap:20px"><div class="card stack"><h2 class="h3">Хабарлама баптауы</h2><label class="row" style="justify-content:space-between;cursor:pointer"><span>Күн сайын еске салу</span><span class="switch"><input type="checkbox" id="nOn" ' + (notif.on ? "checked" : "") + '><span></span></span></label><div class="field"><label for="nTime">Уақыты</label><input class="input" type="time" id="nTime" value="' + esc(notif.time) + '"></div><button class="btn btn-sm" id="nSave" style="align-self:flex-start">Сақтау</button><button class="btn btn-sm" id="nTest" style="align-self:flex-start">Сынақ хабарламасы</button><p class="muted" id="nStatus" role="status"></p><p class="disclaimer">' + I.info + "<span>Сайт браузерде ашық болғанда күн сайын таңдалған уақытта еске салады. Сайт жабық болса, хабарлама жіберілмейді. Уақыт — құрылғының жергілікті уақыты.</span></p></div>" +
      '<img src="./assets/steppe.jpg" alt="Ымырт кезіндегі кең дала" style="border-radius:var(--radius);aspect-ratio:4/5;object-fit:cover"></aside></div></div>';
    $("#dAdd").onclick = function () { addEntry({ n: d.n, topic: d.topic, excerpt: d.text, question: d.question, text: "" }); };
    $("#dShare").onclick = function () {
      var text = "«" + d.text + "» — Абай, " + word(d.n).title;
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast("Үзінді көшірілді."); }, function () { toast("Көшіру мүмкін болмады."); });
      else toast("Бұл браузер бөлісуді қолдамайды.");
    };
    async function allow() {
      if (notifyPermission() === 'default') { try { await Notification.requestPermission(); } catch (e) {} }
      updateNotifyStatus(); return notifyPermission() === 'granted';
    }
    updateNotifyStatus();
    $("#nSave").onclick = async function () {
      var on = $("#nOn").checked, time = $("#nTime").value || "08:00";
      if (on && !(await allow())) { store.set('abai.notify', {on:false,time:time}); if ($('#nOn')) $('#nOn').checked = false; toast('Хабарлама қосылмады: браузер рұқсат бермеді.'); return; }
      store.set('abai.notify', {on:on,time:time}); toast(on ? 'Күнделікті еске салу қосылды.' : 'Еске салу өшірілді.');
      checkDailyReminder();
    };
    $("#nTest").onclick = async function () {
      if (!(await allow())) { toast('Хабарламаға рұқсат берілмеді.'); return; }
      try { await sendDailyNotification(dailyToday()); toast('Сынақ хабарламасы жіберілді.'); } catch (e) { toast('Хабарлама жіберу мүмкін болмады.'); }
    };
  }

  function viewJournal(params) {
    var tab = ["notes", "new", "read", "goals"].indexOf(params.tab) >= 0 ? params.tab : "notes";
    var tabs = [["notes", "Менің ойларым"], ["new", "Жаңа жазба"], ["read", "Оқыған шығармаларым"], ["goals", "Мақсаттарым"]];
    app.innerHTML = '<div class="wrap section" style="padding-top:40px"><div class="head-block"><span class="eyebrow">Ой күнделігі</span><h1 class="h2">Сенің ойларың мен жолың</h1><p class="lede">Жазбалар тек осы браузерде сақталады. Қажет болса, экспорттап ал.</p></div>' +
      '<div class="tabs" role="tablist">' + tabs.map(function (t) { return '<button class="tab" role="tab" aria-selected="' + (t[0] === tab) + '" data-jt="' + t[0] + '">' + t[1] + "</button>"; }).join("") + '</div><div id="jBody" role="tabpanel"></div></div>';
    $$("[data-jt]").forEach(function (b) { b.onclick = function () { go("/journal?tab=" + b.dataset.jt, true); }; });
    var body = $("#jBody");
    var entries = journal(), goals = entries.filter(function(e){return e.type === "goal";}), readCount = Object.keys(store.get("abai.read", {})).length;
    var summary = document.createElement("div"); summary.className = "grid grid-3"; summary.style.marginBottom = "24px";
    summary.innerHTML = [[entries.length-goals.length,"Жазба"],[readCount,"Ашылған қара сөз · 45-тен"],[goals.filter(function(g){return g.done;}).length+" / "+goals.length,"Орындалған мақсат"]].map(function(x){return '<div class="card stack" style="gap:6px"><span class="h3" style="color:var(--gold)">'+esc(x[0])+'</span><span class="muted">'+esc(x[1])+'</span></div>';}).join("");
    $(".tabs",app).before(summary);
    var topicOpts = '<option value="">Тақырыпсыз</option>' + TOPICS.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + "</option>"; }).join("");

    if (tab === "new") {
      body.innerHTML = '<form class="card stack" id="jNew" style="max-width:720px" novalidate><div class="field"><label for="jq">Сұрақ немесе тақырып (міндетті емес)</label><input class="input" id="jq" maxlength="200"></div><div class="field"><label for="jtp">Тақырып</label><select class="select" id="jtp">' + topicOpts + '</select></div><div class="field"><label for="jtx">Жазба</label><textarea class="textarea" id="jtx" maxlength="4000" required></textarea><span class="muted" style="font-size:.82rem" id="jerr" role="alert"></span></div><button class="btn btn-primary" type="submit" style="align-self:flex-start">Сақтау</button></form>';
      $("#jNew").onsubmit = function (e) {
        e.preventDefault(); var tx = $("#jtx").value.trim();
        if (!tx) { $("#jerr").textContent = "Жазба бос болмауы керек."; $("#jtx").focus(); return; }
        addEntry({ question: $("#jq").value.trim(), topic: $("#jtp").value, text: tx }); go("/journal", true);
      };
      return;
    }
    if (tab === "read") {
      var read = store.get("abai.read", {}), ns = Object.keys(read).map(Number).sort(function (a, b) { return read[b] - read[a]; });
      body.innerHTML = ns.length ? '<ul class="word-list">' + ns.map(function (n) { return '<li><a class="word-item" href="#/soz/' + n + '"><span class="word-num">' + n + '</span><span><span class="word-title">' + esc(word(n).title) + '</span><span class="muted" style="font-size:.85rem">' + fmtDate(read[n]) + " оқылды</span></span></a></li>"; }).join("") + "</ul>" :
        emptyState("Әлі ештеңе оқылмаған", "Кітапханадан бір шығарманы ашсаң, ол осында пайда болады.", '<a class="btn btn-primary" href="#/library">Кітапханаға өту</a>');
      return;
    }
    if (tab === "goals") {
      body.innerHTML = '<form class="card row" id="gNew" style="margin-bottom:20px" novalidate><label class="sr-only" for="gtx">Жаңа мақсат</label><input class="input" id="gtx" maxlength="200" placeholder="Мысалы: Күн сайын 15 минут кітап оқу" style="flex:1;min-width:220px"><label class="sr-only" for="gtp">Тақырып</label><select class="select" id="gtp" style="width:auto">' + topicOpts + '</select><button class="btn btn-primary" type="submit">' + I.plus + ' Қосу</button></form><div id="gList" class="stack"></div>';
      function drawGoals() {
        var gs = journal().filter(function (e) { return e.type === "goal"; });
        var doneCount=gs.filter(function(g){return g.done;}).length;
        summary.lastElementChild.querySelector(".h3").textContent=doneCount+" / "+gs.length;
        $("#gList").innerHTML = gs.length ? gs.map(function (g) {
          var t = topicById(g.topic);
          return '<div class="entry goal' + (g.done ? " done" : "") + '"><div class="goal"><input type="checkbox" data-gdone="' + g.id + '" ' + (g.done ? "checked" : "") + ' aria-label="Орындалды"><div class="stack" style="gap:4px;flex:1"><p class="entry-q">' + esc(g.text) + '</p><span class="muted" style="font-size:.82rem">' + fmtDate(g.created) + (t ? " · " + esc(t.name) : "") + '</span></div><button class="btn btn-ghost btn-sm danger" data-gdel="' + g.id + '">Өшіру</button></div></div>';
        }).join("") : emptyState("Мақсат әлі жоқ", "Абайдан алған ойыңды бір нақты әрекетке айналдыр.");
        $$("[data-gdone]").forEach(function (c) { c.onchange = function () { var l = journal(); l.forEach(function (e) { if (e.id === c.dataset.gdone) e.done = c.checked; }); saveJournal(l); drawGoals(); }; });
        $$("[data-gdel]").forEach(function (b) { b.onclick = function () { if (!window.confirm("Мақсатты өшіруге сенімдісің бе?")) return; saveJournal(journal().filter(function (e) { return e.id !== b.dataset.gdel; })); drawGoals(); toast("Мақсат өшірілді."); }; });
      }
      $("#gNew").onsubmit = function (e) { e.preventDefault(); var v = $("#gtx").value.trim(); if (!v) { $("#gtx").focus(); return; } var l = journal(); l.unshift({ id: "g" + Date.now().toString(36), type: "goal", created: Date.now(), text: v, topic: $("#gtp").value, done: false }); saveJournal(l); $("#gtx").value = ""; drawGoals(); };
      drawGoals();
      return;
    }
    body.innerHTML = '<div class="toolbar"><div class="search-wrap">' + I.search + '<label class="sr-only" for="jS">Жазбалардан іздеу</label><input class="input" id="jS" type="search" placeholder="Жазбалардан іздеу"></div><div class="row"><label class="sr-only" for="jF">Тақырып</label><select class="select" id="jF" style="width:auto"><option value="">Барлық тақырып</option>' + TOPICS.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + "</option>"; }).join("") + '</select><label class="sr-only" for="jD">Мерзім</label><select class="select" id="jD" style="width:auto"><option value="">Барлық уақыт</option><option value="7">Соңғы 7 күн</option><option value="30">Соңғы 30 күн</option></select></div></div>' +
      '<div class="row" style="margin-bottom:20px"><button class="btn btn-sm" id="exJ">' + I.down + ' JSON</button><button class="btn btn-sm" id="exT">' + I.down + ' TXT</button><button class="btn btn-sm" id="imJ">JSON импорттау</button><input type="file" id="jFile" accept=".json,application/json" hidden><button class="btn btn-sm" id="jFav" aria-pressed="false">☆ Таңдаулылар</button><a class="btn btn-sm btn-primary" href="#/journal?tab=new">' + I.plus + ' Жаңа жазба</a></div><div id="jList" class="stack" aria-live="polite"></div>';
    function notes() { return journal().filter(function (e) { return e.type !== "goal"; }); }
    function draw() {
      var s = $("#jS").value.toLowerCase().trim(), f = $("#jF").value, dd = +$("#jD").value;
      var all = notes(), list = all.filter(function (e) {
        if ($("#jFav").getAttribute("aria-pressed") === "true" && !e.favorite) return false;
        if (f && e.topic !== f) return false;
        if (dd && Date.now() - e.created > dd * 86400000) return false;
        if (s && [e.question, e.text, e.excerpt, e.sourceTitle, e.analysis && Object.values(e.analysis).join(" "), e.example].join(" ").toLowerCase().indexOf(s) === -1) return false;
        return true;
      });
      var box = $("#jList");
      summary.firstElementChild.querySelector(".h3").textContent=all.length;
      if (!all.length) { box.innerHTML = emptyState("Күнделігің әзірге бос", "Сұрақ қойып, үзіндіні сақта немесе шығарманы оқып, ойыңды жаз.", '<a class="btn btn-primary" href="#/ask">Сұрақ қою</a><a class="btn" href="#/hikmet">Күннің хикметі</a>'); return; }
      if (!list.length) { box.innerHTML = emptyState("Сүзгі бойынша жазба жоқ", "Іздеу сөзін немесе сүзгіні өзгертіп көр."); return; }
      box.innerHTML = list.map(function (e) {
        var t = topicById(e.topic);
        return '<article class="entry" data-id="' + esc(e.id) + '"><div class="entry-top"><span>' + fmtDate(e.created) + (t ? " · " + esc(t.name) : "") + "</span>" + (word(e.n) ? '<a href="#/soz/' + e.n + (e.excerpt ? "?hl=" + encodeURIComponent(e.excerpt) : "") + '">' + esc(word(e.n).title) + "</a>" : (/^https:\/\/wikisource\.org\/w\/index\.php\?oldid=\d+$/.test(e.sourceUrl || "") ? '<a href="' + esc(e.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(e.sourceTitle) + "</a>" : "")) + "</div>" +
          (e.question ? '<h3 class="entry-q">' + esc(e.question) + "</h3>" : "") + (e.excerpt ? '<p class="entry-x">«' + esc(e.excerpt) + "»</p>" : "") +
          '<div data-body>' + (e.text ? '<p class="entry-t">' + esc(e.text) + "</p>" : '<p class="muted" style="margin:0">Өз ойың әлі жазылмаған.</p>') + "</div>" +
          (e.analysis && typeof e.analysis === "object" ? '<details><summary style="cursor:pointer;color:var(--gold)">'+(e.mode === "demo" ? "Демо түсіндірме" : "Сақталған ЖИ талдауы")+'</summary><div class="stack" style="padding-top:12px">'+["akyl","qairat","zhurek"].map(function(k){return '<div><b>'+esc(TRIAD[k].name)+'</b><p class="entry-t">'+esc(e.analysis[k])+'</p></div>';}).join("")+(e.example?'<div><b>Қазіргі мысал</b><p class="entry-t">'+esc(e.example)+'</p></div>':"")+(Array.isArray(e.reflect)&&e.reflect.length?'<div><b>Ойлануға сұрақтар</b><ul>'+e.reflect.map(function(q){return '<li>'+esc(q)+'</li>';}).join("")+'</ul></div>':"")+'</div></details>':"")+
          '<div class="entry-actions"><button class="btn btn-ghost btn-sm" data-fav aria-pressed="'+!!e.favorite+'">'+(e.favorite?'★ Таңдаулы':'☆ Таңдаулыға қосу')+'</button><button class="btn btn-ghost btn-sm" data-edit>Өңдеу</button><button class="btn btn-ghost btn-sm danger" data-del>Өшіру</button></div></article>';
      }).join("");
      $$(".entry", box).forEach(function (el) {
        var id = el.dataset.id;
        el.querySelector("[data-fav]").onclick = function(){var l=journal(); l.forEach(function(e){if(e.id===id)e.favorite=!e.favorite;});saveJournal(l);draw();};
        el.querySelector("[data-edit]").onclick = function () {
          var e = journal().filter(function (x) { return x.id === id; })[0];
          el.querySelector("[data-body]").innerHTML = '<label class="sr-only" for="ed-' + id + '">Жазбаны өңдеу</label><textarea class="textarea" id="ed-' + id + '" maxlength="4000">' + esc(e.text) + '</textarea><div class="row" style="margin-top:8px"><button class="btn btn-sm btn-primary" data-ok>Сақтау</button><button class="btn btn-sm" data-cancel>Болдырмау</button></div>';
          var ta = el.querySelector("textarea"); ta.focus();
          el.querySelector("[data-ok]").onclick = function () { var l = journal(); l.forEach(function (x) { if (x.id === id) { x.text = ta.value.trim(); x.updated = Date.now(); } }); saveJournal(l); draw(); toast("Жазба жаңартылды."); };
          el.querySelector("[data-cancel]").onclick = draw;
        };
        var del = el.querySelector("[data-del]");
        del.onclick = function () {
          if (del.dataset.confirm) { saveJournal(journal().filter(function (x) { return x.id !== id; })); draw(); toast("Жазба өшірілді."); return; }
          del.dataset.confirm = "1"; del.textContent = "Өшіруді растау";
          setTimeout(function () { if (del.isConnected) { delete del.dataset.confirm; del.textContent = "Өшіру"; } }, 3500);
        };
      });
    }
    ["#jS", "#jF", "#jD"].forEach(function (s) { $(s).addEventListener("input", draw); });
    $("#jFav").onclick = function(){this.setAttribute("aria-pressed",this.getAttribute("aria-pressed")!=="true");this.classList.toggle("btn-primary",this.getAttribute("aria-pressed")==="true");draw();};
    $("#imJ").onclick = function(){ $("#jFile").click(); };
    $("#jFile").onchange = async function(){
      var file=this.files[0];this.value="";if(!file)return;
      try{
        if(file.size>5000000)throw Error("Файл 5 МБ-тан үлкен.");
        var data=JSON.parse(await file.text()); if(!Array.isArray(data)||data.length>3000)throw Error("Күнделік JSON файлы қажет (3000 жазбаға дейін).");
        var list=journal(), ids=new Set(list.map(function(e){return e.id;})), added=0, skipped=0;
        function str(x,max){return typeof x==="string"?x.slice(0,max):"";}
        data.forEach(function(x){
          if(!x||typeof x!=="object"||!/^[-_a-zA-Z0-9]{1,80}$/.test(x.id||"")||ids.has(x.id)||!Number.isFinite(x.created)||x.created<0||x.created>8640000000000000){skipped++;return;}
          var e={id:x.id,created:x.created,type:x.type==="goal"?"goal":"note",topic:topicById(x.topic)?x.topic:"",text:str(x.text,4000),question:str(x.question,400),favorite:x.favorite===true};
          if(e.type==="goal"){e.done=x.done===true;if(!e.text.trim()){skipped++;return;}}
          else {
            if(Number.isInteger(x.n)&&word(x.n)){e.n=x.n;if(verifyExcerpt(x.n,str(x.excerpt,2000)))e.excerpt=str(x.excerpt,2000);}
            // External quotes from a backup cannot be independently verified here.
            if(!e.n && x.excerpt){e.text=[e.text,"Импортталған үзінді (қайта тексерілмеген): "+str(x.excerpt,2000)].filter(Boolean).join("\n\n");}
            if(typeof x.sourceTitle==="string")e.sourceTitle=str(x.sourceTitle,300);
            if(/^https:\/\/wikisource\.org\/w\/index\.php\?oldid=\d+$/.test(x.sourceUrl||""))e.sourceUrl=x.sourceUrl;
            if(x.analysis&&typeof x.analysis==="object"){e.analysis={};["akyl","qairat","zhurek"].forEach(function(k){e.analysis[k]=str(x.analysis[k],3000);});e.mode=x.mode==="demo"?"demo":"live";e.example=str(x.example,3000);e.reflect=Array.isArray(x.reflect)?x.reflect.slice(0,4).map(function(q){return str(q,500);}):[];}
            if(!e.text&&!e.question&&!e.excerpt&&!e.analysis){skipped++;return;}
          }
          ids.add(e.id);list.push(e);added++;
        });
        if(!added){toast("Жаңа жазба жоқ. Өткізілді: "+skipped);return;}
        if(!window.confirm(added+" жазба қосылсын ба? Бұрынғы жазбалар сақталады."))return;
        list.sort(function(a,b){return b.created-a.created;});
        // Fail visibly if the backup cannot fit into persistent browser storage.
        localStorage.setItem("abai.journal",JSON.stringify(list));
        viewJournal({tab:"notes"});toast("Қосылды: "+added+". Өткізілді: "+skipped+".");
      }catch(err){toast("Импорт жасалмады: "+esc(err.message||"Файлды тексер."));}
    };
    function download(name, type, content) {
      try {
        var url = URL.createObjectURL(new Blob([content], { type: type })), a = document.createElement("a");
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000); toast("Файл дайындалды: " + name);
      } catch (e) { toast("Жүктеу мүмкін болмады."); }
    }
    $("#exJ").onclick = function () { if (!journal().length) return toast("Экспорттайтын жазба жоқ."); download("oi-kundeligi.json", "application/json", JSON.stringify(journal(), null, 2)); };
    $("#exT").onclick = function () {
      var l = journal(); if (!l.length) return toast("Экспорттайтын жазба жоқ.");
      download("oi-kundeligi.txt", "text/plain;charset=utf-8", l.map(function (e) { return [fmtDate(e.created), e.question, e.excerpt ? "«" + e.excerpt + "» — " + (word(e.n) ? word(e.n).title : (e.sourceTitle || "") + (e.sourceUrl ? " — " + e.sourceUrl : "")) : "", e.type === "goal" ? (e.done ? "Мақсат: орындалды" : "Мақсат: орындалмаған") : "", e.text, e.analysis ? "Сақталған талдау (ЖИ/демо):\n"+["akyl","qairat","zhurek"].map(function(k){return TRIAD[k].name+": "+(e.analysis[k]||"");}).join("\n") : "", e.example, Array.isArray(e.reflect)?e.reflect.join("\n"):""].filter(Boolean).join("\n"); }).join("\n\n———\n\n"));
    };
    draw();
  }

  function viewMagazine() {
    var M = window.ABAI_MAGAZINE, f = M[0];
    app.innerHTML = '<div class="wrap section" style="padding-top:40px"><div class="head-block"><span class="eyebrow">Біздің журнал</span><h1 class="h2">Абайды бүгінгі көзбен оқу</h1><p class="lede">Редакцияның мақалалары, зерттеулері мен эсселері. Бұл нұсқадағы материалдар — платформаның үлгі мазмұны.</p></div>' +
      '<a class="feature" href="#/article/' + f.id + '"><img src="' + f.image + '" alt="' + esc(f.imageAlt) + '"><div class="stack"><span class="eyebrow">' + f.kind + ' · Басты материал</span><h2 class="h2">' + esc(f.title) + '</h2><p class="lede">' + esc(f.dek) + '</p><span class="mag-meta"><span>' + esc(f.author) + "</span><span>" + f.read + "</span></span></div></a>" +
      '<div class="grid grid-2" style="gap:32px">' + M.slice(1).map(function (a) { return '<a class="mag-card" href="#/article/' + a.id + '"><img src="' + a.image + '" alt="' + esc(a.imageAlt) + '" loading="lazy"><span class="eyebrow">' + a.kind + '</span><h2 class="h3">' + esc(a.title) + '</h2><p class="muted" style="margin:0">' + esc(a.dek) + '</p><span class="mag-meta"><span>' + esc(a.author) + "</span><span>" + a.read + "</span></span></a>"; }).join("") + "</div>" +
      '<div class="result-block" style="margin-top:56px"><h2>Әзірленуде</h2><div class="grid grid-3">' + window.ABAI_MAGAZINE_SOON.map(function (s) { return '<div class="soon"><span class="eyebrow">' + s.kind + '</span><h3 class="h3" style="font-size:1.35rem">' + esc(s.title) + '</h3><p class="muted" style="margin:0">' + esc(s.text) + "</p></div>"; }).join("") + "</div></div></div>";
  }
  function viewArticle(id) {
    var a = window.ABAI_MAGAZINE.filter(function (x) { return x.id === id; })[0];
    if (!a) return viewNotFound();
    app.innerHTML = '<div class="wrap"><article class="article"><a class="btn btn-ghost btn-sm" href="#/magazine" style="margin-left:-12px">' + I.back + ' Журнал</a><div class="stack" style="margin-top:20px"><span class="eyebrow">' + a.kind + '</span><h1 class="h1" style="font-size:clamp(2.4rem,6vw,4rem)">' + esc(a.title) + '</h1><p class="lede">' + esc(a.dek) + '</p><span class="mag-meta"><span>' + esc(a.author) + "</span><span>" + a.read + '</span><span class="badge">Үлгі мақала</span></span></div><img class="article-hero" src="' + a.image + '" alt="' + esc(a.imageAlt) + '"><div class="article-body">' +
      a.body.map(function (b) {
        if (b.t === "h") return "<h2>" + esc(b.v) + "</h2>";
        if (b.t === "q") return verifyExcerpt(b.n, b.v) ? '<blockquote class="pull">«' + esc(b.v) + '»<cite><a href="#/soz/' + b.n + "?hl=" + encodeURIComponent(b.v) + '">' + esc(word(b.n).title) + "</a> · жинақ мәтінімен салыстырылды</cite></blockquote>" : "";
        return "<p>" + esc(b.v) + "</p>";
      }).join("") + "</div></article></div>";
  }
  function viewProjects() {
    app.innerHTML = '<div class="wrap section" style="padding-top:40px"><div class="head-block"><span class="eyebrow">Командалық жобалар</span><h1 class="h2">Абай ойын басқа форматта</h1><p class="lede">Команда мүшелерінің жобалары. Сілтемелер <code>js/data-content.js</code> файлындағы <code>projects</code> бөлімінде қосылады.</p></div><div class="grid grid-2">' +
      CFG.projects.map(function (p) {
        return '<article class="card stack" style="gap:14px;padding:32px"><span class="eyebrow">' + esc(p.kind) + '</span><h2 class="h2" style="font-size:2.4rem">' + esc(p.title) + '</h2><p class="lede">' + esc(p.text) + "</p>" +
          (p.url ? '<a class="btn btn-primary" style="align-self:flex-start" href="' + esc(p.url) + '" target="_blank" rel="noopener">Жобаны ашу ' + I.ext + "</a>" : '<div class="stack" style="gap:6px"><button class="btn" disabled style="align-self:flex-start">Жобаны ашу</button><span class="muted" style="font-size:.85rem">Сілтеме әлі қосылмаған.</span></div>') + "</article>";
      }).join("") + "</div></div>";
  }
  function viewNotFound() {
    app.innerHTML = '<div class="wrap section">' + emptyState("Бет табылмады", "Сілтеме қате болуы мүмкін.", '<a class="btn btn-primary" href="#/">Басты бетке</a>') + "</div>";
  }

  /* ---------- Маршрутизатор ---------- */
  function parse() {
    var h = location.hash.replace(/^#/, "") || "/", qi = h.indexOf("?"), path = qi === -1 ? h : h.slice(0, qi), params = {};
    if (qi !== -1) h.slice(qi + 1).split("&").forEach(function (kv) { var p = kv.split("="); if (p[0]) params[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || "").replace(/\+/g, " ")); });
    return { path: path, params: params };
  }
  function go(path, replace) { if (replace) { history.replaceState(null, "", "#" + path); route(); } else location.hash = path; }
  var TITLES = { "/": "Басты бет", "/ask": "Сұрақ қою", "/library": "Кітапхана", "/hikmet": "Күннің хикметі", "/journal": "Ой күнделігі", "/magazine": "Біздің журнал", "/projects": "Командалық жобалар" };
  function route() {
    var r = parse(), p = r.path, m;
    runToken++;
    var section = "/" + (p.split("/")[1] || "");
    if (section === "/soz") section = "/library";
    if (section === "/article") section = "/magazine";
    $$("[data-nav]").forEach(function (a) { if (a.getAttribute("href") === "#" + section) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    $("#mobileMenu").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false");
    if (p === "/" || p === "") viewHome();
    else if (p === "/ask") viewAsk(r.params);
    else if ((m = p.match(/^\/soz\/(\d+)$/))) viewRead(+m[1], r.params);
    else if (p === "/library") viewLibrary(r.params);
    else if (p === "/hikmet") viewDaily();
    else if (p === "/journal") viewJournal(r.params);
    else if (p === "/magazine") viewMagazine();
    else if ((m = p.match(/^\/article\/([\w-]+)$/))) viewArticle(m[1]);
    else if (p === "/projects") viewProjects();
    else viewNotFound();
    var w = m && p.indexOf("/soz/") === 0 ? word(+m[1]) : null;
    document.title = (w ? w.title : TITLES[p] || "Абайтану") + " · Абайтану";
    if (!r.params.hl) window.scrollTo(0, 0);
    if (document.body.classList.contains("booted")) app.focus({ preventScroll: true });
  }

  /* ---------- Іске қосу ---------- */
  function playIntro() {
    document.body.classList.remove("entered");
    if (parse().path !== "/") { history.replaceState(null, "", "#/"); route(); }
    window.scrollTo(0, 0);
    window.AbaiIntro.play({
      getTarget: function () {
        var el = $("#heroPortrait");
        if (el) { var b = el.getBoundingClientRect(); if (b.width > 10) return { x: b.left, y: b.top, w: b.width, h: b.height }; }
        var h = Math.min(window.innerHeight * 0.6, 520), w = h * 480 / 608;
        return { x: (window.innerWidth - w) / 2, y: window.innerHeight * 0.12, w: w, h: h };
      },
      onDone: function () { document.body.classList.add("entered"); try { sessionStorage.setItem("abai.intro", "1"); } catch (e) {} }
    });
  }

  $("#menuBtn").onclick = function () { var o = $("#mobileMenu").classList.toggle("open"); this.setAttribute("aria-expanded", o); };
  $("#replayIntro").onclick = function () { if (reduceMotion) { toast("Жүйеде қозғалысты азайту қосулы, сондықтан кіріспе өткізіліп жіберіледі."); return; } playIntro(); };
  window.addEventListener("hashchange", route);
  var visibleDailyDay = dailyDay(new Date());
  function dailyTick() {
    var now = new Date(), day = dailyDay(now);
    if (day !== visibleDailyDay) {
      visibleDailyDay = day;
      var d = dailyToday(now);
      if ($('#homeDailyDate') && d) { $('#homeDailyDate').textContent = 'Күннің хикметі · ' + fmtDate(now); $('#homeDailyQuote').textContent = d.text; $('#homeDailyTitle').textContent = word(d.n).title; }
      if (parse().path === '/hikmet') {
        var pref = store.get('abai.notify',{on:false,time:'08:00'});
        if ($('#nOn') && $('#nOn').checked === !!pref.on && $('#nTime').value === pref.time) viewDaily();
      }
    }
    checkDailyReminder();
  }
  setInterval(dailyTick, 15000);
  window.addEventListener('focus', dailyTick);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) dailyTick(); });
  window.addEventListener('storage', function (e) { if (e.key === 'abai.notify') dailyTick(); });


  window.AbaiIntro.preparePortrait().then(function (p) {
    portraitUrl = p.url; var img = $("#heroPortrait"); if (img) img.src = p.url;
  }, function () {});
  route();
  document.body.classList.add("booted");
  dailyTick();
  var seen = false; try { seen = sessionStorage.getItem("abai.intro") === "1"; } catch (e) {}
  if (!reduceMotion && !seen && parse().path === "/") playIntro();
  else document.body.classList.add("entered");
})();
