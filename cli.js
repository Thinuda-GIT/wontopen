#!/usr/bin/env node
'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { diagnose, bytes } = require('./core.js');

async function check(file) {
  const handle = await fs.open(file, 'r');
  try {
    const { size } = await handle.stat();
    const read = async (offset, length) => {
      const buf = Buffer.alloc(Math.max(0, Math.min(length, size - offset)));
      let got = 0;
      while (got < buf.length) {
        const { bytesRead } = await handle.read(buf, got, buf.length - got, offset + got);
        if (!bytesRead) break;
        got += bytesRead;
      }
      return new Uint8Array(buf.buffer, buf.byteOffset, got);
    };
    return await diagnose({ name: path.basename(file), size, read });
  } finally {
    await handle.close();
  }
}

async function main(files) {
  if (!files.length || files.includes('--help')) {
    console.log('Usage: node cli.js <file> [more files]\n\nExplains why each file will not open. Exit code 1 means at least one file has a problem.');
    return;
  }
  for (const file of files) {
    try {
      const r = await check(file);
      if (r.verdict !== 'healthy') process.exitCode = 1;
      console.log(`\n${r.name} (${bytes(r.size)})\n${r.title}\n${r.why}\n${r.steps.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}`);
    } catch (e) {
      process.exitCode = 1;
      const why = { ENOENT: 'There is no file with that name.', EISDIR: 'That is a folder, not a file.', EACCES: 'You do not have permission to read it, or another program has it open.', EPERM: 'You do not have permission to read it, or another program has it open.', EBUSY: 'Another program has it open. Close that program and try again.' }[e.code];
      console.error(`\n${file}\n${why || e.message}`);
    }
  }
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { check };
