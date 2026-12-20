import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, compileTemplate } from '@vue/compiler-sfc';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FE_ROOT = path.resolve(__dirname, '..');

test('StepBiometric.vue removes manual WebP capture and uses clean center-frame scan without motion checks', () => {
  const stepBioPath = path.join(FE_ROOT, 'src/components/StepBiometric.vue');
  const src = fs.readFileSync(stepBioPath, 'utf8');
  const { descriptor, errors } = parse(src, { filename: stepBioPath });
  assert.equal(errors.length, 0);
  const compiled = compileTemplate({ source: descriptor.template.content, filename: stepBioPath, id: 'StepBiometric.vue' });
  assert.equal(compiled.errors.length, 0, compiled.errors.join(', '));

  assert.doesNotMatch(src, /captureManual/, 'Manual capture button must stay removed to prevent WebP bypass');
  assert.doesNotMatch(src, /AMBIL FOTO MANUAL/i, 'Manual WebP capture label must not exist');
  assert.doesNotMatch(src, /livenessProof|livenessProgressText|Active Liveness/i, 'Active liveness UI/proof must be removed');
  assert.match(src, /frameProof/, 'Must send center-frame alignment proof to verify-biometric');
  assert.match(src, /pas di tengah frame/i, 'Must guide user to center face in frame');
});

test('useFaceScanner.ts runs auto center framing only without blendshapes or captureManual', () => {
  const scannerSrc = fs.readFileSync(path.join(FE_ROOT, 'src/composables/useFaceScanner.ts'), 'utf8');
  assert.match(scannerSrc, /outputFaceBlendshapes:\s*false/);
  assert.match(scannerSrc, /stepFaceSession/);
  assert.match(scannerSrc, /frameVerified:\s*true/);
  assert.doesNotMatch(scannerSrc, /faceLiveness/);
  assert.doesNotMatch(scannerSrc, /captureManual\s*:/);

  assert.equal(
    fs.existsSync(path.join(FE_ROOT, 'src/composables/faceLiveness.ts')),
    false,
    'Dead faceLiveness.ts module should be removed'
  );

  const formSrc = fs.readFileSync(path.join(FE_ROOT, 'src/components/StepForm.vue'), 'utf8');
  assert.match(formSrc, /biometricToken:\s*props\.biometricData\?\.biometricToken/);
  assert.doesNotMatch(formSrc, /biometricLiveness/);
});
