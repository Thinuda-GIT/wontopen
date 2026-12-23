'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { diagnose, crc32 } = require('./core.js');

// ---- build small but real files ----
const B = Buffer;
const be = (n) => { const b = B.alloc(4); b.writeUInt32BE(n); return b; };
const le = (n) => { const b = B.alloc(4); b.writeUInt32LE(n); return b; };
const cat = (...x) => B.concat(x.map((p) => (typeof p === 'string' ? B.from(p, 'latin1') : p)));

function png(w = 40, h = 40) {
  const chunk = (type, data) => { const body = cat(type, data); return cat(be(data.length), body, be(crc32(body))); };
  const raw = B.alloc((w * 3 + 1) * h);
  for (let i = 0; i < raw.length; i++) raw[i] = i % (w * 3 + 1) ? (i * 7919) & 255 : 0;
  return cat('\x89PNG\r\n\x1a\n', chunk('IHDR', cat(be(w), be(h), B.from([8, 2, 0, 0, 0]))), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', B.alloc(0)));
}

function zip(files, { encrypted = false } = {}) {
  const parts = [], dir = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = B.from(text), flags = encrypted ? 1 : 0;
    const common = cat(B.from([20, 0, flags, 0, 0, 0, 0, 0, 0, 0]), le(crc32(data)), le(data.length), le(data.length), B.from([name.length, 0, 0, 0]));
    const local = cat('PK\x03\x04', common, name, data);
    dir.push(cat('PK\x01\x02', B.from([20, 0]), common, B.alloc(10), le(at), name));
    parts.push(local);
    at += local.length;
  }
  const d = cat(...dir), n = dir.length;
  return cat(...parts, d, 'PK\x05\x06', B.from([0, 0, 0, 0, n, 0, n, 0]), le(d.length), le(at), B.from([0, 0]));
}

const docx = () => zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': '<w/>'.repeat(300), 'word/styles.xml': '<s/>'.repeat(300) });
const xlsx = () => zip({ '[Content_Types].xml': '<Types/>', 'xl/workbook.xml': '<w/>' });
const pdf = (extra = '') => B.from(`%PDF-1.7\n1 0 obj<<>>endobj\n${'%filler\n'.repeat(400)}trailer<<${extra}>>\nstartxref\n9\n%%EOF\n`);
const jpg = () => cat('\xff\xd8\xff\xe0\x00\x10JFIF\0\x01\x01\0\0\x01\0\x01\0\0', '\xff\xda\x00\x08\x01\x01\0\0\x3f\0', B.alloc(3000, 0x5a), '\xff\x00', B.alloc(200, 0x33), '\xff\xd9');
const gif = () => cat('GIF89a\x01\0\x01\0\x80\0\0', B.alloc(6, 1), '\x2c\0\0\0\0\x01\0\x01\0\0', '\x02\x02\x44\x01\0', '\x3b');
const box = (type, data) => cat(be(data.length + 8), type, data);
const mp4 = (withIndex = true, brand = 'isom') => cat(box('ftyp', cat(brand, be(0), brand)), box('mdat', B.alloc(5000, 9)), withIndex ? box('moov', B.alloc(400, 1)) : B.alloc(0));
const wav = () => cat('RIFF', le(36 + 4000), 'WAVEfmt ', le(16), B.alloc(16, 1), 'data', le(4000), B.alloc(4000, 7));
// 8 blocks of 512: header, block table, directory, then data
const ole = (stream) => {
  const b = B.alloc(4096, 0);
  cat('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1').copy(b);
  b.writeUInt16LE(9, 30); b.writeUInt32LE(1, 44); b.writeUInt32LE(1, 48); b.writeUInt32LE(0, 76);
  b.fill(255, 512, 1024);
  for (let i = 0; i < 7; i++) b.writeUInt32LE(i + 1, 512 + i * 4);
  B.from(stream, 'utf16le').copy(b, 1024);
  b.writeUInt16LE(stream.length * 2 + 2, 1024 + 64);
  b.writeUInt32LE(0xfffffffe, 512 + 4); // the directory is one block long
  b[4095] = 1;
  return b;
};
const mkv = (known = true) => cat('\x1a\x45\xdf\xa3\x84webm\x18\x53\x80\x67', known ? '\x01\0\0\0\0\0\x0f\xa0' : '\x01\xff\xff\xff\xff\xff\xff\xff', B.alloc(4000, 5));
const ogg = () => { const page = (flag) => cat('OggS\0', B.from([flag]), B.alloc(20, 1), B.from([2, 255, 100]), B.alloc(355, 6)); return cat(page(2), page(0), page(4)); };
const mp3 = () => cat('\xff\xfb\x90\x64', B.alloc(32), 'Xing', be(3), be(100), be(8000), B.alloc(7960, 0x55));
const exe = () => cat('MZ\x90\0', B.alloc(600, 0x90));

