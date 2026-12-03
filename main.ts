// News front page for Thursday 3 December 2026 — "Sum up 3 December's world news in one image"
// (make.fun bounty news-image-20261203). Node 22, standard library only. Deterministic: the same
// bytes out on every run — no dates from the clock, no randomness, no network. Draws a 1024x1024
// newspaper front page (masthead + 6 stories + footer) with a hand-written 5x7 bitmap font and a
// hand-written PNG encoder, then writes it to /output/entry.png (or $MAKEFUN_OUTPUT_DIR).
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------------------------------------------------------------- canvas

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4); // RGBA, row-major

type RGB = [number, number, number];

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPixel(xx, yy, c);
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(W, Math.ceil(cx + r));
  const y1 = Math.min(H, Math.ceil(cy + r));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const dx = xx + 0.5 - cx;
      const dy = yy + 0.5 - cy;
      if (dx * dx + dy * dy <= r * r) setPixel(xx, yy, c);
    }
  }
}

// Scanline triangle fill.
function fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
    }
    if (xs.length < 2) continue;
    const xa = Math.max(0, Math.floor(Math.min(xs[0]!, xs[1]!)));
    const xb = Math.min(W - 1, Math.ceil(Math.max(xs[0]!, xs[1]!)));
    for (let x = xa; x <= xb; x++) setPixel(x, y, c);
  }
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  fillRect(x, y, t, h, c);
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows, 5 bits each (bit 4 = leftmost pixel), written out by hand.
// Uppercase, digits and punctuation only — the whole page is set in capitals.

const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31], '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8], '-': [0, 0, 0, 14, 0, 0, 0],
  "'": [4, 4, 8, 0, 0, 0, 0], '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4], ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8], '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8], '/': [1, 1, 2, 4, 8, 16, 16],
  '&': [12, 18, 20, 8, 21, 18, 13], '%': [25, 25, 2, 4, 8, 19, 19],
  '$': [4, 15, 20, 14, 5, 30, 4], '+': [0, 4, 4, 31, 4, 4, 0],
  '=': [0, 0, 31, 0, 31, 0, 0], '"': [10, 10, 10, 0, 0, 0, 0],
  '*': [0, 4, 21, 14, 21, 4, 0], '•': [0, 4, 14, 14, 14, 4, 0],
};

function textWidth(text: string, scale: number): number {
  // 5 px glyph + 1 px gap, last glyph no trailing gap.
  return text.length === 0 ? 0 : text.length * 6 * scale - scale;
}

