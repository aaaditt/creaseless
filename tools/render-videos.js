#!/usr/bin/env node
/*
 * Renders the two Creaseless videos from the same scene code the web mock-up uses.
 *
 *   npm install            (installs @resvg/resvg-js, an SVG rasteriser)
 *   node tools/render-videos.js [demo|pitch|all] [--preview]
 *
 * Needs ffmpeg on PATH. Writes videos/demo.mp4, videos/pitch.mp4 and matching
 * .srt caption files. --preview renders one still per segment into
 * videos/preview/ instead of a video.
 *
 * No browser is needed: every frame is an SVG string rasterised with resvg,
 * so this runs on Windows, macOS and Linux.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const { Resvg } = require('@resvg/resvg-js');
const S = require('../mockup/scene.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'videos');
const W = 1920, H = 1080, FPS = 30;
const FONT = 'Inter', DISPLAY = 'Inter Display', MONO = 'DejaVu Sans Mono';
// Light theme in the spirit of Apple's product pages: near-white ground, near-black text, one blue.
const BG = '#FBFBFD', FG = '#1D1D1F', FG2 = '#6E6E73', FG3 = '#86868B', LINE = '#D2D2D7', ACC = '#0071E3', GOOD = ACC, BAD = FG3;

// ---------- helpers ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => { t = clamp(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const r3 = v => Math.round(v * 1000) / 1000;
// fade/slide-in for an element that appears at time `at`
function appear(t, at, d = 0.5) { return r3(ease((t - at) / d)); }

function txt(x, y, s, size, fill, o = {}) {
  return `<text x="${x}" y="${y}" font-family="${o.family || FONT}" font-size="${size}" font-weight="${o.weight || 400}" fill="${fill}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.opacity !== undefined ? ` opacity="${o.opacity}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${esc(s)}</text>`;
}
function wrap(s, maxW, size) {
  const per = Math.floor(maxW / (size * 0.53)); const lines = []; let cur = '';
  for (const w of s.split(' ')) { if ((cur + ' ' + w).trim().length > per) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}
function block(x, y, s, size, fill, maxW, o = {}) {
  const lh = o.lh || size * 1.3;
  return wrap(s, maxW, size).map((l, i) => txt(x, y + i * lh, l, size, fill, o)).join('');
}
function fadeG(inner, op, dy = 0) {
  if (op <= 0) return '';
  return `<g opacity="${op}" transform="translate(0,${r3((1 - op) * dy)})">${inner}</g>`;
}
// place a rendered device scene into the box (x, y, w, h)
function device(opts, x, y, w, h) {
  const r = S.renderScene(Object.assign({ width: 1000 }, opts));
  return `<g filter="url(#devshadow)"><svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${r.viewBox.join(' ')}" preserveAspectRatio="xMidYMid meet">${r.inner}</svg></g>`;
}
function badge(cx, y, label, color) {
  return txt(cx, y + 28, label, 26, color, { anchor: 'middle', weight: 600, ls: -0.2 });
}
function caption(s, op = 1) {
  const lines = wrap(s, 1560, 36);
  const y0 = H - 46 - (lines.length - 1) * 46;
  return `<g opacity="${op}">` + lines.map((l, i) => txt(W / 2, y0 + i * 46, l, 34, FG, { anchor: 'middle', weight: 500, ls: -0.2 })).join('') + '</g>';
}
function sourceLine(s, op = 1) { return txt(W - 48, 52, s, 18, FG3, { anchor: 'end', opacity: op }); }
function watermark() { return txt(48, 52, 'Creaseless', 20, FG, { weight: 600, family: DISPLAY, ls: -0.2 }) + txt(48, H - 24, 'Concept mock-up. Not affiliated with Apple.', 15, FG3); }

// compare two device states side by side with badges
function compare(t, a, b, o = {}) {
  const top = o.top || 90, boxH = o.boxH || 820, gap = 40, boxW = (W - 120 - gap) / 2;
  let s = '';
  s += fadeG(badge(60 + boxW / 2, top, o.leftLabel || 'Not adapted', BAD) + device(a, 60, top + 50, boxW, boxH), appear(t, 0.1), 20);
  s += fadeG(badge(60 + boxW * 1.5 + gap, top, o.rightLabel || 'Adapted', o.rightColor || GOOD) + device(b, 60 + boxW + gap, top + 50, boxW, boxH), appear(t, o.afterAt || 0.6), 20);
  return s;
}
function foldWave(t, start, period = 3) {
  // 1 -> 0 -> 1 over `period` seconds starting at `start`, then stays folded
  const u = clamp((t - start) / period);
  return r3(u < 0.5 ? 1 - ease(u * 2) : ease((u - 0.5) * 2));
}

// ---------- DEMO ----------
function lintLines() {
  try {
    const out = execFileSync('python3', [path.join(ROOT, 'tools', 'duo_lint.py'), 'swift/Before', '--fail-on', 'never'], { cwd: ROOT, encoding: 'utf8' });
    return out.split('\n').filter(l => l.trim() && !l.trim().startsWith('fix:'));
  } catch (e) {
    try {
      const out = execFileSync('python', [path.join(ROOT, 'tools', 'duo_lint.py'), 'swift/Before', '--fail-on', 'never'], { cwd: ROOT, encoding: 'utf8' });
      return out.split('\n').filter(l => l.trim() && !l.trim().startsWith('fix:'));
    } catch (e2) { return ['(run python tools/duo_lint.py swift/Before to see the output)']; }
  }
}

function terminal(t, lines, title) {
  const x = 160, y = 130, w = W - 320, h = 740;
  let s = `<defs><filter id="sh" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="22"/></filter></defs>`;
  s += `<rect x="${x + 10}" y="${y + 24}" width="${w - 20}" height="${h - 10}" rx="16" fill="#000" opacity="0.10" filter="url(#sh)"/>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#FFFFFF" stroke="${LINE}" stroke-width="1.5"/>`;
  s += `<path d="M${x} ${y + 52} H${x + w}" stroke="${LINE}" stroke-width="1.5"/>`;
  s += `<circle cx="${x + 26}" cy="${y + 26}" r="7.5" fill="#FF5F57"/><circle cx="${x + 50}" cy="${y + 26}" r="7.5" fill="#FEBC2E"/><circle cx="${x + 74}" cy="${y + 26}" r="7.5" fill="#28C840"/>`;
  s += txt(x + w / 2, y + 33, title, 18, FG2, { anchor: 'middle', weight: 500 });
  const cmd = '% python tools/duo_lint.py swift/Before';
  const typed = Math.floor(clamp((t - 0.3) / 1.2) * cmd.length);
  s += txt(x + 36, y + 110, cmd.slice(0, typed), 22, FG, { family: MONO });
  lines.forEach((l, i) => {
    const op = appear(t, 1.8 + i * 0.25, 0.3);
    if (op <= 0) return;
    let col = FG2;
    if (/ error /.test(l)) col = '#D70015'; else if (/ warning /.test(l)) col = '#B25000'; else if (/errors,/.test(l)) col = FG;
    const short = l.replace('swift/Before/LegacyInboxView.swift', 'LegacyInboxView.swift');
    const shown = short.length > 104 ? short.slice(0, 103) + '…' : short;
    s += txt(x + 36, y + 170 + i * 44, shown, 18.5, col, { opacity: op, family: MONO });
  });
  return s;
}

function demoSegments() {
  const L = lintLines();
  return [
    { dur: 4.5, cap: '', draw: t => fadeG(
        txt(W / 2, 430, 'Creaseless', 110, FG, { anchor: 'middle', weight: 600, family: DISPLAY, ls: -2 }) +
        txt(W / 2, 520, 'How apps could adapt to the iPhone Duo’s two displays and its fold', 40, FG2, { anchor: 'middle', weight: 500, family: DISPLAY, ls: -0.5 }) +
        txt(W / 2, 600, 'A concept demo with four made-up apps, built on Windows', 26, FG3, { anchor: 'middle' }), appear(t, 0.1, 0.8), 30) },

    { dur: 7, cap: 'Closed. Not adapted: the app keeps its own bars across the top and bottom. Adapted: they move to the side, and the list gets the full height.',
      draw: t => compare(t, { app: 'mail', pose: 'closed', mode: 'before' }, { app: 'mail', pose: 'closed', mode: 'after' }) + sourceLine('Layout rules: Apple Human Interface Guidelines, Designing for iPhone Duo') },

    { dur: 7, cap: 'Open. Not adapted: a phone-sized app in the middle with empty space around it. Adapted: the inbox and the email side by side.',
      draw: t => compare(t, { app: 'mail', pose: 'open', mode: 'before' }, { app: 'mail', pose: 'open', mode: 'after' }, { top: 160, boxH: 680 }) + sourceLine('Older-SDK behaviour: developer.apple.com/iphone-duo/prepare') },

    { dur: 8, cap: 'Folded like a book. The blue band is the folding region. Not adapted: text runs through it. Adapted: each pane stays on its own side.',
      draw: t => { const f = foldWave(t, 1.2, 3.5); return compare(t, { app: 'mail', pose: 'book', mode: 'before', fold: f, showRegions: f > 0.5 }, { app: 'mail', pose: 'book', mode: 'after', fold: f, showRegions: f > 0.5 }, { top: 160, boxH: 680 }) + sourceLine('Folding region: Apple ReservedRegion documentation'); } },

    { dur: 8, cap: 'Chat, folded like a laptop. Messages stay above the fold and the composer sits below it, where your thumbs are. This layout is our proposal.',
      draw: t => { const f = foldWave(t, 1.4, 3.5); return compare(t, { app: 'chat', pose: 'laptop', mode: 'before', fold: f }, { app: 'chat', pose: 'laptop', mode: 'after', fold: f }); } },

    { dur: 8, cap: 'Maps. Flat, the place card floats over the map. Folded, the map takes one half and the card the other. That is Apple’s overlay arrangement.',
      draw: t => {
        const u = clamp((t - 2.6) / 1.2);
        const f = r3(ease(u));
        const pose = u > 0 ? 'book' : 'open';
        return fadeG(badge(W / 2, 90, 'Adapted', GOOD) + device({ app: 'maps', pose, mode: 'after', fold: pose === 'book' ? Math.max(f, 0.01) : 1 }, 160, 150, W - 320, 780), appear(t, 0.1), 20)
          + sourceLine('ArrangementView, overlay style: Apple developer documentation');
      } },

    { dur: 7.5, cap: 'Shopping grid. Four columns, an even number, so the grid divides cleanly and no product card sits in the fold.',
      draw: t => { const f = foldWave(t, 1.2, 3.5); return compare(t, { app: 'shop', pose: 'book', mode: 'before', fold: f, showRegions: f > 0.5 }, { app: 'shop', pose: 'book', mode: 'after', fold: f, showRegions: f > 0.5 }, { top: 160, boxH: 680 }) + sourceLine('Even columns: Apple Human Interface Guidelines'); } },

    { dur: 8.5, cap: 'duo-lint scans Swift code for the patterns Apple tells developers to fix, like UIScreen.main and orientation checks. It runs on Windows too.',
      draw: t => terminal(t, L, 'duo-lint, real output on the "before" example') },

    { dur: 6, cap: '',
      draw: t => fadeG(
        txt(W / 2, 330, 'Creaseless', 84, FG, { anchor: 'middle', weight: 600, family: DISPLAY, ls: -1 }) +
        txt(W / 2, 430, 'Layout lab. SwiftUI patterns. duo-lint.', 38, FG2, { anchor: 'middle' }) +
        txt(W / 2, 540, 'The SwiftUI patterns are untested until they run in Xcode 27.1’s iPhone Duo simulator.', 28, FG3, { anchor: 'middle' }) +
        txt(W / 2, 600, 'Independent concept. Not affiliated with or endorsed by Apple.', 28, FG3, { anchor: 'middle' }), appear(t, 0.1, 0.8), 20) }
  ];
}

// ---------- PITCH ----------
function bigStat(t) {
  let s = '';
  s += fadeG(txt(W / 2, 300, 'Apps optimised for iPhone Duo', 36, FG2, { anchor: 'middle', weight: 500 }), appear(t, 0.2));
  const n = Math.round(400000 * ease(clamp((t - 0.5) / 1.6)));
  s += fadeG(txt(W / 2, 470, (n >= 400000 ? '400,000+' : n.toLocaleString('en-US')), 170, FG, { anchor: 'middle', weight: 600, family: DISPLAY, ls: -4 }), appear(t, 0.4));
  s += fadeG(txt(W / 2, 580, 'That’s under 20% of the App Store.', 52, ACC, { anchor: 'middle', weight: 600, family: DISPLAY, ls: -0.5 }), appear(t, 2.4));
  s += fadeG(txt(W / 2, 680, 'Apple’s Greg Joswiak, 4 December 2026, reported by Gizmodo', 26, FG2, { anchor: 'middle' }), appear(t, 3));
  return s;
}

function bullets(t, title, items, o = {}) {
  let s = fadeG(txt(160, 300, title, 72, FG, { weight: 600, family: DISPLAY, ls: -1.5 }), appear(t, 0.1), 20);
  const gap = o.gap || 130;
  items.forEach((it, i) => {
    const op = appear(t, 0.8 + i * (o.step || 0.7));
    const y = 430 + i * gap;
    s += fadeG(`<path d="M160 ${y - 52} H${W - 160}" stroke="${LINE}" stroke-width="1.5"/>` +
      txt(160, y, it[0], 38, FG, { weight: 600, family: DISPLAY, ls: -0.5 }) + (it[1] ? txt(760, y, it[1], 30, FG2) : ''), op, 16);
  });
  if (o.source) s += fadeG(txt(160, 880, o.source, 22, FG3), appear(t, 1.5));
  return s;
}

function pitchSegments() {
  return [
    { dur: 5, cap: '', draw: t =>
        fadeG(txt(W / 2, 440, 'The iPhone Duo folds.', 96, FG, { anchor: 'middle', weight: 600, family: DISPLAY, ls: -2 }), appear(t, 0.2, 0.7), 24) +
        fadeG(txt(W / 2, 570, 'Most apps don’t fold with it yet.', 60, FG2, { anchor: 'middle', weight: 500, family: DISPLAY, ls: -1 }), appear(t, 1.5, 0.7), 24) },

    { dur: 6.5, cap: 'Apple says more than 400,000 apps are optimised for iPhone Duo. That is still under a fifth of the App Store.', draw: bigStat },

    { dur: 8, cap: 'The rest show up as phone-sized apps in the middle of the big screen, with content running through the fold. Reports also mention double sidebars and menus that stay put.',
      draw: t => compare(t, { app: 'mail', pose: 'open', mode: 'before' }, { app: 'shop', pose: 'book', mode: 'before', showRegions: true }, { top: 160, boxH: 680, afterAt: 0.8, leftLabel: 'Not adapted: open', rightLabel: 'Not adapted: folded', rightColor: BAD }) + sourceLine('Behaviour described by Apple and by Gizmodo, 4 Dec 2026') },

    { dur: 8, cap: 'Apple has already shipped the fix. The iOS 27.1 SDK moves bars to the side, and new APIs handle the fold.',
      draw: t => bullets(t, 'The tools already exist', [
        ['iOS 27.1 SDK', 'Apps go edge to edge; toolbars and tab bars move to the side'],
        ['ArrangementView', 'Two views that rearrange themselves around the fold'],
        ['ReservedRegion', 'Tells a view where the camera and the fold are'],
        ['NavigationSplitView, TabView', 'Standard containers adapt on their own']], { source: 'Source: Apple developer documentation and Human Interface Guidelines' }) },

    { dur: 6, cap: 'So the gap isn’t the platform. It’s adoption: developers need to see what “adapted” looks like, and find what to change in their own code.',
      draw: t => fadeG(txt(W / 2, 430, 'The gap is adoption.', 96, FG, { anchor: 'middle', weight: 600, family: DISPLAY, ls: -2 }), appear(t, 0.2, 0.7), 24) +
        fadeG(txt(W / 2, 540, 'Show it. Then make it easy to fix.', 52, FG2, { anchor: 'middle', weight: 500, family: DISPLAY, ls: -0.5 }), appear(t, 1.4, 0.7), 24) },

    { dur: 9, cap: 'Creaseless is an open-source kit with three parts: a layout lab, a set of SwiftUI patterns, and a linter for the code Apple tells developers to change.',
      draw: t => bullets(t, 'Creaseless', [
        ['Layout lab', 'Before and after for mail, chat, maps and shopping, in five poses'],
        ['SwiftUI patterns', 'Built on Apple’s own APIs (untested until I have a Mac)'],
        ['duo-lint', 'Flags UIScreen.main, orientation and device checks; runs anywhere']], { gap: 140 }) },

    { dur: 8, cap: 'Here is the inbox, open and then folded like a book. The list and the email each keep to their own side of the fold.',
      draw: t => {
        const u = clamp((t - 2.5) / 1.4), f = r3(ease(u)), pose = u > 0 ? 'book' : 'open';
        return fadeG(badge(W / 2, 90, 'Adapted', GOOD) + device({ app: 'mail', pose, mode: 'after', fold: pose === 'book' ? Math.max(f, 0.01) : 1 }, 160, 150, W - 320, 780), appear(t, 0.1), 20);
      } },

    { dur: 8, cap: 'Next: test every pattern in Xcode’s iPhone Duo simulator, grow the library with developers, and enter Apple’s Swift Student Challenge in February.',
      draw: t => bullets(t, 'Next', [
        ['Test on the real simulator', 'Xcode 27.1 and Device Hub, every pose'],
        ['Grow the pattern library', 'More app types, with feedback from developers'],
        ['Swift Student Challenge 2027', 'Submissions open 8 to 28 February']], { gap: 140 }) },

    { dur: 6.5, cap: 'Built by Aadit Chandra, a computer science student at BITS Pilani Dubai. I’d love feedback from anyone building for iPhone Duo.',
      draw: t => fadeG(
        txt(W / 2, 380, 'Creaseless', 96, FG, { anchor: 'middle', weight: 600, family: DISPLAY, ls: -2 }) +
        txt(W / 2, 470, 'Aadit Chandra, computer science at BITS Pilani Dubai', 40, FG2, { anchor: 'middle' }) +
        txt(W / 2, 560, 'Feedback welcome from anyone building for iPhone Duo.', 34, ACC, { anchor: 'middle', weight: 500 }) +
        txt(W / 2, 640, 'Independent project. Not affiliated with or endorsed by Apple.', 26, FG3, { anchor: 'middle' }), appear(t, 0.1, 0.8), 20) },

    { dur: 6, cap: '',
      draw: t => fadeG(txt(140, 180, 'Sources', 54, FG, { weight: 600, family: DISPLAY }) + [
        'Gizmodo, 4 Dec 2026: report on iPhone Duo app optimisation (Greg Joswiak’s 400,000+ figure; under 20% of the App Store)',
        'Apple: Three steps to make your app shine on iPhone Duo (developer.apple.com/iphone-duo/prepare)',
        'Apple: Preparing your app for iPhone Duo (developer documentation)',
        'Apple Human Interface Guidelines: Designing for iPhone Duo',
        'Apple: ArrangementView and ReservedRegion (SwiftUI documentation)',
        'Apple: iPhone Duo tech specs (support.apple.com/en-us/148588)',
        'Apple: Swift Student Challenge (developer.apple.com/swift-student-challenge)'
      ].map((s, i) => block(140, 280 + i * 92, s, 28, FG2, 1640, { lh: 36 })).join(''), appear(t, 0.1, 0.6)) }
  ];
}

// ---------- renderer ----------
function frameSVG(seg, t, isFirst) {
  const fadeIn = isFirst ? 1 : clamp(t / 0.35), fadeOut = clamp((seg.dur - t) / 0.3);
  const op = r3(Math.min(fadeIn, fadeOut));
  S.resetIds();
  const body = seg.draw(t);
  const cap = seg.cap ? caption(seg.cap, r3(Math.min(clamp((t - 0.2) / 0.4), fadeOut))) : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><filter id="devshadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#000" flood-opacity="0.16"/></filter></defs><rect width="${W}" height="${H}" fill="${BG}"/><g opacity="${op}">${body}</g>${cap}${watermark()}</svg>`;
}

function toSrtTime(sec) {
  const ms = Math.round(sec * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`;
}

function render(name, segs, preview) {
  const dir = path.join(preview ? OUT : (process.env.FRAMES_DIR || OUT), preview ? 'preview' : `frames-${name}`);
  if (!preview) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const opts = { font: { loadSystemFonts: true, defaultFontFamily: FONT }, fitTo: { mode: 'width', value: W } };
  if (preview) {
    segs.forEach((seg, i) => {
      const png = new Resvg(frameSVG(seg, seg.dur * 0.8, i === 0), opts).render().asPng();
      fs.writeFileSync(path.join(dir, `${name}-${String(i).padStart(2, '0')}.png`), png);
    });
    console.log(`${name}: ${segs.length} preview stills in ${dir}`);
    return;
  }
  let frame = 0, last = null, lastFile = null, unique = 0, srt = '', n = 1, clock = 0;
  segs.forEach((seg, i) => {
    if (seg.cap) { srt += `${n++}\n${toSrtTime(clock + 0.2)} --> ${toSrtTime(clock + seg.dur - 0.1)}\n${seg.cap}\n\n`; }
    const frames = Math.round(seg.dur * FPS);
    for (let k = 0; k < frames; k++) {
      const svg = frameSVG(seg, k / FPS, i === 0);
      const hash = crypto.createHash('md5').update(svg).digest('hex');
      const file = path.join(dir, `f${String(frame).padStart(5, '0')}.png`);
      if (hash === last) fs.copyFileSync(lastFile, file);
      else { fs.writeFileSync(file, new Resvg(svg, opts).render().asPng()); unique++; last = hash; }
      lastFile = file; frame++;
    }
    clock += seg.dur;
    process.stdout.write(`\r${name}: segment ${i + 1}/${segs.length}, ${frame} frames (${unique} drawn)   `);
  });
  process.stdout.write('\n');
  const mp4 = path.join(OUT, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.png'),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', mp4]);
  fs.writeFileSync(path.join(OUT, `${name}.srt`), srt);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${name}: wrote ${mp4} (${clock.toFixed(1)} s)`);
}

const which = process.argv[2] || 'all', preview = process.argv.includes('--preview');
fs.mkdirSync(OUT, { recursive: true });
if (which === 'demo' || which === 'all') render('demo', demoSegments(), preview);
if (which === 'pitch' || which === 'all') render('pitch', pitchSegments(), preview);