const look = (name, data) => {
  const buf = B.isBuffer(data) ? data : B.from(data);
  return diagnose({ name, size: buf.length, read: async (o, n) => new Uint8Array(buf.subarray(o, o + n)) });
};
const check = async (name, data, verdict, words, extra = {}) => {
  const r = await look(name, data);
  assert.equal(r.verdict, verdict, `${name}: ${r.title} / ${r.why}`);
  assert.match(r.title + ' ' + r.why + ' ' + r.steps.join(' '), words);
  assert.ok(r.steps.length, 'always says what to do next');
  const total = r.strip.reduce((n, s) => n + s.part, 0);
  assert.ok(Math.abs(total - 1) < 0.02, `strip adds up to 1, got ${total}`);
  for (const [k, v] of Object.entries(extra)) assert.deepEqual(r[k], v, `${name}.${k}`);
  return r;
};

test('complete files are called healthy', async () => {
  const good = { 'a.png': png(), 'a.docx': docx(), 'a.xlsx': xlsx(), 'a.pdf': pdf(), 'a.jpg': jpg(), 'a.jpeg': jpg(), 'a.gif': gif(), 'a.mp4': mp4(), 'a.mov': mp4(true, 'qt  '), 'a.wav': wav(), 'a.doc': ole('WordDocument'), 'a.webm': mkv(), 'a.ogg': ogg(), 'a.mp3': mp3(), 'a.rtf': '{\\rtf1 hello}', 'a.zip': zip({ 'x.txt': 'hi' }), 'a.html': '<!doctype html><p>hi', 'a.json': '{"a":1}', 'notes.txt': 'hello', 'data.csv': 'a,b\n1,2', 'icon.svg': '<svg xmlns="x"></svg>', 'setup.exe': exe() };
  for (const [name, data] of Object.entries(good)) await check(name, data, 'healthy', /No damage found/);
});

test('files cut short are caught, at any cut point', async () => {
  for (const [name, data] of Object.entries({ 'a.png': png(), 'a.docx': docx(), 'a.pdf': pdf(), 'a.jpg': jpg(), 'a.wav': wav(), 'a.zip': zip({ 'x.txt': 'hi'.repeat(500) }), 'a.doc': ole('WordDocument'), 'a.webm': mkv(), 'a.ogg': ogg(), 'a.mp3': mp3() })) {
    for (const keep of [0.3, 0.6, 0.85]) await check(name, data.subarray(0, Math.floor(data.length * keep)), 'broken', /end of the file is missing/);
  }
  const r = await check('a.wav', wav().subarray(0, 2022), 'broken', /missing/);
  assert.match(r.why, /50%/);
});

test('blank and empty files', async () => {
  await check('a.docx', '', 'broken', /empty/);
  await check('a.docx', B.alloc(50000), 'broken', /blank inside/);
  const half = B.concat([docx(), B.alloc(20000)]);
  docx().copy(half); half.fill(0, 1200);
  await check('a.docx', half, 'broken', /Only the first part/);
  await check('a.jpg', B.concat([B.alloc(600), jpg()]), 'broken', /beginning of the file is blank/);
});

test('formats that cannot prove they are complete say so', async () => {
  await check('a.flac', cat('fLaC', B.alloc(5000, 3)), 'healthy', /cannot tell if it is complete/);
  await check('a.webm', mkv(false), 'healthy', /cannot tell if it is complete/);
  await check('a.flac', cat('fLaC', B.alloc(50000, 3), B.alloc(40000)), 'broken', /Only the first part/);
  const v = mp4(); v.fill(0, 1000, 5024);
  await check('a.mp4', cat(v.subarray(0, 5024), box('free', B.alloc(9000))), 'broken', /./);
});

test('damage in the middle', async () => {
  const p = png(); p[p.length - 40] ^= 255;
  await check('a.png', p, 'broken', /damaged inside/);
  const z = docx(); z.fill(0, 60, 110);
  await check('a.docx', z, 'broken', /damaged inside/);
});

