<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import {
  Crown,
  UserPlus,
  Users,
  Shield,
  Award,
  Search,
  RefreshCw,
  UserCheck,
  Trash2
} from 'lucide-vue-next';
import SearchableSelect from '../../SearchableSelect.vue';
import { useAdminStaff, type AdminStaffItem } from '../../../composables/admin/useAdminStaff';
import { useToast } from '../../../composables/useToast';
import { useConfirm } from '../../../composables/useConfirm';
import {
  TESTER_ROSTER,
  normalizeTesterToCode,
  getTesterDisplayName
} from '../../../data/testers';

const props = defineProps<{
  members: any[];
}>();

const emit = defineEmits<{
  (e: 'staffChanged'): void;
}>();

const toast = useToast();
const { confirm: confirmModal } = useConfirm();
const { staffList, loadingStaff, fetchStaff, promoteStaff, removeStaff } = useAdminStaff();

const staffSearch = ref('');
const staffModalOpen = ref(false);
const isSubmittingStaff = ref(false);
const staffError = ref('');

const staffForm = reactive({
  member_code: '',
  username: '',
  password: '',
  role: 'staff_tester' as 'superadmin' | 'leader' | 'vice_leader' | 'staff_tester' | 'staff_meet',
  tester_name: 'Ramsky',
  title: 'Staff Tester',
  category: 'dewan staff',
});

onMounted(() => {
  if (staffList.value.length === 0) {
    fetchStaff();
  }
});

const filteredStaffList = computed(() => {
  if (!staffSearch.value.trim()) return staffList.value;
  const q = staffSearch.value.toLowerCase().trim();
  return staffList.value.filter(
    (s) =>
      (s.username && s.username.toLowerCase().includes(q)) ||
      (s.member_nickname && s.member_nickname.toLowerCase().includes(q)) ||
      (s.member_name && s.member_name.toLowerCase().includes(q)) ||
      (s.role && s.role.toLowerCase().includes(q)) ||
      (s.tester_name && s.tester_name.toLowerCase().includes(q))
  );
});

const staffMemberCandidates = computed(() => {
  return props.members.map((m) => ({
    id: m.member_code || String(m.id),
    name: `${m.nickname} — ${m.name} (${m.member_code || 'Tanpa Kode'}) [${m.category || 'Member'}]`,
    member: m,
  }));
});

const testerOptions = computed(() => {
  return TESTER_ROSTER.map((t) => ({
    id: t.code,
    name: `${t.name} (${t.nickname})`,
  }));
});

const openPromoteStaffModal = () => {
  staffError.value = '';
  staffForm.member_code = '';
  staffForm.username = '';
  staffForm.password = '';
  staffForm.role = 'staff_tester';
  staffForm.tester_name = TESTER_ROSTER[0].code;
  staffForm.title = 'Staff Tester';
  staffForm.category = 'dewan staff';
  staffModalOpen.value = true;
};

const onStaffMemberSelect = (val?: string | number) => {
  if (val) {
    staffForm.member_code = String(val);
  }
  const m = props.members.find(
    (item) => item.member_code === staffForm.member_code || String(item.id) === staffForm.member_code
  );
  if (m) {
    if (m.member_code) {
      staffForm.member_code = m.member_code;
    }
    const cleanNick = (m.nickname || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!staffForm.username) {
      staffForm.username = cleanNick || `staff_${m.id}`;
    }
    const testerCode = normalizeTesterToCode(m.member_code) || normalizeTesterToCode(m.nickname);
    if (testerCode && TESTER_ROSTER.some((t) => t.code === testerCode)) {
      staffForm.tester_name = testerCode;
    } else if (m.member_code) {
      staffForm.tester_name = m.member_code;
    }
  }
};

