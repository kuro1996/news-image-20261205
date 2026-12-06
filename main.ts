// The World in One Day — Saturday 5 December 2026
// Pictorial newspaper, 1024x1024 PNG. Node 22, built-ins only (fs, zlib).
// Own PNG encoder + own 5x7 bitmap font. Deterministic: no time, no random.
import * as fs from "node:fs";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const img = Buffer.alloc(W * H * 4);

// ---------- color ----------
function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const CREAM = "#F7F3E8";
const NAVY = "#0F2A52";
const INK = "#1A1A1A";
const RED = "#C0392B";
const WHITE = "#FFFFFF";
const GOLD = "#D4A017";
const CARDLINE = "#D8CFB8";
const MAPSEA = "#D6EAF8";
const LAND = "#7A9A5B";
const MUTED = "#5D6D7E";

// ---------- pixels & primitives ----------
function setPx(x: number, y: number, rgb: [number, number, number]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  img[i] = rgb[0]; img[i + 1] = rgb[1]; img[i + 2] = rgb[2]; img[i + 3] = 255;
}
function fillRect(x: number, y: number, w: number, h: number, c: string): void {
  const rgb = hex(c);
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPx(xx, yy, rgb);
  }
}
function strokeRect(x: number, y: number, w: number, h: number, c: string): void {
  fillRect(x, y, w, 1, c);
  fillRect(x, y + h - 1, w, 1, c);
  fillRect(x, y, 1, h, c);
  fillRect(x + w - 1, y, 1, h, c);
}
function drawLine(x0: number, y0: number, x1: number, y1: number, c: string): void {
  const rgb = hex(c);
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPx(x, y, rgb);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function fillCircle(cx: number, cy: number, r: number, c: string): void {
  const rgb = hex(c);
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) setPx(x, cy + dy, rgb);
  }
}
function fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: string): void {
  const rgb = hex(c);
  const pts = [[x0, y0], [x1, y1], [x2, y2]].sort((a, b) => a[1] - b[1]);
  const ax = pts[0][0]; const ay = pts[0][1];
  const bx = pts[1][0]; const by = pts[1][1];
  const cx = pts[2][0]; const cy = pts[2][1];
  function edgeX(xa: number, ya: number, xb: number, yb: number, y: number): number {
    if (ya === yb) return xa;
    return xa + ((y - ya) * (xb - xa)) / (yb - ya);
  }
  for (let y = Math.ceil(ay); y <= Math.floor(cy); y++) {
    let xs: number[];
    if (y <= by) xs = [edgeX(ax, ay, bx, by, y), edgeX(ax, ay, cx, cy, y)];
    else xs = [edgeX(bx, by, cx, cy, y), edgeX(ax, ay, cx, cy, y)];
    xs.sort((a, b) => a - b);
    const xa = Math.ceil(xs[0]);
    const xb = Math.floor(xs[1]);
    for (let x = xa; x <= xb; x++) setPx(x, y, rgb);
  }
}
function fillPolygon(pts: [number, number][], c: string): void {
  const rgb = hex(c);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const x0 = pts[i][0]; const y0 = pts[i][1];
      const x1 = pts[(i + 1) % pts.length][0]; const y1 = pts[(i + 1) % pts.length][1];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.ceil(xs[k]);
      const xb = Math.floor(xs[k + 1]);
      for (let x = xa; x <= xb; x++) setPx(x, y, rgb);
    }
  }
}

