/* Alimun: drawing a certificate of completion on a canvas (owner, 24 Dec 2026: the first design was too plain).
   Used by the public page (app/certificate.html) and by the dashboards' certificate cards (js/app/certificates.js),
   which load this file only when there is a certificate to show.
   The design: a forest panel with the course language and the level in lime, the Alimun mark behind it, the logo and
   the certificate number; on bone, the heading with a lime marker, the learner's name, the facts, a gold seal with the
   mark, and a QR code that opens the check page. Fonts: Coolvetica Condensed and Satoshi. Colours: the logo's forest
   and gold, lime, bone, ink.
   AlimunCertDraw.draw(canvas, cert, { scale, mark }) -> Promise; cert = { code, learner_name, language, level,
   classes_attended, teacher_name, issued_at, revoked, sample }; mark = 'preview' writes PREVIEW across it.
   AlimunCertDraw.pdf(canvas) -> Promise of a one-page A4 landscape PDF (Blob). */
(function () {
  'use strict';
  var W = 2000, H = 1414;
  var INK = '#080808', LIME = '#ceff65', BONE = '#f0efe9', FOREST = '#1a443c', GOLD = '#d5af33', MUTED = 'rgba(8,8,8,.62)', LINE = 'rgba(8,8,8,.16)';
  var DISPLAY = '"Coolvetica Condensed", Satoshi, sans-serif', BODY = 'Satoshi, system-ui, sans-serif';
  /* The Alimun mark (viewBox 290 360 445 445), as in the loader */
  var MARK = 'M511.61,422.8c7.52-6.66,14.43-12.94,21.51-19.03,39.31-33.83,106.66-27.64,140.27,16.17,14.4,18.78,21.44,39.83,21.45,63.41.02,68.76.14,137.52.18,206.28,0,10.53-7.15,16.92-18.75,18.45-19.69,2.58-34.39-7.28-48.55-18.57-4.48-3.57-7.41-7.75-15.6-13.9-.71-.53-2.27-1.67-4.02-1.37-2.91.5-4.44,4.62-5.04,6.3-3.83,10.72-2.66,34.16-2.52,39.03.13,4.43.82,28.52-13.85,45.33-1.01,1.15-17.78,19.78-40.19,16.39-2.85-.43-13.79-2.49-21.95-11.42-5.45-5.96-8.82-13.82-9.4-22.82-.21-3.17-.03-6.37-1.29-9.8-.42,1.75-1.02,3.49-1.24,5.26-2.46,19.75-13.92,34.17-30.6,38.4-19.11,4.84-37.78-9.63-46.25-20.07-11.88-14.64-13.39-32.61-14-40.02-1.92-22.95,3.77-42.27-3.13-45.38-1.58-.71-3.3-.33-4.43.06-.95.79-2.33,1.94-3.99,3.32-17.56,14.46-27.1,20.26-34.43,25.12-8.37,5.55-18.26,5.32-27.89,3.79-11.98-1.9-17.17-8.02-17.24-20.62-.16-28.31-.11-56.63-.07-84.94.05-42.15-.22-84.31.36-126.46.49-35.59,29.27-73.93,62.39-86.42,41.32-15.59,88.94-3.66,115.38,30.44,1.15,1.49,2.58,2.76,2.89,3.09ZM513.63,706.58c.86-13.48,4.79-25.89,11.7-37.43,10.56-17.61,26.74-27.53,45.89-33.24,28.41-8.47,56.17-8.14,82.85,6.35,4.6,2.5,5.87,1.5,5.85-4.72-.1-51.72-.14-103.45-.4-155.17-.19-37.68-32.62-70.18-72.91-64.61-27.84,3.85-52.86,27.48-55.15,55.5-1.25,15.23-.67,30.61-.74,45.93-.19,38.1-.24,76.2-.43,114.3-.05,9.75-6.62,17.5-15.2,18.39-9.79,1.02-17.73-4.86-19.73-15.05-.69-3.5-.55-7.19-.56-10.79-.15-49.17.23-98.34-.57-147.5-.39-24.21-12.5-42.52-33.93-54-21.42-11.48-43.06-9.53-63.33,2.35-21.66,12.7-31.27,33.11-31.3,57.8-.03,30,.84,60,.91,90,.05,20.21-.62,40.41-.89,60.62-.03,2.4.43,4.8.71,7.65,8.18-3.19,15.28-6.63,22.76-8.76,23.5-6.68,46.7-4.34,69.68,3.11,25.86,8.38,42.75,25.36,50.28,51.5,1.69,5.87,3.01,11.85,4.5,17.78Z';
  var EYES = [[453, 605], [574, 605]];
  var logos = {}, ready = null, qrLib = null;

  function longDate(at) { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(at)); }

  function loadLogo(key, recolor) {
    return fetch('/images/Alimun-Source-File-fixes.svg').then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (svg) {
      /* The file has no size of its own, which some browsers need before they draw it on a canvas */
      svg = svg.replace(/<svg /, '<svg width="1530" height="400" ');
      if (recolor) svg = svg.replace(/#1a443c/gi, recolor);
      return new Promise(function (res) {
        var img = new Image();
        img.onload = function () { logos[key] = img; res(); };
        img.onerror = function () { res(); };
        img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      });
    }).catch(function () {});
  }
  function loadQr() {
    if (window.qrcode) return Promise.resolve();
    if (!qrLib) qrLib = new Promise(function (res) {
      var s = document.createElement('script');
      s.src = '/js/qrcode-generator.js'; s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    });
    return qrLib;
  }
  function assets() {
    if (!ready) {
      var fonts = document.fonts && document.fonts.load
        ? Promise.all([document.fonts.load('100px "Coolvetica Condensed"'), document.fonts.load('500 30px Satoshi'), document.fonts.load('700 30px Satoshi')]).catch(function () {})
        : Promise.resolve();
      ready = Promise.all([fonts, loadLogo('bone', BONE), loadQr()]);
    }
    return ready;
  }

  function paint(canvas, c, o) {
    var scale = (o && o.scale) || 1, ctx = canvas.getContext('2d');
    if (canvas.width !== Math.round(W * scale)) { canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    var text = function (s, x, y, font, color, align) { ctx.font = font; ctx.fillStyle = color || INK; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y); };
    var fit = function (s, weight, family, size, maxW, min) { do { ctx.font = weight + size + 'px ' + family; if (ctx.measureText(s).width <= maxW) break; size -= 4; } while (size > min); return size; };
    var wrap = function (s, font, maxW) {
      ctx.font = font;
      var words = String(s).split(/\s+/).filter(Boolean), lines = [], cur = '';
      words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
      if (cur) lines.push(cur);
      return lines;
    };
    var rounded = function (x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
    var mark = function (x, y, size, body, eyes) {
      ctx.save(); ctx.translate(x, y); ctx.scale(size / 445, size / 445); ctx.translate(-290, -360);
      ctx.fillStyle = body; ctx.fill(new Path2D(MARK));
      if (eyes) { ctx.fillStyle = eyes; EYES.forEach(function (e) { ctx.beginPath(); ctx.arc(e[0], e[1], 19, 0, 7); ctx.fill(); }); }
      ctx.restore();
    };

    /* Paper */
    ctx.fillStyle = BONE; ctx.fillRect(0, 0, W, H);

    /* Forest panel with the mark behind */
    var PW = 690, PX = 96;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, PW, H); ctx.clip();
    ctx.fillStyle = FOREST; ctx.fillRect(0, 0, PW, H);
    mark(190, 640, 980, 'rgba(240,239,233,.055)');
    ctx.restore();
    if (logos.bone) ctx.drawImage(logos.bone, PX - 14, 92, 330, 86);
    var lang = String(c.language || '');
    text(lang, PX, 560, fit(lang, '', DISPLAY, 132, PW - PX * 2, 60) + 'px ' + DISPLAY, BONE);
    var lv = String(c.level || '');
    text(lv, PX - 10, 990, '540px ' + DISPLAY, LIME);
    var la = wrap('Level of the Common European Framework of Reference for Languages, assessed by Alimun', '500 27px ' + BODY, PW - PX * 2);
    la.forEach(function (l, i) { text(l, PX, 1070 + i * 38, '500 27px ' + BODY, 'rgba(240,239,233,.82)'); });
    text('Certificate number', PX, 1262, '500 24px ' + BODY, 'rgba(240,239,233,.7)');
    text(String(c.code || ''), PX, 1306, '700 34px ' + BODY, LIME);

    /* Right side */
    var L = 800, R = W - 110, tw = R - L;
    /* Seal: gold, with the mark and the words around it */
    var sx = R - 112, sy = 222, sr = 118;
    ctx.fillStyle = GOLD; ctx.beginPath();
    for (var i = 0; i < 72; i++) { var a = i * Math.PI / 36, r = i % 2 ? sr : sr - 8; ctx.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a)); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = FOREST; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, sr - 20, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx, sy, sr - 52, 0, 7); ctx.stroke();
    var ring = 'ALIMUN  ·  CERTIFICATE OF COMPLETION  ·  ';
    ctx.font = '700 15px ' + BODY; ctx.fillStyle = FOREST; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var k = 0; k < ring.length; k++) {
      var ang = -Math.PI / 2 + k * 2 * Math.PI / ring.length;
      ctx.save(); ctx.translate(sx + (sr - 36) * Math.cos(ang), sy + (sr - 36) * Math.sin(ang)); ctx.rotate(ang + Math.PI / 2); ctx.fillText(ring.charAt(k), 0, 0); ctx.restore();
    }
    mark(sx - 44, sy - 46, 90, FOREST, BONE);

    /* Heading with the lime marker */
    text('Certificate', L, 300, '176px ' + DISPLAY, INK);
    ctx.font = '176px ' + DISPLAY;
    var ofW = ctx.measureText('of ').width, coW = ctx.measureText('completion').width;
    ctx.fillStyle = LIME; rounded(L + ofW - 16, 338, coW + 32, 140, 22); ctx.fill();
    text('of completion', L, 456, '176px ' + DISPLAY, INK);

    /* Who and what */
    text('This certifies that', L, 606, '500 34px ' + BODY, MUTED);
    var name = String(c.learner_name || ''), ns = fit(name, '', DISPLAY, 190, tw, 70);
    text(name, L, 606 + 44 + ns * 0.82, ns + 'px ' + DISPLAY, FOREST);
    var ny = 606 + 44 + ns * 0.82;
    ctx.fillStyle = GOLD; rounded(L, ny + 36, 150, 8, 4); ctx.fill();
    var sentence = 'has completed the Alimun ' + lang + ' course at level ' + lv + ', with live online classes.';
    wrap(sentence, '500 38px ' + BODY, tw - 60).slice(0, 2).forEach(function (l, j) { text(l, L, ny + 122 + j * 54, '500 38px ' + BODY, INK); });

    /* Facts and the check */
    var fy = 1080, qs = 210, qx = R - qs, qy = fy + 44;
    ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, fy); ctx.lineTo(R, fy); ctx.stroke();
    var facts = [['Issued', c.issued_at ? longDate(c.issued_at) : '']];
    if (c.classes_attended > 0) facts.push(['Live classes attended', String(c.classes_attended)]);
    if (c.teacher_name) facts.push(['Teacher', String(c.teacher_name)]);
    var fw = (qx - 50 - L) / facts.length;
    facts.forEach(function (f, j) {
      var x = L + j * fw;
      text(f[0], x, fy + 66, '500 25px ' + BODY, MUTED);
      text(f[1], x, fy + 112, '700 ' + fit(f[1], '700 ', BODY, 34, fw - 24, 22) + 'px ' + BODY, INK);
    });
    text('Check this certificate: scan the code or open', L, fy + 184, '500 25px ' + BODY, MUTED);
    text('alimun.com/certificate/' + String(c.code || ''), L, fy + 224, '700 30px ' + BODY, FOREST);
    ctx.fillStyle = '#fff'; rounded(qx, qy, qs, qs, 20); ctx.fill();
    if (window.qrcode && c.code) {
      try {
        var q = window.qrcode(0, 'M'); q.addData('https://alimun.com/certificate/' + c.code); q.make();
        var n = q.getModuleCount(), cell = (qs - 36) / n;
        ctx.fillStyle = FOREST;
        for (var yy = 0; yy < n; yy++) for (var xx = 0; xx < n; xx++) if (q.isDark(yy, xx)) ctx.fillRect(qx + 18 + xx * cell, qy + 18 + yy * cell, cell + 0.4, cell + 0.4);
      } catch (e) { /* no code: the address is printed beside it */ }
    }
    text('A certificate of completion from Alimun. It is not an official language exam certificate.', L, 1362, '500 22px ' + BODY, MUTED);

    var word = c.revoked ? 'WITHDRAWN' : c.sample ? 'SAMPLE' : (o && o.mark === 'preview') ? 'PREVIEW' : '';
    if (word) {
      ctx.save(); ctx.translate(L + tw / 2, 760); ctx.rotate(-0.3);
      text(word, 0, 110, '330px ' + DISPLAY, 'rgba(8,8,8,.07)', 'center');
      ctx.restore();
    }
  }

  function draw(canvas, cert, o) {
    paint(canvas, cert, o);
    return assets().then(function () { paint(canvas, cert, o); });
  }

  /* One A4 landscape page holding the drawing as a JPEG */
  function pdf(canvas) {
    return new Promise(function (res) { canvas.toBlob(res, 'image/jpeg', 0.95); }).then(function (b) { return b.arrayBuffer(); }).then(function (buf) {
      var jpg = new Uint8Array(buf), enc = new TextEncoder(), parts = [], offsets = [], pos = 0;
      var push = function (d) { var x = typeof d === 'string' ? enc.encode(d) : d; parts.push(x); pos += x.length; };
      var obj = function (n, body) { offsets[n] = pos; push(n + ' 0 obj\n'); body(); push('\nendobj\n'); };
      var content = 'q 841.89 0 0 595.28 0 0 cm /Im0 Do Q';
      push('%PDF-1.4\n');
      obj(1, function () { push('<< /Type /Catalog /Pages 2 0 R >>'); });
      obj(2, function () { push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'); });
      obj(3, function () { push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>'); });
      obj(4, function () { push('<< /Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + canvas.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n'); push(jpg); push('\nendstream'); });
      obj(5, function () { push('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'); });
      var xref = pos;
      push('xref\n0 6\n0000000000 65535 f \n');
      for (var n = 1; n <= 5; n++) push(('0000000000' + offsets[n]).slice(-10) + ' 00000 n \n');
      push('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
      return new Blob(parts, { type: 'application/pdf' });
    });
  }

  window.AlimunCertDraw = { draw: draw, pdf: pdf, longDate: longDate, W: W, H: H };
})();
