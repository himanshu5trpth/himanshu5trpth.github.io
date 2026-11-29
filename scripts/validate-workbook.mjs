#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ExcelJS from 'exceljs';

export const SCHOLAR_HEADERS = [
  'id', 'slug', 'title', 'authors', 'year', 'status', 'source_url',
  'date_published', 'venue', 'venue_url', 'doi', 'arxiv_id', 'pdf_url',
  'code_url', 'project_url', 'dataset_url', 'slides_url', 'video_url',
  'pillar', 'topics', 'summary', 'contribution', 'limitation',
  'teaser_path', 'teaser_alt', 'bibtex', 'selected', 'selected_order',
  'visible', 'updated_at', 'abstract', 'type', 'verified_at', 'related_work_id',
];

export const NEWS_HEADERS = [
  'id', 'title', 'date', 'category', 'summary', 'visible', 'body',
  'external_url', 'link_label', 'linkedin_url', 'related_paper_id',
  'location', 'event_start', 'event_end', 'image_path', 'image_alt',
  'featured', 'updated_at', 'slug', 'event_timezone',
];

export const ONTOLOGY_HEADERS = [
  'id', 'label', 'node_type', 'parent_ids', 'relation', 'related_paper_ids',
  'description', 'fix_or_direction', 'pillar', 'visible', 'updated_at',
];

export const METRICS_HEADERS = ['key', 'value', 'notes'];

export const PATENTS_HEADERS = ['title', 'number', 'status', 'visible'];

export const TEACHING_HEADERS = [
  'id', 'entry_type', 'title', 'role_or_instrument', 'venue', 'location', 'date',
  'topics_taught', 'how_taught', 'link_url', 'link_label', 'youtube_id',
  'start_seconds', 'duration_label', 'score_or_profile', 'visible', 'sort_order',
];

const ENUMS = {
  status: new Set(['published', 'accepted', 'preprint', 'under_review', 'in_preparation', 'withdrawn']),
  type: new Set(['journal', 'conference', 'workshop', 'preprint', 'thesis', 'dataset', 'software', 'other']),
  pillar: new Set(['Clinical AI', 'LLM behavior', 'Governed agents', 'Earlier foundations']),
  category: new Set(['announcement', 'publication', 'preprint', 'research_update', 'talk', 'conference', 'award', 'service', 'media', 'other']),
  node_type: new Set(['WorldType', 'Domain', 'Concept', 'Method', 'EvidenceGate', 'Limitation', 'Open Problem', 'System']),
};

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const RFC3339_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/;

function readCellText(cell) {
  if (cell.value === null || cell.value === undefined) return '';
  if (typeof cell.value === 'object') {
    if ('formula' in cell.value || 'sharedFormula' in cell.value) {
      throw new Error(`Cell ${cell.address} contains a spreadsheet formula, which is forbidden.`);
    }
    if (cell.value instanceof Date) {
      return cell.value.toISOString().slice(0, 10);
    }
    if ('text' in cell.value && typeof cell.value.text === 'string') {
      return cell.value.text;
    }
    if ('richText' in cell.value && Array.isArray(cell.value.richText)) {
      return cell.value.richText.map((part) => part.text || '').join('');
    }
  }
  return String(cell.value);
}

function parseBool(cell, sheet, rowNum, field, defaultFalse = true) {
  const raw = cell.value;
  if (raw === null || raw === undefined || raw === '') {
    return defaultFalse ? false : null;
  }
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'object' && ('formula' in raw || 'sharedFormula' in raw)) {
    throw new Error(`${sheet} row ${rowNum} (${field}): formulas are forbidden.`);
  }
  const str = String(raw).trim();
  if (str === 'TRUE') return true;
  if (str === 'FALSE') return false;
  throw new Error(`${sheet} row ${rowNum} (${field}): boolean must be TRUE or FALSE, got "${str}".`);
}

function validateUrl(url, sheet, rowNum, field) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`${sheet} row ${rowNum} (${field}): invalid URL "${url}".`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`${sheet} row ${rowNum} (${field}): disallowed URL scheme "${parsed.protocol}".`);
  }
  if (!parsed.hostname || parsed.username || parsed.password) {
    throw new Error(`${sheet} row ${rowNum} (${field}): URL must not contain credentials.`);
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.startsWith('127.') || host.startsWith('192.168.') || host.startsWith('10.')) {
    throw new Error(`${sheet} row ${rowNum} (${field}): private/local URLs are forbidden.`);
  }
}

function validateAssetPath(relPath, rootDir, sheet, rowNum, field) {
  if (
    relPath.startsWith('/') ||
    relPath.includes('\\') ||
    relPath.includes('..') ||
    relPath.includes('?') ||
    /^[a-zA-Z]:/.test(relPath) ||
    !relPath.startsWith('assets/public/')
  ) {
    throw new Error(`${sheet} row ${rowNum} (${field}): asset path must stay cleanly inside "assets/public/".`);
  }
  const full = path.resolve(rootDir, 'public', relPath);
  const publicBase = path.resolve(rootDir, 'public', 'assets', 'public');
  if (!full.startsWith(publicBase) || !fs.existsSync(full)) {
    throw new Error(`${sheet} row ${rowNum} (${field}): asset file not found at public/${relPath}.`);
  }
}

