#!/usr/bin/env node
// Draws the sample pictures the screenshots open in Offlane's tools, and
// writes the small text files beside them, in shots/samples. Everything
// here is made by this script, so it is free to publish. The PDFs come from
// samples-pdf.py, and the video, music and zip from samples-media.sh, which
// use these pictures; the spoken clip is made on the Mac as the screenshots are taken.
//
//   node scripts/shots/samples.mjs
//
// The pictures are drawn rather than random, so running it again gives the
// same files.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT = path.resolve(import.meta.dirname, '../../shots/samples');
const W = 2000;
const H = 1333;

/** A small, steady source of numbers, so the drawings come out the same. */
function numbers(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/**
 * A ridge of hills across the picture, as a path closed along the bottom.
 * @param {number} base how far down the ridge sits
 * @param {number} height how far it rises and falls
 * @param {number} seed
 */
function ridge(base, height, seed) {
  const next = numbers(seed);
  const waves = [0, 1, 2].map(() => ({ length: 300 + next() * 900, phase: next() * 6.3, size: 0.3 + next() * 0.7 }));
  const points = [];
  for (let x = 0; x <= W; x += 20) {
    const y = base - waves.reduce((sum, w) => sum + Math.sin(x / w.length + w.phase) * w.size, 0) * height;
    points.push(`${x},${y.toFixed(1)}`);
  }
  return `M0,${H} L${points.join(' L')} L${W},${H} Z`;
}

function hills() {
  const layers = [
    { base: 640, height: 90, colour: '#c9b6d9' },
    { base: 760, height: 110, colour: '#a58fbf' },
    { base: 880, height: 120, colour: '#7d6aa0' },
    { base: 1010, height: 110, colour: '#57497a' },
    { base: 1160, height: 90, colour: '#372d52' },
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2f3e75"/><stop offset="0.45" stop-color="#d9849a"/><stop offset="0.75" stop-color="#f6c58f"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.62" cy="0.5" r="0.35">
      <stop offset="0" stop-color="#fff3d1" stop-opacity="0.9"/><stop offset="1" stop-color="#fff3d1" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <circle cx="1240" cy="620" r="70" fill="#fff1cf"/>
  ${layers.map((l, i) => `<path d="${ridge(l.base, l.height, 11 + i)}" fill="${l.colour}"/>`).join('\n  ')}
  ${[0, 1, 2, 3, 4]
    .map((i) => `<path d="M${520 + i * 46},${300 + (i % 2) * 24} q12,-10 24,0 q12,-10 24,0" fill="none" stroke="#3a2f4f" stroke-width="5" stroke-linecap="round"/>`)
    .join('\n  ')}
</svg>`;
}

function harbour() {
  const next = numbers(7);
  const houses = [];
  const colours = ['#e8b04b', '#d86f4f', '#f2e2c4', '#7fa7c9', '#c95f6b', '#f4d27a', '#9cc0a0', '#e9e4da'];
  let x = 0;
  while (x < W) {
    const width = 110 + next() * 90;
    const height = 160 + next() * 170;
    const colour = colours[Math.floor(next() * colours.length)];
    const top = 700 - height;
    houses.push(`<rect x="${x}" y="${top}" width="${width}" height="${height}" fill="${colour}"/>`);
    houses.push(`<path d="M${x - 6},${top} L${x + width / 2},${top - 60} L${x + width + 6},${top} Z" fill="#7a3e33"/>`);
    for (let row = 0; row < Math.floor(height / 80); row++) {
      for (let col = 0; col < 2; col++) {
        houses.push(
          `<rect x="${x + 22 + col * (width / 2)}" y="${top + 30 + row * 80}" width="${width / 2 - 40}" height="44" rx="4" fill="#3b4a5c" opacity="0.8"/>`,
        );
      }
    }
    x += width;
  }
  const boats = [
    { x: 360, y: 930, s: 1.1, hull: '#ffffff', stripe: '#2d5f8a' },
    { x: 980, y: 1010, s: 1.4, hull: '#c9473b', stripe: '#f6efe3' },
    { x: 1560, y: 900, s: 0.9, hull: '#2d5f8a', stripe: '#f2c14e' },
  ];
  const boat = (b) => `<g transform="translate(${b.x},${b.y}) scale(${b.s})">
    <path d="M-150,0 L150,0 L110,60 L-120,60 Z" fill="${b.hull}"/>
    <rect x="-150" y="0" width="300" height="12" fill="${b.stripe}"/>
    <rect x="-6" y="-260" width="10" height="262" fill="#5b4636"/>
    <path d="M4,-250 L4,-20 L130,-20 Z" fill="#fbf7ef"/>
    <path d="M-8,-230 L-8,-30 L-110,-30 Z" fill="#efe7d8"/>
    <ellipse cx="0" cy="72" rx="160" ry="10" fill="#1f4f6b" opacity="0.35"/>
  </g>`;
  const ripples = [];
  for (let i = 0; i < 70; i++) {
    const rx = next() * W;
    const ry = 760 + next() * 560;
    ripples.push(`<rect x="${rx.toFixed(0)}" y="${ry.toFixed(0)}" width="${(40 + next() * 120).toFixed(0)}" height="5" rx="2.5" fill="#ffffff" opacity="${(0.15 + next() * 0.25).toFixed(2)}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec5e8"/><stop offset="1" stop-color="#e5f2f7"/></linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8fb5"/><stop offset="1" stop-color="#1d5a7c"/></linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <ellipse cx="420" cy="200" rx="170" ry="44" fill="#ffffff" opacity="0.85"/>
  <ellipse cx="520" cy="175" rx="120" ry="40" fill="#ffffff" opacity="0.85"/>
  <ellipse cx="1500" cy="250" rx="200" ry="46" fill="#ffffff" opacity="0.7"/>
  <path d="${ridge(470, 50, 3)}" fill="#7fa48c"/>
  ${houses.join('\n  ')}
  <rect y="700" width="${W}" height="40" fill="#8b7d6b"/>
  <rect y="740" width="${W}" height="${H - 740}" fill="url(#sea)"/>
  ${ripples.join('\n  ')}
  ${boats.map(boat).join('\n  ')}
</svg>`;
}

function desk() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0.2">
      <stop offset="0" stop-color="#c8925c"/><stop offset="0.5" stop-color="#d9a873"/><stop offset="1" stop-color="#b98150"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="10" dy="16" stdDeviation="14" flood-opacity="0.28"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#wood)"/>
  ${[120, 330, 560, 820, 1040, 1250]
    .map((y, i) => `<path d="M0,${y} C500,${y + 30 - i * 8} 1200,${y - 25} ${W},${y + 12}" stroke="#a8713f" stroke-width="3" fill="none" opacity="0.35"/>`)
    .join('\n  ')}
  <g filter="url(#shadow)">
    <rect x="620" y="260" width="900" height="600" rx="28" fill="#d8dbe0"/>
    <rect x="650" y="290" width="840" height="520" rx="10" fill="#26303f"/>
    <rect x="690" y="330" width="360" height="26" rx="8" fill="#5e7aa8"/>
    <rect x="690" y="380" width="560" height="18" rx="6" fill="#8796ad"/>
    <rect x="690" y="420" width="480" height="18" rx="6" fill="#8796ad"/>
    <rect x="690" y="470" width="760" height="300" rx="12" fill="#3c4a60"/>
  </g>
  <g filter="url(#shadow)" transform="rotate(-8 330 760)">
    <rect x="160" y="520" width="380" height="500" rx="14" fill="#f6f1e4"/>
    <rect x="160" y="520" width="34" height="500" rx="8" fill="#2f5d50"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="230" y="${590 + i * 48}" width="${240 - (i % 3) * 40}" height="8" rx="4" fill="#9aa3ad"/>`).join('')}
  </g>
  <g filter="url(#shadow)">
    <circle cx="1690" cy="1000" r="125" fill="#f3efe9"/>
    <circle cx="1690" cy="1000" r="98" fill="#5a3824"/>
    <ellipse cx="1660" cy="975" rx="40" ry="18" fill="#7a5038" opacity="0.7"/>
    <rect x="1800" y="975" width="90" height="50" rx="25" fill="none" stroke="#f3efe9" stroke-width="26"/>
  </g>
  <g filter="url(#shadow)">
    <circle cx="1700" cy="330" r="120" fill="#b5643d"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7, 8]
      .map((i) => {
        const a = (i / 9) * Math.PI * 2;
        return `<ellipse cx="${1700 + Math.cos(a) * 95}" cy="${330 + Math.sin(a) * 95}" rx="80" ry="34" transform="rotate(${(a * 180) / Math.PI} ${1700 + Math.cos(a) * 95} ${330 + Math.sin(a) * 95})" fill="${i % 2 ? '#4f8a55' : '#6aa86b'}"/>`;
      })
      .join('')}
    <circle cx="1700" cy="330" r="40" fill="#3e7044"/>
  </g>
  <g filter="url(#shadow)" transform="rotate(14 980 1080)">
    <rect x="760" y="1060" width="440" height="22" rx="11" fill="#f2c14e"/>
    <path d="M1200,1060 L1250,1071 L1200,1082 Z" fill="#e8c9a0"/>
    <rect x="740" y="1060" width="30" height="22" rx="6" fill="#e07a6b"/>
  </g>
