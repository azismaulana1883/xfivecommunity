<script setup lang="ts">
import { ref, reactive, computed, watch, onUnmounted } from 'vue';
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
  ShieldCheck,
  MapPin,
  Sparkles,
  CheckCircle2,
  Check,
  AlertCircle,
  Calendar,
  UserCheck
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
import SearchableSelect from '@/components/SearchableSelect.vue';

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

// Avatar (Foto Profil Web) upload state
const avatarInputMode = ref<'upload' | 'url'>('upload');
const avatarFileInputRef = ref<HTMLInputElement | null>(null);
const isUploadingAvatar = ref(false);
const avatarUploadError = ref('');
const avatarCompressionStats = ref<{
  original: string;
  compressed: string;
  reduction: number;
} | null>(null);

// Biometric (Foto Biometrik - hanya untuk mode create) upload & camera state
const bioInputMode = ref<'upload' | 'camera'>('upload');
const bioFileInputRef = ref<HTMLInputElement | null>(null);
const isUploadingBio = ref(false);
const bioUploadError = ref('');
const bioCompressionStats = ref<{
  original: string;
  compressed: string;
  reduction: number;
} | null>(null);
const isBioCameraOpen = ref(false);
const bioVideoRef = ref<HTMLVideoElement | null>(null);
let bioMediaStream: MediaStream | null = null;

// Live nickname check
const isCheckingNickname = ref(false);
const nicknameCheckStatus = ref<'idle' | 'available' | 'duplicate'>('idle');
const nicknameCheckMessage = ref('');
let nicknameCheckTimer: ReturnType<typeof setTimeout> | null = null;

// Wilayah SearchableSelect state
const provinces = ref<WilayahItem[]>([]);
const regencies = ref<WilayahItem[]>([]);
const districts = ref<WilayahItem[]>([]);
const villages = ref<WilayahItem[]>([]);
const selectedProvId = ref('');
const selectedRegId = ref('');
const selectedDistId = ref('');
const selectedVillId = ref('');
const loadingWilayah = reactive({
  provinsi: false,
  kabupaten: false,
  kecamatan: false,
  desa: false,
});

// Date picker mode for DOB
const dobUseTextMode = ref(false);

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
  face_image_path: '',
  bgImage: '',
  quote: '',
  description: '',
  instagram: '',
  facebook: '',
  twitter: '',
});

const testerOptions = computed(() => {
  const list = TESTER_ROSTER.map((t) => ({
    id: t.code,
    name: `${t.name} (${t.nickname})`,
  }));
  if (form.tester && !list.some((item) => item.id === form.tester)) {
    list.push({ id: form.tester, name: getTesterDisplayName(form.tester) });
  }
  return list;
});

const normalizedTesterValue = (raw?: string | null) => {
  if (!raw) return '';
  return normalizeTesterToCode(raw) || raw;
};

const isIsoDateString = (val?: string | null) => /^\d{4}-\d{2}-\d{2}$/.test(String(val || '').trim());

const stopBioCamera = () => {
  if (bioMediaStream) {
    bioMediaStream.getTracks().forEach((t) => t.stop());
    bioMediaStream = null;
  }
  if (bioVideoRef.value) {
    bioVideoRef.value.srcObject = null;
  }
  isBioCameraOpen.value = false;
};

onUnmounted(() => {
  stopBioCamera();
  if (nicknameCheckTimer) clearTimeout(nicknameCheckTimer);
});

const loadProvinces = async (): Promise<WilayahItem[]> => {
  if (provinces.value.length > 0) return provinces.value;
  loadingWilayah.provinsi = true;
  try {
    const res = await adminApi.get('/api/v1/wilayah?type=provinces');
    if (res.data?.success && Array.isArray(res.data.data)) {
      provinces.value = res.data.data;
    }
  } catch {}
  loadingWilayah.provinsi = false;
  return provinces.value;
};

const loadRegencies = async (provId: string): Promise<WilayahItem[]> => {
  if (!provId) {
    regencies.value = [];
    return [];
  }
  loadingWilayah.kabupaten = true;
  try {
    const res = await adminApi.get(`/api/v1/wilayah?type=regencies&parent_id=${provId}`);
    if (res.data?.success && Array.isArray(res.data.data)) {
      regencies.value = res.data.data;
    }
  } catch {}
  loadingWilayah.kabupaten = false;
  return regencies.value;
};