function validateIsoDate(val, sheet, rowNum, field) {
  if (!ISO_DATE_RE.test(val)) {
    throw new Error(`${sheet} row ${rowNum} (${field}): expected YYYY-MM-DD, got "${val}".`);
  }
  const d = new Date(`${val}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== val) {
    throw new Error(`${sheet} row ${rowNum} (${field}): invalid calendar date "${val}".`);
  }
}

export async function validateAndNormalizeWorkbook({
  workbookPath,
  rootDir = process.cwd(),
  asOf = process.env.RELEASE_AS_OF || '2026-11-28',
  outPath = null,
} = {}) {
  if (!fs.existsSync(workbookPath)) {
    throw new Error(`Workbook not found: ${workbookPath}`);
  }
  const wbBytes = fs.readFileSync(workbookPath);
  const buildHash = crypto.createHash('sha256').update(wbBytes).digest('hex').slice(0, 12);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(wbBytes);

  const sheetNames = workbook.worksheets.map((ws) => ws.name);
  const requiredSheets = ['Scholar', 'News & Events', 'Ontology KG'];
  const allowedSheets = new Set([...requiredSheets, 'Profile Metrics', 'Patents', 'Teaching']);
  for (const req of requiredSheets) {
    if (!sheetNames.includes(req)) {
      throw new Error(`Missing required sheet "${req}". Found sheets ${JSON.stringify(sheetNames)}.`);
    }
  }
  for (const sn of sheetNames) {
    if (!allowedSheets.has(sn)) {
      throw new Error(`Unexpected sheet "${sn}". Allowed sheets: ${JSON.stringify([...allowedSheets])}.`);
    }
  }

  for (const ws of workbook.worksheets) {
    if (ws.state && ws.state !== 'visible') {
      throw new Error(`Sheet "${ws.name}" must be visible (found state "${ws.state}").`);
    }
    if (ws.model?.merges?.length > 0) {
      throw new Error(`Sheet "${ws.name}" contains merged cells, which are forbidden.`);
    }
    (ws.columns || []).forEach((col, idx) => {
      if (col && col.hidden) throw new Error(`Sheet "${ws.name}" column ${idx + 1} is hidden.`);
    });
  }

  const globalIds = new Set();
  const warnings = [];

  // ---- 1. SCHOLAR SHEET ----
  const scholarWs = workbook.getWorksheet('Scholar');
  const actualScholarHeaders = [];
  for (let c = 1; c <= SCHOLAR_HEADERS.length; c++) {
    actualScholarHeaders.push(readCellText(scholarWs.getRow(1).getCell(c)).trim());
  }
  if (JSON.stringify(actualScholarHeaders) !== JSON.stringify(SCHOLAR_HEADERS)) {
    throw new Error(`Scholar headers mismatch. Expected ${SCHOLAR_HEADERS.join(', ')}.`);
  }

  const scholarRecords = [];
  const scholarSlugs = new Set();
  const scholarDois = new Set();
  const scholarArxiv = new Set();
  const selectedOrders = new Set();

  for (let r = 2; r <= scholarWs.rowCount; r++) {
    const row = scholarWs.getRow(r);
    if (row.hidden) throw new Error(`Scholar row ${r} is hidden.`);

    const nonFlagValues = [];
    for (let c = 1; c <= SCHOLAR_HEADERS.length; c++) {
      const h = SCHOLAR_HEADERS[c - 1];
      if (h !== 'selected' && h !== 'visible') {
        nonFlagValues.push(readCellText(row.getCell(c)).trim());
      }
    }
    const selected = parseBool(row.getCell(SCHOLAR_HEADERS.indexOf('selected') + 1), 'Scholar', r, 'selected', true);
    const visible = parseBool(row.getCell(SCHOLAR_HEADERS.indexOf('visible') + 1), 'Scholar', r, 'visible', true);

    const hasAnyContent = nonFlagValues.some((v) => v !== '') || selected || visible;
    if (!hasAnyContent) continue;

    const rec = {};
    for (let c = 1; c <= SCHOLAR_HEADERS.length; c++) {
      const h = SCHOLAR_HEADERS[c - 1];
      if (h === 'selected') {
        rec[h] = selected;
      } else if (h === 'visible') {
        rec[h] = visible;
      } else {
        const rawText = readCellText(row.getCell(c));
        if (h !== 'bibtex' && rawText.trimStart().match(/^[=+\-@]/)) {
          throw new Error(`Scholar row ${r} (${h}): formula-like leading character in "${rawText.slice(0, 24)}".`);
        }
        rec[h] = rawText.trim();
      }
    }

    for (const req of ['id', 'slug', 'title', 'authors', 'year', 'status', 'source_url']) {
      if (!rec[req]) throw new Error(`Scholar row ${r}: required field "${req}" is blank.`);
    }

    if (!ID_RE.test(rec.id)) throw new Error(`Scholar row ${r} (id): invalid ID "${rec.id}".`);
    if (!ID_RE.test(rec.slug)) throw new Error(`Scholar row ${r} (slug): invalid slug "${rec.slug}".`);
    if (globalIds.has(rec.id)) throw new Error(`Scholar row ${r} (id): duplicate ID "${rec.id}".`);
    globalIds.add(rec.id);
    if (scholarSlugs.has(rec.slug)) throw new Error(`Scholar row ${r} (slug): duplicate slug "${rec.slug}".`);
    scholarSlugs.add(rec.slug);

    const yearNum = Number(rec.year);
    if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 2100) {
      throw new Error(`Scholar row ${r} (year): must be 4-digit integer, got "${rec.year}".`);
    }
    rec.year = yearNum;

    if (!ENUMS.status.has(rec.status)) throw new Error(`Scholar row ${r} (status): invalid "${rec.status}".`);
    if (rec.type && !ENUMS.type.has(rec.type)) throw new Error(`Scholar row ${r} (type): invalid "${rec.type}".`);
    if (rec.pillar && !ENUMS.pillar.has(rec.pillar)) throw new Error(`Scholar row ${r} (pillar): invalid "${rec.pillar}".`);

    const authorList = rec.authors.split(';').map((a) => a.trim());
    if (authorList.some((a) => !a)) throw new Error(`Scholar row ${r} (authors): empty author segment.`);
    rec.authorList = authorList;

    rec.topicList = rec.topics
      ? [...new Set(rec.topics.split(';').map((t) => t.trim()).filter(Boolean))]
      : [];

    for (const urlCol of ['source_url', 'venue_url', 'pdf_url', 'code_url', 'project_url', 'dataset_url', 'slides_url', 'video_url']) {
      if (rec[urlCol]) validateUrl(rec[urlCol], 'Scholar', r, urlCol);
    }

    for (const dateCol of ['date_published', 'updated_at', 'verified_at']) {
      if (rec[dateCol]) validateIsoDate(rec[dateCol], 'Scholar', r, dateCol);
    }

    if (rec.doi) {
      const normDoi = rec.doi.toLowerCase();
      if (normDoi.startsWith('http://') || normDoi.startsWith('https://')) {
        throw new Error(`Scholar row ${r} (doi): store bare DOI without URL prefix.`);
      }
      if (scholarDois.has(normDoi)) throw new Error(`Scholar row ${r} (doi): duplicate DOI "${rec.doi}".`);
      scholarDois.add(normDoi);
    }

    if (rec.arxiv_id) {
      const baseArxiv = rec.arxiv_id.replace(/v\d+$/i, '');
      if (scholarArxiv.has(baseArxiv)) warnings.push(`Duplicate base arXiv ID "${baseArxiv}" on ${rec.id}.`);
      scholarArxiv.add(baseArxiv);
    }

    if (rec.teaser_path) {
      validateAssetPath(rec.teaser_path, rootDir, 'Scholar', r, 'teaser_path');
      if (!rec.teaser_alt) throw new Error(`Scholar row ${r} (teaser_alt): required when teaser_path is set.`);
    }

    if (rec.selected) {
      if (!rec.visible) throw new Error(`Scholar row ${r}: selected=TRUE requires visible=TRUE.`);
      const orderNum = Number(rec.selected_order);
      if (!Number.isInteger(orderNum) || orderNum < 1) {
        throw new Error(`Scholar row ${r} (selected_order): positive integer required when selected=TRUE.`);
      }
      if (selectedOrders.has(orderNum)) {
        throw new Error(`Scholar row ${r} (selected_order): duplicate selected_order ${orderNum}.`);
      }
      selectedOrders.add(orderNum);
      rec.selected_order = orderNum;
    } else {
      rec.selected_order = null;
    }

    scholarRecords.push(rec);
  }

  const scholarById = new Map(scholarRecords.map((item) => [item.id, item]));
  for (const rec of scholarRecords) {
    if (rec.related_work_id) {
      if (rec.related_work_id === rec.id) throw new Error(`Scholar ${rec.id}: related_work_id cannot self-reference.`);
      if (!scholarById.has(rec.related_work_id)) {
        throw new Error(`Scholar ${rec.id}: unknown related_work_id "${rec.related_work_id}".`);
      }
    }
  }

  // ---- 2. NEWS & EVENTS SHEET ----
  const newsWs = workbook.getWorksheet('News & Events');
  const actualNewsHeaders = [];
  for (let c = 1; c <= NEWS_HEADERS.length; c++) {
    actualNewsHeaders.push(readCellText(newsWs.getRow(1).getCell(c)).trim());
  }
  if (JSON.stringify(actualNewsHeaders) !== JSON.stringify(NEWS_HEADERS)) {
    throw new Error(`News & Events headers mismatch. Expected ${NEWS_HEADERS.join(', ')}.`);
  }

  const newsRecords = [];
  const newsSlugs = new Set();

  for (let r = 2; r <= newsWs.rowCount; r++) {
    const row = newsWs.getRow(r);
    if (row.hidden) throw new Error(`News & Events row ${r} is hidden.`);

    const nonFlagValues = [];
    for (let c = 1; c <= NEWS_HEADERS.length; c++) {
      const h = NEWS_HEADERS[c - 1];
      if (h !== 'visible' && h !== 'featured') {
        nonFlagValues.push(readCellText(row.getCell(c)).trim());
      }
    }
    const visibleCell = row.getCell(NEWS_HEADERS.indexOf('visible') + 1);
    const visible = parseBool(visibleCell, 'News & Events', r, 'visible', false);
    const featured = parseBool(row.getCell(NEWS_HEADERS.indexOf('featured') + 1), 'News & Events', r, 'featured', true);

    const hasAnyContent = nonFlagValues.some((v) => v !== '') || visible === true || featured;
    if (!hasAnyContent) continue;

    if (visible === null) throw new Error(`News & Events row ${r} (visible): must be explicit TRUE or FALSE.`);

    const rec = {};
    for (let c = 1; c <= NEWS_HEADERS.length; c++) {
      const h = NEWS_HEADERS[c - 1];
      if (h === 'visible') rec[h] = visible;
      else if (h === 'featured') rec[h] = featured;
      else {
        const rawText = readCellText(row.getCell(c));
        if (rawText.trimStart().match(/^[=+\-@]/)) {
          throw new Error(`News & Events row ${r} (${h}): formula-like prefix.`);
        }
        rec[h] = rawText.trim();
      }
    }

    for (const req of ['id', 'title', 'date', 'category', 'summary']) {
      if (!rec[req]) throw new Error(`News & Events row ${r}: required field "${req}" is blank.`);
    }

    if (!ID_RE.test(rec.id)) throw new Error(`News & Events row ${r} (id): invalid ID "${rec.id}".`);
    if (globalIds.has(rec.id)) throw new Error(`News & Events row ${r} (id): duplicate ID "${rec.id}".`);
    globalIds.add(rec.id);

    if (rec.slug) {
      if (!ID_RE.test(rec.slug)) throw new Error(`News & Events row ${r} (slug): invalid slug "${rec.slug}".`);
      if (newsSlugs.has(rec.slug)) throw new Error(`News & Events row ${r} (slug): duplicate slug "${rec.slug}".`);
      newsSlugs.add(rec.slug);
    }

    validateIsoDate(rec.date, 'News & Events', r, 'date');
    if (rec.visible && rec.date > asOf) {
      throw new Error(`News & Events row ${r} (date): visible announcement date ${rec.date} exceeds release as_of ${asOf}.`);
    }
    if (rec.updated_at) validateIsoDate(rec.updated_at, 'News & Events', r, 'updated_at');
    if (!ENUMS.category.has(rec.category)) throw new Error(`News & Events row ${r} (category): invalid "${rec.category}".`);
    if (rec.featured && !rec.visible) throw new Error(`News & Events row ${r}: featured=TRUE requires visible=TRUE.`);

    if (rec.external_url) {
      validateUrl(rec.external_url, 'News & Events', r, 'external_url');
      if (!rec.link_label) throw new Error(`News & Events row ${r} (link_label): required when external_url is set.`);
    }
    if (rec.linkedin_url) {
      validateUrl(rec.linkedin_url, 'News & Events', r, 'linkedin_url');
    }
    if (rec.related_paper_id && !scholarById.has(rec.related_paper_id)) {
      throw new Error(`News & Events row ${r} (related_paper_id): unknown Scholar ID "${rec.related_paper_id}".`);
    }
    if (rec.event_start) {
      const isDate = ISO_DATE_RE.test(rec.event_start);
      const isTimed = RFC3339_RE.test(rec.event_start);
      if (!isDate && !isTimed) throw new Error(`News & Events row ${r} (event_start): must be YYYY-MM-DD or RFC3339.`);
      if (isTimed && !rec.event_timezone) throw new Error(`News & Events row ${r} (event_timezone): required for timed event.`);
      if (rec.event_end) {
        if (isDate !== ISO_DATE_RE.test(rec.event_end)) {
          throw new Error(`News & Events row ${r} (event_end): precision must match event_start.`);
        }
        if (rec.event_end < rec.event_start) {
          throw new Error(`News & Events row ${r} (event_end): cannot precede event_start.`);
        }
      }
    } else if (rec.event_end) {
      throw new Error(`News & Events row ${r} (event_end): requires event_start.`);
    }
    if (rec.image_path) {
      validateAssetPath(rec.image_path, rootDir, 'News & Events', r, 'image_path');
      if (!rec.image_alt) throw new Error(`News & Events row ${r} (image_alt): required when image_path is set.`);
    }

    newsRecords.push(rec);
  }

  // ---- 3. ONTOLOGY KG SHEET ----
  const ontologyWs = workbook.getWorksheet('Ontology KG');
  const actualOntologyHeaders = [];
  for (let c = 1; c <= ONTOLOGY_HEADERS.length; c++) {
    actualOntologyHeaders.push(readCellText(ontologyWs.getRow(1).getCell(c)).trim());
  }
  if (JSON.stringify(actualOntologyHeaders) !== JSON.stringify(ONTOLOGY_HEADERS)) {
    throw new Error(`Ontology KG headers mismatch. Expected ${ONTOLOGY_HEADERS.join(', ')}.`);
  }

  const ontologyRecords = [];
  for (let r = 2; r <= ontologyWs.rowCount; r++) {
    const row = ontologyWs.getRow(r);
    if (row.hidden) throw new Error(`Ontology KG row ${r} is hidden.`);

    const nonFlagValues = [];
    for (let c = 1; c <= ONTOLOGY_HEADERS.length; c++) {
      const h = ONTOLOGY_HEADERS[c - 1];
      if (h !== 'visible') {
        nonFlagValues.push(readCellText(row.getCell(c)).trim());
      }
    }
    const visible = parseBool(row.getCell(ONTOLOGY_HEADERS.indexOf('visible') + 1), 'Ontology KG', r, 'visible', true);
    const hasAnyContent = nonFlagValues.some((v) => v !== '') || visible;
    if (!hasAnyContent) continue;

    const rec = {};
    for (let c = 1; c <= ONTOLOGY_HEADERS.length; c++) {
      const h = ONTOLOGY_HEADERS[c - 1];
      if (h === 'visible') {
        rec[h] = visible;
      } else {
        const rawText = readCellText(row.getCell(c));
        if (rawText.trimStart().match(/^[=+\-@]/)) {
          throw new Error(`Ontology KG row ${r} (${h}): formula-like leading character.`);
        }
        rec[h] = rawText.trim();
      }
    }

    for (const req of ['id', 'label', 'node_type', 'description']) {
      if (!rec[req]) throw new Error(`Ontology KG row ${r}: required field "${req}" is blank.`);
    }
    if (!ID_RE.test(rec.id)) throw new Error(`Ontology KG row ${r} (id): invalid ID "${rec.id}".`);
    if (globalIds.has(rec.id)) throw new Error(`Ontology KG row ${r} (id): duplicate ID "${rec.id}".`);
    globalIds.add(rec.id);

    if (!ENUMS.node_type.has(rec.node_type)) {
      throw new Error(`Ontology KG row ${r} (node_type): invalid "${rec.node_type}".`);
    }
    if (rec.pillar && !ENUMS.pillar.has(rec.pillar)) {
      throw new Error(`Ontology KG row ${r} (pillar): invalid "${rec.pillar}".`);
    }
    if (rec.updated_at) validateIsoDate(rec.updated_at, 'Ontology KG', r, 'updated_at');

    rec.parentIds = rec.parent_ids
      ? [...new Set(rec.parent_ids.split(';').map((s) => s.trim()).filter(Boolean))]
      : [];
    rec.relatedPaperIds = rec.related_paper_ids
      ? [...new Set(rec.related_paper_ids.split(';').map((s) => s.trim()).filter(Boolean))]
      : [];

    for (const pid of rec.relatedPaperIds) {
      if (!scholarById.has(pid)) {
        throw new Error(`Ontology KG row ${r} (related_paper_ids): unknown Scholar ID "${pid}".`);
      }
    }

    ontologyRecords.push(rec);
  }

  const ontologyById = new Map(ontologyRecords.map((n) => [n.id, n]));
  for (const node of ontologyRecords) {
    for (const parentId of node.parentIds) {
      if (parentId === node.id) {
        throw new Error(`Ontology KG ${node.id}: parent_ids cannot self-reference.`);
      }
      if (!ontologyById.has(parentId)) {
        throw new Error(`Ontology KG ${node.id}: unknown parent ID "${parentId}".`);
      }
    }
  }

  // ---- FILTER STRICTLY TO VISIBLE RECORDS ----
  const visibleScholar = scholarRecords
    .filter((s) => s.visible)
    .map((s) => {
      const relatedVisible = s.related_work_id && scholarById.get(s.related_work_id)?.visible
        ? {
            id: s.related_work_id,
            slug: scholarById.get(s.related_work_id).slug,
            title: scholarById.get(s.related_work_id).title,
            venue: scholarById.get(s.related_work_id).venue,
            year: scholarById.get(s.related_work_id).year,
          }
        : null;
      return { ...s, relatedWork: relatedVisible };
    })
    .sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      const da = a.date_published || '';
      const db = b.date_published || '';
      if (da !== db) return db.localeCompare(da);
      return a.id.localeCompare(b.id);
    });

  const selectedScholar = visibleScholar
    .filter((s) => s.selected)
    .sort((a, b) => a.selected_order - b.selected_order);

  const visibleNews = newsRecords
    .filter((n) => n.visible)
    .map((n) => {
      const paper = n.related_paper_id && scholarById.get(n.related_paper_id)?.visible
        ? { id: n.related_paper_id, slug: scholarById.get(n.related_paper_id).slug, title: scholarById.get(n.related_paper_id).title }
        : null;
      return { ...n, relatedPaper: paper };
    })
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : a.id.localeCompare(b.id)));

  const visibleOntologyNodes = ontologyRecords
    .filter((n) => n.visible)
    .map((n) => ({
      id: n.id,
      label: n.label,
      node_type: n.node_type,
      parentIds: n.parentIds.filter((pid) => ontologyById.get(pid)?.visible),
      relation: n.relation || 'related_to',
      description: n.description,
      fix_or_direction: n.fix_or_direction,
      pillar: n.pillar,
      updated_at: n.updated_at,
      relatedPapers: n.relatedPaperIds
        .map((pid) => scholarById.get(pid))
        .filter((p) => p && p.visible)
        .map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          venue: p.venue,
          year: p.year,
        })),
    }));

  const visibleOntologyEdges = [];
  const edgeKeys = new Set();
  for (const node of visibleOntologyNodes) {
    for (const parentId of node.parentIds) {
      const key = `${parentId}->${node.id}`;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        visibleOntologyEdges.push({
          source: parentId,
          target: node.id,
          relation: node.relation,
        });
      }
    }
  }

  // ---- 4. BUILD DENSE PAPER-GROUNDED RESEARCH KNOWLEDGE GRAPH (for full-width 3D GPU sphere) ----
  const kgNodes = [];
  const kgNodeMap = new Map();
  const kgEdges = [];
  const kgEdgeSet = new Set();

  const slugifyKg = (s) =>
    String(s)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);

  const addKgNode = (id, label, type, sourcePaper = null, extra = {}) => {
    if (!id || !label) return null;
    if (kgNodeMap.has(id)) {
      const existing = kgNodeMap.get(id);
      if (sourcePaper && !existing.sources.some((p) => p.slug === sourcePaper.slug)) {
        existing.sources.push(sourcePaper);
      }
      return existing;
    }
    const obj = {
      id,
      label: label.trim(),
      type,
      pillar: extra.pillar || '',
      sources: sourcePaper ? [sourcePaper] : [],
      slug: extra.slug || '',
    };
    kgNodeMap.set(id, obj);
    kgNodes.push(obj);
    return obj;
  };

  const addKgEdge = (source, target, relation) => {
    if (!source || !target || source === target) return;
    if (!kgNodeMap.has(source) || !kgNodeMap.has(target)) return;
    const key = `${source}|${relation}|${target}`;
    if (kgEdgeSet.has(key)) return;
    kgEdgeSet.add(key);
    kgEdges.push({ source, target, relation });
  };

  // Seed canonical curated ontology nodes & edges
  for (const n of visibleOntologyNodes) {
    const typeLabel = n.node_type === 'WorldType' ? 'World Type' : n.node_type === 'EvidenceGate' ? 'Evidence Gate' : n.node_type;
    const firstSource = n.relatedPapers[0]
      ? { title: n.relatedPapers[0].title, slug: n.relatedPapers[0].slug, year: n.relatedPapers[0].year }
      : null;
    const kn = addKgNode(n.id, n.label, typeLabel, firstSource, { pillar: n.pillar });
    for (const rp of n.relatedPapers.slice(1)) {
      addKgNode(n.id, n.label, typeLabel, { title: rp.title, slug: rp.slug, year: rp.year }, { pillar: n.pillar });
    }
    if (kn && n.fix_or_direction) {
      const fixId = `${n.id}-dir`;
      addKgNode(fixId, n.fix_or_direction.slice(0, 74) + (n.fix_or_direction.length > 74 ? '…' : ''), 'Open Direction', firstSource, { pillar: n.pillar });
      addKgEdge(n.id, fixId, 'addressed_by');
    }
  }
  for (const e of visibleOntologyEdges) {
    addKgEdge(e.source, e.target, e.relation);
  }

  // Known technical entity lexicons for accurate typed extraction from real paper text
  const TECHNICAL_PATTERNS = [
    { re: /\b(MedGemma(?:-4B(?:-it)?)?|ClinicalBERT|RoBERTa(?:-large)?|BERTScore|ROUGE(?:-L)?|RAGAS|SUS|FAISS|BM25|CrossEncoder|LangChain|ChromaDB|Streamlit|Django)\b/gi, type: 'Artifact' },
    { re: /\b(MIMIC-IV(?:\s+v3\.1)?|WESAD|MTS-Dialog|FigShare|Surviving Sepsis Campaign(?:\s*\(SSC\))?|MITRE ATLAS|ATT&CK|OWASP|HIPAA)\b/gi, type: 'Dataset / Standard' },
    { re: /\b(Inference[- ]Time Intervention|ITI|Sugeno fuzzy(?: inference)?|Attribute-Based Access Control|ABAC|Multiple Instance Learning|MIL|Principle of Maximum Entropy|PME|Proximal Policy Optimization|PPO|Retinex|Siamese(?:\s+deep)?\s+neural\s+network|Retrieval[- ]Augmented Generation|RAG|PEFT|NER|KL divergence)\b/gi, type: 'Method' },
    { re: /\b(sycophancy|hallucination|prompt[- ]injection|PHI sanitization|de-identification|sepsis bundle|compliance score|antibiotic timing|lactate|parametric knowledge|abstention|role[- ]restricted|information leakage|utility[- ]disclosure|tipping points|affective states|electrodermal activity|heart[- ]rate variability|whole[- ]slide images|zero[- ]lexical[- ]overlap|login[- ]key|anonymity)\b/gi, type: 'Concept' },
    { re: /\b(\d[\d,.]*(?:\s*%|\s*episodes|\s*runs|\s*configurations|\s*pairs|\s*days|\s*billion|\s*cases|\s*types|\s*rules|\s*trajectories))\b/gi, type: 'Metric / Evidence' },
  ];

  const STOP_PHRASES = new Set([
    'this paper', 'we present', 'we propose', 'this study', 'this work', 'the paper',
    'in this paper', 'in this study', 'our work', 'the proposed', 'evaluated on',
  ]);

  const extractClauses = (text, maxItems = 10) => {
    if (!text) return [];
    const raw = text
      .split(/(?<=[.;?!])\s+|,\s+(?:and|while|whereas|including|combining|pairing|with|via|across|using)\s+/i)
      .map((s) => s.replace(/^\s*(?:and|or|while|however|moreover|to|that|which|by|for|with|in|on)\s+/i, '').trim())
      .map((s) => s.replace(/[.;:,]+$/, '').trim())
      .filter((s) => s.length >= 16 && s.length <= 140)
      .filter((s) => !STOP_PHRASES.has(s.toLowerCase()));
    const out = [];
    const seen = new Set();
    for (const c of raw) {
      const k = c.toLowerCase().slice(0, 42);
      if (seen.has(k)) continue;
      seen.add(k);
      const compact = c.length > 68 ? c.slice(0, 65).replace(/\s+\S*$/, '') + '…' : c;
      out.push(compact);
      if (out.length >= maxItems) break;
    }
    return out;
  };

  const extractTechnicalNgrams = (text, maxItems = 12) => {
    if (!text) return [];
    const hits = [];
    const seen = new Set();
    // Extract capitalized multi-word technical phrases and domain terms
    const re = /\b([A-Z][A-Za-z0-9\-]+(?:\s+[A-Z][A-Za-z0-9\-]+){1,3}|[a-z]+-[a-z]+(?:\s+[a-z]+)?)\b/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const phrase = m[1].trim();
      if (phrase.length < 6 || phrase.length > 48) continue;
      const low = phrase.toLowerCase();
      if (
        seen.has(low) ||
        /^(this|that|these|those|across|within|during|through|however|proceedings|international|conference|ieee|acm|springer|arxiv|preprint|university|department)$/i.test(low)
      ) {
        continue;
      }
      seen.add(low);
      hits.push(phrase);
      if (hits.length >= maxItems) break;
    }
    return hits;
  };

  // Extract dense, structured entities & directed paths for every visible publication
  for (const paper of visibleScholar) {
    const pRef = { title: paper.title, slug: paper.slug, year: paper.year };
    const pId = `paper-${paper.slug}`;
    const shortTitle = paper.title.length > 62 ? paper.title.slice(0, 59).replace(/\s+\S*$/, '') + '…' : paper.title;
    addKgNode(pId, shortTitle, 'Paper', pRef, { pillar: paper.pillar, slug: paper.slug });

    // Year & Venue hub nodes
    const yrId = `year-${paper.year}`;
    addKgNode(yrId, `Year ${paper.year}`, 'Timeline', pRef, { pillar: paper.pillar });
    addKgEdge(pId, yrId, 'published_in_year');

    if (paper.venue) {
      const vLabel = paper.venue.length > 54 ? paper.venue.slice(0, 51).replace(/\s+\S*$/, '') + '…' : paper.venue;
      const vId = `venue-${slugifyKg(paper.venue)}`;
      addKgNode(vId, vLabel, 'Venue', pRef, { pillar: paper.pillar });
      addKgEdge(pId, vId, 'published_at');
      addKgEdge(vId, yrId, 'held_in');
    }

    if (paper.pillar) {
      const pilId = `area-${slugifyKg(paper.pillar)}`;
      addKgNode(pilId, paper.pillar, 'Research Area', pRef, { pillar: paper.pillar });
      addKgEdge(pId, pilId, 'belongs_to_area');
    }

    // Co-author network
    const authorIds = [];
    for (const author of paper.authorList) {
      const aId = `author-${slugifyKg(author)}`;
      addKgNode(aId, author, 'Author', pRef, { pillar: paper.pillar });
      addKgEdge(pId, aId, 'authored_by');
      authorIds.push(aId);
    }
    for (let i = 1; i < Math.min(authorIds.length, 6); i++) {
      addKgEdge(authorIds[0], authorIds[i], 'collaborated_with');
    }

    // Topics
    const topicIds = [];
    for (const topic of paper.topicList) {
      const tId = `topic-${slugifyKg(topic)}`;
      addKgNode(tId, topic, 'Concept', pRef, { pillar: paper.pillar });
      addKgEdge(pId, tId, 'investigates');
      topicIds.push(tId);
    }
    for (let i = 0; i < topicIds.length - 1; i++) {
      addKgEdge(topicIds[i], topicIds[i + 1], 'co_studied_with');
    }

    // Link paper to matching curated ontology nodes
    const linkedOntIds = [];
    for (const on of visibleOntologyNodes) {
      if (on.relatedPapers.some((rp) => rp.id === paper.id)) {
        addKgEdge(pId, on.id, 'grounds_entity');
        linkedOntIds.push(on.id);
      }
    }

    // Extract typed technical entities from title + summary + contribution + limitation + abstract
    const fullText = [paper.title, paper.summary, paper.contribution, paper.limitation, paper.abstract].filter(Boolean).join('. ');
    const extractedEntityIds = [];
    for (const pat of TECHNICAL_PATTERNS) {
      const matches = fullText.match(pat.re) || [];
      const localSeen = new Set();
      for (const rawMatch of matches) {
        const clean = rawMatch.trim().replace(/\s+/g, ' ');
        const norm = slugifyKg(clean);
        if (!norm || localSeen.has(norm)) continue;
        localSeen.add(norm);
        const eId = `ent-${slugifyKg(pat.type)}-${norm}`;
        addKgNode(eId, clean, pat.type, pRef, { pillar: paper.pillar });
        const rel =
          pat.type === 'Method'
            ? 'applies_method'
            : pat.type === 'Dataset / Standard'
              ? 'evaluates_on'
              : pat.type === 'Artifact'
                ? 'uses_artifact'
                : pat.type === 'Metric / Evidence'
                  ? 'reports_evidence'
                  : 'examines_concept';
        addKgEdge(pId, eId, rel);
        extractedEntityIds.push(eId);
      }
    }

    // Additional technical noun phrases for dense conceptual connectivity
    const ngrams = extractTechnicalNgrams(fullText, 12);
    for (const ng of ngrams) {
      const ngId = `term-${slugifyKg(ng)}`;
      addKgNode(ngId, ng, 'Technical Term', pRef, { pillar: paper.pillar });
      addKgEdge(pId, ngId, 'references_term');
      extractedEntityIds.push(ngId);
    }

    // Structured Findings / Claims from summary & abstract
    const findingClauses = extractClauses(`${paper.summary}. ${paper.abstract}`, 8);
    let prevFinding = null;
    for (let i = 0; i < findingClauses.length; i++) {
      const fId = `find-${paper.slug}-${i + 1}`;
      addKgNode(fId, findingClauses[i], 'Finding', pRef, { pillar: paper.pillar });
      addKgEdge(pId, fId, 'reports_finding');
      if (prevFinding) addKgEdge(prevFinding, fId, 'supports_step');
      if (topicIds[i % Math.max(1, topicIds.length)]) {
        addKgEdge(fId, topicIds[i % topicIds.length], 'informs_concept');
      }
      if (extractedEntityIds[i % Math.max(1, extractedEntityIds.length)]) {
        addKgEdge(extractedEntityIds[i % extractedEntityIds.length], fId, 'evidenced_by');
      }
      prevFinding = fId;
    }

    // Structured Contributions
    const contribClauses = extractClauses(paper.contribution, 4);
    for (let i = 0; i < contribClauses.length; i++) {
      const cId = `contrib-${paper.slug}-${i + 1}`;
      addKgNode(cId, contribClauses[i], 'Contribution', pRef, { pillar: paper.pillar });
      addKgEdge(pId, cId, 'contributes');
      if (linkedOntIds[0]) addKgEdge(cId, linkedOntIds[0], 'advances');
    }

    // Structured Limitations / Evidence Boundaries
    const limClauses = extractClauses(paper.limitation, 4);
    for (let i = 0; i < limClauses.length; i++) {
      const lId = `lim-${paper.slug}-${i + 1}`;
      addKgNode(lId, limClauses[i], 'Limitation', pRef, { pillar: paper.pillar });
      addKgEdge(pId, lId, 'bounded_by');
      if (prevFinding) addKgEdge(prevFinding, lId, 'qualified_by');
    }

    // Cross-connect extracted entities within the paper
    for (let i = 0; i < Math.min(extractedEntityIds.length - 1, 14); i++) {
      addKgEdge(extractedEntityIds[i], extractedEntityIds[i + 1], 'coupled_with');
    }

    // Related companion paper edge
    if (paper.relatedWork) {
      addKgEdge(pId, `paper-${paper.relatedWork.slug}`, 'companion_work');
    }
  }

  if (visibleScholar.length === 0) {
    throw new Error('Zero visible Scholar records found. Refusing to generate an empty portfolio.');
  }

  // Optional Sheet 4: Profile Metrics (auto-updates citations, h-index, footer date, and sample KG queries from Excel)
  const metrics = {
    citations: 159,
    hIndex: 5,
    lastUpdated: 'November 2026',
    sampleQueries: [
      'Preventing medical sycophancy and hallucination in clinical LLMs',
      'Neuro-symbolic fuzzy logic for ICU sepsis guideline compliance',
      'Attribute-based access control and privacy for clinical agents',
      'Maximum entropy reliability in cyber-physical infrastructure',
    ],
    sampleEntities: [
      'MIMIC-IV',
      'Medical Sycophancy',
      'Sugeno fuzzy inference',
      'Gated Activation Steering (ITI)',
      'Agent Independence Index (AII)',
      'BarkPlug',
    ],
  };
  const metricsSheet = workbook.getWorksheet('Profile Metrics');
  if (metricsSheet) {
    for (let r = 2; r <= metricsSheet.rowCount; r++) {
      const row = metricsSheet.getRow(r);
      const k = readCellText(row.getCell(1)).trim().toLowerCase();
      const v = readCellText(row.getCell(2)).trim();
      if (!k || !v) continue;
      if (k === 'citations' && /^\d+$/.test(v)) metrics.citations = Number(v);
      else if ((k === 'h_index' || k === 'hindex') && /^\d+$/.test(v)) metrics.hIndex = Number(v);
      else if (k === 'last_updated') metrics.lastUpdated = v;
      else if (k === 'sample_queries') {
        const parsed = v.split(';').map((s) => s.trim()).filter(Boolean);
        if (parsed.length > 0) metrics.sampleQueries = parsed;
      } else if (k === 'sample_entities') {
        const parsed = v.split(';').map((s) => s.trim()).filter(Boolean);
        if (parsed.length > 0) metrics.sampleEntities = parsed;
      }
    }
  }

  // Optional Sheet 5: Patents (auto-updates patents list & count from Excel)
  const patents = [];
  const patentsSheet = workbook.getWorksheet('Patents');
  if (patentsSheet) {
    for (let r = 2; r <= patentsSheet.rowCount; r++) {
      const row = patentsSheet.getRow(r);
      const title = readCellText(row.getCell(1)).trim();
      const number = readCellText(row.getCell(2)).trim();
      const status = readCellText(row.getCell(3)).trim();
      if (!title && !number && !status) continue;
      const visible = parseBool(row.getCell(4), 'Patents', r, 'visible', true);
      if (visible && title) {
        patents.push({ title, number, status: status || 'Application' });
      }
    }
  }

  // Optional Sheet 6: Teaching (videos, TA courses, hands-on workshops, and future teaching assessments)
  const teaching = [];
  const teachingSheet = workbook.getWorksheet('Teaching');
  if (teachingSheet) {
    const allowedTeachingTypes = new Set(['video', 'course', 'workshop', 'volunteer', 'assessment']);
    for (let r = 2; r <= teachingSheet.rowCount; r++) {
      const row = teachingSheet.getRow(r);
      const id = readCellText(row.getCell(1)).trim();
      const entryType = readCellText(row.getCell(2)).trim().toLowerCase();
      const title = readCellText(row.getCell(3)).trim();
      if (!id && !entryType && !title) continue;
      const visible = parseBool(row.getCell(16), 'Teaching', r, 'visible', true);
      if (!visible) continue;
      if (!allowedTeachingTypes.has(entryType)) {
        throw new Error(`Teaching row ${r} (entry_type): expected video, course, workshop, or assessment, got "${entryType}".`);
      }
      const linkUrl = readCellText(row.getCell(10)).trim();
      if (linkUrl) validateUrl(linkUrl, 'Teaching', r, 'link_url');
      const startSecRaw = readCellText(row.getCell(13)).trim();
      const sortRaw = readCellText(row.getCell(17)).trim();
      teaching.push({
        id: id || `teaching-row-${r}`,
        entry_type: entryType,
        title,
        role_or_instrument: readCellText(row.getCell(4)).trim(),
        venue: readCellText(row.getCell(5)).trim(),
        location: readCellText(row.getCell(6)).trim(),
        date: readCellText(row.getCell(7)).trim(),
        topics_taught: readCellText(row.getCell(8)).trim(),
        how_taught: readCellText(row.getCell(9)).trim(),
        link_url: linkUrl,
        link_label: readCellText(row.getCell(11)).trim(),
        youtube_id: readCellText(row.getCell(12)).trim(),
        start_seconds: /^\d+$/.test(startSecRaw) ? Number(startSecRaw) : 0,
        duration_label: readCellText(row.getCell(14)).trim(),
        score_or_profile: readCellText(row.getCell(15)).trim(),
        sort_order: /^\d+$/.test(sortRaw) ? Number(sortRaw) : r,
      });
    }
    teaching.sort((a, b) => a.sort_order - b.sort_order);
  }

  const payload = {
    meta: {
      asOf,
      buildHash,
      totalScholarRows: scholarRecords.length,
      visibleScholarCount: visibleScholar.length,
      selectedCount: selectedScholar.length,
      visibleNewsCount: visibleNews.length,
      visibleOntologyNodeCount: visibleOntologyNodes.length,
      visibleOntologyEdgeCount: visibleOntologyEdges.length,
      knowledgeGraphNodeCount: kgNodes.length,
      knowledgeGraphEdgeCount: kgEdges.length,
      patentsCount: patents.length,
      teachingCount: teaching.length,
      warnings,
    },
    metrics,
    patents,
    teaching,
    scholar: visibleScholar,
    selected: selectedScholar,
    news: visibleNews,
    ontology: {
      nodes: visibleOntologyNodes,
      edges: visibleOntologyEdges,
    },
    knowledgeGraph: {
      nodes: kgNodes,
      edges: kgEdges,
    },
  };

  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  }

  return payload;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('validate-workbook.mjs')) {
  const rootDir = process.cwd();
  const workbookPath = path.join(rootDir, 'content', 'profile.xlsx');
  const outPath = path.join(rootDir, '.generated', 'profile-data.json');
  try {
    const data = await validateAndNormalizeWorkbook({ workbookPath, rootDir, outPath });
    console.log(
      `[validate-workbook] PASS (${data.meta.buildHash}): ${data.meta.visibleScholarCount}/${data.meta.totalScholarRows} visible papers (${data.meta.selectedCount} selected), ${data.meta.visibleNewsCount} news items, ${data.meta.visibleOntologyNodeCount} KG nodes (${data.meta.visibleOntologyEdgeCount} edges).`
    );
    if (data.meta.warnings.length) {
      console.warn('[validate-workbook] Warnings:', data.meta.warnings);
    }
  } catch (err) {
    console.error(`[validate-workbook] FAIL: ${err.message}`);
    process.exit(1);
  }
}
