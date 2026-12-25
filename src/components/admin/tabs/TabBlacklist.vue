<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue';
import {
  UserX,
  Plus,
  RefreshCw,
  Trash2,
  AlertTriangle,
  Users,
  ShieldBan,
  Clock
} from 'lucide-vue-next';
import SearchableSelect from '../../SearchableSelect.vue';
import { type BlacklistRecord } from '../../../composables/admin/useAdminBlacklist';
import { useAdminAuth } from '../../../composables/admin/useAdminAuth';
import { getTesterDisplayName, normalizeTesterToCode } from '../../../data/testers';
import { computeBanCountdown, type BanCountdownState } from '../../../utils/admin/blacklistTimer';

const props = defineProps<{
  blacklistList: BlacklistRecord[];
  loadingBlacklist: boolean;
  members: any[];
}>();

const emit = defineEmits<{
  (e: 'saveBlacklist', payload: any): Promise<boolean>;
  (e: 'deleteBlacklist', id: number): Promise<boolean>;
  (e: 'refreshBlacklist'): void;
}>();

const { currentUser } = useAdminAuth();

const nowTick = ref(Date.now());
let countdownInterval: ReturnType<typeof setInterval> | null = null;
const triggeredExpiredIds = new Set<number>();

const getCountdown = (item: BlacklistRecord): BanCountdownState => {
  return computeBanCountdown(item, nowTick.value);
};

onMounted(() => {
  countdownInterval = setInterval(() => {
    const currentNow = Date.now();
    nowTick.value = currentNow;

    let shouldRefresh = false;
    for (const item of props.blacklistList || []) {
      if (item.is_blacklist === 'Y') continue;
      if (triggeredExpiredIds.has(item.id)) continue;
      const cd = computeBanCountdown(item, currentNow);
      if (cd.isExpired) {
        triggeredExpiredIds.add(item.id);
        shouldRefresh = true;
      }
    }
    if (shouldRefresh) {
      emit('refreshBlacklist');
    }
  }, 1000);
});

onUnmounted(() => {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
});

const addBlacklistModalOpen = ref(false);
const isSavingBlacklist = ref(false);
const blacklistFormError = ref('');
const selectedMemberForBlacklist = ref('');

const blacklistCategories = [
  { id: 'Out Community', name: 'Out Community (Keluar Baik-Baik / Mundur)' },
  { id: 'Out Club', name: 'Out Club (Keluar Club / Sementara)' },
  { id: 'Toxic / Perilaku Buruk', name: 'Toxic / Perilaku Buruk' },
  { id: 'Drama / Keributan', name: 'Drama / Keributan Antar Anggota' },
  { id: 'Pelanggaran Regulasi Komunitas', name: 'Pelanggaran Regulasi Komunitas' },
  { id: 'Problem Matik / Internal', name: 'Problem Matik / Internal' },
  { id: 'Fake Photo / Identitas Palsu', name: 'Fake Photo / Identitas Palsu' },
  { id: 'Penipuan / Fraud Micash', name: 'Penipuan / Fraud Micash' },
  { id: 'Program Ilegal / Cheat', name: 'Program Ilegal / Cheat' },
  { id: 'Others', name: 'Others (Lainnya / Pelanggaran Khusus)' },
];

const blacklistForm = reactive({
  member_code: '',
  nama: '',
  nickname: '',
  kategori: 'Out Community',
  remarks: '',
  pelanggaran: '',
  out_date: new Date().toISOString().split('T')[0],
  is_blacklist: 'N' as 'Y' | 'N',
  duration: 3,
});

const onKategoriChange = (val: string | number) => {
  const k = String(val);
  blacklistForm.kategori = k;
  if (k === 'Out Community' || k === 'Out Club') {
    blacklistForm.is_blacklist = 'N';
    blacklistForm.duration = 3;
  } else if (k === 'Program Ilegal / Cheat' || k === 'Penipuan / Fraud Micash') {
    blacklistForm.is_blacklist = 'Y';
  }
};

const onSelectMemberForBlacklist = (val: string | number) => {
  const code = String(val);
  const found = (props.members || []).find((m) => m && (m.member_code === code || m.nickname === code));
  if (found) {
    blacklistForm.member_code = found.member_code || '';
    blacklistForm.nickname = found.nickname || '';
    blacklistForm.nama = found.name || found.nama || '';
  }
};

