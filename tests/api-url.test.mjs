import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

test('apiUrl.ts maps all legacy netlify endpoints and supports runtime app-config.js', () => {
  const apiUrlSrc = fs.readFileSync(path.join(FE_ROOT, 'src/utils/apiUrl.ts'), 'utf8');
  const requiredMappings = [
    "'get-members': '/api/v1/members'",
    "'login': '/api/v1/auth/login'",
    "'logout': '/api/v1/auth/logout'",
    "'submit-registration': '/api/v1/registrations'",
    "'get-captcha': '/api/v1/captcha'",
    "'verify-captcha': '/api/v1/captcha/verify'",
    "'verify-biometric': '/api/v1/biometric/verify'",
    "'upload-biometric': '/api/v1/biometric/upload'",
  ];
  for (const mapping of requiredMappings) {
    assert.ok(apiUrlSrc.includes(mapping), `Missing legacy mapping: ${mapping}`);
  }
  assert.ok(apiUrlSrc.includes('__XFIVE_API_URL__'), 'Must support runtime __XFIVE_API_URL__ override');

  const appConfigPath = path.join(FE_ROOT, 'public/app-config.js');
  assert.ok(fs.existsSync(appConfigPath), 'public/app-config.js must exist');
});
