import { ref, reactive, computed } from 'vue';
import { adminClient } from '@/utils/admin/adminApi';
import { useToast } from '@/composables/useToast';

export const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 menit AFK
const ADMIN_IDLE_WARNING_MS = 60 * 1000; // Peringatan 60 detik sebelum logout
const LAST_ACTIVITY_KEY = 'xfive_admin_last_activity';
const ACTIVITY_THROTTLE_MS = 10 * 1000;
const IDLE_CHECK_INTERVAL_MS = 15 * 1000;

export type AdminRole = '' | 'superadmin' | 'owner' | 'leader' | 'vice_leader' | 'staff_tester' | 'staff_meet' | 'admin';

export type AdminTab =
  | 'dashboard'
  | 'members'
  | 'blacklist'
  | 'faq'
  | 'verify'
  | 'meetup'
  | 'gallery'
  | 'staff'
  | 'articles'
  | 'registrations'
  | 'gacha'
  | 'rules';

const isLoggedIn = ref(false);
const isCheckingAuth = ref(true);
const loginLoading = ref(false);
const loginError = ref('');

let idleWatcherActive = false;
let idleIntervalId: ReturnType<typeof setInterval> | null = null;
let lastThrottleUpdate = 0;
let warningShownForCycle = false;

const recordAdminActivity = () => {
  if (typeof window === 'undefined' || !isLoggedIn.value) return;
  const now = Date.now();
  if (now - lastThrottleUpdate < ACTIVITY_THROTTLE_MS) return;
  lastThrottleUpdate = now;
  warningShownForCycle = false;
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
  } catch {}
};

const isSessionIdleExpired = (): boolean => {
  if (typeof window === 'undefined') return false;
  const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
  if (!raw) return false;
  const last = Number(raw);
  if (!Number.isFinite(last) || last <= 0) return false;
  return Date.now() - last >= ADMIN_IDLE_TIMEOUT_MS;
};

const currentUser = reactive({
  username: '',
  role: '' as AdminRole,
  tester_name: '',
});

const populateCurrentUser = (data: any, fallbackUsername = '') => {
  if (!data) {
    currentUser.username = '';
    currentUser.role = '';
    currentUser.tester_name = '';
    return;
  }
  const u = data.user;
  const usernameVal = (typeof u === 'object' && u ? u.username : (u || data.username || fallbackUsername || '')).trim();
  const roleVal = ((typeof u === 'object' && u ? u.role : '') || data.role || '').toLowerCase().trim();
  const testerVal = ((typeof u === 'object' && u ? u.tester_name : '') || data.tester_name || '').trim();

  currentUser.username = usernameVal;
  currentUser.role = roleVal as AdminRole;
  currentUser.tester_name = testerVal;
};

