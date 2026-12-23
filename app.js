'use strict';
const $ = (s) => document.querySelector(s);
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

const VERDICT = { danger: 'Dangerous', broken: 'You need a new copy', fixable: 'You can fix this', healthy: 'The file is not the problem' };
const PART = { data: 'readable', blank: 'blank', missing: 'missing', hurt: 'damaged' };

function strip(parts) {
  const bar = make('span', { className: 'strip', role: 'img', ariaLabel: 'The file from start to end: ' + parts.map((p) => `${Math.max(1, Math.round(p.part * 100))}% ${PART[p.kind]}`).join(', ') });
  for (const p of parts) { const i = make('i', { className: p.kind }); i.style.flex = `${p.part} 1 0`; bar.append(i); }
  return bar;
}

document.querySelectorAll('[data-strip]').forEach((e) => e.replaceWith(strip(e.dataset.strip.split(',').map((x) => { const [kind, part] = x.trim().split(' '); return { kind, part: +part }; }))));

function show(r, file) {
  const card = make('article', { className: 'result ' + r.verdict, tabIndex: -1 },
    make('p', { className: 'file', textContent: `${r.name}, ${WontOpen.bytes(r.size)}` }),
    make('div', {}, make('p', { className: 'verdict', textContent: VERDICT[r.verdict] }), make('h3', { textContent: r.title })),
    make('div', {}, strip(r.strip), make('p', { className: 'ends', ariaHidden: 'true' }, make('span', { textContent: 'start of file' }), make('span', { textContent: 'end' }))),
    make('p', { className: 'why', textContent: r.why }),
    make('p', { className: 'steps-title', textContent: 'What to do' }),
    make('ol', { className: 'steps' }, ...r.steps.map((s) => make('li', { textContent: s }))));
  if (r.rename) {
    const save = make('button', { type: 'button', className: 'save', textContent: `Save a copy as ${r.rename}` });
    save.onclick = () => {
      const url = URL.createObjectURL(file);
      make('a', { href: url, download: r.rename }).click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    };
    card.append(save);
  }
  return card;
}

async function check(files) {
  const cards = [];
  for (const file of files) {
    const read = async (offset, length) => new Uint8Array(await file.slice(offset, offset + length).arrayBuffer());
    let r;
    try {
      r = await WontOpen.diagnose({ name: file.name, size: file.size, read });
    } catch {
      r = { name: file.name, size: file.size, verdict: 'broken', title: 'Your computer will not let me read this.', why: 'It may be a folder, a cloud file that is not downloaded yet, or a file another program is using.', steps: ['If it is a folder, open it and drop in the files instead.', 'If it is in OneDrive, iCloud or Dropbox, right-click it and choose to keep it on this device.', 'Close other programs that might be using it, then try again.'], strip: [{ kind: 'missing', part: 1 }] };
    }
    cards.push(show(r, file));
  }
  if (!cards.length) return;
  $('#empty').hidden = true;
  document.body.classList.add('has-results');
  $('#list').prepend(...cards);
  cards[0].focus({ preventScroll: true });
  if (cards[0].getBoundingClientRect().top > innerHeight * 0.6 || cards[0].getBoundingClientRect().top < 0) cards[0].scrollIntoView();
}

$('#choose').onclick = () => $('#file').click();
$('#file').onchange = (e) => { check([...e.target.files]); e.target.value = ''; };
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('over'); check([...e.dataTransfer.files]); });

// Small made-up files, so anyone can see how it works
const EXAMPLES = {
  web: () => new File(['<!doctype html><html><head><title>Sign in to continue</title></head><body>Please sign in</body></html>'], 'bank-statement-march.pdf'),
  cut: () => {
    const b = new Uint8Array(61000).fill(65);
    b.set([0x52, 0x49, 0x46, 0x46, 0x80, 0x84, 0x01, 0x00, 0x57, 0x41, 0x56, 0x45]); // says it should be 99 KB
    return new File([b], 'interview-recording.wav');
  },
  heic: () => new File([new Uint8Array([0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0, 0, 0, 0, 12, 0x6d, 0x6f, 0x6f, 0x76, 1, 1, 1, 1])], 'IMG_2041.jpg'),
  virus: () => new File([new Uint8Array(300).fill(144)], 'invoice_0382.pdf.exe'),
};
document.querySelectorAll('[data-example]').forEach((b) => { b.onclick = () => check([EXAMPLES[b.dataset.example]()]); });
if (EXAMPLES[location.hash.slice(1)]) check([EXAMPLES[location.hash.slice(1)]()]);
