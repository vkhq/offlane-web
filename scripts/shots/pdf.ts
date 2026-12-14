import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';

// A very small PDF writer, enough for the sample documents the screenshots
// open: pages of text, lines, boxes and filled shapes in the standard
// Helvetica fonts, document details (title, author and so on), and an
// optional password. Drawing them here keeps the samples free of anyone
// else's work and of any library.

/** Widths of Helvetica's characters in thousandths of the font size. */
const WIDTHS: Record<string, number> = {
  ' ': 278, '.': 278, ',': 278, ':': 278, ';': 278, '-': 333, '(': 333, ')': 333, '/': 278, '%': 889, '&': 667,
  "'": 191, '’': 222, '£': 556, '–': 556, '#': 556, '@': 1015, '+': 584, '×': 584,
  i: 222, j: 222, l: 222, f: 278, t: 278, r: 333, m: 833, w: 722, I: 278, J: 500, M: 833, W: 944,
};

function charWidth(char: string, bold: boolean): number {
  if (/[0-9]/.test(char)) return 556;
  if (char in WIDTHS) return WIDTHS[char] * (bold ? 1.08 : 1);
  if (/[A-Z]/.test(char)) return bold ? 722 : 667;
  return bold ? 611 : 540;
}

/** How wide text is in points, near enough to line text up by. */
export function textWidth(text: string, size: number, bold = false): number {
  return ([...text].reduce((sum, char) => sum + charWidth(char, bold), 0) * size) / 1000;
}

/** Splits text into lines no wider than the width given. */
export function wrap(text: string, size: number, width: number, bold = false): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size, bold) > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// The characters outside ASCII that the samples use, in the fonts' own
// encoding (WinAnsi).
const WIN_ANSI: Record<string, number> = { '£': 0xa3, '–': 0x96, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '×': 0xd7, '·': 0xb7 };

function encodeText(text: string): Buffer {
  return Buffer.from(
    [...text].map((char) => {
      if (char in WIN_ANSI) return WIN_ANSI[char];
      const code = char.charCodeAt(0);
      // The rest of Latin-1, such as é and °, is where WinAnsi has it.
      if (code >= 0xa0 && code <= 0xff) return code;
      if (code > 126) throw new Error(`${char} can't be written in a sample PDF`);
      return code;
    }),
  );
}

type Colour = readonly [number, number, number];

/** One page being drawn, A4 by default, with (0, 0) at its top left. */
export class PdfPage {
  readonly width: number;
  readonly height: number;
  private readonly ops: Buffer[] = [];

  constructor(width = 595, height = 842) {
    this.width = width;
    this.height = height;
  }

  private op(text: string | Buffer) {
    this.ops.push(typeof text === 'string' ? Buffer.from(`${text}\n`, 'latin1') : text);
  }

  private static colour([r, g, b]: Colour): string {
    return [r, g, b].map((part) => (part / 255).toFixed(3)).join(' ');
  }

  text(x: number, y: number, text: string, { size = 10, bold = false, colour = [30, 30, 30] as Colour, align = 'left' as 'left' | 'right' | 'centre' } = {}) {
    const width = textWidth(text, size, bold);
    const left = align === 'right' ? x - width : align === 'centre' ? x - width / 2 : x;
    const escaped = Buffer.from(
      [...encodeText(text)].flatMap((byte) => (byte === 0x28 || byte === 0x29 || byte === 0x5c ? [0x5c, byte] : [byte])),
    );
    this.op(`BT ${PdfPage.colour(colour)} rg /${bold ? 'F2' : 'F1'} ${size} Tf ${left.toFixed(2)} ${(this.height - y).toFixed(2)} Td (`);
    this.ops.push(escaped);
    this.op(') Tj ET');
  }

  /** Writes a paragraph wrapped to a width, and gives the y below it. */
  paragraph(x: number, y: number, width: number, text: string, { size = 10, bold = false, colour = [40, 40, 40] as Colour, leading = 1.45 } = {}): number {
    for (const line of wrap(text, size, width, bold)) {
      this.text(x, y, line, { size, bold, colour });
      y += size * leading;
    }
    return y;
  }

  rect(x: number, y: number, width: number, height: number, fill: Colour) {
    this.op(`${PdfPage.colour(fill)} rg ${x} ${this.height - y - height} ${width} ${height} re f`);
  }

  line(x1: number, y1: number, x2: number, y2: number, colour: Colour = [200, 200, 200], width = 0.6) {
    this.op(`${PdfPage.colour(colour)} RG ${width} w ${x1} ${this.height - y1} m ${x2} ${this.height - y2} l S`);
  }

  /** A line through several points, such as a chart's. */
  polyline(points: readonly (readonly [number, number])[], colour: Colour, width = 1.6) {
    const [first, ...rest] = points;
    const path = [`${first[0]} ${this.height - first[1]} m`, ...rest.map(([x, y]) => `${x} ${this.height - y} l`)].join(' ');
    this.op(`${PdfPage.colour(colour)} RG ${width} w 1 J 1 j ${path} S`);
  }

  /** A filled slice of a circle, for a pie chart; angles in degrees from the top, clockwise. */
  slice(cx: number, cy: number, r: number, from: number, to: number, fill: Colour) {
    const point = (angle: number) => {
      const radians = ((angle - 90) * Math.PI) / 180;
      return `${(cx + r * Math.cos(radians)).toFixed(2)} ${(this.height - (cy + r * Math.sin(radians))).toFixed(2)}`;
    };
    const steps = Math.max(2, Math.ceil((to - from) / 4));
    const path = [`${cx} ${this.height - cy} m`];
    for (let i = 0; i <= steps; i++) path.push(`${point(from + ((to - from) * i) / steps)} l`);
    this.op(`${PdfPage.colour(fill)} rg ${path.join(' ')} h f`);
  }

