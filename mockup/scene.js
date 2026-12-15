/*
 * Creaseless scene renderer
 * -----------------------
 * Draws an iPhone Duo-style device in a chosen pose, running one of four
 * generic example apps, either "before" (an app built with an older SDK that
 * doesn't adapt) or "after" (an app laid out the way Apple's iPhone Duo
 * guidelines describe). Returns a plain SVG string, so the same code runs in
 * a browser (mockup/index.html) and in Node (tools/render-videos.js).
 *
 * Geometry comes from Apple's published specs (support.apple.com/en-us/148588):
 *   inner display 1878 x 2670 px, outer display 1398 x 2034 px.
 * Placement of the camera, the vertical controls and the fold follows Apple's
 * Human Interface Guidelines page "Designing for iPhone Duo". Exact point
 * sizes, bar widths and the width of the folding region are NOT published;
 * the values below are our own approximations, drawn at an assumed 3x scale.
 *
 * Independent concept work. Not affiliated with or endorsed by Apple.
 */
(function (root) {
  'use strict';

  // ---------- constants (device pixels) ----------
  const PT = 3;                     // assumed pixels per point
  const OUTER = { w: 1398, h: 2034 };
  const INNER_L = { w: 2670, h: 1878 };   // open, landscape (book-style hinge is vertical)
  const INNER_P = { w: 1878, h: 2670 };   // open, rotated to portrait (hinge is horizontal)
  const RAIL = 64 * PT;             // width of the vertical control rail (approximation)
  const FOLD = 44 * PT;             // width of the folding region when partially folded (approximation)
  const FONT = "-apple-system, 'SF Pro Text', Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

  const C = {
    bg: '#FFFFFF', bg2: '#F2F2F7', sep: '#E3E3E8', text: '#111114', text2: '#6B6B73', text3: '#A1A1AA',
    glass: 'rgba(255,255,255,0.92)', glassStroke: 'rgba(0,0,0,0.08)', black: '#000000',
    region: '#0A84FF', warn: '#FF3B30', ok: '#34C759'
  };
  const ACCENT = { mail: '#007AFF', chat: '#34C759', maps: '#30B0C7', shop: '#FF9500' };

  // ---------- tiny SVG helpers ----------
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function attrs(a) {
    let s = '';
    for (const k in a) if (a[k] !== undefined && a[k] !== null && a[k] !== false) s += ` ${k}="${esc(a[k])}"`;
    return s;
  }
  const tag = (name, a, inner) => inner === undefined ? `<${name}${attrs(a)}/>` : `<${name}${attrs(a)}>${inner}</${name}>`;
  const rect = (x, y, w, h, r, fill, extra) => tag('rect', Object.assign({ x, y, width: Math.max(0, w), height: Math.max(0, h), rx: r || 0, fill }, extra || {}));
  const circle = (cx, cy, r, fill, extra) => tag('circle', Object.assign({ cx, cy, r, fill }, extra || {}));
  const line = (x1, y1, x2, y2, stroke, sw, extra) => tag('line', Object.assign({ x1, y1, x2, y2, stroke, 'stroke-width': sw }, extra || {}));
  const g = (inner, a) => tag('g', a || {}, inner);

  function fit(str, maxW, size, weight) {
    const k = weight >= 600 ? 0.6 : 0.56;
    const maxChars = Math.floor(maxW / (size * k));
    if (maxChars <= 1) return '';
    return str.length <= maxChars ? str : str.slice(0, Math.max(1, maxChars - 1)).trimEnd() + '…';
  }
  function text(x, y, str, size, fill, opts) {
    opts = opts || {};
    const weight = opts.weight || 400;
    const s = opts.maxW ? fit(str, opts.maxW, size, weight) : str;
    return tag('text', {
      x, y, 'font-family': FONT, 'font-size': size, 'font-weight': weight, fill,
      'text-anchor': opts.anchor, 'letter-spacing': opts.ls, opacity: opts.opacity
    }, esc(s));
  }
  // wrap text into lines that fit maxW; returns svg and the y after the block
  function para(x, y, str, size, fill, maxW, lh, maxLines) {
    const words = str.split(' ');
    const k = 0.53, per = Math.floor(maxW / (size * k));
    const lines = []; let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > per) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w;
    }
    if (cur.trim()) lines.push(cur.trim());
    const shown = maxLines ? lines.slice(0, maxLines) : lines;
    let out = '';
    shown.forEach((l, i) => { out += text(x, y + i * lh, l, size, fill); });
    return { svg: out, y: y + shown.length * lh };
  }

  // ---------- icons (24-unit stroke glyphs, our own drawings) ----------
  const ICON = {
    compose: 'M4 20h4l10-10-4-4L4 16z M14 6l4 4', search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z M15.5 15.5L20 20',
    trash: 'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13', archive: 'M4 5h16v4H4z M5 9v10h14V9 M10 13h4',
    reply: 'M10 6L4 12l6 6 M4 12h10a6 6 0 0 1 6 6', more: 'M6 12h.01 M12 12h.01 M18 12h.01', back: 'M15 5l-7 7 7 7',
    inbox: 'M4 13l3-8h10l3 8v6H4z M4 13h5l1 2h4l1-2h5', send: 'M4 12l16-8-6 16-3-7z',
    star: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z',
    gear: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
    chat: 'M4 5h16v11H9l-5 4z', video: 'M3 7h12v10H3z M15 11l6-4v10l-6-4',
    phone: 'M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z',
    person: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M4 21a8 8 0 0 1 16 0', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14',
    pin: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z M12 7a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
    layers: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5', locate: 'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z',
    home: 'M3 11l9-7 9 7 M5 10v10h14V10', cart: 'M3 4h3l2 11h11l2-8H7 M9 20h.01 M18 20h.01',
    heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z', filter: 'M4 6h16 M7 12h10 M10 18h4',
    bookmark: 'M6 3h12v18l-6-4-6 4z', directions: 'M12 3l9 9-9 9-9-9z M9 14v-3h5 M12 8l3 3-3 3',
    sidebar: 'M3 5h18v14H3z M9 5v14', bag: 'M5 8h14l-1 12H6z M9 8V6a3 3 0 0 1 6 0v2', plus: 'M12 5v14 M5 12h14'
  };
  function icon(name, cx, cy, size, color, sw) {
    const s = size / 24;
    const w = name === 'more' ? 3.2 : (sw || 2);
    return tag('path', {
      d: ICON[name], transform: `translate(${cx - size / 2},${cy - size / 2}) scale(${s})`,
      fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    });
  }

  // ---------- example app data (generic, made up) ----------
  const MAIL = [
    { from: 'Maya Chen', subj: 'Design review moved to Thursday', prev: 'Quick heads-up: the review is now at 3 PM in room 204.', time: '9:41', unread: true },
    { from: 'Campus Careers', subj: 'Internship fair: register by Friday', prev: 'More than 40 companies are joining this year.', time: '8:12', unread: true },
    { from: 'Omar Haddad', subj: 'Notes from today’s lab', prev: 'Slides and the dataset are attached.', time: 'Yesterday' },
    { from: 'Library', subj: 'Your book is due in 3 days', prev: 'You can renew it online from your account.', time: 'Yesterday' },
    { from: 'Priya Nair', subj: 'Hackathon team?', prev: 'We need one more person who knows Swift.', time: 'Mon' },
    { from: 'Travel Desk', subj: 'Your trip itinerary', prev: 'Here are the details for your December trip.', time: 'Sun' },
    { from: 'Leo Martin', subj: 'Photos from the weekend', prev: 'Finally uploaded them, have a look.', time: 'Sat' },
    { from: 'City Gym', subj: 'Your class is booked', prev: 'See you on Tuesday at 7 AM.', time: 'Fri' },
    { from: 'Sara Ali', subj: 'Group project split', prev: 'I can take the literature review part.', time: 'Thu' }
  ];
  const MAIL_BODY = [
    'Hi all,',
    'Quick heads-up: the design review has moved from Wednesday to Thursday at 3 PM, in room 204.',
    'Please bring the latest prototype on your phone so we can try the flows together. We will look at the onboarding screens first, then the settings page.',
    'If Thursday doesn’t work for you, reply by tomorrow and I’ll find another slot.',
    'Thanks, Maya'
  ];
  const CHATS = [
    { name: 'Priya Nair', last: 'Perfect, see you at 6!', time: '9:40', color: '#FF9500', unread: 2 },
    { name: 'Study group', last: 'Omar: who has the past papers?', time: '9:12', color: '#5856D6' },
    { name: 'Hackathon crew', last: 'Leo: registration closes Friday', time: '8:55', color: '#FF2D55' },
    { name: 'Family', last: 'Mum: dinner at 8?', time: 'Yesterday', color: '#34C759' },
    { name: 'Omar Haddad', last: 'Sent the slides', time: 'Yesterday', color: '#007AFF' },
    { name: 'Sara Ali', last: 'Thanks for the notes!', time: 'Mon', color: '#AF52DE' },
    { name: 'Leo Martin', last: 'Photo', time: 'Sun', color: '#FF3B30' }
  ];
  const THREAD = [
    { me: false, t: 'Are you in for the hackathon in January?' },
    { me: true, t: 'Yes! I want to build something for foldable phones.' },
    { me: false, t: 'Nice. Layout tools or an app?' },
    { me: true, t: 'A kit that shows apps how to adapt when the screen folds.' },
    { me: false, t: 'Love it. Library at 6 to plan?' },
    { me: true, t: 'Perfect, see you at 6!' }
  ];
  const PRODUCTS = [
    { name: 'Canvas tote', price: 'AED 45', c: '#FDE68A', shape: 'bag' },
    { name: 'Desk lamp', price: 'AED 120', c: '#BFDBFE', shape: 'lamp' },
    { name: 'Ceramic mug', price: 'AED 35', c: '#FBCFE8', shape: 'mug' },
    { name: 'Notebook set', price: 'AED 28', c: '#BBF7D0', shape: 'book' },
    { name: 'Water bottle', price: 'AED 60', c: '#C7D2FE', shape: 'bottle' },
    { name: 'Plant pot', price: 'AED 40', c: '#FED7AA', shape: 'pot' },
    { name: 'Headphones', price: 'AED 210', c: '#E9D5FF', shape: 'phones' },
    { name: 'Wall clock', price: 'AED 75', c: '#A7F3D0', shape: 'clock' },
    { name: 'Backpack', price: 'AED 150', c: '#FECACA', shape: 'bag' },
    { name: 'Sunglasses', price: 'AED 95', c: '#DDD6FE', shape: 'glasses' },
    { name: 'Sneakers', price: 'AED 180', c: '#BAE6FD', shape: 'shoe' },
    { name: 'Candle', price: 'AED 30', c: '#FEF08A', shape: 'candle' }
  ];

  // ---------- app content renderers (draw inside a rect) ----------
  function avatar(cx, cy, r, color, letter) {
    return circle(cx, cy, r, color) + text(cx, cy + r * 0.36, letter, r, '#fff', { anchor: 'middle', weight: 600 });
  }

  function mailList(x, y, w, h, o) {
    o = o || {}; const A = ACCENT.mail; let s = rect(x, y, w, h, 0, C.bg);
    let cy = y;
    if (o.title !== false) {
      s += text(x + 16 * PT, cy + 40 * PT, 'Inbox', 30 * PT, C.text, { weight: 700, maxW: w - 32 * PT });
      if (o.headerIcons) {
        s += icon('filter', x + w - 30 * PT, cy + 30 * PT, 22 * PT, A);
        s += icon('sidebar', x + w - 64 * PT, cy + 30 * PT, 22 * PT, A);
      }
      cy += 58 * PT;
    }
    const rowH = 76 * PT;
    MAIL.forEach((m, i) => {
      if (cy + rowH > y + h + rowH * 0.6) return;
      const sel = o.selected === i;
      if (sel) s += rect(x + 6 * PT, cy + 2 * PT, w - 12 * PT, rowH - 4 * PT, 12 * PT, A, { opacity: 0.12 });
      const px = x + 26 * PT, tw = w - 42 * PT;
      if (m.unread) s += circle(x + 12 * PT, cy + 22 * PT, 5 * PT, A);
      s += text(px, cy + 24 * PT, m.from, 16 * PT, C.text, { weight: 600, maxW: tw - 70 * PT });
      s += text(x + w - 14 * PT, cy + 24 * PT, m.time, 13 * PT, C.text2, { anchor: 'end' });
      s += text(px, cy + 45 * PT, m.subj, 14.5 * PT, C.text, { maxW: tw });
      s += text(px, cy + 64 * PT, m.prev, 14 * PT, C.text2, { maxW: tw });
      s += line(px, cy + rowH, x + w, cy + rowH, C.sep, 1 * PT);
      cy += rowH;
    });
    return s;
  }

  function mailReader(x, y, w, h, o) {
    o = o || {}; let s = rect(x, y, w, h, 0, C.bg);
    const pad = 22 * PT, tw = Math.min(w - 2 * pad, 560 * PT);
    let cy = y + (o.top || 20 * PT);
    s += text(x + pad, cy + 30 * PT, MAIL[0].subj, 24 * PT, C.text, { weight: 700, maxW: tw });
    cy += 52 * PT;
    s += avatar(x + pad + 20 * PT, cy + 20 * PT, 20 * PT, '#FF9500', 'M');
    s += text(x + pad + 50 * PT, cy + 15 * PT, 'Maya Chen', 16 * PT, C.text, { weight: 600 });
    s += text(x + pad + 50 * PT, cy + 35 * PT, 'To: Design team · 9:41', 13.5 * PT, C.text2, { maxW: tw - 60 * PT });
    cy += 66 * PT;
    s += line(x + pad, cy, x + pad + tw, cy, C.sep, 1 * PT);
    cy += 34 * PT;
    for (const p of MAIL_BODY) {
      const r = para(x + pad, cy, p, 16.5 * PT, C.text, tw, 24 * PT);
      s += r.svg; cy = r.y + 14 * PT;
      if (cy > y + h) break;
    }
    return s;
  }

  function chatList(x, y, w, h, o) {
    o = o || {}; const A = ACCENT.chat; let s = rect(x, y, w, h, 0, C.bg);
    let cy = y;
    if (o.title !== false) { s += text(x + 16 * PT, cy + 40 * PT, 'Chats', 30 * PT, C.text, { weight: 700 }); cy += 58 * PT; }
    if (o.title !== false) { s += rect(x + 16 * PT, cy, w - 32 * PT, 36 * PT, 10 * PT, C.bg2); s += icon('search', x + 32 * PT, cy + 18 * PT, 16 * PT, C.text2); s += text(x + 46 * PT, cy + 24 * PT, 'Search', 15 * PT, C.text3); cy += 48 * PT; }
    const rowH = 72 * PT;
    CHATS.forEach((c, i) => {
      if (cy + rowH > y + h + rowH * 0.6) return;
      if (o.selected === i) s += rect(x + 6 * PT, cy + 2 * PT, w - 12 * PT, rowH - 4 * PT, 12 * PT, A, { opacity: 0.12 });
      s += avatar(x + 40 * PT, cy + rowH / 2, 24 * PT, c.color, c.name[0]);
      const px = x + 76 * PT, tw = w - px + x - 14 * PT;
      s += text(px, cy + 30 * PT, c.name, 16 * PT, C.text, { weight: 600, maxW: tw - 70 * PT });
      s += text(x + w - 14 * PT, cy + 30 * PT, c.time, 13 * PT, C.text2, { anchor: 'end' });
      s += text(px, cy + 52 * PT, c.last, 14.5 * PT, C.text2, { maxW: tw - (c.unread ? 34 * PT : 0) });
      if (c.unread) { s += circle(x + w - 26 * PT, cy + 47 * PT, 11 * PT, A); s += text(x + w - 26 * PT, cy + 52 * PT, String(c.unread), 13 * PT, '#fff', { anchor: 'middle', weight: 600 }); }
      cy += rowH;
    });
    return s;
  }

  function chatThread(x, y, w, h, o) {
    o = o || {}; const A = ACCENT.chat; let s = rect(x, y, w, h, 0, C.bg);
    const composerH = o.composer === false ? 0 : 64 * PT;
    let cy = y + 16 * PT;
    if (o.header !== false) {
      s += avatar(x + w / 2, cy + 22 * PT, 22 * PT, '#FF9500', 'P');
      s += text(x + w / 2, cy + 64 * PT, 'Priya Nair', 14 * PT, C.text, { anchor: 'middle', weight: 600 });
      cy += 84 * PT;
    }
    const maxB = Math.min(w * 0.72, 420 * PT), fs = 16 * PT, lh = 21 * PT;
    const items = [];
    for (const m of THREAD) {
      const per = Math.floor((maxB - 28 * PT) / (fs * 0.53));
      const words = m.t.split(' '); const lines = []; let cur = '';
      for (const wd of words) { if ((cur + ' ' + wd).trim().length > per) { lines.push(cur.trim()); cur = wd; } else cur += ' ' + wd; }
      if (cur.trim()) lines.push(cur.trim());
      const bw = Math.min(maxB, Math.max(...lines.map(l => l.length)) * fs * 0.53 + 28 * PT);
      items.push({ m, lines, bw, bh: lines.length * lh + 18 * PT });
    }
    // bottom-align bubbles above the composer
    const total = items.reduce((a, b) => a + b.bh + 8 * PT, 0);
    let by = Math.max(cy, y + h - composerH - 12 * PT - total);
    for (const it of items) {
      const bx = it.m.me ? x + w - 14 * PT - it.bw : x + 14 * PT;
      if (by + it.bh > y + h - composerH) break;
      s += rect(bx, by, it.bw, it.bh, 18 * PT, it.m.me ? A : C.bg2);
      it.lines.forEach((l, i) => { s += text(bx + 14 * PT, by + 22 * PT + i * lh, l, fs, it.m.me ? '#fff' : C.text); });
      by += it.bh + 8 * PT;
    }
    if (composerH) {
      const cyy = y + h - composerH + 10 * PT;
      s += rect(x + 12 * PT, cyy, w - 24 * PT - 48 * PT, 40 * PT, 20 * PT, C.bg, { stroke: C.sep, 'stroke-width': 1.5 * PT });
      s += text(x + 28 * PT, cyy + 26 * PT, 'Message', 16 * PT, C.text3);
      s += circle(x + w - 34 * PT, cyy + 20 * PT, 20 * PT, A);
      s += icon('send', x + w - 34 * PT, cyy + 20 * PT, 20 * PT, '#fff');
    }
    return s;
  }

  // composer + quick replies + attachment strip, for the lower half when folded like a laptop
  function chatComposerPanel(x, y, w, h) {
    const A = ACCENT.chat; let s = rect(x, y, w, h, 0, C.bg2);
    let cy = y + 22 * PT;
    const chips = ['Sounds good!', 'On my way', 'Can we do 7?', 'Bring the laptop'];
    let chx = x + 16 * PT;
    chips.forEach(c => {
      const cw = c.length * 8.6 * PT + 30 * PT; if (chx + cw > x + w - 16 * PT) return;
      s += rect(chx, cy, cw, 40 * PT, 20 * PT, C.bg, { stroke: C.sep, 'stroke-width': 1.5 * PT });
      s += text(chx + cw / 2, cy + 26 * PT, c, 15 * PT, A, { anchor: 'middle', weight: 600 });
      chx += cw + 10 * PT;
    });
    cy += 60 * PT;
    s += rect(x + 16 * PT, cy, w - 32 * PT - 56 * PT, 48 * PT, 24 * PT, C.bg, { stroke: C.sep, 'stroke-width': 1.5 * PT });
    s += text(x + 36 * PT, cy + 31 * PT, 'Message Priya', 17 * PT, C.text3);
    s += circle(x + w - 40 * PT, cy + 24 * PT, 24 * PT, A) + icon('send', x + w - 40 * PT, cy + 24 * PT, 22 * PT, '#fff');
    cy += 68 * PT;
    const tiles = Math.max(3, Math.floor((w - 32 * PT) / (110 * PT)));
    const tw = (w - 32 * PT - (tiles - 1) * 10 * PT) / tiles, th = Math.min(tw * 0.75, y + h - cy - 16 * PT);
    const cols = ['#FDE68A', '#BFDBFE', '#FBCFE8', '#BBF7D0', '#C7D2FE', '#FED7AA', '#E9D5FF'];
    if (th > 30 * PT) for (let i = 0; i < tiles; i++) s += rect(x + 16 * PT + i * (tw + 10 * PT), cy, tw, th, 14 * PT, cols[i % cols.length]);
    if (th > 30 * PT) s += text(x + 16 * PT, cy - 10 * PT, 'Recent photos', 13 * PT, C.text2, { weight: 600 });
    return s;
  }

  function mapCanvas(x, y, w, h, o) {
    o = o || {}; const id = 'mc' + (++uid);
    let s = tag('clipPath', { id }, rect(x, y, w, h, 0, '#000'));
    let m = rect(x, y, w, h, 0, '#EEE9DF');
    // water along the bottom-left, a park, blocks, roads, a route (world coordinates scale with the larger side)
    const S = Math.max(w, h);
    const X = f => x + f * S, Y = f => y + f * S * 0.75;
    m += tag('path', { d: `M${x} ${Y(0.62)} C ${X(0.2)} ${Y(0.55)}, ${X(0.35)} ${Y(0.8)}, ${X(0.55)} ${Y(0.78)} S ${X(0.9)} ${Y(1.1)}, ${X(1.2)} ${Y(1.05)} L ${X(1.2)} ${Y(1.6)} L ${x} ${Y(1.6)} Z`, fill: '#BFDDF5' });
    m += rect(X(0.18), Y(0.12), 0.22 * S, 0.2 * S, 30 * PT, '#CDE8C4');
    m += rect(X(0.62), Y(0.3), 0.16 * S, 0.12 * S, 24 * PT, '#CDE8C4');
    for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) {
      const bx = X(0.03 + i * 0.12), byy = Y(0.04 + j * 0.13);
      if ((i * 7 + j) % 4 === 0) continue;
      m += rect(bx, byy, 0.08 * S, 0.07 * S, 8 * PT, '#E2DCCF');
    }
    for (let i = 0; i < 9; i++) m += line(X(0.115 + i * 0.12), y, X(0.115 + i * 0.12), y + h, '#FFFFFF', 12 * PT);
    for (let j = 0; j < 7; j++) m += line(x, Y(0.125 + j * 0.13), x + w, Y(0.125 + j * 0.13), '#FFFFFF', 12 * PT);
    m += line(x, Y(0.4), x + w, Y(0.12), '#FCE7A8', 22 * PT);
    // route
    const rx1 = X(0.235), ry1 = Y(0.655), rx2 = X(0.475), ry2 = Y(0.255);
    m += tag('path', { d: `M${rx1} ${ry1} L ${rx1} ${Y(0.385)} L ${rx2} ${Y(0.385)} L ${rx2} ${ry2}`, fill: 'none', stroke: ACCENT.maps, 'stroke-width': 14 * PT, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    m += circle(rx1, ry1, 12 * PT, '#fff', { stroke: ACCENT.maps, 'stroke-width': 6 * PT });
    m += circle(rx2, ry2 - 18 * PT, 24 * PT, '#FF3B30') + circle(rx2, ry2 - 18 * PT, 9 * PT, '#fff');
    s += g(m, { 'clip-path': `url(#${id})` });
    return s;
  }

  function mapCard(x, y, w, h, o) {
    o = o || {}; const A = ACCENT.maps; let s = '';
    if (o.floating) s += rect(x, y + 4 * PT, w, h, 26 * PT, 'rgba(0,0,0,0.12)');
    s += rect(x, y, w, h, o.floating ? 26 * PT : 0, C.bg);
    const pad = 20 * PT, tw = w - 2 * pad; let cy = y + 20 * PT;
    if (o.floating) { s += rect(x + w / 2 - 18 * PT, y + 8 * PT, 36 * PT, 5 * PT, 3 * PT, C.sep); cy += 6 * PT; }
    s += text(x + pad, cy + 26 * PT, 'Corniche Park', 24 * PT, C.text, { weight: 700, maxW: tw });
    s += text(x + pad, cy + 50 * PT, 'Park · 1.2 km · Open until 11 PM', 14.5 * PT, C.text2, { maxW: tw });
    cy += 70 * PT;
    const bw = (tw - 10 * PT) / 2;
    s += rect(x + pad, cy, bw, 46 * PT, 14 * PT, A);
    s += text(x + pad + bw / 2, cy + 29 * PT, '12 min walk', 15.5 * PT, '#fff', { anchor: 'middle', weight: 600, maxW: bw - 10 * PT });
    s += rect(x + pad + bw + 10 * PT, cy, bw, 46 * PT, 14 * PT, C.bg2);
    s += text(x + pad + bw * 1.5 + 10 * PT, cy + 29 * PT, 'Save', 15.5 * PT, A, { anchor: 'middle', weight: 600 });
    cy += 66 * PT;
    if (o.steps !== false) {
      const steps = ['Head north on Al Marsa Street', 'Turn right at the bus stop', 'Continue past the fountain', 'Arrive at the park gate'];
      steps.forEach((st, i) => {
        if (cy + 50 * PT > y + h) return;
        s += circle(x + pad + 14 * PT, cy + 18 * PT, 14 * PT, C.bg2);
        s += text(x + pad + 14 * PT, cy + 23 * PT, String(i + 1), 13 * PT, A, { anchor: 'middle', weight: 700 });
        s += text(x + pad + 40 * PT, cy + 23 * PT, st, 15.5 * PT, C.text, { maxW: tw - 40 * PT });
        cy += 46 * PT;
      });
    }
    return s;
  }

  function productArt(p, x, y, w, h) {
    let s = rect(x, y, w, h, 14 * PT, p.c);
    const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) * 0.28, k = '#1F2937';
    const st = { fill: 'none', stroke: k, 'stroke-width': 3 * PT, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.75 };
    switch (p.shape) {
      case 'bag': s += tag('path', Object.assign({ d: `M${cx - r} ${cy - r * 0.4} h${2 * r} l${-r * 0.15} ${r * 1.3} h${-r * 1.7} z M${cx - r * 0.45} ${cy - r * 0.4} v${-r * 0.3} a${r * 0.45} ${r * 0.45} 0 0 1 ${r * 0.9} 0 v${r * 0.3}` }, st)); break;
      case 'lamp': s += tag('path', Object.assign({ d: `M${cx - r * 0.7} ${cy - r * 0.3} l${r * 0.4} ${-r * 0.7} h${r * 0.6} l${r * 0.4} ${r * 0.7} z M${cx} ${cy - r * 0.3} v${r * 1.2} M${cx - r * 0.5} ${cy + r * 0.9} h${r}` }, st)); break;
      case 'mug': s += tag('path', Object.assign({ d: `M${cx - r * 0.7} ${cy - r * 0.6} h${r * 1.1} v${r * 1.3} a${r * 0.3} ${r * 0.3} 0 0 1 ${-r * 0.3} ${r * 0.3} h${-r * 0.5} a${r * 0.3} ${r * 0.3} 0 0 1 ${-r * 0.3} ${-r * 0.3} z M${cx + r * 0.4} ${cy - r * 0.3} a${r * 0.35} ${r * 0.35} 0 0 1 0 ${r * 0.7}` }, st)); break;
      case 'book': s += tag('path', Object.assign({ d: `M${cx - r * 0.7} ${cy - r} h${r * 1.4} v${r * 2} h${-r * 1.4} z M${cx - r * 0.45} ${cy - r} v${r * 2}` }, st)); break;
      case 'bottle': s += tag('path', Object.assign({ d: `M${cx - r * 0.2} ${cy - r * 1.05} h${r * 0.4} v${r * 0.3} l${r * 0.2} ${r * 0.25} v${r * 1.5} h${-r * 0.8} v${-r * 1.5} l${r * 0.2} ${-r * 0.25} z` }, st)); break;
      case 'pot': s += tag('path', Object.assign({ d: `M${cx - r * 0.6} ${cy} h${r * 1.2} l${-r * 0.15} ${r} h${-r * 0.9} z M${cx} ${cy} v${-r * 0.8} M${cx} ${cy - r * 0.5} q${-r * 0.5} ${-r * 0.4} ${-r * 0.6} ${-r * 0.1} M${cx} ${cy - r * 0.7} q${r * 0.5} ${-r * 0.4} ${r * 0.6} ${-r * 0.1}` }, st)); break;
      case 'phones': s += tag('path', Object.assign({ d: `M${cx - r * 0.8} ${cy + r * 0.4} v${-r * 0.4} a${r * 0.8} ${r * 0.8} 0 0 1 ${r * 1.6} 0 v${r * 0.4} M${cx - r * 0.95} ${cy + r * 0.1} h${r * 0.35} v${r * 0.6} h${-r * 0.35} z M${cx + r * 0.6} ${cy + r * 0.1} h${r * 0.35} v${r * 0.6} h${-r * 0.35} z` }, st)); break;
      case 'clock': s += circle(cx, cy, r, 'none', st) + tag('path', Object.assign({ d: `M${cx} ${cy - r * 0.6} V${cy} l${r * 0.4} ${r * 0.3}` }, st)); break;
      case 'glasses': s += circle(cx - r * 0.5, cy, r * 0.38, 'none', st) + circle(cx + r * 0.5, cy, r * 0.38, 'none', st) + line(cx - r * 0.12, cy, cx + r * 0.12, cy, k, 3 * PT, { opacity: 0.75 }); break;
      case 'shoe': s += tag('path', Object.assign({ d: `M${cx - r} ${cy + r * 0.4} v${-r * 0.8} q${r * 0.4} 0 ${r * 0.6} ${r * 0.3} q${r * 0.6} ${r * 0.3} ${r * 1.4} ${r * 0.3} v${r * 0.2} z` }, st)); break;
      case 'candle': s += tag('path', Object.assign({ d: `M${cx - r * 0.4} ${cy - r * 0.3} h${r * 0.8} v${r * 1.2} h${-r * 0.8} z M${cx} ${cy - r * 0.3} v${-r * 0.25} M${cx} ${cy - r * 0.9} q${r * 0.2} ${r * 0.2} 0 ${r * 0.35} q${-r * 0.2} ${-r * 0.2} 0 ${-r * 0.35}` }, st)); break;
    }
    return s;
  }

  // grid of products. o.cols, o.gap {axis:'x'|'y', at, size} keeps cells off the fold
  function shopGrid(x, y, w, h, o) {
    o = o || {}; let s = rect(x, y, w, h, 0, C.bg);
    let cy = y;
    if (o.title !== false) {
      s += text(x + 16 * PT, cy + 40 * PT, 'Discover', 30 * PT, C.text, { weight: 700 });
      cy += 56 * PT;
      const chips = ['All', 'Home', 'Desk', 'Bags', 'Audio', 'Gifts']; let chx = x + 16 * PT;
      chips.forEach((c, i) => {
        const cw = c.length * 9 * PT + 28 * PT; if (chx + cw > x + w - 10 * PT) return;
        s += rect(chx, cy, cw, 34 * PT, 17 * PT, i === 0 ? ACCENT.shop : C.bg2);
        s += text(chx + cw / 2, cy + 22 * PT, c, 14 * PT, i === 0 ? '#fff' : C.text, { anchor: 'middle', weight: 600 });
        chx += cw + 8 * PT;
      });
      cy += 48 * PT;
    }
    const cols = o.cols || 2, pad = 16 * PT, gutter = 12 * PT;
    // column x positions, leaving a gap where a vertical fold is
    const colXs = [];
    if (o.gap && o.gap.axis === 'x') {
      const half = cols / 2, lw = (o.gap.at - o.gap.size / 2) - x - pad, rw = (x + w - pad) - (o.gap.at + o.gap.size / 2);
      const cwL = (lw - gutter * (half - 1)) / half, cwR = (rw - gutter * (half - 1)) / half, cw = Math.min(cwL, cwR);
      for (let i = 0; i < half; i++) colXs.push([x + pad + i * (cw + gutter), cw]);
      for (let i = 0; i < half; i++) colXs.push([o.gap.at + o.gap.size / 2 + i * (cw + gutter), cw]);
    } else {
      const cw = (w - 2 * pad - gutter * (cols - 1)) / cols;
      for (let i = 0; i < cols; i++) colXs.push([x + pad + i * (cw + gutter), cw]);
    }
    const cw0 = colXs[0][1], artH = cw0 * 0.9, cellH = artH + 56 * PT;
    let idx = 0, row = 0;
    while (cy < y + h && idx < 60) {
      // keep a whole row clear of a horizontal fold
      if (o.gap && o.gap.axis === 'y' && cy < o.gap.at + o.gap.size / 2 && cy + cellH > o.gap.at - o.gap.size / 2) {
        cy = o.gap.at + o.gap.size / 2 + 8 * PT; continue;
      }
      colXs.forEach(([cx, cw]) => {
        const p = PRODUCTS[idx % PRODUCTS.length]; idx++;
        s += productArt(p, cx, cy, cw, artH);
        s += circle(cx + cw - 20 * PT, cy + 20 * PT, 14 * PT, 'rgba(255,255,255,0.85)') + icon('heart', cx + cw - 20 * PT, cy + 20 * PT, 15 * PT, C.text2);
        s += text(cx + 2 * PT, cy + artH + 24 * PT, p.name, 15 * PT, C.text, { weight: 600, maxW: cw - 4 * PT });
        s += text(cx + 2 * PT, cy + artH + 44 * PT, p.price, 14 * PT, C.text2);
      });
      cy += cellH + 8 * PT; row++;
    }
    return s;
  }

  function shopDetail(x, y, w, h) {
    let s = rect(x, y, w, h, 0, C.bg);
    const p = PRODUCTS[1], pad = 20 * PT;
    const artH = Math.min(h * 0.5, (w - 2 * pad) * 0.8);
    s += productArt(p, x + pad, y + pad, w - 2 * pad, artH);
    let cy = y + pad + artH + 36 * PT;
    s += text(x + pad, cy, p.name, 24 * PT, C.text, { weight: 700 });
    s += text(x + w - pad, cy, p.price, 20 * PT, C.text, { anchor: 'end', weight: 600 });
    cy += 30 * PT;
    const r = para(x + pad, cy, 'A small lamp with a warm, dimmable light for late-night study sessions. USB-C powered.', 15.5 * PT, C.text2, w - 2 * pad, 22 * PT, 3);
    s += r.svg; cy = r.y + 10 * PT;
    if (cy + 50 * PT < y + h) {
      s += rect(x + pad, cy, w - 2 * pad, 50 * PT, 16 * PT, ACCENT.shop);
      s += text(x + w / 2, cy + 32 * PT, 'Add to bag', 17 * PT, '#fff', { anchor: 'middle', weight: 600 });
    }
    return s;
  }

  // ---------- system chrome ----------
  function glassCapsule(x, y, w, h) {
    return rect(x, y + 2 * PT, w, h, w / 2, 'rgba(0,0,0,0.06)') + rect(x, y, w, h, w / 2, C.glass, { stroke: C.glassStroke, 'stroke-width': 1 * PT });
  }

  // Vertical rail on the trailing edge: Dynamic Island, status, toolbar, tab bar (top to bottom), per Apple's HIG.
  function rail(W, H, spec, o) {
    o = o || {}; let s = '';
    const x = W - RAIL, cx = x + RAIL / 2, A = spec.accent;
    let y = 14 * PT;
    if (o.island) { s += rect(cx - 17 * PT, y, 34 * PT, 92 * PT, 17 * PT, C.black); s += circle(cx, y + 74 * PT, 6 * PT, '#1E293B'); y += 104 * PT; }
    // status: time, signal, battery stacked
    s += text(cx, y + 18 * PT, '9:41', 15 * PT, C.text, { anchor: 'middle', weight: 600 });
    y += 30 * PT;
    s += rect(cx - 12 * PT, y, 24 * PT, 12 * PT, 4 * PT, 'none', { stroke: C.text, 'stroke-width': 1.5 * PT }) + rect(cx - 10 * PT, y + 2 * PT, 16 * PT, 8 * PT, 2 * PT, C.text);
    y += 28 * PT;
    if (spec.toolbar && spec.toolbar.length) {
      const items = spec.toolbar, bh = items.length * 50 * PT + 8 * PT;
      s += glassCapsule(cx - 25 * PT, y, 50 * PT, bh);
      items.forEach((ic, i) => { s += icon(ic, cx, y + 29 * PT + i * 50 * PT, 22 * PT, ic === 'back' ? C.text : A); });
      y += bh + 12 * PT;
    }
    if (spec.tabs && spec.tabs.length) {
      const tabs = spec.tabs, bh = tabs.length * 54 * PT + 10 * PT, ty = H - 14 * PT - bh;
      if (ty > y) {
        s += glassCapsule(cx - 26 * PT, ty, 52 * PT, bh);
        tabs.forEach((ic, i) => {
          const iy = ty + 32 * PT + i * 54 * PT;
          if (i === (spec.sel || 0)) s += circle(cx, iy, 22 * PT, A, { opacity: 0.14 });
          s += icon(ic, cx, iy, 22 * PT, i === (spec.sel || 0) ? A : C.text2);
        });
      }
    }
    return s;
  }

  // Horizontal status bar + navigation bar + tab bar (the classic iPhone layout).
  function statusBarH(x, y, w, o) {
    o = o || {}; let s = '';
    s += text(x + 34 * PT, y + 32 * PT, '9:41', 16 * PT, o.dark ? '#fff' : C.text, { weight: 600 });
    s += rect(x + w - 54 * PT, y + 22 * PT, 26 * PT, 12 * PT, 4 * PT, 'none', { stroke: o.dark ? '#fff' : C.text, 'stroke-width': 1.5 * PT });
    s += rect(x + w - 52 * PT, y + 24 * PT, 18 * PT, 8 * PT, 2 * PT, o.dark ? '#fff' : C.text);
    if (o.island) s += rect(x + w / 2 - 60 * PT, y + 12 * PT, 120 * PT, 34 * PT, 17 * PT, C.black);
    return s;
  }
  function navIconsH(x, y, w, spec) {
    let s = '';
    const items = spec.toolbar || [];
    if (!items.length) return s;
    const cw = items.length * 44 * PT + 8 * PT, bx = x + w - 12 * PT - cw;
    s += rect(bx, y, cw, 44 * PT, 22 * PT, C.glass, { stroke: C.glassStroke, 'stroke-width': 1 * PT });
    items.forEach((ic, i) => { s += icon(ic, bx + 26 * PT + i * 44 * PT, y + 22 * PT, 20 * PT, ic === 'back' ? C.text : spec.accent); });
    return s;
  }
  function tabBarH(x, y, w, spec) {
    let s = '';
    const tabs = spec.tabs || []; if (!tabs.length) return s;
    const bw = Math.min(w - 40 * PT, tabs.length * 86 * PT), bx = x + (w - bw) / 2, bh = 60 * PT;
    s += rect(bx, y + 2 * PT, bw, bh, bh / 2, 'rgba(0,0,0,0.06)') + rect(bx, y, bw, bh, bh / 2, C.glass, { stroke: C.glassStroke, 'stroke-width': 1 * PT });
    tabs.forEach((ic, i) => {
      const tx = bx + (i + 0.5) * bw / tabs.length, on = i === (spec.sel || 0);
      if (on) s += rect(tx - 36 * PT, y + 5 * PT, 72 * PT, bh - 10 * PT, (bh - 10 * PT) / 2, spec.accent, { opacity: 0.14 });
      s += icon(ic, tx, y + 23 * PT, 20 * PT, on ? spec.accent : C.text2);
      s += text(tx, y + 49 * PT, spec.tabNames[i], 10.5 * PT, on ? spec.accent : C.text2, { anchor: 'middle', weight: 600 });
    });
    return s;
  }

  // ---------- app specs ----------
  const APPS = {
    mail: {
      name: 'Postbox', kind: 'Mail', accent: ACCENT.mail,
      tabs: ['inbox', 'star', 'person'], tabNames: ['Inbox', 'Starred', 'Account'],
      listTools: ['compose', 'search'], detailTools: ['back', 'reply', 'archive', 'trash', 'more'],
      primary: (x, y, w, h, o) => mailList(x, y, w, h, o), secondary: (x, y, w, h, o) => mailReader(x, y, w, h, o)
    },
    chat: {
      name: 'Natter', kind: 'Chat', accent: ACCENT.chat,
      tabs: ['chat', 'phone', 'gear'], tabNames: ['Chats', 'Calls', 'Settings'],
      listTools: ['compose', 'search'], detailTools: ['back', 'video', 'phone', 'more'],
      primary: (x, y, w, h, o) => chatList(x, y, w, h, o), secondary: (x, y, w, h, o) => chatThread(x, y, w, h, o)
    },
    maps: {
      name: 'Wayfind', kind: 'Maps', accent: ACCENT.maps,
      tabs: ['map', 'bookmark', 'person'], tabNames: ['Explore', 'Saved', 'You'],
      listTools: ['search', 'layers', 'locate'], detailTools: ['search', 'layers', 'locate'],
      primary: (x, y, w, h, o) => mapCard(x, y, w, h, o), secondary: (x, y, w, h, o) => mapCanvas(x, y, w, h, o)
    },
    shop: {
      name: 'Stall', kind: 'Shopping feed', accent: ACCENT.shop,
      tabs: ['home', 'search', 'bag'], tabNames: ['Home', 'Search', 'Bag'],
      listTools: ['filter', 'cart'], detailTools: ['filter', 'cart'],
      primary: (x, y, w, h, o) => shopGrid(x, y, w, h, o), secondary: (x, y, w, h) => shopDetail(x, y, w, h)
    }
  };

  // ---------- compact (classic iPhone) app screen, used for "before" ----------
  function compactScreen(app, x, y, w, h, o) {
    o = o || {}; const A = APPS[app]; let s = rect(x, y, w, h, 0, C.bg);
    const top = o.statusH === undefined ? 54 * PT : o.statusH, navH = 52 * PT, tabH = 84 * PT;
    if (top) s += statusBarH(x, y, w, { island: o.island });
    const cy = y + top + navH, ch = h - top - navH - tabH;
    if (app === 'maps') {
      s += mapCanvas(x, y + top, w, h - top);
      s += mapCard(x + 10 * PT, y + h - tabH - 214 * PT, w - 20 * PT, 204 * PT, { floating: true, steps: false });
      s += rect(x + 14 * PT, y + top + 6 * PT, w - 28 * PT, 44 * PT, 22 * PT, C.glass, { stroke: C.glassStroke, 'stroke-width': PT });
      s += icon('search', x + 36 * PT, y + top + 28 * PT, 18 * PT, C.text2) + text(x + 54 * PT, y + top + 34 * PT, 'Search places', 15 * PT, C.text3);
    } else {
      s += A.primary(x, cy - 10 * PT, w, ch + 10 * PT, { cols: 2 });
      s += rect(x, y + top, w, navH, 0, C.bg);
      s += navIconsH(x, y + top + 4 * PT, w, { toolbar: A.listTools, accent: A.accent });
    }
    s += rect(x, y + h - tabH, w, tabH, 0, 'rgba(255,255,255,0.0)');
    s += tabBarH(x, y + h - tabH + 8 * PT, w, A);
    return s;
  }

  // ---------- layouts ----------
  // ctx: { W, H, pose, foldActive, foldAxis: 'x'|'y', foldAt }
  function beforeLayout(app, ctx) {
    const { W, H, pose } = ctx; let s = ''; const notes = [];
    if (pose === 'closed') {
      // Built with an older SDK: content sits left of the status bar and camera, and keeps
      // its own horizontal navigation bar and tab bar, which eat vertical space.
      s += rect(0, 0, W, H, 0, C.bg);
      s += compactScreen(app, 0, 0, W - RAIL, H, { statusH: 16 * PT });
      s += rail(W, H, { accent: APPS[app].accent }, { island: true });
      notes.push({ t: 'Older SDK: the app sits left of the status bar and camera instead of using the full display.', src: 'apple-prepare' });
      notes.push({ t: 'Its own top and bottom bars stay horizontal, so they take vertical space on a short, wide display.', src: 'apple-hig' });
    } else {
      // Open: an un-adapted app sits in the centre with empty space around it.
      s += rect(0, 0, W, H, 0, '#0B0B0D');
      const colH = H, colW = Math.round(colH * 0.46);
      const cx = (W - colW) / 2;
      s += g(compactScreen(app, cx, 0, colW, colH, { island: false }));
      if (pose === 'book' || pose === 'laptop') {
        notes.push({ t: 'Content runs straight across the fold, where it is hard to read and tap.', src: 'apple-region' });
      }
      notes.push({ t: 'Older SDK: open, the app sits in the centre with empty space around it.', src: 'apple-prepare' });
      if (app === 'mail' || app === 'chat') notes.push({ t: 'Reported for real apps: phone layouts centred on the big screen, and double sidebars.', src: 'gizmodo' });
    }
    return { svg: s, notes };
  }

  function afterLayout(app, ctx) {
    const { W, H, pose, foldActive } = ctx; const A = APPS[app]; let s = ''; const notes = [];
    s += rect(0, 0, W, H, 0, C.bg);
    const half = FOLD / 2;
    if (pose === 'closed') {
      const cw = W - RAIL;
      if (app === 'maps') {
        s += mapCanvas(0, 0, W, H); // map extends under the rail (background extension)
        s += mapCard(14 * PT, H - 214 * PT, cw - 28 * PT, 200 * PT, { floating: true, steps: false });
        s += rail(W, H, { accent: A.accent, toolbar: A.listTools, tabs: A.tabs, sel: 0 }, { island: true });
        notes.push({ t: 'Map extends behind the side controls; the place card floats over it.', src: 'apple-doc' });
      } else {
        s += A.primary(0, 12 * PT, cw, H - 12 * PT, { cols: 2 });
        s += rail(W, H, { accent: A.accent, toolbar: A.listTools, tabs: A.tabs, sel: 0 }, { island: true });
      }
      notes.push({ t: 'Toolbar and tab bar move to the trailing edge, under the Dynamic Island and status bar, leaving the height for content.', src: 'apple-hig' });
      notes.push({ t: 'Compact width: one level of hierarchy, like on any iPhone.', src: 'apple-hig' });
      return { svg: s, notes };
    }

    if (pose === 'open' || pose === 'book') {
      const cx = W / 2;
      if (app === 'mail' || app === 'chat') {
        const listW = foldActive ? cx - half : Math.round(W * 0.37);
        const detX = foldActive ? cx + half : listW;
        s += A.primary(0, 14 * PT, listW, H - 14 * PT, { headerIcons: app === 'mail', selected: 0 });
        if (!foldActive) s += line(listW, 0, listW, H, C.sep, 1.5 * PT);
        s += A.secondary(detX, 0, W - RAIL - detX, H, { top: 30 * PT });
        s += rail(W, H, { accent: A.accent, toolbar: A.detailTools.filter(t => t !== 'back'), tabs: A.tabs, sel: 0 }, {});
        notes.push({ t: 'Regular width: list and detail side by side (one more level of hierarchy).', src: 'apple-hig' });
        notes.push({ t: 'List controls stay above the list; controls for the open item go on the trailing edge.', src: 'apple-hig' });
        if (foldActive) notes.push({ t: 'Partially folded: the split resizes so each pane sits fully on one side of the fold.', src: 'apple-hig' });
      } else if (app === 'maps') {
        if (!foldActive) {
          s += mapCanvas(0, 0, W, H);
          const cw = 420 * PT;
          s += mapCard((W - RAIL - cw) / 2, H - 234 * PT, cw, 210 * PT, { floating: true, steps: false });
          notes.push({ t: 'Flat: overlay arrangement keeps the card (primary) on top of the map (secondary).', src: 'apple-arrangement' });
        } else {
          s += mapCanvas(0, 0, cx - half, H);
          s += mapCard(cx + half, 0, W - RAIL - cx - half, H, { steps: true, top: 20 * PT });
          notes.push({ t: 'Folded like a book: the overlay arrangement moves the map to the leading side and the card to the trailing side.', src: 'apple-arrangement' });
        }
        s += rail(W, H, { accent: A.accent, toolbar: A.detailTools, tabs: A.tabs, sel: 0 }, {});
      } else if (app === 'shop') {
        if (!foldActive) {
          s += shopGrid(0, 10 * PT, W - RAIL, H - 10 * PT, { cols: 4 });
          notes.push({ t: 'An even number of columns, so the grid divides cleanly at the fold.', src: 'apple-hig' });
        } else {
          s += shopGrid(0, 10 * PT, W - RAIL, H - 10 * PT, { cols: 4, gap: { axis: 'x', at: cx, size: FOLD } });
          notes.push({ t: 'Folded: two columns each side, and no card crosses the folding region.', src: 'apple-region' });
        }
        s += rail(W, H, { accent: A.accent, toolbar: A.detailTools, tabs: A.tabs, sel: 0 }, {});
      }
      return { svg: s, notes };
    }

    // portrait (open) and laptop (partially folded, hinge horizontal): horizontal bars
    const top = 50 * PT, navH = 56 * PT, tabH = 82 * PT, cy = H / 2;
    const bodyY = top + navH, bodyH = H - bodyY;
    if (app === 'mail' || app === 'chat') {
      if (!foldActive) {
        const listW = Math.round(W * 0.42);
        s += A.primary(0, bodyY - 56 * PT, listW, bodyH + 56 * PT, { selected: 0, headerIcons: app === 'mail' });
        s += line(listW, 0, listW, H, C.sep, 1.5 * PT);
        s += A.secondary(listW, bodyY, W - listW, bodyH - tabH, { top: 0 });
        s += navIconsH(listW, top + 4 * PT, W - listW, { toolbar: A.detailTools.filter(t => t !== 'back'), accent: A.accent });
        notes.push({ t: 'Open in portrait there is enough height, so bars stay horizontal.', src: 'apple-hig' });
      } else {
        // laptop: reading content above the fold, list below
        s += A.secondary(0, bodyY, W, cy - half - bodyY, { top: 0, composer: false });
        s += navIconsH(0, top + 4 * PT, W, { toolbar: A.detailTools.filter(t => t !== 'back'), accent: A.accent });
        if (app === 'chat') {
          s += chatComposerPanel(0, cy + half, W, H - tabH - cy - half);
          notes.push({ t: 'Folded like a laptop: messages above the fold, the composer below it where thumbs are.', src: 'ours' });
        } else {
          s += mailList(0, cy + half, W, H - cy - half - tabH, { title: false, selected: 0 });
          notes.push({ t: 'Folded like a laptop: the open email above the fold, the inbox below it.', src: 'ours' });
        }
      }
    } else if (app === 'maps') {
      if (!foldActive) {
        s += mapCanvas(0, 0, W, H);
        s += mapCard(16 * PT, H - tabH - 226 * PT, W - 32 * PT, 206 * PT, { floating: true, steps: false });
        notes.push({ t: 'Flat: the card floats over the map (overlay arrangement).', src: 'apple-arrangement' });
      } else {
        s += mapCanvas(0, 0, W, cy - half);
        s += mapCard(0, cy + half, W, H - tabH - cy - half, { steps: true });
        notes.push({ t: 'Folded in portrait: map on top, card below the fold (overlay arrangement).', src: 'apple-arrangement' });
      }
      s += navIconsH(0, top + 4 * PT, W, { toolbar: A.detailTools, accent: A.accent });
    } else if (app === 'shop') {
      s += shopGrid(0, bodyY - 56 * PT, W, bodyH + 56 * PT - tabH, { cols: 4, gap: foldActive ? { axis: 'y', at: cy, size: FOLD } : null });
      s += navIconsH(0, top + 4 * PT, W, { toolbar: A.detailTools, accent: A.accent });
      notes.push({ t: foldActive ? 'Folded like a laptop: rows snap so none crosses the fold.' : 'Four even columns in portrait too.', src: foldActive ? 'apple-region' : 'apple-hig' });
    }
    s += statusBarH(0, 0, W, {});
    s += tabBarH(0, H - tabH + 8 * PT, W, A);
    return { svg: s, notes };
  }

  // ---------- device + poses ----------
  const POSES = {
    closed: { label: 'Closed', display: OUTER, fold: null },
    open: { label: 'Open', display: INNER_L, fold: { axis: 'x', active: false } },
    book: { label: 'Folded like a book', display: INNER_L, fold: { axis: 'x', active: true } },
    portrait: { label: 'Open, portrait', display: INNER_P, fold: { axis: 'y', active: false } },
    laptop: { label: 'Folded like a laptop', display: INNER_P, fold: { axis: 'y', active: true } }
  };

  let uid = 0;
  function renderScene(opts) {
    const app = opts.app || 'mail', pose = opts.pose || 'closed', mode = opts.mode || 'after';
    const foldAmt = opts.fold === undefined ? 1 : opts.fold;   // 0 = flat, 1 = fully at the pose's fold angle
    const P = POSES[pose], D = P.display, W = D.w, H = D.h;
    const id = 'd' + (++uid) + (opts.idSuffix || '');
    const foldActive = !!(P.fold && P.fold.active && foldAmt > 0.15);
    const ctx = { W, H, pose, foldActive };
    const L = mode === 'before' ? beforeLayout(app, ctx) : afterLayout(app, ctx);

    let screen = L.svg;
    // folding region: subtle crease always; shaded band when active
    if (P.fold) {
      const at = P.fold.axis === 'x' ? W / 2 : H / 2;
      const gradId = id + 'fg';
      const vert = P.fold.axis === 'x';
      screen += tag('defs', {}, tag('linearGradient', { id: gradId, x1: 0, y1: 0, x2: vert ? 1 : 0, y2: vert ? 0 : 1 },
        tag('stop', { offset: '0', 'stop-color': '#000', 'stop-opacity': 0 }) +
        tag('stop', { offset: '0.5', 'stop-color': '#000', 'stop-opacity': 0.16 * foldAmt }) +
        tag('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': 0 })));
      if (P.fold.active) {
        screen += vert ? rect(at - FOLD, 0, FOLD * 2, H, 0, `url(#${gradId})`) : rect(0, at - FOLD, W, FOLD * 2, 0, `url(#${gradId})`);
      }
      screen += vert ? line(at, 0, at, H, 'rgba(0,0,0,0.05)', 2) : line(0, at, W, at, 'rgba(0,0,0,0.05)', 2);
    }
    // reserved regions overlay
    if (opts.showRegions) {
      const st = { fill: C.region, 'fill-opacity': 0.12, stroke: C.region, 'stroke-width': 3 * PT, 'stroke-dasharray': `${10 * PT} ${6 * PT}` };
      if (pose === 'closed') {
        screen += tag('rect', Object.assign({ x: W - RAIL / 2 - 24 * PT, y: 8 * PT, width: 48 * PT, height: 104 * PT, rx: 22 * PT }, st));
        screen += text(W - RAIL - 8 * PT, 70 * PT, 'Camera region', 13 * PT, C.region, { anchor: 'end', weight: 700 });
      }
      if (P.fold && P.fold.active) {
        const vert = P.fold.axis === 'x';
        screen += vert ? tag('rect', Object.assign({ x: W / 2 - FOLD / 2, y: 0, width: FOLD, height: H }, st))
                       : tag('rect', Object.assign({ x: 0, y: H / 2 - FOLD / 2, width: W, height: FOLD }, st));
        screen += vert ? text(W / 2, 30 * PT, 'Folding region (division)', 14 * PT, C.region, { anchor: 'middle', weight: 700 })
                       : text(W / 2, H / 2 - FOLD / 2 - 10 * PT, 'Folding region (division)', 14 * PT, C.region, { anchor: 'middle', weight: 700 });
      }
    }

    // compose device
    const bez = 26 * PT, rOuter = 58 * PT, rDisp = 40 * PT;
    const DW = W + 2 * bez, DH = H + 2 * bez;
    const clipId = id + 'clip';
    let defs = tag('clipPath', { id: clipId }, rect(0, 0, W, H, rDisp, '#000'));
    const body = (x, y, w, h) => rect(x - bez, y - bez, w + 2 * bez, h + 2 * bez, rOuter, '#1C1C1E') + rect(x - bez + 3 * PT, y - bez + 3 * PT, w + 2 * bez - 6 * PT, h + 2 * bez - 6 * PT, rOuter - 3 * PT, 'none', { stroke: '#3A3A3C', 'stroke-width': 2 * PT });
    let device = '';
    const inner = g(screen, { 'clip-path': `url(#${clipId})` });

    if (P.fold && P.fold.active && foldAmt > 0) {
      // fake 3D: each half is narrowed and slanted about the hinge, darker toward the crease
      const vert = P.fold.axis === 'x', k = 1 - 0.14 * foldAmt, a = 4 * foldAmt;
      const cL = id + 'cl', cR = id + 'cr';
      if (vert) {
        const cx = W / 2;
        defs += tag('clipPath', { id: cL }, rect(-bez, -bez, cx + bez, H + 2 * bez, 0, '#000'));
        defs += tag('clipPath', { id: cR }, rect(cx, -bez, cx + bez, H + 2 * bez, 0, '#000'));
        const whole = body(0, 0, W, H) + inner;
        device += g(g(whole, { 'clip-path': `url(#${cL})` }), { transform: `translate(${cx},0) skewY(${-a}) scale(${k},1) translate(${-cx},0)` });
        device += g(g(whole, { 'clip-path': `url(#${cR})` }), { transform: `translate(${cx},0) skewY(${a}) scale(${k},1) translate(${-cx},0)` });
      } else {
        const cy = H / 2;
        defs += tag('clipPath', { id: cL }, rect(-bez, -bez, W + 2 * bez, cy + bez, 0, '#000'));
        defs += tag('clipPath', { id: cR }, rect(-bez, cy, W + 2 * bez, cy + bez, 0, '#000'));
        const whole = body(0, 0, W, H) + inner;
        const kt = 1 - 0.16 * foldAmt, kb = 1 - 0.3 * foldAmt;
        device += g(g(whole, { 'clip-path': `url(#${cL})` }), { transform: `translate(0,${cy}) scale(1,${kt}) translate(0,${-cy})` });
        device += g(g(whole, { 'clip-path': `url(#${cR})` }), { transform: `translate(0,${cy}) scale(1,${kb}) translate(0,${-cy})` });
      }
    } else {
      device += body(0, 0, W, H) + inner;
    }

    const margin = 60 * PT;
    const vb = [-bez - margin, -bez - margin, DW + 2 * margin, DH + 2 * margin];
    const outW = opts.width || 800, outH = Math.round(outW * vb[3] / vb[2]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${outW}" height="${outH}" role="img" aria-label="${esc(APPS[app].kind + ' app, ' + P.label + ', ' + mode)}"><defs>${defs}</defs>${device}</svg>`;
    return { svg, notes: L.notes, viewBox: vb, inner: `<defs>${defs}</defs>${device}` };
  }

  const SOURCES = {
    'apple-hig': { label: 'Apple HIG: Designing for iPhone Duo', url: 'https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo' },
    'apple-doc': { label: 'Apple: Preparing your app for iPhone Duo', url: 'https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo' },
    'apple-prepare': { label: 'Apple: Three steps to make your app shine on iPhone Duo', url: 'https://developer.apple.com/iphone-duo/prepare/' },
    'apple-region': { label: 'Apple: SwiftUI ReservedRegion', url: 'https://developer.apple.com/documentation/swiftui/reservedregion' },
    'apple-arrangement': { label: 'Apple: SwiftUI ArrangementView', url: 'https://developer.apple.com/documentation/swiftui/arrangementview' },
    'gizmodo': { label: 'Gizmodo, 4 Dec 2026', url: 'https://gizmodo.com/iphone-duo-app-optimization-400k-2000849115' },
    'ours': { label: 'Our proposal (not from Apple)', url: '' }
  };

  const api = { renderScene, APPS, POSES, SOURCES, OUTER, INNER_L, INNER_P, resetIds: () => { uid = 0; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DuoScene = api;
})(typeof window !== 'undefined' ? window : globalThis);
