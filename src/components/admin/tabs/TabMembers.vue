<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import {
  Search,
  History,
  RefreshCw,
  UserCheck,
  Check,
  Copy,
  Camera,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ZoomIn,
  Users,
  ExternalLink,
  Download,
  AlertTriangle,
  X,
  Edit,
  UserPlus,
  FileSpreadsheet,
  Upload,
  Mail,
  Send,
  MessageCircle
} from 'lucide-vue-next';
import { useAdminMembers, type Member, type HistoricalRecord } from '@/composables/admin/useAdminMembers';
import { useAdminAuth } from '@/composables/admin/useAdminAuth';
import { useToast } from '@/composables/useToast';
import { getTesterDisplayName } from '@/data/testers';
import { buildMemberWhatsappWebUrl } from '@/utils/admin/whatsappUrl';
import ModalNicknameHistory from '@/components/admin/modals/ModalNicknameHistory.vue';
import ModalEditMember from '@/components/admin/modals/ModalEditMember.vue';
import ModalMemberExcelExport from '@/components/admin/modals/ModalMemberExcelExport.vue';
import ModalMemberExcelImport from '@/components/admin/modals/ModalMemberExcelImport.vue';
import ModalBulkBiometricUpload from '@/components/admin/modals/ModalBulkBiometricUpload.vue';

const props = defineProps<{
  members: Member[];
  loadingMembers: boolean;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const toast = useToast();
const { currentUser } = useAdminAuth();
const {
  deleteMember,
  toggleEditPermission,
  sendMemberCardEmail,
  fetchHistory,
  canCreateMember: checkCanCreate,
  canManageMember: checkCanManage,
  canUseSuperadminMemberTools: checkCanUseSuperadminTools,
} = useAdminMembers();

const memberSearch = ref('');
const roleFilter = ref('all');
const domisiliFilter = ref('all');
const currentPage = ref(1);
const perPage = ref(15);
const copiedCode = ref<string | null>(null);

const photoVerificationModalOpen = ref(false);
const selectedMemberForPhoto = ref<Member | null>(null);
const lightboxImage = ref<string | null>(null);

const deleteMemberModalOpen = ref(false);
const memberToDelete = ref<Member | null>(null);
const isDeletingMember = ref(false);
const deleteError = ref('');
const updatingPermissionCode = ref<string | null>(null);

const historyModalOpen = ref(false);
const historySearch = ref('');

const editMemberModalOpen = ref(false);
const memberModalMode = ref<'create' | 'edit'>('edit');
const memberToEdit = ref<Member | null>(null);
const exportExcelModalOpen = ref(false);
const importExcelModalOpen = ref(false);
const bulkBioModalOpen = ref(false);

const emailModalOpen = ref(false);
const emailTargetMember = ref<Member | null>(null);
const emailRecipientInput = ref('');
const emailSendError = ref('');
const isSendingCardEmail = ref(false);

const uniqueDomisiliList = computed(() => {
  const set = new Set<string>();
  props.members.forEach((m) => {
    if (m.domisili && m.domisili.trim() && m.domisili !== '-') {
      set.add(m.domisili.trim());
    }
  });
  return Array.from(set).sort();
});

const filteredMembers = computed(() => {
  let list = props.members;

  if (roleFilter.value !== 'all') {
    list = list.filter((m) => (m.category || '').toLowerCase() === roleFilter.value.toLowerCase());
  }

  if (domisiliFilter.value !== 'all') {
    list = list.filter((m) => (m.domisili || '').toLowerCase() === domisiliFilter.value.toLowerCase());
  }

  if (memberSearch.value.trim()) {
    const q = memberSearch.value.toLowerCase().trim();
    list = list.filter(
      (m) =>
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.nickname && m.nickname.toLowerCase().includes(q)) ||
        (m.member_code && m.member_code.toLowerCase().includes(q)) ||
        (m.unique_code_edit && m.unique_code_edit.toLowerCase().includes(q)) ||
        (m.domisili && m.domisili.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q)) ||
        (m.whatsapp && m.whatsapp.toLowerCase().includes(q))
    );
  }

  return list;
});

const totalPages = computed(() => Math.ceil(filteredMembers.value.length / perPage.value) || 1);

const paginatedMembers = computed(() => {
  const start = (currentPage.value - 1) * perPage.value;
  return filteredMembers.value.slice(start, start + perPage.value);
});

const canCreate = computed(() => checkCanCreate(currentUser));
const isStrictSuperAdmin = computed(() => checkCanUseSuperadminTools(currentUser));

const canManage = (m: Member) => {
  return checkCanManage(m, currentUser);
};

const openPhotoVerificationModal = (m: Member) => {
  selectedMemberForPhoto.value = m;
  photoVerificationModalOpen.value = true;
};

const promptDeleteMember = (m: Member) => {
  memberToDelete.value = m;
  deleteError.value = '';
  deleteMemberModalOpen.value = true;
};

const confirmDeleteMember = async () => {
  if (!memberToDelete.value || !memberToDelete.value.member_code) return;
  isDeletingMember.value = true;
  deleteError.value = '';

  const res = await deleteMember(memberToDelete.value.member_code);
  if (res.success) {
    deleteMemberModalOpen.value = false;
    memberToDelete.value = null;
    emit('refresh');
    toast.success('Data member berhasil dihapus.', 'Berhasil');
  } else {
    deleteError.value = res.message || 'Gagal menghapus member.';
  }
  isDeletingMember.value = false;
};