  content(): Buffer {
    return Buffer.concat(this.ops);
  }
}

export interface PdfDetails {
  title: string;
  author: string;
  subject?: string;
  keywords?: string;
  creator: string;
  /** The date it was made, such as 2026-03-14. */
  date: string;
}

// The padding PDF passwords are filled out with, from the PDF standard.
const PADDING = Buffer.from('28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a', 'hex');

function rc4(key: Buffer, data: Buffer): Buffer {
  const s = [...Array(256).keys()];
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
  }
  const out = Buffer.alloc(data.length);
  for (let n = 0, i = 0, j = 0; n < data.length; n++) {
    i = (i + 1) & 255;
    j = (j + s[i]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
    out[n] = data[n] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
}

const md5 = (...parts: Buffer[]) => createHash('md5').update(Buffer.concat(parts)).digest();
const padded = (password: string) => Buffer.concat([Buffer.from(password, 'latin1'), PADDING]).subarray(0, 32);

/**
 * The standard security handler's values for a password needed to open
 * the file (revision 3, 128-bit RC4), as the PDF standard sets them out.
 */
function security(password: string, id: Buffer) {
  const permissions = -1028;
  let ownerKey = md5(padded(password));
  for (let i = 0; i < 50; i++) ownerKey = md5(ownerKey);
  let owner = rc4(ownerKey, padded(password));
  for (let i = 1; i <= 19; i++) owner = rc4(Buffer.from(ownerKey.map((byte) => byte ^ i)), owner);

  const p = Buffer.alloc(4);
  p.writeInt32LE(permissions);
  let key = md5(padded(password), owner, p, id);
  for (let i = 0; i < 50; i++) key = md5(key);

  let user = rc4(key, md5(PADDING, id));
  for (let i = 1; i <= 19; i++) user = rc4(Buffer.from(key.map((byte) => byte ^ i)), user);
  user = Buffer.concat([user, Buffer.alloc(16)]);
  return { key, owner, user, permissions };
}

/** Writes pages into a PDF file, with a password to open it if one is given. */
export function writePdf(pages: readonly PdfPage[], details: PdfDetails, password?: string): Buffer {
  const id = createHash('md5').update(details.title).digest();
  const lock = password ? security(password, id) : null;
  const objectKey = (n: number) => {
    const suffix = Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255, 0, 0]);
    return md5(lock!.key, suffix).subarray(0, 16);
  };
  const seal = (n: number, data: Buffer) => (lock ? rc4(objectKey(n), data) : data);
  const string = (n: number, text: string) => `<${seal(n, encodeText(text)).toString('hex')}>`;

  const objects: Buffer[] = [];
  const add = (body: (n: number) => Buffer | string) => {
    const n = objects.length + 1;
    objects.push(Buffer.alloc(0));
    const value = body(n);
    objects[n - 1] = typeof value === 'string' ? Buffer.from(value, 'latin1') : value;
    return n;
  };
  const stream = (n: number, data: Buffer) => {
    const sealed = seal(n, deflateSync(data));
    return Buffer.concat([Buffer.from(`<< /Length ${sealed.length} /Filter /FlateDecode >>\nstream\n`, 'latin1'), sealed, Buffer.from('\nendstream', 'latin1')]);
  };

  const catalog = add(() => '');
  const pagesObject = add(() => '');
  const regular = add(() => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold = add(() => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = pages.map((page) => {
    const content = add((n) => stream(n, page.content()));
    return add(
      () =>
        `<< /Type /Page /Parent ${pagesObject} 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Resources << /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >> >> /Contents ${content} 0 R >>`,
    );
  });
  objects[catalog - 1] = Buffer.from(`<< /Type /Catalog /Pages ${pagesObject} 0 R >>`);
  objects[pagesObject - 1] = Buffer.from(`<< /Type /Pages /Kids [${kids.map((kid) => `${kid} 0 R`).join(' ')}] /Count ${kids.length} >>`);

  const date = `D:${details.date.replace(/-/g, '')}093000Z`;
  const info = add((n) => {
    const fields: [string, string | undefined][] = [
      ['Title', details.title],
      ['Author', details.author],
      ['Subject', details.subject],
      ['Keywords', details.keywords],
      ['Creator', details.creator],
      ['Producer', details.creator],
      ['CreationDate', date],
      ['ModDate', date],
    ];
    return `<< ${fields
      .filter((field): field is [string, string] => field[1] !== undefined)
      .map(([key, value]) => `/${key} ${string(n, value)}`)
      .join(' ')} >>`;
  });
  const encrypt = lock
    ? add(() => `<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${lock.permissions} /O <${lock.owner.toString('hex')}> /U <${lock.user.toString('hex')}> >>`)
    : null;

  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  const offsets: number[] = [];
  let length = parts[0].length;
  objects.forEach((body, index) => {
    offsets.push(length);
    const chunk = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`, 'latin1'), body, Buffer.from('\nendobj\n', 'latin1')]);
    parts.push(chunk);
    length += chunk.length;
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)].join('');
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R${encrypt ? ` /Encrypt ${encrypt} 0 R` : ''} /ID [<${id.toString('hex')}> <${id.toString('hex')}>] >>\nstartxref\n${length}\n%%EOF\n`;
  parts.push(Buffer.from(xref + trailer, 'latin1'));
  return Buffer.concat(parts);
}
