<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  UserCog,
  UserPlus,
  Lock,
  KeyRound,
  Camera,
  Upload,
  Link as LinkIcon,
  RefreshCw,
  Save,
  X,
  ShieldAlert,
  MapPin,
  Sparkles,
  CheckCircle2
} from 'lucide-vue-next';
import {
  useAdminMembers,
  type Member,
  type AdminUpdateMemberPayload,
  type AdminCreateMemberPayload
} from '@/composables/admin/useAdminMembers';
import { useAdminAuth } from '@/composables/admin/useAdminAuth';
import { useToast } from '@/composables/useToast';
import { TESTER_ROSTER, normalizeTesterToCode, getTesterDisplayName } from '@/data/testers';
import { compressBannerImage, formatFileSize } from '@/utils/imageCompressor';
import { adminApi } from '@/utils/admin/adminApi';

interface WilayahItem {
  id: string;
  name: string;
}

const props = withDefaults(
  defineProps<{
    show: boolean;
    mode?: 'create' | 'edit';
    member: Member | null;
  }>(),
  {
    mode: 'edit',
  }
);

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'updated', member?: Member): void;
}>();

const toast = useToast();
const { currentUser } = useAdminAuth();
const { createMember, updateMember } = useAdminMembers();

const isCreateMode = computed(() => props.mode === 'create');

const isLeadership = computed(() => {
  const r = (currentUser.role || '').toLowerCase();
  return ['superadmin', 'owner', 'admin', 'leader', 'vice_leader'].includes(r);
});

const isSaving = ref(false);
const saveError = ref('');

// Avatar upload state
const avatarInputMode = ref<'upload' | 'url'>('upload');
const avatarFileInputRef = ref<HTMLInputElement | null>(null);
const isUploadingAvatar = ref(false);
const avatarUploadError = ref('');
const avatarCompressionStats = ref<{
  original: string;
  compressed: string;
  reduction: number;
} | null>(null);

// Wilayah dropdown state
const showWilayahPicker = ref(false);
const provinces = ref<WilayahItem[]>([]);
const regencies = ref<WilayahItem[]>([]);
const districts = ref<WilayahItem[]>([]);
const villages = ref<WilayahItem[]>([]);
const selectedProvId = ref('');
const selectedRegId = ref('');
const selectedDistId = ref('');
const selectedVillId = ref('');
const loadingWilayah = ref(false);

const form = reactive({
  member_code: '',
  unique_code_edit: '',
  name: '',
  nickname: '',
  dob: '',
  gender: '-',
  domisili: '',
  provinsi: '',
  kabupaten_kota: '',
  kecamatan: '',
  kelurahan_desa: '',
  category: 'member',
  title: 'Member',
  tester: '',
  verified: true,
  can_edit_full: false,
  avatar: '',
  bgImage: '',
  quote: '',
  description: '',
  instagram: '',
  facebook: '',
  twitter: '',
});

const normalizedTesterValue = (raw?: string | null) => {
  if (!raw) return '';
  return normalizeTesterToCode(raw) || raw;
};

