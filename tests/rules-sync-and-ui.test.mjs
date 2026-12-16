import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, compileTemplate } from '@vue/compiler-sfc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

test('StepRules.vue syncs with /api/v1/rules?tab=community, uses non-flat cards, and styles LANJUTKAN button', () => {
  const stepRulesPath = path.join(FE_ROOT, 'src/components/StepRules.vue');
  const src = fs.readFileSync(stepRulesPath, 'utf8');
  const { descriptor, errors } = parse(src, { filename: stepRulesPath });
  assert.equal(errors.length, 0);
  const compiled = compileTemplate({ source: descriptor.template.content, filename: stepRulesPath, id: 'StepRules.vue' });
  assert.equal(compiled.errors.length, 0, compiled.errors.join(', '));

  assert.match(src, /\/api\/v1\/rules\?tab=community/);
  assert.match(src, /parseRulePoints/);
  assert.match(src, /splitPasalHeader/);
  assert.match(src, /from-cyan-400/);
  assert.doesNotMatch(src, /class="btn\b/);
});

test('communityRules.ts shared helper exists and contains Pasal 5A & Pasal 5B fallback', () => {
  const helperPath = path.join(FE_ROOT, 'src/utils/communityRules.ts');
  assert.ok(fs.existsSync(helperPath), 'src/utils/communityRules.ts must exist');
  const helperSrc = fs.readFileSync(helperPath, 'utf8');
  assert.match(helperSrc, /Pasal 5A/);
  assert.match(helperSrc, /Pasal 5B/);
  assert.match(helperSrc, /export function parseRulePoints/);
  assert.match(helperSrc, /export function splitPasalHeader/);
});