function drawText(x: number, y: number, text: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const g = FONT[ch] ?? FONT['?']!;
    for (let row = 0; row < 7; row++) {
      const bits = g[row]!;
      for (let col = 0; col < 5; col++) {
        if (bits & (1 << (4 - col))) fillRect(cx + col * scale, y + row * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentred(cx: number, y: number, text: string, scale: number, c: RGB): void {
  drawText(cx - Math.floor(textWidth(text, scale) / 2), y, text, scale, c);
}

// Word-wrap to lines no wider than maxWidth px at the given scale.
function wrapText(text: string, maxWidth: number, scale: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur === '' ? w : cur + ' ' + w;
    if (textWidth(next, scale) <= maxWidth) {
      cur = next;
    } else {
      if (cur !== '') lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

function drawParagraph(x: number, y: number, text: string, maxWidth: number, scale: number, c: RGB, lineGap = 4): number {
  const lines = wrapText(text, maxWidth, scale);
  let yy = y;
  for (const line of lines) {
    drawText(x, yy, line, scale, c);
    yy += 7 * scale + lineGap;
  }
  return yy;
}

// ---------------------------------------------------------------- PNG encoder

const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc);
  return out;
}

function encodePNG(): Uint8Array {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  // Raw scanlines: filter byte 0 + RGBA per row.
  const raw = new Uint8Array(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// ---------------------------------------------------------------- palette

const PAPER: RGB = [246, 241, 227];
const INK: RGB = [20, 20, 20];
const RED: RGB = [176, 30, 30];
const BLUE: RGB = [31, 78, 121];
const GREY: RGB = [90, 90, 86];
const LIGHT_LINE: RGB = [180, 172, 150];

// ---------------------------------------------------------------- scenes

function sceneKyiv(x: number, y: number, w: number, h: number): void {
  const sky: RGB = [43, 58, 85];
  const bld: RGB = [24, 32, 48];
  const win: RGB = [245, 197, 66];
  fillRect(x, y, w, h, sky);
  // Distant skyline.
  const base = y + h;
  const towers: Array<[number, number, number]> = [
    [0, 62, 100], [70, 84, 88], [150, 58, 108], [230, 90, 80], [320, 66, 100],
    [420, 80, 92], [510, 60, 110], [600, 88, 84], [690, 64, 104], [780, 86, 88],
    [870, 62, 106],
  ];
  for (const [tx, tw, th] of towers) {
    fillRect(x + tx, base - th, tw, th, bld);
    for (let wy = base - th + 10; wy < base - 12; wy += 16) {
      for (let wx = x + tx + 8; wx < x + tx + tw - 8; wx += 16) {
        if ((wx * 7 + wy * 13) % 5 < 2) fillRect(wx, wy, 5, 7, win);
      }
    }
  }
  // Explosion over the centre tower: orange burst, yellow core, grey smoke.
  const ex = x + w * 0.42;
  const ey = y + h * 0.45;
  fillCircle(ex, ey, 30, [176, 60, 20]);
  fillCircle(ex, ey, 20, [232, 120, 30]);
  fillCircle(ex, ey, 11, [250, 200, 60]);
  fillTriangle(ex - 40, ey + 6, ex - 18, ey - 2, ex - 26, ey + 20, [232, 120, 30]);
  fillTriangle(ex + 18, ey - 4, ex + 42, ey - 12, ex + 30, ey + 10, [232, 120, 30]);
  fillCircle(ex - 26, ey - 30, 14, [120, 120, 118]);
  fillCircle(ex + 6, ey - 38, 16, [140, 140, 138]);
  fillCircle(ex + 30, ey - 26, 11, [110, 110, 108]);
  fillRect(x, base - 4, w, 4, [16, 20, 30]);
}

function sceneSea(x: number, y: number, w: number, h: number): void {
  // Strait of Hormuz: sky, sea, tanker, fireball, mine.
  fillRect(x, y, w, Math.floor(h * 0.42), [207, 227, 238]);
  fillRect(x, y + Math.floor(h * 0.42), w, h - Math.floor(h * 0.42), [31, 95, 139]);
  hline(x, y + Math.floor(h * 0.42), w, [255, 255, 255], 2);
  // Tanker: black hull, white superstructure, red funnel.
  const hullY = y + Math.floor(h * 0.62);
  fillRect(x + 60, hullY, 300, 16, [18, 18, 18]);
  fillTriangle(x + 60, hullY, x + 30, hullY + 16, x + 60, hullY + 16, [18, 18, 18]);
  fillRect(x + 250, hullY - 22, 52, 22, [240, 240, 235]);
  fillRect(x + 268, hullY - 34, 16, 12, [176, 30, 30]);
  // Fireball above the midship.
  const fx = x + 170;
  const fy = y + Math.floor(h * 0.36);
  fillCircle(fx, fy, 20, [232, 120, 30]);
  fillCircle(fx, fy, 12, [250, 200, 60]);
  fillCircle(fx - 16, fy - 14, 9, [120, 120, 118]);
  fillCircle(fx + 14, fy - 16, 9, [140, 140, 138]);
  // Sea mine: spiked dark circle in the water, right side.
  const mx = x + w - 70;
  const my = y + h - 16;
  fillCircle(mx, my, 9, [20, 20, 20]);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    fillTriangle(
      mx + Math.cos(a) * 8, my + Math.sin(a) * 8,
      mx + Math.cos(a + 0.35) * 8, my + Math.sin(a + 0.35) * 8,
      mx + Math.cos(a + 0.17) * 15, my + Math.sin(a + 0.17) * 15,
      [20, 20, 20],
    );
  }
  // Whitecaps.
  for (let i = 0; i < 6; i++) hline(x + 20 + i * 70, y + h - 8 - (i % 2) * 6, 34, [255, 255, 255], 2);
}

function sceneCapitol(x: number, y: number, w: number, h: number): void {
  // US Capitol dome, white on pale stone. Sized to fit a 70px-tall box.
  fillRect(x, y, w, h, [232, 226, 208]);
  const base = y + h - 8;
  const cx = x + Math.floor(w / 2);
  // Dome first: circle, lower half covered so only the cap shows.
  fillCircle(cx, base - 40, 18, [250, 250, 245]);
  fillRect(cx - 18, base - 40, 36, 18, [232, 226, 208]);
  fillRect(cx - 1, base - 62, 2, 4, [250, 250, 245]);
  // Entablature, columns, steps.
  fillRect(x + 70, base - 44, w - 140, 4, [250, 250, 245]);
  for (let i = 0; i < 7; i++) fillRect(x + 90 + i * 48, base - 40, 14, 20, [250, 250, 245]);
  fillRect(x + 70, base - 20, w - 140, 10, [250, 250, 245]);
  fillRect(x + 40, base - 10, w - 80, 10, [250, 250, 245]);
}

function sceneNepal(x: number, y: number, w: number, h: number): void {
  // Himalayas in rain.
  fillRect(x, y, w, h, [223, 233, 242]);
  const base = y + h - 6;
  const peaks: Array<[number, number, number, RGB]> = [
    [0, 150, 44, [107, 127, 149]], [120, 220, 54, [74, 93, 115]], [260, 340, 48, [107, 127, 149]],
    [330, 476, 42, [74, 93, 115]],
  ];
  for (const [px0, px1, ph, col] of peaks) {
    const apexX = Math.floor((px0 + px1) / 2);
    fillTriangle(x + px0, base, apexX + x, base - ph, x + px1, base, col);
    // Snow cap.
    fillTriangle(apexX + x - 14, base - ph + 16, apexX + x, base - ph, apexX + x + 14, base - ph + 16, [250, 250, 250]);
  }
  // Rain streaks.
  for (let i = 0; i < 26; i++) {
    const rx = x + 12 + ((i * 37) % (w - 24));
    const ry = y + 6 + ((i * 23) % 30);
    fillRect(rx, ry, 2, 10, [127, 163, 192]);
  }
  fillRect(x, base, w, 6, [90, 110, 90]);
}

function sceneRiyadh(x: number, y: number, w: number, h: number): void {
  // Office tower at dusk, debris burst at its crown.
  fillRect(x, y, w, Math.floor(h * 0.55), [232, 163, 76]);
  fillRect(x, y + Math.floor(h * 0.55), w, h - Math.floor(h * 0.55), [70, 58, 66]);
  const tx = x + Math.floor(w * 0.42);
  const tw = 64;
  const base = y + h - 4;
  fillRect(tx, y + 12, tw, base - (y + 12), [38, 44, 58]);
  for (let wy = y + 20; wy < base - 10; wy += 12) {
    for (let wx = tx + 8; wx < tx + tw - 8; wx += 14) {
      if ((wx + wy) % 3 === 0) fillRect(wx, wy, 6, 7, [250, 210, 110]);
    }
  }
  // Debris burst at the tower crown.
  const bx = tx + Math.floor(tw / 2);
  const by = y + 16;
  fillCircle(bx, by, 13, [232, 120, 30]);
  fillCircle(bx, by, 7, [250, 200, 60]);
  fillTriangle(bx - 22, by - 2, bx - 7, by - 7, bx - 10, by + 7, [232, 120, 30]);
  fillTriangle(bx + 8, by - 7, bx + 24, by - 3, bx + 12, by + 5, [232, 120, 30]);
  fillCircle(bx - 12, by - 10, 6, [120, 120, 118]);
  fillCircle(bx + 10, by - 10, 6, [140, 140, 138]);
  // Second, lower tower silhouette.
  fillRect(x + w - 90, y + 30, 46, base - (y + 30), [52, 58, 72]);
}

function sceneBallot(x: number, y: number, w: number, h: number): void {
  // Ballot box with a paper ballot and a check mark.
  fillRect(x, y, w, h, [228, 222, 204]);
  const bx = x + Math.floor(w / 2) - 52;
  const by = y + h - 46;
  fillRect(bx, by, 104, 38, [31, 78, 121]);
  fillRect(bx - 6, by - 8, 116, 8, [24, 62, 98]);
  fillRect(bx + 22, by - 8, 60, 3, [10, 10, 10]);
  // Ballot paper above the slot.
  fillRect(bx + 30, y + 12, 44, 34, [255, 255, 255]);
  hline(bx + 36, y + 22, 32, INK, 2);
  hline(bx + 36, y + 30, 32, INK, 2);
  hline(bx + 36, y + 38, 20, INK, 2);
  // Check mark on the box front, in white.
  fillTriangle(bx + 22, by + 22, bx + 32, by + 30, bx + 28, by + 34, [255, 255, 255]);
  fillTriangle(bx + 32, by + 30, bx + 56, by + 8, bx + 62, by + 12, [255, 255, 255]);
  fillTriangle(bx + 28, by + 34, bx + 56, by + 8, bx + 62, by + 12, [255, 255, 255]);
}

// ---------------------------------------------------------------- layout

const M = 28; // margin
const CW = W - 2 * M; // content width = 968

function kicker(x: number, y: number, text: string): void {
  drawText(x, y, text, 2, RED);
  hline(x, y + 18, textWidth(text, 2), RED, 2);
}

function storyCell(x: number, y: number, w: number, scene: (x: number, y: number, w: number, h: number) => void, kick: string, head: string, deck: string): void {
  scene(x, y, w, 70);
  kicker(x, y + 78, kick);
  drawParagraph(x, y + 102, head, w, 3, INK, 4);
  drawParagraph(x, y + 102 + wrapText(head, w, 3).length * 25, deck, w, 2, GREY, 4);
}

function drawPage(): void {
  fillRect(0, 0, W, H, PAPER);

  // Masthead.
  hline(M, 28, CW, INK, 3);
  hline(M, 34, CW, INK, 1);
  drawTextCentred(W / 2, 46, 'THE WORLD TODAY', 6, INK);
  drawTextCentred(W / 2, 100, 'THURSDAY, 3 DECEMBER 2026', 3, INK);
  hline(M, 130, CW, INK, 4);

  // Lead: Ukraine.
  kicker(M, 148, 'UKRAINE');
  drawText(M, 172, 'RUSSIAN STRIKES KILL 25 ACROSS UKRAINE', 4, INK);
  drawParagraph(M, 208, "Shopping centre hit in Kyiv and the German embassy damaged as Berlin summons Moscow's envoy", CW, 2, GREY, 4);
  sceneKyiv(M, 252, CW, 120);
  hline(M, 386, CW, INK, 2);

  // Grid 2x2.
  const gw = Math.floor((CW - 16) / 2); // 476
  const row1 = 400;
  const row2 = 596;
  storyCell(M, row1, gw, sceneSea, 'STRAIT OF HORMUZ', 'TANKER EXPLODES ON SEA MINE', 'Blast and fire as tanker leaves strait by unauthorized route');
  storyCell(M + gw + 16, row1, gw, sceneCapitol, 'WASHINGTON', 'SENATE PASSES EPSTEIN FILES BILL', 'Unanimous vote, a day after the House passed it 419-4');
  storyCell(M, row2, gw, sceneNepal, 'NEPAL', 'NEARLY 4,000 FLOOD MISSING DECLARED DEAD', 'August flood toll nearly doubles to 5,366');
  storyCell(M + gw + 16, row2, gw, sceneRiyadh, 'RIYADH', 'HOUTHI MISSILE DEBRIS INJURES FOUR', 'Debris hits office tower after interception');
  hline(M, 786, CW, INK, 2);

  // Bottom strip: Israel.
  sceneBallot(M, 800, 200, 100);
  const tx = M + 216;
  const tw = W - M - tx; // 752
  kicker(tx, 806, 'ISRAEL');
  drawText(tx, 830, 'EISENKOT BACK ON TRACK TO OUST NETANYAHU', 3, INK);
  drawText(tx, 862, 'Allies break ranks over coalition relying on Arab factions', 2, GREY);
  hline(M, 914, CW, INK, 2);

  // Footer: also-ran + date.
  drawParagraph(M, 928, 'ALSO: Nvidia chief faces Senate hearing on China chips  •  Nobel Peace Prize chair ousted  •  100+ feared dead as migrant boat sinks off Mauritania', CW, 2, GREY, 4);
  drawTextCentred(W / 2, 972, 'THURSDAY 3 DECEMBER 2026', 2, INK);
}

// ---------------------------------------------------------------- entrypoint

drawPage();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);
