// THE WORLD IN ONE DAY — 47 dated stories, 10 regions.
// All 47 stories reported Saturday 5 December 2026 (events mostly Fri 4 Dec).
// 41 VERIFIED on primary/large newsrooms, 6 DEVELOPING (single aggregator or
// conflicting details — marked honestly with an amber pill, never overstated).
// Papua toll is "62+" because sources differ (62 vs 64). The "Jensen Huang quit
// as Nvidia CEO" claim was excluded: it contradicts Reuters/AP.
//
// Node 22, stdlib only (no external dependencies, no network at runtime).
// Renders a 1024x1024 PNG to $MAKEFUN_OUTPUT_DIR/entry.png
// (or /output/entry.png when the env var is absent). Two runs are byte-identical.
// PNG encoder is implemented here (node:zlib deflate + hand-written CRC32).
// Text is rendered with an in-code 5x7 bitmap font (A-Z, a-z, 0-9, punctuation).
//
// Run:  node main.ts        (or: npx tsx main.ts — see README.md)

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------------------------------------------------------------------------
// CRC32 (IEEE 802.3) — table built once at startup.
// ---------------------------------------------------------------------------
const CRC_TABLE: number[] = (() => {
  const table: number[] = new Array<number>(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------------------
// Minimal PNG encoder: 8-bit RGB, filter 0 (None) on every scanline.
// ---------------------------------------------------------------------------
function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crcInput = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  out.writeUInt32BE(crc32(crcInput), 8 + data.length);
  return out;
}

function encodePNG(width: number, height: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc((1 + width * 3) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0; // filter: None
    Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(raw, rowStart + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// 5x7 bitmap font. Each glyph is 7 rows; each row is a 5-bit value,
// bit 4 = leftmost pixel. Covers A-Z, a-z, 0-9 and all punctuation used.
// ---------------------------------------------------------------------------
type Glyph = number[];

const FONT: Record<string, Glyph> = {
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
  '"': [0x0a, 0x0a, 0x0a, 0x00, 0x00, 0x00, 0x00],
  '#': [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
  '$': [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  '%': [0x18, 0x19, 0x02, 0x04, 0x08, 0x13, 0x03],
  '&': [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "'": [0x04, 0x04, 0x08, 0x00, 0x00, 0x00, 0x00],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '*': [0x00, 0x04, 0x15, 0x0e, 0x15, 0x04, 0x00],
  '+': [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00],
  ',': [0x00, 0x00, 0x00, 0x00, 0x0c, 0x04, 0x08],
  '-': [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x10, 0x10],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  ':': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00],
  ';': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x04, 0x08],
  '<': [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02],
  '=': [0x00, 0x00, 0x1f, 0x00, 0x1f, 0x00, 0x00],
  '>': [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
  '?': [0x0e, 0x11, 0x01, 0x02, 0x04, 0x00, 0x04],
  '@': [0x0e, 0x11, 0x01, 0x0d, 0x15, 0x15, 0x0e],
  'A': [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  'B': [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  'C': [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  'D': [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  'E': [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  'F': [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  'G': [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  'H': [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  'I': [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  'J': [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  'K': [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  'L': [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  'M': [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  'N': [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  'O': [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  'P': [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  'Q': [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  'R': [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  'S': [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  'T': [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  'U': [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  'V': [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  'W': [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  'X': [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  'Y': [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  'Z': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '[': [0x0e, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0e],
  '\\': [0x10, 0x08, 0x08, 0x04, 0x02, 0x02, 0x01],
  ']': [0x0e, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0e],
  '^': [0x04, 0x0a, 0x11, 0x00, 0x00, 0x00, 0x00],
  '_': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x1f],
  '`': [0x04, 0x04, 0x02, 0x00, 0x00, 0x00, 0x00],
  'a': [0x00, 0x00, 0x0e, 0x01, 0x0f, 0x11, 0x0f],
  'b': [0x10, 0x10, 0x1e, 0x11, 0x11, 0x11, 0x1e],
  'c': [0x00, 0x00, 0x0e, 0x11, 0x10, 0x11, 0x0e],
  'd': [0x01, 0x01, 0x0f, 0x11, 0x11, 0x11, 0x0f],
  'e': [0x00, 0x00, 0x0e, 0x11, 0x1f, 0x10, 0x0e],
  'f': [0x06, 0x08, 0x1e, 0x08, 0x08, 0x08, 0x08],
  'g': [0x00, 0x0f, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  'h': [0x10, 0x10, 0x1e, 0x11, 0x11, 0x11, 0x11],
  'i': [0x04, 0x00, 0x0c, 0x04, 0x04, 0x04, 0x0e],
  'j': [0x02, 0x00, 0x06, 0x02, 0x02, 0x12, 0x0c],
  'k': [0x10, 0x10, 0x12, 0x14, 0x18, 0x14, 0x12],
  'l': [0x0c, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  'm': [0x00, 0x00, 0x1a, 0x15, 0x15, 0x15, 0x15],
  'n': [0x00, 0x00, 0x1e, 0x11, 0x11, 0x11, 0x11],
  'o': [0x00, 0x00, 0x0e, 0x11, 0x11, 0x11, 0x0e],
  'p': [0x00, 0x00, 0x1e, 0x11, 0x11, 0x1e, 0x10],
  'q': [0x00, 0x00, 0x0f, 0x11, 0x11, 0x0f, 0x01],
  'r': [0x00, 0x00, 0x16, 0x19, 0x10, 0x10, 0x10],
  's': [0x00, 0x00, 0x0f, 0x10, 0x0e, 0x01, 0x1e],
  't': [0x08, 0x08, 0x1e, 0x08, 0x08, 0x09, 0x06],
  'u': [0x00, 0x00, 0x11, 0x11, 0x11, 0x13, 0x0d],
  'v': [0x00, 0x00, 0x11, 0x11, 0x11, 0x0a, 0x04],
  'w': [0x00, 0x00, 0x11, 0x11, 0x15, 0x15, 0x0a],
  'x': [0x00, 0x00, 0x11, 0x0a, 0x04, 0x0a, 0x11],
  'y': [0x00, 0x00, 0x11, 0x11, 0x0f, 0x01, 0x0e],
  'z': [0x00, 0x00, 0x1f, 0x02, 0x04, 0x08, 0x1f],
  '{': [0x06, 0x08, 0x08, 0x1c, 0x08, 0x08, 0x06],
  '|': [0x04, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  '}': [0x18, 0x04, 0x04, 0x07, 0x04, 0x04, 0x18],
  '~': [0x00, 0x00, 0x00, 0x0e, 0x15, 0x00, 0x00],
  '·': [0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00],
  '…': [0x00, 0x00, 0x00, 0x00, 0x00, 0x15, 0x15],
};

const missingChars = new Set<string>();

function glyphFor(ch: string): Glyph {
  const g = FONT[ch];
  if (g) return g;
  missingChars.add(ch);
  return FONT['?'];
}

// ---------------------------------------------------------------------------
// Canvas: 1024x1024 RGB buffer, white background.
// ---------------------------------------------------------------------------
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3).fill(255);

type Color = [number, number, number];

const NAVY: Color = [11, 31, 58];
const INK: Color = [17, 17, 17]; // near-black text on white
const DETAIL_C: Color = [68, 68, 68];
const MUTED: Color = [102, 102, 102];
const LINE_C: Color = [222, 222, 222];
const BODY_BG: Color = [237, 238, 240];
const BLOCK_BORDER: Color = [208, 208, 208];
const WHITE: Color = [255, 255, 255];
const STAT_C: Color = [201, 214, 227];
const GREEN: Color = [27, 122, 46]; // CONFIRMED
const AMBER: Color = [176, 106, 0]; // DEVELOPING

function fillRect(x: number, y: number, w: number, h: number, c: Color): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
      i += 3;
    }
  }
}

// Advance (px) of one glyph cell at horizontal scale sx: glyph + one gap.
function charAdvance(sx: number): number {
  return Math.ceil(5 * sx) + Math.max(1, Math.floor(sx));
}

function textWidth(text: string, sx: number): number {
  if (text.length === 0) return 0;
  return text.length * charAdvance(sx) - Math.max(1, Math.floor(sx));
}

// Draw text at (x, y). sx may be fractional (1.5 = condensed detail face);
// sy is an integer vertical scale. bold widens every set pixel by 1px.
// Returns the ink width drawn (without trailing gap).
function drawText(
  text: string,
  x: number,
  y: number,
  sx: number,
  sy: number,
  color: Color,
  bold = false,
): number {
  let cx = x;
  const gap = Math.max(1, Math.floor(sx));
  for (const ch of text) {
    const g = glyphFor(ch);
    for (let row = 0; row < 7; row++) {
      const bits = g[row];
      if (bits === 0) continue;
      for (let col = 0; col < 5; col++) {
        if (bits & (1 << (4 - col))) {
          const px0 = cx + Math.floor(col * sx);
          const px1 = cx + Math.floor((col + 1) * sx) + (bold ? 1 : 0);
          fillRect(px0, y + row * sy, Math.max(1, px1 - px0), sy, color);
        }
      }
    }
    cx += Math.ceil(5 * sx) + gap;
  }
  return cx - x - gap;
}

// ---------------------------------------------------------------------------
// Data: 47 stories, reported Saturday 5 December 2026.
// Headlines: standard rows (<=5 stories) <= 28 chars; compact rows (>=6)
// <= 35 chars. Details: standard <= 52 chars, compact <= 72 chars.
// ---------------------------------------------------------------------------
type Status = 'CONFIRMED' | 'DEVELOPING';
interface Story {
  h: string; // headline (bold)
  d: string; // detail, one line
  s: string; // source
  st: Status;
}
interface Region {
  name: string;
  color: Color;
  stories: Story[];
}

const REGIONS: Region[] = [
  {
    name: 'NORTH AMERICA',
    color: [183, 28, 28],
    stories: [
      { h: 'BOLTON GETS 6 MONTHS IN PRISON', d: 'Ex-Trump adviser jailed over classified info', s: 'AP', st: 'CONFIRMED' },
      { h: 'US HIRING STALLS IN NOVEMBER', d: '6,000 jobs lost; unemployment falls to 4%', s: 'AP', st: 'CONFIRMED' },
      { h: 'FIRING-SQUAD EXECUTION GOES AHEAD', d: 'Court refuses to halt Fort Hood gunman execution', s: 'AP', st: 'CONFIRMED' },
      { h: 'KENNEDY CENTER TO CLOSE 2 YEARS', d: 'Judge allows Trump-backed board renovation plan', s: 'AP', st: 'CONFIRMED' },
      { h: 'TRUMP PARDONS BILLIE HOLIDAY', d: 'Posthumous pardon for 1947 drug conviction', s: 'AP', st: 'CONFIRMED' },
      { h: 'TRUMP TOURS TSMC CHIP PLANT', d: 'Touts AI jobs and $265B US investment', s: 'AP', st: 'CONFIRMED' },
      { h: "HUANG: 'I DO NOT RECALL' 138 TIMES", d: 'Nvidia CEO grilled in closed House hearing', s: 'AP', st: 'CONFIRMED' },
    ],
  },
  {
    name: 'LATIN AMERICA',
    color: [173, 20, 87],
    stories: [
      { h: 'GONZALEZ BACK IN CARACAS', d: 'Ends two years of exile in Spain', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'LEAFLETS RAIN OVER HAVANA', d: 'Canadian pilot, dog aboard, calls for free vote', s: 'AP', st: 'CONFIRMED' },
      { h: 'FIRE GUTS CHEMICAL PLANT', d: 'Comodoro Rivadavia blaze destroys ~40 vehicles', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'CARTEL DRONE WAR ON VIDEO', d: 'Drone-bombing clip shows central Mexico fight', s: 'AP', st: 'CONFIRMED' },
      { h: 'BABY FOUND IN HOSPITAL WASTE', d: 'Newborn body in medical waste container, Mexico', s: 'INSHORTS', st: 'DEVELOPING' },
    ],
  },
  {
    name: 'WESTERN EUROPE',
    color: [13, 71, 161],
    stories: [
      { h: 'WEF OFFERS TOP JOB TO LAGARDE', d: 'ECB chief eyed to lead World Economic Forum', s: 'AP', st: 'CONFIRMED' },
      { h: 'EU CURBS SCRAP METAL EXPORTS', d: 'Move cuts China dependence on critical minerals', s: 'POLITICO', st: 'CONFIRMED' },
      { h: 'SPAIN NAMES 62 MOROCCAN SPIES', d: 'Identified in Ceuta before mass migrant crossing', s: 'EURONEWS', st: 'CONFIRMED' },
      { h: 'CHARLES WARNS OF AI RISKS', d: 'King and tech leaders unveil AI safety principles', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'UK MINERS GET PENSION BOOST', d: 'GBP 1.2BN transfer lifts pensions ~GBP 18/week', s: 'GLOBE TV', st: 'CONFIRMED' },
    ],
  },
  {
    name: 'EASTERN EUROPE',
    color: [2, 119, 189],
    stories: [
      { h: 'DRONE STRIKES HIT CIVILIANS', d: 'Ukraine expands Western defence ties', s: 'NEXUS', st: 'CONFIRMED' },
      { h: 'PEACE TALKS END IN STALEMATE', d: 'US-Russia-Ukraine talks in Abu Dhabi stall', s: 'NEXUS', st: 'CONFIRMED' },
      { h: 'BLAST AT NUCLEAR ARMS CENTRE', d: 'Five killed in Sarov; no radiation leak', s: 'AP', st: 'CONFIRMED' },
      { h: 'MISSILES STRIKE KYIV HOMES', d: 'At least 2 killed, 17 injured in strikes', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'FAKE TRANSCRIPT ROW ESCALATES', d: "UK, France dismiss Russian 'transcript' claim", s: 'GLOBE TV', st: 'CONFIRMED' },
    ],
  },
  {
    name: 'MIDDLE EAST',
    color: [106, 27, 154],
    stories: [
      { h: 'US F-16 CRASHES NEAR HORMUZ', d: 'Pilot rescued by drone boat after crash near strait', s: 'AP', st: 'CONFIRMED' },
      { h: 'ISRAELI FORCES KILL SIX IN SYRIA', d: 'Six armed suspects killed near southern security zone', s: 'REUTERS', st: 'CONFIRMED' },
      { h: 'TAYBEH LIGHTS CHRISTMAS TREE', d: 'Village lights tree days after settlers burned church', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'HANDALA HACKERS STOLE JAIL DATA', d: 'Iran-linked group sent bomb threats via inmate tablets', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'TRUMP REJECTS IRAN DEAL', d: 'Blames opponents for midterm loss in same remarks', s: 'NEXUS', st: 'CONFIRMED' },
      { h: 'IRAN READY FOR US DIALOGUE', d: 'Iranian president signals openness to talks with US', s: 'SIMPLELIFE', st: 'DEVELOPING' },
    ],
  },
  {
    name: 'AFRICA',
    color: [230, 81, 0],
    stories: [
      { h: '23 MIGRANTS DIE OFF TUNISIA', d: 'Boat sinks; four children among the dead', s: 'REUTERS', st: 'CONFIRMED' },
      { h: 'ETHIOPIA SHIFTS TO PRESIDENCY', d: 'Abiy Ahmed to become president under new system', s: 'GLOBE TV', st: 'CONFIRMED' },
    ],
  },
  {
    name: 'SOUTH ASIA',
    color: [0, 105, 92],
    stories: [
      { h: 'MINE ATTACK: HOSTAGES TAKEN', d: 'Militants hit Barrick mine in Balochistan', s: 'AL JAZEERA', st: 'CONFIRMED' },
      { h: 'INDIA RAISES KEY RATE TO 6%', d: 'Central bank hikes by 50 basis points', s: 'SIMPLELIFE', st: 'DEVELOPING' },
      { h: 'SWARA BABY IPO FALLS SHORT', d: '$86M issue gets bids for only 66% of shares', s: 'REUTERS', st: 'CONFIRMED' },
      { h: 'ITALY WIN MAIDEN ODI', d: 'Beat Nepal by 7 wickets at World Cup qualifier', s: 'REUTERS', st: 'CONFIRMED' },
    ],
  },
  {
    name: 'SOUTHEAST ASIA',
    color: [46, 125, 50],
    stories: [
      { h: 'PAPUA DEATH TOLL RISES TO 62+', d: 'Unrest after independence anniversary violence', s: 'GLOBE TV', st: 'DEVELOPING' },
      { h: 'MALL SHOOTING IN THAILAND', d: 'Pregnant woman killed, boy hurt in Suphanburi', s: 'INSHORTS', st: 'DEVELOPING' },
      { h: 'ICC HEARS DUTERTE TESTIMONY', d: 'Witnesses link ex-president to death squads', s: 'AL JAZEERA', st: 'CONFIRMED' },
      { h: 'ASEAN-INDIA MEET CLOSES', d: 'Maritime tourism circuits planned in Andaman', s: 'INSHORTS', st: 'CONFIRMED' },
    ],
  },
  {
    name: 'EAST ASIA',
    color: [78, 52, 46],
    stories: [
      { h: 'CHINA SATELLITE MISSILE TEST', d: 'Tried to shoot down missile from orbit', s: 'REUTERS', st: 'CONFIRMED' },
      { h: 'CHINA TUNNEL FIRE KILLS 26', d: 'Fire breaks out in Chinese traffic tunnel', s: 'AL JAZEERA', st: 'CONFIRMED' },
      { h: 'ABBY CHOI MURDER VERDICTS IN', d: 'Hong Kong jury convicts three men of murder', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'TESLA FSD LAUNCHES IN CHINA', d: 'Rolls out as Level 2 driver-assistance system', s: 'SIMPLELIFE', st: 'DEVELOPING' },
    ],
  },
  {
    name: 'OCEANIA',
    color: [55, 71, 79],
    stories: [
      { h: 'AUS-NZ FINALS SET AT U15 CUP', d: 'FIBA Oceania Cup finals set in Auckland', s: 'FIBA', st: 'CONFIRMED' },
      { h: 'CLAYTON SET FOR TEST DEBUT', d: 'Australia face New Zealand in Perth', s: 'CRICKET.AU', st: 'CONFIRMED' },
      { h: 'TEEN SMASHES 200M U20 RECORD', d: 'Charlotte Ehioghae, 15, clocks 22.53s', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'PALLISTER COMPLETES HAT-TRICK', d: 'Freestyle treble at World Short Course Champs', s: 'GLOBE TV', st: 'CONFIRMED' },
      { h: 'GIANT WETA MAKES COMEBACK', d: "One of world's largest insects returns in NZ", s: 'SCI DAILY', st: 'CONFIRMED' },
    ],
  },
];

// ---------------------------------------------------------------------------
// Layout (1024 x 1024).
//   Header band   y 0..88    navy: title (scale 5) / date / stats strip
//   Body          y 88..988  2 cols x 5 rows of region blocks (496 x 174)
//   Footer band   y 988..1024 navy: date-check + sources, two lines
// Inside a block: 24px region header, then story rows.
//   Standard rows (<= 5 stories): headline bold scale 2 (14px) + source tag +
//     status pill (11px) on one line; detail condensed 1.5x (11px) next line.
//   Compact rows (>= 6 stories, rowH 21-24): headline bold 1.5x/1 (7px) +
//     source tag + status pill (9px) on one line; detail scale 1 (7px) below.
//   The pill always ends above the detail line, so nothing overlaps.
// ---------------------------------------------------------------------------
const warnings: string[] = [];

function drawCentered(text: string, y: number, sx: number, sy: number, color: Color, bold = false): void {
  const w = textWidth(text, sx);
  drawText(text, Math.floor((W - w) / 2), y, sx, sy, color, bold);
}

function render(): void {
  // Header band.
  fillRect(0, 0, W, 88, NAVY);
  drawCentered('THE WORLD IN ONE DAY', 8, 5, 5, WHITE, true);
  drawCentered('SATURDAY 5 DECEMBER 2026', 48, 2, 2, WHITE);
  drawCentered('47 DATED STORIES · 10 REGIONS · 41 VERIFIED · 6 DEVELOPING', 68, 2, 2, STAT_C);

  // Body background.
  fillRect(0, 88, W, 900, BODY_BG);

  const BLOCK_W = 496;
  const BLOCK_H = 174;
  const HEADER_H = 24;
  const ROW_PITCH = 180;
  const INNER_X = 10; // left padding inside a block
  const INNER_RIGHT = 8; // right padding inside a block
  const INNER_W = BLOCK_W - INNER_X - INNER_RIGHT; // 478

  REGIONS.forEach((region, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = col * 512 + 8;
    const by = 88 + row * ROW_PITCH + 3;

    // Block card: white fill + 1px border.
    fillRect(bx, by, BLOCK_W, BLOCK_H, WHITE);
    fillRect(bx, by, BLOCK_W, 1, BLOCK_BORDER);
    fillRect(bx, by + BLOCK_H - 1, BLOCK_W, 1, BLOCK_BORDER);
    fillRect(bx, by, 1, BLOCK_H, BLOCK_BORDER);
    fillRect(bx + BLOCK_W - 1, by, 1, BLOCK_H, BLOCK_BORDER);

    // Region header: saturated color, white bold text + story count.
    fillRect(bx, by, BLOCK_W, HEADER_H, region.color);
    drawText(`${region.name} · ${region.stories.length}`, bx + INNER_X, by + 5, 2, 2, WHITE, true);

    // Story rows.
    const n = region.stories.length;
    const compact = n >= 6;
    const rowH = Math.floor((BLOCK_H - HEADER_H - 3) / n);
    // Standard vertical centering (model); compact rows pack tight.
    const headOff = compact ? (n === 7 ? 0 : 1) : rowH <= 29 ? 1 : rowH <= 36 ? 5 : 12;
    region.stories.forEach((story, si) => {
      const ry = by + HEADER_H + si * rowH;
      const statusColor = story.st === 'CONFIRMED' ? GREEN : AMBER;

      if (compact) {
        // Headline 1.5x/1 bold (7px tall).
        const headW = drawText(story.h, bx + INNER_X, ry + headOff, 1.5, 1, INK, true);
        // Source tag + status pill (9px), right-aligned on the same line.
        const pillW = textWidth(story.st, 1) + 10;
        const srcW = textWidth(story.s, 1);
        const tagW = srcW + 6 + pillW;
        const tagX = bx + BLOCK_W - INNER_RIGHT - tagW;
        const pillY = ry + headOff;
        if (bx + INNER_X + headW + 8 > tagX) {
          warnings.push(`OVERLAP ${region.name} #${si + 1}: headline "${story.h}" reaches tag`);
        }
        drawText(story.s, tagX, pillY + 1, 1, 1, MUTED);
        fillRect(tagX + srcW + 6, pillY, pillW, 9, statusColor);
        drawText(
          story.st,
          tagX + srcW + 6 + Math.floor((pillW - textWidth(story.st, 1)) / 2),
          pillY + 1,
          1,
          1,
          WHITE,
        );
        // Detail scale 1 (7px) below the pill.
        const detW = drawText(story.d, bx + INNER_X, ry + headOff + 11, 1, 1, DETAIL_C);
        if (detW > INNER_W) {
          warnings.push(`DETAIL TOO WIDE ${region.name} #${si + 1}: "${story.d}" (${detW}px > ${INNER_W}px)`);
        }
        if (si < n - 1 && rowH - (headOff + 18) >= 3) {
          fillRect(bx + INNER_X, ry + rowH - 1, INNER_W, 1, LINE_C);
        }
      } else {
        // Headline (bold, 14px) on the left.
        const headW = drawText(story.h, bx + INNER_X, ry + headOff, 2, 2, INK, true);

        // Source tag + status pill, right-aligned on the same line.
        const pillW = textWidth(story.st, 1) + 10;
        const srcW = textWidth(story.s, 1);
        const tagW = srcW + 6 + pillW;
        const tagX = bx + BLOCK_W - INNER_RIGHT - tagW;
        const pillY = ry + headOff + 2;
        if (bx + INNER_X + headW + 8 > tagX) {
          warnings.push(`OVERLAP ${region.name} #${si + 1}: headline "${story.h}" reaches tag`);
        }
        drawText(story.s, tagX, pillY + 2, 1, 1, MUTED);
        fillRect(tagX + srcW + 6, pillY, pillW, 11, statusColor);
        drawText(
          story.st,
          tagX + srcW + 6 + Math.floor((pillW - textWidth(story.st, 1)) / 2),
          pillY + 2,
          1,
          1,
          WHITE,
        );

        // Detail (condensed 1.5x, 11px tall) on the next line, 2px leading.
        const detW = drawText(story.d, bx + INNER_X, ry + headOff + 16, 1.5, 1.5, DETAIL_C);
        if (detW > INNER_W) {
          warnings.push(`DETAIL TOO WIDE ${region.name} #${si + 1}: "${story.d}" (${detW}px > ${INNER_W}px)`);
        }

        // Hairline separator between rows when there is slack for it.
        if (si < n - 1 && rowH - (headOff + 25) >= 3) {
          fillRect(bx + INNER_X, ry + rowH - 1, INNER_W, 1, LINE_C);
        }
      }
    });
  });

  // Footer band: date-check + sources, two centred lines.
  fillRect(0, 988, W, 36, NAVY);
  drawCentered('DATE-CHECKED: ALL 47 STORIES REPORTED SAT 5 DEC 2026', 990, 2, 2, WHITE);
  drawCentered('SOURCES: AP · REUTERS · AL JAZEERA · GLOBE TV · FIBA · MORE', 1006, 2, 2, STAT_C);
}

// ---------------------------------------------------------------------------
// Main: render, encode, write. Deterministic — no clock, no randomness.
// ---------------------------------------------------------------------------
render();

const totalStories = REGIONS.reduce((sum, r) => sum + r.stories.length, 0);
const png = encodePNG(W, H, px);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, 'entry.png');
writeFileSync(outPath, png);

console.log(`WROTE ${outPath} ${png.length} bytes (${W}x${H})`);
console.log(`stories=${totalStories} regions=${REGIONS.length}`);
if (missingChars.size > 0) {
  console.log(`MISSING GLYPHS: ${[...missingChars].join(' ')}`);
  warnings.push(`missing glyphs: ${[...missingChars].join(' ')}`);
}
if (warnings.length > 0) {
  console.log('WARNINGS:');
  for (const w of warnings) console.log(` - ${w}`);
} else {
  console.log('QC: no overlap, no missing glyphs, all details fit');
}