</svg>`;
}

/** A mug alone on a soft backdrop, for taking its background away. */
function mug() {
  const w = 1600;
  const h = 1200;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs>
    <radialGradient id="back" cx="0.5" cy="0.4" r="0.8"><stop offset="0" stop-color="#f3ede4"/><stop offset="1" stop-color="#d9cfc2"/></radialGradient>
    <linearGradient id="body" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2d6f8f"/><stop offset="0.35" stop-color="#4c9cc0"/><stop offset="1" stop-color="#1f4f68"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#back)"/>
  <ellipse cx="800" cy="960" rx="330" ry="44" fill="#000" opacity="0.18"/>
  <path d="M1040,480 C1220,480 1220,800 1040,800" fill="none" stroke="#2a6886" stroke-width="56"/>
  <path d="M520,380 L1080,380 L1050,900 C1050,940 550,940 550,900 Z" fill="url(#body)"/>
  <ellipse cx="800" cy="380" rx="280" ry="50" fill="#1b3f52"/>
  <ellipse cx="800" cy="390" rx="250" ry="38" fill="#6b4630"/>
  <path d="M660,250 C620,200 700,160 660,100" fill="none" stroke="#ffffff" stroke-width="12" opacity="0.6" stroke-linecap="round"/>
  <path d="M800,240 C760,190 840,150 800,90" fill="none" stroke="#ffffff" stroke-width="12" opacity="0.6" stroke-linecap="round"/>
  <path d="M940,250 C900,200 980,160 940,100" fill="none" stroke="#ffffff" stroke-width="12" opacity="0.6" stroke-linecap="round"/>
  <rect x="600" y="440" width="40" height="400" rx="20" fill="#ffffff" opacity="0.18"/>
</svg>`;
}

