<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  ShieldCheck,
  FileSpreadsheet,
  RefreshCw,
  Users,
  Clock,
  Camera,
  Shield,
  Search,
  Image as ImageIcon,
  ChevronUp,
  ChevronDown,
  Globe,
  MapPin,
  Hash,
  Phone,
  Mail,
  AtSign,
  Monitor,
  ExternalLink,
  Trash2,
  AlertTriangle,
  X
} from 'lucide-vue-next';
import * as XLSX from 'xlsx';
import { useAdminRegistrations, type RegistrationItem } from '@/composables/admin/useAdminRegistrations';
import { useAdminAuth } from '@/composables/admin/useAdminAuth';
import { useToast } from '@/composables/useToast';
import { getTesterDisplayName } from '@/data/testers';

const toast = useToast();
const { currentUser } = useAdminAuth();
const {
  registrationsList,
  loadingRegistrations,
  fetchRegistrationsAdmin,
  deleteRegistration
} = useAdminRegistrations();

const registrationSearch = ref('');
const registrationVpnFilter = ref<'all' | 'clean' | 'vpn'>('all');
const expandedRegistrationId = ref<number | null>(null);
const selectedRegistrationFaceModal = ref<string | null>(null);
const registrationToDelete = ref<RegistrationItem | null>(null);
const deleteRegistrationModalOpen = ref(false);
const isDeletingRegistration = ref(false);

onMounted(() => {
  if (registrationsList.value.length === 0) {
    fetchRegistrationsAdmin();
  }
});

const toggleExpandRegistration = (id: number) => {
  expandedRegistrationId.value = expandedRegistrationId.value === id ? null : id;
};

const getRegistrationFaceUrl = (reg: RegistrationItem) => {
  if (reg.face_image_path) return reg.face_image_path;
  const key = reg.face_image_key || reg.face_image_id;
  if (key) return `/.netlify/functions/serve-biometric?id=${encodeURIComponent(key)}`;
  return null;
};

