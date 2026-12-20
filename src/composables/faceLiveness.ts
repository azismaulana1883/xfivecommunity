import type { Landmark } from './faceValidation'

export type LivenessActionType = 'OPEN_MOUTH' | 'SMILE' | 'TURN_HEAD'

export type LivenessStepState = 'BLINK' | 'ACTION' | 'PASSED' | 'TIMEOUT'

export interface BlendshapeCategory {
  categoryName: string
  score: number
}

export interface LivenessProof {
  blinkCount: number
  actionType: LivenessActionType
  challengesCompleted: string[]
  durationMs: number
  depthScore: number
  motionDetected: boolean
  completedAt: string
}

export interface LivenessConfig {
  requiredBlinks: number
  blinkCloseThreshold: number
  blinkOpenThreshold: number
  earCloseThreshold: number
  earOpenThreshold: number
  mouthOpenThreshold: number
  mouthCloseThreshold: number
  marOpenThreshold: number
  marCloseThreshold: number
  smileThreshold: number
  smileNeutralThreshold: number
  turnYawMinDeg: number
  turnReturnMaxDeg: number
  timeoutMs: number
  minChallengeDurationMs: number
}

export const LIVENESS_CONFIG: LivenessConfig = {
  requiredBlinks: 2,
  blinkCloseThreshold: 0.36,
  blinkOpenThreshold: 0.2,
  earCloseThreshold: 0.175,
  earOpenThreshold: 0.22,
  mouthOpenThreshold: 0.32,
  mouthCloseThreshold: 0.14,
  marOpenThreshold: 0.28,
  marCloseThreshold: 0.14,
  smileThreshold: 0.4,
  smileNeutralThreshold: 0.2,
  turnYawMinDeg: 13,
  turnReturnMaxDeg: 9,
  timeoutMs: 25000,
  minChallengeDurationMs: 1200,
}

export interface LivenessSignals {
  eyeBlinkScore: number | null // 0..1 higher = eyes more closed
  ear: number // Eye Aspect Ratio fallback (lower = eyes more closed)
  jawOpenScore: number | null // 0..1 higher = mouth open
  mar: number // Mouth Aspect Ratio fallback (higher = mouth open)
  smileScore: number | null // 0..1 higher = smiling
  mouthWidthRatio: number // smile fallback (mouth width / inter-ocular width)
  yawDeg: number
  depthScore: number // nose z protrusion normalized by face width
  fingerprint: number // frame-to-frame micro-motion check
}

export interface LivenessSession {
  startedAt: number | null
  step: LivenessStepState
  blinkCount: number
  eyesCurrentlyClosed: boolean
  actionType: LivenessActionType
  actionPeakReached: boolean
  baselineMouthWidthRatio: number | null
  lastFingerprint: number | null
  motionFrames: number
  maxDepthScore: number
  proof: LivenessProof | null
}

const ACTION_TYPES: readonly LivenessActionType[] = ['OPEN_MOUTH', 'SMILE', 'TURN_HEAD']

export function pickRandomLivenessAction(rand = Math.random()): LivenessActionType {
  const idx = Math.min(ACTION_TYPES.length - 1, Math.max(0, Math.floor(rand * ACTION_TYPES.length)))
  return ACTION_TYPES[idx]
}

export function createLivenessSession(actionOverride?: LivenessActionType): LivenessSession {
  return {
    startedAt: null,
    step: 'BLINK',
    blinkCount: 0,
    eyesCurrentlyClosed: false,
    actionType: actionOverride ?? pickRandomLivenessAction(),
    actionPeakReached: false,
    baselineMouthWidthRatio: null,
    lastFingerprint: null,
    motionFrames: 0,
    maxDepthScore: 0,
    proof: null,
  }
}

export function resetLivenessSession(s: LivenessSession, actionOverride?: LivenessActionType): void {
  s.startedAt = null
  s.step = 'BLINK'
  s.blinkCount = 0
  s.eyesCurrentlyClosed = false
  s.actionType = actionOverride ?? pickRandomLivenessAction()
  s.actionPeakReached = false
  s.baselineMouthWidthRatio = null
  s.lastFingerprint = null
  s.motionFrames = 0
  s.maxDepthScore = 0
  s.proof = null
}

