import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, compileTemplate } from '@vue/compiler-sfc';
import { stripTypeScriptTypes } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

async function loadTsModule(relPath) {
  const fullPath = path.join(FE_ROOT, relPath);
  const tsSrc = fs.readFileSync(fullPath, 'utf8');
  const jsSrc = stripTypeScriptTypes(tsSrc, { mode: 'strip' });
  return import(`data:text/javascript;base64,${Buffer.from(jsSrc, 'utf8').toString('base64')}`);
}

const { computeBanCountdown } = await loadTsModule('src/utils/admin/blacklistTimer.ts');

test('computeBanCountdown handles permanent, running, urgent (<24h), and expired temporary bans accurately', () => {
  const perm = computeBanCountdown({ is_blacklist: 'Y', duration: 'Permanent' }, Date.now());
  assert.equal(perm.isPermanent, true);
  assert.equal(perm.isExpired, false);
  assert.equal(perm.expiresLabel, 'Permanen');

  const startMs = new Date('2026-01-01T00:00:00.000Z').getTime();
  const endMs = startMs + 10 * 24 * 60 * 60 * 1000;
  const halfway = computeBanCountdown(
    {
      is_blacklist: 'N',
      startedAt: new Date(startMs).toISOString(),
      expiresAt: new Date(endMs).toISOString(),
      duration: '1 Bulan',
    },
    startMs + 5 * 24 * 60 * 60 * 1000
  );
  assert.equal(halfway.isPermanent, false);
  assert.equal(halfway.isExpired, false);
  assert.equal(halfway.isUrgent, false);
  assert.equal(halfway.days, '05');
  assert.equal(halfway.hours, '00');
  assert.equal(halfway.progressPct, 50);

  const urgent = computeBanCountdown(
    {
      is_blacklist: 'N',
      startedAt: new Date(startMs).toISOString(),
      expiresAt: new Date(endMs).toISOString(),
      duration: '1 Bulan',
    },
    endMs - (2 * 3600 + 30 * 60 + 15) * 1000
  );
  assert.equal(urgent.isUrgent, true);
  assert.equal(urgent.isExpired, false);
  assert.equal(urgent.days, '00');
  assert.equal(urgent.hours, '02');
  assert.equal(urgent.minutes, '30');
  assert.equal(urgent.seconds, '15');

  const expired = computeBanCountdown(
    {
      is_blacklist: 'N',
      startedAt: new Date(startMs).toISOString(),
      expiresAt: new Date(endMs).toISOString(),
      duration: '1 Bulan',
    },
    endMs + 1000
  );
  assert.equal(expired.isExpired, true);
  assert.equal(expired.days, '00');
  assert.equal(expired.progressPct, 100);
});

test('TabBlacklist.vue and AdminView.vue compile cleanly with Out Club, live countdown UI, and boolean blacklist handlers', () => {
  const tabPath = path.join(FE_ROOT, 'src/components/admin/tabs/TabBlacklist.vue');
  const tabSrc = fs.readFileSync(tabPath, 'utf8');
  const parsedTab = parse(tabSrc, { filename: tabPath });
  assert.equal(parsedTab.errors.length, 0);
  const compiledTab = compileTemplate({
    source: parsedTab.descriptor.template.content,
    filename: tabPath,
    id: 'TabBlacklist.vue',
  });
  assert.equal(compiledTab.errors.length, 0, compiledTab.errors.join(', '));

  assert.match(tabSrc, /Out Club/);
  assert.match(tabSrc, /computeBanCountdown/);
  assert.match(tabSrc, /setInterval/);
  assert.match(tabSrc, /clearInterval/);
  assert.match(tabSrc, /refreshBlacklist/);
  assert.match(tabSrc, /PERMANEN/);
  assert.match(tabSrc, /Menghapus otomatis/);

  const adminPath = path.join(FE_ROOT, 'src/views/AdminView.vue');
  const adminSrc = fs.readFileSync(adminPath, 'utf8');
  const parsedAdmin = parse(adminSrc, { filename: adminPath });
  assert.equal(parsedAdmin.errors.length, 0);
  const compiledAdmin = compileTemplate({
    source: parsedAdmin.descriptor.template.content,
    filename: adminPath,
    id: 'AdminView.vue',
  });
  assert.equal(compiledAdmin.errors.length, 0, compiledAdmin.errors.join(', '));

  assert.match(adminSrc, /@refresh-blacklist="handleRefreshBlacklist"/);
  assert.doesNotMatch(adminSrc, /const ok = await saveBlacklist\(payload\);\s*if \(ok\.success\)/);
});
