# wontopen

Tells you why a file won't open, and what to do next.

![wontopen explaining that the end of a sound recording is missing, and what to do about it](screenshot.png)

Use it here: https://thinuda-git.github.io/wontopen/

Drop in the file and you get one plain answer. It can tell when:

- the download or copy stopped early, and roughly how much is missing
- part of the file is blank, because it was never fully written
- some of the contents are damaged
- the ending is wrong, such as an iPhone photo named `.jpg`
- the "PDF" is really a web page, often a sign-in page that was saved by mistake
- you were sent a shortcut or a Google Drive link instead of the file
- the file needs a password
- it is a program pretending to be a document, so you should not open it

Your files stay on your device. There is no server, and the page is set up so that it cannot send anything.

## How to use it

Open the link above. To use it offline, download this repository and double-click `index.html`.

If you have Node.js, it also works in a terminal:

```
node cli.js report.pdf photo.jpg
```

The exit code is 1 when at least one file has a problem.

## Files it knows

PDF, Word, Excel and PowerPoint (old and new), OpenDocument, Outlook emails, e-books, ZIP and other archives, JPEG, PNG, GIF, WebP, HEIC, AVIF, BMP, TIFF, SVG, MP4, MOV, MKV, WebM, AVI, MP3, M4A, WAV, FLAC, Ogg, SQLite, HTML, XML, JSON, programs and shortcuts.

## What it cannot do

- It explains the problem but does not repair the file. If half of it never arrived, only a new copy will help.
- Some formats, such as FLAC and gzip, do not record how long the file should be. For those it says that it cannot tell whether the end is missing.
- It is not a virus scanner. It catches programs in disguise, but a file with no warning can still be harmful.

## For developers

No dependencies and no build step. `core.js` has all the checks, and the web page and the terminal command both use it. Run the tests with `node --test` (written for Node 24).

## Licence

[MIT](LICENSE)
