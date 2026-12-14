// Draws the sample files the screenshots open, into shots/samples: pictures,
// a short video with sound, a tune, PDFs, subtitles, a text document and a
// zip. Everything is drawn here, from made-up scenes and documents, so it
// is ours to publish. Run it again after changing a drawing:
//
//   node scripts/shots/samples.ts
//
// It needs ffmpeg (with libx264) for the video and the tune, and zip. The
// spoken clip is made on the Mac that takes the pictures, by macOS's own
// voice, since only it can make one there.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { PdfPage, writePdf } from './pdf.ts';

const OUT = join(import.meta.dirname, '../../shots/samples');
const WORK = mkdtempSync(join(tmpdir(), 'samples-'));

/** A repeatable sequence of numbers, so every run draws the same pictures. */
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** A hill's outline across the picture, as a closed path to its bottom. */
function ridge(width: number, height: number, base: number, amplitude: number, seed: number): string {
  const next = random(seed);
  const waves = [0, 1, 2].map(() => ({ length: 0.4 + next() * 1.1, phase: next() * Math.PI * 2, size: 0.4 + next() * 0.6 }));
  const points: string[] = [];
  for (let x = 0; x <= width; x += width / 80) {
    const y = base - waves.reduce((sum, wave) => sum + Math.sin((x / width) * Math.PI * 2 * wave.length + wave.phase) * wave.size, 0) * amplitude;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `M0,${height} L${points.join(' L')} L${width},${height} Z`;
}

function hills(width = 1600, height = 1067): string {
  const layers = [
    { base: 0.5, amplitude: 0.05, colour: '#d9a7b8' },
    { base: 0.58, amplitude: 0.06, colour: '#b98aa8' },
    { base: 0.66, amplitude: 0.05, colour: '#8f6a96' },
    { base: 0.75, amplitude: 0.06, colour: '#644d7c' },
    { base: 0.86, amplitude: 0.05, colour: '#3d3157' },
  ];
  const next = random(7);
  const trees = Array.from({ length: 26 }, () => {
    const x = next() * width;
    const h = 30 + next() * 50;
    const y = height * 0.9 - next() * 25;
    return `<path d="M${x},${y - h} L${x - h * 0.28},${y} L${x + h * 0.28},${y} Z" fill="#2a2140"/>`;
  }).join('');
  const birds = [
    [980, 250],
    [1030, 225],
    [1065, 262],
  ]
    .map(([x, y]) => `<path d="M${x - 14},${y} q7,-8 14,0 q7,-8 14,0" fill="none" stroke="#5b4566" stroke-width="3" stroke-linecap="round"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c9a8"/><stop offset="0.55" stop-color="#f3dcc5"/><stop offset="1" stop-color="#e9c3c4"/></linearGradient>
  <radialGradient id="glow" cx="0.62" cy="0.44" r="0.4"><stop offset="0" stop-color="#fff4d6" stop-opacity="0.9"/><stop offset="1" stop-color="#fff4d6" stop-opacity="0"/></radialGradient></defs>
  <rect width="${width}" height="${height}" fill="url(#sky)"/><rect width="${width}" height="${height}" fill="url(#glow)"/>
  <circle cx="${width * 0.62}" cy="${height * 0.45}" r="70" fill="#fff1d0"/>
  ${birds}
  ${layers.map((layer, index) => `<path d="${ridge(width, height, height * layer.base, height * layer.amplitude, index * 11 + 3)}" fill="${layer.colour}"/>`).join('\n')}
  ${trees}
</svg>`;
}

function house(x: number, y: number, w: number, h: number, colour: string, roof: string): string {
  const windows = [0.22, 0.62]
    .flatMap((fx) => [0.3, 0.62].map((fy) => `<rect x="${x + w * fx}" y="${y + h * fy}" width="${w * 0.17}" height="${h * 0.18}" rx="2" fill="#fdf6e3" opacity="0.9"/>`))
    .join('');
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colour}"/><path d="M${x - 4},${y} L${x + w / 2},${y - h * 0.38} L${x + w + 4},${y} Z" fill="${roof}"/>${windows}`;
}

function boat(x: number, y: number, scale: number, hull: string, sail = true): string {
  const s = scale;
  return `<g transform="translate(${x},${y}) scale(${s})">
    <path d="M-60,0 L60,0 L45,22 L-45,22 Z" fill="${hull}"/><rect x="-60" y="-4" width="120" height="6" fill="#f4efe6"/>
    <rect x="-2" y="-120" width="4" height="118" fill="#5a4a3a"/>
    ${sail ? '<path d="M4,-112 L4,-10 L56,-10 Z" fill="#fbf7ee"/><path d="M-4,-100 L-4,-14 L-40,-14 Z" fill="#f1e7d6"/>' : ''}
  </g>`;
}

function harbour(width = 1600, height = 1067, withBoat = true): string {
  const quay = height * 0.58;
  const colours = ['#e8b04b', '#d9674f', '#5e8fb3', '#f0dcc0', '#7aa37a', '#c85a6a', '#efe2b8', '#4f7c9a', '#e39a5f', '#9a7bb0', '#f2c9a0', '#6c9e8f'];
  const roofs = ['#8a3b2e', '#5a3a30', '#3e4a5a'];
  const next = random(21);
  let x = -20;
  const houses: string[] = [];
  let i = 0;
  while (x < width) {
    const w = 90 + next() * 50;
    const h = 120 + next() * 90;
    houses.push(house(x, quay - h, w, h, colours[i % colours.length], roofs[i % roofs.length]));
    x += w + 6;
    i++;
  }
  const ripples = Array.from({ length: 70 }, () => {
    const rx = next() * width;
    const ry = quay + 40 + next() * (height - quay - 40);
    const len = 20 + next() * 60;
    return `<rect x="${rx}" y="${ry}" width="${len}" height="3" rx="1.5" fill="#ffffff" opacity="${(0.15 + next() * 0.25).toFixed(2)}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec5e8"/><stop offset="1" stop-color="#dcefff"/></linearGradient>
  <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8fb8"/><stop offset="1" stop-color="#1f5f86"/></linearGradient></defs>
  <rect width="${width}" height="${height}" fill="url(#sky)"/>
  <ellipse cx="300" cy="170" rx="120" ry="34" fill="#fff" opacity="0.85"/><ellipse cx="380" cy="150" rx="90" ry="40" fill="#fff" opacity="0.85"/>
  <ellipse cx="1180" cy="120" rx="140" ry="30" fill="#fff" opacity="0.8"/><ellipse cx="1260" cy="104" rx="80" ry="32" fill="#fff" opacity="0.8"/>
  <path d="${ridge(width, height, quay - 170, 40, 5)}" fill="#86a98f"/>
  <g transform="translate(${width * 0.86},${quay - 250})"><rect x="-18" y="0" width="36" height="250" fill="#f7f2ea"/><rect x="-18" y="40" width="36" height="30" fill="#d0473f"/><rect x="-18" y="130" width="36" height="30" fill="#d0473f"/><rect x="-26" y="-30" width="52" height="34" rx="4" fill="#3c4a5c"/><path d="M-30,-30 L0,-56 L30,-30 Z" fill="#d0473f"/></g>
  ${houses.join('\n')}
  <rect x="0" y="${quay}" width="${width}" height="22" fill="#b8a48a"/>
  <rect x="0" y="${quay + 22}" width="${width}" height="${height - quay - 22}" fill="url(#sea)"/>
  ${ripples}
  ${boat(330, quay + 150, 1.2, '#c8463d')}
  ${boat(1150, quay + 230, 1.5, '#2f5d7c')}
  ${withBoat ? boat(760, quay + 330, 1.9, '#e2b53e') : ''}
</svg>`;
}

function desk(width = 1600, height = 1067): string {
  const next = random(5);
  const grain = Array.from({ length: 60 }, () => {
    const y = next() * height;
    return `<path d="M0,${y} C${width * 0.3},${y + 8} ${width * 0.6},${y - 10} ${width},${y + 4}" stroke="#a5754d" stroke-width="${1 + next() * 2}" fill="none" opacity="0.25"/>`;
  }).join('');
  const notebookLines = Array.from({ length: 14 }, (_, i) => `<line x1="1080" y1="${520 + i * 26}" x2="1360" y2="${520 + i * 26}" stroke="#bcd0e6" stroke-width="2"/>`).join('');
  const writing = [0, 1, 2, 3, 4, 5]
    .map((i) => `<path d="M1100,${541 + i * 26} q30,-10 60,0 t60,0 t${40 + ((i * 37) % 60)},0" stroke="#33507a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`)
    .join('');
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const angle = -80 + i * 20;
    return `<ellipse cx="0" cy="-70" rx="22" ry="70" fill="${i % 2 ? '#5f9e6e' : '#4c8a5e'}" transform="rotate(${angle})"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#c89a6c"/>${grain}
  <g transform="translate(300,170)">
    <rect x="0" y="0" width="660" height="430" rx="26" fill="#d8dbe0"/><rect x="24" y="24" width="612" height="382" rx="8" fill="#1f2633"/>
    <rect x="48" y="48" width="160" height="334" rx="8" fill="#2c3545"/>
    <rect x="232" y="48" width="380" height="60" rx="8" fill="#e9785b"/><rect x="232" y="126" width="180" height="120" rx="8" fill="#5c9bd6"/><rect x="430" y="126" width="182" height="120" rx="8" fill="#f0c14b"/>
    <rect x="232" y="264" width="380" height="118" rx="8" fill="#3a4558"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="66" y="${72 + i * 44}" width="${90 + ((i * 29) % 40)}" height="14" rx="7" fill="#56627a"/>`).join('')}
    <rect x="-40" y="430" width="740" height="40" rx="14" fill="#c4c8ce"/><rect x="250" y="430" width="160" height="12" rx="6" fill="#aeb3ba"/>
  </g>
  <g transform="rotate(-6 1220 640)"><rect x="1060" y="470" width="320" height="400" rx="10" fill="#fbfaf6"/>${notebookLines}${writing}<rect x="1060" y="470" width="24" height="400" rx="6" fill="#d9534f"/></g>
  <g transform="translate(1290,250)"><circle r="92" fill="#f5f1ea"/><circle r="70" fill="#6f4a32"/><circle r="56" fill="#8b5d3f"/><ellipse cx="-18" cy="-20" rx="20" ry="10" fill="#c49a74" opacity="0.6"/><path d="M88,-14 q46,0 46,26 q0,26 -46,26" fill="none" stroke="#f5f1ea" stroke-width="18"/></g>
  <g transform="translate(220,820)">${leaves}<circle r="62" fill="#e9e2d6"/><circle r="50" fill="#7a5a44"/></g>
  <g transform="rotate(28 760 860)"><rect x="560" y="850" width="380" height="18" rx="4" fill="#f2c443"/><path d="M940,850 L980,859 L940,868 Z" fill="#e8cfa6"/><path d="M968,856 L980,859 L968,862 Z" fill="#333"/><rect x="540" y="850" width="24" height="18" rx="4" fill="#e98c8c"/></g>
  <g transform="translate(960,700) rotate(8)"><rect width="150" height="290" rx="26" fill="#2b2f36"/><rect x="10" y="12" width="130" height="266" rx="18" fill="#7fb3d5"/><circle cx="75" cy="80" r="26" fill="#f6e7a1"/><path d="M10,220 L60,170 L100,205 L140,165 L140,262 Q140,278 124,278 L26,278 Q10,278 10,262 Z" fill="#4e8a62"/></g>
</svg>`;
}

function fern(width = 1200, height = 1500): string {
  const fronds = Array.from({ length: 13 }, (_, i) => {
    const angle = -78 + i * 13;
    const length = 300 + ((i * 53) % 140);
    const leaflets = Array.from({ length: 12 }, (_, j) => {
      const along = 30 + j * (length / 13);
      const size = 46 * (1 - j / 14);
      return `<ellipse cx="${-size * 0.7}" cy="${-along}" rx="${size * 0.75}" ry="${size * 0.28}" transform="rotate(-28 0 ${-along})" fill="#3f8f57"/><ellipse cx="${size * 0.7}" cy="${-along}" rx="${size * 0.75}" ry="${size * 0.28}" transform="rotate(28 0 ${-along})" fill="#4fa565"/>`;
    }).join('');
    return `<g transform="rotate(${angle})"><path d="M0,0 L0,${-length}" stroke="#356e45" stroke-width="5"/>${leaflets}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs><linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efe6da"/><stop offset="1" stop-color="#e2d4c2"/></linearGradient></defs>
  <rect width="${width}" height="${height}" fill="url(#wall)"/><rect y="${height * 0.78}" width="${width}" height="${height * 0.22}" fill="#cdb79c"/>
  <ellipse cx="${width / 2}" cy="${height * 0.86}" rx="260" ry="34" fill="#000" opacity="0.12"/>
  <g transform="translate(${width / 2},${height * 0.56})">${fronds}</g>
  <path d="M${width / 2 - 200},${height * 0.55} L${width / 2 + 200},${height * 0.55} L${width / 2 + 160},${height * 0.85} L${width / 2 - 160},${height * 0.85} Z" fill="#c86f4a"/>
  <rect x="${width / 2 - 215}" y="${height * 0.53}" width="430" height="56" rx="10" fill="#d97f57"/>
</svg>`;
}

function recipeCard(width = 1400, height = 1000): string {
  const lines = [
    ['Lemon Drizzle Cake', 64, 'bold'],
    ['Serves 8  ·  Bakes in 45 minutes', 32, ''],
    ['', 20, ''],
    ['225 g soft butter', 36, ''],
    ['225 g caster sugar', 36, ''],
    ['4 eggs, beaten', 36, ''],
    ['225 g self-raising flour', 36, ''],
    ['Zest of 2 lemons', 36, ''],
    ['', 20, ''],
    ['Beat the butter and sugar until pale, then add the eggs', 32, ''],
    ['a little at a time. Fold in the flour and the zest, and bake', 32, ''],
    ['at 180 °C until a skewer comes out clean.', 32, ''],
  ] as const;
  let y = 170;
  const text = lines
    .map(([line, size, weight]) => {
      const out = line ? `<text x="170" y="${y}" font-family="DejaVu Serif, Georgia, serif" font-size="${size}" font-weight="${weight || 'normal'}" fill="#2d2a26">${line}</text>` : '';
      y += size * 1.45;
      return out;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <rect width="${width}" height="${height}" fill="#8c6f56"/>
  <g transform="rotate(-2 ${width / 2} ${height / 2})"><rect x="110" y="70" width="${width - 220}" height="${height - 140}" rx="8" fill="#000" opacity="0.18" transform="translate(10,14)"/><rect x="110" y="70" width="${width - 220}" height="${height - 140}" rx="8" fill="#fbf6ea"/>
  <rect x="110" y="70" width="${width - 220}" height="14" fill="#e0b84f"/>${text}</g>
</svg>`;
}

async function picture(svg: string, name: string, options: { quality?: number; metadata?: boolean } = {}) {
  let image = sharp(Buffer.from(svg));
  if (options.metadata) {
    // Camera details and a time, for the tool that takes them out to show.
    image = image.withExif({
      IFD0: { Make: 'Offlane Sample', Model: 'Drawn Camera 1', DateTime: '2026:06:21 18:42:10', Software: 'samples.ts' },
      IFD2: { DateTimeOriginal: '2026:06:21 18:42:10', LensModel: '35 mm' },
    });
  }
  const file = join(OUT, name);
  if (name.endsWith('.png')) await image.png({ compressionLevel: 9 }).toFile(file);
  else await image.jpeg({ quality: options.quality ?? 82, mozjpeg: true }).toFile(file);
}

function ffmpeg(...args: string[]) {
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: 'inherit' });
}

