// The World in One Day — Saturday 5 December 2026
// Node 22, stdlib only. Renders 47 dated world-news stories into one 1024x1024 PNG.
// Run: node main.ts  ->  /output/entry.png (then copy to entry.png in the repo root)
const fs = require('node:fs');
const zlib = require('node:zlib');

const W = 1024;
const H = 1024;
const img = Buffer.alloc(W * H * 4, 255); // RGBA, opaque white

const NAVY = [16, 38, 63];
const INK = [24, 24, 24];
const GRAY = [107, 114, 128];
const BAND = [233, 238, 243];
const AMBER = [245, 158, 11];
const SUBTLE = [184, 198, 214];
const RULE = [209, 213, 219];
const WHITE = [255, 255, 255];

function setPx(x, y, c) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = (y * W + x) * 4;
  img[i] = c[0];
  img[i + 1] = c[1];
  img[i + 2] = c[2];
  img[i + 3] = 255;
}

function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      setPx(xx, yy, c);
    }
  }
}

// 5x7 bitmap font. Each glyph is 7 rows; each row is a 5-bit value (bit 4 = leftmost pixel).
const FONT = {
  'A': [0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
  'B': [0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E],
  'C': [0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E],
  'D': [0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E],
  'E': [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F],
  'F': [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10],
  'G': [0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F],
  'H': [0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
  'I': [0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E],
  'J': [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0C],
  'K': [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  'L': [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F],
  'M': [0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11],
  'N': [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  'O': [0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
  'P': [0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10],
  'Q': [0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D],
  'R': [0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11],
  'S': [0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E],
  'T': [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  'U': [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
  'V': [0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04],
  'W': [0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0A],
  'X': [0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11],
  'Y': [0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04],
  'Z': [0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F],
  '0': [0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E],
  '1': [0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E],
  '2': [0x0E, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1F],
  '3': [0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E],
  '4': [0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02],
  '5': [0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E],
  '6': [0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E],
  '7': [0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E],
  '9': [0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 0x0C, 0x0C],
  ',': [0, 0, 0, 0, 0x0C, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  '-': [0, 0, 0, 0x0E, 0, 0, 0],
  '·': [0, 0, 0x0C, 0x0C, 0, 0, 0],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '%': [0x19, 0x1A, 0x02, 0x04, 0x08, 0x0B, 0x13],
  '+': [0, 0x04, 0x04, 0x1F, 0x04, 0x04, 0],
  '£': [0x06, 0x09, 0x08, 0x0E, 0x08, 0x09, 0x0F],
  ':': [0, 0x0C, 0x0C, 0, 0x0C, 0x0C, 0],
  ';': [0, 0x0C, 0x0C, 0, 0x0C, 0x04, 0x08],
  '?': [0x0E, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  '&': [0x0C, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0D],
  '=': [0, 0, 0x1F, 0, 0x1F, 0, 0],
  '$': [0x04, 0x0F, 0x14, 0x0E, 0x05, 0x1E, 0x04],
  '"': [0x0A, 0x0A, 0, 0, 0, 0, 0],
};

function textWidth(s, scale) {
  if (!s) return 0;
  return s.length * (5 * scale + scale) - scale;
}

function drawText(x, y, s, scale, color, bold) {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] || FONT[' '];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      if (!row) continue;
      for (let c = 0; c < 5; c++) {
        if (row & (1 << (4 - c))) {
          fillRect(cx + c * scale, y + r * scale, scale + (bold ? 1 : 0), scale, color);
        }
      }
    }
    cx += 5 * scale + scale;
  }
}

function drawTextCenter(cx, y, s, scale, color, bold) {
  drawText(cx - Math.floor(textWidth(s, scale) / 2), y, s, scale, color, bold);
}

function drawTextRight(xRight, y, s, scale, color, bold) {
  drawText(xRight - textWidth(s, scale), y, s, scale, color, bold);
}

// --- PNG encoding (deterministic: fixed deflate level, no timestamps) ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0; // filter: none
    rgba.copy(raw, y * (1 + w * 4) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- Content: 47 stories, 10 regions. Headlines SHORT (<=46 chars), ALL CAPS. ---
const REGIONS = [
  { name: 'NORTH AMERICA', stories: [
    { h: 'BOLTON GETS 6 MONTHS OVER CLASSIFIED INFO', s: 'AP', dev: false },
    { h: 'US LOSES 6,000 JOBS; JOBLESS RATE 4%', s: 'AP / REUTERS', dev: false },
    { h: "COURT WON'T HALT HASAN FIRING-SQUAD EXECUTION", s: 'AP', dev: false },
    { h: 'KENNEDY CENTER TO CLOSE 2 YEARS FOR REVAMP', s: 'AP', dev: false },
    { h: 'TRUMP PARDONS BILLIE HOLIDAY POSTHUMOUSLY', s: 'AP', dev: false },
    { h: 'TRUMP TOUTS $265B AI JOBS AT TSMC PLANT', s: 'AP', dev: false },
    { h: 'HUANG SAID "I DO NOT RECALL" 138 TIMES', s: 'GLOBE TV / AP', dev: false },
  ]},
  { name: 'LATIN AMERICA', stories: [
    { h: 'GONZALEZ RETURNS TO VENEZUELA FROM EXILE', s: 'GLOBE TV', dev: false },
    { h: 'PILOT DROPS LEAFLETS OVER HAVANA WITH DOG', s: 'AP', dev: false },
    { h: 'FIRE DEVASTATES CHEMICAL PLANT IN ARGENTINA', s: 'GLOBE TV', dev: false },
    { h: 'DRONE-BOMB VIDEO SHOWS CARTEL WAR IN MEXICO', s: 'AP', dev: false },
    { h: "BABY'S BODY FOUND IN HOSPITAL WASTE BIN", s: 'INSHORTS', dev: true },
  ]},
  { name: 'WESTERN EUROPE', stories: [
    { h: 'WEF OFFERS TOP JOB TO ECB CHIEF LAGARDE', s: 'AP', dev: false },
    { h: 'EU TO CURB SCRAP METAL EXPORTS, CUT CHINA TIES', s: 'POLITICO', dev: false },
    { h: 'SPAIN IDENTIFIES 62 MOROCCAN SPIES IN CEUTA', s: 'EURONEWS', dev: false },
    { h: 'KING CHARLES UNVEILS AI RISK PRINCIPLES', s: 'GLOBE TV', dev: false },
    { h: "UK CONFIRMS £1.2B MINERS' PENSION BOOST", s: 'GLOBE TV', dev: false },
  ]},
  { name: 'EASTERN EUROPE', stories: [
    { h: 'DRONE STRIKES KILL CIVILIANS AMID UKRAINE WAR', s: 'NEXUS EUROPA', dev: false },
    { h: 'UKRAINE TALKS END WITH NO BREAKTHROUGH', s: 'NEXUS EUROPA / GLOBE TV', dev: false },
    { h: 'BLAST AT RUSSIAN NUCLEAR CENTRE KILLS 5', s: 'AP', dev: false },
    { h: 'RUSSIAN MISSILES HIT KYIV HOMES, 2 KILLED', s: 'GLOBE TV', dev: false },
    { h: 'UK, FRANCE CALL RUSSIA TRANSCRIPT A FAKE', s: 'GLOBE TV / AP', dev: false },
  ]},
  { name: 'MIDDLE EAST', stories: [
    { h: 'US F-16 CRASHES NEAR STRAIT OF HORMUZ', s: 'AP / AL JAZEERA / GLOBE TV', dev: false },
    { h: 'ISRAELI FORCES KILL SIX SUSPECTS IN SYRIA', s: 'REUTERS / GLOBE TV', dev: false },
    { h: 'TAYBEH LIGHTS CHRISTMAS TREE AFTER CHURCH FIRE', s: 'GLOBE TV', dev: false },
    { h: 'IRAN-LINKED HACKERS STOLE US JAIL DATA', s: 'GLOBE TV', dev: false },
    { h: 'TRUMP REJECTS IRAN DEAL, BLAMES OPPONENTS', s: 'NEXUS EUROPA', dev: false },
    { h: 'IRAN PRESIDENT READY FOR US DIALOGUE', s: 'SIMPLELIFE DIGEST', dev: true },
  ]},
  { name: 'AFRICA', stories: [
    { h: '23 MIGRANTS DIE AS BOAT SINKS OFF TUNISIA', s: 'REUTERS', dev: false },
    { h: 'ETHIOPIA BACKS PRESIDENTIAL SYSTEM SWITCH', s: 'GLOBE TV', dev: false },
  ]},
  { name: 'SOUTH ASIA', stories: [
    { h: 'MILITANTS ATTACK BARRICK MINE, SEIZE HOSTAGES', s: 'AL JAZEERA / GLOBE TV', dev: false },
    { h: "INDIA'S CENTRAL BANK RAISES RATE TO 6%", s: 'SIMPLELIFE DIGEST', dev: true },
    { h: 'SWARA BABY IPO GETS BIDS FOR ONLY 66% SHARES', s: 'REUTERS', dev: false },
    { h: 'ITALY BEAT NEPAL BY 7 WICKETS IN MAIDEN ODI', s: 'REUTERS', dev: false },
  ]},
  { name: 'SOUTHEAST ASIA', stories: [
    { h: 'PAPUA UNREST DEATH TOLL RISES TO 62+', s: 'GLOBE TV / SMH', dev: true },
    { h: 'PREGNANT WOMAN KILLED IN THAI MALL SHOOTING', s: 'INSHORTS', dev: true },
    { h: 'ICC LINKS DUTERTE TO DEATH SQUADS IN HEARING', s: 'AL JAZEERA', dev: false },
    { h: 'ASEAN-INDIA TOURISM MEET CLOSES IN ANDAMAN', s: 'INSHORTS', dev: false },
  ]},
  { name: 'EAST ASIA', stories: [
    { h: 'CHINA TESTS SHOOTING MISSILE FROM SATELLITE', s: 'REUTERS', dev: false },
    { h: 'CHINA TUNNEL FIRE KILLS 26', s: 'AL JAZEERA', dev: false },
    { h: 'THREE CONVICTED OF MURDERING ABBY CHOI', s: 'GLOBE TV', dev: false },
    { h: 'TESLA FSD LAUNCHES IN CHINA AS LEVEL 2', s: 'SIMPLELIFE DIGEST', dev: true },
  ]},
  { name: 'OCEANIA', stories: [
    { h: 'AUS VS NZ FINALS SET AT FIBA U15 OCEANIA CUP', s: 'FIBA', dev: false },
    { h: 'CLAYTON SET FOR TEST DEBUT IN PERTH', s: 'CRICKET.COM.AU', dev: false },
    { h: 'EHIOGHAE, 15, BREAKS U20 200M RECORD', s: 'GLOBE TV', dev: false },
    { h: 'PALLISTER COMPLETES FREESTYLE HAT-TRICK', s: 'GLOBE TV', dev: false },
    { h: 'GIANT WETA MAKES COMEBACK IN NEW ZEALAND', s: 'SCIENCE DAILY', dev: false },
  ]},
];

// --- Layout ---
// Header band 0..96 navy, amber rule 96..100, content 104..976, footer rule 982, footer lines 990/1004.
// Content budget 865px = 10 region headers x15 + 13 compact rows x15 + 34 standard rows x15 + 10 gaps x1.
const HEADER_H = 96;
const CONTENT_TOP = 104;
const REGION_H = 15;
const ROW_COMPACT = 15;
const ROW_STD = 15;
const REGION_GAP = 1;
const CONTENT_BOTTOM = 976;

function draw() {
  // header band
  fillRect(0, 0, W, HEADER_H, NAVY);
  drawTextCenter(512, 22, 'THE WORLD IN ONE DAY', 4, WHITE, true);
  drawTextCenter(512, 60, 'SATURDAY 5 DECEMBER 2026 · 47 STORIES · 10 REGIONS', 2, SUBTLE, false);
  fillRect(0, HEADER_H, W, 4, AMBER);

  let y = CONTENT_TOP;
  for (const region of REGIONS) {
    const compact = region.stories.length >= 6;
    const rowH = compact ? ROW_COMPACT : ROW_STD;
    // region header band
    fillRect(0, y, W, REGION_H, BAND);
    drawText(16, y + 1, region.name + ' · ' + region.stories.length + ' STORIES', 2, NAVY, true);
    y += REGION_H;
    for (const st of region.stories) {
      // headline (left, bold)
      drawText(16, y, st.h, 2, INK, true);
      // source (right-aligned, small gray)
      const srcW = textWidth(st.s, 1);
      drawTextRight(1008, y + Math.floor((rowH - 7) / 2), st.s, 1, GRAY, false);
      // developing pill (amber, left of the source)
      if (st.dev) {
        const pillW = textWidth('DEVELOPING', 1) + 10;
        const pillRight = 1008 - srcW - 8;
        const pillX = pillRight - pillW;
        const pillY = y + Math.floor((rowH - 11) / 2);
        fillRect(pillX, pillY, pillW, 11, AMBER);
        drawText(pillX + 5, pillY + 2, 'DEVELOPING', 1, INK, true);
      }
      y += rowH;
    }
    y += REGION_GAP;
  }
  if (y > CONTENT_BOTTOM) throw new Error('layout overflow: content ends at ' + y + ', limit ' + CONTENT_BOTTOM);
  // footer
  fillRect(0, 982, W, 1, RULE);
  drawTextCenter(512, 990, 'SOURCES: AP · REUTERS · AL JAZEERA · GLOBE TV · POLITICO · EURONEWS · NEXUS EUROPA · FIBA · CRICKET.COM.AU · SCIENCE DAILY · INSHORTS · SIMPLELIFE', 1, GRAY, false);
  drawTextCenter(512, 1004, 'ALL STORIES REPORTED 5 DEC 2026 · PAPUA TOLL 62+ (SOURCES DIFFER)', 1, GRAY, false);
}

// --- Main ---
let total = 0;
let devCount = 0;
for (const r of REGIONS) {
  total += r.stories.length;
  for (const st of r.stories) {
    if (st.h.length > 46) console.warn('long headline (' + st.h.length + '): ' + st.h);
    if (st.dev) devCount++;
  }
}
console.log('stories: ' + total + ', developing: ' + devCount + ', regions: ' + REGIONS.length);
draw();
const png = encodePNG(W, H, img);
fs.mkdirSync('/output', { recursive: true });
fs.writeFileSync('/output/entry.png', png);
console.log('wrote /output/entry.png ' + png.length + ' bytes, ' + W + 'x' + H);