const formatRegDate = (dateStr: string | null | undefined) => {
  if (!dateStr) return '-';
  try {
    return new Date(dateStr).toLocaleDateString('id-ID', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

const formatRegTime = (dateStr: string | null | undefined) => {
  if (!dateStr) return '-';
  try {
    return new Date(dateStr).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '-';
  }
};

const filteredRegistrations = computed(() => {
  let list = registrationsList.value;
  if (registrationVpnFilter.value === 'clean') {
    list = list.filter((r) => !r.is_vpn || !r.is_vpn.toLowerCase().includes('terdeteksi'));
  } else if (registrationVpnFilter.value === 'vpn') {
    list = list.filter((r) => r.is_vpn && r.is_vpn.toLowerCase().includes('terdeteksi'));
  }

  if (!registrationSearch.value.trim()) return list;
  const q = registrationSearch.value.toLowerCase().trim();
  const has = (val: string | null | undefined) => Boolean(val && val.toLowerCase().includes(q));

  return list.filter(
    (r) =>
      has(r.nama_panggilan) ||
      has(r.nickname_ayodance) ||
      has(r.member_code) ||
      has(r.nomor_wa) ||
      has(r.email) ||
      has(r.username_sosmed) ||
      has(r.tester) ||
      has(r.domisili) ||
      has(r.user_ip) ||
      has(r.user_location) ||
      has(r.gps_address) ||
      has(r.ip_location) ||
      has(r.isp_org)
  );
});

const todayRegistrationsCount = computed(() => {
  const today = new Date().toDateString();
  return registrationsList.value.filter((r) => r.created_at && new Date(r.created_at).toDateString() === today).length;
});

const vpnRegistrationsCount = computed(() => {
  return registrationsList.value.filter((r) => r.is_vpn && r.is_vpn.toLowerCase().includes('terdeteksi')).length;
});

const faceRegistrationsCount = computed(() => {
  return registrationsList.value.filter((r) => Boolean(r.face_image_path || r.face_image_key || r.face_image_id)).length;
});

const exportRegistrationsToExcel = () => {
  if (filteredRegistrations.value.length === 0) {
    toast.error('Tidak ada data registrasi untuk diexport.');
    return;
  }
  const data = filteredRegistrations.value.map((r, i) => ({
    No: i + 1,
    ID: r.id,
    'Nama Panggilan': r.nama_panggilan,
    'Nickname Ayodance': r.nickname_ayodance,
    'Kode Member': r.member_code || '-',
    'Nomor WhatsApp': r.nomor_wa || '-',
    Email: r.email || '-',
    'Status Email': r.email_status || '-',
    'Username Sosmed': r.username_sosmed ? '@' + r.username_sosmed : '-',
    'Tanggal Lahir': r.tanggal_lahir || '-',
    Domisili: r.domisili || '-',
    Divisi: r.divisi_community || '-',
    Tester: r.tester || '-',
    'IP Address': r.user_ip || '-',
    'ISP / Provider': r.isp_org || '-',
    'Lokasi Utama': r.user_location || '-',
    'Lokasi (GeoIP)': r.ip_location || r.user_location || '-',
    'Lokasi GPS': r.gps_address || '-',
    'Koordinat GPS': r.gps_latitude != null && r.gps_longitude != null ? `${r.gps_latitude}, ${r.gps_longitude}` : '-',
    'Akurasi GPS (m)': r.gps_accuracy ?? '-',
    'Status Izin GPS': r.gps_status || '-',
    'VPN / Proxy': r.is_vpn || '-',
    'Alasan Deteksi VPN': r.vpn_risk_reason || '-',
    'User Agent': r.user_agent || '-',
    Quote: r.quote || '-',
    'Waktu Registrasi': `${formatRegDate(r.created_at)} ${formatRegTime(r.created_at)}`,
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Audit Registrasi');
  XLSX.writeFile(workbook, `XFIVE_Audit_Registrasi_${new Date().toISOString().slice(0, 10)}.xlsx`);
  toast.success('File XLSX berhasil diexport!', 'Export Berhasil');
};

const confirmDeleteRegistration = (item: RegistrationItem) => {
  registrationToDelete.value = item;
  deleteRegistrationModalOpen.value = true;
};

const executeDeleteRegistration = async () => {
  if (!registrationToDelete.value) return;
  isDeletingRegistration.value = true;
  const res = await deleteRegistration(registrationToDelete.value.id);
  if (res.success) {
    toast.success('Data registrasi berhasil dihapus.', 'Berhasil');
    deleteRegistrationModalOpen.value = false;
    registrationToDelete.value = null;
  } else {
    toast.error(res.message || 'Gagal menghapus registrasi.');
  }
  isDeletingRegistration.value = false;
};
</script>

<template>
  <div class="space-y-4">
    <!-- Top Header & Action -->
    <div class="gh-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div class="space-y-0.5">
        <div class="flex items-center gap-2">
          <ShieldCheck class="w-4 h-4 text-[#58a6ff]" />
          <h2 class="text-sm font-semibold text-[#e6edf3]">
            Audit Pendaftaran &amp; Verifikasi Biometrik
          </h2>
        </div>
        <p class="text-xs text-[#8b949e]">
          Audit log pendaftaran online, verifikasi foto wajah biometrik, IP address, dan deteksi VPN/Proxy.
        </p>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          @click="exportRegistrationsToExcel"
          :disabled="registrationsList.length === 0"
          class="gh-btn-primary h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <FileSpreadsheet class="w-3.5 h-3.5" />
          <span>Export XLSX</span>
        </button>
        <button
          type="button"
          @click="fetchRegistrationsAdmin"
          :disabled="loadingRegistrations"
          class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw class="w-3.5 h-3.5 text-[#8b949e]" :class="{ 'animate-spin text-[#58a6ff]': loadingRegistrations }" />
          <span>Refresh</span>
        </button>
      </div>
    </div>

    <!-- Metric Stats Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Total Pendaftar</span>
          <Users class="w-4 h-4 text-[#58a6ff]" />
        </div>
        <div class="text-2xl font-semibold text-[#e6edf3] mt-1.5 tabular-nums">
          {{ registrationsList.length }}
        </div>
        <div class="text-[11px] text-[#8b949e] mt-1">Seluruh arsip registrasi</div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Hari Ini</span>
          <Clock class="w-4 h-4 text-[#d2a8ff]" />
        </div>
        <div class="text-2xl font-semibold text-[#e6edf3] mt-1.5 tabular-nums">
          {{ todayRegistrationsCount }}
        </div>
        <div class="text-[11px] text-[#8b949e] mt-1">Pendaftaran 24 jam ini</div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Foto Biometrik</span>
          <Camera class="w-4 h-4 text-[#3fb950]" />
        </div>
        <div class="text-2xl font-semibold text-[#3fb950] mt-1.5 tabular-nums">
          {{ faceRegistrationsCount }}
        </div>
        <div class="text-[11px] text-[#8b949e] mt-1">Verifikasi scan wajah</div>
      </div>

      <div
        class="gh-card p-4"
        :class="vpnRegistrationsCount > 0 ? '!border-[#f85149]/40' : ''"
      >
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>VPN / Proxy</span>
          <Shield class="w-4 h-4" :class="vpnRegistrationsCount > 0 ? 'text-[#f85149]' : 'text-[#8b949e]'" />
        </div>
        <div
          class="text-2xl font-semibold mt-1.5 tabular-nums"
          :class="vpnRegistrationsCount > 0 ? 'text-[#ff7b72]' : 'text-[#e6edf3]'"
        >
          {{ vpnRegistrationsCount }}
        </div>
        <div class="text-[11px] mt-1" :class="vpnRegistrationsCount > 0 ? 'text-[#ff7b72] font-medium' : 'text-[#8b949e]'">
          {{ vpnRegistrationsCount > 0 ? 'Perlu diaudit teliti' : 'Koneksi bersih terdeteksi' }}
        </div>
      </div>
    </div>

    <!-- Search & Filter Controls -->
    <div class="gh-card p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
      <div class="relative flex-1">
        <Search class="w-4 h-4 text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          v-model="registrationSearch"
          type="text"
          placeholder="Cari nama, nickname, kode member, no WA, email, IP, lokasi, tester..."
          class="gh-input w-full h-8 pl-9 pr-8 text-xs"
        />
        <button
          v-if="registrationSearch"
          type="button"
          @click="registrationSearch = ''"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8b949e] hover:text-[#e6edf3] text-xs cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div class="flex items-center gap-1 bg-[#0d1117] p-0.5 rounded-md border border-[#30363d] shrink-0 overflow-x-auto">
        <button
          type="button"
          @click="registrationVpnFilter = 'all'"
          class="px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          :class="registrationVpnFilter === 'all' ? 'bg-[#21262d] text-[#e6edf3]' : 'text-[#8b949e] hover:text-[#e6edf3]'"
        >
          Semua ({{ registrationsList.length }})
        </button>
        <button
          type="button"
          @click="registrationVpnFilter = 'clean'"
          class="px-2.5 py-1 rounded text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          :class="registrationVpnFilter === 'clean' ? 'bg-[#238636] text-white' : 'text-[#8b949e] hover:text-[#3fb950]'"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
          Clean
        </button>
        <button
          type="button"
          @click="registrationVpnFilter = 'vpn'"
          class="px-2.5 py-1 rounded text-xs font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          :class="registrationVpnFilter === 'vpn' ? 'bg-[#da3633] text-white' : 'text-[#8b949e] hover:text-[#ff7b72]'"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
          VPN ({{ vpnRegistrationsCount }})
        </button>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loadingRegistrations" class="gh-box p-12 text-center">
      <RefreshCw class="w-6 h-6 text-[#58a6ff] animate-spin mx-auto mb-2.5" />
      <p class="text-xs text-[#8b949e]">Memuat data audit registrasi...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredRegistrations.length === 0" class="gh-box p-12 text-center">
      <Users class="w-10 h-10 text-[#6e7681] mx-auto mb-2.5" />
      <p class="text-sm text-[#8b949e]">
        {{ registrationSearch ? 'Tidak ada data registrasi yang sesuai pencarian' : 'Belum ada data registrasi tersimpan' }}
      </p>
    </div>

    <!-- Registrations List -->
    <div v-else class="gh-box divide-y divide-[#21262d] overflow-hidden">
      <div
        v-for="(reg, index) in filteredRegistrations"
        :key="reg.id"
        class="p-3.5 sm:p-4 hover:bg-[#161b22]/50 transition-colors"
      >
        <div class="flex items-center gap-3 cursor-pointer select-none" @click="toggleExpandRegistration(reg.id)">
          <div class="text-[#6e7681] font-mono text-xs w-7 text-center shrink-0 tabular-nums">
            #{{ index + 1 }}
          </div>

          <div class="relative shrink-0">
            <div
              v-if="getRegistrationFaceUrl(reg)"
              @click.stop="selectedRegistrationFaceModal = getRegistrationFaceUrl(reg)"
              class="w-10 h-10 rounded-full border border-[#30363d] hover:border-[#58a6ff] overflow-hidden transition-colors cursor-pointer"
              title="Klik untuk memperbesar foto wajah biometrik"
            >
              <img
                :src="getRegistrationFaceUrl(reg)!"
                :alt="reg.nama_panggilan"
                class="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <div v-else class="w-10 h-10 rounded-full border border-[#30363d] bg-[#161b22] flex items-center justify-center text-[#6e7681]">
              <ImageIcon class="w-4 h-4" />
            </div>
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <h3 class="font-semibold text-[#e6edf3] text-xs sm:text-sm truncate">
                {{ reg.nama_panggilan }}
              </h3>
              <code v-if="reg.member_code || reg.upload_code" class="text-[11px] bg-[#161b22] text-[#58a6ff] border border-[#30363d] px-1.5 py-0.5 rounded">
                {{ reg.member_code || reg.upload_code }}
              </code>
              <span
                v-if="reg.is_vpn"
                class="text-[10px] px-2 py-0.5 rounded-full border font-medium whitespace-nowrap"
                :class="reg.is_vpn.toLowerCase().includes('terdeteksi') ? 'border-[#f85149]/30 text-[#ff7b72] bg-[#f85149]/10' : 'border-[#3fb950]/30 text-[#3fb950] bg-[#238636]/15'"
              >
                {{ reg.is_vpn.toLowerCase().includes('terdeteksi') ? 'VPN Terdeteksi' : 'Clean IP' }}
              </span>
              <span
                v-if="reg.gps_status"
                class="text-[10px] px-2 py-0.5 rounded-full border font-medium whitespace-nowrap"
                :class="reg.gps_status === 'granted' ? 'border-[#2f81f7]/30 text-[#58a6ff] bg-[#2f81f7]/10' : 'border-[#d29922]/30 text-[#e3b341] bg-[#d29922]/10'"
              >
                {{ reg.gps_status === 'granted' ? 'GPS Aktif' : `GPS ${reg.gps_status}` }}
              </span>
              <span
                v-if="reg.email_status"
                class="text-[10px] px-2 py-0.5 rounded-full border whitespace-nowrap"
                :class="reg.email_status === 'sent' ? 'border-[#3fb950]/30 text-[#3fb950] bg-[#238636]/15' : 'border-[#30363d] text-[#8b949e] bg-[#161b22]'"
              >
                Email: {{ reg.email_status }}
              </span>
            </div>
            <div class="flex items-center gap-1.5 mt-0.5 text-xs text-[#8b949e] truncate">
              <span class="text-[#e6edf3] font-medium">{{ reg.nickname_ayodance }}</span>
              <span v-if="reg.divisi_community">• {{ reg.divisi_community }}</span>
              <span v-if="reg.tester" class="text-[#d2a8ff]">• Tester: {{ getTesterDisplayName(reg.tester) }}</span>
            </div>
          </div>

          <div class="hidden lg:flex items-center gap-4 text-xs text-[#8b949e] shrink-0">
            <div v-if="reg.user_ip" class="flex items-center gap-1" :title="'IP Address: ' + reg.user_ip">
              <Globe class="w-3.5 h-3.5 text-[#58a6ff]" />
              <span class="font-mono text-xs">{{ reg.user_ip }}</span>
            </div>
            <div v-if="reg.user_location && reg.user_location !== 'Unknown'" class="flex items-center gap-1" :title="'Lokasi: ' + reg.user_location">
              <MapPin class="w-3.5 h-3.5 text-[#8b949e]" />
              <span class="text-xs max-w-[120px] truncate">{{ reg.user_location }}</span>
            </div>
          </div>

          <div class="flex items-center gap-2.5 shrink-0">
            <div class="text-right hidden sm:block">
              <div class="text-xs text-[#e6edf3] font-mono">{{ formatRegDate(reg.created_at) }}</div>
              <div class="text-[11px] text-[#8b949e] font-mono">{{ formatRegTime(reg.created_at) }}</div>
            </div>
            <button
              type="button"
              class="gh-btn w-7 h-7 flex items-center justify-center cursor-pointer"
              :title="expandedRegistrationId === reg.id ? 'Tutup Rincian' : 'Buka Rincian'"
            >
              <component :is="expandedRegistrationId === reg.id ? ChevronUp : ChevronDown" class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <!-- Expanded Detailed Audit Panel -->
        <div v-if="expandedRegistrationId === reg.id" class="mt-3.5 pt-3.5 border-t border-[#30363d] space-y-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <Hash class="w-3 h-3 text-[#d2a8ff]" />
                <span>Kode Member Resmi</span>
              </div>
              <div class="font-mono font-semibold text-[#58a6ff] text-sm">
                {{ reg.member_code || reg.upload_code || '-' }}
              </div>
              <div v-if="reg.unique_code_edit" class="text-[11px] text-[#8b949e] font-mono">
                Kunci Edit: <span class="text-[#e6edf3]">{{ reg.unique_code_edit }}</span>
              </div>
            </div>

            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <Phone class="w-3 h-3 text-[#3fb950]" />
                <span>Nomor WhatsApp</span>
              </div>
              <div v-if="reg.nomor_wa">
                <a
                  :href="`https://wa.me/${reg.nomor_wa.replace(/[^0-9]/g, '')}`"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="font-medium text-[#3fb950] hover:underline inline-flex items-center gap-1"
                  @click.stop
                >
                  {{ reg.nomor_wa }}
                  <ExternalLink class="w-3 h-3" />
                </a>
              </div>
              <div v-else class="text-[#8b949e]">-</div>
            </div>

            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <Mail class="w-3 h-3 text-[#58a6ff]" />
                <span>Email Pendaftar</span>
              </div>
              <div class="text-[#e6edf3] truncate font-medium">{{ reg.email || '-' }}</div>
              <div class="text-[11px] text-[#8b949e]">Status: {{ reg.email_status || 'pending' }}</div>
            </div>

            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <AtSign class="w-3 h-3 text-[#d2a8ff]" />
                <span>Media Sosial</span>
              </div>
              <div class="text-[#e6edf3] font-medium truncate">
                {{ reg.username_sosmed ? '@' + reg.username_sosmed : (reg.sosial_media_name || '-') }}
              </div>
              <div v-if="reg.social_confirmed" class="text-[11px] text-[#3fb950]">Konfirmasi Follow: YA</div>
            </div>

            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <Clock class="w-3 h-3 text-[#8b949e]" />
                <span>Waktu Registrasi</span>
              </div>
              <div class="text-[#e6edf3] font-mono">{{ formatRegDate(reg.created_at) }} {{ formatRegTime(reg.created_at) }}</div>
            </div>

            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <Globe class="w-3 h-3 text-[#58a6ff]" />
                <span>IP Address &amp; ISP</span>
              </div>
              <div class="font-mono text-[#58a6ff]">{{ reg.user_ip || '-' }}</div>
              <div class="text-[11px] text-[#8b949e] truncate" :title="reg.isp_org || ''">
                {{ reg.isp_org || reg.ip_location || '-' }}
              </div>
            </div>

            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <MapPin class="w-3 h-3 text-[#3fb950]" />
                <span>Lokasi GPS &amp; GeoIP</span>
              </div>
              <div class="text-[#e6edf3]">{{ reg.gps_address || reg.user_location || '-' }}</div>
              <div class="flex items-center gap-2 flex-wrap text-[11px]">
                <a
                  v-if="reg.gps_latitude != null && reg.gps_longitude != null"
                  :href="`https://www.google.com/maps?q=${reg.gps_latitude},${reg.gps_longitude}`"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-[#58a6ff] hover:underline inline-flex items-center gap-1 font-mono"
                  @click.stop
                >
                  <span>Maps ({{ Number(reg.gps_latitude).toFixed(4) }}, {{ Number(reg.gps_longitude).toFixed(4) }})</span>
                  <ExternalLink class="w-3 h-3" />
                </a>
                <span v-if="reg.gps_accuracy != null" class="text-[#8b949e] font-mono">±{{ reg.gps_accuracy }}m</span>
                <span v-else-if="reg.ip_location && reg.gps_address" class="text-[#8b949e]">IP: {{ reg.ip_location }}</span>
                <span v-else-if="reg.gps_status && reg.gps_status !== 'granted'" class="text-[#e3b341]">GPS: {{ reg.gps_status }}</span>
              </div>
            </div>

            <div class="gh-card p-3 space-y-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <Shield class="w-3 h-3 text-[#e3b341]" />
                <span>Deteksi VPN / Proxy</span>
              </div>
              <div
                class="font-medium"
                :class="reg.is_vpn && reg.is_vpn.toLowerCase().includes('terdeteksi') ? 'text-[#ff7b72]' : 'text-[#3fb950]'"
              >
                {{ reg.is_vpn || '-' }}
              </div>
              <div v-if="reg.vpn_risk_reason" class="text-[11px] text-[#8b949e]">
                {{ reg.vpn_risk_reason }}
              </div>
            </div>

            <div class="gh-card p-3 space-y-1 sm:col-span-2 lg:col-span-1">
              <div class="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                <Monitor class="w-3 h-3 text-[#8b949e]" />
                <span>Perangkat / User Agent</span>
              </div>
              <div class="text-[11px] text-[#8b949e] truncate" :title="reg.user_agent || ''">
                {{ reg.user_agent || '-' }}
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div class="gh-card p-3 space-y-1" v-if="reg.tanggal_lahir">
              <div class="text-[11px] text-[#8b949e]">Tanggal Lahir</div>
              <div class="text-[#e6edf3] font-mono">{{ reg.tanggal_lahir }}</div>
            </div>
            <div class="gh-card p-3 space-y-1" v-if="reg.domisili">
              <div class="text-[11px] text-[#8b949e]">Domisili</div>
              <div class="text-[#e6edf3]">{{ reg.domisili }}</div>
            </div>
            <div class="gh-card p-3 space-y-1" v-if="reg.divisi_community">
              <div class="text-[11px] text-[#8b949e]">Divisi Komunitas</div>
              <div class="text-[#e6edf3]">{{ reg.divisi_community }}</div>
            </div>
            <div class="gh-card p-3 space-y-1" v-if="reg.tester">
              <div class="text-[11px] text-[#8b949e]">Staff Tester</div>
              <div class="text-[#d2a8ff]">{{ getTesterDisplayName(reg.tester) }}</div>
            </div>
          </div>

          <div v-if="reg.quote" class="gh-card p-3 italic text-[#8b949e]">
            &ldquo;{{ reg.quote }}&rdquo;
          </div>

          <div class="flex items-center justify-between gap-2.5 pt-2 flex-wrap">
            <div class="flex items-center gap-2 flex-wrap">
              <button
                v-if="getRegistrationFaceUrl(reg)"
                type="button"
                @click.stop="selectedRegistrationFaceModal = getRegistrationFaceUrl(reg)"
                class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera class="w-3.5 h-3.5 text-[#d2a8ff]" />
                <span>Lihat Foto Biometrik</span>
              </button>
              <button
                v-if="reg.avatar_image_path"
                type="button"
                @click.stop="selectedRegistrationFaceModal = reg.avatar_image_path"
                class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon class="w-3.5 h-3.5 text-[#58a6ff]" />
                <span>Lihat Foto Profil</span>
              </button>
            </div>

            <button
              v-if="currentUser.role === 'superadmin' || currentUser.role === 'owner' || currentUser.role === 'admin' || currentUser.role === 'leader'"
              type="button"
              @click.stop="confirmDeleteRegistration(reg)"
              class="gh-btn-danger h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer ml-auto"
            >
              <Trash2 class="w-3.5 h-3.5" />
              <span>Hapus Data</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: Lightbox Biometrik / Avatar -->
    <Teleport to="body">
      <div
        v-if="selectedRegistrationFaceModal"
        class="admin-primer fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 cursor-pointer backdrop-blur-sm"
        @click="selectedRegistrationFaceModal = null"
      >
        <button
          type="button"
          class="gh-btn fixed top-4 right-4 px-3 py-1.5 text-xs cursor-pointer"
          @click="selectedRegistrationFaceModal = null"
        >
          ✕ Tutup
        </button>
        <div class="relative max-w-2xl max-h-[85vh] rounded-md border border-[#30363d] overflow-hidden bg-[#0d1117]" @click.stop>
          <img
            :src="selectedRegistrationFaceModal"
            alt="Foto Biometrik / Profil"
            class="max-w-full max-h-[82vh] object-contain"
          />
        </div>
      </div>
    </Teleport>

    <!-- Modal: Confirm Delete Registrasi -->
    <Teleport to="body">
      <div
        v-if="deleteRegistrationModalOpen && registrationToDelete"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        @click.self="deleteRegistrationModalOpen = false"
      >
        <div class="rounded-md border border-[#30363d] bg-[#161b22] p-5 max-w-md w-full shadow-2xl">
          <div class="flex items-center gap-2.5 text-[#f85149] mb-3">
            <AlertTriangle class="w-5 h-5 shrink-0" />
            <h3 class="font-semibold text-sm text-[#e6edf3]">Hapus Data Registrasi</h3>
          </div>
          <p class="text-xs text-[#8b949e] mb-5 leading-relaxed">
            Apakah Anda yakin ingin menghapus data pendaftaran <strong class="text-[#e6edf3]">{{ registrationToDelete.nickname_ayodance }}</strong> ({{ registrationToDelete.nama_panggilan }})? Data yang dihapus tidak dapat dipulihkan.
          </p>
          <div class="flex flex-col-reverse sm:flex-row justify-end gap-2 text-xs">
            <button
              type="button"
              @click="deleteRegistrationModalOpen = false"
              class="gh-btn h-8 px-4 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              @click="executeDeleteRegistration"
              :disabled="isDeletingRegistration"
              class="h-8 px-4 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Trash2 class="w-3.5 h-3.5" />
              <span>{{ isDeletingRegistration ? 'Menghapus...' : 'Hapus Permanen' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
