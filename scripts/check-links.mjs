// Link check, run by `npm run lint`.
//
// Checks that every relative link in README.md and docs/*.md points to a file that exists, and
// that every #anchor points to a heading (or an <a id="...">) in the target Markdown file.
// Anchors follow GitHub's rule: the heading text in lower case, punctuation removed, spaces
// turned into dashes, and -1, -2 added to repeated headings. Links to other sites are not
// checked, so the check works offline. Links inside code blocks and inline code are ignored.
//
// Usage: node scripts/check-links.mjs [root]
// Default root is the repo.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const root = path.resolve(process.argv[2] ?? repoRoot);

/** README.md and every .md file directly in docs/, as root-relative paths with '/'. */
function filesToCheck() {
  const found = [];
  if (fs.existsSync(path.join(root, 'README.md'))) found.push('README.md');
  const docs = path.join(root, 'docs');
  if (fs.existsSync(docs)) {
    for (const entry of fs.readdirSync(docs, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.md')) found.push(`docs/${entry.name}`);
    }
  }
  return found.sort();
}

/** The lines of a Markdown file with fenced code blocks blanked, so their content is never read. */
function proseLines(text) {
  const lines = text.split(/\r?\n/);
  let fence = null;
  return lines.map((line) => {
    const marker = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (fence === null && marker) {
      fence = marker[1][0].repeat(marker[1].length);
      return '';
    }
    if (fence !== null) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && line.trim() === marker[1]) fence = null;
      return '';
    }
    return line;
  });
}

/** GitHub's anchor for a heading text. */
function slugOf(heading) {
  const text = heading
    .replace(/<[^>]*>/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase();
  return text.replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
}

const anchorCache = new Map();

/** Every anchor a Markdown file has: one per heading, plus <a id="..."> and <a name="..."> tags. */
function anchorsOf(file) {
  if (anchorCache.has(file)) return anchorCache.get(file);
  const anchors = new Set();
  const seen = new Map();
  for (const line of proseLines(fs.readFileSync(file, 'utf8'))) {
    const heading = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (heading) {
      const base = slugOf(heading[1]);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      anchors.add(count === 0 ? base : `${base}-${count}`);
    }
    for (const tag of line.matchAll(/<a\s[^>]*\b(?:id|name)="([^"]+)"/g)) anchors.add(tag[1]);
  }
  anchorCache.set(file, anchors);
  return anchors;
}

/** The link targets on one line of prose: Markdown links and images, and href or src in HTML. */
function targetsOn(line) {
  const prose = line.replace(/`[^`]*`/g, '');
  const targets = [];
  for (const match of prose.matchAll(/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) targets.push(match[1]);
  for (const match of prose.matchAll(/\b(?:href|src)="([^"]+)"/g)) targets.push(match[1]);
  return targets;
}

const problems = [];
let checked = 0;

for (const rel of filesToCheck()) {
  const abs = path.join(root, rel);
  const lines = proseLines(fs.readFileSync(abs, 'utf8'));
  lines.forEach((line, index) => {
    for (const target of targetsOn(line)) {
      // Other sites, mail and the like are not checked: the check must work offline.
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//')) continue;
      checked += 1;
      const where = `${rel}:${index + 1}`;
      const hash = target.indexOf('#');
      const filePart = decodeURIComponent(hash === -1 ? target : target.slice(0, hash));
      const anchor = hash === -1 ? null : decodeURIComponent(target.slice(hash + 1));
      const targetFile = filePart === '' ? abs : path.resolve(path.dirname(abs), filePart);
      if (!targetFile.startsWith(root)) {
        problems.push(`${where}: link "${target}" points outside the repo`);
        continue;
      }
      if (!fs.existsSync(targetFile)) {
        problems.push(`${where}: link "${target}" points to a file that does not exist`);
        continue;
      }
      if (anchor === null || anchor === '') continue;
      if (!targetFile.endsWith('.md') || fs.statSync(targetFile).isDirectory()) {
        problems.push(`${where}: link "${target}" has an anchor, but the target is not a Markdown file`);
        continue;
      }
      if (!anchorsOf(targetFile).has(anchor)) problems.push(`${where}: link "${target}" points to an anchor that does not exist`);
    }
  });
}

if (problems.length > 0) {
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  process.stderr.write(`check-links failed: ${problems.length} broken link(s)\n`);
  process.exit(1);
}
process.stdout.write(`check-links ok (${checked} links)\n`);