const onStaffRoleChange = () => {
  switch (staffForm.role) {
    case 'superadmin':
      staffForm.title = 'Owner';
      staffForm.category = 'dewan staff';
      staffForm.tester_name = '';
      break;
    case 'leader':
      staffForm.title = 'Leader';
      staffForm.category = 'dewan staff';
      staffForm.tester_name = '';
      break;
    case 'vice_leader':
      staffForm.title = 'Vice Leader';
      staffForm.category = 'dewan staff';
      staffForm.tester_name = '';
      break;
    case 'staff_tester':
      staffForm.title = 'Staff Tester';
      staffForm.category = 'dewan staff';
      if (!staffForm.tester_name) staffForm.tester_name = TESTER_ROSTER[0].code;
      break;
    case 'staff_meet':
      staffForm.title = 'Staff Meetup';
      staffForm.category = 'dewan staff';
      staffForm.tester_name = '';
      break;
  }
};

const submitStaffPromotion = async () => {
  staffError.value = '';
  if (!staffForm.member_code) {
    staffError.value = 'Silakan pilih member yang ingin diangkat.';
    return;
  }
  if (!staffForm.username.trim()) {
    staffError.value = 'Username login admin wajib diisi.';
    return;
  }
  if (staffForm.role === 'staff_tester' && !staffForm.tester_name) {
    staffError.value = 'Staff tester wajib memilih nama tester penguji.';
    return;
  }

  isSubmittingStaff.value = true;
  const res = await promoteStaff({
    member_code: staffForm.member_code,
    username: staffForm.username.trim(),
    password: staffForm.password ? staffForm.password.trim() : undefined,
    role: staffForm.role,
    tester_name: staffForm.role === 'staff_tester' ? staffForm.tester_name : null,
    title: staffForm.title,
    category: staffForm.category,
  });

  if (res.success) {
    staffModalOpen.value = false;
    emit('staffChanged');
    toast.success(res.message || 'Berhasil mengangkat staff!', 'Staff Baru Ditambahkan');
  } else {
    staffError.value = res.message || 'Gagal menyimpan data staff.';
  }
  isSubmittingStaff.value = false;
};

const demoteStaff = async (staff: AdminStaffItem) => {
  if (staff.id === 1 || staff.username === 'admin') {
    toast.warning('Akun Superadmin Utama (ID 1) tidak dapat dicopot atau dihapus!', 'Tindakan Ditolak');
    return;
  }

  const ok = await confirmModal({
    title: 'COPOT JABATAN DEWAN STAFF',
    message: `Apakah Anda yakin ingin mencopot jabatan ${staff.member_nickname || staff.username} dari dewan staff?\nAkun admin akan dihapus dan kategori member akan dikembalikan ke member biasa.`,
    confirmText: 'Ya, Copot Jabatan',
    cancelText: 'Batal',
    type: 'danger',
  });
  if (!ok) return;

  const res = await removeStaff(staff.id);
  if (res.success) {
    emit('staffChanged');
    toast.success('Jabatan staff berhasil dicopot.', 'Staff Dicopot');
  } else {
    toast.error(res.message || 'Gagal mencopot jabatan staff.', 'Gagal');
  }
};
</script>