test('wrong endings come with a corrected name', async () => {
  await check('photo.jpg', mp4(true, 'heic'), 'fixable', /iPhone photo/, { rename: 'photo.heic' });
  await check('report.pdf', docx(), 'fixable', /Word document/, { rename: 'report.docx' });
  await check('table.xlsx', 'a,b\n1,2\n', 'fixable', /CSV/, { rename: 'table.csv' });
  await check('scan', pdf(), 'fixable', /no ending/, { rename: 'scan.pdf' });
  await check('my.holiday.png', jpg(), 'fixable', /JPEG/, { rename: 'my.holiday.jpg' });
  await check('old.docx', ole('WordDocument'), 'fixable', /old Word/, { rename: 'old.doc' });
});

test('endings that several programs share are not called wrong', async () => {
  await check('server.key', '-----BEGIN KEY-----', 'healthy', /No damage/);
  await check('de.msg', 'hello', 'healthy', /No damage/);
  await check('setup.msi', ole('Installer Workbook notes'), 'healthy', /old Office file/);
});

test('web pages saved as documents', async () => {
  const r = await check('invoice.pdf', '<!DOCTYPE html><html><head><title>Sign in &amp; go</title></head></html>', 'broken', /web page, not a PDF document/);
  assert.match(r.why, /Sign in/);
  await check('export.xlsx', '<html><table><tr><td>1</td></tr></table></html>', 'fixable', /web table/, { rename: 'export.xls' });
  await check('photo.jpg', '{"error":"expired"}', 'broken', /expired/);
});

test('pointers that are not the real file', async () => {
  await check('Report.docx', cat('\x4c\0\0\0\x01\x14\x02\0', B.alloc(300, 1)), 'fixable', /only a shortcut/);
  await check('Plan.gdoc', '{"url":"https://docs.google.com/open?id=1","doc_id":"1"}', 'fixable', /Google Drive/);
  await check('model.zip', 'version https://git-lfs.github.com/spec/v1\noid sha256:0\n', 'fixable', /Git LFS/);
  await check('~$plan.docx', B.alloc(162, 5), 'fixable', /lock file/);
  await check('._photo.jpg', cat('\0\x05\x16\x07', B.alloc(90, 1)), 'fixable', /Mac helper/);
  await check('winmail.dat', cat('\x78\x9f\x3e\x22', B.alloc(90, 1)), 'fixable', /winmail/);
  await check('film.mp4.crdownload', mp4(), 'broken', /not finished/);
  await check('a.pdf', pdf().toString('base64'), 'fixable', /Base64/);
});

test('passwords', async () => {
  await check('a.docx', ole('EncryptedPackage'), 'healthy', /password/);
  await check('a.pdf', pdf('/Encrypt 5 0 R'), 'healthy', /protected/);
  await check('a.zip', zip({ 'x.txt': 'hi' }, { encrypted: true }), 'healthy', /password/);
});

test('programs dressed up as documents', async () => {
  await check('invoice.pdf', exe(), 'danger', /Do not open/);
  await check('invoice.pdf.exe', exe(), 'danger', /Do not open/);
  await check('photo.jpg.lnk', 'x', 'danger', /Do not open/);
});

test('video with no index', async () => {
  await check('clip.mp4', mp4(false), 'broken', /never finished/);
});

test('junk never crashes it', async () => {
  let seed = 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const all = [png(), docx(), pdf(), jpg(), gif(), mp4(), wav(), ole('Workbook'), B.alloc(0)];
  const exts = ['png', 'docx', 'pdf', 'jpg', 'gif', 'mp4', 'wav', 'xls', '', 'xyz'];
  for (let i = 0; i < 1500; i++) {
    const b = B.from(all[Math.floor(rnd() * all.length)]).subarray(0, Math.floor(rnd() * 6000));
    for (let k = 0; k < 4 && b.length; k++) b[Math.floor(rnd() * b.length)] = Math.floor(rnd() * 256);
    const r = await look('f.' + exts[Math.floor(rnd() * exts.length)], b);
    assert.ok(r.title && r.why && r.steps.length && r.strip.every((s) => s.part >= 0 && s.part <= 1), JSON.stringify(r));
    assert.doesNotMatch(r.title + r.why + r.steps.join(), /undefined|NaN|null/);
  }
});