watch(
  () => [props.show, props.mode, props.member] as const,
  ([isOpen, mode, m]) => {
    if (!isOpen) return;

    if (mode === 'create') {
      form.member_code = '';
      form.unique_code_edit = '';
      form.name = '';
      form.nickname = '';
      form.dob = '';
      form.gender = '-';
      form.domisili = '';
      form.provinsi = '';
      form.kabupaten_kota = '';
      form.kecamatan = '';
      form.kelurahan_desa = '';
      form.category = 'member';
      form.title = 'Member';
      form.tester = isLeadership.value
        ? ''
        : normalizedTesterValue(currentUser.tester_name);
      form.verified = true;
      form.can_edit_full = false;
      form.avatar = '';
      form.bgImage = '';
      form.quote = '';
      form.description = '';
      form.instagram = '';
      form.facebook = '';
      form.twitter = '';

      saveError.value = '';
      avatarUploadError.value = '';
      avatarCompressionStats.value = null;
      avatarInputMode.value = 'upload';
      showWilayahPicker.value = false;
      selectedProvId.value = '';
      selectedRegId.value = '';
      selectedDistId.value = '';
      selectedVillId.value = '';
      return;
    }

    if (m) {
      form.member_code = m.member_code || '';
      form.unique_code_edit = m.unique_code_edit || '';
      form.name = m.name || '';
      form.nickname = m.nickname || '';
      form.dob = m.dob || '';
      form.gender = m.gender || '-';
      form.domisili = m.domisili || '';
      form.provinsi = m.provinsi || '';
      form.kabupaten_kota = m.kabupaten_kota || '';
      form.kecamatan = m.kecamatan || '';
      form.kelurahan_desa = m.kelurahan_desa || '';
      form.category = (m.category || 'member').toLowerCase();
      form.title = m.title || 'Member';
      form.tester = normalizedTesterValue(m.tester);
      form.verified = m.verified !== undefined ? Boolean(m.verified) : true;
      form.can_edit_full = Boolean(m.can_edit_full);
      form.avatar = m.avatar || '';
      form.bgImage = m.bgImage || '';
      form.quote = m.quote || '';
      form.description = m.description || '';
      form.instagram = m.instagram || '';
      form.facebook = m.facebook || '';
      form.twitter = m.twitter || '';

      saveError.value = '';
      avatarUploadError.value = '';
      avatarCompressionStats.value = null;
      avatarInputMode.value = !m.avatar || m.avatar.startsWith('/uploads/') ? 'upload' : 'url';
      showWilayahPicker.value = false;
      selectedProvId.value = '';
      selectedRegId.value = '';
      selectedDistId.value = '';
      selectedVillId.value = '';
    }
  },
  { immediate: true }
);

const triggerAvatarUpload = () => {
  avatarFileInputRef.value?.click();
};

const blobToDataUri = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca hasil kompresi gambar.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(blob);
  });
};

const handleAvatarFileSelected = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  avatarUploadError.value = '';
  isUploadingAvatar.value = true;

  try {
    const compressed = await compressBannerImage(file, {
      targetWidth: 720,
      targetHeight: 720,
      quality: 0.85,
      targetAspect: 1,
    });

    avatarCompressionStats.value = {
      original: formatFileSize(compressed.originalSize),
      compressed: formatFileSize(compressed.compressedSize),
      reduction: compressed.reductionPercentage,
    };

    const dataUri = await blobToDataUri(compressed.blob);
    const res = await adminApi.post('/api/v1/avatar/upload', {
      image: dataUri,
      candidateId: props.member?.member_code || `admin_${props.member?.id || Date.now()}`,
    });

    if (!res.data?.success || !res.data?.url) {
      throw new Error(res.data?.message || 'Gagal mengunggah foto profil.');
    }

    form.avatar = res.data.url;
    toast.success('Foto profil berhasil dikompresi ke WebP & diunggah.', 'Avatar Diunggah');
  } catch (err: any) {
    avatarUploadError.value = err.response?.data?.message || err.message || 'Gagal memproses foto profil.';
    toast.error(avatarUploadError.value, 'Upload Gagal');
  } finally {
    isUploadingAvatar.value = false;
    if (avatarFileInputRef.value) avatarFileInputRef.value.value = '';
  }
};

const syncBgWithAvatar = () => {
  if (!form.avatar.trim()) return;
  form.bgImage = form.avatar.trim();
  toast.info('Background profil disamakan dengan foto profil.');
};

// Wilayah picker loaders
const loadProvinces = async () => {
  if (provinces.value.length > 0) return;
  loadingWilayah.value = true;
  try {
    const res = await adminApi.get('/api/v1/wilayah?type=provinces');
    if (res.data?.success) provinces.value = res.data.data || [];
  } catch {}
  loadingWilayah.value = false;
};

const toggleWilayahPicker = () => {
  showWilayahPicker.value = !showWilayahPicker.value;
  if (showWilayahPicker.value) {
    loadProvinces();
  }
};

const onProvinceChange = async () => {
  const prov = provinces.value.find((p) => p.id === selectedProvId.value);
  form.provinsi = prov ? prov.name : '';
  selectedRegId.value = '';
  selectedDistId.value = '';
  selectedVillId.value = '';
  regencies.value = [];
  districts.value = [];
  villages.value = [];
  if (!selectedProvId.value) return;
  loadingWilayah.value = true;
  try {
    const res = await adminApi.get(`/api/v1/wilayah?type=regencies&parent_id=${selectedProvId.value}`);
    if (res.data?.success) regencies.value = res.data.data || [];
  } catch {}
  loadingWilayah.value = false;
};

