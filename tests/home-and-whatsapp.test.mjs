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

const { normalizeMemberWhatsappDigits, buildMemberWhatsappWebUrl } = await loadTsModule(
  'src/utils/admin/whatsappUrl.ts'
);

function assertValidSfc(relPath) {
  const fullPath = path.join(FE_ROOT, relPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  const { descriptor, errors } = parse(src, { filename: fullPath });
  assert.equal(errors.length, 0, `${relPath} parse errors: ${errors.join(', ')}`);
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: fullPath,
    id: relPath,
  });
  assert.equal(compiled.errors.length, 0, `${relPath} template errors: ${compiled.errors.join(', ')}`);
  return src;
}

test('Home and /member-list remove all Hubungi Tester buttons, modals, and tester WA numbers', () => {
  const heroSrc = assertValidSfc('src/components/home/HomeHeroSection.vue');
  assert.doesNotMatch(heroSrc, /Hubungi Tester/i);
  assert.doesNotMatch(heroSrc, /open-tester/);
  assert.match(heroSrc, /Lihat Member/);

  const homeSrc = assertValidSfc('src/views/HomeView.vue');
  assert.doesNotMatch(homeSrc, /HomeContactModal/);
  assert.doesNotMatch(homeSrc, /openTesterModal|open-tester/);
  assert.doesNotMatch(homeSrc, /wa\.me\/62\d+/);
  assert.doesNotMatch(homeSrc, /isUnlocked/);

  const memberListSrc = assertValidSfc('src/views/MemberListView.vue');
  assert.doesNotMatch(memberListSrc, /MemberRecruitmentBanner/);
  assert.doesNotMatch(memberListSrc, /wa\.me\/62\d+/);

  assert.equal(
    fs.existsSync(path.join(FE_ROOT, 'src/components/home/HomeContactModal.vue')),
    false,
    'HomeContactModal.vue must be removed'
  );
  assert.equal(
    fs.existsSync(path.join(FE_ROOT, 'src/components/members/list/MemberRecruitmentBanner.vue')),
    false,
    'MemberRecruitmentBanner.vue must be removed'
  );
});

test('Home Dewan Staff carousel and /dewan-staff filter strictly by category === dewan staff and keep empty titles blank', () => {
  const homeSrc = assertValidSfc('src/views/HomeView.vue');
  assert.match(homeSrc, /category[\s\S]*===\s*'dewan staff'/);
  assert.doesNotMatch(homeSrc, /st\.includes\(t\)/);

  const carouselSrc = assertValidSfc('src/components/home/HomeStaffCarousel.vue');
  assert.match(carouselSrc, /v-if="formatStaffTitle\(staff\.title\)"/);
  assert.doesNotMatch(carouselSrc, /if \(!title\) return 'STAFF'/);

  const staffViewSrc = assertValidSfc('src/views/DewanStaffView.vue');
  assert.match(staffViewSrc, /category[\s\S]*===\s*'dewan staff'/);
  assert.match(staffViewSrc, /m\.title && m\.title\.trim\(\)/);
  assert.doesNotMatch(staffViewSrc, /wa\.me/);
});

test('whatsappUrl helper normalizes numbers and builds direct WhatsApp Web URLs without default message', () => {
  assert.equal(normalizeMemberWhatsappDigits('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeMemberWhatsappDigits('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizeMemberWhatsappDigits('081234567890 / 085612345678'), '6281234567890');
  assert.equal(normalizeMemberWhatsappDigits(''), '');
  assert.equal(normalizeMemberWhatsappDigits('-'), '');
  assert.equal(normalizeMemberWhatsappDigits('12345'), '');

  assert.equal(
    buildMemberWhatsappWebUrl('0812-3456-7890', false),
    'https://web.whatsapp.com/send?phone=6281234567890'
  );
  assert.equal(
    buildMemberWhatsappWebUrl('0812-3456-7890', true),
    'https://wa.me/6281234567890'
  );
  assert.equal(buildMemberWhatsappWebUrl('', false), null);
  assert.equal(buildMemberWhatsappWebUrl('081234567890', false).includes('text='), false);
});

test('TabMembers.vue adds direct WhatsApp Web button in desktop and mobile views and compiles cleanly', () => {
  const membersTabSrc = assertValidSfc('src/components/admin/tabs/TabMembers.vue');
  assert.match(membersTabSrc, /buildMemberWhatsappWebUrl/);
  assert.match(membersTabSrc, /openMemberWhatsapp/);
  assert.match(membersTabSrc, /window\.open\(url,\s*'_blank',\s*'noopener,noreferrer'\)/);
  assert.match(membersTabSrc, /Nomor WhatsApp belum terdaftar/);
  const waButtonMatches = membersTabSrc.match(/@click="openMemberWhatsapp\(m\)"/g) || [];
  assert.equal(waButtonMatches.length, 2, 'WA button must exist in both desktop table and mobile card list');
});
