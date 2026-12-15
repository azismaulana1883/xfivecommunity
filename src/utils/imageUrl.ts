import { getApiBaseUrl } from '@/utils/apiUrl';

/**
 * Helper to resolve media URLs (e.g. /uploads/...) with API base URL if hosted separately.
 */
export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url;
  }

  const apiBase = getApiBaseUrl();
  if (url.startsWith('/uploads') && apiBase) {
    return `${apiBase}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  return url;
}

export default resolveMediaUrl;
