'use strict';
// Works out why a file will not open. Runs in the browser and in Node.
// A source is { name, size, read(offset, length) -> Promise<Uint8Array> }.

const WontOpen = (() => {
  const MB = 1024 * 1024;
  const WHOLE = 64 * MB; // files up to this size are read completely

  // type key: [plain name, usual endings, what opens it]
  const TYPES = {
    pdf: ['PDF document', ['pdf'], 'any web browser or PDF reader'],
    docx: ['Word document', ['docx', 'docm', 'dotx', 'dotm'], 'Word, LibreOffice or Google Docs'],
    xlsx: ['Excel workbook', ['xlsx', 'xlsm', 'xltx', 'xlsb'], 'Excel, LibreOffice or Google Sheets'],
    pptx: ['PowerPoint presentation', ['pptx', 'pptm', 'ppsx', 'potx'], 'PowerPoint, LibreOffice or Google Slides'],
    doc: ['old Word document', ['doc', 'dot'], 'Word or LibreOffice'],
    xls: ['old Excel workbook', ['xls', 'xlt'], 'Excel or LibreOffice'],
    ppt: ['old PowerPoint presentation', ['ppt', 'pps'], 'PowerPoint or LibreOffice'],
    msg: ['Outlook email', ['msg'], 'Outlook'],
    ole: ['old Office file', ['doc', 'xls', 'ppt', 'msg', 'msi', 'pub', 'vsd', 'db'], 'the program that made it'],
    locked: ['password-protected Office file', ['docx', 'xlsx', 'pptx', 'docm', 'xlsm', 'pptm', 'xlsb'], 'Word, Excel or PowerPoint, with the password'],
    odt: ['OpenDocument text file', ['odt', 'ott'], 'LibreOffice, Word or Google Docs'],
    ods: ['OpenDocument spreadsheet', ['ods', 'ots'], 'LibreOffice, Excel or Google Sheets'],
    odp: ['OpenDocument presentation', ['odp', 'otp'], 'LibreOffice or PowerPoint'],
    epub: ['e-book', ['epub'], 'an e-book reader such as Calibre, Apple Books or Thorium'],
    iwork: ['Apple Pages, Numbers or Keynote file', ['pages', 'numbers', 'key'], 'Pages, Numbers or Keynote. On Windows, open it at icloud.com and export it as PDF or Office'],
    apk: ['Android app', ['apk'], 'an Android phone'],
    jar: ['Java program', ['jar', 'war'], 'Java'],
    zip: ['ZIP archive', ['zip', 'cbz', 'kmz', 'xpi', 'vsix', 'whl', 'nupkg', '3mf', 'sb3', 'mcworld', 'mcpack', 'ipa', 'crx'], 'File Explorer or Finder: right-click it and choose Extract'],
    '7z': ['7-Zip archive', ['7z'], '7-Zip, or Windows 11'],
    rar: ['RAR archive', ['rar', 'cbr'], '7-Zip, WinRAR, or Windows 11'],
    gz: ['gzip archive', ['gz', 'tgz', 'svgz'], '7-Zip'],
    bz2: ['bzip2 archive', ['bz2'], '7-Zip'],
    xz: ['xz archive', ['xz'], '7-Zip'],
    zst: ['Zstandard archive', ['zst'], '7-Zip (new versions)'],
    jpg: ['JPEG photo', ['jpg', 'jpeg', 'jfif', 'jpe'], 'any image viewer'],
    png: ['PNG image', ['png', 'apng'], 'any image viewer'],
    gif: ['GIF image', ['gif'], 'any web browser'],
    webp: ['WebP image', ['webp'], 'any web browser'],
    heic: ['iPhone photo (HEIC)', ['heic', 'heif', 'hif'], 'Photos on an Apple device. On Windows, first install "HEIF Image Extensions" from the Microsoft Store'],
    avif: ['AVIF image', ['avif'], 'any recent web browser'],
    bmp: ['BMP image', ['bmp', 'dib'], 'any image viewer'],
    tiff: ['TIFF image', ['tif', 'tiff', 'dng', 'nef', 'cr2', 'arw', 'orf', 'rw2', 'pef'], 'an image editor'],
    svg: ['SVG drawing', ['svg'], 'any web browser'],
    mp4: ['MP4 video', ['mp4', 'm4v', '3gp', 'f4v', 'm4a', 'm4b', 'mov'], 'VLC, or your video player'],
    mov: ['QuickTime video', ['mov', 'qt', 'mp4', 'm4v'], 'VLC or QuickTime Player'],
    m4a: ['M4A audio file', ['m4a', 'm4b', 'm4r', 'mp4', 'aac'], 'your music player'],
    mkv: ['MKV video', ['mkv', 'mka', 'mk3d'], 'VLC'],
    webm: ['WebM video', ['webm', 'weba'], 'any web browser or VLC'],
    avi: ['AVI video', ['avi'], 'VLC'],
    wav: ['WAV audio file', ['wav'], 'any audio player'],
    mp3: ['MP3 audio file', ['mp3'], 'any audio player'],
    flac: ['FLAC audio file', ['flac'], 'VLC, or most music players'],
    ogg: ['Ogg audio file', ['ogg', 'oga', 'opus', 'ogv', 'spx'], 'VLC or a web browser'],
    rtf: ['rich text document', ['rtf', 'doc'], 'Word or WordPad'],
    sqlite: ['SQLite database', ['sqlite', 'sqlite3', 'db', 'db3'], 'DB Browser for SQLite'],
    html: ['web page', ['html', 'htm', 'xhtml', 'mht'], 'any web browser'],
    xml: ['XML data', ['xml', 'xsd', 'xsl', 'rss', 'gpx', 'kml', 'plist', 'config', 'resx', 'drawio', 'xhtml', 'html', 'svg', 'dae', 'musicxml', 'fb2'], 'a text editor'],
    json: ['JSON data', ['json', 'geojson', 'ipynb', 'map', 'webmanifest', 'har'], 'a text editor'],
    text: ['plain text', ['txt', 'csv', 'tsv', 'md', 'log', 'ini', 'srt', 'vtt', 'ics', 'vcf', 'eml', 'yml', 'yaml', 'sql', 'tex', 'bat', 'sh', 'ps1'], 'a text editor'],
    program: ['program', ['exe', 'dll', 'sys', 'scr', 'com', 'msi', 'ocx', 'cpl', 'mui', 'efi', 'so', 'dylib', 'bin', 'o', 'node', 'pyd', 'class', 'app'], 'your computer, if you trust it'],
    lnk: ['Windows shortcut', ['lnk'], ''],
    url: ['web link', ['url', 'webloc'], 'any web browser'],
    gdoc: ['Google Drive link', ['gdoc', 'gsheet', 'gslides', 'gform', 'gdraw'], 'any web browser, when signed in to Google'],
    lfs: ['Git LFS placeholder', [], ''],
    tnef: ['Outlook "winmail.dat" bundle', ['dat'], ''],
    appledouble: ['Mac helper file', [], ''],
    base64: ['file stored as text (Base64)', ['b64', 'base64'], ''],
  };

  const DOC_LIKE = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'rtf', 'jpg', 'jpeg', 'png', 'gif', 'mp3', 'mp4', 'mov', 'zip', 'heic', 'html']);
  const RUNNABLE = new Set(['exe', 'scr', 'com', 'bat', 'cmd', 'pif', 'js', 'jse', 'vbs', 'vbe', 'wsf', 'hta', 'msi', 'ps1', 'lnk', 'jar', 'cpl']);
  const UNFINISHED = new Set(['crdownload', 'part', 'partial', 'download', 'opdownload', 'aria2', '!ut', 'filepart']);
  const SHARED = new Set(['msg', 'pub', 'key', 'db', 'dat', 'dot', 'bin', 'o', 'app', 'map', 'node', 'class']); // endings many programs use
  const ZIP_BASED = new Set(['zip', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'epub', 'iwork', 'apk', 'jar']);
  const TEXTY = new Set(['text', 'html', 'xml', 'json', 'svg', 'base64', 'gdoc', 'url', 'lfs', 'rtf']);

  // ---- small helpers ----
  const latin = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; };
  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  const be32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
  const u64 = (b, o) => u32(b, o) + u32(b, o + 4) * 4294967296;
  const starts = (b, ...sig) => sig.every((v, i) => b[i] === v);
  const lastIndexOf = (b, sig) => { for (let i = b.length - sig.length; i >= 0; i--) if (sig.every((v, k) => b[i + k] === v)) return i; return -1; };
  const isZero = (b) => { for (let i = 0; i < b.length; i++) if (b[i]) return false; return true; };
  const extOf = (name) => { const m = /\.([^.\\/\s]{1,12})$/.exec(name); return m ? m[1].toLowerCase() : ''; };
  const withExt = (name, ext) => (extOf(name) ? name.replace(/\.[^.]*$/, '') : name) + '.' + ext;
  const percent = (part, whole) => { const p = Math.round((part / whole) * 100); return p < 1 ? 'less than 1%' : p > 99 && part < whole ? 'more than 99%' : p + '%'; };
  const bytes = (n) => n < 1024 ? n + ' bytes' : n < MB ? (n / 1024).toFixed(1) + ' KB' : n < 1024 * MB ? (n / MB).toFixed(1) + ' MB' : (n / 1024 / MB).toFixed(2) + ' GB';
  const a = (noun) => (/(plain text|data)$/.test(noun) ? '' : /^([aeiou]|SVG|M[4PK]|XML|xz)/i.test(noun) ? 'an ' : 'a ') + noun;

  let crcTable;
  function crc32(b) {
    if (!crcTable) crcTable = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function decodeText(head) {
    if (starts(head, 0xff, 0xfe)) return new TextDecoder('utf-16le').decode(head);
    if (starts(head, 0xfe, 0xff)) return new TextDecoder('utf-16be').decode(head);
    if (head.includes(0)) return null;
    let odd = 0;
    for (const c of head) if (c < 32 && c !== 9 && c !== 10 && c !== 13 && c !== 12 && c !== 27) odd++;
    return odd > head.length / 100 ? null : new TextDecoder('utf-8').decode(head).replace(/^\uFEFF/, '');
  }

  // ---- what is it really? ----
  function sniff(h) {
    const s = latin(h.subarray(0, 1024));
    if (s.includes('%PDF-')) return 'pdf';
    if (starts(h, 0xff, 0xd8, 0xff)) return 'jpg';
    if (starts(h, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
    if (/^GIF8[79]a/.test(s)) return 'gif';
    if (s.startsWith('RIFF')) return { 'WEBP': 'webp', 'WAVE': 'wav', 'AVI ': 'avi' }[s.slice(8, 12)] || 'unknown';
    if (/^PK(\x03\x04|\x05\x06|\x07\x08)/.test(s)) return 'zip';
    if (starts(h, 0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) return 'ole';
    if (s.slice(4, 8) === 'ftyp') {
      const brand = s.slice(8, 12);
      const brands = s.slice(8, Math.min(8 + 64, Math.max(16, be32(h, 0))));
      if (/^avi[fs]/.test(brand)) return 'avif';
      if (/^(hei|hev|mif1|msf1)/.test(brand)) return /avif/.test(brands) ? 'avif' : 'heic';
      return brand === 'qt  ' ? 'mov' : /^M4[AB]/.test(brand) ? 'm4a' : 'mp4';
    }
    if (/^(moov|mdat|wide|free|skip|pnot)$/.test(s.slice(4, 8))) return 'mov';
    if (starts(h, 0x1f, 0x8b)) return 'gz';
    if (/^BZh[1-9]1AY/.test(s)) return 'bz2';
    if (starts(h, 0xfd, 0x37, 0x7a, 0x58, 0x5a, 0)) return 'xz';
    if (starts(h, 0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c)) return '7z';
    if (s.startsWith('Rar!\x1a\x07')) return 'rar';
    if (starts(h, 0x28, 0xb5, 0x2f, 0xfd)) return 'zst';
    if (starts(h, 0x1a, 0x45, 0xdf, 0xa3)) return s.slice(0, 80).includes('webm') ? 'webm' : 'mkv';
    if (s.startsWith('ID3') || (h[0] === 0xff && [0xfb, 0xfa, 0xf3, 0xf2, 0xe3, 0xe2].includes(h[1]))) return 'mp3';
    if (s.startsWith('fLaC')) return 'flac';
    if (s.startsWith('OggS')) return 'ogg';
    if (s.startsWith('SQLite format 3\0')) return 'sqlite';
    if (starts(h, 0x4c, 0, 0, 0, 1, 0x14, 2, 0)) return 'lnk';
    if (s.startsWith('{\\rtf')) return 'rtf';
    if (starts(h, 0x78, 0x9f, 0x3e, 0x22)) return 'tnef';
    if (starts(h, 0, 5, 0x16, 7)) return 'appledouble';
    if (starts(h, 0x49, 0x49, 0x2a, 0) || starts(h, 0x4d, 0x4d, 0, 0x2a)) return 'tiff';
    if (s.startsWith('BM') && h.length > 30 && u32(h, 6) === 0 && [12, 40, 52, 56, 64, 108, 124].includes(u32(h, 14))) return 'bmp';
    if (s.startsWith('MZ') || s.startsWith('\x7fELF') || [0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe].includes(be32(h, 0))) return 'program';

    const text = decodeText(h);
    if (text === null) return 'unknown';
    const t = text.trimStart();
    if (t.startsWith('version https://git-lfs.github.com/')) return 'lfs';
    if (/^\[InternetShortcut\]/i.test(t)) return 'url';
    if (/^(<!--[\s\S]*?-->\s*)*(<!doctype html|<html|<head|<body)/i.test(t)) return 'html';
    if (/^<\?xml/i.test(t)) return /<svg[\s>]/i.test(t) ? 'svg' : /<html[\s>]/i.test(t) ? 'html' : 'xml';
    if (/^<svg[\s>]/i.test(t)) return 'svg';
    if (/^\{/.test(t) && /"(doc_id|resource_id)"|"url"\s*:\s*"https:\/\/(docs|drive)\.google\.com/.test(t)) return 'gdoc';
    if (/^(JVBERi0|UEsDB|\/9j\/|iVBORw0KGgo|0M8R4KGx|R0lGOD)/.test(t) && /^[A-Za-z0-9+/=\s]+$/.test(t.slice(0, 400))) return 'base64';
    if (/^[[{]\s*["{[\]}\d]/.test(t)) return 'json';
    return 'text';
  }

  // ---- blank areas (long runs of zeros mean the data was never written) ----
  async function blankScan(src) {
    const step = 4096;
    const readAt = (o) => src.read(o, Math.min(step, src.size - o));
    let any = false;
    if (src.size <= 4 * MB) any = !isZero(await src.read(0, src.size));
    else for (let i = 0; i <= 256 && !any; i++) any = !isZero(await readAt(Math.floor(((src.size - step) * i) / 256)));
    if (!any) return { all: true, tail: src.size };
    if (!isZero(await readAt(Math.max(0, src.size - step)))) return { all: false, tail: 0 };
    // This assumes one solid blank tail, which is how interrupted downloads look
    let lo = 0, hi = src.size;
    while (hi - lo > step) {
      const mid = Math.floor((lo + hi) / 2);
      const probes = await Promise.all([0, 0.25, 0.5, 0.75].map((f) => readAt(Math.floor(mid + (src.size - mid - 1) * f))));
      if (probes.every(isZero)) hi = mid; else lo = mid;
    }
    return { all: false, tail: src.size - hi };
  }

  // ---- structure checks ----
  // Each returns null (complete), undefined (this file cannot prove it either way)
  // or a problem: { kind, note, missing?, at? }. "used" is where the data stops being blank.
  const cut = (note, missing) => ({ kind: 'cut', note, missing });
  const hurt = (note, at) => ({ kind: 'hurt', note, at });

  const CHECKS = {
    async pdf(src) {
      const tail = latin(await src.read(Math.max(0, src.size - 65536), 65536));
      if (!tail.includes('%%EOF')) return cut('A complete PDF finishes with an "%%EOF" mark. This one never reaches it.');
      if (/\/Encrypt\s*(\d|<<)/.test(tail)) return { kind: 'lock', note: 'The PDF has a protection setting.' };
      return null;
    },

    async jpg(src) {
      if (src.size > WHOLE) return undefined;
      const b = await src.read(0, src.size);
      let i = 2, picture = false;
      while (i < b.length) {
        if (b[i] !== 0xff) { if (!picture) return hurt('The photo\'s header is scrambled.', i); i++; continue; }
        const m = b[i + 1];
        if (m === undefined) break;
        if (m === 0xff) { i++; continue; }
        if (m === 0xd9) return picture ? null : hurt('The photo has a header but no picture in it.', i);
        if (m === 0 || m === 1 || (m >= 0xd0 && m <= 0xd8)) { i += 2; continue; }
        if (i + 3 >= b.length) break;
        if (m === 0xda) picture = true;
        i += 2 + ((b[i + 2] << 8) | b[i + 3]);
      }
      return cut('A complete JPEG finishes with an end mark. This one stops before it.');
    },

    async png(src) {
      let o = 8, seen = 0;
      while (o + 8 <= src.size) {
        const h = await src.read(o, 8);
        const len = be32(h, 0), type = latin(h.subarray(4, 8));
        if (!/^[A-Za-z]{4}$/.test(type)) return hurt('The image data turns to nonsense part of the way through.', o);
        const end = o + 12 + len;
        if (end > src.size) return cut('The image stops in the middle of a block of picture data.', end - src.size);
        if (len <= WHOLE && seen < WHOLE) {
          const body = await src.read(o + 4, len + 8);
          seen += len;
          if (crc32(body.subarray(0, len + 4)) !== be32(body, len + 4)) return hurt('One block of the image fails its built-in checksum, so its data has changed.', o);
        }
        if (type === 'IEND') return null;
        o = end;
      }
      return cut('A complete PNG finishes with an end block. This one never reaches it.');
    },

    async gif(src) {
      if (src.size > WHOLE) return undefined;
      const b = await src.read(0, src.size);
      const table = (flags) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
      const skipBlocks = (o) => { while (o < b.length && b[o]) o += b[o] + 1; return o + 1; };
      let o = 13 + table(b[10]);
      while (o < b.length) {
        if (b[o] === 0x3b) return null;
        if (b[o] === 0x21) o = skipBlocks(o + 2);
        else if (b[o] === 0x2c) o = skipBlocks(o + 11 + table(b[o + 9]));
        else return hurt('The animation data turns to nonsense part of the way through.', o);
      }
      return cut('A complete GIF finishes with an end mark. This one never reaches it.');
    },

    async riff(src) {
      const want = u32(await src.read(4, 4), 0);
      if (want === 0 || want === 0xffffffff) return { kind: 'index', note: 'The length was never filled in, so the recording was not closed properly.' };
      return want + 8 > src.size + 1 ? cut('The file says how long it should be, and it is shorter than that.', want + 8 - src.size) : null;
    },

    async mp4(src, used) {
      let o = 0, index = false, media = false;
      while (o + 8 <= src.size) {
        const h = await src.read(o, 16);
        const type = latin(h.subarray(4, 8));
        if (!/^[\x20-\x7e\xa9]{4}$/.test(type)) {
          if (index && media) return null; // harmless padding after a complete video
          return hurt('The video data turns to nonsense part of the way through.', o);
        }
        let len = be32(h, 0);
        if (len === 1) len = be32(h, 8) * 4294967296 + be32(h, 12);
        if (len === 0) len = src.size - o;
        if (len < 8) return hurt('The video\'s table of contents is damaged.', o);
        if (type === 'moov' || type === 'moof') index = true;
        if (type === 'mdat') media = true;
        if (o + len > src.size) return Object.assign(cut('The video stops before its own stated length.', o + len - src.size), { index });
        if (type === 'mdat' && used < o + len - 4096) return hurt('Part of the video was never written.', used);
        o += len;
      }
      if (!index) return { kind: 'index', note: 'The pictures and sound are there, but the index that tells a player how to read them is missing.' };
      return null;
    },

    async '7z'(src) {
      const h = await src.read(0, 32);
      const off = u64(h, 12), len = u64(h, 20);
      if (!off && !len) return src.size > 32 ? cut('The archive was never finished: its list of contents is empty.') : null;
      return 32 + off + len > src.size ? cut('The archive\'s list of contents sits past the end of this file.', 32 + off + len - src.size) : null;
    },

    async bmp(src) {
      const want = u32(await src.read(0, 8), 2);
      return want > src.size + 1024 ? cut('The image is shorter than its own stated length.', want - src.size) : null;
    },

    async sqlite(src) {
      const h = await src.read(0, 100);
      const page = (h[16] << 8 | h[17]) === 1 ? 65536 : h[16] << 8 | h[17];
      const want = page * be32(h, 28);
      return be32(h, 24) === be32(h, 92) && want > src.size ? cut('The database is shorter than its own stated length.', want - src.size) : null;
    },

    async ole(src) {
      // Old Office files are a small disk image. Find the last block in use and see if it is here.
      const h = await src.read(0, 512);
      const sector = 1 << u16(h, 30), tables = u32(h, 44), last = Math.min(tables, 109) - 1;
      if (sector < 512 || sector > 4096 || last < 0) return hurt('The header is damaged.', 0);
      const missing = (n) => (n + 1) * sector + 1 - src.size;
      const at = u32(h, 76 + last * 4);
      if (missing(at) > 0 || missing(u32(h, 48)) > 0) return cut('The file\'s list of contents sits past the end of this file.');
      if (tables > 109) return undefined;
      const table = await src.read((at + 1) * sector, sector);
      let k = Math.floor(table.length / 4) - 1;
      while (k > 0 && u32(table, k * 4) === 0xffffffff) k--;
      const short = missing(last * (sector / 4) + k);
      return short > 0 ? cut('The file is shorter than its own list of contents says.', short) : null;
    },

    async mkv(src) {
      const b = await src.read(0, 4096);
      const num = (o) => { // variable-length number: [value or null for "unknown", bytes used]
        let n = 1, mask = 0x80;
        while (n <= 8 && !(b[o] & mask)) { n++; mask >>= 1; }
        let v = b[o] & (mask - 1), ones = v === mask - 1;
        for (let i = 1; i < n; i++) { v = v * 256 + b[o + i]; if (b[o + i] !== 255) ones = false; }
        return [ones ? null : v, n];
      };
      const [head, n] = num(4);
      const at = 4 + n + head;
      if (head === null || be32(b, at) !== 0x18538067) return undefined;
      const [len, m] = num(at + 4);
      if (len === null) return undefined;
      const want = at + 4 + m + len;
      return want > src.size ? cut('The video is shorter than its own stated length.', want - src.size) : null;
    },

    async ogg(src) {
      const from = Math.max(0, src.size - 70000);
      const b = await src.read(from, src.size - from);
      const o = lastIndexOf(b, [0x4f, 0x67, 0x67, 0x53]);
      if (o < 0 || o + 27 > b.length) return cut('The sound stops in the middle of a block.');
      let len = 27 + b[o + 26];
      for (let i = 0; i < b[o + 26]; i++) len += b[o + 27 + i] || 0;
      return o + len > b.length || !(b[o + 5] & 4) ? cut('A complete Ogg file marks its last block. This one has no such mark.') : null;
    },

    async mp3(src) {
      const b = await src.read(0, Math.min(src.size, MB));
      const o = latin(b).search(/Xing|Info\0\0\0/);
      if (o < 0 || !(be32(b, o + 4) & 2)) return undefined;
      const want = o - 40 + be32(b, o + (be32(b, o + 4) & 1 ? 12 : 8));
      return want > src.size + 256 ? cut('The track is shorter than its own stated length.', want - src.size) : null;
    },

    async tiff(src) {
      const h = await src.read(0, 8);
      const at = h[0] === 0x49 ? u32(h, 4) : be32(h, 4);
      return at + 2 > src.size ? cut('The image\'s list of contents sits past the end of this file.', at + 2 - src.size) : undefined;
    },

    async rtf(src) {
      const end = latin(await src.read(Math.max(0, src.size - 512), 512)).replace(/[\s\0]+$/, '');
      return end.endsWith('}') ? null : cut('A complete rich text file finishes with a closing bracket. This one does not.');
    },
  };
  CHECKS.webm = CHECKS.mkv;
  CHECKS.webp = CHECKS.wav = CHECKS.avi = CHECKS.riff;
  CHECKS.mov = CHECKS.m4a = CHECKS.heic = CHECKS.avif = CHECKS.mp4;
  delete CHECKS.riff;

  // Packed formats never contain long blank stretches, so a blank tail means missing data.
  const PACKED = new Set(['mp3', 'flac', 'ogg', 'mkv', 'webm', 'avi', 'webp', 'gz', 'bz2', 'xz', 'zst', '7z', 'rar']);

  // ZIP covers modern Office files, e-books and apps too, so it also refines the type.
  async function inspectZip(src) {
    const len = Math.min(src.size, 65557);
    const tail = await src.read(src.size - len, len);
    const e = lastIndexOf(tail, [0x50, 0x4b, 5, 6]);
    if (e < 0 || e + 22 > tail.length) {
      const front = latin(await src.read(0, Math.min(src.size, MB)));
      return { type: zipType(front.match(/PK\x03\x04[\s\S]{26}[\x20-\x7e]{1,80}/g)?.map((m) => m.slice(30)) || [], front), problem: cut('Files like this keep their list of contents at the very end. That list is missing.') };
    }
    const count = u16(tail, e + 10), size = u32(tail, e + 12), off = u32(tail, e + 16);
    const big = off === 0xffffffff || size === 0xffffffff || count === 0xffff;
    if (big) return { type: zipType([], latin(await src.read(0, 4096))), problem: undefined };
    const start = src.size - len + e - size; // real position, even with data glued on the front
    const shift = start - off;
    if (shift < 0) return { type: zipType([], latin(await src.read(0, 4096))), problem: hurt('Part of the file is missing from the middle or the start.', 0) };
    const dir = await src.read(start, Math.min(size, 16 * MB));
    const names = [], heads = [];
    let locked = false, o = 0;
    while (o + 46 <= dir.length && u32(dir, o) === 0x02014b50) {
      const n = u16(dir, o + 28);
      if (u16(dir, o + 8) & 1) locked = true;
      names.push(latin(dir.subarray(o + 46, o + 46 + n)));
      heads.push(u32(dir, o + 42) + shift);
      o += 46 + n + u16(dir, o + 30) + u16(dir, o + 32);
    }
    const type = zipType(names, latin(await src.read(0, 200)));
    if (names.length < count) return { type, names, problem: hurt('The list of contents is damaged.', start) };
    const every = Math.ceil(heads.length / 400);
    for (let i = 0; i < heads.length; i += every) {
      if (u32(await src.read(heads[i], 4), 0) !== 0x04034b50) return { type, names, problem: hurt(`"${names[i]}" inside it is unreadable.`, heads[i]) };
    }
    return { type, names, problem: locked ? { kind: 'lock', note: 'The files inside are encrypted.' } : null };
  }

  function zipType(names, front) {
    const has = (p) => names.some((n) => n.startsWith(p));
    if (has('word/')) return 'docx';
    if (has('xl/')) return 'xlsx';
    if (has('ppt/')) return 'pptx';
    const mime = /mimetype(application\/[\w.+-]+)/.exec(front);
    if (mime) {
      if (mime[1].startsWith('application/epub')) return 'epub';
      const od = { text: 'odt', spreadsheet: 'ods', presentation: 'odp' }[mime[1].split('opendocument.')[1]?.split(/[^a-z]/)[0]];
      if (od) return od;
    }
    if (has('AndroidManifest.xml')) return 'apk';
    if (has('Index/') || has('Index.zip')) return 'iwork';
    if (has('META-INF/MANIFEST.MF')) return 'jar';
    return 'zip';
  }

  // Old Office files hold a small folder of named streams. The names give the type away.
  async function oleType(src) {
    const h = await src.read(0, 512);
    const sector = 1 << u16(h, 30), perTable = sector / 4, names = new Set();
    if (sector < 512 || sector > 4096) return 'ole';
    let at = u32(h, 48);
    for (let n = 0; n < 256 && at < 0xfffffff0; n++) {
      const dir = await src.read((at + 1) * sector, sector);
      for (let o = 0; o + 128 <= dir.length; o += 128) {
        const len = Math.min(64, u16(dir, o + 64));
        if (len > 2) names.add(new TextDecoder('utf-16le').decode(dir.subarray(o, o + len - 2)));
      }
      const table = Math.floor(at / perTable);
      if (table > 108) break;
      const link = await src.read((u32(h, 76 + table * 4) + 1) * sector + (at % perTable) * 4, 4);
      if (link.length < 4) break;
      at = u32(link, 0);
    }
    if (names.has('EncryptedPackage')) return 'locked';
    if (names.has('WordDocument')) return 'doc';
    if (names.has('PowerPoint Document')) return 'ppt';
    if (names.has('Workbook') || names.has('Book')) return 'xls';
    if (names.has('__properties_version1.0')) return 'msg';
    return 'ole';
  }

  // ---- put it together ----
  // Results: danger (do not open), broken (needs a new copy), fixable (you can fix it), healthy.
  async function diagnose(src) {
    const { name, size } = src;
    const ext = extOf(name);
    const base = name.replace(/^.*[\\/]/, '');
    const out = { name: base, size, ext, type: null, typeName: null, verdict: 'healthy', title: '', why: '', steps: [], rename: null, strip: [{ kind: 'data', part: 1 }] };
    const say = (verdict, title, why, ...steps) => Object.assign(out, { verdict, title, why, steps });
    const getAgain = 'Download or copy the file again, and wait until it has completely finished.';
    const askAgain = 'If it came from someone else, ask them to send it again. A shared link is safer than an email attachment for big files.';

    // Names that give the answer away
    const inner = extOf(base.slice(0, -ext.length - 1));
    if (RUNNABLE.has(ext) && DOC_LIKE.has(inner)) {
      return say('danger', 'Do not open this. It is a program pretending to be a document.', `The name says ".${inner}", but the real ending is ".${ext}", which runs code on your computer. This is a common way to spread viruses.`, 'Do not double-click it.', 'Delete it, and warn the person whose account sent it: they may have been hacked.');
    }
    if (base.startsWith('~$')) {
      return say('fixable', 'This is a leftover lock file, not your document.', 'Office makes a small hidden file starting with "~$" while a document is open. It never contains your work.', `Look in the same folder for a file with nearly the same name, ending in "${base.slice(2)}".`);
    }
    if (UNFINISHED.has(ext)) {
      return say('broken', 'The download has not finished.', `Browsers add ".${ext}" to a file while it is still downloading.`, 'Open your browser\'s downloads list and press Resume.', 'If there is no Resume button, delete this file and download it again.');
    }
    if (ext === 'icloud') {
      return say('fixable', 'The real file is still in iCloud.', 'This is a small placeholder. The document itself has not been downloaded to this computer.', 'In Finder, click the cloud icon next to the file and wait for it to download.');
    }
    if (size === 0) {
      out.strip = [{ kind: 'missing', part: 1 }];
      return say('broken', 'The file is empty.', 'It has a name but contains nothing at all (0 bytes). The download, copy or save failed before any data arrived.', getAgain, askAgain);
    }

    const head = await src.read(0, Math.min(size, 65536));
    const blank = await blankScan(src);
    if (blank.all) {
      out.strip = [{ kind: 'blank', part: 1 }];
      return say('broken', 'The file is blank inside.', `It takes up ${bytes(size)}, but every part checked holds only zeros. This happens when a computer or drive loses power, or is unplugged, while saving.`, 'Nothing can be recovered from this copy. Look for another: an email attachment, a cloud backup or an older version.', 'On Windows, right-click the file and try "Restore previous versions".');
    }

    let type = sniff(head), problem;
    if (type === 'zip') ({ type, problem } = await inspectZip(src));
    else if (CHECKS[type]) problem = await CHECKS[type](src, size - blank.tail);
    if (!problem && PACKED.has(type) && blank.tail > Math.max(8192, size * 0.02)) problem = cut('');
    if (type === 'ole') type = await oleType(src);
    out.type = type;
    out.typeName = TYPES[type]?.[0] || null;
    const label = out.typeName;
    const usual = Object.keys(TYPES).filter((k) => TYPES[k][1].includes(ext));
    const matches = usual.includes(type);
    const expected = SHARED.has(ext) && !matches ? [] : usual;
    const wanted = expected.length ? TYPES[expected[0]][0] : `".${ext}" file`;

    // Things that are never what they look like
    if (type === 'program' && DOC_LIKE.has(ext)) {
      return say('danger', 'Do not open this. It is a program pretending to be a document.', `The name says ".${ext}", but the contents are computer code that can run. A real ${wanted} never looks like this.`, 'Do not rename it and do not run it.', 'Delete it, then run a virus scan if you already tried to open it.');
    }
    if (type === 'lnk') return say('fixable', 'This is only a shortcut, not the file itself.', 'A shortcut points to a file on the computer where it was made. The document was never copied or sent.', 'Ask the sender to right-click the shortcut, choose "Open file location", and send the real file from there.');
    if (type === 'gdoc') return say('fixable', 'This is only a link to a Google Drive file.', 'The document lives online. This small file just points to it, so it is useless without access.', 'Ask the owner to open it in Google Drive and choose File, then Download, or to share it with your account.');
    if (type === 'lfs') return say('fixable', 'This is a Git LFS placeholder.', 'The project keeps large files somewhere else. You received the pointer, not the file.', 'In the project folder, run: git lfs install, then git lfs pull.', 'If you downloaded a ZIP from GitHub, open the file on the website and use its Download button.');
    if (type === 'tnef') return say('fixable', 'This is an Outlook "winmail.dat" bundle.', 'Outlook wrapped the real attachments in a format that other mail programs cannot read.', 'Ask the sender to change the message format to HTML or Plain Text in Outlook and send it again.', 'Or open it with a free winmail.dat reader.');
    if (type === 'appledouble') return say('fixable', 'This is a Mac helper file, not your document.', 'Macs create small files starting with "._" on USB sticks and in ZIP files. They hold icons and tags only.', `Look for "${base.replace(/^\._/, '')}" in the same folder and open that.`);
    if (type === 'base64' && !matches) return say('fixable', 'The file is there, but written out as text.', 'It was sent in an email format (Base64) and never turned back into a normal file.', 'Ask the sender to attach the file again, or paste its contents into a Base64-to-file converter you trust. Avoid online ones for private documents.');

    // A web page or an error message saved under the wrong name
    if ((type === 'html' || type === 'json' || type === 'xml') && expected.length && !matches && !expected.some((k) => TEXTY.has(k))) {
      const text = decodeText(head) || '';
      if (type === 'html' && /<table[\s>]/i.test(text) && (ext === 'xls' || ext === 'xlsx')) {
        if (ext === 'xlsx') out.rename = withExt(base, 'xls');
        return say('fixable', 'This is a web table named like an Excel file.', `Some websites export "Excel" files that are really web pages.${ext === 'xlsx' ? ' Excel refuses to open them when the name ends in ".xlsx".' : ' Excel shows a warning, but can still open them.'}`, ext === 'xlsx' ? 'Rename it so it ends in ".xls", open it in Excel and press Yes on the warning.' : 'Open it in Excel and press Yes on the warning.', 'Then use Save As and choose "Excel Workbook" to make a normal file.');
      }
      const title = /<title[^>]*>([^<]{1,120})/i.exec(text)?.[1].replace(/\s+/g, ' ').trim();
      if (type === 'html') return say('broken', `This is a web page, not ${a(wanted)}.`, `The website sent a page instead of your file.${title ? ` The page is titled "${title}".` : ''} Usually that means you were signed out, the link expired, or the site showed an error.`, 'Sign in to the website again, then download the file with its own button, not with "Save link as".', 'To see what the page says, rename a copy so it ends in ".html" and open it.');
      return say('broken', `This is a message from a website, not ${a(wanted)}.`, 'The server sent an error or a reply meant for a program instead of your file.', `Open it with a text editor to read the message: "${text.trim().replace(/\s+/g, ' ').slice(0, 140)}"`, 'Then download the file again.');
    }

    // The end is blank or cut off
    const done = size - blank.tail;
    if (problem && blank.tail >= 4096 && problem.kind !== 'lock') {
      out.strip = [{ kind: 'data', part: done / size }, { kind: 'blank', part: blank.tail / size }];
      return say('broken', 'Only the first part of the file arrived.', `It looks full-sized, but the last ${percent(blank.tail, size)} is blank. The download or copy stopped and left the rest unfilled.`, getAgain, 'If it is on a USB stick or memory card, copy it again and use "Eject" before unplugging.');
    }
    if (problem?.kind === 'cut') {
      const whole = problem.missing ? size + problem.missing : 0;
      out.strip = [{ kind: 'data', part: whole ? size / whole : 0.8 }, { kind: 'missing', part: whole ? problem.missing / whole : 0.2 }];
      const lost = whole ? ` At least ${bytes(problem.missing)} (${percent(problem.missing, whole)}) is missing.` : '';
      const partial = { pdf: 'Some PDF readers can show the first pages. Try opening it in a web browser.', jpg: 'Some viewers can show the top of the photo. Try a web browser.', mp4: problem.index ? 'VLC can probably play it up to where it stops.' : '', mov: problem.index ? 'VLC can probably play it up to where it stops.' : '', wav: 'VLC can probably play it up to where it stops.', avi: 'VLC can probably play it up to where it stops.' }[type];
      return say('broken', 'The end of the file is missing.', `${problem.note}${lost} This is what an interrupted download or copy leaves behind.`, getAgain, ...(partial ? [partial] : []), askAgain);
    }
    if (problem?.kind === 'index') {
      out.strip = [{ kind: 'data', part: 0.94 }, { kind: 'missing', part: 0.06 }];
      return say('broken', 'The recording was never finished.', `${problem.note} This happens when a camera or phone loses power, or the app closes, while recording.`, 'Check the memory card or phone first: there may be a complete copy.', 'The video can often be rescued. Search for "untrunc", a free tool that repairs a video using a good one from the same camera.', 'Keep this copy, and work on a duplicate.');
    }
    if (problem?.kind === 'hurt') {
      const at = Math.min(0.96, Math.max(0.02, (problem.at || 0) / size));
      out.strip = [{ kind: 'data', part: at }, { kind: 'hurt', part: 0.03 }, { kind: 'data', part: Math.max(0.01, 0.97 - at) }];
      const office = { docx: 'In Word, choose File, Open, pick the file once, then use the arrow beside Open and choose "Open and Repair".', xlsx: 'In Excel, choose File, Open, pick the file once, then use the arrow beside Open and choose "Open and Repair".', pptx: 'Try opening it in Google Slides or LibreOffice, which ignore some damage.' }[type];
      return say('broken', 'The file is damaged inside.', `${problem.note} The size is right, but some of the contents changed. Causes include a failing drive, a bad USB stick, or a transfer that went wrong.`, ...(office ? [office] : []), getAgain, 'If other files on the same drive have this problem, back up that drive now.');
    }

    // Unreadable start
    if (type === 'unknown') {
      const startBlank = isZero(head.subarray(0, 512));
      if (expected.length && !expected.every((k) => TEXTY.has(k))) {
        out.strip = [{ kind: startBlank ? 'blank' : 'hurt', part: 0.1 }, { kind: 'data', part: 0.9 }];
        return say('broken', startBlank ? 'The beginning of the file is blank.' : `The inside does not look like ${a(wanted)}.`, startBlank ? 'Programs read the start of a file first, so they cannot tell what it is.' : `Every ${wanted} starts with a known pattern. This file starts with something else, so it was damaged, encrypted, or made by a different program.`, getAgain, 'If many of your files suddenly look like this, stop and get help before changing anything: it can be a sign of ransomware.');
      }
      return say('healthy', 'This is not a file type I know.', expected.length ? 'It should be text, but it contains other data.' : `No common program uses ".${ext || '(no ending)'}" with contents like this. It probably belongs to one specific app.`, 'Ask the sender which program made it.', 'If it came out of an app, open it from inside that app instead of double-clicking.');
    }

    // Healthy, but the name is wrong
    const looseText = TEXTY.has(type) && (!expected.length || expected.some((k) => TEXTY.has(k)));
    if (!matches && !looseText && !(type === 'zip' && expected.some((k) => ZIP_BASED.has(k))) && type !== 'ole' && type !== 'locked') {
      const right = type === 'text' && /^xls/.test(ext) ? 'csv' : TYPES[type][1][0];
      const known = expected.length > 0;
      if (known || !ext) {
        out.rename = known ? withExt(base, right) : `${base}.${right}`;
        return say('fixable', known ? `It is really ${a(type === 'text' && right === 'csv' ? 'plain text table (CSV)' : label)}, with the wrong ending.` : `The name has no ending. This is ${a(label)}.`, known ? `The name says ".${ext}", so your computer uses the wrong program. The file itself is fine.` : 'Your computer uses the last part of the name to pick a program. The file itself is fine.', `Rename it to "${out.rename}".`, `Then open it with ${TYPES[type][2]}.`);
      }
      return say('healthy', `No damage found. This is ${a(label)}.`, `The ending ".${ext}" is unusual, but the contents are a complete, normal ${label}.`, `Open it with ${TYPES[type][2]}.`);
    }

    if (type === 'locked' || problem?.kind === 'lock') {
      return say('healthy', type === 'pdf' ? 'The file is fine, but it is protected.' : 'The file is fine, but it needs a password.', type === 'pdf' ? 'The owner set a password or limits on it, such as no printing. Some small PDF apps cannot open protected files.' : 'Its contents are encrypted. Phones, email previews and some online viewers cannot open files like this.', 'Ask the person who sent it for the password.', type === 'pdf' ? 'Open it in a web browser or Adobe Reader, which support protected PDFs.' : `Open it on a computer with ${type === 'locked' ? 'Word, Excel or PowerPoint' : '7-Zip or another unzip program'}.`);
    }

    if (problem === undefined && !TEXTY.has(type) && type !== 'program') {
      return say('healthy', 'It looks normal, but I cannot tell if it is complete.', `This is ${a(label)}, and the name is right. This format does not record how long the file should be, so a copy that was cut short looks the same as a whole one.`, 'Compare its size with the original, or with the size shown on the download page.', `Open it with ${TYPES[type][2]}.`, 'If it stops early or shows an error, download or copy it again.');
    }
    const steps = [`Open it with ${TYPES[type][2] || 'the program that made it'}.`];
    if (['docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt'].includes(type)) steps.push('If Office says it is blocked, right-click the file, choose Properties, tick Unblock and press OK.');
    steps.push('If it still will not open, update that program, or copy the file to your desktop first and try from there.');
    return say('healthy', 'No damage found.', `This is ${a(label)} and its structure is complete. The problem is more likely the program, or permission to open the file.`, ...steps);
  }

  return { diagnose, sniff, crc32, bytes };
})();

if (typeof module !== 'undefined') module.exports = WontOpen;