/**
 * The pictures. The three photos are drawn at twice the size, as a camera's
 * twelve megapixels, with a fine grain over them and saved at high quality,
 * so that they weigh what a photo does (2 to 5 MB) and compressing them
 * saves as much as it would on a real one: a flat drawing saved plainly is
 * already as small as it gets. They pass the size kept in git, so they are
 * made where the screenshots are taken (see shots.yml). The mug, whose
 * background is taken away, is a plain drawing.
 */
const pictures = [
  { name: 'Hills at dusk.jpg', svg: hills(), photo: true, seed: 21 },
  { name: 'Harbour morning.jpg', svg: harbour(), photo: true, seed: 22 },
  { name: 'Desk.jpg', svg: desk(), photo: true, seed: 23 },
  { name: 'Blue mug.jpg', svg: mug(), photo: false, seed: 0 },
];

/**
 * A layer of grain, as a camera's sensor leaves: grey noise around the
 * middle, from a seed, so the photo comes out the same each time.
 * @param {number} width
 * @param {number} height
 * @param {number} seed
 */
function grain(width, height, seed) {
  const next = numbers(seed);
  const pixels = Buffer.alloc(width * height);
  for (let i = 0; i < pixels.length; i++) {
    // The sum of three draws leans towards the middle, as grain does.
    pixels[i] = Math.round(128 + (next() + next() + next() - 1.5) * 34);
  }
  return pixels;
}

