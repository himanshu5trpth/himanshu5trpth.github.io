#!/usr/bin/env node
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import ExcelJS from 'exceljs';
import { validateAndNormalizeWorkbook } from './validate-workbook.mjs';

const rootDir = process.cwd();
const canonicalPath = path.join(rootDir, 'content', 'profile.xlsx');

// 1. Canonical workbook must pass
const good = await validateAndNormalizeWorkbook({ workbookPath: canonicalPath, rootDir });
assert.ok(good.scholar.length >= 23, 'Expected >= 23 visible scholarly works');
assert.ok(good.selected.length >= 4, 'Expected >= 4 selected works');
assert.ok(good.news.length >= 4, 'Expected >= 4 visible news items');
assert.ok(good.ontology.nodes.length >= 48, 'Expected >= 48 visible Ontology KG nodes');
assert.ok(good.ontology.edges.length >= 90, 'Expected >= 90 Ontology KG edges');
console.log('[test-validator] Test 1 PASS: canonical content/profile.xlsx valid (Scholar + News + Ontology KG).');

async function expectFailure(label, mutator) {
  const tmpFile = path.join(os.tmpdir(), `ht-test-${Date.now()}-${Math.random().toString(16).slice(2)}.xlsx`);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(canonicalPath);
  mutator(wb);
  await wb.xlsx.writeFile(tmpFile);
  let failed = false;
  try {
    await validateAndNormalizeWorkbook({ workbookPath: tmpFile, rootDir });
  } catch {
    failed = true;
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
  assert.ok(failed, `Expected validation failure for: ${label}`);
  console.log(`[test-validator] PASS (rejected invalid input): ${label}`);
}

await expectFailure('Formula injection in title cell', (wb) => {
  wb.getWorksheet('Scholar').getRow(2).getCell(3).value = { formula: '1+1', result: 2 };
});

await expectFailure('Invalid status enum', (wb) => {
  wb.getWorksheet('Scholar').getRow(2).getCell(6).value = 'featured_award';
});

await expectFailure('Selected=TRUE while Visible=FALSE', (wb) => {
  const row = wb.getWorksheet('Scholar').getRow(2);
  row.getCell(27).value = true;
  row.getCell(29).value = false;
});

await expectFailure('Unsafe javascript: URL', (wb) => {
  wb.getWorksheet('Scholar').getRow(2).getCell(7).value = 'javascript:alert(1)';
});

await expectFailure('Duplicate ID across rows', (wb) => {
  const ws = wb.getWorksheet('Scholar');
  ws.getRow(3).getCell(1).value = ws.getRow(2).getCell(1).value;
});

await expectFailure('Invalid Ontology KG node_type', (wb) => {
  wb.getWorksheet('Ontology KG').getRow(2).getCell(3).value = 'RandomTag';
});

console.log('[test-validator] ALL TESTS PASSED.');