const onRegencyChange = async () => {
  const reg = regencies.value.find((r) => r.id === selectedRegId.value);
  form.kabupaten_kota = reg ? reg.name : '';
  if (reg?.name) {
    form.domisili = reg.name
      .replace(/^(KABUPATEN|KOTA)\s+/i, '')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }
  selectedDistId.value = '';
  selectedVillId.value = '';
  districts.value = [];
  villages.value = [];
  if (!selectedRegId.value) return;
  loadingWilayah.value = true;
  try {
    const res = await adminApi.get(`/api/v1/wilayah?type=districts&parent_id=${selectedRegId.value}`);
    if (res.data?.success) districts.value = res.data.data || [];
  } catch {}
  loadingWilayah.value = false;
};

const onDistrictChange = async () => {
  const dist = districts.value.find((d) => d.id === selectedDistId.value);
  form.kecamatan = dist ? dist.name : '';
  selectedVillId.value = '';
  villages.value = [];
  if (!selectedDistId.value) return;
  loadingWilayah.value = true;
  try {
    const res = await adminApi.get(`/api/v1/wilayah?type=villages&parent_id=${selectedDistId.value}`);
    if (res.data?.success) villages.value = res.data.data || [];
  } catch {}
  loadingWilayah.value = false;
};

const onVillageChange = () => {
  const vill = villages.value.find((v) => v.id === selectedVillId.value);
  form.kelurahan_desa = vill ? vill.name : '';
};

const handleClose = () => {
  if (isSaving.value || isUploadingAvatar.value) return;
  emit('close');
};