const loadDistricts = async (regId: string): Promise<WilayahItem[]> => {
  if (!regId) {
    districts.value = [];
    return [];
  }
  loadingWilayah.kecamatan = true;
  try {
    const res = await adminApi.get(`/api/v1/wilayah?type=districts&parent_id=${regId}`);
    if (res.data?.success && Array.isArray(res.data.data)) {
      districts.value = res.data.data;
    }
  } catch {}
  loadingWilayah.kecamatan = false;
  return districts.value;
};

const loadVillages = async (distId: string): Promise<WilayahItem[]> => {
  if (!distId) {
    villages.value = [];
    return [];
  }
  loadingWilayah.desa = true;
  try {
    const res = await adminApi.get(`/api/v1/wilayah?type=villages&parent_id=${distId}`);
    if (res.data?.success && Array.isArray(res.data.data)) {
      villages.value = res.data.data;
    }
  } catch {}
  loadingWilayah.desa = false;
  return villages.value;
};

const matchWilayahByName = (list: WilayahItem[], targetName?: string | null): WilayahItem | undefined => {
  if (!targetName) return undefined;
  const clean = targetName.trim().toLowerCase();
  return (
    list.find((item) => item.name.toLowerCase() === clean) ||
    list.find((item) => item.name.toLowerCase().includes(clean) || clean.includes(item.name.toLowerCase()))
  );
};

const hydrateExistingWilayah = async (m: Member) => {
  const provList = await loadProvinces();
  if (!m.provinsi) return;
  const matchedProv = matchWilayahByName(provList, m.provinsi);
  if (!matchedProv) return;
  selectedProvId.value = matchedProv.id;

  const regList = await loadRegencies(matchedProv.id);
  if (!m.kabupaten_kota) return;
  const matchedReg = matchWilayahByName(regList, m.kabupaten_kota);
  if (!matchedReg) return;
  selectedRegId.value = matchedReg.id;

  const distList = await loadDistricts(matchedReg.id);
  if (!m.kecamatan) return;
  const matchedDist = matchWilayahByName(distList, m.kecamatan);
  if (!matchedDist) return;
  selectedDistId.value = matchedDist.id;

  const villList = await loadVillages(matchedDist.id);
  if (!m.kelurahan_desa) return;
  const matchedVill = matchWilayahByName(villList, m.kelurahan_desa);
  if (matchedVill) {
    selectedVillId.value = matchedVill.id;
  }
};

const updateDomisiliFromWilayah = () => {
  const parts: string[] = [];
  if (form.kelurahan_desa) parts.push(form.kelurahan_desa);
  if (form.kecamatan) parts.push(`Kec. ${form.kecamatan}`);
  if (form.kabupaten_kota) parts.push(form.kabupaten_kota);
  if (form.provinsi) parts.push(form.provinsi);
  if (parts.length > 0) {
    form.domisili = parts.join(', ');
  }
};

const onProvinceChange = async (val: string | number) => {
  const strVal = String(val || '');
  selectedProvId.value = strVal;
  const prov = provinces.value.find((p) => p.id === strVal);
  form.provinsi = prov ? prov.name : '';
  selectedRegId.value = '';
  selectedDistId.value = '';
  selectedVillId.value = '';
  form.kabupaten_kota = '';
  form.kecamatan = '';
  form.kelurahan_desa = '';
  regencies.value = [];
  districts.value = [];
  villages.value = [];
  if (form.provinsi) updateDomisiliFromWilayah();
  if (strVal) await loadRegencies(strVal);
};

const onRegencyChange = async (val: string | number) => {
  const strVal = String(val || '');
  selectedRegId.value = strVal;
  const reg = regencies.value.find((r) => r.id === strVal);
  form.kabupaten_kota = reg ? reg.name : '';
  selectedDistId.value = '';
  selectedVillId.value = '';
  form.kecamatan = '';
  form.kelurahan_desa = '';
  districts.value = [];
  villages.value = [];
  updateDomisiliFromWilayah();
  if (strVal) await loadDistricts(strVal);
};

const onDistrictChange = async (val: string | number) => {
  const strVal = String(val || '');
  selectedDistId.value = strVal;
  const dist = districts.value.find((d) => d.id === strVal);
  form.kecamatan = dist ? dist.name : '';
  selectedVillId.value = '';
  form.kelurahan_desa = '';
  villages.value = [];
  updateDomisiliFromWilayah();
  if (strVal) await loadVillages(strVal);
};

