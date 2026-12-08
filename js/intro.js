/* Кіріспе: Абай сөздерінен құралған қос спираль → бөлшектер → портрет. */
(function () {
  var PAL = { night: [11, 18, 38], gold: [217, 194, 154], ivory: [242, 236, 226] };
  var portraitReady = null;

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* Портретті палитраға келтіру (duotone) + шеттерін жұмсарту; бөлшек нысандарын іріктеу */
  function preparePortrait() {
    if (portraitReady) return portraitReady;
    portraitReady = new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        var x = c.getContext("2d");
        x.drawImage(img, 0, 0);
        var d = x.getImageData(0, 0, w, h), px = d.data;
        var lum = new Float32Array(w * h);
        for (var i = 0, j = 0; i < px.length; i += 4, j++) {
          var l = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
          l = clamp((l - 0.12) / 0.8, 0, 1);
          l = Math.pow(l, 1.15);
          var yy = Math.floor(j / w), xx = j % w;
          var dx = (xx / w - 0.48) / 0.5, dy = (yy / h - 0.48) / 0.5;
          var mask = 1 - smooth(0.5, 0.97, Math.sqrt(dx * dx + dy * dy));
          lum[j] = l;
          var r, g, b;
          if (l < 0.55) { var t = l / 0.55; r = lerp(PAL.night[0], PAL.gold[0], t); g = lerp(PAL.night[1], PAL.gold[1], t); b = lerp(PAL.night[2], PAL.gold[2], t); }
          else { var t2 = (l - 0.55) / 0.45; r = lerp(PAL.gold[0], PAL.ivory[0], t2); g = lerp(PAL.gold[1], PAL.ivory[1], t2); b = lerp(PAL.gold[2], PAL.ivory[2], t2); }
          px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255 * mask;
          lum[j] = l * mask;
        }
        x.putImageData(d, 0, 0);
        var pts = [];
        var step = 5;
        for (var y2 = 0; y2 < h; y2 += step) {
          for (var x2 = 0; x2 < w; x2 += step) {
            var v = lum[y2 * w + x2];
            if (v > 0.08 && Math.random() < v * 0.95) pts.push({ u: (x2 + Math.random() * step) / w, v: (y2 + Math.random() * step) / h, l: v });
          }
        }
        var url;
        try { url = c.toDataURL("image/png"); } catch (e) { url = window.ABAI_PORTRAIT; }
        resolve({ canvas: c, url: url, points: pts, w: w, h: h });
      };
      img.onerror = reject;
      img.src = window.ABAI_PORTRAIT;
    });
    return portraitReady;
  }

  function play(opts) {
    var root = document.getElementById("intro");
    var canvas = root.querySelector("canvas");
    var titleEl = root.querySelector(".intro-title");
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, raf = 0, finished = false, start = 0;
    var mobile = window.innerWidth < 720;
    var lines = window.ABAI_INTRO_LINES;

    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    var sprites = [], items = [];
    function buildSprites() {
    sprites = lines.map(function (ln, i) {
      var label = ln.text + "  · " + ln.n;
      var c = document.createElement("canvas");
      var g = c.getContext("2d");
      var fs = 40;
      g.font = "500 " + fs + "px 'Cormorant Garamond', serif";
      var tw = Math.ceil(g.measureText(label).width) + 8;
      c.width = tw; c.height = fs * 1.4;
      g.font = "500 " + fs + "px 'Cormorant Garamond', serif";
      g.fillStyle = i % 2 ? "rgb(242,236,226)" : "rgb(217,194,154)";
      g.textBaseline = "middle";
      g.fillText(label, 4, c.height / 2);
      return { c: c, w: tw, h: c.height };
    });
    var count = mobile ? 22 : 32;
    for (var i = 0; i < count; i++) {
      items.push({ s: sprites[i % sprites.length], strand: i % 2, z: NEAR + (i / count) * (FAR - NEAR), off: Math.random() * 0.4 });
    }
    }

    var FAR = 2600, NEAR = 90, R = 240;

    var T_TUNNEL = 4200, T_CONV = 2400, T_REVEAL = 1400, T_TITLE = 1500;
    var T1 = T_TUNNEL, T2 = T1 + T_CONV, T3 = T2 + T_REVEAL, T4 = T3 + T_TITLE;
    var particles = null, portrait = null, rect = null, travelled = 0, lastNow = 0, wordAlpha = 1;

    preparePortrait().then(function (p) { portrait = p; });

    function project(z, strand, t) {
      var f = Math.min(W, H) * 0.95;
      var sc = f / z;
      var a = z * 0.0042 + strand * Math.PI + t * 0.00022;
      return { x: W / 2 + Math.cos(a) * R * sc * (mobile ? 0.8 : 1.15), y: H / 2 + Math.sin(a) * R * sc * 0.7, sc: sc };
    }

    function buildParticles(t) {
      rect = opts.getTarget();
      var pts = portrait.points;
      var limit = mobile ? 1500 : 2800;
      var stride = Math.max(1, Math.floor(pts.length / limit));
      var sources = [];
      items.forEach(function (it) {
        var p = project(it.z, it.strand, t);
        var a = alphaFor(it.z);
        if (a > 0.15 && p.x > -100 && p.x < W + 100 && p.y > -100 && p.y < H + 100) sources.push({ x: p.x, y: p.y, w: it.s.w * Math.min(p.sc * 0.42, 1.4) });
      });
      if (!sources.length) sources.push({ x: W / 2, y: H / 2, w: 200 });
      particles = [];
      for (var k = 0; k < pts.length; k += stride) {
        var pt = pts[k], src = sources[(Math.random() * sources.length) | 0];
        var sx = src.x + (Math.random() - 0.5) * src.w, sy = src.y + (Math.random() - 0.5) * 14;
        var ex = rect.x + pt.u * rect.w, ey = rect.y + pt.v * rect.h;
        var mx = (sx + ex) / 2, my = (sy + ey) / 2, dx = ex - sx, dy = ey - sy;
        var bend = (Math.random() - 0.5) * 0.9;
        particles.push({ sx: sx, sy: sy, ex: ex, ey: ey, cx: mx - dy * bend, cy: my + dx * bend, l: pt.l, d: Math.random() * 650, dur: 1300 + Math.random() * 500, gold: Math.random() < 0.6 });
      }
    }

    function alphaFor(z) { return smooth(NEAR, NEAR + 260, z) * (1 - smooth(FAR * 0.7, FAR, z)); }

    function drawHelix(t, alpha) {
      for (var s = 0; s < 2; s++) {
        for (var z = NEAR + 20; z < FAR; z += 46) {
          var p = project(z + ((travelled % 46)), s, t);
          var a = alphaFor(z) * 0.45 * alpha;
          if (a < 0.02) continue;
          ctx.fillStyle = s ? "rgba(242,236,226," + a + ")" : "rgba(217,194,154," + a + ")";
          var r = clamp(p.sc * 1.2, 0.4, 3);
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.fill();
        }
      }
      ctx.lineWidth = 0.6;
      for (var z2 = NEAR + 60; z2 < FAR; z2 += 180) {
        var zz = z2 + (travelled % 180);
        var a1 = project(zz, 0, t), b1 = project(zz, 1, t);
        var al = alphaFor(zz) * 0.16 * alpha;
        if (al < 0.02) continue;
        ctx.strokeStyle = "rgba(217,194,154," + al + ")";
        ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.stroke();
      }
    }

    function drawWords(t, alpha) {
      var sorted = items.slice().sort(function (a, b) { return b.z - a.z; });
      sorted.forEach(function (it) {
        var p = project(it.z, it.strand, t);
        var a = alphaFor(it.z) * alpha;
        if (a < 0.01) return;
        var k = clamp(p.sc * 0.42, 0.08, 1.6);
        var w = it.s.w * k, h = it.s.h * k;
        ctx.globalAlpha = a;
        ctx.drawImage(it.s.c, p.x - w / 2, p.y - h / 2, w, h);
      });
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      if (finished) return;
      if (!start) { start = now; lastNow = now; }
      var t = now - start, dt = Math.min(now - lastNow, 50); lastNow = now;
      ctx.fillStyle = "rgb(11,18,38)";
      ctx.fillRect(0, 0, W, H);

      var speed = t < T1 ? lerp(0.62, 0.2, smooth(0, T1, t)) : lerp(0.2, 0.02, smooth(T1, T2, t));
      travelled += speed * dt;
      items.forEach(function (it) { it.z -= speed * dt; if (it.z < NEAR) it.z += FAR - NEAR; });

      if (t >= T1 && !particles && portrait) buildParticles(t);
      wordAlpha = particles ? 1 - smooth(T1, T1 + 1300, t) : 1;
      if (wordAlpha > 0) { drawHelix(t, wordAlpha); drawWords(t, wordAlpha); }

      if (particles) {
        var reveal = smooth(T2 - 300, T3, t);
        if (reveal > 0) {
          ctx.globalAlpha = reveal;
          ctx.drawImage(portrait.canvas, rect.x, rect.y, rect.w, rect.h);
          ctx.globalAlpha = 1;
        }
        var pa = 1 - smooth(T2, T3, t);
        if (pa > 0) {
          var tc = t - T1;
          for (var i = 0; i < particles.length; i++) {
            var p = particles[i];
            var k = easeInOut(clamp((tc - p.d) / p.dur, 0, 1));
            var ik = 1 - k;
            var x = ik * ik * p.sx + 2 * ik * k * p.cx + k * k * p.ex;
            var y = ik * ik * p.sy + 2 * ik * k * p.cy + k * k * p.ey;
            var r = lerp(1.1, 0.5 + p.l * 1.5, k);
            ctx.fillStyle = p.gold ? "rgba(217,194,154," + (pa * (0.35 + p.l * 0.65)) + ")" : "rgba(242,236,226," + (pa * (0.3 + p.l * 0.7)) + ")";
            ctx.fillRect(x - r / 2, y - r / 2, r, r);
          }
        }
        /* Бір рет өтетін алтын жарқыл */
        var glint = smooth(T2, T2 + 700, t) * (1 - smooth(T2 + 700, T3 + 200, t));
        if (glint > 0) {
          var gx = rect.x + rect.w * lerp(-0.2, 1.2, smooth(T2, T3 + 200, t));
          var gr = ctx.createLinearGradient(gx - 80, 0, gx + 80, 0);
          gr.addColorStop(0, "rgba(217,194,154,0)"); gr.addColorStop(0.5, "rgba(217,194,154," + 0.18 * glint + ")"); gr.addColorStop(1, "rgba(217,194,154,0)");
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = gr; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
          ctx.globalCompositeOperation = "source-over";
        }
      }

      if (t > T3 && !titleEl.classList.contains("show")) titleEl.classList.add("show");
      if (t > T4) { finish(); return; }
      raf = requestAnimationFrame(frame);
    }

    function finish() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("keydown", onKey);
      root.classList.add("fade");
      opts.onDone && opts.onDone();
      setTimeout(function () { root.hidden = true; root.classList.remove("fade"); titleEl.classList.remove("show"); }, 1050);
    }
    function onKey(e) { if (e.key === "Escape") finish(); }

    root.hidden = false;
    root.querySelector(".skip").onclick = finish;
    document.addEventListener("keydown", onKey);
    root.querySelector(".skip").focus({ preventScroll: true });
    ctx.fillStyle = "rgb(11,18,38)"; ctx.fillRect(0, 0, W, H);
    var fontsReady = document.fonts && document.fonts.load ? document.fonts.load("500 40px 'Cormorant Garamond'", "ҚәғңөұүіһАа") : Promise.resolve();
    Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () { buildSprites(); raf = requestAnimationFrame(frame); }, function () { buildSprites(); raf = requestAnimationFrame(frame); });
    return { skip: finish };
  }

  window.AbaiIntro = { play: play, preparePortrait: preparePortrait };
})();