const handleToggleEditPermission = async (m: Member) => {
  if (!canManage(m)) return;
  updatingPermissionCode.value = m.member_code;
  const res = await toggleEditPermission(m);
  if (res.success) {
    toast.success(res.message || 'Izin edit diperbarui.', 'Izin Profil');
  } else {
    toast.error(res.message || 'Gagal memperbarui izin edit member.', 'Akses Ditolak');
  }
  updatingPermissionCode.value = null;
};

const copyToClipboard = (text: string) => {
  navigator.clipboard.writeText(text);
  copiedCode.value = text;
  toast.info(`Kode ${text} disalin ke clipboard!`, 'Tersalin');
  setTimeout(() => {
    if (copiedCode.value === text) copiedCode.value = null;
  }, 2000);
};

const openHistoryModal = (memberCode?: string) => {
  historySearch.value = memberCode || '';
  historyModalOpen.value = true;
};

const openCreateMemberModal = () => {
  if (!canCreate.value) return;
  memberModalMode.value = 'create';
  memberToEdit.value = null;
  editMemberModalOpen.value = true;
};

const openEditMemberModal = (m: Member) => {
  if (!canManage(m)) return;
  memberModalMode.value = 'edit';
  memberToEdit.value = m;
  editMemberModalOpen.value = true;
};

const handleMemberUpdated = () => {
  emit('refresh');
};

const getMemberWhatsappUrl = (m: Member): string | null => {
  return buildMemberWhatsappWebUrl(m.whatsapp);
};