// ---------- 5x7 bitmap font (bit 4 = leftmost column) ----------
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  "+": [0, 0x04, 0x04, 0x0e, 0x04, 0x04, 0],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "$": [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "#": [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
  "*": [0, 0x04, 0x15, 0x0e, 0x15, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  "_": [0, 0, 0, 0, 0, 0, 0x1f],
  "|": [0x04, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
};
function glyph(ch: string): number[] {
  const up = ch >= "a" && ch <= "z" ? ch.toUpperCase() : ch;
  return FONT[up] !== undefined ? FONT[up] : FONT[" "];
}
function textWidth(text: string, scale: number, spacing?: number): number {
  const sp = spacing === undefined ? scale : spacing;
  if (text.length === 0) return 0;
  return text.length * (5 * scale + sp) - sp;
}
function drawText(text: string, x: number, y: number, scale: number, c: string, spacing?: number): void {
  const rgb = hex(c);
  const sp = spacing === undefined ? scale : spacing;
  let cx = x;
  for (const ch of text) {
    const g = glyph(ch);
    for (let row = 0; row < 7; row++) {
      const bits = g[row];
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) {
          for (let dy = 0; dy < scale; dy++) {
            for (let dx = 0; dx < scale; dx++) {
              setPx(cx + col * scale + dx, y + row * scale + dy, rgb);
            }
          }
        }
      }
    }
    cx += 5 * scale + sp;
  }
}
function drawTextCentered(text: string, cx: number, y: number, scale: number, c: string, spacing?: number): void {
  drawText(text, cx - Math.floor(textWidth(text, scale, spacing) / 2), y, scale, c, spacing);
}
function wrapText(text: string, maxW: number, scale: number, spacing?: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? cur + " " + w : w;
    if (textWidth(trial, scale, spacing) <= maxW || !cur) {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- PNG encode ----------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

// ---------- content ----------
type Story = { t: string; dev?: boolean };
const LEADS: { h: string; s: string; src: string; dev?: boolean }[] = [
  { h: "F-16 CRASHES NEAR STRAIT OF HORMUZ", s: "PILOT RESCUED BY DRONE BOAT", src: "AP, AL JAZEERA" },
  { h: "PAPUA UNREST: DEATH TOLL 62+", s: "SOURCES DIFFER ON TOLL", src: "GLOBE TV, SMH - DEVELOPING", dev: true },
  { h: "BOLTON SENTENCED TO 6 MONTHS", s: "CLASSIFIED INFO CASE", src: "AP" },
  { h: "BLAST AT RUSSIAN NUCLEAR CENTRE", s: "5 DEAD, NO RADIATION LEAK", src: "AP" },
  { h: "CHINA SATELLITE FIRES AT MISSILE", s: "ORBITAL WEAPONS TEST", src: "REUTERS" },
];
const CARDS: { name: string; stories: Story[] }[] = [
  { name: "N. AMERICA", stories: [
    { t: "US JOBS: 6,000 LOST IN NOVEMBER" },
    { t: "FIRING-SQUAD EXECUTION TO GO AHEAD" },
    { t: "KENNEDY CENTER TO CLOSE 2 YEARS" },
    { t: "TRUMP PARDONS BILLIE HOLIDAY (1947)" },
    { t: "TRUMP TOUTS $265B TSMC AI INVESTMENT" },
    { t: "HUANG SAID 'I DO NOT RECALL' 138 TIMES" },
  ] },
  { name: "LATIN AMERICA", stories: [
    { t: "GONZALEZ RETURNS FROM EXILE IN SPAIN" },
    { t: "PILOT DROPS LEAFLETS OVER HAVANA" },
    { t: "FIRE RAVAGES CHEMICAL PLANT IN ARGENTINA" },
    { t: "DRONE-BOMB VIDEO SHOWS CARTEL WAR" },
    { t: "BABY'S BODY FOUND IN HOSPITAL WASTE", dev: true },
  ] },
  { name: "W. EUROPE", stories: [
    { t: "WEF OFFERS TOP JOB TO LAGARDE" },
    { t: "EU TO CURB SCRAP, MINERAL EXPORTS" },
    { t: "SPAIN IDENTIFIES 62 MOROCCAN SPIES" },
    { t: "KING CHARLES UNVEILS AI RISK PRINCIPLES" },
    { t: "UK MINERS PENSIONS UP 18 GBP A WEEK" },
  ] },
  { name: "E. EUROPE", stories: [
    { t: "DRONE STRIKES KILL CIVILIANS IN UKRAINE" },
    { t: "ABU DHABI TALKS END WITHOUT BREAKTHROUGH" },
    { t: "RUSSIAN MISSILES HIT KYIV HOMES, 2 DEAD" },
    { t: "UK, FRANCE CALL TRANSCRIPT A FAKE" },
  ] },
  { name: "MIDDLE EAST", stories: [
    { t: "ISRAELI FORCES KILL SIX IN SOUTH SYRIA" },
    { t: "TAYBEH LIGHTS TREE AFTER CHURCH BURNED" },
    { t: "HANDALA HACKERS STOLE US JAIL DATA" },
    { t: "TRUMP REJECTS IRAN DEAL" },
    { t: "IRAN PRESIDENT OPEN TO US DIALOGUE", dev: true },
  ] },
  { name: "AFRICA", stories: [
    { t: "23 MIGRANTS DIE AS BOAT SINKS OFF TUNISIA" },
    { t: "ETHIOPIA BACKS PRESIDENTIAL SYSTEM" },
  ] },
  { name: "S. ASIA", stories: [
    { t: "MILITANTS ATTACK BALOCHISTAN MINE" },
    { t: "INDIA RAISES KEY RATE TO 6 PERCENT", dev: true },
    { t: "SWARA BABY IPO GETS 66 PCT OF BIDS" },
    { t: "ITALY BEAT NEPAL IN MAIDEN ODI" },
  ] },
  { name: "SE ASIA", stories: [
    { t: "WOMAN KILLED IN THAILAND MALL SHOOTING", dev: true },
    { t: "ICC HEARS DUTERTE DEATH-SQUAD CLAIMS" },
    { t: "ASEAN-INDIA TOURISM MEET CLOSES" },
  ] },
  { name: "E. ASIA", stories: [
    { t: "TUNNEL FIRE IN CHINA KILLS 26" },
    { t: "HONG KONG JURY CONVICTS ABBY CHOI KILLERS" },
    { t: "TESLA FSD LAUNCHES IN CHINA", dev: true },
  ] },
  { name: "OCEANIA", stories: [
    { t: "AUS-NZ FINALS SET AT FIBA U15 CUP" },
    { t: "CLAYTON SET FOR TEST DEBUT IN PERTH" },
    { t: "EHIOGHAE, 15, BREAKS U20 200M RECORD" },
    { t: "PALLISTER COMPLETES FREESTYLE HAT-TRICK" },
    { t: "GIANT WETA MAKES COMEBACK IN NEW ZEALAND" },
  ] },
];

// ---------- lead illustrations ----------
function drawLeadIllo(i: number, x: number, y: number, w: number, h: number): void {
  if (i === 0) {
    // jet over sea: sky, sun, sea band, jet triangle, contrail
    fillRect(x, y, w, h, "#B9D7EA");
    fillCircle(x + 152, y + 18, 11, "#F4D03F");
    fillRect(x, y + 62, w, h - 62, "#2E86C1");
    drawLine(x, y + 66, x + 40, y + 62, WHITE);
    drawLine(x + 40, y + 62, x + 80, y + 66, WHITE);
    drawLine(x + 100, y + 68, x + 140, y + 64, WHITE);
    drawLine(x + 140, y + 64, x + 180, y + 68, WHITE);
    drawLine(x + 95, y + 30, x + 20, y + 30, WHITE);
    drawLine(x + 95, y + 32, x + 20, y + 32, WHITE);
    fillTriangle(x + 96, y + 18, x + 96, y + 42, x + 148, y + 30, NAVY);
    fillTriangle(x + 104, y + 34, x + 96, y + 54, x + 116, y + 38, NAVY);
    fillTriangle(x + 96, y + 18, x + 88, y + 12, x + 100, y + 26, NAVY);
  } else if (i === 1) {
    // fire + Papua coast: sand land, sea, flame triangles, smoke
    fillRect(x, y, w, h, "#E8C97A");
    fillRect(x, y + 58, w, h - 58, "#2E86C1");
    fillCircle(x + 30, y + 20, 8, "#95A5A6");
    fillCircle(x + 48, y + 14, 10, "#7F8C8D");
    fillTriangle(x + 70, y + 56, x + 84, y + 18, x + 98, y + 56, "#E67E22");
    fillTriangle(x + 90, y + 56, x + 104, y + 30, x + 118, y + 56, RED);
    fillTriangle(x + 112, y + 56, x + 126, y + 22, x + 140, y + 56, "#E67E22");
    fillRect(x, y + 56, w, 2, "#7A5A2E");
    drawLine(x + 20, y + 66, x + 60, y + 62, WHITE);
    drawLine(x + 120, y + 70, x + 160, y + 66, WHITE);
    fillRect(x + w - 31, y + 6, 25, 12, RED);
    drawText("DEV", x + w - 27, y + 8, 1, WHITE);
  } else if (i === 2) {
    // courthouse: grey sky, building, columns, pediment, gavel
    fillRect(x, y, w, h, "#D5D8DC");
    fillRect(x + 30, y + 30, 120, 54, MUTED);
    fillTriangle(x + 22, y + 30, x + 158, y + 30, x + 90, y + 8, NAVY);
    for (let k = 0; k < 4; k++) fillRect(x + 40 + k * 30, y + 36, 10, 42, WHITE);
    fillRect(x + 22, y + 78, 136, 6, NAVY);
    drawLine(x + 130, y + 44, x + 156, y + 66, "#7A5A2E");
    fillRect(x + 128, y + 38, 26, 10, "#7A5A2E");
  } else if (i === 3) {
    // blast: dark sky, starburst, flash, smoke
    fillRect(x, y, w, h, "#2C3E50");
    const cx = x + 90;
    const cy = y + 40;
    for (let a = 0; a < 12; a++) {
      const ang = (a * Math.PI) / 6;
      const r = a % 2 === 0 ? 34 : 22;
      drawLine(cx, cy, Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * r), GOLD);
    }
    fillCircle(cx, cy, 12, "#F4D03F");
    fillCircle(cx, cy, 6, WHITE);
    fillCircle(x + 30, y + 62, 9, "#95A5A6");
    fillCircle(x + 52, y + 66, 11, "#7F8C8D");
    fillCircle(x + 140, y + 64, 10, "#95A5A6");
  } else {
    // satellite: dark sky, stars, body + panels, missile trail
    fillRect(x, y, w, h, NAVY);
    const stars: [number, number][] = [[14, 10], [40, 22], [160, 12], [150, 40], [20, 48], [120, 66], [60, 70], [170, 58]];
    for (const s of stars) fillRect(x + s[0], y + s[1], 2, 2, WHITE);
    fillRect(x + 30, y + 34, 44, 10, "#2E86C1");
    fillRect(x + 78, y + 30, 26, 18, "#BDC3C7");
    fillRect(x + 108, y + 34, 44, 10, "#2E86C1");
    fillCircle(x + 91, y + 39, 4, GOLD);
    drawLine(x + 108, y + 48, x + 150, y + 70, RED);
    drawLine(x + 108, y + 50, x + 148, y + 70, RED);
    fillTriangle(x + 148, y + 62, x + 158, y + 74, x + 144, y + 74, RED);
  }
}

// ---------- map ----------
function ll(lon: number, lat: number): [number, number] {
  const mx = 16;
  const my = 270;
  const mw = 640;
  const mh = 108;
  return [mx + Math.round(((lon + 170) / 360) * mw), my + Math.round(((75 - lat) / 130) * mh)];
}
const CONTINENTS: [number, number][][] = [
  [[-168, 66], [-150, 70], [-130, 71], [-115, 68], [-100, 72], [-85, 70], [-80, 73], [-76, 62], [-70, 45], [-75, 35], [-81, 26], [-90, 21], [-97, 16], [-105, 20], [-110, 24], [-117, 32], [-125, 40], [-124, 48], [-140, 60], [-158, 58], [-165, 60]],
  [[-79, 9], [-70, 11], [-60, 8], [-52, 4], [-44, -3], [-35, -8], [-40, -20], [-48, -27], [-58, -35], [-65, -45], [-70, -52], [-73, -40], [-72, -25], [-77, -12], [-81, -5], [-80, 3]],
  [[-17, 15], [-10, 31], [-5, 35], [10, 37], [20, 32], [30, 31], [35, 28], [40, 15], [48, 11], [51, 12], [44, 0], [40, -10], [36, -20], [32, -29], [26, -34], [19, -35], [15, -27], [12, -18], [13, -10], [9, -1], [9, 4], [-8, 4], [-13, 8], [-17, 12]],
  [[-9, 37], [-9, 43], [-2, 48], [0, 50], [3, 53], [8, 57], [10, 59], [18, 56], [21, 55], [24, 58], [28, 60], [30, 62], [25, 65], [20, 68], [15, 70], [25, 71], [30, 70], [35, 68], [40, 64], [38, 58], [33, 55], [30, 50], [28, 45], [23, 40], [19, 42], [12, 44], [8, 44], [3, 43], [-2, 37]],
  [[38, 58], [42, 64], [50, 68], [60, 69], [70, 72], [80, 73], [90, 75], [105, 77], [120, 73], [135, 72], [150, 70], [162, 66], [170, 66], [178, 65], [170, 60], [162, 58], [158, 52], [150, 45], [142, 42], [138, 38], [132, 35], [127, 34], [122, 30], [120, 25], [115, 20], [110, 12], [105, 8], [100, 7], [98, 12], [94, 17], [90, 22], [86, 20], [80, 15], [77, 8], [75, 12], [70, 20], [66, 25], [60, 25], [56, 26], [52, 26], [48, 29], [44, 29], [42, 35], [40, 40], [38, 45]],
  [[114, -22], [122, -14], [130, -12], [136, -12], [142, -11], [146, -14], [150, -20], [153, -27], [150, -37], [146, -39], [140, -38], [135, -35], [129, -32], [124, -33], [118, -35], [114, -30], [113, -26]],
];
const PINS: { n: number; lon: number; lat: number }[] = [
  { n: 1, lon: -100, lat: 45 },
  { n: 2, lon: -60, lat: -15 },
  { n: 3, lon: 10, lat: 50 },
  { n: 4, lon: 30, lat: 55 },
  { n: 5, lon: 45, lat: 30 },
  { n: 6, lon: 20, lat: 5 },
  { n: 7, lon: 78, lat: 22 },
  { n: 8, lon: 105, lat: 10 },
  { n: 9, lon: 115, lat: 35 },
  { n: 10, lon: 135, lat: -25 },
];
const LEGEND: string[] = [
  "1 N. AMERICA (6)", "2 LATIN AMERICA (5)", "3 W. EUROPE (5)", "4 E. EUROPE (4)", "5 MID. EAST (5)",
  "6 AFRICA (2)", "7 S. ASIA (4)", "8 SE ASIA (3)", "9 E. ASIA (3)", "10 OCEANIA (5)",
];

// ---------- draw ----------
fillRect(0, 0, W, H, CREAM);

// masthead y 0..64
fillRect(0, 0, W, 64, NAVY);
drawTextCentered("THE WORLD IN ONE DAY", 512, 6, 4, WHITE);
drawTextCentered("SATURDAY 5 DECEMBER 2026", 512, 40, 2, WHITE);
fillRect(0, 62, W, 2, GOLD);

// 5 lead tiles y 64..264, each 192 wide, gap 8
for (let i = 0; i < 5; i++) {
  const tx = 16 + i * 200;
  const ty = 64;
  fillRect(tx, ty, 192, 200, WHITE);
  strokeRect(tx, ty, 192, 200, "#C9BFA5");
  drawLeadIllo(i, tx + 6, ty + 6, 180, 84);
  const lines = wrapText(LEADS[i].h, 180, 2);
  let ly = ty + 96;
  for (const ln of lines) {
    drawText(ln, tx + 6, ly, 2, INK);
    ly += 16;
  }
  drawText(LEADS[i].s, tx + 6, ly + 4, 1, MUTED);
  drawText(LEADS[i].src, tx + 6, ly + 15, 1, LEADS[i].dev ? RED : MUTED);
}

// map panel y 270..378 (x 16..656) + legend (x 664..1008)
fillRect(16, 270, 640, 108, MAPSEA);
strokeRect(16, 270, 640, 108, "#9DB8C4");
for (const poly of CONTINENTS) {
  fillPolygon(poly.map((p) => ll(p[0], p[1])), LAND);
}
for (const p of PINS) {
  const xy = ll(p.lon, p.lat);
  fillCircle(xy[0], xy[1], 9, WHITE);
  fillCircle(xy[0], xy[1], 8, NAVY);
  drawTextCentered(String(p.n), xy[0], xy[1] - 3, 1, WHITE);
}
fillRect(664, 270, 344, 108, WHITE);
strokeRect(664, 270, 344, 108, "#9DB8C4");
drawText("REGIONS", 676, 276, 2, NAVY);
for (let k = 0; k < 10; k++) {
  const col = k < 5 ? 676 : 848;
  const row = k % 5;
  drawText(LEGEND[k], col, 298 + row * 14, 1, INK);
}
drawText("NUMBER IN ( ) = STORIES", 676, 368, 1, MUTED);

// region cards: 2 cols x 5 rows, card 492x115, gap 8/6, y 384..984
for (let r = 0; r < 5; r++) {
  for (let c = 0; c < 2; c++) {
    const idx = r * 2 + c;
    const card = CARDS[idx];
    const cx = 16 + c * 500;
    const cy = 384 + r * 121;
    fillRect(cx, cy, 492, 115, WHITE);
    strokeRect(cx, cy, 492, 115, CARDLINE);
    const header = card.name + " (" + card.stories.length + ")";
    drawText(header, cx + 8, cy + 3, 2, NAVY);
    if (card.stories.some((s) => s.dev)) {
      fillRect(cx + 492 - 8 - 25, cy + 4, 25, 12, RED);
      drawText("DEV", cx + 492 - 8 - 21, cy + 6, 1, WHITE);
    }
    let sy = cy + 20;
    for (const st of card.stories) {
      if (st.dev) {
        fillRect(cx + 8, sy + 4, 6, 6, RED);
        drawText(st.t, cx + 18, sy, 2, RED, 1);
      } else {
        drawText(st.t, cx + 8, sy, 2, INK, 1);
      }
      sy += 16;
    }
  }
}

// footer y 984..1024
fillRect(0, 984, W, 40, NAVY);
drawTextCentered("47 STORIES TRACKED | 41 VERIFIED | 6 DEVELOPING - SOURCES: AP, REUTERS, AL JAZEERA, GLOBE TV, FIBA, CRICKET.COM.AU, EURONEWS, POLITICO", 512, 991, 1, WHITE);
drawTextCentered("PAPUA TOLL 62+ (SOURCES DIFFER)", 512, 1004, 1, WHITE);

// ---------- self-checks ----------
const cardStories = CARDS.reduce((n, cd) => n + cd.stories.length, 0);
const total = LEADS.length + cardStories;
const devCount = LEADS.filter((l) => l.dev).length + CARDS.reduce((n, cd) => n + cd.stories.filter((s) => s.dev).length, 0);
console.log("stories: leads=" + LEADS.length + " cards=" + cardStories + " total=" + total + " developing=" + devCount);
if (total !== 47) throw new Error("story count must be 47, got " + total);
if (devCount !== 6) throw new Error("developing count must be 6, got " + devCount);

// ---------- PNG encode ----------
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0;
  for (let x = 0; x < W; x++) {
    const si = (y * W + x) * 4;
    const di = y * (1 + W * 3) + 1 + x * 3;
    raw[di] = img[si];
    raw[di + 1] = img[si + 1];
    raw[di + 2] = img[si + 2];
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 2;
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
fs.mkdirSync("/output", { recursive: true });
fs.writeFileSync("/output/entry.png", png);
console.log("wrote /output/entry.png " + png.length + " bytes");