const onVillageChange = (val: string | number) => {
  const strVal = String(val || '');
  selectedVillId.value = strVal;
  const vill = villages.value.find((v) => v.id === strVal);
  form.kelurahan_desa = vill ? vill.name : '';
  updateDomisiliFromWilayah();
};

watch(
  () => [props.show, props.mode, props.member] as const,
  ([isOpen, mode, m]) => {
    if (!isOpen) {
      stopBioCamera();
      return;
    }

    regencies.value = [];
    districts.value = [];
    villages.value = [];
    selectedProvId.value = '';
    selectedRegId.value = '';
    selectedDistId.value = '';
    selectedVillId.value = '';
    nicknameCheckStatus.value = 'idle';
    nicknameCheckMessage.value = '';
    saveError.value = '';
    avatarUploadError.value = '';
    avatarCompressionStats.value = null;
    bioUploadError.value = '';
    bioCompressionStats.value = null;
    stopBioCamera();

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
      form.face_image_path = '';
      form.bgImage = '';
      form.quote = '';
      form.description = '';
      form.instagram = '';
      form.facebook = '';
      form.twitter = '';
      dobUseTextMode.value = false;
      avatarInputMode.value = 'upload';
      bioInputMode.value = 'upload';
      loadProvinces();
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
      form.face_image_path = m.face_image_path || '';
      form.bgImage = m.bgImage || '';
      form.quote = m.quote || '';
      form.description = m.description || '';
      form.instagram = m.instagram || '';
      form.facebook = m.facebook || '';
      form.twitter = m.twitter || '';

      dobUseTextMode.value = Boolean(m.dob && m.dob !== '-' && !isIsoDateString(m.dob));
      avatarInputMode.value = !m.avatar || m.avatar.startsWith('/uploads/') ? 'upload' : 'url';
      hydrateExistingWilayah(m);
    }
  },
  { immediate: true }
);

// Live check nickname availability (similar to /register)
const runNicknameCheck = async (nick: string) => {
  const trimmed = nick.trim();
  if (trimmed.length < 2) {
    nicknameCheckStatus.value = 'idle';
    nicknameCheckMessage.value = '';
    return;
  }
  if (!isCreateMode.value && props.member && trimmed.toLowerCase() === props.member.nickname.trim().toLowerCase()) {
    nicknameCheckStatus.value = 'idle';
    nicknameCheckMessage.value = '';
    return;
  }

  isCheckingNickname.value = true;
  try {
    const res = await adminApi.get(`/api/v1/members/check-nickname?nickname=${encodeURIComponent(trimmed)}`);
    if (res.data?.exists || res.data?.is_blacklisted) {
      nicknameCheckStatus.value = 'duplicate';
      nicknameCheckMessage.value = res.data?.message || 'Nickname sudah dipakai atau terkena sanksi.';
    } else {
      nicknameCheckStatus.value = 'available';
      nicknameCheckMessage.value = 'Nickname tersedia';
    }
  } catch {
    nicknameCheckStatus.value = 'idle';
  } finally {
    isCheckingNickname.value = false;
  }
};

watch(
  () => form.nickname,
  (val) => {
    if (!props.show) return;
    if (nicknameCheckTimer) clearTimeout(nicknameCheckTimer);
    nicknameCheckStatus.value = 'idle';
    nicknameCheckMessage.value = '';
    if (val && val.trim().length >= 2) {
      nicknameCheckTimer = setTimeout(() => runNicknameCheck(val), 350);
    }
  }
);

const triggerAvatarUpload = () => avatarFileInputRef.value?.click();
const triggerBioUpload = () => bioFileInputRef.value?.click();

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
      candidateId: form.member_code || props.member?.member_code || `admin_${props.member?.id || Date.now()}`,
    });
    if (!res.data?.success || !res.data?.url) {
      throw new Error(res.data?.message || 'Gagal mengunggah foto profil.');
    }
    form.avatar = res.data.url;
    toast.success('Foto profil web berhasil dikompresi ke WebP & diunggah.', 'Avatar Diunggah');
  } catch (err: any) {
    avatarUploadError.value = err.response?.data?.message || err.message || 'Gagal memproses foto profil.';
    toast.error(avatarUploadError.value, 'Upload Gagal');
  } finally {
    isUploadingAvatar.value = false;
    if (avatarFileInputRef.value) avatarFileInputRef.value.value = '';
  }
};