const handleSubmit = async () => {
  if (!isCreateMode.value && !props.member) return;
  saveError.value = '';

  if (!form.nickname.trim()) {
    saveError.value = 'Nickname AyoDance tidak boleh kosong.';
    return;
  }
  if (!form.name.trim()) {
    saveError.value = 'Nama member tidak boleh kosong.';
    return;
  }
  if (form.avatar.includes('/biometric/')) {
    saveError.value = 'Foto biometrik tidak boleh digunakan sebagai foto profil publik.';
    return;
  }

  const basePayload: AdminUpdateMemberPayload = {
    name: form.name.trim(),
    nickname: form.nickname.trim(),
    dob: form.dob.trim() || '-',
    gender: form.gender || '-',
    domisili: form.domisili.trim() || '-',
    provinsi: form.provinsi.trim(),
    kabupaten_kota: form.kabupaten_kota.trim(),
    kecamatan: form.kecamatan.trim(),
    kelurahan_desa: form.kelurahan_desa.trim(),
    avatar: form.avatar.trim(),
    bgImage: form.bgImage.trim(),
    quote: form.quote.trim(),
    description: form.description.trim(),
    instagram: form.instagram.trim(),
    facebook: form.facebook.trim(),
    twitter: form.twitter.trim(),
    can_edit_full: form.can_edit_full,
  };

  if (isLeadership.value) {
    basePayload.category = form.category;
    basePayload.title = form.title.trim() || 'Member';
    basePayload.tester = form.tester.trim();
    basePayload.verified = form.verified;
  }

  isSaving.value = true;
  let res;
  if (isCreateMode.value) {
    const createPayload: AdminCreateMemberPayload = {
      ...basePayload,
      member_code: form.member_code.trim() || undefined,
      unique_code_edit: form.unique_code_edit.trim() || undefined,
    };
    res = await createMember(createPayload);
  } else {
    res = await updateMember(props.member!.id, basePayload);
  }
  isSaving.value = false;

  if (res.success) {
    toast.success(
      res.message || (isCreateMode.value ? 'Member baru berhasil ditambahkan.' : 'Data member berhasil diperbarui.'),
      isCreateMode.value ? 'Member Ditambahkan' : 'Tersimpan'
    );
    emit('updated', res.data);
    emit('close');
  } else {
    saveError.value = res.message || 'Gagal menyimpan data member.';
    toast.error(saveError.value, 'Gagal Menyimpan');
  }
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.show && (isCreateMode || props.member)"
      class="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
      @click.self="handleClose"
    >
      <div class="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border border-cyan-500/40 bg-[#0c121e] shadow-[0_0_50px_rgba(0,255,255,0.15)] overflow-hidden">
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-white/10 bg-black/40 shrink-0">
          <div class="flex items-start gap-3 min-w-0">
            <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <UserPlus v-if="isCreateMode" class="w-5 h-5" />
              <UserCog v-else class="w-5 h-5" />
            </div>
            <div class="min-w-0">
              <h3 class="font-orbitron font-black text-sm sm:text-base text-white tracking-wider uppercase truncate">
                {{ isCreateMode ? 'Tambah Member Manual' : 'Edit Data Member' }}
              </h3>
              <p v-if="isCreateMode" class="text-[11px] text-gray-400 font-mono truncate">
                Input data anggota baru langsung ke database (tanpa alur scan biometrik)
              </p>
              <p v-else-if="props.member" class="text-[11px] text-gray-400 font-mono truncate">
                <span class="text-cyan-300 font-bold">{{ props.member.nickname }}</span>
                <span> ({{ props.member.name }})</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="handleClose"
            class="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Body -->
        <form @submit.prevent="handleSubmit" class="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-5">
          <!-- Code Fields: Editable optional on create, immutable badges on edit -->
          <div v-if="isCreateMode" class="rounded-xl border border-cyan-500/25 bg-cyan-950/15 p-3 sm:p-3.5 space-y-2.5">
            <div class="text-[11px] font-mono text-cyan-300">
              <strong>Kode Anggota &amp; Kunci Edit:</strong> Opsional — kosongkan jika ingin dibuatkan otomatis oleh sistem.
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Member Code (Opsional)</label>
                <input
                  v-model="form.member_code"
                  type="text"
                  maxlength="50"
                  placeholder="Auto: X5-MEMBER-XXXXX (atau isi manual)"
                  class="w-full px-3 py-2 rounded-lg bg-black/60 border border-gray-800 focus:border-cyan-400 text-cyan-300 font-mono text-xs uppercase outline-none"
                />
              </div>
              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Unique Edit Key (Opsional)</label>
                <input
                  v-model="form.unique_code_edit"
                  type="text"
                  maxlength="64"
                  placeholder="Auto: X5-EDIT-XXXXXXXX"
                  class="w-full px-3 py-2 rounded-lg bg-black/60 border border-gray-800 focus:border-fuchsia-400 text-fuchsia-300 font-mono text-xs uppercase outline-none"
                />
              </div>
            </div>
          </div>

          <div v-else-if="props.member" class="rounded-xl border border-fuchsia-500/25 bg-fuchsia-950/15 p-3 sm:p-3.5 space-y-2.5">
            <div class="flex items-center gap-2 text-[11px] font-mono text-fuchsia-300">
              <ShieldAlert class="w-4 h-4 text-fuchsia-400 shrink-0" />
              <span>
                <strong>Data Terkunci:</strong> Member Code, Unique Edit Key, dan Foto Biometrik (Face Scan) bersifat permanen dan tidak dapat diubah.
              </span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/50 border border-white/10">
                <span class="text-[10px] font-mono text-gray-400 uppercase flex items-center gap-1.5">
                  <Lock class="w-3 h-3 text-cyan-400" /> Member Code
                </span>
                <span class="text-xs font-mono font-bold text-cyan-300">{{ props.member.member_code || '-' }}</span>
              </div>
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-black/50 border border-white/10">
                <span class="text-[10px] font-mono text-gray-400 uppercase flex items-center gap-1.5">
                  <KeyRound class="w-3 h-3 text-fuchsia-400" /> Unique Edit Key
                </span>
                <span class="text-xs font-mono font-bold text-fuchsia-300">{{ props.member.unique_code_edit || '-' }}</span>
              </div>
            </div>
          </div>

          <!-- Section 1: Foto Profil Publik (Avatar) -->
          <div class="rounded-xl border border-white/10 bg-black/30 p-3.5 sm:p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 class="text-xs font-orbitron font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Camera class="w-3.5 h-3.5" /> Foto Profil Publik (Avatar)
                </h4>
                <p class="text-[10px] text-gray-400 font-mono mt-0.5">
                  Hanya memperbarui foto profil publik (bukan foto verifikasi biometrik).
                </p>
              </div>
              <div class="inline-flex rounded-lg bg-black/60 border border-white/10 p-0.5 text-[10px] font-mono">
                <button
                  type="button"
                  @click="avatarInputMode = 'upload'"
                  class="px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1"
                  :class="avatarInputMode === 'upload' ? 'bg-cyan-500 text-black font-bold' : 'text-gray-400 hover:text-white'"
                >
                  <Upload class="w-3 h-3" /> Upload
                </button>
                <button
                  type="button"
                  @click="avatarInputMode = 'url'"
                  class="px-2.5 py-1 rounded-md transition cursor-pointer flex items-center gap-1"
                  :class="avatarInputMode === 'url' ? 'bg-cyan-500 text-black font-bold' : 'text-gray-400 hover:text-white'"
                >
                  <LinkIcon class="w-3 h-3" /> URL
                </button>
              </div>
            </div>

            <div class="flex flex-col sm:flex-row items-center gap-4">
              <div class="relative shrink-0">
                <img
                  :src="form.avatar || '/img/default-avatar.png'"
                  alt="Avatar Preview"
                  class="w-20 h-20 rounded-2xl object-cover border-2 border-cyan-500/40 bg-gray-900"
                />
                <div
                  v-if="isUploadingAvatar"
                  class="absolute inset-0 rounded-2xl bg-black/75 flex items-center justify-center"
                >
                  <RefreshCw class="w-5 h-5 animate-spin text-cyan-400" />
                </div>
              </div>

              <div class="flex-1 w-full space-y-2.5">
                <div v-if="avatarInputMode === 'upload'" class="space-y-2">
                  <input
                    ref="avatarFileInputRef"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="hidden"
                    @change="handleAvatarFileSelected"
                  />
                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      @click="triggerAvatarUpload"
                      :disabled="isUploadingAvatar"
                      class="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-orbitron font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Upload class="w-3.5 h-3.5" />
                      <span>{{ isUploadingAvatar ? 'Mengunggah...' : 'Pilih Foto Profil Baru' }}</span>
                    </button>
                    <button
                      v-if="form.avatar"
                      type="button"
                      @click="syncBgWithAvatar"
                      class="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-[11px] font-mono transition cursor-pointer"
                    >
                      Samakan ke BG Profil
                    </button>
                  </div>
                  <p v-if="avatarCompressionStats" class="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                    <Sparkles class="w-3 h-3" />
                    Kompresi WebP: {{ avatarCompressionStats.original }} → {{ avatarCompressionStats.compressed }} (-{{ avatarCompressionStats.reduction }}%)
                  </p>
                  <p v-if="avatarUploadError" class="text-[11px] font-mono text-red-400">
                    {{ avatarUploadError }}
                  </p>
                </div>

                <div v-else class="space-y-1.5">
                  <input
                    v-model="form.avatar"
                    type="text"
                    placeholder="https://... atau /uploads/avatars/..."
                    class="w-full px-3 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs font-mono outline-none"
                  />
                </div>

                <div class="space-y-1">
                  <label class="block text-[10px] font-mono text-gray-400 uppercase">URL Background Profil (Opsional)</label>
                  <input
                    v-model="form.bgImage"
                    type="text"
                    placeholder="URL gambar background profil / E-Passport"
                    class="w-full px-3 py-1.5 rounded-lg bg-black/50 border border-gray-800 focus:border-cyan-400 text-gray-300 text-[11px] font-mono outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- Section 2: Identitas Utama -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[11px] font-orbitron uppercase tracking-wider text-cyan-300 font-bold mb-1">
                Nickname AyoDance *
              </label>
              <input
                v-model="form.nickname"
                type="text"
                maxlength="50"
                required
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-cyan-500/30 focus:border-cyan-400 text-cyan-200 font-orbitron font-bold text-xs outline-none"
              />
              <p class="text-[10px] text-gray-500 font-mono mt-1">
                Mengubah nickname otomatis mencatat log di Riwayat Nickname.
              </p>
            </div>

            <div>
              <label class="block text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold mb-1">
                Nama Lengkap / Panggilan *
              </label>
              <input
                v-model="form.name"
                type="text"
                maxlength="100"
                required
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
              />
            </div>

            <div>
              <label class="block text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold mb-1">
                Tanggal Lahir
              </label>
              <input
                v-model="form.dob"
                type="text"
                maxlength="50"
                placeholder="Contoh: 7 Juni"
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
              />
            </div>

            <div>
              <label class="block text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold mb-1">
                Gender
              </label>
              <select
                v-model="form.gender"
                class="w-full px-3.5 py-2 rounded-xl bg-[#070b13] border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none cursor-pointer"
              >
                <option value="-">- Tidak Ditentukan -</option>
                <option value="male">Laki-laki (Male)</option>
                <option value="female">Perempuan (Female)</option>
              </select>
            </div>
          </div>

          <!-- Section 3: Domisili & Wilayah -->
          <div class="rounded-xl border border-white/10 bg-black/25 p-3.5 sm:p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold flex items-center gap-1.5">
                <MapPin class="w-3.5 h-3.5 text-cyan-400" /> Domisili &amp; Wilayah
              </label>
              <button
                type="button"
                @click="toggleWilayahPicker"
                class="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
              >
                {{ showWilayahPicker ? 'Tutup Pilih Wilayah' : 'Pilih Ulang dari Daftar Wilayah' }}
              </button>
            </div>

            <input
              v-model="form.domisili"
              type="text"
              maxlength="100"
              placeholder="Contoh: Bekasi / Bogor / Jakarta Selatan"
              class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
            />

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-mono">
              <div>
                <span class="text-gray-500 block mb-0.5">Provinsi</span>
                <input
                  v-model="form.provinsi"
                  type="text"
                  placeholder="-"
                  class="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-gray-800 text-gray-300 outline-none focus:border-cyan-500/50"
                />
              </div>
              <div>
                <span class="text-gray-500 block mb-0.5">Kab / Kota</span>
                <input
                  v-model="form.kabupaten_kota"
                  type="text"
                  placeholder="-"
                  class="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-gray-800 text-gray-300 outline-none focus:border-cyan-500/50"
                />
              </div>
              <div>
                <span class="text-gray-500 block mb-0.5">Kecamatan</span>
                <input
                  v-model="form.kecamatan"
                  type="text"
                  placeholder="-"
                  class="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-gray-800 text-gray-300 outline-none focus:border-cyan-500/50"
                />
              </div>
              <div>
                <span class="text-gray-500 block mb-0.5">Kelurahan / Desa</span>
                <input
                  v-model="form.kelurahan_desa"
                  type="text"
                  placeholder="-"
                  class="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-gray-800 text-gray-300 outline-none focus:border-cyan-500/50"
                />
              </div>
            </div>

            <div v-if="showWilayahPicker" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
              <select
                v-model="selectedProvId"
                @change="onProvinceChange"
                class="px-3 py-2 rounded-lg bg-[#070b13] border border-cyan-500/30 text-xs text-white outline-none"
              >
                <option value="">-- Pilih Provinsi --</option>
                <option v-for="p in provinces" :key="p.id" :value="p.id">{{ p.name }}</option>
              </select>

              <select
                v-model="selectedRegId"
                @change="onRegencyChange"
                :disabled="!regencies.length"
                class="px-3 py-2 rounded-lg bg-[#070b13] border border-cyan-500/30 text-xs text-white outline-none disabled:opacity-40"
              >
                <option value="">-- Pilih Kab / Kota --</option>
                <option v-for="r in regencies" :key="r.id" :value="r.id">{{ r.name }}</option>
              </select>

              <select
                v-model="selectedDistId"
                @change="onDistrictChange"
                :disabled="!districts.length"
                class="px-3 py-2 rounded-lg bg-[#070b13] border border-cyan-500/30 text-xs text-white outline-none disabled:opacity-40"
              >
                <option value="">-- Pilih Kecamatan --</option>
                <option v-for="d in districts" :key="d.id" :value="d.id">{{ d.name }}</option>
              </select>

              <select
                v-model="selectedVillId"
                @change="onVillageChange"
                :disabled="!villages.length"
                class="px-3 py-2 rounded-lg bg-[#070b13] border border-cyan-500/30 text-xs text-white outline-none disabled:opacity-40"
              >
                <option value="">-- Pilih Kelurahan / Desa --</option>
                <option v-for="v in villages" :key="v.id" :value="v.id">{{ v.name }}</option>
              </select>
            </div>
          </div>

          <!-- Section 4: Jabatan, Penguji OT & Status -->
          <div class="rounded-xl border border-white/10 bg-black/25 p-3.5 sm:p-4 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold">
                Kategori, Jabatan &amp; Penguji OT
              </span>
              <span v-if="!isLeadership" class="text-[10px] font-mono text-amber-400">
                Terkunci untuk Staff Tester
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Kategori</label>
                <select
                  v-model="form.category"
                  :disabled="!isLeadership"
                  class="w-full px-3 py-2 rounded-xl bg-[#070b13] border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none disabled:opacity-50"
                >
                  <option value="member">Member</option>
                  <option value="core member">Core Member</option>
                  <option value="dewan staff">Dewan Staff</option>
                  <option value="alumni">Alumni</option>
                </select>
              </div>

              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Jabatan / Title</label>
                <input
                  v-model="form.title"
                  type="text"
                  maxlength="100"
                  :disabled="!isLeadership"
                  placeholder="Member / Staff Community / Leader"
                  class="w-full px-3 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none disabled:opacity-50"
                />
              </div>

              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Penguji OT (Tester)</label>
                <select
                  v-model="form.tester"
                  :disabled="!isLeadership"
                  class="w-full px-3 py-2 rounded-xl bg-[#070b13] border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none disabled:opacity-50"
                >
                  <option value="">- Tanpa Tester -</option>
                  <option v-for="t in TESTER_ROSTER" :key="t.code" :value="t.code">
                    {{ t.name }} ({{ t.nickname }})
                  </option>
                  <option
                    v-if="form.tester && !TESTER_ROSTER.some((t) => t.code === form.tester)"
                    :value="form.tester"
                  >
                    {{ getTesterDisplayName(form.tester) }}
                  </option>
                </select>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-4 pt-1">
              <label v-if="isLeadership" class="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                <input v-model="form.verified" type="checkbox" class="accent-emerald-400 w-4 h-4 rounded" />
                <span>Status Terverifikasi (Verified)</span>
              </label>

              <label class="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                <input v-model="form.can_edit_full" type="checkbox" class="accent-cyan-400 w-4 h-4 rounded" />
                <span>Izinkan Member Edit Profil Penuh Mandiri</span>
              </label>
            </div>
          </div>

          <!-- Section 5: Bio, Quote & Sosial Media -->
          <div class="space-y-3">
            <div>
              <label class="block text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold mb-1">
                Quote Profil
              </label>
              <input
                v-model="form.quote"
                type="text"
                maxlength="255"
                placeholder="Quote singkat member..."
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
              />
            </div>

            <div>
              <label class="block text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold mb-1">
                Deskripsi / Bio Lengkap
              </label>
              <textarea
                v-model="form.description"
                rows="3"
                placeholder="Deskripsi profil member..."
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none resize-none"
              ></textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Instagram URL</label>
                <input
                  v-model="form.instagram"
                  type="text"
                  placeholder="https://instagram.com/..."
                  class="w-full px-3 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
                />
              </div>
              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Facebook URL</label>
                <input
                  v-model="form.facebook"
                  type="text"
                  placeholder="https://facebook.com/..."
                  class="w-full px-3 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
                />
              </div>
              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Twitter / X URL</label>
                <input
                  v-model="form.twitter"
                  type="text"
                  placeholder="https://x.com/..."
                  class="w-full px-3 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
                />
              </div>
            </div>
          </div>

          <div
            v-if="saveError"
            class="p-3 rounded-xl bg-red-950/70 border border-red-500 text-red-200 text-xs font-mono"
          >
            {{ saveError }}
          </div>
        </form>

        <!-- Footer -->
        <div class="flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6 border-t border-white/10 bg-black/40 shrink-0">
          <span class="text-[10px] text-gray-500 font-mono flex items-center gap-1.5">
            <CheckCircle2 class="w-3.5 h-3.5 text-emerald-400" />
            Perubahan langsung sinkron ke publik &amp; E-Passport
          </span>
          <div class="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              @click="handleClose"
              :disabled="isSaving || isUploadingAvatar"
              class="flex-1 sm:flex-initial px-4 py-2 rounded-xl border border-gray-700 text-gray-300 hover:text-white text-xs font-orbitron transition cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              @click="handleSubmit"
              :disabled="isSaving || isUploadingAvatar"
              class="flex-1 sm:flex-initial px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-orbitron font-bold text-xs uppercase transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-[0_0_20px_rgba(0,255,255,0.3)]"
            >
              <RefreshCw v-if="isSaving" class="w-3.5 h-3.5 animate-spin" />
              <Save v-else class="w-3.5 h-3.5" />
              <span v-if="isSaving">{{ isCreateMode ? 'Menambahkan...' : 'Menyimpan...' }}</span>
              <span v-else>{{ isCreateMode ? 'Tambah Member' : 'Simpan Perubahan' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
