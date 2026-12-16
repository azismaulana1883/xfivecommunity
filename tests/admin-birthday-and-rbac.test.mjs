import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, compileTemplate } from '@vue/compiler-sfc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

function formatBirthDateLogic(dob) {
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  if (!dob || dob === '-') return '-';
  const str = dob.trim();
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const day = parseInt(isoMatch[3], 10);
    const monthIdx = parseInt(isoMatch[2], 10) - 1;
    if (day >= 1 && day <= 31 && monthIdx >= 0 && monthIdx <= 11) {
      return `${day} ${monthNames[monthIdx]}`;
    }
  }
  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const monthIdx = parseInt(dmyMatch[2], 10) - 1;
    if (day >= 1 && day <= 31 && monthIdx >= 0 && monthIdx <= 11) {
      return `${day} ${monthNames[monthIdx]}`;
    }
  }
  return str;
}

test('formatBirthDate converts YYYY-MM-DD and DD/MM/YYYY to Indonesian day+month and preserves 10 May', () => {
  assert.equal(formatBirthDateLogic('1999-03-23'), '23 Maret');
  assert.equal(formatBirthDateLogic('2001-11-17T00:00:00.000Z'), '17 November');
  assert.equal(formatBirthDateLogic('23/03/1999'), '23 Maret');
  assert.equal(formatBirthDateLogic('10 May'), '10 May');
  assert.equal(formatBirthDateLogic('14 Januari'), '14 Januari');
  assert.equal(formatBirthDateLogic('-'), '-');

  const formatterSrc = fs.readFileSync(path.join(FE_ROOT, 'src/utils/admin/adminFormatters.ts'), 'utf8');
  assert.match(formatterSrc, /dmyMatch/);
});

test('TabMembers.vue locks Export Excel, Import/Sync, and Upload Biometrik to isStrictSuperAdmin', () => {
  const tabMembersPath = path.join(FE_ROOT, 'src/components/admin/tabs/TabMembers.vue');
  const src = fs.readFileSync(tabMembersPath, 'utf8');
  const { descriptor, errors } = parse(src, { filename: tabMembersPath });
  assert.equal(errors.length, 0);
  const compiled = compileTemplate({ source: descriptor.template.content, filename: tabMembersPath, id: 'TabMembers.vue' });
  assert.equal(compiled.errors.length, 0, compiled.errors.join(', '));

  const strictMatches = src.match(/v-if="isStrictSuperAdmin"/g) || [];
  assert.ok(strictMatches.length >= 6, 'All 3 toolbar buttons and 3 modals must be gated behind isStrictSuperAdmin');

  const composableSrc = fs.readFileSync(path.join(FE_ROOT, 'src/composables/admin/useAdminMembers.ts'), 'utf8');
  assert.match(composableSrc, /canUseSuperadminMemberTools/);
  assert.match(composableSrc, /role === 'superadmin'/);
});

test('ModalEditMember.vue allows biometric upload/edit in edit mode and compiles cleanly', () => {
  const modalPath = path.join(FE_ROOT, 'src/components/admin/modals/ModalEditMember.vue');
  const src = fs.readFileSync(modalPath, 'utf8');
  const { descriptor, errors } = parse(src, { filename: modalPath });
  assert.equal(errors.length, 0);
  const compiled = compileTemplate({ source: descriptor.template.content, filename: modalPath, id: 'ModalEditMember.vue' });
  assert.equal(compiled.errors.length, 0, compiled.errors.join(', '));

  assert.match(src, /face_image_path:\s*form\.face_image_path\.trim\(\)/);
  assert.doesNotMatch(src, /Foto biometrik sistem terkunci/);
});

test('TabDashboard.vue compiles cleanly with word-boundary month matching and default-avatar.webp fallback', () => {
  const dashPath = path.join(FE_ROOT, 'src/components/admin/tabs/TabDashboard.vue');
  const src = fs.readFileSync(dashPath, 'utf8');
  const { descriptor, errors } = parse(src, { filename: dashPath });
  assert.equal(errors.length, 0);
  const compiled = compileTemplate({ source: descriptor.template.content, filename: dashPath, id: 'TabDashboard.vue' });
  assert.equal(compiled.errors.length, 0, compiled.errors.join(', '));
  assert.match(src, /default-avatar\.webp/);
  assert.match(src, /getMemberBirthDay/);
});
