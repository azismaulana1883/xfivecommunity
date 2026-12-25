/**
 * Normalizes a raw WhatsApp phone number (handles multi-number separators,
 * punctuation, and leading `0` -> `62`). Returns empty string if invalid.
 */
export function normalizeMemberWhatsappDigits(raw?: string | null): string {
  const s = String(raw ?? '').trim();
  if (!s || s === '-') return '';

  const firstPart = s.split(/[/,;|\n]+/)[0] || '';
  let digits = firstPart.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  }

  return digits.length >= 8 && digits.length <= 20 ? digits : '';
}

/**
 * Builds a direct WhatsApp chat URL with NO default text message.
 * - Desktop: WhatsApp Web (`https://web.whatsapp.com/send?phone=<digits>`)
 * - Mobile: WhatsApp app universal link (`https://wa.me/<digits>`)
 */
export function buildMemberWhatsappWebUrl(
  raw?: string | null,
  isMobile?: boolean
): string | null {
  const digits = normalizeMemberWhatsappDigits(raw);
  if (!digits) return null;

  const mobile =
    typeof isMobile === 'boolean'
      ? isMobile
      : typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  if (mobile) {
    return `https://wa.me/${digits}`;
  }
  return `https://web.whatsapp.com/send?phone=${digits}`;
}