function dist2D(a: Landmark | undefined, b: Landmark | undefined): number {
  if (!a || !b) return 0
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

function blendScore(
  categories: readonly BlendshapeCategory[] | undefined,
  name: string,
): number | null {
  if (!categories || categories.length === 0) return null
  const hit = categories.find((c) => c.categoryName === name)
  return hit ? hit.score : null
}

/**
 * Extracts blink, mouth, smile, 3D depth, and frame micro-motion signals from
 * MediaPipe landmarks and optional face blendshapes.
 */
export function extractLivenessSignals(
  landmarks: readonly Landmark[],
  yawDeg: number,
  blendshapes?: readonly BlendshapeCategory[],
): LivenessSignals {
  const bL = blendScore(blendshapes, 'eyeBlinkLeft')
  const bR = blendScore(blendshapes, 'eyeBlinkRight')
  const eyeBlinkScore = bL !== null && bR !== null ? (bL + bR) / 2 : null

  // Eye Aspect Ratio (EAR) fallback using canonical MediaPipe eye mesh indices
  const leftW = dist2D(landmarks[33], landmarks[133]) || 1e-4
  const leftH = dist2D(landmarks[159], landmarks[145])
  const rightW = dist2D(landmarks[362], landmarks[263]) || 1e-4
  const rightH = dist2D(landmarks[386], landmarks[374])
  const ear = (leftH / leftW + rightH / rightW) / 2

  const jawOpenScore = blendScore(blendshapes, 'jawOpen')
  const mouthW = dist2D(landmarks[61], landmarks[291]) || 1e-4
  const mouthH = dist2D(landmarks[13], landmarks[14])
  const mar = mouthH / mouthW

  const sL = blendScore(blendshapes, 'mouthSmileLeft')
  const sR = blendScore(blendshapes, 'mouthSmileRight')
  const smileScore = sL !== null && sR !== null ? (sL + sR) / 2 : null

  const interOcular = dist2D(landmarks[33], landmarks[263]) || 1e-4
  const mouthWidthRatio = mouthW / interOcular

  // 3D depth protrusion (nose tip vs outer cheeks)
  const cheekL = landmarks[234]
  const cheekR = landmarks[454]
  const nose = landmarks[1]
  const faceWidth = Math.abs((cheekR?.x ?? 0) - (cheekL?.x ?? 0)) || 1e-4
  const avgCheekZ = ((cheekL?.z ?? 0) + (cheekR?.z ?? 0)) / 2
  const depthScore = (avgCheekZ - (nose?.z ?? 0)) / faceWidth

  // Compact landmark fingerprint to verify live changing frames (anti-freeze)
  const p1 = landmarks[1]
  const p2 = landmarks[33]
  const p3 = landmarks[291]
  const fingerprint =
    Math.round(
      (((p1?.x ?? 0) * 10000 +
        (p1?.y ?? 0) * 10000 +
        (p2?.x ?? 0) * 10000 +
        (p3?.y ?? 0) * 10000) *
        100),
    ) / 100

  return {
    eyeBlinkScore,
    ear,
    jawOpenScore,
    mar,
    smileScore,
    mouthWidthRatio,
    yawDeg,
    depthScore,
    fingerprint,
  }
}

export function livenessInstructionFor(s: LivenessSession): {
  title: string
  subtitle: string
  progressText: string
} {
  if (s.step === 'TIMEOUT') {
    return {
      title: '⏱️ Waktu Tantangan Habis',
      subtitle: 'Silakan ulangi scan wajah langsung di kamera.',
      progressText: 'Timeout',
    }
  }
  if (s.step === 'PASSED') {
    return {
      title: '✅ Liveness Terverifikasi',
      subtitle: 'Hadap lurus & diam sejenak untuk mengambil foto...',
      progressText: '2 / 2 Selesai',
    }
  }
  if (s.step === 'BLINK') {
    return {
      title: `👁️ Kedipkan Mata 2 Kali (${s.blinkCount}/${LIVENESS_CONFIG.requiredBlinks})`,
      subtitle: 'Kedipkan kedua mata secara alami di depan kamera.',
      progressText: `Tahap 1/2 • Kedip ${s.blinkCount}/${LIVENESS_CONFIG.requiredBlinks}`,
    }
  }

  switch (s.actionType) {
    case 'OPEN_MOUTH':
      return {
        title: s.actionPeakReached
          ? '😮 Bagus! Sekarang tutup mulut kembali'
          : '😮 Buka Mulut Sebentar',
        subtitle: s.actionPeakReached
          ? 'Tutup mulut & bersiap hadap kamera.'
          : 'Buka mulut agak lebar lalu tutup kembali.',
        progressText: 'Tahap 2/2 • Buka Mulut',
      }
    case 'SMILE':
      return {
        title: s.actionPeakReached
          ? '😄 Bagus! Sekarang rileks kembali'
          : '😄 Tersenyum Lebar Sebentar',
        subtitle: s.actionPeakReached
          ? 'Rilekskan wajah & lihat ke kamera.'
          : 'Tersenyum lebar selama 1 detik lalu kembali normal.',
        progressText: 'Tahap 2/2 • Senyum',
      }
    case 'TURN_HEAD':
      return {
        title: s.actionPeakReached
          ? '🔄 Bagus! Hadap Lurus Lagi ke Kamera'
          : '🔄 Tolehkan Kepala ke Samping',
        subtitle: s.actionPeakReached
          ? 'Kembalikan wajah lurus ke tengah kamera.'
          : 'Tolehkan kepala sedikit ke kiri atau kanan, lalu lurus lagi.',
        progressText: 'Tahap 2/2 • Toleh Kepala',
      }
  }
}

/**
 * Pure active liveness state stepper. Rejects static/frozen photos cleanly.
 */
export function stepLivenessSession(
  s: LivenessSession,
  sig: LivenessSignals,
  now: number,
  cfg: LivenessConfig = LIVENESS_CONFIG,
): LivenessStepState {
  if (s.step === 'PASSED' || s.step === 'TIMEOUT') {
    return s.step
  }

  if (s.startedAt === null) {
    s.startedAt = now
  }

  if (now - s.startedAt > cfg.timeoutMs) {
    s.step = 'TIMEOUT'
    return s.step
  }

  // Track frame-to-frame micro-motion (anti-frozen / static frame check)
  if (s.lastFingerprint !== null && Math.abs(sig.fingerprint - s.lastFingerprint) > 0.05) {
    s.motionFrames++
  }
  s.lastFingerprint = sig.fingerprint

  if (sig.depthScore > s.maxDepthScore) {
    s.maxDepthScore = sig.depthScore
  }

  if (s.baselineMouthWidthRatio === null && sig.mouthWidthRatio > 0) {
    s.baselineMouthWidthRatio = sig.mouthWidthRatio
  }

  if (s.step === 'BLINK') {
    const isClosed =
      sig.eyeBlinkScore !== null
        ? sig.eyeBlinkScore >= cfg.blinkCloseThreshold
        : sig.ear <= cfg.earCloseThreshold
    const isOpen =
      sig.eyeBlinkScore !== null
        ? sig.eyeBlinkScore <= cfg.blinkOpenThreshold
        : sig.ear >= cfg.earOpenThreshold

    if (!s.eyesCurrentlyClosed && isClosed) {
      s.eyesCurrentlyClosed = true
    } else if (s.eyesCurrentlyClosed && isOpen) {
      s.eyesCurrentlyClosed = false
      s.blinkCount++
    }

    if (s.blinkCount >= cfg.requiredBlinks) {
      s.step = 'ACTION'
      s.actionPeakReached = false
      // Refresh smile width baseline right before action step
      s.baselineMouthWidthRatio = sig.mouthWidthRatio
    }
    return s.step
  }

  // Step 2: Randomized Action Challenge
  if (s.step === 'ACTION') {
    let completedAction = false

    if (s.actionType === 'OPEN_MOUTH') {
      const opened =
        sig.jawOpenScore !== null
          ? sig.jawOpenScore >= cfg.mouthOpenThreshold
          : sig.mar >= cfg.marOpenThreshold
      const closed =
        sig.jawOpenScore !== null
          ? sig.jawOpenScore <= cfg.mouthCloseThreshold
          : sig.mar <= cfg.marCloseThreshold

      if (!s.actionPeakReached && opened) {
        s.actionPeakReached = true
      } else if (s.actionPeakReached && closed) {
        completedAction = true
      }
    } else if (s.actionType === 'SMILE') {
      const baseW = s.baselineMouthWidthRatio || sig.mouthWidthRatio || 0.7
      const widthIncrease = (sig.mouthWidthRatio - baseW) / baseW
      const smiling =
        sig.smileScore !== null
          ? sig.smileScore >= cfg.smileThreshold
          : widthIncrease >= 0.12
      const neutral =
        sig.smileScore !== null
          ? sig.smileScore <= cfg.smileNeutralThreshold
          : widthIncrease <= 0.05

      if (!s.actionPeakReached && smiling) {
        s.actionPeakReached = true
      } else if (s.actionPeakReached && neutral) {
        completedAction = true
      }
    } else if (s.actionType === 'TURN_HEAD') {
      const turned = Math.abs(sig.yawDeg) >= cfg.turnYawMinDeg
      const returned = Math.abs(sig.yawDeg) <= cfg.turnReturnMaxDeg

      if (!s.actionPeakReached && turned) {
        s.actionPeakReached = true
      } else if (s.actionPeakReached && returned) {
        completedAction = true
      }
    }

    if (completedAction) {
      const elapsed = Math.max(1, Math.round(now - (s.startedAt ?? now)))
      const hasMotion = s.motionFrames >= 2
      const hasMinDuration = elapsed >= cfg.minChallengeDurationMs

      if (!hasMotion || !hasMinDuration) {
        // Too instantaneous or completely frozen frame — reset action to force real motion
        s.actionPeakReached = false
        return s.step
      }

      s.step = 'PASSED'
      s.proof = {
        blinkCount: s.blinkCount,
        actionType: s.actionType,
        challengesCompleted: ['BLINK', s.actionType],
        durationMs: elapsed,
        depthScore: Number(s.maxDepthScore.toFixed(4)),
        motionDetected: true,
        completedAt: new Date().toISOString(),
      }
    }
  }

  return s.step
}
