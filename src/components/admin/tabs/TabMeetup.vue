<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue';
import {
  Search,
  Plus,
  RefreshCw,
  Users,
  Check,
  Trash2,
  Calendar,
  MapPin,
  Sparkles,
  Upload,
  AlertTriangle,
  QrCode,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  UserPlus
} from 'lucide-vue-next';
import * as XLSX from 'xlsx';
import {
  useAdminMeetups,
  type MeetupItem,
  type MeetupAttendanceItem,
  type MeetupCategory,
  type MeetupMemberLookupItem
} from '@/composables/admin/useAdminMeetups';
import { formatDate } from '@/utils/admin/adminFormatters';
import { compressBannerImage, formatFileSize } from '@/utils/imageCompressor';
import { useToast } from '@/composables/useToast';
import { useConfirm } from '@/composables/useConfirm';
import { adminApi } from '@/utils/admin/adminApi';
import MultiSearchSelect, { type MultiSelectOption, type MultiSelectPreset } from '@/components/MultiSearchSelect.vue';
import { ALL_INDONESIA_REGENCIES } from '@/data/indonesiaRegencies';
import { useAdminAuth } from '@/composables/admin/useAdminAuth';

const toast = useToast();
const { confirm: confirmModal } = useConfirm();
const { currentUser } = useAdminAuth();
const {
  meetupsList,
  loadingMeetups,
  fetchMeetups,
  saveMeetup,
  updateMeetup,
  approveExpUp,
  rejectExpUp,
  finalizeMeetup,
  deleteMeetup,
  fetchAttendances,
  updateAttendanceStatus,
  searchVerifiedMembersForMeetup,
  parseMapsLink
} = useAdminMeetups();

const canApproveExpUp = computed(() => {
  const role = (currentUser.role || '').toLowerCase().trim();
  return ['superadmin', 'owner', 'leader', 'vice_leader', 'vice'].includes(role);
});

const canManageManualAttendance = computed(() => {
  const role = (currentUser.role || '').toLowerCase().trim();
  return [
    'superadmin',
    'owner',
    'admin',
    'leader',
    'vice_leader',
    'vice',
    'staff_meet',
    'staff_meetup'
  ].includes(role);
});

const meetupSearch = ref('');
const meetupRegionFilter = ref('all');
const meetupCategoryFilter = ref<'all' | MeetupCategory>('all');
const addMeetupModalOpen = ref(false);
const meetupModalMode = ref<'create' | 'edit'>('create');
const editingMeetupId = ref<number | null>(null);
const editingOriginalCategory = ref<MeetupCategory>('MEETUP');
const editingOriginalStatus = ref<MeetupItem['status']>('ACTIVE');
const isSavingMeetup = ref(false);
const meetupFormError = ref('');
const meetupBannerMode = ref<'url' | 'upload'>('url');
const isUploadingMeetupBanner = ref(false);
const meetupBannerDragOver = ref(false);
const meetupBannerError = ref('');
const meetupBannerCompressionStats = ref<{
  original: string;
  compressed: string;
  reduction: number;
} | null>(null);

const monitorMeetupModalOpen = ref(false);
const selectedMeetup = ref<MeetupItem | null>(null);
const loadingAttendances = ref(false);
const attendancesList = ref<MeetupAttendanceItem[]>([]);
const attendanceStatusFilter = ref('all');
const attendanceSearchQuery = ref('');
const attendancePage = ref(1);
const attendancePageSize = 10;
const isFinalizingMeetup = ref(false);

// State: Input Presensi Manual (Lupa Absen) & Remark Wajib
const manualAttModalOpen = ref(false);
const manualAttMode = ref<'add' | 'edit'>('add');
const manualAttSearchQuery = ref('');
const manualAttSearchResults = ref<MeetupMemberLookupItem[]>([]);
const isSearchingManualMembers = ref(false);
const selectedManualMember = ref<MeetupMemberLookupItem | null>(null);
const manualAttForm = reactive({
  status: 'HADIR' as 'HADIR' | 'IZIN' | 'TIDAK_HADIR',
  remark: ''
});
const manualAttError = ref('');
const isSavingManualAtt = ref(false);
let manualMemberSearchTimer: ReturnType<typeof setTimeout> | null = null;

const QUICK_MANUAL_REMARKS = [
  'Hadir di lokasi, lupa scan QR saat acara',
  'Hadir di lokasi, kendala GPS / sinyal HP bermasalah',
  'Hadir menyusul / HP lowbat saat sesi absensi',
  'Izin berhalangan (konfirmasi langsung ke Staff)'
];

const qrModalOpen = ref(false);
const qrMeetup = ref<MeetupItem | null>(null);

const isParsingMapsLink = ref(false);
const mapsParseFeedback = ref<{ type: 'success' | 'error'; message: string } | null>(null);
const isDetectingAdminGps = ref(false);
const meetupDateInputRef = ref<HTMLInputElement | null>(null);

const getLocalTodayDate = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Opsi Lengkap Kota / Kabupaten Seluruh Indonesia (Daerah Tingkat II Kemendagri / Pemprov)
const regionOptions = ref<MultiSelectOption[]>(ALL_INDONESIA_REGENCIES);

const regionPresets: MultiSelectPreset[] = [
  { label: '+ Jabodetabek', values: ['JAKARTA', 'KOTA BOGOR', 'KABUPATEN BOGOR', 'KOTA DEPOK', 'TANGERANG', 'BEKASI'] },
  { label: '+ Jakarta - Tangerang', values: ['JAKARTA', 'TANGERANG'] },
  { label: '+ Bekasi - Depok', values: ['BEKASI', 'KOTA DEPOK'] },
  { label: '+ Bogor - Depok', values: ['BOGOR', 'KOTA DEPOK'] },
  { label: '+ Medan & Sumut', values: ['KOTA MEDAN', 'KOTA BINJAI', 'KABUPATEN DELI SERDANG'] },
  { label: '+ Palembang & Sumsel', values: ['KOTA PALEMBANG'] },
  { label: '+ Bandung Raya', values: ['BANDUNG', 'KOTA CIMAHI'] },
  { label: '+ Surabaya & Sidoarjo', values: ['SURABAYA'] },
  { label: '+ Akbar (Nasional)', values: ['NASIONAL'] },
];

const selectedRegions = ref<string[]>(['TANGERANG']);

const onSelectedRegionsChange = (vals: string[]) => {
  meetupForm.region = vals.join(', ') || 'TANGERANG';
};

const meetupForm = reactive({
  title: '',
  category: 'MEETUP' as MeetupCategory,
  status: 'ACTIVE' as MeetupItem['status'],
  meetup_date: getLocalTodayDate(),
  start_time: '14:00',
  end_time: '18:00',
  region: 'TANGERANG',
  location_name: '',
  banner_image: '',
  maps_url: '',
  latitude: -6.2412,
  longitude: 106.6212,
  radius_meters: 10,
  description: '',
  has_exp_up: false,
  exp_multiplier: 2.0,
  exp_up_note: '',
});

const getNormalizedCategory = (cat?: string | null): MeetupCategory => {
  return String(cat || '').toUpperCase().trim() === 'NONGKRONG' ? 'NONGKRONG' : 'MEETUP';
};

const toDateInputValue = (raw?: string | null) => {
  if (!raw) return getLocalTodayDate();
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return getLocalTodayDate();
};

onMounted(() => {
  if (meetupsList.value.length === 0) {
    fetchMeetups();
  }
});

const filteredMeetups = computed(() => {
  let list = meetupsList.value;
  if (meetupCategoryFilter.value !== 'all') {
    list = list.filter((m) => getNormalizedCategory(m.category) === meetupCategoryFilter.value);
  }
  if (meetupRegionFilter.value !== 'all') {
    const f = meetupRegionFilter.value.toUpperCase();
    list = list.filter((m) => {
      if (!m.region) return false;
      const upper = m.region.toUpperCase();
      if (upper.includes('NASIONAL') || upper.includes('SEMUA')) return true;
      const arr = upper.split(',').map((s) => s.trim());
      if (arr.includes('BOGOR-DEPOK') && (f === 'BOGOR' || f === 'DEPOK')) return true;
      return arr.includes(f);
    });
  }
  if (meetupSearch.value.trim()) {
    const q = meetupSearch.value.toLowerCase().trim();
    list = list.filter(
      (m) =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.location_name || '').toLowerCase().includes(q) ||
        (m.region || '').toLowerCase().includes(q)
    );
  }
  return list;
});

const filteredAttendances = computed(() => {
  let list = attendancesList.value;
  if (attendanceStatusFilter.value !== 'all') {
    list = list.filter((a) => a.status === attendanceStatusFilter.value);
  }
  if (attendanceSearchQuery.value.trim()) {
    const q = attendanceSearchQuery.value.toLowerCase().trim();
    list = list.filter(
      (a) =>
        (a.member_code || '').toLowerCase().includes(q) ||
        (a.member_name || '').toLowerCase().includes(q) ||
        (a.nickname || '').toLowerCase().includes(q) ||
        (a.member_domisili || '').toLowerCase().includes(q)
    );
  }
  return list;
});

const attendanceTotalPages = computed(() => {
  return Math.ceil(filteredAttendances.value.length / attendancePageSize) || 1;
});

const paginatedAttendances = computed(() => {
  const start = (attendancePage.value - 1) * attendancePageSize;
  return filteredAttendances.value.slice(start, start + attendancePageSize);
});

watch([attendanceStatusFilter, attendanceSearchQuery], () => {
  attendancePage.value = 1;
});

const openMeetupDatePicker = () => {
  if (meetupDateInputRef.value) {
    try {
      if (typeof (meetupDateInputRef.value as any).showPicker === 'function') {
        (meetupDateInputRef.value as any).showPicker();
      } else {
        meetupDateInputRef.value.focus();
      }
    } catch {
      meetupDateInputRef.value?.focus();
    }
  }
};

