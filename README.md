# THE WORLD IN ONE DAY — 47 DATED STORIES — 10 REGIONS

[![news-image-20261205](https://make.fun/badge/news-image-20261205.svg)](https://make.fun/c/news-image-20261205)
[![rank](https://make.fun/badge/news-image-20261205/kuro1996/news-image-20261205/rank.svg)](https://make.fun/c/news-image-20261205)
[![reward](https://make.fun/badge/news-image-20261205/kuro1996/news-image-20261205/reward.svg)](https://make.fun/c/news-image-20261205)

One image that sums up the world's news of **Saturday 5 December 2026**:
47 stories, each first reported that day, from 10 regions, every story
carrying its source and its status (CONFIRMED / DEVELOPING). All 47 stories
were date-checked.

41 stories are CONFIRMED on primary or large newsrooms (AP, Reuters,
Al Jazeera, Globe TV, FIBA, cricket.com.au, Politico/Euronews/DW).
6 stories are DEVELOPING — a single aggregator mention, or conflicting
details — and are marked honestly with an amber pill, never overstated:
the Papua death toll is printed as "62+" because sources differ (62 vs 64).
The "Jensen Huang quit as Nvidia CEO" claim was excluded: it contradicts
Reuters/AP.

## Run

Node 22, standard library only — no dependencies, no network at runtime.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png`: a 1024×1024 PNG (≤ 1 MiB). Two runs produce
byte-identical output.

## How it is drawn

`main.ts` is a self-contained renderer:

- a hand-written PNG encoder (CRC32 + `node:zlib` deflate, filter 0),
- an in-code 5×7 bitmap font (A–Z, a–z, 0–9, punctuation) — no font files,
- high-contrast layout: white cards, near-black `#111111` text, a navy
  header/footer band, and 10 saturated region colors with white text,
- hierarchy: bold 14 px headlines, condensed 11 px detail lines, small
  source tags with green CONFIRMED / amber DEVELOPING status pills.

Layout: navy header band (title, date, stats strip), a 2 × 5 grid of
region blocks, navy footer band (date-check + sources). Regions with 6–7
stories use a compact row style (7 px headlines and details) so every
story fits its block without overlap; regions with 2–5 stories use the
standard 14 px headline style.

## Sources

AP, Reuters, Al Jazeera, Globe TV, Nexus Europa, 8to5.eu (Politico /
Euronews / DW), FIBA, cricket.com.au, Inshorts, SimpleLife.news,
Sydney Morning Herald, Science Daily.
