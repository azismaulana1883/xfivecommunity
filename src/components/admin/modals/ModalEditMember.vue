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
  UserCheck,
  Mail,
  Phone,
  Send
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
const { createMember, updateMember, sendMemberCardEmail } = useAdminMembers();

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
  email: '',
  whatsapp: '',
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
      form.email = '';
      form.whatsapp = '';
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
      sendCardEmail.value = true;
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
      form.email = m.email || '';
      form.whatsapp = m.whatsapp || '';
      form.gender = m.gender || '-';
      sendCardEmail.value = false;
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

const sendCardEmail = ref(false);
const isSendingCardEmail = ref(false);

const handleQuickSendCardEmail = async () => {
  if (!props.member) return;
  const emailVal = form.email.trim();
  if (!emailVal || !emailVal.includes('@')) {
    saveError.value = 'Isi alamat email yang valid terlebih dahulu sebelum mengirim kartu E-KTP.';
    return;
  }
  saveError.value = '';
  isSendingCardEmail.value = true;
  const res = await sendMemberCardEmail(props.member.id, emailVal);
  isSendingCardEmail.value = false;
  if (res.success) {
    toast.success(res.message, 'E-KTP Terkirim');
    emit('updated');
  } else {
    saveError.value = res.message;
    toast.error(res.message, 'Gagal Kirim Email');
  }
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
    email: form.email.trim(),
    whatsapp: form.whatsapp.trim(),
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
    send_card_email: Boolean(sendCardEmail.value && form.email.trim()),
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
      class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
      @click.self="handleClose"
    >
      <div class="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-md border border-[#30363d] bg-[#161b22] shadow-2xl overflow-hidden">
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5 border-b border-[#30363d] bg-[#0d1117] shrink-0">
          <div class="flex items-start gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#58a6ff] shrink-0 mt-0.5">
              <UserPlus v-if="isCreateMode" class="w-4 h-4" />
              <UserCog v-else class="w-4 h-4" />
            </div>
            <div class="min-w-0">
              <h3 class="font-semibold text-sm sm:text-base text-[#e6edf3] truncate">
                {{ isCreateMode ? 'Tambah Member Manual' : 'Edit Data Member' }}
              </h3>
              <p v-if="isCreateMode" class="text-xs text-[#8b949e] truncate">
                Formulir registrasi admin (Foto Web + Foto Biometrik + Wilayah Indonesia)
              </p>
              <p v-else-if="props.member" class="text-xs text-[#8b949e] truncate">
                <span class="text-[#e6edf3] font-medium">{{ props.member.nickname }}</span>
                <span> ({{ props.member.name }})</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="handleClose"
            class="gh-btn w-7 h-7 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Body -->
        <form @submit.prevent="handleSubmit" class="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-4 bg-[#0d1117]">
          <!-- Code Fields -->
          <div v-if="isCreateMode" class="gh-card p-3.5 space-y-2.5">
            <div class="text-xs text-[#8b949e]">
              <strong class="text-[#e6edf3]">Kode Anggota &amp; Kunci Edit:</strong> Opsional — kosongkan untuk dibuat otomatis oleh sistem.
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-medium text-[#8b949e] mb-1">Member Code (Opsional)</label>
                <input
                  v-model="form.member_code"
                  type="text"
                  maxlength="50"
                  placeholder="Auto: X5-MEMBER-XXXXX"
                  class="gh-input w-full h-8 px-3 font-mono text-xs uppercase text-[#58a6ff]"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-[#8b949e] mb-1">Unique Edit Key (Opsional)</label>
                <input
                  v-model="form.unique_code_edit"
                  type="text"
                  maxlength="64"
                  placeholder="Auto: X5-EDIT-XXXXXXXX"
                  class="gh-input w-full h-8 px-3 font-mono text-xs uppercase text-[#d2a8ff]"
                />
              </div>
            </div>
          </div>

          <div v-else-if="props.member" class="gh-card p-3.5 space-y-2.5">
            <div class="flex items-start gap-2 text-xs text-[#8b949e]">
              <ShieldAlert class="w-4 h-4 text-[#d29922] shrink-0 mt-0.5" />
              <span>
                <strong class="text-[#e6edf3]">Data Terkunci:</strong> Member Code, Unique Edit Key, dan Foto Biometrik bersifat permanen dan tidak dapat diubah.
              </span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-[#0d1117] border border-[#30363d]">
                <span class="text-xs text-[#8b949e] flex items-center gap-1.5">
                  <Lock class="w-3.5 h-3.5 text-[#58a6ff]" /> Member Code
                </span>
                <code class="text-xs font-semibold text-[#58a6ff]">{{ props.member.member_code || '-' }}</code>
              </div>
              <div class="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-[#0d1117] border border-[#30363d]">
                <span class="text-xs text-[#8b949e] flex items-center gap-1.5">
                  <KeyRound class="w-3.5 h-3.5 text-[#d2a8ff]" /> Unique Edit Key
                </span>
                <code class="text-xs font-semibold text-[#d2a8ff]">{{ props.member.unique_code_edit || '-' }}</code>
              </div>
            </div>
          </div>

          <!-- Section 1: 2 Foto (Foto Profil Web & Foto Biometrik) -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- Card A: Foto Profil Web (Avatar) -->
            <div class="gh-card p-3.5 space-y-3 flex flex-col">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 class="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
                    <Camera class="w-3.5 h-3.5 text-[#d2a8ff]" /> Foto Profil Web (Avatar)
                  </h4>
                  <p class="text-[11px] text-[#8b949e] mt-0.5">
                    Tampil di website publik &amp; E-Passport.
                  </p>
                </div>
                <div class="inline-flex rounded-md bg-[#0d1117] border border-[#30363d] p-0.5 text-[11px]">
                  <button
                    type="button"
                    @click="avatarInputMode = 'upload'"
                    class="px-2 py-0.5 rounded transition cursor-pointer flex items-center gap-1"
                    :class="avatarInputMode === 'upload' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                  >
                    <Upload class="w-3 h-3" /> Upload
                  </button>
                  <button
                    type="button"
                    @click="avatarInputMode = 'url'"
                    class="px-2 py-0.5 rounded transition cursor-pointer flex items-center gap-1"
                    :class="avatarInputMode === 'url' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                  >
                    <LinkIcon class="w-3 h-3" /> URL
                  </button>
                </div>
              </div>

              <div class="flex items-center gap-3">
                <div class="relative shrink-0">
                  <img
                    :src="form.avatar || '/img/default-avatar.png'"
                    alt="Avatar Preview"
                    class="w-16 h-16 rounded-md object-cover border border-[#30363d] bg-[#0d1117]"
                  />
                  <div
                    v-if="isUploadingAvatar"
                    class="absolute inset-0 rounded-md bg-black/75 flex items-center justify-center"
                  >
                    <RefreshCw class="w-4 h-4 animate-spin text-[#58a6ff]" />
                  </div>
                </div>

                <div class="flex-1 min-w-0 space-y-1.5">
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
                        class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Upload class="w-3.5 h-3.5 text-[#58a6ff]" />
                        <span>{{ isUploadingAvatar ? 'Mengunggah...' : 'Pilih Foto Web' }}</span>
                      </button>
                      <button
                        v-if="form.avatar"
                        type="button"
                        @click="syncBgWithAvatar"
                        class="gh-btn h-8 px-2 text-xs cursor-pointer"
                      >
                        = BG
                      </button>
                    </div>
                    <p v-if="avatarCompressionStats" class="text-[11px] font-mono text-[#3fb950] flex items-center gap-1">
                      <Sparkles class="w-3 h-3 shrink-0" />
                      WebP {{ avatarCompressionStats.compressed }} (-{{ avatarCompressionStats.reduction }}%)
                    </p>
                    <p v-if="avatarUploadError" class="text-[11px] text-[#f85149]">
                      {{ avatarUploadError }}
                    </p>
                  </div>

                  <div v-else>
                    <input
                      v-model="form.avatar"
                      type="text"
                      placeholder="https://... atau /uploads/avatars/..."
                      class="gh-input w-full h-8 px-2.5 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              <div class="mt-auto pt-1">
                <label class="block text-[11px] text-[#8b949e] mb-1">URL Background Profil (Opsional)</label>
                <input
                  v-model="form.bgImage"
                  type="text"
                  placeholder="URL gambar background profil / E-Passport"
                  class="gh-input w-full h-8 px-2.5 text-xs font-mono"
                />
              </div>
            </div>

            <!-- Card B: Foto Biometrik (Editable ONLY in create mode, locked in edit mode) -->
            <div class="gh-card p-3.5 space-y-3 flex flex-col">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 class="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
                    <ShieldCheck class="w-3.5 h-3.5 text-[#58a6ff]" /> Foto Biometrik Sistem
                  </h4>
                  <p class="text-[11px] text-[#8b949e] mt-0.5">
                    {{ isCreateMode ? 'Untuk verifikasi keaslian akun internal.' : 'Terkunci permanen & tidak dapat diubah.' }}
                  </p>
                </div>
                <div v-if="isCreateMode" class="inline-flex rounded-md bg-[#0d1117] border border-[#30363d] p-0.5 text-[11px]">
                  <button
                    type="button"
                    @click="bioInputMode = 'upload'; stopBioCamera()"
                    class="px-2 py-0.5 rounded transition cursor-pointer flex items-center gap-1"
                    :class="bioInputMode === 'upload' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                  >
                    <Upload class="w-3 h-3" /> File
                  </button>
                  <button
                    type="button"
                    @click="bioInputMode = 'camera'"
                    class="px-2 py-0.5 rounded transition cursor-pointer flex items-center gap-1"
                    :class="bioInputMode === 'camera' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                  >
                    <Camera class="w-3 h-3" /> Kamera
                  </button>
                </div>
                <span v-else class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#21262d] text-[#8b949e] border border-[#30363d] inline-flex items-center gap-1">
                  <Lock class="w-3 h-3" /> Terkunci
                </span>
              </div>

              <!-- Create Mode Controls -->
              <template v-if="isCreateMode">
                <div v-if="isBioCameraOpen" class="space-y-2">
                  <div class="relative rounded-md overflow-hidden border border-[#30363d] bg-black aspect-video">
                    <video ref="bioVideoRef" autoplay playsinline muted class="w-full h-full object-cover"></video>
                  </div>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      @click="captureBioFromCamera"
                      class="gh-btn-primary flex-1 h-8 px-3 text-xs cursor-pointer"
                    >
                      Ambil Foto
                    </button>
                    <button
                      type="button"
                      @click="stopBioCamera"
                      class="gh-btn h-8 px-3 text-xs cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>

                <div v-else class="flex items-center gap-3">
                  <div class="relative shrink-0 w-16 h-16 rounded-md overflow-hidden border border-[#30363d] bg-[#0d1117] flex items-center justify-center">
                    <img
                      v-if="form.face_image_path"
                      :src="form.face_image_path"
                      alt="Biometric Preview"
                      class="w-full h-full object-cover"
                    />
                    <Camera v-else class="w-5 h-5 text-[#6e7681]" />
                    <div
                      v-if="isUploadingBio"
                      class="absolute inset-0 bg-black/75 flex items-center justify-center"
                    >
                      <RefreshCw class="w-4 h-4 animate-spin text-[#58a6ff]" />
                    </div>
                  </div>

                  <div class="flex-1 min-w-0 space-y-1.5">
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
                        class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Upload class="w-3.5 h-3.5 text-[#58a6ff]" />
                        <span>{{ isUploadingBio ? 'Mengunggah...' : 'Pilih Foto Biometrik' }}</span>
                      </button>
                      <button
                        v-else
                        type="button"
                        @click="openBioCamera"
                        :disabled="isUploadingBio"
                        class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Camera class="w-3.5 h-3.5 text-[#58a6ff]" />
                        <span>Buka Kamera</span>
                      </button>
                      <button
                        v-if="form.face_image_path"
                        type="button"
                        @click="form.face_image_path = ''; bioCompressionStats = null"
                        class="gh-btn-danger h-8 px-2 text-xs cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                    <p v-if="bioCompressionStats" class="text-[11px] font-mono text-[#3fb950] flex items-center gap-1">
                      <Sparkles class="w-3 h-3 shrink-0" />
                      WebP {{ bioCompressionStats.compressed }} (-{{ bioCompressionStats.reduction }}%)
                    </p>
                    <p v-if="bioUploadError" class="text-[11px] text-[#f85149]">
                      {{ bioUploadError }}
                    </p>
                  </div>
                </div>
              </template>

              <!-- Edit Mode: Locked Read-only preview -->
              <div v-else class="flex items-center gap-3">
                <div class="w-16 h-16 rounded-md overflow-hidden border border-[#30363d] bg-[#0d1117] flex items-center justify-center shrink-0">
                  <img
                    v-if="form.face_image_path"
                    :src="form.face_image_path"
                    alt="Biometric Locked"
                    class="w-full h-full object-cover opacity-85"
                  />
                  <Camera v-else class="w-5 h-5 text-[#6e7681]" />
                </div>
                <div class="text-xs text-[#8b949e] space-y-1">
                  <p v-if="form.face_image_path" class="text-[#3fb950] font-medium">✓ Foto biometrik tersimpan</p>
                  <p v-else class="text-[#8b949e]">Belum ada foto biometrik tersimpan</p>
                  <p class="text-[11px] text-[#6e7681]">Hanya diisi saat registrasi atau pembuatan member awal.</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Section 2: Identitas Utama (Nickname + Nama + Date Picker DOB + Gender) -->
          <div class="gh-card p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1">
                Nickname AyoDance *
              </label>
              <div class="relative">
                <input
                  v-model="form.nickname"
                  type="text"
                  maxlength="50"
                  required
                  placeholder="Contoh: -RamsX5"
                  class="gh-input w-full h-9 px-3 pr-9 font-semibold text-xs"
                  :class="nicknameCheckStatus === 'duplicate' ? '!border-[#f85149]' : (nicknameCheckStatus === 'available' ? '!border-[#3fb950]' : '')"
                />
                <span v-if="isCheckingNickname" class="absolute right-3 top-1/2 -translate-y-1/2 text-[#58a6ff]">
                  <RefreshCw class="w-3.5 h-3.5 animate-spin" />
                </span>
                <span v-else-if="nicknameCheckStatus === 'available'" class="absolute right-3 top-1/2 -translate-y-1/2 text-[#3fb950]">
                  <Check class="w-4 h-4" />
                </span>
                <span v-else-if="nicknameCheckStatus === 'duplicate'" class="absolute right-3 top-1/2 -translate-y-1/2 text-[#f85149]">
                  <AlertCircle class="w-4 h-4" />
                </span>
              </div>
              <p v-if="nicknameCheckStatus === 'duplicate'" class="text-[11px] text-[#f85149] mt-1">
                {{ nicknameCheckMessage }}
              </p>
              <p v-else-if="nicknameCheckStatus === 'available'" class="text-[11px] text-[#3fb950] mt-1">
                Nickname tersedia
              </p>
              <p v-else class="text-[11px] text-[#6e7681] mt-1">
                Perubahan nickname tercatat otomatis ke Riwayat Nickname.
              </p>
            </div>

            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1">
                Nama Lengkap / Panggilan *
              </label>
              <input
                v-model="form.name"
                type="text"
                maxlength="100"
                required
                placeholder="Nama member..."
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <!-- Date Picker DOB -->
            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="text-xs font-medium text-[#e6edf3] flex items-center gap-1.5">
                  <Calendar class="w-3.5 h-3.5 text-[#8b949e]" /> Tanggal Lahir
                </label>
                <button
                  type="button"
                  @click="dobUseTextMode = !dobUseTextMode"
                  class="text-[11px] text-[#58a6ff] hover:underline cursor-pointer"
                >
                  {{ dobUseTextMode ? 'Pakai Date Picker' : 'Input Teks Manual' }}
                </button>
              </div>
              <input
                v-if="!dobUseTextMode"
                v-model="form.dob"
                type="date"
                class="gh-input w-full h-9 px-3 text-xs [color-scheme:dark]"
              />
              <input
                v-else
                v-model="form.dob"
                type="text"
                maxlength="50"
                placeholder="Contoh: 17 November atau 2001-11-17"
                class="gh-input w-full h-9 px-3 text-xs"
              />
              <p v-if="!dobUseTextMode && form.dob && !isIsoDateString(form.dob)" class="text-[11px] text-[#e3b341] mt-1">
                Tersimpan saat ini: "{{ form.dob }}" — pilih tanggal di atas untuk memperbarui.
              </p>
            </div>

            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1">
                Gender
              </label>
              <select
                v-model="form.gender"
                class="gh-input w-full h-9 px-3 text-xs cursor-pointer"
              >
                <option value="-">- Tidak Ditentukan -</option>
                <option value="male">Laki-laki (Male)</option>
                <option value="female">Perempuan (Female)</option>
              </select>
            </div>

            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1 flex items-center gap-1.5">
                <Mail class="w-3.5 h-3.5 text-[#58a6ff]" /> Email Member
              </label>
              <input
                v-model="form.email"
                type="email"
                maxlength="150"
                placeholder="email@contoh.com (untuk E-KTP Digital)"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1 flex items-center gap-1.5">
                <Phone class="w-3.5 h-3.5 text-[#3fb950]" /> Nomor WhatsApp
              </label>
              <input
                v-model="form.whatsapp"
                type="text"
                maxlength="40"
                placeholder="628xxxxxxxxxx"
                class="gh-input w-full h-9 px-3 text-xs font-mono"
              />
            </div>
          </div>

          <!-- Section 3: Wilayah Domisili 4 Tingkat -->
          <div class="gh-card p-3.5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
                <MapPin class="w-3.5 h-3.5 text-[#58a6ff]" /> Domisili &amp; Wilayah Indonesia (Searchable)
              </label>
              <span
                v-if="loadingWilayah.provinsi || loadingWilayah.kabupaten || loadingWilayah.kecamatan || loadingWilayah.desa"
                class="text-[11px] text-[#58a6ff] flex items-center gap-1"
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
              <label class="block text-[11px] text-[#8b949e] mb-1">
                Ringkasan Domisili (Terisi otomatis dari wilayah di atas atau edit manual)
              </label>
              <input
                v-model="form.domisili"
                type="text"
                maxlength="100"
                placeholder="Contoh: Jakarta Barat"
                class="gh-input w-full h-9 px-3 text-xs font-mono"
              />
            </div>
          </div>

          <!-- Section 4: Kategori, Jabatan & Tester -->
          <div class="gh-card p-3.5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-[#e6edf3]">
                Kategori, Jabatan &amp; Penguji OT
              </span>
              <span v-if="!isLeadership" class="text-[11px] text-[#e3b341]">
                {{ isCreateMode ? 'Otomatis: Member & Tester Anda' : 'Terkunci untuk Staff Tester' }}
              </span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div>
                <label class="block text-[11px] text-[#8b949e] mb-1">Kategori</label>
                <select
                  v-model="form.category"
                  :disabled="!isLeadership"
                  class="gh-input w-full h-9 px-3 text-xs disabled:opacity-50"
                >
                  <option value="member">Member</option>
                  <option value="core member">Core Member</option>
                  <option value="dewan staff">Dewan Staff</option>
                  <option value="alumni">Alumni</option>
                </select>
              </div>

              <div>
                <label class="block text-[11px] text-[#8b949e] mb-1">Jabatan / Title</label>
                <input
                  v-model="form.title"
                  type="text"
                  maxlength="100"
                  :disabled="!isLeadership"
                  placeholder="Member / Staff Community / Leader"
                  class="gh-input w-full h-9 px-3 text-xs disabled:opacity-50"
                />
              </div>

              <div>
                <label class="block text-[11px] text-[#8b949e] mb-1">Penguji OT (Tester)</label>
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
              <label v-if="isLeadership" class="inline-flex items-center gap-2 text-xs text-[#e6edf3] cursor-pointer">
                <input v-model="form.verified" type="checkbox" class="accent-[#238636] w-4 h-4 rounded" />
                <span>Status Terverifikasi (Verified)</span>
              </label>

              <label class="inline-flex items-center gap-2 text-xs text-[#e6edf3] cursor-pointer">
                <input v-model="form.can_edit_full" type="checkbox" class="accent-[#2f81f7] w-4 h-4 rounded" />
                <span>Izinkan Member Edit Profil Penuh Mandiri</span>
              </label>
            </div>
          </div>

          <!-- Section 5: Bio, Quote & Sosial Media -->
          <div class="gh-card p-3.5 space-y-3">
            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1">
                Quote Profil
              </label>
              <input
                v-model="form.quote"
                type="text"
                maxlength="255"
                placeholder="Quote singkat member..."
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1">
                Deskripsi / Bio Lengkap
              </label>
              <textarea
                v-model="form.description"
                rows="3"
                placeholder="Deskripsi profil member..."
                class="gh-input w-full p-3 text-xs resize-none"
              ></textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block text-[11px] text-[#8b949e] mb-1">Instagram (URL / Username)</label>
                <input
                  v-model="form.instagram"
                  type="text"
                  placeholder="https://instagram.com/... atau username"
                  class="gh-input w-full h-8 px-2.5 text-xs"
                />
              </div>
              <div>
                <label class="block text-[11px] text-[#8b949e] mb-1">Facebook URL</label>
                <input
                  v-model="form.facebook"
                  type="text"
                  placeholder="https://facebook.com/..."
                  class="gh-input w-full h-8 px-2.5 text-xs"
                />
              </div>
              <div>
                <label class="block text-[11px] text-[#8b949e] mb-1">Twitter / X URL</label>
                <input
                  v-model="form.twitter"
                  type="text"
                  placeholder="https://x.com/..."
                  class="gh-input w-full h-8 px-2.5 text-xs"
                />
              </div>
            </div>
          </div>

          <!-- Section 6: Pengiriman Kartu Member Digital (E-KTP & E-Passport) -->
          <div class="gh-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label class="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                v-model="sendCardEmail"
                type="checkbox"
                :disabled="!form.email.trim()"
                class="mt-0.5 rounded border-[#30363d] bg-[#0d1117] text-[#58a6ff] focus:ring-0 disabled:opacity-40"
              />
              <div>
                <div class="text-xs font-medium text-[#e6edf3]">
                  Kirim Kartu Member (E-KTP Digital &amp; Kunci Edit) ke Email setelah simpan
                </div>
                <div class="text-[11px] text-[#8b949e] mt-0.5">
                  {{ form.email.trim() ? `Akan dikirim ke: ${form.email.trim()}` : 'Isi kolom Email Member di atas untuk mengaktifkan pengiriman.' }}
                </div>
              </div>
            </label>

            <button
              v-if="!isCreateMode && props.member"
              type="button"
              @click="handleQuickSendCardEmail"
              :disabled="isSendingCardEmail || !form.email.trim()"
              class="gh-btn h-8 px-3 text-xs inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-[#58a6ff] border-[#58a6ff]/40 hover:bg-[#58a6ff]/10"
            >
              <RefreshCw v-if="isSendingCardEmail" class="w-3.5 h-3.5 animate-spin" />
              <Send v-else class="w-3.5 h-3.5" />
              <span>{{ isSendingCardEmail ? 'Mengirim...' : 'Kirim E-KTP Sekarang' }}</span>
            </button>
          </div>

          <div
            v-if="saveError"
            class="p-3 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs"
          >
            {{ saveError }}
          </div>
        </form>

        <!-- Footer -->
        <div class="flex flex-col-reverse sm:flex-row items-center justify-between gap-2.5 px-4 py-3 sm:px-5 border-t border-[#30363d] bg-[#161b22] shrink-0">
          <span class="text-xs text-[#8b949e] flex items-center gap-1.5">
            <CheckCircle2 class="w-3.5 h-3.5 text-[#3fb950]" />
            Perubahan langsung sinkron ke publik &amp; E-Passport
          </span>
          <div class="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              @click="handleClose"
              :disabled="isSaving || isUploadingAvatar || isUploadingBio"
              class="gh-btn flex-1 sm:flex-initial h-8 px-4 text-xs cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              @click="handleSubmit"
              :disabled="isSaving || isUploadingAvatar || isUploadingBio"
              class="gh-btn-primary flex-1 sm:flex-initial h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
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