/** A gentle tune: a melody over a slow bass line, each note fading as it goes. */
function tuneExpression(): string {
  const melody = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440, 493.88, 523.25, 587.33, 659.25, 587.33, 523.25, 493.88, 523.25];
  const bass = [130.81, 110, 98, 130.81];
  const notes = [
    ...melody.map((frequency, index) => ({ frequency, start: index, length: 1, level: 0.22 })),
    ...bass.map((frequency, index) => ({ frequency, start: index * 4, length: 4, level: 0.18 })),
  ].map(({ frequency, start, length, level }) => {
    const t = `(t-${start})`;
    return `between(t,${start},${start + length})*${level}*sin(2*PI*${frequency}*t)*exp(-1.6*${t})`;
  });
  return notes.join('+');
}

async function media() {
  // The video: a harbour with a boat crossing it, bobbing on the water,
  // with the sound of waves and a few soft chimes.
  await sharp(Buffer.from(harbour(1280, 720, false))).png().toFile(join(WORK, 'harbour.png'));
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="260" height="190">${boat(130, 150, 1.4, '#e2b53e')}</svg>`))
    .png()
    .toFile(join(WORK, 'boat.png'));
  const waves = "anoisesrc=d=10:c=brown:a=0.5,lowpass=f=700,volume='0.35+0.25*sin(2*PI*t/4)':eval=frame";
  const chimes = `aevalsrc='${[1.5, 4.5, 7.5].map((s, i) => `between(t,${s},${s + 2.5})*0.12*sin(2*PI*${[784, 659, 880][i]}*t)*exp(-2*(t-${s}))`).join('+')}':d=10`;
  ffmpeg(
    '-loop', '1', '-framerate', '30', '-t', '10', '-i', join(WORK, 'harbour.png'),
    '-loop', '1', '-framerate', '30', '-t', '10', '-i', join(WORK, 'boat.png'),
    '-f', 'lavfi', '-i', waves,
    '-f', 'lavfi', '-i', chimes,
    '-filter_complex',
    "[0:v][1:v]overlay=x='-260+t*150':y='450+6*sin(t*2.2)'[v];[2:a][3:a]amix=inputs=2:normalize=0[a]",
    '-map', '[v]', '-map', '[a]', '-t', '10',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '26', '-c:a', 'aac', '-b:a', '96k',
    '-metadata', 'title=Harbour walk', '-movflags', '+faststart',
    join(OUT, 'Harbour walk.mp4'),
  );

  // A second, shorter video, for joining videos: the hills, slowly zooming.
  await sharp(Buffer.from(hills(1600, 900))).png().toFile(join(WORK, 'hills.png'));
  ffmpeg(
    '-loop', '1', '-framerate', '30', '-t', '6', '-i', join(WORK, 'hills.png'),
    '-f', 'lavfi', '-i', "anoisesrc=d=6:c=pink:a=0.2,lowpass=f=500,volume='0.3+0.2*sin(2*PI*t/3)':eval=frame",
    '-filter_complex', "[0:v]zoompan=z='1+0.0012*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=1280x720:fps=30[v]",
    '-map', '[v]', '-map', '1:a', '-t', '6',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '26', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart',
    join(OUT, 'Hills at dusk.mp4'),
  );

  ffmpeg('-f', 'lavfi', '-i', `aevalsrc='${tuneExpression()}':d=16:s=44100`, '-af', 'aecho=0.6:0.5:120:0.25,afade=t=out:st=14:d=2', '-c:a', 'aac', '-b:a', '128k', join(OUT, 'Evening tune.m4a'));
}

const subtitles = `1
00:00:00,500 --> 00:00:03,200
A slow walk along the harbour.

2
00:00:03,600 --> 00:00:06,600
The boats come in before the evening tide.

3
00:00:07,000 --> 00:00:09,800
Tea at the café by the lighthouse next.
`;

const notes = `Planning meeting – community garden

We met in the library on Thursday to plan the next season of the community garden. Twelve people came, and four of them were new to the group.

The raised beds by the east fence need new timber before April. The hardware shop on Station Road has offered a discount if we order before the end of February, so the group agreed to order enough for six beds now and the rest in the autumn.

Watering was the hardest part of last summer. A rota will go up on the noticeboard, with two people for each week from May to September. Anyone who can't make their week should swap with someone rather than leave it.

The children's corner will grow strawberries, sunflowers and beans this year, as those did best last time. The school has asked whether two classes could visit in June, and everyone agreed.

Next steps: order the timber, put up the watering rota, and reply to the school. We will meet again on the first Thursday of March.
`;

function invoice(): Buffer {
  const page = new PdfPage();
  const ink = [36, 41, 51] as const;
  const soft = [110, 116, 128] as const;
  page.rect(0, 0, 595, 110, [33, 74, 110]);
  page.text(48, 62, 'Harbourside Print Studio', { size: 20, bold: true, colour: [255, 255, 255] });
  page.text(48, 84, '14 Quay Street  ·  hello@example.com  ·  example.com', { size: 9, colour: [205, 220, 235] });
  page.text(547, 62, 'INVOICE', { size: 20, bold: true, colour: [255, 255, 255], align: 'right' });
  page.text(48, 150, 'Billed to', { size: 9, bold: true, colour: soft });
  ['The Lighthouse Café', '2 Pier Road', 'Westhaven'].forEach((line, i) => page.text(48, 168 + i * 15, line, { size: 10, colour: ink }));
  [
    ['Invoice number', '1042'],
    ['Date', '14 March 2026'],
    ['Due', '13 April 2026'],
  ].forEach(([label, value], i) => {
    page.text(380, 150 + i * 18, label, { size: 9, colour: soft });
    page.text(547, 150 + i * 18, value, { size: 10, bold: true, colour: ink, align: 'right' });
  });
  const rows = [
    ['Menu cards, A4 folded, 200 copies', '200', '£0.85', '£170.00'],
    ['Table numbers, card, 30 copies', '30', '£1.20', '£36.00'],
    ['Window poster, A2', '2', '£18.00', '£36.00'],
    ['Design of the new summer menu', '1', '£120.00', '£120.00'],
    ['Delivery to Pier Road', '1', '£8.00', '£8.00'],
  ];
  let y = 260;
  page.rect(48, y - 16, 499, 24, [238, 242, 247]);
  page.text(56, y, 'Description', { size: 9, bold: true, colour: soft });
  page.text(380, y, 'Qty', { size: 9, bold: true, colour: soft, align: 'right' });
  page.text(460, y, 'Price', { size: 9, bold: true, colour: soft, align: 'right' });
  page.text(539, y, 'Amount', { size: 9, bold: true, colour: soft, align: 'right' });
  y += 30;
  for (const [description, quantity, price, amount] of rows) {
    page.text(56, y, description, { size: 10, colour: ink });
    page.text(380, y, quantity, { size: 10, colour: ink, align: 'right' });
    page.text(460, y, price, { size: 10, colour: ink, align: 'right' });
    page.text(539, y, amount, { size: 10, colour: ink, align: 'right' });
    page.line(48, y + 10, 547, y + 10, [226, 230, 236]);
    y += 28;
  }
  y += 14;
  [
    ['Subtotal', '£370.00'],
    ['VAT at 20%', '£74.00'],
  ].forEach(([label, value]) => {
    page.text(460, y, label, { size: 10, colour: soft, align: 'right' });
    page.text(539, y, value, { size: 10, colour: ink, align: 'right' });
    y += 20;
  });
  page.rect(330, y - 6, 217, 34, [33, 74, 110]);
  page.text(346, y + 16, 'Total due', { size: 11, bold: true, colour: [255, 255, 255] });
  page.text(539, y + 16, '£444.00', { size: 13, bold: true, colour: [255, 255, 255], align: 'right' });
  page.text(48, 700, 'Payment', { size: 9, bold: true, colour: soft });
  page.paragraph(48, 716, 300, 'Please pay by bank transfer within 30 days, quoting the invoice number. Sort code 00-00-00, account 00000000.', { size: 9, colour: ink });
  page.text(297, 800, 'Thank you for your custom.', { size: 9, colour: soft, align: 'centre' });
  return writePdf([page], { title: 'Invoice 1042', author: 'Harbourside Print Studio', subject: 'Printing for The Lighthouse Café', creator: 'Harbourside Books 4.2', date: '2026-03-14' });
}

function lease(password?: string): Buffer {
  const clauses: [string, string][] = [
    ['1. The parties', 'This agreement is between Westhaven Lettings Ltd (the landlord) and Alex Morgan (the tenant), for the flat at 3 Harbour View, Westhaven. Both may be reached at the addresses given at the end of this agreement, or by email at lettings@example.com.'],
    ['2. The term', 'The tenancy begins on 1 May 2026 and runs for twelve months, to 30 April 2027. After that it continues from month to month until either party ends it with the notice set out in clause 9.'],
    ['3. Rent', 'The rent is £1,150 a month, paid in advance on the first day of each month by standing order. The first month’s rent is due before the keys are handed over. The rent will not be raised during the first twelve months.'],
    ['4. Deposit', 'The tenant pays a deposit of £1,325, which is held in a government-approved deposit scheme. It is returned within ten days of the end of the tenancy, less any amount agreed for damage beyond fair wear and tear.'],
    ['5. Bills', 'The tenant pays for electricity, water, broadband and council tax. The landlord pays for the building’s insurance and for the upkeep of the shared hallway and garden.'],
    ['6. Looking after the flat', 'The tenant keeps the flat clean and in good order, reports any damage or repair needed promptly, and does not make changes to the flat without the landlord’s agreement in writing. Pictures may be hung on the walls with small hooks.'],
    ['7. Repairs', 'The landlord keeps the structure, the roof, the heating and hot water, and the supply of water, gas and electricity in good repair, and carries out repairs within a reasonable time of being told of them.'],
    ['8. Visits', 'The landlord may visit to inspect the flat or carry out repairs at reasonable times, after giving at least 24 hours’ notice in writing, except in an emergency.'],
    ['9. Ending the tenancy', 'After the first twelve months, the tenant may end the tenancy by giving one month’s notice, and the landlord by giving two months’ notice, in writing in each case.'],
    ['10. Pets', 'The tenant may keep one cat or one small dog with the landlord’s agreement, which will not be refused without good reason.'],
    ['11. Smoking', 'No smoking is allowed inside the flat or in the shared hallway.'],
    ['12. Inventory', 'An inventory of the furniture and the condition of the flat is attached. Both parties sign it at the start of the tenancy, and it is checked again at the end.'],
  ];
  const pages: PdfPage[] = [];
  let page = new PdfPage();
  const start = (first: boolean) => {
    page = new PdfPage();
    pages.push(page);
    page.text(48, 46, 'Westhaven Lettings  ·  Tenancy agreement', { size: 8, colour: [120, 120, 120] });
    page.line(48, 54, 547, 54);
    return first ? 0 : 90;
  };
  let y = start(true);
  page.text(48, 110, 'Assured Shorthold', { size: 11, bold: true, colour: [150, 95, 60] });
  page.text(48, 140, 'Tenancy Agreement 2026', { size: 26, bold: true, colour: [30, 34, 42] });
  page.text(48, 166, '3 Harbour View, Westhaven', { size: 12, colour: [90, 96, 108] });
  y = 210;
  for (const [heading, body] of clauses) {
    if (y > 700) y = start(false);
    page.text(48, y, heading, { size: 11, bold: true, colour: [30, 34, 42] });
    y = page.paragraph(48, y + 18, 499, body, { size: 10.5 }) + 16;
    // Some clauses start a new page, so the agreement runs to a few pages.
    if (heading.startsWith('4.') || heading.startsWith('8.')) y = 800;
  }
  if (y > 640) y = start(false);
  page.text(48, y + 20, 'Signed', { size: 11, bold: true, colour: [30, 34, 42] });
  ['Landlord', 'Tenant'].forEach((who, i) => {
    page.line(48 + i * 260, y + 90, 288 + i * 260, y + 90, [80, 80, 80]);
    page.text(48 + i * 260, y + 106, `${who}                    Date`, { size: 9, colour: [110, 110, 110] });
  });
  pages.forEach((each, i) => each.text(547, 815, `Page ${i + 1} of ${pages.length}`, { size: 8, colour: [120, 120, 120], align: 'right' }));
  return writePdf(pages, { title: 'Tenancy Agreement 2026', author: 'Westhaven Lettings Ltd', subject: '3 Harbour View', keywords: 'lease, tenancy, 2026', creator: 'Westhaven Office 9', date: '2026-04-02' }, password);
}

function report(): Buffer {
  const navy = [34, 52, 86] as const;
  const teal = [46, 140, 140] as const;
  const coral = [232, 117, 92] as const;
  const gold = [240, 190, 80] as const;
  const soft = [110, 116, 128] as const;

  const cover = new PdfPage();
  cover.rect(0, 0, 595, 842, [244, 241, 234]);
  cover.rect(0, 520, 595, 322, navy);
  cover.text(48, 160, 'Westhaven Harbour Trust', { size: 12, bold: true, colour: teal });
  cover.text(48, 210, 'Visitors and Moorings', { size: 32, bold: true, colour: navy });
  cover.text(48, 248, 'Quarterly report  ·  January to March 2026', { size: 13, colour: soft });
  [120, 160, 140, 190, 230, 210, 260].forEach((h, i) => cover.rect(48 + i * 70, 520 - h, 46, h, i === 6 ? coral : teal));
  cover.text(48, 600, 'Prepared for the trustees, April 2026', { size: 11, colour: [210, 220, 235] });
  cover.text(48, 620, 'trust@example.com', { size: 11, colour: [210, 220, 235] });

  const charts = new PdfPage();
  charts.text(48, 70, 'Visitors', { size: 20, bold: true, colour: navy });
  charts.paragraph(48, 96, 499, 'Visitors to the harbour rose in every month of the quarter, helped by the new footpath along the sea wall and the reopening of the café by the lighthouse.', { size: 10.5 });
  // A bar chart of visitors each month, this year against last.
  const months = ['Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'];
  const thisYear = [3200, 2900, 3600, 3100, 3800, 4700];
  const lastYear = [2900, 2600, 3300, 2500, 2900, 3500];
  const base = 360;
  const scale = 190 / 5000;
  for (let v = 0; v <= 5000; v += 1000) {
    charts.line(78, base - v * scale, 547, base - v * scale, [228, 230, 235]);
    charts.text(70, base - v * scale + 3, `${v / 1000}k`, { size: 8, colour: soft, align: 'right' });
  }
  months.forEach((month, i) => {
    const x = 96 + i * 76;
    charts.rect(x, base - lastYear[i] * scale, 24, lastYear[i] * scale, [178, 214, 214]);
    charts.rect(x + 28, base - thisYear[i] * scale, 24, thisYear[i] * scale, teal);
    charts.text(x + 26, base + 16, month, { size: 9, colour: soft, align: 'centre' });
  });
  charts.rect(96, 396, 10, 10, teal);
  charts.text(112, 405, '2025–26', { size: 9, colour: soft });
  charts.rect(180, 396, 10, 10, [178, 214, 214]);
  charts.text(196, 405, '2024–25', { size: 9, colour: soft });

  charts.text(48, 470, 'Moorings let', { size: 20, bold: true, colour: navy });
  // A line chart of moorings let each week.
  const weeks = [41, 43, 42, 46, 49, 48, 52, 55, 54, 58, 61, 63, 66];
  const top = 500;
  const height = 170;
  for (let v = 40; v <= 70; v += 10) {
    const y = top + height - ((v - 40) / 30) * height;
    charts.line(78, y, 547, y, [228, 230, 235]);
    charts.text(70, y + 3, String(v), { size: 8, colour: soft, align: 'right' });
  }
  const points = weeks.map((value, i) => [90 + i * 37, top + height - ((value - 40) / 30) * height] as const);
  charts.polyline(points, coral, 2.2);
  points.forEach(([x, y]) => charts.rect(x - 2.5, y - 2.5, 5, 5, coral));
  charts.text(90, top + height + 18, 'Week 1', { size: 8, colour: soft });
  charts.text(534, top + height + 18, 'Week 13', { size: 8, colour: soft, align: 'right' });

  const money = new PdfPage();
  money.text(48, 70, 'Where the income came from', { size: 20, bold: true, colour: navy });
  const parts: [string, number, readonly [number, number, number]][] = [
    ['Moorings', 46, teal],
    ['Parking', 24, coral],
    ['Events', 18, gold],
    ['Donations', 12, navy],
  ];
  let angle = 0;
  for (const [, share, colour] of parts) {
    money.slice(190, 250, 110, angle, angle + share * 3.6, colour);
    angle += share * 3.6;
  }
  parts.forEach(([label, share, colour], i) => {
    money.rect(350, 190 + i * 30, 14, 14, colour);
    money.text(372, 201 + i * 30, label, { size: 11, colour: [40, 40, 40] });
    money.text(547, 201 + i * 30, `${share}%`, { size: 11, bold: true, colour: [40, 40, 40], align: 'right' });
  });
  money.text(48, 420, 'Next quarter', { size: 20, bold: true, colour: navy });
  let y = 450;
  for (const point of [
    'Finish the new pontoon on the east side, adding twelve moorings by June.',
    'Run the summer regatta on the last weekend of July, with the sailing club.',
    'Replace the lights along the sea wall with ones that use less power.',
    'Ask visitors what they would like to see next, with cards at the café.',
  ]) {
    money.rect(52, y - 7, 5, 5, teal);
    y = money.paragraph(66, y, 470, point, { size: 10.5 }) + 8;
  }
  return writePdf([cover, charts, money], { title: 'Visitors and Moorings, Q1 2026', author: 'Westhaven Harbour Trust', subject: 'Quarterly report', creator: 'Harbour Reports 2', date: '2026-04-08' });
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  await picture(hills(), 'Hills at dusk.jpg', { metadata: true });
  await picture(harbour(), 'Harbour.jpg', { metadata: true });
  await picture(desk(), 'Desk.jpg', { metadata: true });
  await picture(fern(), 'Fern.jpg');
  await picture(recipeCard(), 'Recipe card.jpg', { quality: 88 });
  writeFileSync(join(OUT, 'Invoice 1042.pdf'), invoice());
  writeFileSync(join(OUT, 'Lease 2026.pdf'), lease());
  // The same lease with a password to open it, which is "harbour".
  writeFileSync(join(OUT, 'Lease 2026 (locked).pdf'), lease('harbour'));
  writeFileSync(join(OUT, 'Quarterly report.pdf'), report());
  writeFileSync(join(OUT, 'Harbour walk.srt'), subtitles);
  writeFileSync(join(OUT, 'Meeting notes.txt'), notes);
  await media();
  // A zip of smaller copies of the pictures, as someone might be sent.
  const holiday = join(WORK, 'Holiday photos');
  mkdirSync(holiday);
  for (const name of ['Hills at dusk.jpg', 'Harbour.jpg', 'Desk.jpg']) {
    await sharp(join(OUT, name)).resize(1200).jpeg({ quality: 78, mozjpeg: true }).toFile(join(holiday, name));
  }
  rmSync(join(OUT, 'Holiday photos.zip'), { force: true });
  execFileSync('zip', ['-q', '-r', '-X', join(OUT, 'Holiday photos.zip'), 'Holiday photos'], { cwd: WORK });
  rmSync(WORK, { recursive: true, force: true });
}

await main();
