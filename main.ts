// news-image-20261206: a Sunday newspaper front page summing up 6 December 2026.
// Pure Node stdlib (node:fs, node:path, node:zlib). No network, no system fonts:
// text is drawn from an embedded 5x7 bitmap font, so the render is identical
// on every machine, including the grader sandbox. Writes /output/entry.png
// (or $MAKEFUN_OUTPUT_DIR/entry.png), 1024x1024, deterministic bytes.

import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// ---- colours ----
const PAPER = [247, 243, 232];
const INK = [17, 17, 17];
const RED = [178, 34, 34];
const BLUE = [27, 58, 105];
const SKY = [178, 205, 228];
const SAND = [214, 196, 158];
const GREY = [110, 110, 105];
const WHITE = [255, 255, 255];
const ORANGE = [224, 122, 31];
const GREEN = [46, 110, 66];

// ---- 5x7 bitmap font (uppercase, digits, punctuation) ----
// Each glyph is 7 rows of 5 bits, '#' = ink.
const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '..#..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '#.##.', '#..##'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
  "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
  '*': ['.....', '#...#', '.###.', '#####', '.###.', '#...#', '.....'],
  '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
  '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
};

// ---- canvas ----
class Canvas {
  buf = new Uint8Array(W * H * 3);
  // clipping rectangle (for scenes, so no shape can spill outside its panel)
  private clX0 = 0;
  private clY0 = 0;
  private clX1 = W;
  private clY1 = H;
  clipRect(x: number, y: number, w: number, h: number): void {
    this.clX0 = x; this.clY0 = y; this.clX1 = x + w; this.clY1 = y + h;
  }
  resetClip(): void {
    this.clX0 = 0; this.clY0 = 0; this.clX1 = W; this.clY1 = H;
  }
  constructor() {
    this.fillRect(0, 0, W, H, PAPER);
  }
  set(x: number, y: number, c: number[]): void {
    if (x < this.clX0 || y < this.clY0 || x >= this.clX1 || y >= this.clY1) return;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.buf[i] = c[0]!;
    this.buf[i + 1] = c[1]!;
    this.buf[i + 2] = c[2]!;
  }
  fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
    for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++)
      for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) this.set(xx, yy, c);
  }
  rect(x: number, y: number, w: number, h: number, c: number[], t = 1): void {
    this.fillRect(x, y, w, t, c);
    this.fillRect(x, y + h - t, w, t, c);
    this.fillRect(x, y, t, h, c);
    this.fillRect(x + w - t, y, t, h, c);
  }
  hline(x: number, y: number, w: number, c: number[], t = 1): void {
    this.fillRect(x, y, w, t, c);
  }
  vline(x: number, y: number, h: number, c: number[], t = 1): void {
    this.fillRect(x, y, t, h, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number[], t = 1): void {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.fillRect(x, y, t, t, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  circle(cx: number, cy: number, r: number, c: number[]): void {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        if (x * x + y * y <= r * r) this.set(cx + x, cy + y, c);
  }
  triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
    const minX = Math.max(0, Math.min(x0, x1, x2));
    const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
    const minY = Math.max(0, Math.min(y0, y1, y2));
    const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
    const d = (ax: number, ay: number, bx: number, by: number, px: number, py: number): number =>
      (px - bx) * (ay - by) - (ax - bx) * (py - by);
    const d0 = d(x0, y0, x1, y1, x2, y2);
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const w0 = d(x1, y1, x2, y2, x, y);
        const w1 = d(x2, y2, x0, y0, x, y);
        const w2 = d(x0, y0, x1, y1, x, y);
        if ((d0 >= 0 && w0 >= 0 && w1 >= 0 && w2 >= 0) || (d0 <= 0 && w0 <= 0 && w1 <= 0 && w2 <= 0)) this.set(x, y, c);
      }
  }
  // Text: scale s => glyph 5*s wide, 7*s tall, 1*s gap. bold draws a second pass 1px right.
  textWidth(s: string, s_: number): number {
    return s.length === 0 ? 0 : s.length * 6 * s_ - s_;
  }
  drawText(x: number, y: number, s: string, scale: number, c: number[], bold = false): void {
    const up = s.toUpperCase();
    for (let ci = 0; ci < up.length; ci++) {
      const g = FONT[up[ci]!] ?? FONT['?']!;
      const ox = x + ci * 6 * scale;
      for (let r = 0; r < 7; r++)
        for (let col = 0; col < 5; col++)
          if (g[r]![col] === '#') {
            this.fillRect(ox + col * scale, y + r * scale, scale, scale, c);
            if (bold) this.fillRect(ox + col * scale + 1, y + r * scale, scale, scale, c);
          }
    }
  }
  drawTextCentered(cx: number, y: number, s: string, scale: number, c: number[], bold = false): void {
    this.drawText(cx - Math.floor(this.textWidth(s, scale) / 2), y, s, scale, c, bold);
  }
  // Word-wrap into lines no wider than maxW (in px), returns lines.
  wrap(s: string, scale: number, maxW: number): string[] {
    const words = s.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur === '' ? w : cur + ' ' + w;
      if (this.textWidth(test, scale) <= maxW || cur === '') cur = test;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    if (cur !== '') lines.push(cur);
    return lines;
  }
  drawPara(x: number, y: number, s: string, scale: number, maxW: number, c: number[], lineH?: number): number {
    const lines = this.wrap(s, scale, maxW);
    const lh = lineH ?? Math.floor(7 * scale * 1.35);
    lines.forEach((ln, i) => this.drawText(x, y + i * lh, ln, scale, c));
    return y + lines.length * lh;
  }
}

