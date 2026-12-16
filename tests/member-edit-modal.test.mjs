import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, compileTemplate } from '@vue/compiler-sfc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

function assertVueSfcValid(relPath) {
  const fullPath = path.join(FE_ROOT, relPath);
  const source = fs.readFileSync(fullPath, 'utf8');
  const { descriptor, errors } = parse(source, { filename: fullPath });
  assert.equal(errors.length, 0, `${relPath} parse errors: ${errors.map((e) => e.message).join(', ')}`);

  if (descriptor.template) {
    const compiled = compileTemplate({
      source: descriptor.template.content,
      filename: fullPath,
      id: relPath,
    });
    assert.equal(
      compiled.errors.length,
      0,
      `${relPath} template compile errors: ${compiled.errors.join(', ')}`
    );
  }
  return source;
}

test('MemberEditProfileModal.vue compiles cleanly and enforces mobile-safe bounded layout', () => {
  const src = assertVueSfcValid('src/components/members/detail/MemberEditProfileModal.vue');

  assert.match(src, /max-h-\[90dvh\]/, 'Modal container must bound height to 90dvh for mobile');
  assert.match(src, /flex\s+flex-col/, 'Modal container must use flex-col for header/body/footer');
  assert.match(src, /flex-1\s+min-h-0\s+overflow-y-auto/, 'Modal body must scroll independently');
  assert.match(src, /shrink-0/, 'Header and footer must not shrink on mobile');
  assert.match(src, /w-full\s+sm:w-auto/, 'Footer buttons must be full-width on mobile');
  assert.match(src, /onUnmounted/, 'Must restore body overflow on unmount');
});

test('RulesView.vue and TabRules.vue compile cleanly as valid Vue SFCs', () => {
  const rulesView = assertVueSfcValid('src/views/RulesView.vue');
  assert.match(rulesView, /\/api\/v1\/rules\?tab=community/);
  assert.match(rulesView, /parseRulePoints/);

  const tabRules = assertVueSfcValid('src/components/admin/tabs/TabRules.vue');
  assert.match(tabRules, /useAdminRules/);
});