const setQuickMeetupDate = (offsetDays: number | 'next-sat' | 'next-sun') => {
  const d = new Date();
  if (typeof offsetDays === 'number') {
    d.setDate(d.getDate() + offsetDays);
  } else if (offsetDays === 'next-sat') {
    const day = d.getDay();
    const diff = (6 - day + 7) % 7 || 7;
    d.setDate(d.getDate() + diff);
  } else if (offsetDays === 'next-sun') {
    const day = d.getDay();
    const diff = (7 - day) % 7 || 7;
    d.setDate(d.getDate() + diff);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  meetupForm.meetup_date = `${year}-${month}-${day}`;
};

const openAddMeetupModal = () => {
  meetupModalMode.value = 'create';
  editingMeetupId.value = null;
  editingOriginalCategory.value = 'MEETUP';
  editingOriginalStatus.value = 'ACTIVE';
  meetupForm.title = '';
  meetupForm.category = 'MEETUP';
  meetupForm.status = 'ACTIVE';
  meetupForm.meetup_date = getLocalTodayDate();
  meetupForm.start_time = '14:00';
  meetupForm.end_time = '18:00';
  meetupForm.region = 'TANGERANG';
  selectedRegions.value = ['TANGERANG'];
  meetupForm.location_name = '';
  meetupForm.banner_image = '';
  meetupForm.maps_url = '';
  meetupForm.latitude = -6.2412;
  meetupForm.longitude = 106.6212;
  meetupForm.radius_meters = 10;
  meetupForm.description = '';
  meetupForm.has_exp_up = false;
  meetupForm.exp_multiplier = 2.0;
  meetupForm.exp_up_note = '';
  meetupFormError.value = '';
  mapsParseFeedback.value = null;
  meetupBannerMode.value = 'url';
  meetupBannerError.value = '';
  meetupBannerCompressionStats.value = null;
  addMeetupModalOpen.value = true;
};

const openEditMeetupModal = (m: MeetupItem) => {
  const cat = getNormalizedCategory(m.category);
  meetupModalMode.value = 'edit';
  editingMeetupId.value = m.id;
  editingOriginalCategory.value = cat;
  editingOriginalStatus.value = m.status;
  meetupForm.title = m.title || '';
  meetupForm.category = cat;
  meetupForm.status = m.status || 'ACTIVE';
  meetupForm.meetup_date = toDateInputValue(m.meetup_date);
  meetupForm.start_time = m.start_time || '14:00';
  meetupForm.end_time = m.end_time || '18:00';
  const parsedRegions = (m.region || 'TANGERANG')
    .split(',')
    .map((r) => r.trim().toUpperCase())
    .filter(Boolean);
  selectedRegions.value = parsedRegions.length > 0 ? parsedRegions : ['TANGERANG'];
  meetupForm.region = selectedRegions.value.join(', ');
  meetupForm.location_name = m.location_name || '';
  meetupForm.banner_image = m.banner_image || '';
  meetupForm.maps_url = m.maps_url || '';
  meetupForm.latitude = Number(m.latitude) || -6.2412;
  meetupForm.longitude = Number(m.longitude) || 106.6212;
  meetupForm.radius_meters = Number(m.radius_meters) || 10;
  meetupForm.description = m.description || '';
  meetupForm.has_exp_up = Boolean(m.has_exp_up);
  meetupForm.exp_multiplier = Number(m.exp_multiplier) || 2.0;
  meetupForm.exp_up_note = m.exp_up_note || '';
  meetupFormError.value = '';
  mapsParseFeedback.value = null;
  meetupBannerMode.value = 'url';
  meetupBannerError.value = '';
  meetupBannerCompressionStats.value = null;
  addMeetupModalOpen.value = true;
};

const handleMeetupBannerFileSelect = async (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (file) {
    await processAndUploadMeetupBanner(file);
  }
};

const handleMeetupBannerDrop = async (e: DragEvent) => {
  meetupBannerDragOver.value = false;
  const file = e.dataTransfer?.files?.[0];
  if (file) {
    await processAndUploadMeetupBanner(file);
  }
};

const processAndUploadMeetupBanner = async (file: File) => {
  if (!file.type.startsWith('image/')) {
    meetupBannerError.value = 'File yang dipilih harus berupa gambar (JPG, PNG, WebP).';
    return;
  }

  isUploadingMeetupBanner.value = true;
  meetupBannerError.value = '';

  try {
    const compressed = await compressBannerImage(file, 1280, 720, 0.8);
    meetupBannerCompressionStats.value = {
      original: formatFileSize(compressed.originalSize),
      compressed: formatFileSize(compressed.compressedSize),
      reduction: compressed.reductionPercentage,
    };
    const formData = new FormData();
    formData.append('banner', compressed.file);

    const res = await adminApi.post('/api/v1/meetups/upload-banner', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    if (res.data?.success && res.data?.url) {
      meetupForm.banner_image = res.data.url;
    } else {
      meetupBannerError.value = res.data?.message || 'Gagal mengunggah banner meetup.';
    }
  } catch (err: any) {
    console.error('Error compress & upload meetup banner:', err);
    meetupBannerError.value =
      err.response?.data?.message || err.message || 'Terjadi kesalahan saat memproses banner meetup.';
  } finally {
    isUploadingMeetupBanner.value = false;
  }
};

const resetMeetupBanner = () => {
  meetupForm.banner_image = '';
  meetupBannerCompressionStats.value = null;
  meetupBannerError.value = '';
};

const insertMeetupDescriptionTemplate = (type: 'ketentuan' | 'dresscode' | 'rundown') => {
  let template = '';
  if (type === 'ketentuan') {
    if (meetupForm.category === 'NONGKRONG') {
      template = `\n\n☕ KETENTUAN NONGKRONG SANTAI & POINT:\n- Bersifat kumpul santai / opsional bagi seluruh member.\n- Kehadiran tetap bernilai +1 Point Keaktifan Komunitas & +EXP.\n- Member yang berhalangan hadir TETAP AMAN (0 Point, tidak dikenakan penalti minus).`;
    } else {
      template = `\n\n⚠️ KETENTUAN KEHADIRAN & POINT MEETUP:\n- Wajib hadir bagi seluruh member regional sesuai agenda.\n- Kehadiran bernilai +1 Point Keaktifan Komunitas.\n- Member yang mangkir / tidak hadir tanpa konfirmasi dikenakan penalti -1 Point.\n- Izin dinas / sakit wajib konfirmasi ke staff sebelum acara dimulai (Dispensasi 0 Point).`;
    }
  } else if (type === 'dresscode') {
    template = `\n\n👕 DRESSCODE & ATURAN:\n- Pakaian bebas, rapi, dan sopan (Kaos Komunitas XFIVE sangat disarankan).\n- Dilarang membawa senjata tajam / miras / zat terlarang.\n- Menjaga nama baik komunitas XFIVE dan kebersihan venue.`;
  } else if (type === 'rundown') {
    template = `\n\n🕒 ESTIMASI SUSUNAN ACARA (RUNDOWN):\n- 14:00 - 14:30: Kumpul, registrasi & scan QR presensi GPS\n- 14:30 - 16:00: Main bareng / Billing santai / Fun mini tournament\n- 16:00 - 17:00: Sesi sharing, evaluasi komunitas & foto dokumentasi bersama\n- 17:00 - 18:00: Ramah tamah, makan bareng & penutupan`;
  }

  if (meetupForm.description && meetupForm.description.trim()) {
    meetupForm.description += template;
  } else {
    meetupForm.description = template.trim();
  }
};

const handleParseMapsLink = async () => {
  const url = meetupForm.maps_url.trim();
  if (!url) {
    mapsParseFeedback.value = {
      type: 'error',
      message: 'Masukkan tautan Google Maps terlebih dahulu (bisa link share maps.app.goo.gl atau URL browser).',
    };
    return;
  }

  isParsingMapsLink.value = true;
  mapsParseFeedback.value = null;

  try {
    const res = await parseMapsLink(url);
    if (res?.success) {
      const { name, latitude, longitude, region, maps_url } = res.data || {};
      if (name) meetupForm.location_name = name;
      if (latitude) meetupForm.latitude = latitude;
      if (longitude) meetupForm.longitude = longitude;
      if (region) {
        meetupForm.region = region;
        selectedRegions.value = region.split(',').map((r: string) => r.trim().toUpperCase());
      }
      if (maps_url) meetupForm.maps_url = maps_url;

      mapsParseFeedback.value = {
        type: 'success',
        message: `Berhasil mengekstrak lokasi: "${name || 'Lokasi'}" (${latitude}, ${longitude}) - Wilayah: ${region}`,
      };
    } else {
      mapsParseFeedback.value = {
        type: 'error',
        message: res?.message || 'Tidak dapat mendeteksi koordinat dari tautan tersebut. Silakan isi manual.',
      };
    }
  } catch (err: any) {
    mapsParseFeedback.value = {
      type: 'error',
      message: err.message || 'Gagal menghubungi server untuk parsing link.',
    };
  } finally {
    isParsingMapsLink.value = false;
  }
};

const getQrImageUrl = (token: string) => {
  if (!token) return '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const scanUrl = `${origin}/meetup/scan?token=${token}`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(scanUrl)}`;
};

const detectAdminGps = () => {
  if (!navigator.geolocation) {
    toast.error('Browser tidak mendukung Geolocation GPS.', 'GPS Tidak Didukung');
    return;
  }
  isDetectingAdminGps.value = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      meetupForm.latitude = Math.round(pos.coords.latitude * 1000000) / 1000000;
      meetupForm.longitude = Math.round(pos.coords.longitude * 1000000) / 1000000;
      isDetectingAdminGps.value = false;
      toast.success('Koordinat GPS berhasil dikunci!', 'GPS Terdeteksi');
    },
    (err) => {
      isDetectingAdminGps.value = false;
      toast.error('Gagal mendeteksi lokasi GPS: ' + err.message, 'GPS Error');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
};

const handleSaveMeetup = async () => {
  meetupFormError.value = '';
  if (!meetupForm.title.trim() || !meetupForm.location_name.trim()) {
    meetupFormError.value = 'Judul acara dan nama tempat meetup wajib diisi.';
    return;
  }

  isSavingMeetup.value = true;
  const commonPayload = {
    title: meetupForm.title.trim(),
    category: meetupForm.category,
    meetup_date: meetupForm.meetup_date,
    start_time: meetupForm.start_time,
    end_time: meetupForm.end_time,
    region: selectedRegions.value.join(', ') || 'TANGERANG',
    location_name: meetupForm.location_name.trim(),
    banner_image: meetupForm.banner_image.trim() || null,
    maps_url: meetupForm.maps_url.trim(),
    latitude: meetupForm.latitude,
    longitude: meetupForm.longitude,
    radius_meters: meetupForm.radius_meters,
    description: meetupForm.description.trim(),
    has_exp_up: meetupForm.has_exp_up,
    exp_multiplier: Number(meetupForm.exp_multiplier) || 2.0,
    exp_up_note: meetupForm.exp_up_note.trim(),
  };

  if (meetupModalMode.value === 'edit' && editingMeetupId.value) {
    const res = await updateMeetup(editingMeetupId.value, {
      ...commonPayload,
      status: meetupForm.status,
    });
    if (res.success) {
      addMeetupModalOpen.value = false;
      toast.success(res.message || 'Agenda meetup berhasil diperbarui!', 'Agenda Diperbarui');
      if (selectedMeetup.value && selectedMeetup.value.id === editingMeetupId.value) {
        const refreshed = meetupsList.value.find((item) => item.id === editingMeetupId.value);
        if (refreshed) selectedMeetup.value = refreshed;
        if (monitorMeetupModalOpen.value) {
          await loadAttendances(editingMeetupId.value);
        }
      }
    } else {
      meetupFormError.value = res.message || 'Gagal memperbarui agenda meetup.';
    }
  } else {
    const res = await saveMeetup(commonPayload);
    if (res.success) {
      addMeetupModalOpen.value = false;
      toast.success('Agenda meetup berhasil dibuat!', 'Berhasil');
    } else {
      meetupFormError.value = res.message || 'Gagal membuat meetup.';
    }
  }
  isSavingMeetup.value = false;
};

const handleApproveExp = async (m: MeetupItem) => {
  const mult = m.exp_multiplier || 2;
  const expTotal = Math.round(3 * mult);
  const ok = await confirmModal({
    title: 'SETUJUI EVENT EXP UP?',
    message: `Setujui pengajuan Booster EXP x${mult} untuk "${m.title}"?\nSetiap member yang hadir akan memperoleh +${expTotal} EXP (normal 3 EXP).`,
    confirmText: 'Ya, Setujui EXP UP',
    cancelText: 'Batal',
    type: 'success',
  });
  if (!ok) return;

  const res = await approveExpUp(m.id);
  if (res.success) {
    toast.success(res.message || 'EXP UP berhasil disetujui!', 'EXP UP Disetujui');
  } else {
    toast.error(res.message || 'Gagal menyetujui EXP UP.', 'Gagal');
  }
};

const handleRejectExp = async (m: MeetupItem) => {
  const ok = await confirmModal({
    title: 'TOLAK EVENT EXP UP?',
    message: `Tolak pengajuan EXP UP untuk "${m.title}"? Meetup ini akan berjalan dengan EXP normal (+3 EXP per kehadiran).`,
    confirmText: 'Ya, Tolak EXP UP',
    cancelText: 'Batal',
    type: 'danger',
  });
  if (!ok) return;

  const res = await rejectExpUp(m.id);
  if (res.success) {
    toast.info(res.message || 'Pengajuan EXP UP ditolak.', 'EXP UP Ditolak');
  } else {
    toast.error(res.message || 'Gagal menolak EXP UP.', 'Gagal');
  }
};

const openQrModal = (m: MeetupItem) => {
  qrMeetup.value = m;
  qrModalOpen.value = true;
};

const openMonitorModal = async (m: MeetupItem) => {
  selectedMeetup.value = m;
  attendanceStatusFilter.value = 'all';
  attendanceSearchQuery.value = '';
  attendancePage.value = 1;
  monitorMeetupModalOpen.value = true;
  await loadAttendances(m.id);
};

const loadAttendances = async (meetupId: number) => {
  loadingAttendances.value = true;
  attendancesList.value = await fetchAttendances(meetupId);
  loadingAttendances.value = false;
};

const handleFinalizeMeetup = async (m: MeetupItem) => {
  const isNongkrong = getNormalizedCategory(m.category) === 'NONGKRONG';
  const ok = await confirmModal({
    title: isNongkrong ? 'SELESAIKAN AGENDA NONGKRONG?' : 'FINALISASI MEETUP & PENALTI',
    message: isNongkrong
      ? `Selesaikan agenda Nongkrong "${m.title}"?\nKarena kategori Nongkrong, member yang tidak hadir TETAP AMAN (0 Poin / tidak terkena penalti minus).`
      : `Apakah kamu yakin ingin menyelesaikan meetup "${m.title}"?\nSeluruh member wilayah target yang berstatus TIDAK_HADIR akan langsung dikenakan penalti -1 Poin di profil mereka.`,
    confirmText: isNongkrong ? 'Ya, Selesaikan' : 'Ya, Finalisasi Sekarang',
    cancelText: 'Batal',
    type: 'danger',
  });
  if (!ok) return;

  isFinalizingMeetup.value = true;
  const res = await finalizeMeetup(m.id);
  if (res.success) {
    toast.success(res.message || 'Meetup berhasil difinalisasi.', 'Meetup Selesai');
    if (selectedMeetup.value && selectedMeetup.value.id === m.id) {
      await loadAttendances(m.id);
    }
  } else {
    toast.error(res.message || 'Gagal memfinalisasi meetup.', 'Gagal Finalisasi');
  }
  isFinalizingMeetup.value = false;
};

const stripManualPrefix = (text?: string | null) => {
  return String(text || '').replace(/^\[Manual\s+@[^\]]+\]\s*/i, '').trim();
};

const existingAttendanceForSelectedMember = computed(() => {
  if (!selectedManualMember.value) return null;
  return attendancesList.value.find((a) => a.member_code === selectedManualMember.value?.member_code) || null;
});

const runManualMemberSearch = async (query: string) => {
  isSearchingManualMembers.value = true;
  manualAttSearchResults.value = await searchVerifiedMembersForMeetup(query);
  isSearchingManualMembers.value = false;
};

watch(manualAttSearchQuery, (val) => {
  if (!manualAttModalOpen.value || manualAttMode.value !== 'add') return;
  if (manualMemberSearchTimer) clearTimeout(manualMemberSearchTimer);
  manualMemberSearchTimer = setTimeout(() => {
    runManualMemberSearch(val);
  }, 250);
});

const openAddManualAttendanceModal = async () => {
  if (!canManageManualAttendance.value) {
    toast.error('Hanya Superadmin, Owner, Leader, Vice Leader, atau Staff Meet Up yang berwenang.', 'Akses Ditolak');
    return;
  }
  manualAttMode.value = 'add';
  selectedManualMember.value = null;
  manualAttSearchQuery.value = '';
  manualAttForm.status = 'HADIR';
  manualAttForm.remark = 'Hadir di lokasi, lupa scan QR saat acara';
  manualAttError.value = '';
  manualAttModalOpen.value = true;
  await runManualMemberSearch('');
};

const openEditAttendanceRemarkModal = (
  att: MeetupAttendanceItem,
  targetStatus: 'HADIR' | 'IZIN' | 'TIDAK_HADIR'
) => {
  if (!canManageManualAttendance.value) {
    toast.error('Hanya Superadmin, Owner, Leader, Vice Leader, atau Staff Meet Up yang berwenang.', 'Akses Ditolak');
    return;
  }
  manualAttMode.value = 'edit';
  selectedManualMember.value = {
    id: att.id,
    member_code: att.member_code,
    name: att.member_name || '-',
    nickname: att.nickname,
    domisili: att.member_domisili || '-'
  };
  manualAttForm.status = targetStatus;
  const existingClean = stripManualPrefix(att.keterangan);
  if (targetStatus === 'HADIR' && (!existingClean || existingClean.startsWith('Tidak Hadir'))) {
    manualAttForm.remark = 'Hadir di lokasi, lupa scan QR saat acara';
  } else if (targetStatus === 'IZIN' && (!existingClean || existingClean.startsWith('Tidak Hadir'))) {
    manualAttForm.remark = 'Izin berhalangan (konfirmasi langsung ke Staff)';
  } else {
    manualAttForm.remark = existingClean;
  }
  manualAttError.value = '';
  manualAttModalOpen.value = true;
};

const handleSaveManualAttendance = async () => {
  manualAttError.value = '';
  if (!selectedMeetup.value) return;
  if (!selectedManualMember.value) {
    manualAttError.value = 'Pilih member yang akan dicatat terlebih dahulu.';
    return;
  }
  const cleanRemark = stripManualPrefix(manualAttForm.remark);
  if (cleanRemark.length < 5) {
    manualAttError.value = 'Catatan khusus (remark) wajib diisi minimal 5 karakter sebagai bukti alasan penyesuaian.';
    return;
  }

  isSavingManualAtt.value = true;
  const res = await updateAttendanceStatus(
    selectedMeetup.value.id,
    selectedManualMember.value.member_code,
    manualAttForm.status,
    cleanRemark
  );

  if (res.success) {
    manualAttModalOpen.value = false;
    toast.success(
      res.message || `Presensi ${selectedManualMember.value.nickname} berhasil disimpan sebagai ${manualAttForm.status}.`,
      'Presensi Disimpan'
    );
    await loadAttendances(selectedMeetup.value.id);
  } else {
    manualAttError.value = res.message || 'Gagal menyimpan catatan presensi manual.';
  }
  isSavingManualAtt.value = false;
};

const handleDeleteMeetup = async (m: MeetupItem) => {
  const ok = await confirmModal({
    title: 'HAPUS MEETUP',
    message: `Hapus agenda meetup "${m.title}" beserta seluruh data absensinya secara permanen?`,
    confirmText: 'Ya, Hapus Meetup',
    cancelText: 'Batal',
    type: 'danger',
  });
  if (!ok) return;

  const res = await deleteMeetup(m.id);
  if (res.success) {
    toast.success(`Meetup "${m.title}" berhasil dihapus.`, 'Meetup Dihapus');
  } else {
    toast.error(res.message || 'Gagal menghapus meetup.', 'Gagal');
  }
};

const exportAttendanceToExcel = () => {
  const fullList = attendancesList.value;
  if (!fullList || fullList.length === 0) {
    toast.warning('Tidak ada data presensi yang tercatat untuk diekspor.', 'Data Kosong');
    return;
  }

  const exportData = fullList.map((att) => ({
    'Member Code': att.member_code || '-',
    Nama: att.member_name || '-',
    Nickname: att.nickname || '-',
    Domisili: att.member_domisili || '-',
    Status: att.status || '-',
    'Poin Delta': att.points_delta,
    'EXP Delta': att.exp_delta || 0,
    Metode:
      att.distance_meters !== null && att.distance_meters !== undefined
        ? 'Scan QR GPS'
        : String(att.keterangan || '').startsWith('[Manual')
          ? 'Input Manual Admin'
          : 'Sistem / Finalisasi',
    Keterangan: att.keterangan || '-',
    'Jarak (Meter)': att.distance_meters !== null && att.distance_meters !== undefined ? `${att.distance_meters}m` : '-',
    'Waktu Scan': att.scanned_at ? new Date(att.scanned_at).toLocaleString('id-ID') : '-',
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Presensi Meetup');

  const safeTitle = (selectedMeetup.value?.title || 'Meetup').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeDate = selectedMeetup.value?.meetup_date || 'date';
  const fileName = `Presensi_${safeTitle}_${safeDate}.xlsx`;

  XLSX.writeFile(workbook, fileName);
  toast.success(`Berhasil mengunduh seluruh ${fullList.length} data presensi ke Excel.`, 'Export Sukses');
};
</script>

<template>
  <div class="space-y-4">
    <!-- Top Bar: Actions & Filters -->
    <div class="gh-card p-3.5 sm:p-4 flex flex-col md:flex-row gap-2.5 md:items-center justify-between">
      <div class="flex flex-col sm:flex-row flex-wrap gap-2 flex-1 min-w-0">
        <div class="relative flex-1 min-w-[200px]">
          <Search class="w-4 h-4 text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="meetupSearch"
            type="text"
            placeholder="Cari judul acara, tempat, wilayah..."
            class="gh-input w-full h-8 pl-9 pr-3 text-xs"
          />
        </div>

        <select
          v-model="meetupCategoryFilter"
          class="gh-input h-8 px-2.5 text-xs"
        >
          <option value="all">Semua Kategori</option>
          <option value="MEETUP">Meet Up Resmi</option>
          <option value="NONGKRONG">Nongkrong Santai</option>
        </select>

        <select
          v-model="meetupRegionFilter"
          class="gh-input h-8 px-2.5 text-xs"
        >
          <option value="all">Semua Wilayah</option>
          <option value="TANGERANG">Tangerang</option>
          <option value="JAKARTA">Jakarta</option>
          <option value="BEKASI">Bekasi</option>
          <option value="DEPOK">Depok</option>
          <option value="BOGOR">Bogor</option>
          <option value="BANDUNG">Bandung</option>
          <option value="SERANG-CILEGON">Serang / Cilegon</option>
          <option value="SEMARANG">Semarang</option>
          <option value="SURABAYA">Surabaya</option>
          <option value="YOGYAKARTA">Yogyakarta</option>
          <option value="NASIONAL">Nasional (Akbar)</option>
        </select>
      </div>

      <button
        type="button"
        @click="openAddMeetupModal"
        class="gh-btn-primary w-full md:w-auto h-8 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
      >
        <Plus class="w-3.5 h-3.5" />
        <span>Inisiasi Meetup Baru</span>
      </button>
    </div>

    <!-- Meetup List Box -->
    <div class="gh-box overflow-hidden">
      <!-- Desktop / Tablet Table -->
      <div class="hidden md:block overflow-x-auto">
        <table class="w-full text-left text-[13px] border-collapse">
          <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d] text-xs font-semibold">
            <tr>
              <th class="py-2.5 px-3.5 whitespace-nowrap">Agenda Meetup</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Wilayah</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Waktu &amp; Tanggal</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Lokasi &amp; GPS</th>
              <th class="py-2.5 px-3 text-center whitespace-nowrap">Presensi (H/M/I)</th>
              <th class="py-2.5 px-3 whitespace-nowrap">Status</th>
              <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#21262d]">
            <tr v-if="loadingMeetups">
              <td colspan="7" class="text-center py-12 text-[#8b949e] text-xs">
                <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
                Memuat data agenda meetup...
              </td>
            </tr>
            <tr v-else-if="filteredMeetups.length === 0">
              <td colspan="7" class="text-center py-12 text-[#8b949e] text-xs">
                Belum ada agenda meetup yang sesuai.
              </td>
            </tr>
            <tr
              v-for="m in filteredMeetups"
              :key="m.id"
              class="hover:bg-[#161b22]/70 transition-colors"
            >
              <td class="py-2.5 px-3.5">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-semibold text-[#e6edf3] text-xs">{{ m.title }}</span>
                  <span
                    class="px-2 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap"
                    :class="
                      getNormalizedCategory(m.category) === 'NONGKRONG'
                        ? 'bg-[#a371f7]/10 border-[#a371f7]/35 text-[#d2a8ff]'
                        : 'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]'
                    "
                  >
                    {{ getNormalizedCategory(m.category) === 'NONGKRONG' ? 'Nongkrong (Aman 0 Poin)' : 'Meet Up Resmi (-1 Mangkir)' }}
                  </span>
                </div>
                <div class="text-[11px] text-[#58a6ff] font-mono mt-0.5">Token: {{ m.qr_token }}</div>

                <!-- EXP UP Booster Status Badge -->
                <div v-if="m.has_exp_up" class="mt-1.5 flex items-center gap-1.5 flex-wrap">
                  <span
                    v-if="m.exp_up_status === 'APPROVED'"
                    class="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#d29922]/10 border border-[#d29922]/30 text-[#e3b341] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Sparkles class="w-3 h-3" />
                    <span>EXP x{{ m.exp_multiplier || 2 }} Aktif (+{{ (3 * (m.exp_multiplier || 2)).toFixed(0) }} EXP)</span>
                  </span>
                  <span
                    v-else-if="m.exp_up_status === 'PENDING'"
                    class="px-2 py-0.5 rounded-full text-[10px] font-medium text-[#e3b341] bg-[#d29922]/10 border border-[#d29922]/30 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>⏳ EXP x{{ m.exp_multiplier || 2 }} Menunggu Approval</span>
                  </span>
                  <span
                    v-else-if="m.exp_up_status === 'REJECTED'"
                    class="px-2 py-0.5 rounded-full text-[10px] font-medium text-[#ff7b72] bg-[#f85149]/10 border border-[#f85149]/30 whitespace-nowrap"
                  >
                    EXP UP Ditolak
                  </span>

                  <!-- Quick Approval Buttons -->
                  <div v-if="canApproveExpUp && m.exp_up_status === 'PENDING'" class="flex items-center gap-1">
                    <button
                      type="button"
                      @click.stop="handleApproveExp(m)"
                      class="gh-btn-primary px-2 py-0.5 text-[10px] cursor-pointer"
                      title="Setujui Pengajuan EXP UP Meetup Ini"
                    >
                      ACC
                    </button>
                    <button
                      type="button"
                      @click.stop="handleRejectExp(m)"
                      class="gh-btn-danger px-2 py-0.5 text-[10px] cursor-pointer"
                      title="Tolak Pengajuan EXP UP"
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              </td>

              <td class="py-2.5 px-3">
                <div class="flex flex-wrap gap-1 max-w-[180px]">
                  <span
                    v-for="r in (m.region || '').split(',').map((s: string) => s.trim()).filter(Boolean)"
                    :key="r"
                    class="px-2 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap"
                    :class="
                      r === 'NASIONAL'
                        ? 'bg-[#d29922]/10 border-[#d29922]/30 text-[#e3b341]'
                        : 'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]'
                    "
                  >
                    {{ r }}
                  </span>
                </div>
              </td>

              <td class="py-2.5 px-3 font-mono text-xs text-[#e6edf3] whitespace-nowrap">
                <div>{{ m.meetup_date }}</div>
                <div class="text-[11px] text-[#8b949e]">{{ m.start_time }} – {{ m.end_time }} WIB</div>
              </td>

              <td class="py-2.5 px-3 text-xs">
                <div class="font-medium text-[#e6edf3] flex items-center gap-1.5">
                  <span class="truncate max-w-[170px]">{{ m.location_name }}</span>
                  <a
                    :href="m.maps_url || `https://www.google.com/maps/search/?api=1&query=${m.latitude},${m.longitude}`"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-[#58a6ff] hover:text-[#79c0ff] shrink-0"
                    title="Buka Lokasi di Google Maps"
                  >
                    <ExternalLink class="w-3 h-3" />
                  </a>
                </div>
                <div class="text-[11px] font-mono text-[#8b949e] whitespace-nowrap">
                  {{ Number(m.latitude).toFixed(4) }}, {{ Number(m.longitude).toFixed(4) }} (±{{ m.radius_meters || 10 }}m)
                </div>
              </td>

              <td class="py-2.5 px-3 text-center font-mono text-xs whitespace-nowrap tabular-nums">
                <span class="text-[#3fb950] font-semibold" title="Hadir">{{ m.total_hadir || 0 }}</span> /
                <span class="text-[#ff7b72] font-semibold" title="Mangkir / Minus">{{ m.total_tidak_hadir || 0 }}</span> /
                <span class="text-[#e3b341] font-semibold" title="Izin">{{ m.total_izin || 0 }}</span>
              </td>

              <td class="py-2.5 px-3 whitespace-nowrap">
                <span
                  class="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
                  :class="
                    m.status === 'ACTIVE' ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' :
                    m.status === 'COMPLETED' ? 'bg-[#21262d] border-[#30363d] text-[#8b949e]' :
                    'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]'
                  "
                >
                  {{ m.status }}
                </span>
              </td>

              <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    @click="openQrModal(m)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Tampilkan Barcode QR untuk Proyektor / Sharing"
                  >
                    <QrCode class="w-3.5 h-3.5 text-[#58a6ff]" />
                    <span>QR</span>
                  </button>

                  <button
                    type="button"
                    @click="openMonitorModal(m)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Pantau daftar absensi & atur izin"
                  >
                    <Users class="w-3 h-3 text-[#8b949e]" />
                    <span>Absensi</span>
                  </button>

                  <button
                    type="button"
                    @click="openEditMeetupModal(m)"
                    class="gh-btn h-7 px-2 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Edit data agenda, kategori, lokasi & aturan meetup"
                  >
                    <Pencil class="w-3 h-3 text-[#d29922]" />
                    <span>Edit</span>
                  </button>

                  <button
                    v-if="m.status === 'ACTIVE'"
                    type="button"
                    @click="handleFinalizeMeetup(m)"
                    :disabled="isFinalizingMeetup"
                    class="gh-btn-primary h-7 px-2 text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    :title="
                      getNormalizedCategory(m.category) === 'NONGKRONG'
                        ? 'Selesaikan agenda Nongkrong (tanpa penalti -1 poin)'
                        : 'Selesaikan meetup & kenakan penalti -1 poin otomatis bagi yang mangkir'
                    "
                  >
                    <Check class="w-3 h-3" />
                    <span>Finalisasi</span>
                  </button>

                  <button
                    type="button"
                    @click="handleDeleteMeetup(m)"
                    class="gh-btn-danger h-7 w-7 inline-flex items-center justify-center cursor-pointer"
                    title="Hapus meetup"
                  >
                    <Trash2 class="w-3 h-3" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Mobile Card List (< md) -->
      <div class="md:hidden divide-y divide-[#21262d]">
        <div v-if="loadingMeetups" class="text-center py-12 text-[#8b949e] text-xs">
          <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
          Memuat data agenda meetup...
        </div>
        <div v-else-if="filteredMeetups.length === 0" class="text-center py-12 text-[#8b949e] text-xs">
          Belum ada agenda meetup yang sesuai.
        </div>
        <div
          v-for="m in filteredMeetups"
          :key="`mob-mt-${m.id}`"
          class="p-3.5 space-y-2.5 bg-[#0d1117]"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="font-semibold text-sm text-[#e6edf3]">{{ m.title }}</div>
              <div class="mt-1 flex items-center gap-1.5 flex-wrap">
                <span
                  class="px-2 py-0.5 rounded-full text-[10px] font-medium border whitespace-nowrap"
                  :class="
                    getNormalizedCategory(m.category) === 'NONGKRONG'
                      ? 'bg-[#a371f7]/10 border-[#a371f7]/35 text-[#d2a8ff]'
                      : 'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]'
                  "
                >
                  {{ getNormalizedCategory(m.category) === 'NONGKRONG' ? 'Nongkrong (0 Poin Mangkir)' : 'Meet Up Resmi' }}
                </span>
                <span class="text-[11px] text-[#58a6ff] font-mono">{{ m.qr_token }}</span>
              </div>
            </div>
            <span
              class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border"
              :class="
                m.status === 'ACTIVE' ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' :
                m.status === 'COMPLETED' ? 'bg-[#21262d] border-[#30363d] text-[#8b949e]' :
                'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]'
              "
            >
              {{ m.status }}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-2 p-2.5 rounded-md bg-[#161b22] border border-[#30363d] text-xs">
            <div>
              <div class="text-[10px] text-[#8b949e]">Jadwal</div>
              <div class="font-mono text-[#e6edf3]">{{ m.meetup_date }}</div>
              <div class="text-[11px] font-mono text-[#8b949e]">{{ m.start_time }}–{{ m.end_time }}</div>
            </div>
            <div>
              <div class="text-[10px] text-[#8b949e]">H / M / I &amp; Wilayah</div>
              <div class="font-mono">
                <span class="text-[#3fb950]">{{ m.total_hadir || 0 }}</span> /
                <span class="text-[#ff7b72]">{{ m.total_tidak_hadir || 0 }}</span> /
                <span class="text-[#e3b341]">{{ m.total_izin || 0 }}</span>
              </div>
              <div class="text-[11px] text-[#58a6ff] truncate">{{ m.region }}</div>
            </div>
            <div class="col-span-2">
              <div class="text-[10px] text-[#8b949e]">Lokasi</div>
              <div class="text-[#e6edf3] truncate">{{ m.location_name }} (±{{ m.radius_meters || 10 }}m)</div>
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5">
            <button type="button" @click="openQrModal(m)" class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1 flex-1 justify-center">
              <QrCode class="w-3.5 h-3.5 text-[#58a6ff]" /> QR
            </button>
            <button type="button" @click="openMonitorModal(m)" class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1 flex-1 justify-center">
              <Users class="w-3.5 h-3.5" /> Absensi
            </button>
            <button type="button" @click="openEditMeetupModal(m)" class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1 flex-1 justify-center">
              <Pencil class="w-3.5 h-3.5 text-[#d29922]" /> Edit
            </button>
            <button
              v-if="m.status === 'ACTIVE'"
              type="button"
              @click="handleFinalizeMeetup(m)"
              :disabled="isFinalizingMeetup"
              class="gh-btn-primary h-8 px-2.5 text-xs inline-flex items-center gap-1 flex-1 justify-center"
            >
              <Check class="w-3.5 h-3.5" /> Finalisasi
            </button>
            <button type="button" @click="handleDeleteMeetup(m)" class="gh-btn-danger h-8 px-2.5 text-xs inline-flex items-center justify-center">
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: Inisiasi Meetup Baru -->
    <Teleport to="body">
      <div
        v-if="addMeetupModalOpen"
        class="admin-primer fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
        @click.self="addMeetupModalOpen = false"
      >
        <div
          class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-xl shadow-2xl my-auto flex flex-col overflow-hidden"
          style="max-height: min(90vh, 720px);"
        >
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117] shrink-0">
            <div class="flex items-center gap-2 text-[#e6edf3] font-semibold text-sm">
              <Pencil v-if="meetupModalMode === 'edit'" class="w-4 h-4 text-[#d29922]" />
              <Plus v-else class="w-4 h-4 text-[#3fb950]" />
              <span>{{ meetupModalMode === 'edit' ? 'Edit Agenda Meetup' : 'Inisiasi Agenda Meetup Baru' }}</span>
            </div>
            <button type="button" @click="addMeetupModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">✕</button>
          </div>

          <form @submit.prevent="handleSaveMeetup" class="p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117] overflow-y-auto flex-1">
            <!-- Notice Proteksi Absensi Saat Edit -->
            <div
              v-if="meetupModalMode === 'edit'"
              class="p-2.5 rounded-md bg-[#2f81f7]/10 border border-[#2f81f7]/30 text-[#79c0ff] text-[11px] leading-relaxed"
            >
              Data member yang sudah absen / scan QR pada agenda ini <strong>tetap aman dan tidak akan terhapus</strong> saat kamu mengedit detail atau kategori acara.
            </div>

            <!-- Pemilih Kategori Acara -->
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1.5">Kategori Agenda *</label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  @click="meetupForm.category = 'MEETUP'"
                  class="text-left p-2.5 rounded-md border transition cursor-pointer"
                  :class="
                    meetupForm.category === 'MEETUP'
                      ? 'bg-[#2f81f7]/10 border-[#58a6ff] text-[#e6edf3]'
                      : 'bg-[#161b22] border-[#30363d] text-[#8b949e] hover:border-[#8b949e]'
                  "
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-xs text-[#58a6ff]">Meet Up Resmi</span>
                    <span
                      class="w-3.5 h-3.5 rounded-full border flex items-center justify-center"
                      :class="meetupForm.category === 'MEETUP' ? 'border-[#58a6ff] bg-[#58a6ff]' : 'border-[#30363d]'"
                    >
                      <span v-if="meetupForm.category === 'MEETUP'" class="w-1.5 h-1.5 rounded-full bg-[#0d1117]"></span>
                    </span>
                  </div>
                  <p class="text-[11px] text-[#8b949e] mt-1 leading-snug">
                    Wajib regional target. Tidak hadir tanpa izin terkena <strong>-1 Poin</strong>. Hadir +1 Poin &amp; EXP.
                  </p>
                </button>

                <button
                  type="button"
                  @click="meetupForm.category = 'NONGKRONG'"
                  class="text-left p-2.5 rounded-md border transition cursor-pointer"
                  :class="
                    meetupForm.category === 'NONGKRONG'
                      ? 'bg-[#a371f7]/15 border-[#a371f7] text-[#e6edf3]'
                      : 'bg-[#161b22] border-[#30363d] text-[#8b949e] hover:border-[#8b949e]'
                  "
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold text-xs text-[#d2a8ff]">Nongkrong Santai</span>
                    <span
                      class="w-3.5 h-3.5 rounded-full border flex items-center justify-center"
                      :class="meetupForm.category === 'NONGKRONG' ? 'border-[#a371f7] bg-[#a371f7]' : 'border-[#30363d]'"
                    >
                      <span v-if="meetupForm.category === 'NONGKRONG'" class="w-1.5 h-1.5 rounded-full bg-[#0d1117]"></span>
                    </span>
                  </div>
                  <p class="text-[11px] text-[#8b949e] mt-1 leading-snug">
                    Tidak hadir aman (<strong>0 Poin</strong>, bebas minus). Member yang hadir tetap dapat +1 Poin &amp; EXP.
                  </p>
                </button>
              </div>

              <!-- Peringatan Konversi Poin Saat Ubah MEETUP -> NONGKRONG -->
              <div
                v-if="meetupModalMode === 'edit' && editingOriginalCategory !== 'NONGKRONG' && meetupForm.category === 'NONGKRONG'"
                class="mt-2 p-2.5 rounded-md bg-[#d29922]/10 border border-[#d29922]/40 text-[#e3b341] text-[11px] flex items-start gap-2"
              >
                <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Saat disimpan, seluruh member yang sebelumnya tercatat minus (<code>-1 Poin</code> / Tidak Hadir) pada acara ini otomatis dipulihkan menjadi <strong>0 Poin</strong>. Member yang sudah <code>HADIR</code> atau <code>IZIN</code> datanya tetap utuh.
                </span>
              </div>

              <!-- Peringatan Saat Ubah NONGKRONG -> MEETUP pada Agenda COMPLETED -->
              <div
                v-else-if="meetupModalMode === 'edit' && editingOriginalCategory === 'NONGKRONG' && meetupForm.category === 'MEETUP' && editingOriginalStatus === 'COMPLETED'"
                class="mt-2 p-2.5 rounded-md bg-[#21262d] border border-[#30363d] text-[#8b949e] text-[11px] flex items-start gap-2"
              >
                <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5 text-[#e3b341]" />
                <span>
                  Agenda ini sudah berstatus <strong>COMPLETED</strong>. Mengubah kategori kembali ke Meet Up Resmi <strong>tidak otomatis</strong> memberi penalti minus ke member secara diam-diam. Jika memang ingin memberlakukan penalti regional, ubah status ke <code>ACTIVE</code> lalu jalankan tombol <strong>Finalisasi</strong> kembali.
                </span>
              </div>
            </div>

            <div v-if="meetupModalMode === 'edit'">
              <label class="block font-medium text-[#e6edf3] mb-1">Status Agenda</label>
              <select v-model="meetupForm.status" class="gh-input w-full h-9 px-3 text-xs">
                <option value="ACTIVE">ACTIVE (Sedang Berlangsung / Bisa Scan QR)</option>
                <option value="UPCOMING">UPCOMING (Akan Datang)</option>
                <option value="COMPLETED">COMPLETED (Selesai)</option>
                <option value="CANCELLED">CANCELLED (Dibatalkan)</option>
              </select>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Judul Acara Meetup *</label>
              <input
                v-model="meetupForm.title"
                type="text"
                required
                placeholder="Contoh: Meetup Rutin Regional Tangerang #5"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <MultiSearchSelect
                  v-model="selectedRegions"
                  label="Domisili"
                  placeholder="Cari & pilih 1 atau lebih Kota/Kab..."
                  :options="regionOptions"
                  :presets="regionPresets"
                  @change="onSelectedRegionsChange"
                />
              </div>
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1.5">Tanggal Acara *</label>
                <input
                  ref="meetupDateInputRef"
                  v-model="meetupForm.meetup_date"
                  type="date"
                  required
                  class="gh-input w-full h-9 px-3 text-xs [color-scheme:dark]"
                  @click="openMeetupDatePicker"
                />
                <div class="flex items-center gap-1 mt-1.5 flex-wrap">
                  <span class="text-[11px] text-[#8b949e]">Cepat:</span>
                  <button type="button" @click="setQuickMeetupDate(0)" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">Hari Ini</button>
                  <button type="button" @click="setQuickMeetupDate(1)" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">Besok</button>
                  <button type="button" @click="setQuickMeetupDate('next-sat')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">Sabtu Ini</button>
                  <button type="button" @click="setQuickMeetupDate('next-sun')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">Minggu Ini</button>
                </div>
              </div>
            </div>

            <!-- Cover Banner Meetup -->
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="block font-medium text-[#e6edf3]">Foto Cover Banner Meetup</label>
                <div class="inline-flex rounded-md bg-[#161b22] border border-[#30363d] p-0.5">
                  <button
                    type="button"
                    @click="meetupBannerMode = 'url'"
                    :class="meetupBannerMode === 'url' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                    class="px-2 py-0.5 rounded text-[11px] transition cursor-pointer"
                  >
                    URL Link
                  </button>
                  <button
                    type="button"
                    @click="meetupBannerMode = 'upload'"
                    :class="meetupBannerMode === 'upload' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                    class="px-2 py-0.5 rounded text-[11px] transition cursor-pointer inline-flex items-center gap-1"
                  >
                    <Sparkles class="w-3 h-3 text-[#58a6ff]" />
                    <span>Upload WebP</span>
                  </button>
                </div>
              </div>

              <div v-if="meetupBannerMode === 'url'" class="space-y-1.5">
                <input
                  v-model="meetupForm.banner_image"
                  type="url"
                  placeholder="https://images.unsplash.com/... atau URL banner"
                  class="gh-input w-full h-9 px-3 font-mono text-xs"
                />
              </div>

              <div v-else class="space-y-2">
                <div
                  v-if="!meetupForm.banner_image"
                  @dragover.prevent="meetupBannerDragOver = true"
                  @dragleave.prevent="meetupBannerDragOver = false"
                  @drop.prevent="handleMeetupBannerDrop"
                  :class="meetupBannerDragOver ? 'border-[#58a6ff] bg-[#1c2128]' : 'border-[#30363d] bg-[#161b22]'"
                  class="border border-dashed hover:border-[#58a6ff] rounded-md p-4 text-center transition cursor-pointer relative"
                >
                  <input
                    type="file"
                    accept="image/*"
                    @change="handleMeetupBannerFileSelect"
                    class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <div v-if="isUploadingMeetupBanner" class="space-y-1.5 py-2">
                    <RefreshCw class="w-5 h-5 text-[#58a6ff] animate-spin mx-auto" />
                    <p class="text-xs text-[#58a6ff]">Mengompresi ke WebP 16:9 &amp; mengunggah...</p>
                  </div>
                  <div v-else class="space-y-1 py-1">
                    <Upload class="w-5 h-5 text-[#58a6ff] mx-auto mb-1" />
                    <p class="text-xs text-[#e6edf3]">Tarik &amp; lepas banner atau <span class="text-[#58a6ff] underline">Pilih File</span></p>
                    <p class="text-[11px] text-[#8b949e]">Otomatis dikonversi ke WebP 16:9 (~70KB).</p>
                  </div>
                </div>

                <div
                  v-if="meetupBannerCompressionStats"
                  class="p-2.5 rounded-md bg-[#161b22] border border-[#30363d] flex items-center justify-between text-xs"
                >
                  <div class="flex items-center gap-2 text-[#8b949e]">
                    <Sparkles class="w-3.5 h-3.5 text-[#58a6ff]" />
                    <span>Kompresi: {{ meetupBannerCompressionStats.original }} &rarr; <strong class="text-[#e6edf3]">{{ meetupBannerCompressionStats.compressed }}</strong></span>
                  </div>
                  <span class="px-2 py-0.5 rounded-full bg-[#238636]/15 text-[#3fb950] text-[11px] font-medium">
                    Hemat {{ meetupBannerCompressionStats.reduction }}%
                  </span>
                </div>

                <div v-if="meetupBannerError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs flex items-center gap-2">
                  <AlertTriangle class="w-3.5 h-3.5 shrink-0" />
                  <span>{{ meetupBannerError }}</span>
                </div>
              </div>

              <div v-if="meetupForm.banner_image" class="relative mt-2 rounded-md overflow-hidden border border-[#30363d] bg-[#010409] aspect-video max-h-40 group">
                <img :src="meetupForm.banner_image" alt="Banner Preview" class="w-full h-full object-cover" />
                <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    type="button"
                    @click="resetMeetupBanner"
                    class="h-8 px-3 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                    <span>Ganti Banner</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Jam Mulai</label>
                <input v-model="meetupForm.start_time" type="time" required class="gh-input w-full h-9 px-3 text-xs [color-scheme:dark]" />
              </div>
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Jam Selesai</label>
                <input v-model="meetupForm.end_time" type="time" required class="gh-input w-full h-9 px-3 text-xs [color-scheme:dark]" />
              </div>
            </div>

            <!-- Link Google Maps -->
            <div class="gh-card p-3 space-y-2">
              <label class="font-medium text-[#e6edf3] text-xs flex items-center gap-1.5">
                <MapPin class="w-3.5 h-3.5 text-[#58a6ff]" />
                <span>Link Google Maps (Auto-Fill Koordinat)</span>
              </label>
              <div class="flex flex-col sm:flex-row gap-2">
                <input
                  v-model="meetupForm.maps_url"
                  type="url"
                  placeholder="https://maps.app.goo.gl/... atau link Google Maps"
                  class="gh-input flex-1 h-9 px-3 text-xs font-mono"
                />
                <button
                  type="button"
                  @click="handleParseMapsLink"
                  :disabled="isParsingMapsLink || !meetupForm.maps_url"
                  class="gh-btn-blue h-9 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <RefreshCw v-if="isParsingMapsLink" class="w-3.5 h-3.5 animate-spin" />
                  <span>{{ isParsingMapsLink ? 'Parsing...' : 'Ekstrak Lokasi' }}</span>
                </button>
              </div>

              <div
                v-if="mapsParseFeedback"
                :class="mapsParseFeedback.type === 'success' ? 'bg-[#238636]/10 border-[#3fb950]/40 text-[#3fb950]' : 'bg-[#f85149]/10 border-[#f85149]/40 text-[#ff7b72]'"
                class="p-2.5 rounded-md border text-xs"
              >
                <span>{{ mapsParseFeedback.message }}</span>
              </div>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Nama Tempat / Venue Fisik *</label>
              <input
                v-model="meetupForm.location_name"
                type="text"
                required
                placeholder="Contoh: Warnet Level One Gandaria / Kopi Kenangan"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Latitude GPS</label>
                <input v-model.number="meetupForm.latitude" type="number" step="any" required class="gh-input w-full h-9 px-3 text-[#58a6ff] font-mono text-xs" />
              </div>
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Longitude GPS</label>
                <input v-model.number="meetupForm.longitude" type="number" step="any" required class="gh-input w-full h-9 px-3 text-[#58a6ff] font-mono text-xs" />
              </div>
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Radius Toleransi</label>
                <select v-model.number="meetupForm.radius_meters" class="gh-input w-full h-9 px-3 text-xs">
                  <option :value="10">10 Meter (Ketepatan Tinggi)</option>
                  <option :value="20">20 Meter</option>
                  <option :value="30">30 Meter (Rekomendasi)</option>
                  <option :value="50">50 Meter (Area Luas / Mall)</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              @click="detectAdminGps"
              :disabled="isDetectingAdminGps"
              class="gh-btn w-full h-9 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw v-if="isDetectingAdminGps" class="w-3.5 h-3.5 animate-spin text-[#58a6ff]" />
              <MapPin v-else class="w-3.5 h-3.5 text-[#58a6ff]" />
              <span>Kunci Titik GPS Berdasarkan Lokasi Saya Saat Ini</span>
            </button>

            <!-- EXP UP Booster Settings -->
            <div class="gh-card p-3 space-y-2.5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <Sparkles class="w-4 h-4 text-[#e3b341]" />
                  <div>
                    <span class="text-xs font-semibold text-[#e6edf3] block">Event Booster EXP UP</span>
                    <span class="text-[11px] text-[#8b949e]">Memberikan multiplier EXP kehadiran</span>
                  </div>
                </div>
                <label class="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" v-model="meetupForm.has_exp_up" class="sr-only peer" />
                  <div class="w-9 h-5 bg-[#21262d] border border-[#30363d] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#238636]"></div>
                </label>
              </div>

              <div v-if="meetupForm.has_exp_up" class="space-y-2.5 pt-2.5 border-t border-[#30363d]">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-[11px] font-medium text-[#e6edf3] mb-1">Besaran Multiplier EXP</label>
                    <select v-model.number="meetupForm.exp_multiplier" class="gh-input w-full h-9 px-3 text-[#e3b341] font-mono text-xs">
                      <option :value="1.5">EXP x1.5 (+4.5 EXP)</option>
                      <option :value="2.0">EXP x2.0 (+6.0 EXP)</option>
                      <option :value="2.5">EXP x2.5 (+7.5 EXP)</option>
                      <option :value="3.0">EXP x3.0 (+9.0 EXP)</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-[11px] font-medium text-[#e6edf3] mb-1">Tema / Alasan EXP UP</label>
                    <input
                      type="text"
                      v-model="meetupForm.exp_up_note"
                      placeholder="Contoh: Gathering Akbar / Ultah Regional"
                      class="gh-input w-full h-9 px-3 text-xs"
                    />
                  </div>
                </div>
                <p class="text-[11px] text-[#e3b341] flex items-center gap-1.5">
                  <AlertTriangle class="w-3.5 h-3.5 shrink-0" />
                  <span>Memerlukan persetujuan Owner / Leader sebelum aktif pada presensi member.</span>
                </p>
              </div>
            </div>

            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label class="block font-medium text-[#e6edf3]">Deskripsi &amp; Peraturan Meetup</label>
                <div class="flex items-center gap-1 flex-wrap">
                  <button type="button" @click="insertMeetupDescriptionTemplate('ketentuan')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">+ Point</button>
                  <button type="button" @click="insertMeetupDescriptionTemplate('dresscode')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">+ Dresscode</button>
                  <button type="button" @click="insertMeetupDescriptionTemplate('rundown')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">+ Rundown</button>
                </div>
              </div>
              <textarea
                v-model="meetupForm.description"
                rows="4"
                placeholder="Deskripsi kegiatan, rundown, ketentuan absensi..."
                class="gh-input w-full p-2.5 text-xs"
              ></textarea>
            </div>

            <div v-if="meetupFormError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs">
              {{ meetupFormError }}
            </div>

            <div class="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-[#30363d]">
              <button type="button" @click="addMeetupModalOpen = false" class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer">Batal</button>
              <button
                type="submit"
                :disabled="isSavingMeetup"
                class="gh-btn-primary w-full sm:w-auto h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw v-if="isSavingMeetup" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSavingMeetup ? 'Menyimpan...' : (meetupModalMode === 'edit' ? 'Simpan Perubahan' : 'Buat Agenda Meetup') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal: Monitoring Presensi & Atur Izin -->
    <Teleport to="body">
      <div
        v-if="monitorMeetupModalOpen"
        class="admin-primer fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
        @click.self="monitorMeetupModalOpen = false"
      >
        <div
          class="relative w-full max-w-4xl rounded-md border border-[#30363d] bg-[#161b22] shadow-2xl flex flex-col my-auto overflow-hidden"
          style="max-height: calc(100vh - 2rem); height: min(86vh, 720px);"
        >
          <div class="flex items-start justify-between gap-2.5 px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117] shrink-0">
            <div class="flex items-start gap-2.5 min-w-0 flex-1">
              <div class="w-8 h-8 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#58a6ff] shrink-0 mt-0.5">
                <Users class="w-4 h-4" />
              </div>
              <div class="min-w-0 flex-1">
                <h2 class="text-sm font-semibold text-[#e6edf3] leading-tight break-words">
                  Pantau Presensi Meetup: {{ selectedMeetup?.title }}
                </h2>
                <p class="text-xs text-[#8b949e] mt-0.5 break-words">
                  Wilayah {{ selectedMeetup?.region }} · Lokasi: {{ selectedMeetup?.location_name }}
                </p>
              </div>
            </div>
            <button type="button" @click="monitorMeetupModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center shrink-0 text-xs cursor-pointer">✕</button>
          </div>

          <div class="p-4 sm:p-5 flex-1 min-h-0 flex flex-col gap-3 bg-[#0d1117] overflow-hidden">
            <div class="flex flex-col gap-2.5 shrink-0">
              <div class="flex items-center gap-1 overflow-x-auto pb-0.5 max-w-full">
                <button
                  v-for="s in [
                    { key: 'all', label: 'Semua Status' },
                    { key: 'HADIR', label: 'Hadir' },
                    { key: 'TIDAK_HADIR', label: 'Mangkir (-1)' },
                    { key: 'IZIN', label: 'Izin (0)' }
                  ]"
                  :key="s.key"
                  type="button"
                  @click="attendanceStatusFilter = s.key"
                  class="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 border"
                  :class="attendanceStatusFilter === s.key ? 'bg-[#1f6feb] border-[#388bfd] text-white' : 'bg-[#161b22] border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]'"
                >
                  {{ s.label }}
                </button>
              </div>

              <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <div class="relative w-full sm:flex-1 sm:max-w-xs">
                  <input
                    v-model="attendanceSearchQuery"
                    type="text"
                    placeholder="Cari Member Code / Nama / Nick / Domisili..."
                    class="gh-input w-full h-8 pl-8 pr-7 text-xs"
                  />
                  <Search class="w-3.5 h-3.5 text-[#6e7681] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <button
                    v-if="attendanceSearchQuery"
                    type="button"
                    @click="attendanceSearchQuery = ''"
                    class="text-[#8b949e] hover:text-[#e6edf3] absolute right-2 top-1/2 -translate-y-1/2 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 shrink-0">
                  <button
                    v-if="canManageManualAttendance"
                    type="button"
                    @click="openAddManualAttendanceModal"
                    class="gh-btn-blue h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    title="Catat member yang hadir tapi lupa scan QR atau tambah izin manual"
                  >
                    <UserPlus class="w-3.5 h-3.5 shrink-0" />
                    <span>Catat Lupa Absen</span>
                  </button>

                  <button
                    type="button"
                    @click="exportAttendanceToExcel"
                    class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    title="Unduh seluruh data presensi meetup ini ke Excel (.xlsx)"
                  >
                    <FileSpreadsheet class="w-3.5 h-3.5 text-[#3fb950] shrink-0" />
                    <span>Export Excel</span>
                  </button>

                  <button
                    v-if="selectedMeetup"
                    type="button"
                    @click="loadAttendances(selectedMeetup.id)"
                    class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RefreshCw :class="loadingAttendances ? 'animate-spin text-[#58a6ff]' : 'text-[#8b949e]'" class="w-3.5 h-3.5 shrink-0" />
                    <span>Refresh</span>
                  </button>

                  <button
                    v-if="selectedMeetup && selectedMeetup.status === 'ACTIVE'"
                    type="button"
                    @click="handleFinalizeMeetup(selectedMeetup)"
                    class="gh-btn-primary h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Check class="w-3.5 h-3.5 shrink-0" />
                    <span>Finalisasi Poin</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Table Container -->
            <div class="flex-1 min-h-0 overflow-x-auto overflow-y-auto gh-box">
              <table class="w-full text-left text-xs border-collapse min-w-[780px]">
                <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d] text-xs font-semibold sticky top-0 z-10">
                  <tr>
                    <th class="py-2.5 px-3 whitespace-nowrap">Member Code</th>
                    <th class="py-2.5 px-3 whitespace-nowrap">Nama</th>
                    <th class="py-2.5 px-3 whitespace-nowrap">Nickname</th>
                    <th class="py-2.5 px-3 whitespace-nowrap">Domisili</th>
                    <th class="py-2.5 px-3 text-center whitespace-nowrap">Status</th>
                    <th class="py-2.5 px-3 text-center whitespace-nowrap">Point</th>
                    <th class="py-2.5 px-3 whitespace-nowrap">Verifikasi</th>
                    <th class="py-2.5 px-3 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#21262d]">
                  <tr v-if="loadingAttendances">
                    <td colspan="8" class="text-center py-12 text-[#8b949e] text-xs">
                      <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
                      Memuat data presensi meetup...
                    </td>
                  </tr>
                  <tr v-else-if="filteredAttendances.length === 0">
                    <td colspan="8" class="text-center py-12 text-[#8b949e] text-xs">
                      Belum ada catatan presensi yang cocok dengan filter / pencarian.
                    </td>
                  </tr>
                  <tr
                    v-for="att in paginatedAttendances"
                    :key="att.id"
                    class="hover:bg-[#161b22]/70 transition-colors"
                  >
                    <td class="py-2.5 px-3 font-mono text-[#58a6ff] text-xs whitespace-nowrap">{{ att.member_code }}</td>
                    <td class="py-2.5 px-3 text-[#e6edf3] text-xs max-w-[160px] truncate">{{ att.member_name || '-' }}</td>
                    <td class="py-2.5 px-3 font-semibold text-[#e6edf3] whitespace-nowrap">{{ att.nickname }}</td>
                    <td class="py-2.5 px-3 text-[#8b949e] text-xs whitespace-nowrap">{{ att.member_domisili || '-' }}</td>
                    <td class="py-2.5 px-3 text-center whitespace-nowrap">
                      <span
                        class="inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border"
                        :class="
                          att.status === 'HADIR' ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' :
                          att.status === 'TIDAK_HADIR' ? 'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]' :
                          'bg-[#d29922]/10 border-[#d29922]/30 text-[#e3b341]'
                        "
                      >
                        {{ att.status }}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-center font-mono font-semibold whitespace-nowrap tabular-nums">
                      <span
                        :class="
                          att.points_delta > 0 ? 'text-[#3fb950]' :
                          att.points_delta < 0 ? 'text-[#ff7b72]' :
                          'text-[#8b949e]'
                        "
                      >
                        {{ att.points_delta > 0 ? '+' : '' }}{{ att.points_delta }}
                      </span>
                    </td>
                    <td class="py-2.5 px-3 text-xs min-w-[200px]">
                      <div class="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span
                          v-if="String(att.keterangan || '').startsWith('[Manual')"
                          class="px-1.5 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/35 text-[#e3b341] text-[10px] font-medium whitespace-nowrap"
                        >
                          Input Manual Admin
                        </span>
                        <span
                          v-if="att.exp_delta && att.exp_delta > 0"
                          class="px-1.5 py-0.5 rounded bg-[#238636]/15 border border-[#3fb950]/30 text-[#3fb950] text-[10px] font-mono font-medium whitespace-nowrap"
                        >
                          +{{ att.exp_delta }} EXP
                        </span>
                      </div>
                      <div class="text-[#e6edf3]">{{ att.keterangan || '-' }}</div>
                      <div v-if="att.distance_meters !== null && att.distance_meters !== undefined" class="text-[11px] font-mono text-[#58a6ff] mt-0.5">
                        📍 {{ att.distance_meters }}m · {{ att.scanned_at ? new Date(att.scanned_at).toLocaleTimeString('id-ID') : '' }}
                      </div>
                    </td>
                    <td class="py-2.5 px-3 text-right whitespace-nowrap">
                      <div v-if="canManageManualAttendance" class="inline-flex items-center justify-end gap-1">
                        <button
                          v-if="att.status !== 'HADIR'"
                          type="button"
                          @click="openEditAttendanceRemarkModal(att, 'HADIR')"
                          class="gh-btn-primary h-7 px-2.5 text-[11px] cursor-pointer whitespace-nowrap"
                          title="Tandai hadir susulan (lupa scan QR) + wajib remark"
                        >
                          Tandai Hadir
                        </button>
                        <button
                          v-else
                          type="button"
                          @click="openEditAttendanceRemarkModal(att, 'HADIR')"
                          class="gh-btn h-7 px-2 text-[11px] cursor-pointer whitespace-nowrap"
                          title="Edit catatan khusus / remark kehadiran"
                        >
                          Remark
                        </button>

                        <button
                          v-if="att.status !== 'IZIN'"
                          type="button"
                          @click="openEditAttendanceRemarkModal(att, 'IZIN')"
                          class="gh-btn h-7 px-2.5 text-[11px] cursor-pointer whitespace-nowrap"
                          title="Atur Dispensasi / Izin Dinas, Sakit, atau Kapal (+ wajib remark)"
                        >
                          Set Izin
                        </button>
                      </div>
                      <span v-else class="text-[11px] text-[#6e7681] italic">View only</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Footer & Pagination -->
          <div class="px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[#8b949e] shrink-0">
            <div class="text-xs text-center sm:text-left tabular-nums">
              Menampilkan <strong class="text-[#e6edf3]">{{ filteredAttendances.length === 0 ? 0 : (attendancePage - 1) * attendancePageSize + 1 }}</strong> –
              <strong class="text-[#e6edf3]">{{ Math.min(attendancePage * attendancePageSize, filteredAttendances.length) }}</strong>
              dari <strong class="text-[#58a6ff]">{{ filteredAttendances.length }}</strong> presensi
              <span v-if="filteredAttendances.length !== attendancesList.length" class="text-[#6e7681] ml-1">
                (dari {{ attendancesList.length }})
              </span>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
              <div v-if="attendanceTotalPages > 1" class="flex items-center gap-1 mx-auto sm:mx-0">
                <button
                  type="button"
                  @click="attendancePage--"
                  :disabled="attendancePage <= 1"
                  class="gh-btn w-7 h-7 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft class="w-3.5 h-3.5" />
                </button>
                <button
                  v-for="p in attendanceTotalPages"
                  :key="p"
                  type="button"
                  @click="attendancePage = p"
                  class="w-7 h-7 rounded-md text-xs font-mono flex items-center justify-center cursor-pointer border"
                  :class="attendancePage === p ? 'bg-[#1f6feb] border-[#388bfd] text-white font-semibold' : 'bg-[#21262d] border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]'"
                >
                  {{ p }}
                </button>
                <button
                  type="button"
                  @click="attendancePage++"
                  :disabled="attendancePage >= attendanceTotalPages"
                  class="gh-btn w-7 h-7 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight class="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                @click="monitorMeetupModalOpen = false"
                class="gh-btn h-8 px-4 text-xs cursor-pointer whitespace-nowrap ml-auto sm:ml-0"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal: Input Presensi Manual (Lupa Absen) & Remark Wajib -->
    <Teleport to="body">
      <div
        v-if="manualAttModalOpen"
        class="admin-primer fixed inset-0 z-[10000] flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
        @click.self="manualAttModalOpen = false"
      >
        <div
          class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-lg shadow-2xl my-auto flex flex-col overflow-hidden"
          style="max-height: min(90vh, 660px);"
        >
          <div class="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-[#30363d] bg-[#0d1117] shrink-0">
            <div class="flex items-center gap-2 text-[#e6edf3] font-semibold text-sm">
              <UserPlus class="w-4 h-4 text-[#58a6ff]" />
              <span>{{ manualAttMode === 'add' ? 'Catat Presensi Manual (Lupa Absen)' : 'Ubah Status & Catatan Khusus (Remark)' }}</span>
            </div>
            <button type="button" @click="manualAttModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">✕</button>
          </div>

          <form @submit.prevent="handleSaveManualAttendance" class="p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117] overflow-y-auto flex-1">
            <!-- Pencarian Member (Mode Tambah) -->
            <div v-if="manualAttMode === 'add'" class="space-y-2">
              <label class="block font-medium text-[#e6edf3]">Cari Member Terverifikasi *</label>
              <div class="relative">
                <Search class="w-3.5 h-3.5 text-[#6e7681] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  v-model="manualAttSearchQuery"
                  type="text"
                  placeholder="Ketik Nickname, Nama, atau Member Code..."
                  class="gh-input w-full h-9 pl-8 pr-3 text-xs"
                />
              </div>

              <div class="max-h-40 overflow-y-auto rounded-md border border-[#30363d] bg-[#161b22] divide-y divide-[#21262d]">
                <div v-if="isSearchingManualMembers" class="p-3 text-center text-[#8b949e] text-xs">
                  <RefreshCw class="w-4 h-4 animate-spin inline mr-1.5 text-[#58a6ff]" />
                  Mencari data member...
                </div>
                <div v-else-if="manualAttSearchResults.length === 0" class="p-3 text-center text-[#8b949e] text-xs">
                  Tidak ada member terverifikasi yang cocok.
                </div>
                <button
                  v-else
                  v-for="mem in manualAttSearchResults"
                  :key="mem.member_code"
                  type="button"
                  @click="selectedManualMember = mem"
                  class="w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition cursor-pointer"
                  :class="selectedManualMember?.member_code === mem.member_code ? 'bg-[#1f6feb]/20 text-[#e6edf3]' : 'hover:bg-[#21262d] text-[#e6edf3]'"
                >
                  <div class="min-w-0">
                    <div class="font-semibold truncate">{{ mem.nickname }} <span class="text-[#8b949e] font-normal">({{ mem.name }})</span></div>
                    <div class="text-[11px] text-[#8b949e] font-mono truncate">{{ mem.member_code }} · {{ mem.domisili || '-' }}</div>
                  </div>
                  <span
                    v-if="attendancesList.some((a) => a.member_code === mem.member_code)"
                    class="shrink-0 px-1.5 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/30 text-[#e3b341] text-[10px]"
                  >
                    {{ attendancesList.find((a) => a.member_code === mem.member_code)?.status }}
                  </span>
                </button>
              </div>
            </div>

            <!-- Info Member Terpilih -->
            <div
              v-if="selectedManualMember"
              class="p-2.5 rounded-md bg-[#161b22] border border-[#30363d] flex items-center justify-between gap-2"
            >
              <div class="min-w-0">
                <div class="text-[11px] text-[#8b949e]">Member Terpilih</div>
                <div class="font-semibold text-[#e6edf3] truncate">{{ selectedManualMember.nickname }} ({{ selectedManualMember.name }})</div>
                <div class="text-[11px] font-mono text-[#58a6ff]">{{ selectedManualMember.member_code }} · {{ selectedManualMember.domisili }}</div>
              </div>
              <span
                v-if="existingAttendanceForSelectedMember"
                class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#d29922]/15 border border-[#d29922]/30 text-[#e3b341]"
              >
                Status Lama: {{ existingAttendanceForSelectedMember.status }}
              </span>
            </div>

            <!-- Status Presensi -->
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Status Presensi *</label>
              <select v-model="manualAttForm.status" class="gh-input w-full h-9 px-3 text-xs">
                <option value="HADIR">HADIR (+1 Poin &amp; +EXP)</option>
                <option value="IZIN">IZIN (Dispensasi 0 Poin)</option>
                <option value="TIDAK_HADIR">TIDAK_HADIR</option>
              </select>
            </div>

            <!-- Preset & Remark Wajib -->
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1.5">Catatan Khusus / Remark Wajib (Audit) *</label>
              <div class="flex flex-wrap gap-1.5 mb-2">
                <button
                  v-for="preset in QUICK_MANUAL_REMARKS"
                  :key="preset"
                  type="button"
                  @click="manualAttForm.remark = preset"
                  class="gh-btn px-2 py-1 text-[10px] cursor-pointer text-left"
                >
                  + {{ preset }}
                </button>
              </div>
              <textarea
                v-model="manualAttForm.remark"
                rows="3"
                required
                placeholder="Contoh: Hadir langsung di lokasi bersama member Jakarta, lupa scan QR..."
                class="gh-input w-full p-2.5 text-xs"
              ></textarea>
              <p class="text-[11px] text-[#8b949e] mt-1">
                Otomatis tercatat sebagai penanggung jawab: <strong class="text-[#58a6ff]">@{{ currentUser.username || 'admin' }}</strong>
              </p>
            </div>

            <div v-if="manualAttError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs">
              {{ manualAttError }}
            </div>

            <div class="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-[#30363d]">
              <button type="button" @click="manualAttModalOpen = false" class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer">Batal</button>
              <button
                type="submit"
                :disabled="isSavingManualAtt || !selectedManualMember"
                class="gh-btn-primary w-full sm:w-auto h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw v-if="isSavingManualAtt" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSavingManualAtt ? 'Menyimpan...' : 'Simpan Presensi Manual' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal: QR Code Meetup -->
    <Teleport to="body">
      <div
        v-if="qrModalOpen && qrMeetup"
        class="admin-primer fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
        @click.self="qrModalOpen = false"
      >
        <div
          class="rounded-md border border-[#30363d] bg-[#161b22] p-5 sm:p-6 max-w-md w-full text-center shadow-2xl relative my-auto overflow-y-auto"
          style="max-height: min(92vh, 720px);"
        >
          <button
            type="button"
            @click="qrModalOpen = false"
            class="gh-btn absolute top-3 right-3 w-7 h-7 flex items-center justify-center cursor-pointer text-xs"
          >
            ✕
          </button>

          <span class="inline-block px-2.5 py-0.5 rounded-full bg-[#2f81f7]/10 border border-[#2f81f7]/30 text-[#58a6ff] text-[11px] font-medium uppercase mb-2.5">
            Presensi Wilayah {{ qrMeetup.region }}
          </span>

          <h3 class="text-base sm:text-lg font-semibold text-[#e6edf3] mb-1 break-words">
            {{ qrMeetup.title }}
          </h3>
          <p class="text-xs text-[#8b949e] mb-4 break-words">
            {{ qrMeetup.location_name }} · Radius toleransi: {{ qrMeetup.radius_meters || 10 }}m
          </p>

          <div class="p-3 sm:p-4 bg-white rounded-md inline-block mb-4 mx-auto border border-[#30363d]">
            <img
              :src="getQrImageUrl(qrMeetup.qr_token)"
              class="w-44 h-44 sm:w-56 sm:h-56 object-contain mx-auto"
              alt="QR Code Meetup"
            />
          </div>

          <p class="text-xs text-[#8b949e] mb-4">
            Scan QR code ini dengan kamera HP &amp; aktifkan GPS untuk validasi kehadiran.
          </p>

          <div class="flex flex-col sm:flex-row items-center justify-center gap-2">
            <a
              :href="`/meetup/scan?token=${qrMeetup.qr_token}`"
              target="_blank"
              class="gh-btn-primary w-full sm:w-auto h-8 px-4 inline-flex items-center justify-center text-xs"
            >
              Buka Halaman Scanner
            </a>
            <button
              type="button"
              @click="qrModalOpen = false"
              class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