const uploadBiometricDataUri = async (dataUri: string) => {
  isUploadingBio.value = true;
  bioUploadError.value = '';
  try {
    const res = await adminApi.post('/api/v1/biometric/upload', {
      image: dataUri,
      candidateId: form.member_code || `admin_bio_${Date.now()}`,
    });
    if (!res.data?.success || !res.data?.url) {
      throw new Error(res.data?.message || 'Gagal mengunggah foto biometrik.');
    }
    form.face_image_path = res.data.url;
    toast.success('Foto biometrik berhasil diunggah & siap disimpan.', 'Biometrik Diunggah');
  } catch (err: any) {
    bioUploadError.value = err.response?.data?.message || err.message || 'Gagal mengunggah foto biometrik.';
    toast.error(bioUploadError.value, 'Upload Biometrik Gagal');
  } finally {
    isUploadingBio.value = false;
  }
};

const handleBioFileSelected = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  bioUploadError.value = '';
  isUploadingBio.value = true;
  try {
    const compressed = await compressBannerImage(file, {
      targetWidth: 720,
      targetHeight: 900,
      quality: 0.85,
      targetAspect: 4 / 5,
    });
    bioCompressionStats.value = {
      original: formatFileSize(compressed.originalSize),
      compressed: formatFileSize(compressed.compressedSize),
      reduction: compressed.reductionPercentage,
    };
    const dataUri = await blobToDataUri(compressed.blob);
    await uploadBiometricDataUri(dataUri);
  } catch (err: any) {
    bioUploadError.value = err.response?.data?.message || err.message || 'Gagal memproses foto biometrik.';
    toast.error(bioUploadError.value, 'Upload Gagal');
    isUploadingBio.value = false;
  } finally {
    if (bioFileInputRef.value) bioFileInputRef.value.value = '';
  }
};

const openBioCamera = async () => {
  bioUploadError.value = '';
  if (!navigator.mediaDevices?.getUserMedia) {
    bioUploadError.value = 'Perangkat/browser tidak mendukung akses kamera langsung.';
    return;
  }
  try {
    bioMediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
      audio: false,
    });
    isBioCameraOpen.value = true;
    requestAnimationFrame(() => {
      if (bioVideoRef.value && bioMediaStream) {
        bioVideoRef.value.srcObject = bioMediaStream;
        bioVideoRef.value.play().catch(() => {});
      }
    });
  } catch {
    bioUploadError.value = 'Izin kamera ditolak atau kamera sedang digunakan aplikasi lain.';
  }
};

const captureBioFromCamera = async () => {
  if (!bioVideoRef.value) return;
  const video = bioVideoRef.value;
  const w = video.videoWidth || 640;
  const h = video.videoHeight || 480;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(video, 0, 0, w, h);
  const dataUri = canvas.toDataURL('image/webp', 0.88);
  stopBioCamera();
  await uploadBiometricDataUri(dataUri);
};

const syncBgWithAvatar = () => {
  if (!form.avatar.trim()) return;
  form.bgImage = form.avatar.trim();
  toast.info('Background profil disamakan dengan foto profil.');
};

const handleClose = () => {
  if (isSaving.value || isUploadingAvatar.value || isUploadingBio.value) return;
  stopBioCamera();
  emit('close');
};