const canManageMember = (m: any): boolean => {
  if (!m) return false;
  const role = (currentUser?.role || '').toLowerCase();
  if (role === 'superadmin' || role === 'owner' || role === 'admin') return true;
  if (role === 'leader' || role === 'vice_leader') {
    return (m.category || '').toLowerCase() !== 'owner';
  }
  if (role === 'staff_tester') {
    const isNormalMember = (m.category || 'member').toLowerCase() === 'member';
    if (!isNormalMember) return false;
    if (!currentUser?.tester_name || !m.tester) return false;
    const memberTesterCode = normalizeTesterToCode(m.tester);
    const myTesterCode = normalizeTesterToCode(currentUser.tester_name);
    return Boolean(
      (memberTesterCode && myTesterCode && memberTesterCode.toUpperCase() === myTesterCode.toUpperCase()) ||
      (m.tester && m.tester.toLowerCase() === currentUser.tester_name.toLowerCase())
    );
  }
  return false;
};

const canManageBlacklistItem = (item: BlacklistRecord): boolean => {
  if (!item) return false;
  const role = (currentUser?.role || '').toLowerCase();
  if (role === 'superadmin' || role === 'owner' || role === 'admin') return true;
  if (role === 'leader' || role === 'vice_leader') return true;
  if (role === 'staff_tester') {
    if (!item.member_code) return false;
    const targetMember = (props.members || []).find((m) => m && m.member_code === item.member_code);
    if (!targetMember) return false;
    return canManageMember(targetMember);
  }
  return false;
};

const memberOptions = computed(() => {
  return (props.members || [])
    .filter((m) => Boolean(m) && canManageMember(m))
    .map((m) => ({
      id: m.member_code || m.nickname || '',
      name: `${m.nickname || 'Unknown'} — ${m.name || m.nama || ''} (${m.member_code || 'Tanpa Kode'})${m.tester ? ' [OT: ' + getTesterDisplayName(m.tester) + ']' : ''}`,
      member: m,
    }));
});

const openAddBlacklistModal = () => {
  blacklistForm.member_code = '';
  blacklistForm.nama = '';
  blacklistForm.nickname = '';
  blacklistForm.kategori = 'Out Community';
  blacklistForm.remarks = '';
  blacklistForm.pelanggaran = '';
  blacklistForm.out_date = new Date().toISOString().split('T')[0];
  blacklistForm.is_blacklist = 'N';
  blacklistForm.duration = 3;
  selectedMemberForBlacklist.value = '';
  blacklistFormError.value = '';
  addBlacklistModalOpen.value = true;
};

const handleSaveBlacklist = async () => {
  blacklistFormError.value = '';
  if (!blacklistForm.nickname.trim()) {
    blacklistFormError.value = 'Nickname member wajib diisi atau dipilih dari daftar.';
    return;
  }

  const isOthersOrPermanent = blacklistForm.kategori === 'Others' || blacklistForm.is_blacklist === 'Y';
  if (isOthersOrPermanent && !blacklistForm.remarks.trim() && !blacklistForm.pelanggaran.trim()) {
    blacklistFormError.value = 'Keterangan alasan (remarks) wajib diisi untuk kategori Others atau sanksi Permanent.';
    return;
  }

  isSavingBlacklist.value = true;
  try {
    const payload = {
      member_code: blacklistForm.member_code || null,
      nama: blacklistForm.nama || '-',
      nickname: blacklistForm.nickname.trim(),
      kategori: blacklistForm.kategori,
      remarks: blacklistForm.remarks.trim() || null,
      pelanggaran: blacklistForm.remarks.trim() || blacklistForm.kategori,
      out_date: blacklistForm.out_date,
      is_blacklist: blacklistForm.is_blacklist,
      duration: blacklistForm.is_blacklist === 'Y' ? null : Number(blacklistForm.duration) || 3,
    };

    const success = await emit('saveBlacklist', payload);
    if (success !== false) {
      addBlacklistModalOpen.value = false;
    }
  } catch (err: any) {
    blacklistFormError.value = err.message || 'Gagal menyimpan status blacklist.';
  } finally {
    isSavingBlacklist.value = false;
  }
};

const deleteBlacklistModalOpen = ref(false);
const blacklistToDelete = ref<BlacklistRecord | null>(null);
const isDeletingBlacklist = ref(false);

const promptDeleteBlacklist = (item: BlacklistRecord) => {
  blacklistToDelete.value = item;
  deleteBlacklistModalOpen.value = true;
};

