<script setup lang="ts">
import '@/assets/admin-primer.css';
import { ref, watch, nextTick, onMounted } from 'vue';
import {
  Shield,
  Eye,
  EyeOff,
  RefreshCw,
  AlertTriangle,
  CheckCircle
} from 'lucide-vue-next';
import { useAdminAuth } from '@/composables/admin/useAdminAuth';

const emit = defineEmits<{
  (e: 'success'): void;
}>();

const { login, loginLoading, loginError } = useAdminAuth();

const username = ref('');
const password = ref('');
const showPassword = ref(false);

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAF27wdCgN61fGdoH';
const adminTurnstileToken = ref('');
const adminTurnstileWidgetId = ref<string | null>(null);
const adminTurnstileStatus = ref<'loading' | 'verified' | 'error'>('loading');
const adminTurnstileError = ref('');

const resetAdminTurnstile = () => {
  adminTurnstileToken.value = '';
  adminTurnstileStatus.value = 'loading';
  adminTurnstileError.value = '';
  const turnstile = (window as any).turnstile;
  if (adminTurnstileWidgetId.value !== null && turnstile) {
    try {
      turnstile.reset(adminTurnstileWidgetId.value);
    } catch {}
  }
};

const renderAdminTurnstile = () => {
  const turnstile = (window as any).turnstile;
  if (!turnstile) return;

  const container = document.getElementById('admin-turnstile-container');
  if (!container) return;
  if (adminTurnstileWidgetId.value !== null) return;

  try {
    adminTurnstileStatus.value = 'loading';
    adminTurnstileWidgetId.value = turnstile.render('#admin-turnstile-container', {
      sitekey: turnstileSiteKey,
      theme: 'dark',
      size: 'flexible',
      appearance: 'always',
      retry: 'auto',
      'retry-interval': 2000,
      'refresh-expired': 'auto',
      callback: (token: string) => {
        adminTurnstileToken.value = token;
        adminTurnstileStatus.value = 'verified';
        adminTurnstileError.value = '';
        loginError.value = '';
      },
      'error-callback': (code?: string) => {
        console.warn('Admin Turnstile error code:', code);
        adminTurnstileToken.value = '';
        adminTurnstileStatus.value = 'error';
        adminTurnstileError.value = code ? `Kode error: ${code}` : 'Verifikasi Cloudflare gagal';
        return true;
      },
      'expired-callback': () => {
        adminTurnstileToken.value = '';
        adminTurnstileStatus.value = 'loading';
        resetAdminTurnstile();
      },
      'timeout-callback': () => {
        adminTurnstileToken.value = '';
        adminTurnstileStatus.value = 'error';
        adminTurnstileError.value = 'Waktu verifikasi habis. Silakan coba lagi.';
      },
    });
  } catch (err: any) {
    console.error('Turnstile render exception:', err);
    adminTurnstileStatus.value = 'error';
    adminTurnstileError.value = err.message || 'Gagal memuat Turnstile widget';
  }
};

const ensureAdminTurnstile = () => {
  let retries = 0;
  const maxRetries = 50;

  const poll = () => {
    const container = document.getElementById('admin-turnstile-container');
    const turnstile = (window as any).turnstile;

    if (container && turnstile) {
      renderAdminTurnstile();
      return;
    }

    retries++;
    if (retries < maxRetries) {
      setTimeout(poll, 150);
    }
  };

  poll();
};

onMounted(() => {
  ensureAdminTurnstile();
});

const handleSubmit = async () => {
  if (turnstileSiteKey && !adminTurnstileToken.value) {
    loginError.value = 'Harap tunggu atau selesaikan verifikasi Cloudflare Turnstile di bawah.';
    return;
  }

  const success = await login(username.value, password.value, adminTurnstileToken.value);
  if (success) {
    emit('success');
  }
};
</script>