const openMemberWhatsapp = (m: Member) => {
  const url = getMemberWhatsappUrl(m);
  if (!url) {
    toast.warning(`Nomor WhatsApp untuk ${m.nickname || m.name} belum terdaftar.`, 'WhatsApp');
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
};

const openSendCardEmailModal = (m: Member) => {
  if (!canManage(m)) return;
  emailTargetMember.value = m;
  emailRecipientInput.value = m.email || '';
  emailSendError.value = '';
  emailModalOpen.value = true;
};

const confirmSendCardEmail = async () => {
  if (!emailTargetMember.value) return;
  const targetEmail = emailRecipientInput.value.trim().toLowerCase();
  if (!targetEmail || !targetEmail.includes('@')) {
    emailSendError.value = 'Masukkan alamat email yang valid.';
    return;
  }

  emailSendError.value = '';
  isSendingCardEmail.value = true;
  const res = await sendMemberCardEmail(emailTargetMember.value.id, targetEmail);
  isSendingCardEmail.value = false;

  if (res.success) {
    emailModalOpen.value = false;
    emailTargetMember.value = null;
    toast.success(res.message, 'E-KTP Terkirim');
    emit('refresh');
  } else {
    emailSendError.value = res.message || 'Gagal mengirim kartu E-KTP Digital.';
    toast.error(emailSendError.value, 'Gagal Kirim Email');
  }
};
</script>

<template>
  <div class="space-y-4">
    <!-- Filters & Search Toolbar -->
    <div class="gh-card p-3.5 flex flex-col xl:flex-row gap-3 xl:items-center xl:justify-between">
      <div class="flex flex-col sm:flex-row flex-wrap gap-2 flex-1 min-w-0">
        <div class="relative flex-1 min-w-[200px]">
          <Search class="w-4 h-4 text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="memberSearch"
            type="text"
            placeholder="Cari nama, nickname, member code, edit code, kota..."
            class="gh-input w-full h-8 pl-9 pr-3 text-xs"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="roleFilter"
            class="gh-input h-8 px-2.5 text-xs flex-1 sm:flex-none cursor-pointer"
          >
            <option value="all">Semua Role</option>
            <option value="dewan staff">Dewan Staff</option>
            <option value="member">Member</option>
          </select>

          <select
            v-model="domisiliFilter"
            class="gh-input h-8 px-2.5 text-xs flex-1 sm:flex-none sm:max-w-[180px] truncate cursor-pointer"
          >
            <option value="all">Semua Domisili</option>
            <option v-for="d in uniqueDomisiliList" :key="d" :value="d">{{ d }}</option>
          </select>

          <button
            v-if="canCreate"
            @click="openCreateMemberModal()"
            type="button"
            class="gh-btn-primary h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Tambahkan data member secara manual ke database"
          >
            <UserPlus class="w-3.5 h-3.5 shrink-0" />
            <span>Tambah Member</span>
          </button>

          <button
            v-if="isStrictSuperAdmin"
            @click="exportExcelModalOpen = true"
            type="button"
            class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Export data member ke Excel (.xlsx) dengan pilihan kolom"
          >
            <FileSpreadsheet class="w-3.5 h-3.5 text-[#3fb950] shrink-0" />
            <span>Export Excel</span>
          </button>

          <button
            v-if="isStrictSuperAdmin"
            @click="importExcelModalOpen = true"
            type="button"
            class="gh-btn-blue h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Import & Sync data Excel (.xlsx) dengan mapping kolom & skip baris merah"
          >
            <Upload class="w-3.5 h-3.5 shrink-0" />
            <span>Import / Sync Excel</span>
          </button>

          <button
            v-if="isStrictSuperAdmin"
            @click="bulkBioModalOpen = true"
            type="button"
            class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Upload massal foto biometrik (folder name-nick-X5-XXXXXXXX.jpg)"
          >
            <Camera class="w-3.5 h-3.5 text-[#58a6ff] shrink-0" />
            <span>Upload Biometrik</span>
          </button>

          <button
            @click="openHistoryModal()"
            type="button"
            class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Lihat seluruh log riwayat member yang mengganti nickname"
          >
            <History class="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
            <span>Riwayat Nickname</span>
          </button>
        </div>
      </div>

      <div class="text-xs text-[#8b949e] whitespace-nowrap tabular-nums flex items-center justify-between xl:justify-end gap-2 pt-1 xl:pt-0 border-t xl:border-t-0 border-[#21262d]">
        <span>Total hasil:</span>
        <span class="gh-counter">{{ filteredMembers.length }}</span>
      </div>
    </div>

    <!-- Members Box Container -->
    <div class="gh-box overflow-hidden">
      <!-- DESKTOP & TABLET TABLE (md and up) -->
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full text-left text-[13px] border-collapse">
          <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d] text-xs font-semibold">
            <tr>
              <th class="py-2.5 px-3.5 whitespace-nowrap">Member</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Tester</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Member Code</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Edit Key</th>
              <th class="py-2.5 px-3 text-center whitespace-nowrap">Izin Edit</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Domisili</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Role</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Status</th>
              <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#21262d]">
            <tr v-if="props.loadingMembers">
              <td colspan="9" class="text-center py-12 text-[#8b949e] text-xs">
                <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
                Memuat data anggota...
              </td>
            </tr>
            <tr v-else-if="paginatedMembers.length === 0">
              <td colspan="9" class="text-center py-12 text-[#8b949e] text-xs">
                Tidak ada member yang cocok dengan filter pencarian.
              </td>
            </tr>
            <tr
              v-for="m in paginatedMembers"
              :key="m.id"
              class="hover:bg-[#161b22]/70 transition-colors"
            >
              <!-- Avatar & Name -->
              <td class="py-2.5 px-3.5">
                <div class="flex items-center gap-2.5">
                  <div
                    class="relative cursor-pointer group shrink-0"
                    @click="openPhotoVerificationModal(m)"
                    title="Klik untuk verifikasi foto sistem vs foto profil"
                  >
                    <img
                      :src="m.avatar || '/img/default-avatar.png'"
                      class="w-8 h-8 rounded-full object-cover border border-[#30363d] group-hover:border-[#58a6ff] transition-colors"
                    />
                    <span
                      v-if="m.face_image_path"
                      class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#238636] text-white flex items-center justify-center text-[8px] font-bold border border-[#0d1117]"
                      title="Memiliki foto biometrik sistem"
                    >
                      ✓
                    </span>
                  </div>
                  <div class="min-w-0">
                    <div class="font-semibold text-[#e6edf3] text-[13px] whitespace-nowrap leading-tight">
                      {{ m.nickname }}
                    </div>
                    <div class="text-xs text-[#8b949e] truncate max-w-[160px] leading-tight mt-0.5">
                      {{ m.name }}
                    </div>
                    <div
                      v-if="m.email || m.whatsapp"
                      class="text-[10px] text-[#6e7681] truncate max-w-[175px] leading-tight mt-0.5 font-mono"
                      :title="[m.email, m.whatsapp].filter(Boolean).join(' • ')"
                    >
                      {{ m.email || m.whatsapp }}
                    </div>
                  </div>
                </div>
              </td>

              <!-- Tester -->
              <td class="py-2.5 px-3 whitespace-nowrap">
                <span
                  v-if="m.tester"
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#d2a8ff] text-xs font-medium whitespace-nowrap"
                  :title="'Penguji / OT: ' + getTesterDisplayName(m.tester)"
                >
                  <UserCheck class="w-3 h-3 shrink-0" />
                  <span>{{ getTesterDisplayName(m.tester) }}</span>
                </span>
                <span v-else class="text-[#6e7681] text-xs">-</span>
              </td>

              <!-- Member Code -->
              <td class="py-2.5 px-3 whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#58a6ff] font-mono text-xs whitespace-nowrap">
                  <span>{{ m.member_code || '-' }}</span>
                  <button
                    v-if="m.member_code"
                    type="button"
                    @click="copyToClipboard(m.member_code)"
                    class="text-[#8b949e] hover:text-[#e6edf3] transition-colors cursor-pointer"
                    title="Salin Member Code"
                  >
                    <Check v-if="copiedCode === m.member_code" class="w-3 h-3 text-[#3fb950]" />
                    <Copy v-else class="w-3 h-3" />
                  </button>
                </div>
              </td>

              <!-- Unique Edit Code -->
              <td class="py-2.5 px-3 whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#d2a8ff] font-mono text-xs whitespace-nowrap">
                  <span>{{ m.unique_code_edit || '-' }}</span>
                  <button
                    v-if="m.unique_code_edit"
                    type="button"
                    @click="copyToClipboard(m.unique_code_edit)"
                    class="text-[#8b949e] hover:text-[#e6edf3] transition-colors cursor-pointer"
                    title="Salin Kunci Edit Profil"
                  >
                    <Check v-if="copiedCode === m.unique_code_edit" class="w-3 h-3 text-[#3fb950]" />
                    <Copy v-else class="w-3 h-3" />
                  </button>
                </div>
              </td>

              <!-- Izin Edit Full -->
              <td class="py-2.5 px-3 text-center whitespace-nowrap">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    @click="canManage(m) ? handleToggleEditPermission(m) : null"
                    :disabled="!canManage(m) || updatingPermissionCode === m.member_code"
                    type="button"
                    class="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 focus:outline-none border"
                    :class="[
                      canManage(m) ? 'cursor-pointer' : 'cursor-not-allowed opacity-40',
                      m.can_edit_full ? 'bg-[#238636] border-[#3fb950]/50' : 'bg-[#21262d] border-[#30363d]'
                    ]"
                    :title="!canManage(m) ? 'Anda tidak memiliki hak akses mengubah izin member ini' : (m.can_edit_full ? 'Izin Edit Lengkap AKTIF (Klik untuk nonaktifkan)' : 'Hanya Nickname (Klik untuk izinkan edit lengkap)')"
                  >
                    <span
                      class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform duration-150"
                      :style="m.can_edit_full ? 'transform: translateX(17px);' : 'transform: translateX(2px);'"
                    />
                  </button>
                  <span
                    class="text-[11px] font-medium whitespace-nowrap"
                    :class="m.can_edit_full ? 'text-[#3fb950]' : 'text-[#8b949e]'"
                  >
                    {{ updatingPermissionCode === m.member_code ? '...' : (m.can_edit_full ? 'Full' : 'Nick') }}
                  </span>
                </div>
              </td>

              <!-- Domisili -->
              <td class="py-2.5 px-3 text-[#8b949e] text-xs whitespace-nowrap">
                {{ m.domisili || '-' }}
              </td>

              <!-- Role -->
              <td class="py-2.5 px-3 whitespace-nowrap">
                <span
                  class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
                  :class="m.category === 'dewan staff'
                    ? 'bg-[#d29922]/10 text-[#e3b341] border-[#d29922]/30'
                    : 'bg-[#21262d] text-[#8b949e] border-[#30363d]'"
                >
                  {{ m.category === 'dewan staff' ? 'Dewan Staff' : (m.category || 'Member') }}
                </span>
              </td>

              <!-- Status -->
              <td class="py-2.5 px-3 whitespace-nowrap">
                <span
                  v-if="m.is_blacklisted"
                  class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f85149]/10 text-[#ff7b72] border border-[#f85149]/30 whitespace-nowrap"
                >
                  <span class="w-1.5 h-1.5 rounded-full bg-[#f85149]"></span>
                  Sanksi / Out
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#238636]/15 text-[#3fb950] border border-[#3fb950]/30 whitespace-nowrap"
                >
                  <span class="w-1.5 h-1.5 rounded-full bg-[#3fb950]"></span>
                  Valid
                </span>
              </td>

              <!-- Actions -->
              <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    @click="openEditMemberModal(m)"
                    :disabled="!canManage(m)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                    :class="canManage(m) ? 'cursor-pointer hover:text-[#e3b341]' : 'opacity-40 cursor-not-allowed'"
                    :title="canManage(m) ? 'Edit data profil member' : 'Tidak memiliki hak akses edit'"
                  >
                    <Edit class="w-3 h-3 shrink-0" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    @click="openSendCardEmailModal(m)"
                    :disabled="!canManage(m)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                    :class="canManage(m) ? 'cursor-pointer hover:text-[#58a6ff]' : 'opacity-40 cursor-not-allowed'"
                    :title="m.email ? `Kirim E-KTP Digital ke ${m.email}` : 'Isi email & kirim kartu E-KTP Digital'"
                  >
                    <Mail class="w-3 h-3 text-[#58a6ff] shrink-0" />
                    <span>E-KTP</span>
                  </button>

                  <button
                    type="button"
                    @click="openMemberWhatsapp(m)"
                    :disabled="!getMemberWhatsappUrl(m)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                    :class="getMemberWhatsappUrl(m) ? 'cursor-pointer text-[#3fb950] border-[#2ea043]/40 hover:bg-[#238636]/20 hover:border-[#3fb950]/60' : 'opacity-40 cursor-not-allowed'"
                    :title="getMemberWhatsappUrl(m) ? `Buka chat WhatsApp Web ke ${m.whatsapp}` : 'Nomor WhatsApp belum terdaftar'"
                  >
                    <MessageCircle class="w-3 h-3 text-[#3fb950] shrink-0" />
                    <span>WA</span>
                  </button>

                  <button
                    type="button"
                    @click="openPhotoVerificationModal(m)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Lihat & verifikasi foto sistem vs foto profil"
                  >
                    <Camera class="w-3 h-3 text-[#58a6ff] shrink-0" />
                    <span>Foto</span>
                  </button>

                  <button
                    type="button"
                    @click="openHistoryModal(m.member_code)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Lihat riwayat perubahan nickname member ini"
                  >
                    <History class="w-3 h-3 text-[#8b949e] shrink-0" />
                    <span>Riwayat</span>
                  </button>

                  <button
                    type="button"
                    @click="promptDeleteMember(m)"
                    :disabled="!canManage(m)"
                    class="gh-btn-danger h-7 px-2 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                    :class="canManage(m) ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'"
                    :title="canManage(m) ? 'Hapus member permanen' : 'Tidak memiliki hak akses hapus'"
                  >
                    <Trash2 class="w-3 h-3 shrink-0" />
                    <span>Hapus</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- MOBILE CARD LIST (< md) -->
      <div class="md:hidden divide-y divide-[#21262d]">
        <div v-if="props.loadingMembers" class="text-center py-12 text-[#8b949e] text-xs">
          <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
          Memuat data anggota...
        </div>
        <div v-else-if="paginatedMembers.length === 0" class="text-center py-12 text-[#8b949e] text-xs px-4">
          Tidak ada member yang cocok dengan filter pencarian.
        </div>

        <div
          v-for="m in paginatedMembers"
          :key="`mob-${m.id}`"
          class="p-3.5 space-y-3 bg-[#0d1117]"
        >
          <!-- Card Header: Identity & Badges -->
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div
                class="relative cursor-pointer shrink-0"
                @click="openPhotoVerificationModal(m)"
              >
                <img
                  :src="m.avatar || '/img/default-avatar.png'"
                  class="w-10 h-10 rounded-full object-cover border border-[#30363d]"
                />
                <span
                  v-if="m.face_image_path"
                  class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#238636] text-white flex items-center justify-center text-[8px] font-bold border border-[#0d1117]"
                >
                  ✓
                </span>
              </div>
              <div class="min-w-0">
                <div class="font-semibold text-sm text-[#e6edf3] truncate">{{ m.nickname }}</div>
                <div class="text-xs text-[#8b949e] truncate">{{ m.name }}</div>
              </div>
            </div>

            <div class="flex flex-col items-end gap-1 shrink-0">
              <span
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border"
                :class="m.is_blacklisted
                  ? 'bg-[#f85149]/10 text-[#ff7b72] border-[#f85149]/30'
                  : 'bg-[#238636]/15 text-[#3fb950] border-[#3fb950]/30'"
              >
                <span class="w-1.5 h-1.5 rounded-full" :class="m.is_blacklisted ? 'bg-[#f85149]' : 'bg-[#3fb950]'"></span>
                {{ m.is_blacklisted ? 'Sanksi / Out' : 'Valid' }}
              </span>
              <span
                class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border"
                :class="m.category === 'dewan staff'
                  ? 'bg-[#d29922]/10 text-[#e3b341] border-[#d29922]/30'
                  : 'bg-[#21262d] text-[#8b949e] border-[#30363d]'"
              >
                {{ m.category === 'dewan staff' ? 'Dewan Staff' : (m.category || 'Member') }}
              </span>
            </div>
          </div>

          <!-- Card Details Grid -->
          <div class="grid grid-cols-2 gap-2 p-2.5 rounded-md bg-[#161b22] border border-[#30363d] text-xs">
            <div class="min-w-0">
              <div class="text-[10px] text-[#8b949e]">Member Code</div>
              <div class="flex items-center gap-1 mt-0.5">
                <span class="font-mono text-[#58a6ff] truncate">{{ m.member_code || '-' }}</span>
                <button
                  v-if="m.member_code"
                  type="button"
                  @click="copyToClipboard(m.member_code)"
                  class="text-[#8b949e] hover:text-[#e6edf3] shrink-0"
                >
                  <Check v-if="copiedCode === m.member_code" class="w-3 h-3 text-[#3fb950]" />
                  <Copy v-else class="w-3 h-3" />
                </button>
              </div>
            </div>

            <div class="min-w-0">
              <div class="text-[10px] text-[#8b949e]">Edit Key</div>
              <div class="flex items-center gap-1 mt-0.5">
                <span class="font-mono text-[#d2a8ff] truncate">{{ m.unique_code_edit || '-' }}</span>
                <button
                  v-if="m.unique_code_edit"
                  type="button"
                  @click="copyToClipboard(m.unique_code_edit)"
                  class="text-[#8b949e] hover:text-[#e6edf3] shrink-0"
                >
                  <Check v-if="copiedCode === m.unique_code_edit" class="w-3 h-3 text-[#3fb950]" />
                  <Copy v-else class="w-3 h-3" />
                </button>
              </div>
            </div>

            <div class="min-w-0">
              <div class="text-[10px] text-[#8b949e]">Domisili</div>
              <div class="text-[#e6edf3] truncate mt-0.5">{{ m.domisili || '-' }}</div>
            </div>

            <div class="min-w-0 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-[10px] text-[#8b949e]">Tester</div>
                <div class="text-[#e6edf3] truncate mt-0.5">{{ m.tester ? getTesterDisplayName(m.tester) : '-' }}</div>
              </div>
              <button
                @click="canManage(m) ? handleToggleEditPermission(m) : null"
                :disabled="!canManage(m) || updatingPermissionCode === m.member_code"
                type="button"
                class="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors"
                :class="[
                  canManage(m) ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed',
                  m.can_edit_full ? 'bg-[#238636] border-[#3fb950]/50' : 'bg-[#21262d] border-[#30363d]'
                ]"
                :title="m.can_edit_full ? 'Izin Edit Lengkap Aktif' : 'Izin Edit Nickname Saja'"
              >
                <span
                  class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
                  :style="m.can_edit_full ? 'transform: translateX(17px);' : 'transform: translateX(2px);'"
                />
              </button>
            </div>
          </div>

          <!-- Card Footer Actions -->
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              @click="openEditMemberModal(m)"
              :disabled="!canManage(m)"
              class="gh-btn flex-1 min-w-[68px] h-8 px-2 text-xs inline-flex items-center justify-center gap-1"
              :class="canManage(m) ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'"
            >
              <Edit class="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              @click="openSendCardEmailModal(m)"
              :disabled="!canManage(m)"
              class="gh-btn flex-1 min-w-[74px] h-8 px-2 text-xs inline-flex items-center justify-center gap-1"
              :class="canManage(m) ? 'cursor-pointer text-[#58a6ff]' : 'opacity-40 cursor-not-allowed'"
            >
              <Mail class="w-3 h-3" />
              <span>E-KTP</span>
            </button>
            <button
              type="button"
              @click="openMemberWhatsapp(m)"
              :disabled="!getMemberWhatsappUrl(m)"
              class="gh-btn flex-1 min-w-[64px] h-8 px-2 text-xs inline-flex items-center justify-center gap-1"
              :class="getMemberWhatsappUrl(m) ? 'cursor-pointer text-[#3fb950] border-[#2ea043]/40 hover:bg-[#238636]/20' : 'opacity-40 cursor-not-allowed'"
              :title="getMemberWhatsappUrl(m) ? `Buka chat WhatsApp ke ${m.whatsapp}` : 'Nomor WhatsApp belum terdaftar'"
            >
              <MessageCircle class="w-3 h-3 text-[#3fb950]" />
              <span>WA</span>
            </button>
            <button
              type="button"
              @click="openPhotoVerificationModal(m)"
              class="gh-btn flex-1 min-w-[68px] h-8 px-2 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Camera class="w-3 h-3 text-[#58a6ff]" />
              <span>Foto</span>
            </button>
            <button
              type="button"
              @click="openHistoryModal(m.member_code)"
              class="gh-btn flex-1 min-w-[62px] h-8 px-2 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <History class="w-3 h-3" />
              <span>Log</span>
            </button>
            <button
              type="button"
              @click="promptDeleteMember(m)"
              :disabled="!canManage(m)"
              class="gh-btn-danger flex-1 min-w-[68px] h-8 px-2 text-xs inline-flex items-center justify-center gap-1"
              :class="canManage(m) ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'"
            >
              <Trash2 class="w-3 h-3" />
              <span>Hapus</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Pagination -->
      <div class="px-4 py-3 border-t border-[#30363d] bg-[#161b22] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
        <span class="text-[#8b949e] tabular-nums">
          Halaman <strong class="text-[#e6edf3]">{{ currentPage }}</strong> dari <strong class="text-[#e6edf3]">{{ totalPages }}</strong> ({{ filteredMembers.length }} total)
        </span>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            @click="currentPage--"
            :disabled="currentPage === 1"
            class="gh-btn h-7 px-2.5 text-xs inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft class="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            @click="currentPage++"
            :disabled="currentPage >= totalPages"
            class="gh-btn h-7 px-2.5 text-xs inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Modal: Verifikasi Foto Identitas Member -->
    <Teleport to="body">
      <div
        v-if="photoVerificationModalOpen && selectedMemberForPhoto"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
        @click.self="photoVerificationModalOpen = false"
      >
      <div class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-4xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div class="px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117] flex items-start justify-between gap-3 shrink-0">
          <div class="flex items-start gap-3 min-w-0 flex-1">
            <div class="w-8 h-8 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#58a6ff] shrink-0 mt-0.5">
              <ShieldCheck class="w-4 h-4" />
            </div>
            <div class="min-w-0 flex-1">
              <h3 class="font-semibold text-sm sm:text-base text-[#e6edf3] leading-tight">
                Verifikasi Foto Identitas Member
              </h3>
              <p class="text-xs text-[#8b949e] mt-0.5 break-words">
                <span class="text-[#e6edf3] font-medium">{{ selectedMemberForPhoto.nickname }}</span>
                <span> ({{ selectedMemberForPhoto.name }})</span>
                • <code class="text-[#58a6ff]">{{ selectedMemberForPhoto.member_code || '-' }}</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="photoVerificationModalOpen = false"
            class="gh-btn w-7 h-7 flex items-center justify-center text-xs shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div class="overflow-y-auto p-4 sm:p-5 space-y-4 flex-1 bg-[#0d1117]">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-md bg-[#161b22] border border-[#30363d] text-xs">
            <div>
              <div class="text-[11px] text-[#8b949e]">Domisili</div>
              <div class="text-[#e6edf3] font-medium truncate mt-0.5">{{ selectedMemberForPhoto.domisili || '-' }}</div>
            </div>
            <div>
              <div class="text-[11px] text-[#8b949e]">Role / Kategori</div>
              <div class="text-[#58a6ff] font-medium truncate mt-0.5">{{ selectedMemberForPhoto.category || 'Member' }}</div>
            </div>
            <div>
              <div class="text-[11px] text-[#8b949e]">Tanggal Lahir</div>
              <div class="text-[#e6edf3] font-mono truncate mt-0.5">{{ selectedMemberForPhoto.dob || '-' }}</div>
            </div>
            <div>
              <div class="text-[11px] text-[#8b949e]">Unique Edit Key</div>
              <div class="text-[#d2a8ff] font-mono truncate mt-0.5">{{ selectedMemberForPhoto.unique_code_edit || '-' }}</div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- FOTO 1: SISTEM FACE SCAN -->
            <div class="rounded-md border border-[#30363d] bg-[#161b22] p-3.5 space-y-3 flex flex-col">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-xs text-[#e6edf3]">
                  Foto 1: Biometrik Face Scan
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#2f81f7]/10 text-[#58a6ff] border border-[#2f81f7]/30">
                  Internal Sistem
                </span>
              </div>
              <p class="text-xs text-[#8b949e] leading-relaxed">
                Diambil saat verifikasi biometrik pendaftaran untuk validasi keaslian &amp; pencegahan smurf.
              </p>

              <div class="relative flex-1 min-h-[240px] max-h-[340px] rounded-md overflow-hidden border border-[#30363d] bg-[#010409] flex items-center justify-center group">
                <template v-if="selectedMemberForPhoto.face_image_path">
                  <img
                    :src="selectedMemberForPhoto.face_image_path"
                    alt="Foto Biometrik Sistem"
                    class="w-full h-full object-contain cursor-zoom-in"
                    @click="lightboxImage = selectedMemberForPhoto.face_image_path"
                  />
                  <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <span class="px-3 py-1.5 rounded-md bg-[#161b22] text-[#e6edf3] text-xs flex items-center gap-1.5 border border-[#30363d]">
                      <ZoomIn class="w-3.5 h-3.5" /> Perbesar
                    </span>
                  </div>
                </template>
                <div v-else class="text-center p-6 space-y-1.5">
                  <Camera class="w-7 h-7 text-[#6e7681] mx-auto" />
                  <p class="text-xs text-[#8b949e]">Foto biometrik belum tersedia</p>
                  <p class="text-[11px] text-[#6e7681]">(Member terdaftar sebelum sistem biometrik aktif)</p>
                </div>
              </div>

              <div v-if="selectedMemberForPhoto.face_image_path" class="flex items-center justify-between text-xs font-mono text-[#8b949e]">
                <span class="truncate max-w-[200px]" :title="selectedMemberForPhoto.face_image_path">
                  {{ selectedMemberForPhoto.face_image_path.split('/').pop() }}
                </span>
                <a
                  :href="selectedMemberForPhoto.face_image_path"
                  target="_blank"
                  class="text-[#58a6ff] hover:underline flex items-center gap-1 font-sans"
                >
                  <ExternalLink class="w-3 h-3" /> Buka Tab Baru
                </a>
              </div>
            </div>

            <!-- FOTO 2: FOTO PROFIL MEMBER -->
            <div class="rounded-md border border-[#30363d] bg-[#161b22] p-3.5 space-y-3 flex flex-col">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-xs text-[#e6edf3]">
                  Foto 2: Foto Profil Web
                </span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#8957e5]/10 text-[#d2a8ff] border border-[#8957e5]/30">
                  Avatar Publik
                </span>
              </div>
              <p class="text-xs text-[#8b949e] leading-relaxed">
                Ditampilkan di portal publik website member &amp; kartu E-Passport.
              </p>

              <div class="relative flex-1 min-h-[240px] max-h-[340px] rounded-md overflow-hidden border border-[#30363d] bg-[#010409] flex items-center justify-center group">
                <template v-if="selectedMemberForPhoto.avatar">
                  <img
                    :src="selectedMemberForPhoto.avatar"
                    alt="Foto Profil Avatar Member"
                    class="w-full h-full object-contain cursor-zoom-in"
                    @click="lightboxImage = selectedMemberForPhoto.avatar"
                  />
                  <div class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <span class="px-3 py-1.5 rounded-md bg-[#161b22] text-[#e6edf3] text-xs flex items-center gap-1.5 border border-[#30363d]">
                      <ZoomIn class="w-3.5 h-3.5" /> Perbesar
                    </span>
                  </div>
                </template>
                <div v-else class="text-center p-6 space-y-1.5">
                  <Users class="w-7 h-7 text-[#6e7681] mx-auto" />
                  <p class="text-xs text-[#8b949e]">Foto profil belum diunggah</p>
                </div>
              </div>

              <div v-if="selectedMemberForPhoto.avatar" class="flex items-center justify-between text-xs font-mono text-[#8b949e]">
                <span class="truncate max-w-[200px]" :title="selectedMemberForPhoto.avatar">
                  {{ selectedMemberForPhoto.avatar.split('/').pop() }}
                </span>
                <a
                  :href="selectedMemberForPhoto.avatar"
                  target="_blank"
                  class="text-[#58a6ff] hover:underline flex items-center gap-1 font-sans"
                >
                  <ExternalLink class="w-3 h-3" /> Buka Tab Baru
                </a>
              </div>
            </div>
          </div>
        </div>

        <div class="px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22] flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <div class="text-xs text-[#8b949e] flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-[#3fb950] shrink-0"></span>
            <span>Data siap diverifikasi oleh Dewan Staff / Owner XFIVE</span>
          </div>
          <button
            type="button"
            @click="photoVerificationModalOpen = false"
            class="gh-btn w-full sm:w-auto px-4 py-1.5 text-xs cursor-pointer text-center"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
    </Teleport>

    <!-- Lightbox Zoom Modal -->
    <Teleport to="body">
      <div
        v-if="lightboxImage"
        class="admin-primer fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
        @click="lightboxImage = null"
      >
        <div class="relative max-w-5xl max-h-[95vh] flex flex-col items-center">
          <button
            type="button"
            @click="lightboxImage = null"
            class="gh-btn absolute -top-11 right-0 px-3 py-1 text-xs cursor-pointer flex items-center gap-1.5"
          >
            ✕ Tutup [ESC]
          </button>
          <img
            :src="lightboxImage"
            alt="Preview Resolusi Penuh"
            class="max-w-full max-h-[84vh] object-contain rounded-md border border-[#30363d]"
            @click.stop
          />
          <div class="mt-3 flex items-center gap-3">
            <a
              :href="lightboxImage"
              target="_blank"
              download
              class="gh-btn-primary px-4 py-1.5 text-xs flex items-center gap-1.5 transition"
              @click.stop
            >
              <Download class="w-3.5 h-3.5" /> Unduh Gambar
            </a>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal: Confirm Delete Member -->
    <Teleport to="body">
      <div
        v-if="deleteMemberModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
      <div class="rounded-md border border-[#30363d] bg-[#161b22] p-4 sm:p-5 w-full max-w-md shadow-2xl">
        <div class="flex items-center gap-2.5 text-[#f85149] mb-3">
          <AlertTriangle class="w-5 h-5 shrink-0" />
          <h3 class="font-semibold text-base text-[#e6edf3]">Konfirmasi Hapus Member</h3>
        </div>

        <p class="text-xs text-[#8b949e] leading-relaxed mb-4">
          Apakah kamu yakin ingin menghapus member ini secara permanen dari database? Aksi ini tidak dapat dibatalkan.
        </p>

        <div v-if="memberToDelete" class="p-3 rounded-md bg-[#0d1117] border border-[#30363d] mb-4 text-xs space-y-1">
          <div class="text-[#e6edf3] font-semibold">{{ memberToDelete.nickname }} ({{ memberToDelete.name }})</div>
          <div class="text-[#8b949e]">Member Code: <code class="text-[#58a6ff]">{{ memberToDelete.member_code }}</code></div>
        </div>

        <div v-if="deleteError" class="mb-4 p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs">
          {{ deleteError }}
        </div>

        <div class="flex flex-col-reverse sm:flex-row justify-end gap-2">
          <button
            type="button"
            @click="deleteMemberModalOpen = false"
            class="gh-btn w-full sm:w-auto px-4 py-1.5 text-xs cursor-pointer text-center"
          >
            Batal
          </button>
          <button
            type="button"
            @click="confirmDeleteMember"
            :disabled="isDeletingMember"
            class="w-full sm:w-auto px-4 py-1.5 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white text-xs font-semibold transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw v-if="isDeletingMember" class="w-3.5 h-3.5 animate-spin" />
            <span>{{ isDeletingMember ? 'Menghapus...' : 'Ya, Hapus Member' }}</span>
          </button>
        </div>
      </div>
    </div>
    </Teleport>

    <!-- Modal: Nickname Change History Log -->
    <ModalNicknameHistory
      v-if="historyModalOpen"
      :initial-member-code="historySearch"
      @close="historyModalOpen = false"
    />

    <!-- Modal: Create / Edit Member Data -->
    <ModalEditMember
      :show="editMemberModalOpen"
      :mode="memberModalMode"
      :member="memberToEdit"
      @close="editMemberModalOpen = false"
      @updated="handleMemberUpdated"
    />

    <!-- Modal: Export Database Members to Excel (Superadmin Only) -->
    <ModalMemberExcelExport
      v-if="isStrictSuperAdmin"
      :is-open="exportExcelModalOpen"
      :all-members="props.members"
      :filtered-members="filteredMembers"
      @close="exportExcelModalOpen = false"
    />

    <!-- Modal: Import & Sync Excel to Database Members (Superadmin Only) -->
    <ModalMemberExcelImport
      v-if="isStrictSuperAdmin"
      :is-open="importExcelModalOpen"
      @close="importExcelModalOpen = false"
      @synced="handleMemberUpdated"
    />

    <!-- Modal: Bulk Upload Foto Biometrik (Superadmin Only) -->
    <ModalBulkBiometricUpload
      v-if="isStrictSuperAdmin"
      :is-open="bulkBioModalOpen"
      @close="bulkBioModalOpen = false"
      @uploaded="handleMemberUpdated"
    />

    <!-- Modal: Kirim Kartu Member Digital (E-KTP) ke Email -->
    <Teleport to="body">
      <div
        v-if="emailModalOpen && emailTargetMember"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
        @click.self="!isSendingCardEmail && (emailModalOpen = false)"
      >
        <div class="w-full max-w-md rounded-md border border-[#30363d] bg-[#161b22] shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#30363d] bg-[#0d1117]">
            <div class="flex items-center gap-2 min-w-0">
              <Mail class="w-4 h-4 text-[#58a6ff] shrink-0" />
              <h3 class="text-sm font-semibold text-[#e6edf3] truncate">
                Kirim E-KTP Digital — {{ emailTargetMember.nickname }}
              </h3>
            </div>
            <button
              type="button"
              @click="emailModalOpen = false"
              :disabled="isSendingCardEmail"
              class="text-[#8b949e] hover:text-[#e6edf3] cursor-pointer disabled:opacity-40"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <div class="p-4 space-y-3">
            <p class="text-xs text-[#8b949e] leading-relaxed">
              Sistem akan mengirim kartu identitas <strong class="text-[#e6edf3]">E-KTP Digital &amp; E-Passport</strong> beserta <span class="text-[#d2a8ff] font-mono">Kunci Edit Profil</span> milik <strong class="text-[#e6edf3]">{{ emailTargetMember.name }}</strong> ke email di bawah ini.
            </p>

            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1">Alamat Email Tujuan *</label>
              <input
                v-model="emailRecipientInput"
                type="email"
                placeholder="contoh@email.com"
                class="gh-input w-full h-9 px-3 text-xs"
                @keyup.enter="confirmSendCardEmail"
              />
              <p v-if="!emailTargetMember.email" class="text-[11px] text-[#e3b341] mt-1">
                Member belum memiliki email di database. Email ini akan otomatis disimpan ke profil member.
              </p>
            </div>

            <div
              v-if="emailSendError"
              class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs"
            >
              {{ emailSendError }}
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 px-4 py-3 border-t border-[#30363d] bg-[#0d1117]">
            <button
              type="button"
              @click="emailModalOpen = false"
              :disabled="isSendingCardEmail"
              class="gh-btn h-8 px-3.5 text-xs cursor-pointer disabled:opacity-40"
            >
              Batal
            </button>
            <button
              type="button"
              @click="confirmSendCardEmail"
              :disabled="isSendingCardEmail || !emailRecipientInput.trim()"
              class="gh-btn-primary h-8 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <RefreshCw v-if="isSendingCardEmail" class="w-3.5 h-3.5 animate-spin" />
              <Send v-else class="w-3.5 h-3.5" />
              <span>{{ isSendingCardEmail ? 'Mengirim...' : 'Kirim E-KTP' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
