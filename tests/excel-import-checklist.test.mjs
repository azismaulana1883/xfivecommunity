import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, compileTemplate } from '@vue/compiler-sfc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

test('ModalMemberExcelImport.vue compiles cleanly and exposes column checklist, WHERE lock, presets, and onlyUpdateExisting', () => {
  const modalPath = path.join(FE_ROOT, 'src/components/admin/modals/ModalMemberExcelImport.vue');
  const src = fs.readFileSync(modalPath, 'utf8');
  const { descriptor, errors } = parse(src, { filename: modalPath });
  assert.equal(errors.length, 0, errors.join(', '));
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: modalPath,
    id: 'ModalMemberExcelImport.vue',
  });
  assert.equal(compiled.errors.length, 0, compiled.errors.join(', '));

  assert.match(src, /checkedUpdateColumns/);
  assert.match(src, /selectedUpdateColumns/);
  assert.match(src, /onlyUpdateExisting/);
  assert.match(src, /applyUpdatePreset\('email_wa'\)/);
  assert.match(src, /Hanya Email &amp; WA/);
  assert.match(src, /WHERE/);
  assert.match(src, /allowedColumns:\s*selectedUpdateColumns\.value/);
  assert.match(src, /SKIP_NO_MATCH/);
  assert.match(src, /SET: \{\{ selectedUpdateColumns\.join\(', '\) \}\}/);

  const excelUtilsSrc = fs.readFileSync(path.join(FE_ROOT, 'src/utils/admin/memberExcelUtils.ts'), 'utf8');
  assert.match(excelUtilsSrc, /email member/);
  assert.match(excelUtilsSrc, /nomor whatsapp/);
});