<template>
  <div class="admin-primer min-h-screen bg-[#0d1117] text-[#e6edf3] flex flex-col items-center justify-center px-4 py-8">
    <div class="w-full max-w-[380px]">
      <!-- Header Brand Mark -->
      <div class="text-center mb-6">
        <div class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#161b22] border border-[#30363d] mb-3 text-[#e6edf3]">
          <Shield class="w-6 h-6 text-[#58a6ff]" />
        </div>
        <h1 class="text-xl font-semibold text-[#e6edf3] tracking-tight">
          Sign in to XFIVE Admin
        </h1>
        <p class="text-xs text-[#8b949e] mt-1">
          Panel Administrasi Komunitas Resmi
        </p>
      </div>

      <!-- Error Alert -->
      <div
        v-if="loginError"
        class="mb-4 p-3 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs flex items-start gap-2"
      >
        <AlertTriangle class="w-4 h-4 shrink-0 text-[#f85149] mt-0.5" />
        <span>{{ loginError }}</span>
      </div>

      <!-- GitHub Sign-In Card -->
      <div class="rounded-md border border-[#30363d] bg-[#161b22] p-5 space-y-4">
        <form @submit.prevent="handleSubmit" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-[#e6edf3] mb-1.5">Username</label>
            <input
              v-model="username"
              type="text"
              placeholder="Masukkan username admin"
              autocomplete="username"
              required
              class="gh-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label class="block text-xs font-medium text-[#e6edf3] mb-1.5">Password</label>
            <div class="relative">
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="Masukkan password admin"
                autocomplete="current-password"
                required
                class="gh-input w-full px-3 py-2 text-sm pr-10"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8b949e] hover:text-[#e6edf3] transition cursor-pointer p-1"
                aria-label="Toggle password visibility"
              >
                <EyeOff v-if="showPassword" class="w-4 h-4" />
                <Eye v-else class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Turnstile Verification -->
          <div class="rounded-md border border-[#30363d] bg-[#0d1117] p-3 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="text-[#8b949e] font-medium flex items-center gap-1.5 text-[11px]">
                <Shield class="w-3.5 h-3.5 text-[#58a6ff]" />
                <span>Verifikasi Keamanan</span>
              </span>
              <span v-if="adminTurnstileToken" class="text-[#3fb950] font-mono text-[11px] flex items-center gap-1">
                <CheckCircle class="w-3 h-3" /> Verified
              </span>
              <span v-else-if="adminTurnstileStatus === 'error'" class="text-[#f85149] font-mono text-[11px] flex items-center gap-1">
                <AlertTriangle class="w-3 h-3" /> Error
              </span>
            </div>

            <div id="admin-turnstile-container" class="flex justify-center items-center min-h-[65px]"></div>

            <div v-if="adminTurnstileStatus === 'error'" class="text-center space-y-1">
              <p class="text-[11px] text-[#f85149]">
                {{ adminTurnstileError || 'Gagal memuat verifikasi Turnstile.' }}
              </p>
              <button
                type="button"
                @click="resetAdminTurnstile(); ensureAdminTurnstile()"
                class="text-[11px] text-[#58a6ff] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw class="w-3 h-3" /> Muat Ulang Widget
              </button>
            </div>
            <p v-else-if="!adminTurnstileToken" class="text-[11px] text-[#8b949e] text-center flex items-center justify-center gap-1.5">
              <RefreshCw class="w-3 h-3 animate-spin text-[#58a6ff]" />
              <span>Memverifikasi browser Anda...</span>
            </p>
          </div>

          <button
            type="submit"
            :disabled="loginLoading"
            class="gh-btn-primary w-full py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw v-if="loginLoading" class="w-4 h-4 animate-spin" />
            <span>{{ loginLoading ? 'Signing in...' : 'Sign in' }}</span>
          </button>
        </form>
      </div>

      <!-- Footer Callout Box -->
      <div class="mt-4 rounded-md border border-[#30363d] bg-[#0d1117] px-4 py-3 text-center">
        <router-link to="/" class="text-xs text-[#58a6ff] hover:underline">
          ← Kembali ke Beranda Publik
        </router-link>
      </div>
    </div>
  </div>
</template>