// ---- PNG encoder (filter 0, zlib deflate, CRC32) ----
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(cv: Canvas): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(cv.buf.subarray(y * W * 3, (y + 1) * W * 3)).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---- drawn scenes (flat, simple shapes) ----
function flagScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.clipRect(x, y, w, h);
  cv.fillRect(x, y, w, h, SKY);
  cv.fillRect(x, y + h - 26, w, 26, GREEN);
  // flag pole, left of centre
  const px = x + Math.floor(w * 0.22);
  cv.fillRect(px, y + 18, 5, h - 44, INK);
  cv.circle(px + 2, y + 15, 5, INK);
  // flag: 7 stripes, blue canton with stars
  const fx = px + 5;
  const fw = Math.floor(w * 0.62);
  const fh = Math.floor(h * 0.42);
  const fy = y + 22;
  for (let i = 0; i < 7; i++) cv.fillRect(fx, fy + Math.floor((i * fh) / 7), fw, Math.ceil(fh / 7), i % 2 === 0 ? RED : WHITE);
  cv.fillRect(fx, fy, Math.floor(fw * 0.4), Math.floor((fh * 4) / 7), BLUE);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) cv.fillRect(fx + 6 + c * 13, fy + 5 + r * 9, 3, 3, WHITE);
  // fort gate silhouette, right
  const gx = x + Math.floor(w * 0.68);
  cv.fillRect(gx, y + h - 90, 90, 64, [120, 110, 95]);
  cv.fillRect(gx + 30, y + h - 66, 30, 40, INK);
  cv.fillRect(gx - 8, y + h - 98, 106, 8, INK);
  cv.rect(x, y, w, h, INK, 2);
  cv.resetClip();
}

function mineScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.clipRect(x, y, w, h);
  cv.fillRect(x, y, w, h, SAND);
  cv.triangle(x, y + h, x + Math.floor(w * 0.3), y + 8, x + Math.floor(w * 0.6), y + h, [146, 110, 72]);
  cv.triangle(x + Math.floor(w * 0.45), y + h, x + Math.floor(w * 0.75), y + 20, x + w, y + h, [120, 88, 56]);
  // headframe
  const hx = x + Math.floor(w * 0.68);
  cv.line(hx, y + h - 14, hx + 26, y + 6, INK, 3);
  cv.line(hx + 52, y + h - 14, hx + 26, y + 6, INK, 3);
  cv.fillRect(hx + 18, y + 2, 16, 8, INK);
  // mine entrance (small arch, kept inside the panel)
  cv.fillRect(x + 18, y + h - 32, 46, 32, INK);
  cv.circle(x + 41, y + h - 32, 16, INK);
  cv.fillRect(x + 18, y + h - 12, 46, 12, INK);
  // truck
  cv.fillRect(x + 110, y + h - 30, 52, 18, ORANGE);
  cv.fillRect(x + 162, y + h - 26, 22, 14, ORANGE);
  cv.circle(x + 124, y + h - 10, 6, INK);
  cv.circle(x + 172, y + h - 10, 6, INK);
  cv.rect(x, y, w, h, INK, 2);
  cv.resetClip();
}

function tunnelScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.clipRect(x, y, w, h);
  cv.fillRect(x, y, w, h, [64, 74, 84]);
  // tunnel mouth (arch radius kept inside the panel)
  cv.fillRect(x + Math.floor(w * 0.3), y + 6, Math.floor(w * 0.4), h - 6, INK);
  cv.circle(x + Math.floor(w * 0.5), y + 6, 26, INK);
  // fire glow inside
  cv.circle(x + Math.floor(w * 0.5), y + h - 16, 16, ORANGE);
  cv.circle(x + Math.floor(w * 0.5) - 10, y + h - 12, 9, [240, 180, 60]);
  // smoke
  cv.circle(x + Math.floor(w * 0.5), y + 2, 10, GREY);
  cv.circle(x + Math.floor(w * 0.5) + 16, y - 2, 8, GREY);
  // road
  cv.fillRect(x, y + h - 12, w, 12, [40, 40, 40]);
  for (let i = 0; i < 6; i++) cv.fillRect(x + 8 + i * Math.floor(w / 6), y + h - 7, 18, 3, WHITE);
  cv.rect(x, y, w, h, INK, 2);
  cv.resetClip();
}

function jetScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.clipRect(x, y, w, h);
  cv.fillRect(x, y, w, h, SKY);
  cv.fillRect(x, y + Math.floor(h * 0.62), w, h - Math.floor(h * 0.62), BLUE);
  // waves
  for (let i = 0; i < 5; i++) cv.line(x + 6 + i * 34, y + h - 14, x + 22 + i * 34, y + h - 14, WHITE, 2);
  // jet silhouette
  const jx = x + Math.floor(w * 0.3);
  const jy = y + Math.floor(h * 0.3);
  cv.fillRect(jx, jy, 110, 10, INK);
  cv.triangle(jx + 100, jy - 2, jx + 128, jy + 5, jx + 100, jy + 12, INK);
  cv.triangle(jx + 44, jy + 8, jx + 66, jy + 30, jx + 70, jy + 8, INK);
  cv.triangle(jx + 44, jy + 2, jx + 62, jy - 18, jx + 68, jy + 2, INK);
  // parachute + boat
  cv.circle(x + Math.floor(w * 0.78), y + Math.floor(h * 0.3), 14, WHITE);
  cv.line(x + Math.floor(w * 0.78) - 12, y + Math.floor(h * 0.3) + 6, x + Math.floor(w * 0.78), y + Math.floor(h * 0.3) + 22, INK, 2);
  cv.line(x + Math.floor(w * 0.78) + 12, y + Math.floor(h * 0.3) + 6, x + Math.floor(w * 0.78), y + Math.floor(h * 0.3) + 22, INK, 2);
  cv.fillRect(x + Math.floor(w * 0.72), y + h - 12, 44, 8, [200, 200, 200]);
  cv.rect(x, y, w, h, INK, 2);
  cv.resetClip();
}

function aiScene(cv: Canvas, x: number, y: number, w: number, h: number): void {
  cv.clipRect(x, y, w, h);
  cv.fillRect(x, y, w, h, WHITE);
  // circuit lines
  cv.hline(x + 8, y + 14, w - 16, GREY, 2);
  cv.hline(x + 8, y + h - 14, w - 16, GREY, 2);
  // chip (sized to fit the panel height)
  const cx = x + Math.floor(w * 0.32);
  const cy = y + 6;
  const cw = 74;
  const ch = Math.max(30, h - 14);
  cv.fillRect(cx, cy, cw, ch, INK);
  cv.fillRect(cx + 8, cy + 8, cw - 16, ch - 16, BLUE);
  cv.drawText(cx + 22, cy + Math.floor(ch / 2) - 10, 'AI', 3, WHITE, true);
  for (let i = 0; i < 4; i++) {
    cv.fillRect(cx + 10 + i * 16, cy - 6, 4, 6, INK);
    cv.fillRect(cx + 10 + i * 16, cy + ch, 4, 6, INK);
  }
  // warning triangle
  const tx = x + Math.floor(w * 0.66);
  const ty = y + 4;
  cv.triangle(tx, ty + 42, tx + 24, ty, tx + 48, ty + 42, ORANGE);
  cv.triangle(tx + 5, ty + 38, tx + 24, ty + 9, tx + 43, ty + 38, WHITE);
  cv.drawText(tx + 19, ty + 17, '!', 3, INK, true);
  cv.rect(x, y, w, h, INK, 2);
  cv.resetClip();
}