export function useAdminAuth() {
  const isSuperAdmin = computed(() => currentUser.role === 'superadmin' || currentUser.role === 'owner');

  const isLeadershipOrSuperadmin = computed(() => {
    const r = currentUser.role;
    return r === 'superadmin' || r === 'owner' || r === 'leader' || r === 'vice_leader' || r === 'admin';
  });

  const canAccessRegistrations = computed(() => isLeadershipOrSuperadmin.value);

  const canAccessStaff = computed(() => isSuperAdmin.value);

  const allowedTabs = computed<AdminTab[]>(() => {
    const role = (currentUser.role || '').toLowerCase();
    if (role === 'superadmin' || role === 'owner') {
      return ['dashboard', 'members', 'blacklist', 'faq', 'rules', 'meetup', 'gallery', 'verify', 'articles', 'staff', 'registrations', 'gacha'];
    }
    if (role === 'admin') {
      return ['dashboard', 'members', 'blacklist', 'faq', 'meetup', 'gallery', 'verify', 'articles', 'staff', 'registrations', 'gacha'];
    }
    if (role === 'leader' || role === 'vice_leader' || role === 'vice') {
      return ['dashboard', 'members', 'blacklist', 'faq', 'meetup', 'gallery', 'verify', 'articles', 'registrations', 'gacha'];
    }
    if (role === 'staff_tester') {
      return ['members', 'blacklist', 'verify'];
    }
    if (role === 'staff_meet') {
      return ['meetup', 'gallery'];
    }
    return [];
  });

  const checkSession = async () => {
    isCheckingAuth.value = true;
    try {
      if (isSessionIdleExpired()) {
        await logout('Sesi admin berakhir otomatis karena tidak ada aktivitas (AFK).');
        return false;
      }

      const res = await adminClient.get('/api/v1/auth/verify');
      if (res.data?.success || res.data?.authenticated) {
        isLoggedIn.value = true;
        populateCurrentUser(res.data);
        localStorage.setItem('xfive_admin_logged', 'true');
        if (!localStorage.getItem(LAST_ACTIVITY_KEY)) {
          localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        }
        return true;
      } else {
        logoutLocal();
        return false;
      }
    } catch {
      logoutLocal();
      return false;
    } finally {
      isCheckingAuth.value = false;
    }
  };

  const login = async (usernameVal: string, passwordVal: string, turnstileTokenVal?: string) => {
    loginError.value = '';
    if (!usernameVal || !passwordVal) {
      loginError.value = 'Username dan password wajib diisi.';
      return false;
    }

    loginLoading.value = true;
    try {
      const res = await adminClient.post('/api/v1/auth/login', {
        username: usernameVal.trim(),
        password: passwordVal,
        turnstileToken: turnstileTokenVal || '',
      });

      if (res.data?.success) {
        isLoggedIn.value = true;
        populateCurrentUser(res.data, usernameVal);
        localStorage.setItem('xfive_admin_logged', 'true');
        localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
        lastThrottleUpdate = Date.now();
        warningShownForCycle = false;
        if (res.data?.token) {
          localStorage.setItem('xfive_admin_token', res.data.token);
        }
        return true;
      } else {
        loginError.value = res.data?.message || 'Login gagal. Periksa username dan password.';
        return false;
      }
    } catch (err: any) {
      if (err.response?.data?.message) {
        loginError.value = err.response.data.message;
      } else if (err.code === 'ERR_NETWORK' || !err.response) {
        loginError.value = 'Gagal terhubung ke server backend API. Pastikan server backend sedang aktif.';
      } else {
        loginError.value = 'Gagal login. Username atau password salah.';
      }
      return false;
    } finally {
      loginLoading.value = false;
    }
  };

  const logoutLocal = () => {
    isLoggedIn.value = false;
    populateCurrentUser(null);
    warningShownForCycle = false;
    localStorage.removeItem('xfive_admin_logged');
    localStorage.removeItem('xfive_admin_token');
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    document.cookie = 'admin_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = 'nf_jwt=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
  };

  const logout = async (reason?: string | unknown) => {
    stopIdleWatcher();
    try {
      await adminClient.post('/api/v1/auth/logout');
    } catch {}
    logoutLocal();
    if (typeof reason === 'string' && reason.trim()) {
      loginError.value = reason;
    }
  };

  const evaluateIdleStatus = async () => {
    if (!isLoggedIn.value || typeof window === 'undefined') return;
    const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
    const last = raw ? Number(raw) : Date.now();
    const elapsed = Date.now() - (Number.isFinite(last) && last > 0 ? last : Date.now());

    if (elapsed >= ADMIN_IDLE_TIMEOUT_MS) {
      const toast = useToast();
      toast.warning(
        'Sesi Anda diakhiri otomatis karena tidak ada aktivitas (AFK 30 menit).',
        'Sesi Berakhir'
      );
      await logout('Sesi admin berakhir otomatis karena tidak ada aktivitas (AFK 30 menit). Silakan login kembali.');
      return;
    }

    if (elapsed >= ADMIN_IDLE_TIMEOUT_MS - ADMIN_IDLE_WARNING_MS && !warningShownForCycle) {
      warningShownForCycle = true;
      const toast = useToast();
      toast.warning(
        'Tidak ada aktivitas terdeteksi. Admin Panel akan logout otomatis dalam 1 menit.',
        'Peringatan AFK'
      );
    }
  };

  const handleVisibilityOrFocus = () => {
    if (document.visibilityState === 'visible' || document.hasFocus()) {
      evaluateIdleStatus();
    }
  };

  const handleStorageSync = (e: StorageEvent) => {
    if (e.key === 'xfive_admin_logged' && !e.newValue && isLoggedIn.value) {
      stopIdleWatcher();
      logoutLocal();
    }
  };

  const handleUnauthorizedEvent = () => {
    if (isLoggedIn.value) {
      const toast = useToast();
      toast.warning('Sesi login admin telah kedaluwarsa. Silakan login kembali.', 'Sesi Kedaluwarsa');
      stopIdleWatcher();
      logoutLocal();
      loginError.value = 'Sesi login admin telah kedaluwarsa. Silakan login kembali.';
    }
  };

  const startIdleWatcher = () => {
    if (typeof window === 'undefined' || idleWatcherActive) return;
    idleWatcherActive = true;
    warningShownForCycle = false;
    if (!localStorage.getItem(LAST_ACTIVITY_KEY)) {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    }

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((ev) => window.addEventListener(ev, recordAdminActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageSync);
    window.addEventListener('xfive:admin-unauthorized', handleUnauthorizedEvent);

    idleIntervalId = setInterval(evaluateIdleStatus, IDLE_CHECK_INTERVAL_MS);
  };

  const stopIdleWatcher = () => {
    if (typeof window === 'undefined' || !idleWatcherActive) return;
    idleWatcherActive = false;
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((ev) => window.removeEventListener(ev, recordAdminActivity));
    document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    window.removeEventListener('focus', handleVisibilityOrFocus);
    window.removeEventListener('storage', handleStorageSync);
    window.removeEventListener('xfive:admin-unauthorized', handleUnauthorizedEvent);

    if (idleIntervalId) {
      clearInterval(idleIntervalId);
      idleIntervalId = null;
    }
  };

  return {
    isLoggedIn,
    isCheckingAuth,
    loginLoading,
    loginError,
    currentUser,
    allowedTabs,
    isSuperAdmin,
    isLeadershipOrSuperadmin,
    canAccessRegistrations,
    canAccessStaff,
    checkSession,
    login,
    logout,
    startIdleWatcher,
    stopIdleWatcher
  };
}