const confirmDeleteBlacklist = async () => {
  if (!blacklistToDelete.value) return;
  isDeletingBlacklist.value = true;
  try {
    const success = await emit('deleteBlacklist', blacklistToDelete.value.id);
    if (success !== false) {
      deleteBlacklistModalOpen.value = false;
      blacklistToDelete.value = null;
    }
  } finally {
    isDeletingBlacklist.value = false;
  }
};
</script>

<template>
  <div class="space-y-4">
    <!-- Top Bar -->
    <div class="gh-card p-3.5 sm:p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
      <div>
        <h3 class="text-sm font-semibold text-[#e6edf3] flex items-center gap-2">
          <UserX class="w-4 h-4 text-[#f85149]" /> Rekor Sanksi Blacklist &amp; Outlist
        </h3>
        <p class="text-xs text-[#8b949e] mt-0.5 tabular-nums">
          Total {{ blacklistList.length }} entri terdaftar di tabel <code>blacklist_out</code>.
        </p>
      </div>

      <button
        type="button"
        @click="openAddBlacklistModal"
        class="w-full sm:w-auto h-8 px-3.5 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
      >
        <Plus class="w-3.5 h-3.5" />
        <span>Tambah Sanksi / Out</span>
      </button>
    </div>

    <!-- Blacklist Container -->
    <div class="gh-box overflow-hidden">
      <!-- Desktop / Tablet Table -->
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full text-left text-[13px] border-collapse">
          <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d] text-xs font-semibold">
            <tr>
              <th class="py-2.5 px-3.5 whitespace-nowrap">Nickname / Nama</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Member Code</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Jenis Sanksi</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Timer / Durasi</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Tanggal Keluar</th>
              <th class="py-2.5 px-3">Pelanggaran / Alasan</th>
              <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#21262d]">
            <tr v-if="loadingBlacklist">
              <td colspan="7" class="text-center py-12 text-[#8b949e] text-xs">
                <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
                Memuat database blacklist_out...
              </td>
            </tr>
            <tr v-else-if="blacklistList.length === 0">
              <td colspan="7" class="text-center py-12 text-[#8b949e] text-xs">
                Belum ada data blacklist atau outlist.
              </td>
            </tr>
            <tr
              v-for="item in blacklistList"
              :key="item.id"
              class="hover:bg-[#161b22]/70 transition-colors"
            >
              <td class="py-2.5 px-3.5 whitespace-nowrap">
                <div class="font-semibold text-[#e6edf3]">{{ item.nickname }}</div>
                <div class="text-xs text-[#8b949e]">{{ item.nama || '-' }}</div>
              </td>

              <td class="py-2.5 px-3 whitespace-nowrap">
                <span v-if="item.member_code" class="px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#ff7b72] font-mono text-xs whitespace-nowrap">
                  {{ item.member_code }}
                </span>
                <span v-else class="text-[#6e7681] text-xs">-</span>
              </td>

              <td class="py-2.5 px-3 whitespace-nowrap">
                <span
                  v-if="item.is_blacklist === 'Y'"
                  class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f85149]/10 border border-[#f85149]/30 text-[#ff7b72] whitespace-nowrap"
                >
                  Blacklist Permanen
                </span>
                <span
                  v-else
                  class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#d29922]/10 border border-[#d29922]/30 text-[#e3b341] whitespace-nowrap"
                >
                  Outlist Sementara
                </span>
              </td>

              <td class="py-2.5 px-3 whitespace-nowrap">
                <!-- Permanent Ban Badge -->
                <div v-if="getCountdown(item).isPermanent" class="inline-flex flex-col items-start gap-1">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#f85149]/15 border border-[#f85149]/40 text-[#ff7b72]">
                    <ShieldBan class="w-3.5 h-3.5 shrink-0" />
                    <span>PERMANEN</span>
                  </span>
                  <span class="text-[10px] text-[#8b949e]">Akun member dihapus</span>
                </div>

                <!-- Expired Processing -->
                <div v-else-if="getCountdown(item).isExpired" class="inline-flex flex-col items-start gap-1">
                  <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#f85149]/15 border border-[#f85149]/40 text-[#ff7b72] animate-pulse">
                    <RefreshCw class="w-3 h-3 animate-spin" />
                    <span>Menghapus otomatis...</span>
                  </span>
                  <span class="text-[10px] text-[#8b949e]">Timer selesai</span>
                </div>

                <!-- Live Countdown Tiles -->
                <div v-else class="w-[188px] space-y-1.5">
                  <div class="flex items-center gap-1">
                    <div
                      class="flex flex-col items-center justify-center rounded-md border px-1.5 py-1 min-w-[36px] bg-[#0d1117]"
                      :class="getCountdown(item).isUrgent ? 'border-[#f85149]/50 text-[#ff7b72]' : 'border-[#30363d] text-[#e6edf3]'"
                    >
                      <span class="font-mono text-xs font-bold leading-none tabular-nums">{{ getCountdown(item).days }}</span>
                      <span class="text-[8px] font-mono text-[#8b949e] mt-0.5 leading-none">HR</span>
                    </div>
                    <span class="text-[11px] font-mono text-[#6e7681]">:</span>
                    <div
                      class="flex flex-col items-center justify-center rounded-md border px-1.5 py-1 min-w-[32px] bg-[#0d1117]"
                      :class="getCountdown(item).isUrgent ? 'border-[#f85149]/50 text-[#ff7b72]' : 'border-[#30363d] text-[#79c0ff]'"
                    >
                      <span class="font-mono text-xs font-bold leading-none tabular-nums">{{ getCountdown(item).hours }}</span>
                      <span class="text-[8px] font-mono text-[#8b949e] mt-0.5 leading-none">JM</span>
                    </div>
                    <span class="text-[11px] font-mono text-[#6e7681]">:</span>
                    <div
                      class="flex flex-col items-center justify-center rounded-md border px-1.5 py-1 min-w-[32px] bg-[#0d1117]"
                      :class="getCountdown(item).isUrgent ? 'border-[#f85149]/50 text-[#ff7b72]' : 'border-[#30363d] text-[#e3b341]'"
                    >
                      <span class="font-mono text-xs font-bold leading-none tabular-nums">{{ getCountdown(item).minutes }}</span>
                      <span class="text-[8px] font-mono text-[#8b949e] mt-0.5 leading-none">MN</span>
                    </div>
                    <span class="text-[11px] font-mono text-[#6e7681]">:</span>
                    <div
                      class="flex flex-col items-center justify-center rounded-md border px-1.5 py-1 min-w-[32px] bg-[#0d1117]"
                      :class="getCountdown(item).isUrgent ? 'border-[#f85149]/60 text-[#ff7b72] animate-pulse' : 'border-[#d29922]/40 text-[#e3b341]'"
                    >
                      <span class="font-mono text-xs font-bold leading-none tabular-nums">{{ getCountdown(item).seconds }}</span>
                      <span class="text-[8px] font-mono text-[#8b949e] mt-0.5 leading-none">DT</span>
                    </div>
                  </div>

                  <div class="w-full h-1.5 rounded-full bg-[#21262d] overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-700"
                      :class="getCountdown(item).isUrgent ? 'bg-gradient-to-r from-[#f85149] to-[#ff7b72]' : 'bg-gradient-to-r from-[#58a6ff] to-[#d29922]'"
                      :style="{ width: `${getCountdown(item).progressPct}%` }"
                    />
                  </div>

                  <div class="flex items-center justify-between text-[10px] font-mono text-[#8b949e]">
                    <span>{{ item.duration }}</span>
                    <span class="inline-flex items-center gap-1" :class="getCountdown(item).isUrgent ? 'text-[#ff7b72]' : ''">
                      <Clock class="w-2.5 h-2.5" />
                      <span>{{ getCountdown(item).expiresLabel }}</span>
                    </span>
                  </div>
                </div>
              </td>

              <td class="py-2.5 px-3 text-[#8b949e] font-mono text-xs whitespace-nowrap">
                {{ item.outDate || '-' }}
              </td>

              <td class="py-2.5 px-3 text-[#8b949e] max-w-xs leading-relaxed">
                <div class="font-medium text-[#e6edf3] text-xs">{{ item.kategori || 'Out Community' }}</div>
                <div class="text-xs text-[#8b949e] mt-0.5">{{ item.remarks || item.pelanggaran }}</div>
              </td>

              <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                <button
                  type="button"
                  @click="canManageBlacklistItem(item) ? promptDeleteBlacklist(item) : null"
                  :disabled="!canManageBlacklistItem(item)"
                  class="gh-btn-danger h-7 px-2.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                  :class="canManageBlacklistItem(item) ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'"
                  :title="canManageBlacklistItem(item) ? 'Hapus status blacklist/outlist ini' : 'Hanya Superadmin / Tester terkait'"
                >
                  <Trash2 class="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile Card List -->
      <div class="md:hidden divide-y divide-[#21262d]">
        <div v-if="loadingBlacklist" class="text-center py-12 text-[#8b949e] text-xs">
          <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
          Memuat database blacklist_out...
        </div>
        <div v-else-if="blacklistList.length === 0" class="text-center py-12 text-[#8b949e] text-xs">
          Belum ada data blacklist atau outlist.
        </div>
        <div
          v-for="item in blacklistList"
          :key="`mob-bl-${item.id}`"
          class="p-3.5 space-y-2.5 bg-[#0d1117]"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-semibold text-sm text-[#e6edf3] truncate">{{ item.nickname }}</div>
              <div class="text-xs text-[#8b949e] truncate">{{ item.nama || '-' }}</div>
            </div>
            <span
              class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border"
              :class="item.is_blacklist === 'Y'
                ? 'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]'
                : 'bg-[#d29922]/10 border-[#d29922]/30 text-[#e3b341]'"
            >
              {{ item.is_blacklist === 'Y' ? 'Blacklist Permanen' : 'Outlist Sementara' }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-2 p-2.5 rounded-md bg-[#161b22] border border-[#30363d] text-xs">
            <div>
              <div class="text-[10px] text-[#8b949e]">Member Code</div>
              <div class="font-mono text-[#ff7b72] truncate">{{ item.member_code || '-' }}</div>
            </div>
            <div>
              <div class="text-[10px] text-[#8b949e]">Tanggal Keluar</div>
              <div class="font-mono text-[#e6edf3] truncate">{{ item.outDate || '-' }}</div>
            </div>
            <div class="col-span-2 pt-1.5 border-t border-[#30363d]/70">
              <div class="text-[10px] text-[#8b949e] mb-1.5">Timer / Sisa Masa Ban</div>
              <div v-if="getCountdown(item).isPermanent" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#f85149]/15 border border-[#f85149]/40 text-[#ff7b72]">
                <ShieldBan class="w-3.5 h-3.5 shrink-0" />
                <span>PERMANEN • Akun member dihapus</span>
              </div>
              <div v-else-if="getCountdown(item).isExpired" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#f85149]/15 border border-[#f85149]/40 text-[#ff7b72] animate-pulse">
                <RefreshCw class="w-3 h-3 animate-spin" />
                <span>Timer selesai • Menghapus otomatis...</span>
              </div>
              <div v-else class="space-y-1.5">
                <div class="grid grid-cols-4 gap-1.5">
                  <div class="rounded-md border border-[#30363d] bg-[#0d1117] py-1 text-center">
                    <div class="font-mono text-sm font-bold leading-none tabular-nums" :class="getCountdown(item).isUrgent ? 'text-[#ff7b72]' : 'text-[#e6edf3]'">{{ getCountdown(item).days }}</div>
                    <div class="text-[8px] font-mono text-[#8b949e] mt-0.5">HARI</div>
                  </div>
                  <div class="rounded-md border border-[#30363d] bg-[#0d1117] py-1 text-center">
                    <div class="font-mono text-sm font-bold leading-none tabular-nums" :class="getCountdown(item).isUrgent ? 'text-[#ff7b72]' : 'text-[#79c0ff]'">{{ getCountdown(item).hours }}</div>
                    <div class="text-[8px] font-mono text-[#8b949e] mt-0.5">JAM</div>
                  </div>
                  <div class="rounded-md border border-[#30363d] bg-[#0d1117] py-1 text-center">
                    <div class="font-mono text-sm font-bold leading-none tabular-nums" :class="getCountdown(item).isUrgent ? 'text-[#ff7b72]' : 'text-[#e3b341]'">{{ getCountdown(item).minutes }}</div>
                    <div class="text-[8px] font-mono text-[#8b949e] mt-0.5">MENIT</div>
                  </div>
                  <div class="rounded-md border bg-[#0d1117] py-1 text-center" :class="getCountdown(item).isUrgent ? 'border-[#f85149]/60 animate-pulse' : 'border-[#d29922]/40'">
                    <div class="font-mono text-sm font-bold leading-none tabular-nums" :class="getCountdown(item).isUrgent ? 'text-[#ff7b72]' : 'text-[#e3b341]'">{{ getCountdown(item).seconds }}</div>
                    <div class="text-[8px] font-mono text-[#8b949e] mt-0.5">DETIK</div>
                  </div>
                </div>
                <div class="w-full h-1.5 rounded-full bg-[#21262d] overflow-hidden">
                  <div
                    class="h-full rounded-full transition-all duration-700"
                    :class="getCountdown(item).isUrgent ? 'bg-gradient-to-r from-[#f85149] to-[#ff7b72]' : 'bg-gradient-to-r from-[#58a6ff] to-[#d29922]'"
                    :style="{ width: `${getCountdown(item).progressPct}%` }"
                  />
                </div>
                <div class="flex items-center justify-between text-[10px] font-mono text-[#8b949e]">
                  <span>{{ item.duration }} ({{ getCountdown(item).progressPct }}%)</span>
                  <span>Selesai: {{ getCountdown(item).expiresLabel }}</span>
                </div>
              </div>
            </div>
            <div class="col-span-2">
              <div class="text-[10px] text-[#8b949e]">{{ item.kategori || 'Out Community' }}</div>
              <div class="text-xs text-[#e6edf3] mt-0.5">{{ item.remarks || item.pelanggaran }}</div>
            </div>
          </div>

          <div class="flex justify-end">
            <button
              type="button"
              @click="canManageBlacklistItem(item) ? promptDeleteBlacklist(item) : null"
              :disabled="!canManageBlacklistItem(item)"
              class="gh-btn-danger h-8 px-3 text-xs inline-flex items-center gap-1.5"
              :class="canManageBlacklistItem(item) ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'"
            >
              <Trash2 class="w-3 h-3" />
              <span>Cabut / Hapus</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL: ADD BLACKLIST -->
    <Teleport to="body">
      <div
        v-if="addBlacklistModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
        <div class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-lg shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117] shrink-0">
            <div class="flex items-center gap-2 text-[#e6edf3] font-semibold text-sm">
              <UserX class="w-4 h-4 text-[#f85149]" />
              <span>Tambah Sanksi / Outlist</span>
            </div>
            <button type="button" @click="addBlacklistModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">✕</button>
          </div>

          <form @submit.prevent="handleSaveBlacklist" class="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117]">
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1.5">
                Pilih Member Dari Database
              </label>
              <SearchableSelect
                v-model="selectedMemberForBlacklist"
                :options="memberOptions"
                label="Pilih Member"
                placeholder="-- Cari Nickname / Nama / Member Code --"
                :icon="Users"
                @change="onSelectMemberForBlacklist"
              />
              <p class="text-[11px] text-[#8b949e] mt-1">Memilih member akan mengisi otomatis Member Code, Nama, dan Nickname.</p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-md bg-[#161b22] border border-[#30363d]">
              <div>
                <span class="text-[11px] text-[#8b949e]">Member Code</span>
                <input
                  v-model="blacklistForm.member_code"
                  type="text"
                  placeholder="X5-MEMBER-..."
                  class="gh-input w-full h-8 mt-1 px-2.5 text-[#58a6ff] font-mono text-xs"
                />
              </div>
              <div>
                <span class="text-[11px] text-[#8b949e]">Nickname *</span>
                <input
                  v-model="blacklistForm.nickname"
                  type="text"
                  required
                  placeholder="Nickname"
                  class="gh-input w-full h-8 mt-1 px-2.5 text-xs"
                />
              </div>
              <div class="col-span-1 sm:col-span-2">
                <span class="text-[11px] text-[#8b949e]">Nama Lengkap</span>
                <input
                  v-model="blacklistForm.nama"
                  type="text"
                  placeholder="Nama Lengkap Member"
                  class="gh-input w-full h-8 mt-1 px-2.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Kategori / Alasan Sanksi
              </label>
              <select
                v-model="blacklistForm.kategori"
                @change="onKategoriChange(blacklistForm.kategori)"
                class="gh-input w-full h-9 px-3 text-xs"
              >
                <option v-for="cat in blacklistCategories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </option>
              </select>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">
                  Tipe Sanksi
                </label>
                <select
                  v-model="blacklistForm.is_blacklist"
                  class="gh-input w-full h-9 px-3 text-xs"
                >
                  <option value="N">Outlist Sementara (Durasi Bulan)</option>
                  <option value="Y">Blacklist Permanen</option>
                </select>
              </div>
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">
                  Tanggal Keluar
                </label>
                <input
                  v-model="blacklistForm.out_date"
                  type="date"
                  class="gh-input w-full h-9 px-3 text-xs [color-scheme:dark]"
                />
              </div>
            </div>

            <div v-if="blacklistForm.is_blacklist === 'N'">
              <label class="block font-medium text-[#e6edf3] mb-1">
                Durasi Sanksi (Bulan)
              </label>
              <div class="flex items-center gap-2">
                <input
                  v-model.number="blacklistForm.duration"
                  type="number"
                  min="1"
                  max="60"
                  class="gh-input w-24 h-9 px-2.5 text-center font-semibold text-xs"
                />
                <span class="text-xs text-[#8b949e]">Bulan (Default 3 bulan untuk Out Community)</span>
              </div>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Keterangan Alasan (Remarks)
              </label>
              <textarea
                v-model="blacklistForm.remarks"
                rows="3"
                placeholder="Tuliskan alasan rinci, bukti nomor rekening jika penipuan, atau keterangan keluar..."
                class="gh-input w-full p-2.5 text-xs"
              ></textarea>
            </div>

            <div
              class="p-3 rounded-md border text-[11px] flex items-start gap-2 leading-relaxed"
              :class="blacklistForm.is_blacklist === 'Y'
                ? 'bg-[#f85149]/10 border-[#f85149]/40 text-[#ff7b72]'
                : 'bg-[#d29922]/10 border-[#d29922]/40 text-[#e3b341]'"
            >
              <AlertTriangle class="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span v-if="blacklistForm.is_blacklist === 'Y'">
                <strong>Blacklist Permanen:</strong> Data pangkal akun di tabel <code>members</code> akan <strong>langsung dihapus</strong> saat disimpan. Catatan tetap tersimpan permanen di daftar Blacklist.
              </span>
              <span v-else>
                <strong>Outlist / Ban Sementara ({{ blacklistForm.duration }} Bulan):</strong> Timer berjalan real-time. Begitu timer habis, akun di tabel <code>members</code> dan baris di <code>blacklist_out</code> akan <strong>otomatis dihapus</strong>.
              </span>
            </div>

            <div v-if="blacklistFormError" class="p-3 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs flex items-center gap-2">
              <AlertTriangle class="w-4 h-4 shrink-0" />
              <span>{{ blacklistFormError }}</span>
            </div>

            <div class="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-3 border-t border-[#30363d]">
              <button
                type="button"
                @click="addBlacklistModalOpen = false"
                class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isSavingBlacklist"
                class="w-full sm:w-auto h-8 px-4 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw v-if="isSavingBlacklist" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSavingBlacklist ? 'Menyimpan...' : 'Simpan Data Sanksi' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- MODAL: DELETE BLACKLIST -->
    <Teleport to="body">
      <div
        v-if="deleteBlacklistModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      >
        <div class="rounded-md border border-[#30363d] bg-[#161b22] p-5 w-full max-w-md shadow-2xl">
          <div class="flex items-center gap-3 mb-3">
            <div class="w-9 h-9 rounded-md bg-[#f85149]/10 border border-[#f85149]/30 flex items-center justify-center text-[#f85149]">
              <Trash2 class="w-4 h-4" />
            </div>
            <div>
              <h4 class="font-semibold text-sm text-[#e6edf3]">Hapus Status Sanksi</h4>
              <p class="text-xs text-[#8b949e]">Tindakan ini akan mencabut status blacklist/outlist.</p>
            </div>
          </div>

          <div class="p-3 rounded-md bg-[#0d1117] border border-[#30363d] space-y-1 mb-4 text-xs">
            <div class="text-[#e6edf3] font-semibold">{{ blacklistToDelete?.nickname }}</div>
            <div class="text-[#8b949e]">Nama: {{ blacklistToDelete?.nama }}</div>
            <div class="text-[#8b949e]">Alasan: {{ blacklistToDelete?.remarks || blacklistToDelete?.pelanggaran }}</div>
          </div>

          <div class="flex flex-col-reverse sm:flex-row items-center justify-end gap-2">
            <button
              type="button"
              @click="deleteBlacklistModalOpen = false"
              class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              :disabled="isDeletingBlacklist"
              @click="confirmDeleteBlacklist"
              class="w-full sm:w-auto h-8 px-4 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw v-if="isDeletingBlacklist" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isDeletingBlacklist ? 'Menghapus...' : 'Ya, Cabut Sanksi' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