<template>
  <div class="space-y-4">
    <!-- Top Header -->
    <div class="gh-card p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
      <div>
        <div class="flex items-center gap-2">
          <Crown class="w-4 h-4 text-[#e3b341]" />
          <h3 class="text-sm font-semibold text-[#e6edf3]">
            Manajemen Dewan Staff &amp; Hak Akses Panel
          </h3>
        </div>
        <p class="text-xs text-[#8b949e] mt-1">
          Wewenang Superadmin: Angkat member menjadi staff, tentukan role RBAC, tester roster, dan kredensial login.
        </p>
      </div>

      <button
        type="button"
        @click="openPromoteStaffModal"
        class="gh-btn-primary h-8 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer w-full md:w-auto whitespace-nowrap"
      >
        <UserPlus class="w-3.5 h-3.5" />
        <span>Angkat Member Jadi Staff</span>
      </button>
    </div>

    <!-- Stats Summary -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Total Akun Admin</span>
          <Users class="w-4 h-4 text-[#8b949e]" />
        </div>
        <div class="text-2xl font-semibold text-[#e6edf3] mt-1.5 tabular-nums">{{ staffList.length }}</div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Superadmin</span>
          <Crown class="w-4 h-4 text-[#ff7b72]" />
        </div>
        <div class="text-2xl font-semibold text-[#e6edf3] mt-1.5 tabular-nums">
          {{ staffList.filter((s) => s.role === 'superadmin').length }}
        </div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Leader &amp; Vice</span>
          <Shield class="w-4 h-4 text-[#e3b341]" />
        </div>
        <div class="text-2xl font-semibold text-[#e6edf3] mt-1.5 tabular-nums">
          {{ staffList.filter((s) => s.role === 'leader' || s.role === 'vice_leader').length }}
        </div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Tester &amp; Meet</span>
          <Award class="w-4 h-4 text-[#58a6ff]" />
        </div>
        <div class="text-2xl font-semibold text-[#e6edf3] mt-1.5 tabular-nums">
          {{ staffList.filter((s) => s.role === 'staff_tester' || s.role === 'staff_meet').length }}
        </div>
      </div>
    </div>

    <!-- Staff Table Box -->
    <div class="gh-box overflow-hidden">
      <div class="p-3.5 border-b border-[#30363d] bg-[#161b22] flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5">
        <div class="relative w-full sm:w-72">
          <Search class="w-4 h-4 text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="staffSearch"
            type="text"
            placeholder="Cari admin, nickname, role, tester..."
            class="gh-input w-full h-8 pl-9 pr-3 text-xs"
          />
        </div>

        <div class="text-xs text-[#8b949e] tabular-nums">
          Menampilkan <strong class="text-[#e6edf3]">{{ filteredStaffList.length }}</strong> dari {{ staffList.length }} akun staff
        </div>
      </div>

      <!-- Desktop / Tablet Table -->
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full text-left border-collapse text-[13px]">
          <thead class="border-b border-[#30363d] text-[#8b949e] text-xs font-semibold bg-[#161b22]">
            <tr>
              <th class="py-2.5 px-3.5 whitespace-nowrap">Member Terkait</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Username</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Role Sistem</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Tester Roster</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Jabatan Member</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Dibuat</th>
              <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#21262d]">
            <tr v-if="loadingStaff">
              <td colspan="7" class="text-center py-12 text-[#8b949e] text-xs">
                <RefreshCw class="w-5 h-5 animate-spin mx-auto mb-2 text-[#58a6ff]" />
                Memuat daftar dewan staff...
              </td>
            </tr>
            <tr v-else-if="filteredStaffList.length === 0">
              <td colspan="7" class="text-center py-12 text-[#8b949e] text-xs">
                Tidak ada data staff yang cocok dengan pencarian.
              </td>
            </tr>
            <tr
              v-for="s in filteredStaffList"
              :key="s.id"
              class="hover:bg-[#161b22]/70 transition-colors"
            >
              <td class="py-2.5 px-3.5 whitespace-nowrap">
                <div class="flex items-center gap-2.5">
                  <img
                    :src="s.member_avatar || '/img/default-avatar.png'"
                    class="w-8 h-8 rounded-full object-cover border border-[#30363d] shrink-0"
                  />
                  <div class="min-w-0">
                    <div class="font-semibold text-[#e6edf3] truncate">
                      {{ s.member_nickname || '(Akun Sistem)' }}
                    </div>
                    <div class="text-xs text-[#8b949e] font-mono truncate">
                      {{ s.member_code || s.member_name || '-' }}
                    </div>
                  </div>
                </div>
              </td>

              <td class="py-2.5 px-3 whitespace-nowrap">
                <code class="px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#58a6ff] text-xs">
                  {{ s.username }}
                </code>
              </td>

              <td class="py-2.5 px-3 whitespace-nowrap">
                <span
                  class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border capitalize whitespace-nowrap"
                  :class="{
                    'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]': s.role === 'superadmin',
                    'bg-[#d29922]/10 border-[#d29922]/30 text-[#e3b341]': s.role === 'leader' || s.role === 'vice_leader',
                    'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]': s.role === 'staff_tester',
                    'bg-[#8957e5]/10 border-[#8957e5]/30 text-[#d2a8ff]': s.role === 'staff_meet',
                  }"
                >
                  {{ s.role.replace('_', ' ') }}
                </span>
              </td>

              <td class="py-2.5 px-3 whitespace-nowrap">
                <span
                  v-if="s.tester_name"
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#d2a8ff] text-xs whitespace-nowrap"
                >
                  <UserCheck class="w-3 h-3" />
                  {{ getTesterDisplayName(s.tester_name) }}
                </span>
                <span v-else class="text-[#6e7681] text-xs">-</span>
              </td>

              <td class="py-2.5 px-3 text-xs whitespace-nowrap">
                <div class="text-[#e6edf3]">{{ s.member_title || '-' }}</div>
                <div class="text-[11px] text-[#8b949e]">{{ s.member_category || '-' }}</div>
              </td>

              <td class="py-2.5 px-3 text-[#8b949e] font-mono text-xs whitespace-nowrap">
                {{ s.created_at ? s.created_at.slice(0, 10) : '-' }}
              </td>

              <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                <span
                  v-if="s.id === 1 || s.username === 'admin'"
                  class="inline-flex px-2 py-0.5 rounded-full bg-[#f85149]/10 border border-[#f85149]/30 text-[#ff7b72] text-[11px] font-medium"
                >
                  Root Owner
                </span>
                <button
                  v-else
                  type="button"
                  @click="demoteStaff(s)"
                  class="gh-btn-danger h-7 px-2.5 text-xs inline-flex items-center gap-1 ml-auto cursor-pointer whitespace-nowrap"
                  title="Copot jabatan & hapus akun admin"
                >
                  <Trash2 class="w-3 h-3" />
                  <span>Copot</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile Card List -->
      <div class="md:hidden divide-y divide-[#21262d]">
        <div v-if="loadingStaff" class="text-center py-12 text-[#8b949e] text-xs">
          <RefreshCw class="w-5 h-5 animate-spin mx-auto mb-2 text-[#58a6ff]" />
          Memuat daftar dewan staff...
        </div>
        <div v-else-if="filteredStaffList.length === 0" class="text-center py-12 text-[#8b949e] text-xs">
          Tidak ada data staff yang cocok.
        </div>
        <div
          v-for="s in filteredStaffList"
          :key="`mob-st-${s.id}`"
          class="p-3.5 space-y-2.5 bg-[#0d1117]"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <img
                :src="s.member_avatar || '/img/default-avatar.png'"
                class="w-9 h-9 rounded-full object-cover border border-[#30363d] shrink-0"
              />
              <div class="min-w-0">
                <div class="font-semibold text-sm text-[#e6edf3] truncate">{{ s.member_nickname || '(Akun Sistem)' }}</div>
                <div class="text-xs text-[#58a6ff] font-mono truncate">@{{ s.username }}</div>
              </div>
            </div>
            <span
              class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border capitalize"
              :class="{
                'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]': s.role === 'superadmin',
                'bg-[#d29922]/10 border-[#d29922]/30 text-[#e3b341]': s.role === 'leader' || s.role === 'vice_leader',
                'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]': s.role === 'staff_tester',
                'bg-[#8957e5]/10 border-[#8957e5]/30 text-[#d2a8ff]': s.role === 'staff_meet',
              }"
            >
              {{ s.role.replace('_', ' ') }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-2 p-2.5 rounded-md bg-[#161b22] border border-[#30363d] text-xs">
            <div>
              <div class="text-[10px] text-[#8b949e]">Tester Roster</div>
              <div class="text-[#d2a8ff] truncate">{{ s.tester_name ? getTesterDisplayName(s.tester_name) : '-' }}</div>
            </div>
            <div>
              <div class="text-[10px] text-[#8b949e]">Jabatan / Member Code</div>
              <div class="text-[#e6edf3] truncate">{{ s.member_title || s.member_code || '-' }}</div>
            </div>
          </div>

          <div class="flex justify-end">
            <span
              v-if="s.id === 1 || s.username === 'admin'"
              class="px-2.5 py-1 rounded-full bg-[#f85149]/10 border border-[#f85149]/30 text-[#ff7b72] text-[11px] font-medium"
            >
              Root Owner
            </span>
            <button
              v-else
              type="button"
              @click="demoteStaff(s)"
              class="gh-btn-danger h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 class="w-3 h-3" />
              <span>Copot Jabatan</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: Angkat Member Menjadi Dewan Staff -->
    <Teleport to="body">
      <div
        v-if="staffModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
        @click.self="staffModalOpen = false"
      >
        <div class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-lg shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117]">
            <div class="flex items-center gap-2 text-[#e6edf3]">
              <Crown class="w-4 h-4 text-[#e3b341] shrink-0" />
              <h3 class="font-semibold text-sm">Angkat Member Jadi Staff</h3>
            </div>
            <button type="button" @click="staffModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">✕</button>
          </div>

          <form @submit.prevent="submitStaffPromotion" class="p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117] overflow-y-auto">
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Pilih Member *
              </label>
              <SearchableSelect
                v-model="staffForm.member_code"
                :options="staffMemberCandidates"
                label="Member"
                placeholder="-- Cari Nickname / Nama / Member Code --"
                :icon="Users"
                @change="onStaffMemberSelect"
              />
              <p class="text-[11px] text-[#8b949e] mt-1">Cari dan pilih anggota komunitas yang akan diberi jabatan &amp; akun admin.</p>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Role &amp; Hak Akses Panel *
              </label>
              <select
                v-model="staffForm.role"
                @change="onStaffRoleChange"
                class="gh-input w-full h-9 px-3 text-xs font-medium"
              >
                <option value="staff_tester">Staff Tester (Database, Blacklist, Verifikasi)</option>
                <option value="staff_meet">Staff Meetup (Khusus Acara &amp; Presensi Meetup)</option>
                <option value="vice_leader">Vice Leader (Semua Fitur Operasional)</option>
                <option value="leader">Leader (Semua Fitur Operasional)</option>
                <option value="superadmin">Superadmin (Owner - Akses Penuh)</option>
              </select>
            </div>

            <div v-if="staffForm.role === 'staff_tester'" class="gh-card p-3 space-y-2">
              <label class="block font-medium text-[#58a6ff] flex items-center gap-1.5">
                <UserCheck class="w-3.5 h-3.5" />
                Nama Tester di Roster Registrasi *
              </label>
              <SearchableSelect
                v-model="staffForm.tester_name"
                :options="testerOptions"
                label="Tester"
                placeholder="-- Cari & Pilih Tester --"
                :icon="UserCheck"
              />
              <p class="text-[11px] text-[#8b949e] leading-relaxed">
                Staff tester hanya mengelola member yang diuji/di-OT atas nama ini.
              </p>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Judul Jabatan (Title)
              </label>
              <input
                v-model="staffForm.title"
                type="text"
                placeholder="Contoh: Staff Tester, Event Coordinator, Leader"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Username Login Admin Panel *
              </label>
              <input
                v-model="staffForm.username"
                type="text"
                placeholder="Contoh: ramsky, fadel_tester"
                class="gh-input w-full h-9 px-3 text-xs font-mono"
                required
              />
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Password Login Admin Panel *
              </label>
              <input
                v-model="staffForm.password"
                type="password"
                placeholder="Minimal 6 karakter rahasia"
                class="gh-input w-full h-9 px-3 text-xs font-mono"
              />
              <p class="text-[11px] text-[#8b949e] mt-1">Kosongkan jika akun sudah ada dan tidak ingin mengganti password.</p>
            </div>

            <div v-if="staffError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs">
              {{ staffError }}
            </div>

            <div class="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-[#30363d]">
              <button
                type="button"
                @click="staffModalOpen = false"
                class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isSubmittingStaff"
                class="gh-btn-primary w-full sm:w-auto h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw v-if="isSubmittingStaff" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSubmittingStaff ? 'Menyimpan...' : 'Angkat & Simpan Akun' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>
