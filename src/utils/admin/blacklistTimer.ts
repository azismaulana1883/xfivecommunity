export interface BanCountdownState {
  isPermanent: boolean;
  isExpired: boolean;
  isUrgent: boolean;
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  progressPct: number;
  expiresLabel: string;
}

const ID_MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function padDays(n: number): string {
  const v = Math.max(0, Math.floor(n));
  return v < 10 ? `0${v}` : String(v);
}

export function formatExpiryLabelId(isoOrDate?: string | Date | null): string {
  if (!isoOrDate) return '-';
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getDate()} ${ID_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()} • ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function resolveBanExpiryMs(item: {
  is_blacklist?: string;
  expiresAt?: string | null;
  outDate?: string;
  out_date?: string;
  raw_duration?: number | null;
  duration?: string;
}): number | null {
  if (item.is_blacklist === 'Y' || item.duration === 'Permanent') return null;

  if (item.expiresAt) {
    const parsed = new Date(item.expiresAt).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }

  const outStr = item.outDate || item.out_date || '';
  const months =
    typeof item.raw_duration === 'number' && item.raw_duration > 0
      ? item.raw_duration
      : parseInt(String(item.duration || ''), 10);

  if (outStr && Number.isFinite(months) && months > 0) {
    const base = new Date(outStr.includes('T') ? outStr : `${outStr}T00:00:00`);
    if (!Number.isNaN(base.getTime())) {
      const target = new Date(base.getTime());
      const origDay = target.getDate();
      target.setDate(1);
      target.setMonth(target.getMonth() + months);
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(origDay, lastDay));
      return target.getTime();
    }
  }

  return null;
}

export function computeBanCountdown(
  item: {
    is_blacklist?: string;
    startedAt?: string | null;
    expiresAt?: string | null;
    outDate?: string;
    out_date?: string;
    raw_duration?: number | null;
    duration?: string;
  },
  nowMs: number = Date.now()
): BanCountdownState {
  if (item.is_blacklist === 'Y' || item.duration === 'Permanent') {
    return {
      isPermanent: true,
      isExpired: false,
      isUrgent: false,
      days: '00',
      hours: '00',
      minutes: '00',
      seconds: '00',
      progressPct: 100,
      expiresLabel: 'Permanen',
    };
  }

  const expiryMs = resolveBanExpiryMs(item);
  if (expiryMs === null) {
    return {
      isPermanent: false,
      isExpired: false,
      isUrgent: false,
      days: '--',
      hours: '--',
      minutes: '--',
      seconds: '--',
      progressPct: 0,
      expiresLabel: '-',
    };
  }

  const remainingMs = Math.max(0, expiryMs - nowMs);
  const isExpired = remainingMs <= 0;
  const isUrgent = !isExpired && remainingMs <= 24 * 60 * 60 * 1000;

  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  let progressPct = 100;
  if (!isExpired) {
    const startRaw = item.startedAt || item.outDate || item.out_date;
    const startMs = startRaw
      ? new Date(startRaw.includes('T') ? startRaw : `${startRaw}T00:00:00`).getTime()
      : NaN;
    if (!Number.isNaN(startMs) && expiryMs > startMs) {
      const elapsed = Math.max(0, Math.min(expiryMs - startMs, nowMs - startMs));
      progressPct = Math.round((elapsed / (expiryMs - startMs)) * 100);
    } else {
      progressPct = 0;
    }
  }

  return {
    isPermanent: false,
    isExpired,
    isUrgent,
    days: padDays(days),
    hours: pad2(hours),
    minutes: pad2(minutes),
    seconds: pad2(seconds),
    progressPct,
    expiresLabel: formatExpiryLabelId(new Date(expiryMs)),
  };
}
