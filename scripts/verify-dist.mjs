#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
if (!fs.existsSync(distDir)) {
  console.error('[verify-dist] FAIL: dist/ directory does not exist.');
  process.exit(1);
}

const forbiddenExts = new Set(['.xlsx', '.xls', '.xlsm', '.py', '.mjs', '.pdf']);
const htmlFiles = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (forbiddenExts.has(ext)) {
        console.error(`[verify-dist] FAIL: Forbidden file leaked into dist/: ${path.relative(distDir, full)}`);
        process.exit(1);
      }
      if (ext === '.html') htmlFiles.push(full);
    }
  }
}

walk(distDir);

if (fs.existsSync(path.join(distDir, 'cv'))) {
  console.error('[verify-dist] FAIL: Private CV route should not exist in public dist/.');
  process.exit(1);
}

let paperPageCount = 0;
for (const file of htmlFiles) {
  const rel = path.relative(distDir, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');

  const h1Matches = html.match(/<h1[\s>]/gi) || [];
  if (h1Matches.length !== 1) {
    console.error(`[verify-dist] FAIL: Expected exactly 1 <h1> in ${rel}, found ${h1Matches.length}.`);
    process.exit(1);
  }

  const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  for (const m of ldMatches) {
    try {
      JSON.parse(m[1]);
    } catch (e) {
      console.error(`[verify-dist] FAIL: Malformed JSON-LD in ${rel}: ${e.message}`);
      process.exit(1);
    }
  }

  if (rel.startsWith('publications/') && rel !== 'publications/index.html') {
    paperPageCount++;
    if (!html.includes('name="citation_title"') || !html.includes('name="citation_author"')) {
      console.error(`[verify-dist] FAIL: Missing Highwire citation_* tags in ${rel}.`);
      process.exit(1);
    }
  }
}

for (const requiredFile of ['robots.txt', 'favicon.svg', 'favicon.ico', 'site.webmanifest', 'index.html', 'publications/index.html', 'research/index.html', 'teaching/index.html', 'news/index.html']) {
  if (!fs.existsSync(path.join(distDir, requiredFile))) {
    console.error(`[verify-dist] FAIL: Missing required dist file: ${requiredFile}`);
    process.exit(1);
  }
}

console.log(`[verify-dist] PASS: ${htmlFiles.length} HTML pages (${paperPageCount} Scholar-indexable paper pages), zero leaked .xlsx/.pdf/scripts, valid H1 & JSON-LD.`);