const handleSubmit = async () => {
  if (!isCreateMode.value && !props.member) return;
  saveError.value = '';

  if (!form.nickname.trim()) {
    saveError.value = 'Nickname AyoDance tidak boleh kosong.';
    return;
  }
  if (nicknameCheckStatus.value === 'duplicate') {
    saveError.value = nicknameCheckMessage.value || 'Nickname sudah terdaftar di sistem.';
    return;
  }
  if (!form.name.trim()) {
    saveError.value = 'Nama member tidak boleh kosong.';
    return;
  }
  if (form.avatar.includes('/biometric')) {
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
      face_image_path: form.face_image_path.trim() || undefined,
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
      <div class="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-cyan-500/40 bg-[#0c121e] shadow-[0_0_50px_rgba(0,255,255,0.15)] overflow-hidden">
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
                Formulir registrasi sisi Admin (Foto Web + Foto Biometrik + Wilayah)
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
          <!-- Code Fields -->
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

          <!-- Section 1: 2 Foto (Foto Profil Web & Foto Biometrik) -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- Card A: Foto Profil Web (Avatar) -->
            <div class="rounded-xl border border-fuchsia-500/30 bg-black/30 p-3.5 sm:p-4 space-y-3 flex flex-col">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 class="text-xs font-orbitron font-bold text-fuchsia-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Camera class="w-3.5 h-3.5" /> Foto Profil Web (Avatar)
                  </h4>
                  <p class="text-[10px] text-gray-400 font-mono mt-0.5">
                    Tampil di website publik &amp; E-Passport.
                  </p>
                </div>
                <div class="inline-flex rounded-lg bg-black/60 border border-white/10 p-0.5 text-[10px] font-mono">
                  <button
                    type="button"
                    @click="avatarInputMode = 'upload'"
                    class="px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1"
                    :class="avatarInputMode === 'upload' ? 'bg-fuchsia-500 text-black font-bold' : 'text-gray-400 hover:text-white'"
                  >
                    <Upload class="w-3 h-3" /> Upload
                  </button>
                  <button
                    type="button"
                    @click="avatarInputMode = 'url'"
                    class="px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1"
                    :class="avatarInputMode === 'url' ? 'bg-fuchsia-500 text-black font-bold' : 'text-gray-400 hover:text-white'"
                  >
                    <LinkIcon class="w-3 h-3" /> URL
                  </button>
                </div>
              </div>

              <div class="flex items-center gap-3.5">
                <div class="relative shrink-0">
                  <img
                    :src="form.avatar || '/img/default-avatar.png'"
                    alt="Avatar Preview"
                    class="w-20 h-20 rounded-2xl object-cover border-2 border-fuchsia-500/40 bg-gray-900"
                  />
                  <div
                    v-if="isUploadingAvatar"
                    class="absolute inset-0 rounded-2xl bg-black/75 flex items-center justify-center"
                  >
                    <RefreshCw class="w-5 h-5 animate-spin text-fuchsia-400" />
                  </div>
                </div>

                <div class="flex-1 min-w-0 space-y-2">
                  <div v-if="avatarInputMode === 'upload'" class="space-y-1.5">
                    <input
                      ref="avatarFileInputRef"
                      type="file"
                      accept="image/*"
                      class="hidden"
                      @change="handleAvatarFileSelected"
                    />
                    <div class="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        @click="triggerAvatarUpload"
                        :disabled="isUploadingAvatar"
                        class="px-3 py-1.5 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/40 text-fuchsia-300 text-[11px] font-orbitron font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Upload class="w-3.5 h-3.5" />
                        <span>{{ isUploadingAvatar ? 'Mengunggah...' : 'Pilih Foto Web' }}</span>
                      </button>
                      <button
                        v-if="form.avatar"
                        type="button"
                        @click="syncBgWithAvatar"
                        class="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-[10px] font-mono transition cursor-pointer"
                      >
                        = BG
                      </button>
                    </div>
                    <p v-if="avatarCompressionStats" class="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                      <Sparkles class="w-3 h-3 shrink-0" />
                      WebP {{ avatarCompressionStats.compressed }} (-{{ avatarCompressionStats.reduction }}%)
                    </p>
                    <p v-if="avatarUploadError" class="text-[10px] font-mono text-red-400">
                      {{ avatarUploadError }}
                    </p>
                  </div>

                  <div v-else>
                    <input
                      v-model="form.avatar"
                      type="text"
                      placeholder="https://... atau /uploads/avatars/..."
                      class="w-full px-3 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-fuchsia-400 text-white text-xs font-mono outline-none"
                    />
                  </div>
                </div>
              </div>

              <div class="mt-auto pt-1">
                <label class="block text-[10px] font-mono text-gray-500 uppercase mb-1">URL Background Profil (Opsional)</label>
                <input
                  v-model="form.bgImage"
                  type="text"
                  placeholder="URL gambar background profil / E-Passport"
                  class="w-full px-3 py-1.5 rounded-lg bg-black/50 border border-gray-800 focus:border-fuchsia-400 text-gray-300 text-[11px] font-mono outline-none"
                />
              </div>
            </div>

            <!-- Card B: Foto Biometrik (Editable ONLY in create mode, locked in edit mode) -->
            <div class="rounded-xl border border-cyan-500/30 bg-black/30 p-3.5 sm:p-4 space-y-3 flex flex-col">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 class="text-xs font-orbitron font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck class="w-3.5 h-3.5" /> Foto Biometrik Sistem
                  </h4>
                  <p class="text-[10px] text-gray-400 font-mono mt-0.5">
                    {{ isCreateMode ? 'Untuk verifikasi keaslian akun internal (anti-smurf).' : 'Terkunci permanen & tidak dapat diubah.' }}
                  </p>
                </div>
                <div v-if="isCreateMode" class="inline-flex rounded-lg bg-black/60 border border-white/10 p-0.5 text-[10px] font-mono">
                  <button
                    type="button"
                    @click="bioInputMode = 'upload'; stopBioCamera()"
                    class="px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1"
                    :class="bioInputMode === 'upload' ? 'bg-cyan-500 text-black font-bold' : 'text-gray-400 hover:text-white'"
                  >
                    <Upload class="w-3 h-3" /> File
                  </button>
                  <button
                    type="button"
                    @click="bioInputMode = 'camera'"
                    class="px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1"
                    :class="bioInputMode === 'camera' ? 'bg-cyan-500 text-black font-bold' : 'text-gray-400 hover:text-white'"
                  >
                    <Camera class="w-3 h-3" /> Kamera
                  </button>
                </div>
                <span v-else class="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-gray-800 text-gray-400 border border-gray-700 flex items-center gap-1">
                  <Lock class="w-3 h-3" /> TERKUNCI
                </span>
              </div>

              <!-- Create Mode Controls -->
              <template v-if="isCreateMode">
                <div v-if="isBioCameraOpen" class="space-y-2">
                  <div class="relative rounded-xl overflow-hidden border border-cyan-500/40 bg-black aspect-video">
                    <video ref="bioVideoRef" autoplay playsinline muted class="w-full h-full object-cover"></video>
                  </div>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      @click="captureBioFromCamera"
                      class="flex-1 px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-orbitron font-bold text-xs cursor-pointer"
                    >
                      Ambil Foto
                    </button>
                    <button
                      type="button"
                      @click="stopBioCamera"
                      class="px-3 py-1.5 rounded-xl border border-gray-700 text-gray-300 text-xs cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>

                <div v-else class="flex items-center gap-3.5">
                  <div class="relative shrink-0 w-20 h-20 rounded-2xl overflow-hidden border-2 border-cyan-500/40 bg-gray-900 flex items-center justify-center">
                    <img
                      v-if="form.face_image_path"
                      :src="form.face_image_path"
                      alt="Biometric Preview"
                      class="w-full h-full object-cover"
                    />
                    <Camera v-else class="w-6 h-6 text-gray-600" />
                    <div
                      v-if="isUploadingBio"
                      class="absolute inset-0 bg-black/75 flex items-center justify-center"
                    >
                      <RefreshCw class="w-5 h-5 animate-spin text-cyan-400" />
                    </div>
                  </div>

                  <div class="flex-1 min-w-0 space-y-2">
                    <input
                      ref="bioFileInputRef"
                      type="file"
                      accept="image/*"
                      class="hidden"
                      @change="handleBioFileSelected"
                    />
                    <div class="flex flex-wrap gap-1.5">
                      <button
                        v-if="bioInputMode === 'upload'"
                        type="button"
                        @click="triggerBioUpload"
                        :disabled="isUploadingBio"
                        class="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-[11px] font-orbitron font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Upload class="w-3.5 h-3.5" />
                        <span>{{ isUploadingBio ? 'Mengunggah...' : 'Pilih Foto Biometrik' }}</span>
                      </button>
                      <button
                        v-else
                        type="button"
                        @click="openBioCamera"
                        :disabled="isUploadingBio"
                        class="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-[11px] font-orbitron font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Camera class="w-3.5 h-3.5" />
                        <span>Buka Kamera</span>
                      </button>
                      <button
                        v-if="form.face_image_path"
                        type="button"
                        @click="form.face_image_path = ''; bioCompressionStats = null"
                        class="px-2.5 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-mono transition cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                    <p v-if="bioCompressionStats" class="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                      <Sparkles class="w-3 h-3 shrink-0" />
                      WebP {{ bioCompressionStats.compressed }} (-{{ bioCompressionStats.reduction }}%)
                    </p>
                    <p v-if="bioUploadError" class="text-[10px] font-mono text-red-400">
                      {{ bioUploadError }}
                    </p>
                  </div>
                </div>
              </template>

              <!-- Edit Mode: Locked Read-only preview -->
              <div v-else class="flex items-center gap-3.5">
                <div class="w-20 h-20 rounded-2xl overflow-hidden border border-cyan-500/30 bg-gray-950 flex items-center justify-center shrink-0">
                  <img
                    v-if="form.face_image_path"
                    :src="form.face_image_path"
                    alt="Biometric Locked"
                    class="w-full h-full object-cover opacity-85"
                  />
                  <Camera v-else class="w-6 h-6 text-gray-600" />
                </div>
                <div class="text-[11px] font-mono text-gray-400 space-y-1">
                  <p v-if="form.face_image_path" class="text-emerald-400 font-bold">✓ Foto biometrik tersimpan</p>
                  <p v-else class="text-gray-500">Belum ada foto biometrik tersimpan</p>
                  <p class="text-[10px] text-gray-500">Demi keamanan verifikasi, foto biometrik hanya diisi saat registrasi/pembuatan awal.</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Section 2: Identitas Utama (Nickname + Nama + Date Picker DOB + Gender) -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-[11px] font-orbitron uppercase tracking-wider text-cyan-300 font-bold mb-1">
                Nickname AyoDance *
              </label>
              <div class="relative">
                <input
                  v-model="form.nickname"
                  type="text"
                  maxlength="50"
                  required
                  placeholder="Contoh: -RamsX5"
                  class="w-full px-3.5 py-2 pr-9 rounded-xl bg-black/60 border focus:outline-none text-cyan-200 font-orbitron font-bold text-xs"
                  :class="nicknameCheckStatus === 'duplicate' ? 'border-red-500' : (nicknameCheckStatus === 'available' ? 'border-emerald-500' : 'border-cyan-500/30 focus:border-cyan-400')"
                />
                <span v-if="isCheckingNickname" class="absolute right-3 top-1/2 -translate-y-1/2 text-cyan-400">
                  <RefreshCw class="w-3.5 h-3.5 animate-spin" />
                </span>
                <span v-else-if="nicknameCheckStatus === 'available'" class="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-400">
                  <Check class="w-4 h-4" />
                </span>
                <span v-else-if="nicknameCheckStatus === 'duplicate'" class="absolute right-3 top-1/2 -translate-y-1/2 text-red-400">
                  <AlertCircle class="w-4 h-4" />
                </span>
              </div>
              <p v-if="nicknameCheckStatus === 'duplicate'" class="text-[10px] text-red-400 font-mono mt-1">
                {{ nicknameCheckMessage }}
              </p>
              <p v-else-if="nicknameCheckStatus === 'available'" class="text-[10px] text-emerald-400 font-mono mt-1">
                Nickname tersedia
              </p>
              <p v-else class="text-[10px] text-gray-500 font-mono mt-1">
                Mengubah nickname di edit otomatis tercatat ke Riwayat Nickname.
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
                placeholder="Nama member..."
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
              />
            </div>

            <!-- Date Picker DOB (sama seperti /register) -->
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold flex items-center gap-1.5">
                  <Calendar class="w-3.5 h-3.5 text-cyan-400" /> Tanggal Lahir
                </label>
                <button
                  type="button"
                  @click="dobUseTextMode = !dobUseTextMode"
                  class="text-[10px] font-mono text-cyan-400 hover:underline cursor-pointer"
                >
                  {{ dobUseTextMode ? 'Pakai Date Picker' : 'Input Teks Manual' }}
                </button>
              </div>
              <input
                v-if="!dobUseTextMode"
                v-model="form.dob"
                type="date"
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none [color-scheme:dark]"
              />
              <input
                v-else
                v-model="form.dob"
                type="text"
                maxlength="50"
                placeholder="Contoh: 17 November atau 2001-11-17"
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none"
              />
              <p v-if="!dobUseTextMode && form.dob && !isIsoDateString(form.dob)" class="text-[10px] text-amber-300 font-mono mt-1">
                Tersimpan saat ini: "{{ form.dob }}" — pilih tanggal di atas untuk memperbarui.
              </p>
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

          <!-- Section 3: Wilayah Domisili 4 Tingkat (Select2 SearchableSelect persis /register) -->
          <div class="rounded-xl border border-cyan-500/20 bg-black/25 p-3.5 sm:p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-[11px] font-orbitron uppercase tracking-wider text-cyan-300 font-bold flex items-center gap-1.5">
                <MapPin class="w-3.5 h-3.5 text-cyan-400" /> Domisili &amp; Wilayah Indonesia (Searchable)
              </label>
              <span
                v-if="loadingWilayah.provinsi || loadingWilayah.kabupaten || loadingWilayah.kecamatan || loadingWilayah.desa"
                class="text-[10px] text-cyan-400 font-mono flex items-center gap-1"
              >
                <RefreshCw class="w-3 h-3 animate-spin" /> Memuat wilayah...
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SearchableSelect
                :model-value="selectedProvId"
                :options="provinces"
                label="Provinsi"
                placeholder="-- Cari & Pilih Provinsi --"
                :icon="MapPin"
                :loading="loadingWilayah.provinsi"
                :valid="Boolean(selectedProvId)"
                @change="onProvinceChange"
              />

              <SearchableSelect
                :model-value="selectedRegId"
                :options="regencies"
                label="Kabupaten / Kota"
                placeholder="-- Cari & Pilih Kab / Kota --"
                :icon="MapPin"
                :disabled="!selectedProvId"
                :loading="loadingWilayah.kabupaten"
                :valid="Boolean(selectedRegId)"
                @change="onRegencyChange"
              />

              <SearchableSelect
                :model-value="selectedDistId"
                :options="districts"
                label="Kecamatan"
                placeholder="-- Cari & Pilih Kecamatan --"
                :icon="MapPin"
                :disabled="!selectedRegId"
                :loading="loadingWilayah.kecamatan"
                :valid="Boolean(selectedDistId)"
                @change="onDistrictChange"
              />

              <SearchableSelect
                :model-value="selectedVillId"
                :options="villages"
                label="Kelurahan / Desa"
                placeholder="-- Cari & Pilih Kelurahan / Desa --"
                :icon="MapPin"
                :disabled="!selectedDistId"
                :loading="loadingWilayah.desa"
                :valid="Boolean(selectedVillId)"
                @change="onVillageChange"
              />
            </div>

            <div>
              <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">
                Ringkasan Domisili (Terisi otomatis dari pilihan wilayah di atas atau edit manual)
              </label>
              <input
                v-model="form.domisili"
                type="text"
                maxlength="100"
                placeholder="Contoh: Jakarta Barat / Petojo Selatan, Kec. Gambir, Jakarta Pusat"
                class="w-full px-3.5 py-2 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-cyan-200 font-mono text-xs outline-none"
              />
            </div>
          </div>

          <!-- Section 4: Kategori, Jabatan & Tester (SearchableSelect) -->
          <div class="rounded-xl border border-white/10 bg-black/25 p-3.5 sm:p-4 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-orbitron uppercase tracking-wider text-gray-300 font-bold">
                Kategori, Jabatan &amp; Penguji OT
              </span>
              <span v-if="!isLeadership" class="text-[10px] font-mono text-amber-400">
                {{ isCreateMode ? 'Otomatis: Member & Tester Anda' : 'Terkunci untuk Staff Tester' }}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Kategori</label>
                <select
                  v-model="form.category"
                  :disabled="!isLeadership"
                  class="w-full px-3 py-2.5 rounded-xl bg-[#070b13] border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none disabled:opacity-50"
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
                  class="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-gray-800 focus:border-cyan-400 text-white text-xs outline-none disabled:opacity-50"
                />
              </div>

              <div>
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Penguji OT (Tester)</label>
                <SearchableSelect
                  v-model="form.tester"
                  :options="testerOptions"
                  label="Tester OT"
                  placeholder="-- Cari & Pilih Tester --"
                  :icon="UserCheck"
                  :disabled="!isLeadership"
                  :valid="Boolean(form.tester)"
                />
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
                <label class="block text-[10px] font-mono text-gray-400 uppercase mb-1">Instagram (URL / Username)</label>
                <input
                  v-model="form.instagram"
                  type="text"
                  placeholder="https://instagram.com/... atau username"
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
              :disabled="isSaving || isUploadingAvatar || isUploadingBio"
              class="flex-1 sm:flex-initial px-4 py-2 rounded-xl border border-gray-700 text-gray-300 hover:text-white text-xs font-orbitron transition cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              @click="handleSubmit"
              :disabled="isSaving || isUploadingAvatar || isUploadingBio"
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
