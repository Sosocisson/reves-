/* Carnet de rêves — fabrication du livre PDF (pdf-lib + fontkit, tout se passe sur l'appareil) */
window.makeDreamBook = async ({ dreams, fonts, accent, yearColor, opts, onProgress = () => {} }) => {
  const { PDFDocument, rgb } = window.PDFLib;
  const doc = await PDFDocument.create();
  doc.registerFontkit(window.fontkit);
  const F = {
    reg: await doc.embedFont(fonts.reg, { subset: true }),
    ital: await doc.embedFont(fonts.ital, { subset: true }),
    bold: await doc.embedFont(fonts.bold, { subset: true }),
  };
  const titleFont = fonts.italicTitles ? F.ital : F.reg;

  /* ---------- Mesures ---------- */
  const A4 = opts.format === 'A4';
  const W = A4 ? 595.28 : 419.53, H = A4 ? 841.89 : 595.28;
  const k = A4 ? 1.22 : 1, sc = fonts.scale || 1;
  const M = { top: 58 * k, bottom: 62 * k, inner: 54 * k, outer: 42 * k };
  const S = {
    body: 10.4 * k * sc, lead: 10.4 * k * sc * 1.55,
    dtitle: 13.2 * k * sc, day: 10.2 * k * sc, tag: 7.8 * k,
    month: 30 * k * sc, head: 7.4 * k, folio: 8.5 * k,
  };

  /* ---------- Couleurs ---------- */
  const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const mix = (a, b, t) => a.map((v, i) => v * (1 - t) + b[i] * t);
  const C = c => rgb(c[0], c[1], c[2]);
  const PAPER = opts.paper === 'white' ? [1, 1, 1] : [1, .982, .948];
  const INK = [.15, .135, .23], MUTED = [.5, .47, .56], ACC = hex(accent);
  const NIGHT = [.106, .094, .22], CREAM = [1, .945, .84];

  /* ---------- Texte : ne garder que les caractères présents dans la police ---------- */
  const clean = (s, font) => {
    const fk = font.embedder && font.embedder.font;
    let out = '';
    for (const ch of String(s).normalize('NFC').replace(/\t/g, '    ').replace(/[\u200B-\u200D\uFE0F]/g, '')) {
      const cp = ch.codePointAt(0);
      if (ch === '\n') { out += ch; continue; }
      if (fk && fk.hasGlyphForCodePoint) { if (fk.hasGlyphForCodePoint(cp)) out += ch; else if (cp < 0x2000 && /\s/.test(ch)) out += ' '; }
      else if (cp < 0x2100) out += ch;
    }
    return out.replace(/[ \u00A0]{2,}/g, ' ').replace(/ +([.,])/g, '$1').replace(/ +\n/g, '\n');
  };
  const width = (s, font, size) => font.widthOfTextAtSize(s, size);

  /* ---------- Pages ---------- */
  const pages = [];
  const recto = n => n % 2 === 1; // page de droite
  function addPage(kind, head) {
    const p = doc.addPage([W, H]);
    const num = doc.getPageCount();
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C(PAPER) });
    const info = { p, kind, num, head };
    pages.push(info);
    return info;
  }
  const marg = num => recto(num) ? { l: M.inner, r: W - M.outer } : { l: M.outer, r: W - M.inner };

  /* ---------- Préparation des données ---------- */
  const sorted = [...dreams].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  const years = new Map();
  for (const d of sorted) {
    const y = d.date.slice(0, 4), m = +d.date.slice(5, 7) - 1;
    if (!years.has(y)) years.set(y, new Map());
    const ym = years.get(y); if (!ym.has(m)) ym.set(m, new Map());
    const md = ym.get(m); if (!md.has(d.date)) md.set(d.date, []);
    md.get(d.date).push(d);
  }
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const WD = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const yearList = [...years.keys()];
  const span = yearList.length ? (yearList[0] === yearList[yearList.length - 1] ? yearList[0] : `${yearList[0]} – ${yearList[yearList.length - 1]}`) : '';
  const totalMonths = [...years.values()].reduce((n, m) => n + m.size, 0) || 1;

  /* ---------- Petits dessins ---------- */
  const star = (p, x, y, r, color, opacity = 1) => {
    const s = r * .26;
    p.drawSvgPath(`M 0 ${-r} L ${s} ${-s} L ${r} 0 L ${s} ${s} L 0 ${r} L ${-s} ${s} L ${-r} 0 L ${-s} ${-s} Z`, { x, y, color: C(color), opacity, borderWidth: 0 });
  };
  const moon = (p, x, y, r, color, bg) => {
    p.drawCircle({ x, y, size: r, color: C(color) });
    p.drawCircle({ x: x + r * .42, y: y + r * .22, size: r * .88, color: C(bg) });
  };
  const centered = (p, text, y, font, size, color, opacity = 1) => {
    const t = clean(text, font); p.drawText(t, { x: (W - width(t, font, size)) / 2, y, size, font, color: C(color), opacity });
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ========== 1. Couverture ========== */
  {
    const { p } = addPage('cover');
    for (let i = 0; i < 40; i++) p.drawRectangle({ x: 0, y: H * i / 40, width: W, height: H / 40 + 1, color: C(mix([.17, .145, .41], NIGHT, i / 40)) });
    for (let i = 0; i < 70; i++) p.drawCircle({ x: rnd() * W, y: rnd() * H, size: (rnd() * .9 + .3) * k, color: C([.92, .9, 1]), opacity: .35 + rnd() * .5 });
    const mx = W / 2, my = H * .6, mr = W * .17;
    p.drawCircle({ x: mx, y: my, size: mr * 1.5, color: C([.55, .48, 1]), opacity: .08 });
    p.drawCircle({ x: mx, y: my, size: mr * 1.22, color: C([.55, .48, 1]), opacity: .1 });
    moon(p, mx - mr * .15, my, mr, CREAM, mix([.17, .145, .41], NIGHT, .4));
    star(p, mx + mr * 1.1, my + mr * .7, 9 * k, CREAM); star(p, mx + mr * 1.35, my - mr * .1, 5 * k, CREAM);
    p.drawRectangle({ x: 18 * k, y: 18 * k, width: W - 36 * k, height: H - 36 * k, borderColor: C(CREAM), borderWidth: .6, borderOpacity: .35, opacity: 0 });
    const tsz = Math.min(30 * k * sc, (W - 80 * k) / Math.max(1, width(clean(opts.title, F.bold), F.bold, 1)));
    centered(p, opts.title, H * .3, F.bold, tsz, CREAM);
    if (span) centered(p, span, H * .3 - 30 * k * sc, titleFont, 15 * k * sc, mix(ACC, CREAM, .55));
    if (opts.author) centered(p, opts.author, 46 * k, F.reg, 11 * k * sc, CREAM, .8);
  }
  /* ========== 2. Page de garde ========== */
  {
    const { p } = addPage('blank');
    moon(p, W / 2 - 3 * k, H * .62, 12 * k, ACC, PAPER);
    centered(p, 'Ce que la nuit raconte,', H * .54, titleFont, 13 * k * sc, INK);
    centered(p, 'le jour le garde.', H * .54 - 19 * k * sc, titleFont, 13 * k * sc, INK);
    centered(p, 'Ce carnet appartient à', H * .2, F.reg, 9 * k * sc, MUTED);
    if (opts.author) centered(p, opts.author, H * .2 - 20 * k * sc, titleFont, 14 * k * sc, INK);
    else p.drawLine({ start: { x: W * .3, y: H * .2 - 22 * k }, end: { x: W * .7, y: H * .2 - 22 * k }, thickness: .5, color: C(MUTED), dashArray: [1.5, 2.5] });
  }
  /* ========== 3. Sommaire (pages réservées, remplies à la fin) ========== */
  const toc = [];
  const tocLine = 17 * k * sc, tocFirst = H - M.top - 60 * k;
  const tocEntries = yearList.length + totalMonths;
  const perFirst = Math.floor((tocFirst - M.bottom) / tocLine), perNext = Math.floor((H - M.top - M.bottom) / tocLine);
  const tocPages = tocEntries <= perFirst ? 1 : 1 + Math.ceil((tocEntries - perFirst) / perNext);
  const tocInfos = []; for (let i = 0; i < tocPages; i++) tocInfos.push(addPage('toc'));

  /* ========== 4. Contenu ========== */
  let cur, y, L, R;
  const newPage = (kind, head) => { cur = addPage(kind, head); const m = marg(cur.num); L = m.l; R = m.r; y = H - M.top; return cur; };
  const ensure = (need, head) => { if (y - need < M.bottom) { newPage('content', head); } };
  const ensureRecto = () => { if (!recto(doc.getPageCount() + 1)) addPage('blank'); };

  // Paragraphe justifié
  function paragraph(text, font, size, lead, color, head, opt = {}) {
    const maxW = R - L - (opt.indent || 0);
    const sp = width(' ', font, size);
    for (const para of clean(text, font).split('\n')) {
      const words = para.split(/ +/).filter(Boolean);
      if (!words.length) { y -= lead * .6; continue; }
      // découpe les mots trop longs
      const ws = [];
      for (const w of words) {
        if (width(w, font, size) <= maxW) { ws.push(w); continue; }
        let part = '';
        for (const ch of w) { if (width(part + ch, font, size) > maxW) { ws.push(part); part = ''; } part += ch; }
        if (part) ws.push(part);
      }
      let line = [], lw = 0;
      const flush = last => {
        ensure(lead, head);
        y -= lead;
        const x0 = L + (opt.indent || 0);
        const total = line.reduce((s, w) => s + width(w, font, size), 0);
        let gap = sp;
        if (!last && line.length > 1 && opt.justify !== false) gap = Math.min((maxW - total) / (line.length - 1), sp * 3);
        if (opt.center) { const tw = total + sp * (line.length - 1); cur.p.drawText(line.join(' '), { x: (W - tw) / 2, y, size, font, color: C(color) }); return; }
        if (gap === sp) { cur.p.drawText(line.join(' '), { x: x0, y, size, font, color: C(color) }); return; }
        let x = x0;
        for (const w of line) { cur.p.drawText(w, { x, y, size, font, color: C(color) }); x += width(w, font, size) + gap; }
      };
      for (const w of ws) {
        const ww = width(w, font, size);
        if (line.length && lw + sp + ww > maxW) { flush(false); line = []; lw = 0; }
        lw += (line.length ? sp : 0) + ww; line.push(w);
      }
      if (line.length) flush(true);
    }
  }

  let done = 0;
  for (const [yr, months] of years) {
    // Intercalaire de l'année (toujours sur une page de droite)
    ensureRecto();
    const yi = addPage('divider');
    const yc = hex(yearColor(+yr));
    const p = yi.p;
    p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: C(mix(PAPER, yc, .1)) });
    p.drawRectangle({ x: W - 26 * k, y: H * .55, width: 26 * k, height: 110 * k, color: C(yc) });
    const tabT = clean(yr, F.bold), tabS = 11 * k;
    p.drawText(tabT, { x: W - 9 * k, y: H * .55 + (110 * k - width(tabT, F.bold, tabS)) / 2, size: tabS, font: F.bold, color: C([1, 1, 1]), rotate: { type: 'degrees', angle: 90 } });
    centered(p, yr, H * .5, F.bold, 84 * k, yc);
    const nD = [...months.values()].reduce((n, m) => n + [...m.values()].reduce((a, l) => a + l.length, 0), 0);
    const nN = [...months.values()].reduce((n, m) => n + m.size, 0);
    centered(p, `${nD} rêve${nD > 1 ? 's' : ''} · ${nN} nuit${nN > 1 ? 's' : ''}`, H * .5 - 32 * k, titleFont, 13 * k * sc, MUTED);
    star(p, W / 2, H * .5 + 100 * k, 7 * k, yc);
    toc.push({ level: 0, label: yr, num: yi.num });

    for (const [m, days] of months) {
      const head = `${MONTHS[m]} ${yr}`.toUpperCase();
      newPage('monthstart', head);
      toc.push({ level: 1, label: cap(MONTHS[m]), num: cur.num, count: [...days.values()].reduce((a, l) => a + l.length, 0) });
      // En-tête du mois
      y -= 26 * k;
      cur.p.drawText(clean(cap(MONTHS[m]), F.bold), { x: L, y, size: S.month, font: F.bold, color: C(INK) });
      const mw = width(clean(cap(MONTHS[m]), F.bold), F.bold, S.month);
      cur.p.drawText(yr, { x: L + mw + 8 * k, y, size: S.month * .55, font: titleFont, color: C(MUTED) });
      y -= 14 * k;
      cur.p.drawLine({ start: { x: L, y }, end: { x: L + 46 * k, y }, thickness: 1.6 * k, color: C(ACC) });
      y -= 18 * k;

      let firstDay = true;
      for (const [date, list] of days) {
        if (opts.flow === 'page' && !firstDay) newPage('content', head);
        else if (!firstDay) y -= S.lead * .9;
        firstDay = false;
        ensure(S.day * 2 + S.dtitle * 1.6 + S.lead * 3, head);
        // Titre du jour
        const d = new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
        const label = `${cap(WD[d.getDay()])} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
        y -= S.day * 1.2;
        star(cur.p, L + 4 * k, y + S.day * .32, 4.2 * k, ACC);
        cur.p.drawText(clean(label, F.bold), { x: L + 13 * k, y, size: S.day, font: F.bold, color: C(ACC) });
        y -= S.day * .7;

        list.forEach((dr, i) => {
          if (i > 0) { // séparateur entre deux rêves du même jour
            ensure(S.lead * 4.4 + S.dtitle * 1.8 + S.tag * 2, head); y -= S.lead * .9;
            for (let j = -1; j <= 1; j++) cur.p.drawCircle({ x: (L + R) / 2 + j * 7 * k, y: y + 2 * k, size: 1 * k, color: C(MUTED) });
            y -= S.lead * .2;
          }
          const title = dr.title && dr.title.trim() ? dr.title.trim() : '';
          if (title) { ensure(S.dtitle * 1.5 + S.lead * 2, head); y -= S.dtitle * .5; paragraph(title, titleFont, S.dtitle, S.dtitle * 1.3, INK, head, { justify: false }); }
          const time = new Date(dr.createdAt); const meta = [`${String(time.getHours()).padStart(2, '0')}h${String(time.getMinutes()).padStart(2, '0')}`, ...(dr.tags || [])].join('  ·  ');
          ensure(S.tag * 2 + S.lead, head);
          y -= S.tag * 1.9;
          cur.p.drawText(clean(meta, F.reg), { x: L, y, size: S.tag, font: F.reg, color: C(MUTED) });
          y -= S.tag * .3;
          paragraph(dr.text, F.reg, S.body, S.lead, INK, head);
        });
      }
      done++; onProgress(done / totalMonths);
      if (done % 4 === 0) await new Promise(r => setTimeout(r, 0));
    }
  }

  /* ========== 5. Sommaire ========== */
  {
    let ti = 0, tp = tocInfos[0], m = marg(tp.num);
    let ty = tocFirst;
    tp.p.drawText(clean('Sommaire', F.bold), { x: m.l, y: H - M.top - 26 * k, size: 24 * k * sc, font: F.bold, color: C(INK) });
    tp.p.drawLine({ start: { x: m.l, y: H - M.top - 40 * k }, end: { x: m.l + 46 * k, y: H - M.top - 40 * k }, thickness: 1.6 * k, color: C(ACC) });
    for (const e of toc) {
      if (ty - tocLine < M.bottom) { ti++; tp = tocInfos[ti]; if (!tp) break; m = marg(tp.num); ty = H - M.top; }
      ty -= tocLine;
      const font = e.level === 0 ? F.bold : F.reg, size = (e.level === 0 ? 12.5 : 10.5) * k * sc;
      const x = m.l + (e.level ? 14 * k : 0);
      if (e.level === 0 && ty < tocFirst - tocLine) ty -= tocLine * .35;
      const lab = clean(e.label, font);
      tp.p.drawText(lab, { x, y: ty, size, font, color: C(e.level === 0 ? hex(yearColor(+e.label)) : INK) });
      let lx = x + width(lab, font, size) + 6 * k;
      if (e.count) { const c = `(${e.count})`; tp.p.drawText(c, { x: lx, y: ty, size: size * .78, font: F.reg, color: C(MUTED) }); lx += width(c, F.reg, size * .78) + 6 * k; }
      const num = String(e.num), nw = width(num, F.reg, size);
      tp.p.drawLine({ start: { x: lx, y: ty + 2 }, end: { x: m.r - nw - 6 * k, y: ty + 2 }, thickness: .6, color: C(MUTED), dashArray: [.8, 3] });
      tp.p.drawText(num, { x: m.r - nw, y: ty, size, font: F.reg, color: C(INK) });
    }
  }

  /* ========== 6. Folios et titres courants ========== */
  for (const pg of pages) {
    if (pg.kind === 'cover' || pg.kind === 'blank' || pg.kind === 'divider') continue;
    const m = marg(pg.num), n = String(pg.num), nw = width(n, F.reg, S.folio);
    pg.p.drawText(n, { x: recto(pg.num) ? m.r - nw : m.l, y: M.bottom * .45, size: S.folio, font: F.reg, color: C(MUTED) });
    if (pg.kind === 'content' && pg.head) {
      const h = clean(pg.head, F.reg), hw = width(h, F.reg, S.head) + h.length * 1.2 * k;
      let x = recto(pg.num) ? m.r - hw : m.l;
      for (const ch of h) { pg.p.drawText(ch, { x, y: H - M.top * .55, size: S.head, font: F.reg, color: C(MUTED) }); x += width(ch, F.reg, S.head) + 1.2 * k; }
    }
  }

  doc.setTitle(opts.title); doc.setCreator('Carnet de rêves'); doc.setProducer('Carnet de rêves');
  doc.setLanguage('fr-FR'); if (opts.author) doc.setAuthor(opts.author);
  return await doc.save();
};
