import type { AxiosInstance } from 'axios';

declare global {
  interface Window {
    __XFIVE_API_URL__?: string;
  }
}

const NETLIFY_FUNCTION_MAP: Record<string, string> = {
  'get-members': '/api/v1/members',
  'login': '/api/v1/auth/login',
  'logout': '/api/v1/auth/logout',
  'verify-session': '/api/v1/auth/verify',
  'verify': '/api/v1/auth/verify',
  'get-blacklist': '/api/v1/blacklist',
  'get-faq': '/api/v1/faqs',
  'get-motm': '/api/v1/motm',
  'get-gallery': '/api/v1/gallery',
  'submit-registration': '/api/v1/registrations',
  'get-captcha': '/api/v1/captcha',
  'verify-captcha': '/api/v1/captcha/verify',
  'verify-social': '/api/v1/social/verify',
  'verify-biometric': '/api/v1/biometric/verify',
  'upload-biometric': '/api/v1/biometric/upload',
};

export function translateLegacyEndpoint(rawPath: string): string {
  if (!rawPath.startsWith('/.netlify/functions/')) {
    return rawPath;
  }
  const rest = rawPath.slice('/.netlify/functions/'.length);
  const qIdx = rest.indexOf('?');
  const fnName = (qIdx >= 0 ? rest.slice(0, qIdx) : rest).replace(/\/+$/, '');
  const query = qIdx >= 0 ? rest.slice(qIdx) : '';
  const mapped = NETLIFY_FUNCTION_MAP[fnName];
  return mapped ? `${mapped}${query}` : rawPath;
}

export function getApiBaseUrl(): string {
  const envUrl = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

  if (typeof window === 'undefined') {
    return envUrl === 'auto' ? '' : envUrl;
  }

  const host = window.location.hostname || '';
  const isLocal = host === 'localhost' || host === '127.0.0.1';

  // Di localhost, Vite dev proxy atau VITE_API_URL eksplisit yang menangani
  if (isLocal) {
    return envUrl === 'auto' ? '' : envUrl;
  }

  // Override runtime dari /app-config.js (bisa diedit langsung di cPanel File Manager)
  const runtimeOverride = String(window.__XFIVE_API_URL__ || '').trim().replace(/\/+$/, '');
  if (runtimeOverride) {
    return runtimeOverride;
  }

  // Mode Rumahweb / hosting terpisah tanpa Vercel proxy
  if (import.meta.env.VITE_USE_DIRECT_API === 'true') {
    if (envUrl && envUrl !== 'auto') {
      return envUrl;
    }
    const rootHost = host.replace(/^www\./i, '');
    return `${window.location.protocol}//api.${rootHost}`;
  }

  // Di Vercel (*.vercel.app / production proxy), biarkan relative agar vercel.json yang mengarahkan
  return '';
}

export function resolveApiRequestUrl(rawUrl: string): string {
  if (!rawUrl || /^https?:\/\//i.test(rawUrl)) {
    return rawUrl;
  }

  const base = getApiBaseUrl();
  const isApiOrLegacy = rawUrl.startsWith('/api/') || rawUrl.startsWith('/.netlify/functions/');
  if (!isApiOrLegacy) {
    return rawUrl;
  }

  // Terjemahkan legacy /.netlify/functions/* jika langsung tembak API backend atau diaktifkan direct mode
  const normalizedPath = base || import.meta.env.VITE_USE_DIRECT_API === 'true'
    ? translateLegacyEndpoint(rawUrl)
    : rawUrl;

  return base ? `${base}${normalizedPath}` : normalizedPath;
}

let interceptorInstalled = false;

export function installGlobalApiInterceptor(axiosInstance: AxiosInstance): void {
  if (interceptorInstalled || typeof window === 'undefined') return;
  interceptorInstalled = true;

  axiosInstance.interceptors.request.use((config) => {
    if (typeof config.url === 'string' && !/^https?:\/\//i.test(config.url)) {
      const resolved = resolveApiRequestUrl(config.url);
      if (/^https?:\/\//i.test(resolved)) {
        config.baseURL = '';
        config.url = resolved;
      } else {
        config.url = resolved;
      }
    }
    return config;
  });

  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string') {
      return nativeFetch(resolveApiRequestUrl(input), init);
    }
    return nativeFetch(input, init);
  };
}