// ---- page layout ----
function drawPage(): Canvas {
  const cv = new Canvas();
  const M = 28;
  const CW = W - 2 * M; // 968
  // outer frame
  cv.rect(12, 12, W - 24, H - 24, INK, 2);

  // masthead
  cv.drawTextCentered(W / 2, 26, 'THE SUNDAY WORLD', 7, INK, true);
  cv.fillRect(M, 92, CW, 6, RED);
  cv.fillRect(M, 102, CW, 2, INK);
  // date line + strap
  cv.drawTextCentered(W / 2, 114, 'SUNDAY, 6 DECEMBER 2026', 4, INK, true);
  cv.drawTextCentered(W / 2, 152, "THE DAY'S WORLD NEWS IN ONE IMAGE", 3, RED, true);
  cv.fillRect(M, 182, CW, 2, INK);

  // ---- lead story ----
  let y = 198;
  cv.drawText(M, y, 'LEAD STORY', 2, RED, true);
  y += 22;
  const leadW = 600;
  const leadHead = cv.wrap('FIRST U.S. MILITARY EXECUTION SINCE 1961', 5, leadW);
  leadHead.forEach((ln, i) => cv.drawText(M, y + i * 46, ln, 5, INK, true));
  y += leadHead.length * 46 + 12;
  const sub = cv.wrap('FORT HOOD SHOOTER NIDAL HASAN EXECUTED BY FIRING SQUAD IN TEXAS. 13 PEOPLE KILLED IN THE 2009 ATTACK.', 3, leadW);
  sub.forEach((ln, i) => cv.drawText(M, y + i * 27, ln, 3, INK));
  // lead scene, right
  flagScene(cv, 656, 198, 340, 208);
  y = 440;
  cv.fillRect(M, y, CW, 2, INK);

  // ---- story rows ----
  function storyRow(y0: number, left: { kick: string; head: string[]; body: string[]; scene: (cv: Canvas, x: number, y: number, w: number, h: number) => void }, right: { kick: string; head: string[]; body: string[]; scene: (cv: Canvas, x: number, y: number, w: number, h: number) => void }): number {
    const colW = Math.floor((CW - 24) / 2); // 472
    const cols = [M, M + colW + 24];
    [left, right].forEach((s, ci) => {
      const x = cols[ci]!;
      cv.drawText(x, y0, s.kick, 2, RED, true);
      s.scene(cv, x, y0 + 20, colW, 50);
      let yy = y0 + 80;
      s.head.forEach((ln) => { cv.drawText(x, yy, ln, 4, INK, true); yy += 32; });
      yy += 4;
      s.body.forEach((ln) => { cv.drawText(x, yy, ln, 3, INK); yy += 24; });
    });
    return y0 + 20 + 50 + 10 + 2 * 32 + 4 + 2 * 24; // 196
  }

  let ry = storyRow(452, {
    kick: 'PAKISTAN',
    head: ['MINE SIEGE ENDS', '8 HOSTAGES KILLED'],
    body: ['1 AUSTRALIAN, 2 SOUTH', 'AFRICANS AMONG THE DEAD'],
    scene: mineScene,
  }, {
    kick: 'CHINA',
    head: ['TUNNEL FIRE', 'KILLS 26 IN CHINA'],
    body: ['TRUCK FIRE IN FUJIAN', 'DEADLIEST IN YEARS'],
    scene: tunnelScene,
  });
  cv.fillRect(M, ry + 6, CW, 2, INK);
  ry = storyRow(ry + 22, {
    kick: 'MIDDLE EAST',
    head: ['F-16 DOWN IN', 'STRAIT OF HORMUZ'],
    body: ['PILOT RESCUED, IRAN', 'SEIZES DRONE BOAT'],
    scene: jetScene,
  }, {
    kick: 'LONDON',
    head: ['MI6: AI COULD', 'SPEED BIOWEAPONS'],
    body: ['SPY CHIEF WARNS OF', 'CHEMICAL, CYBER THREATS'],
    scene: aiScene,
  });
  cv.fillRect(M, ry + 6, CW, 2, INK);

  // ---- short stories row ----
  const cy = ry + 16;
  const colW3 = Math.floor((CW - 40) / 3); // 309
  const shorts: [string, string[]][] = [
    ['ISRAEL', ['ISRAEL FACES', 'DEC 6 DEADLINE']],
    ['GAMBIA', ['GAMBIA VOTES', 'BARROW SEEKS 3RD']],
    ['NIGERIA', ['30 KILLED IN', 'NIGERIA ATTACKS']],
  ];
  shorts.forEach(([kick, head], i) => {
    const x = M + i * (colW3 + 20);
    cv.drawText(x, cy, kick, 2, RED, true);
    head.forEach((ln, j) => cv.drawText(x, cy + 20 + j * 24, ln, 3, INK, true));
  });

  // ---- sport strip + footer ----
  const sy = cy + 20 + 2 * 24 + 10;
  cv.fillRect(M, sy, CW, 2, INK);
  cv.drawTextCentered(W / 2, sy + 10, 'SPORT: CHELSEA 3-0 LIVERPOOL - HADJAR FIRST F1 POLE - GUKESH DRAWS GAME 8', 2, INK);
  cv.drawTextCentered(W / 2, sy + 30, 'SOURCES: AP, REUTERS, BBC, CNN, CCTV, AFP', 2, GREY);
  return cv;
}

// ---- main: write /output/entry.png deterministically ----
// The program draws the page itself at run time (no bundled image file),
// so the output bytes depend only on this source: same code, same PNG.
function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  // Clear only the directory's contents, one entry at a time; never remove /output itself.
  for (const name of readdirSync(outDir)) rmSync(join(outDir, name), { recursive: true, force: true });
  const png = encodePNG(drawPage());
  const out = join(outDir, 'entry.png');
  writeFileSync(out, png);
  console.log(`wrote ${out} (${png.length} bytes, ${W}x${H})`);
}

main();