/**
 * Draws a picture and saves it as a JPEG: a photo large, grained and at
 * high quality, anything else as drawn.
 * @param {(typeof pictures)[number]} picture
 * @param {string} file
 */
async function savePicture({ svg, photo, seed }, file) {
  if (!photo) {
    await sharp(Buffer.from(svg)).jpeg({ quality: 82, mozjpeg: true }).toFile(file);
    return;
  }
  const drawn = await sharp(Buffer.from(svg), { density: 144 }).removeAlpha().png().toBuffer();
  const { width = 0, height = 0 } = await sharp(drawn).metadata();
  await sharp(drawn)
    .composite([{ input: grain(width, height, seed), raw: { width, height, channels: 1 }, blend: 'soft-light' }])
    .jpeg({ quality: 95, chromaSubsampling: '4:2:0' })
    .toFile(file);
}

const texts = {
  'Harbour walk.srt': `1
00:00:00,500 --> 00:00:03,500
The harbour is quiet this early.

2
00:00:03,800 --> 00:00:06,800
Only the fishing boats are out.

3
00:00:07,100 --> 00:00:09,800
We'll walk along the quay to the lighthouse.
`,
  'Harbour guide.md': `# A morning at the harbour

![The harbour at first light](Harbour%20morning.jpg)

The harbour wakes early. By six the fishing boats are out past the breakwater, and the quay belongs to the gulls and the people who walk there before work.

## Getting there

- **On foot:** follow the river path from the bridge; it takes about twenty minutes.
- **By bus:** the number 4 stops by the harbour office every half hour.
- **By ferry:** the first crossing leaves the far shore at ten past nine.

## Where to go

1. Walk the length of the quay to the lighthouse and back.
2. Look in at the boatyard, where the old ferry is being painted.
3. Have breakfast at the café by the slipway. It opens at seven.

| Place | Opens | Closes |
| --- | --- | --- |
| Harbour office | 08:30 | 17:00 |
| Boatyard | 07:00 | 16:00 |
| Café by the slipway | 07:00 | 15:00 |

> Bring a coat: it is always windier on the water than in town.
`,
  'Ferry timetable.csv': `Departs,From,To,Arrives,Days
07:15,North Quay,Far Shore,07:40,Monday to Friday
08:20,Far Shore,North Quay,08:45,Monday to Friday
09:10,Far Shore,North Quay,09:35,Every day
10:30,North Quay,Lighthouse Steps,10:50,Every day
12:00,Lighthouse Steps,North Quay,12:20,Every day
13:45,North Quay,Far Shore,14:10,Every day
16:30,Far Shore,North Quay,16:55,Every day
18:05,North Quay,Far Shore,18:30,Monday to Friday
`,
  'Meeting notes.txt': `Garden committee: meeting notes
Thursday 12 March 2026

Present: the five members of the committee.

1. Spring planting
The beds along the south wall will be dug over in the first week of April. Seedlings from the greenhouse (tomatoes, beans and courgettes) go in once the frosts have passed, which in most years is the last week of April. Volunteers sign up on the board by the gate.

2. Water
The two rain butts by the shed leak at the tap. A new pair costs about £60. The committee agreed to buy them from the plant sale's takings, and to fit them before May.

3. Open day
The open day is on Saturday 20 June, from ten until four. There will be tea and cake in the shed, a seed swap on the long table, and a tour of the beds at two o'clock. Posters go up in the library and the café a month before.

4. Paths
The bark on the main path has worn thin by the compost bays. Three bags of chippings will do it. Anyone with a wheelbarrow and an hour to spare is welcome.

Next meeting: Thursday 9 April, at seven, in the shed.
`,
};

await mkdir(OUT, { recursive: true });
for (const picture of pictures) {
  await savePicture(picture, path.join(OUT, picture.name));
  console.log(picture.name);
}
for (const [name, text] of Object.entries(texts)) {
  await writeFile(path.join(OUT, name), text);
  console.log(name);
}
