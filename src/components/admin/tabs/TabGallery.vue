<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import {
  Camera,
  Plus,
  RefreshCw,
  Search,
  ExternalLink,
  Calendar,
  MapPin,
  Edit,
  Trash2,
  AlertTriangle,
  Sparkles,
  Upload
} from 'lucide-vue-next';
import { useAdminGallery, type GalleryPhoto } from '@/composables/admin/useAdminGallery';
import { formatDate } from '@/utils/admin/adminFormatters';
import { compressBannerImage, formatFileSize } from '@/utils/imageCompressor';
import { useToast } from '@/composables/useToast';
import { useConfirm } from '@/composables/useConfirm';
import { adminApi } from '@/utils/admin/adminApi';

const props = withDefaults(
  defineProps<{
    meetupsList?: Array<{ id: number; title: string; meetup_date: string }>;
  }>(),
  {
    meetupsList: () => []
  }
);

const toast = useToast();
const { confirm: confirmModal } = useConfirm();
const { galleryList, loadingGallery, fetchGallery, saveGalleryPhoto, deleteGalleryPhoto } = useAdminGallery();

const gallerySearch = ref('');
const galleryRegionFilter = ref('all');
const galleryModalOpen = ref(false);
const galleryModalMode = ref<'create' | 'edit'>('create');
const editingGalleryId = ref<number | null>(null);
const galleryFormError = ref('');
const galleryUploadMode = ref<'url' | 'upload'>('url');
const isUploadingGalleryPhoto = ref(false);
const isSavingGallery = ref(false);
const galleryUploadError = ref('');
const galleryDateInputRef = ref<HTMLInputElement | null>(null);

const galleryCompressionStats = ref<{
  original: string;
  compressed: string;
  reduction: number;
} | null>(null);

const getLocalTodayDate = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const galleryForm = reactive({
  title: '',
  event_date: getLocalTodayDate(),
  region: 'BEKASI',
  location_name: '',
  meetup_id: null as number | null,
  image_url: '',
  description: '',
});

onMounted(() => {
  if (galleryList.value.length === 0) {
    fetchGallery();
  }
});

const openGalleryDatePicker = () => {
  if (galleryDateInputRef.value) {
    try {
      if (typeof (galleryDateInputRef.value as any).showPicker === 'function') {
        (galleryDateInputRef.value as any).showPicker();
      } else {
        galleryDateInputRef.value.focus();
      }
    } catch {
      galleryDateInputRef.value?.focus();
    }
  }
};

const setQuickGalleryDate = (offsetDays: number | 'last-sat' | 'last-sun') => {
  const d = new Date();
  if (typeof offsetDays === 'number') {
    d.setDate(d.getDate() + offsetDays);
  } else if (offsetDays === 'last-sat') {
    const day = d.getDay();
    const diff = day >= 6 ? (day - 6) : (day + 1);
    d.setDate(d.getDate() - (diff === 0 ? 7 : diff));
  } else if (offsetDays === 'last-sun') {
    const day = d.getDay();
    const diff = day === 0 ? 7 : day;
    d.setDate(d.getDate() - diff);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  galleryForm.event_date = `${year}-${month}-${day}`;
};

const filteredGallery = computed(() => {
  let list = galleryList.value;
  if (galleryRegionFilter.value !== 'all') {
    list = list.filter((g) => (g.region || '').toLowerCase() === galleryRegionFilter.value.toLowerCase());
  }
  if (gallerySearch.value.trim()) {
    const q = gallerySearch.value.toLowerCase().trim();
    list = list.filter((g) =>
      (g.title || '').toLowerCase().includes(q) ||
      (g.description || '').toLowerCase().includes(q) ||
      (g.location_name || '').toLowerCase().includes(q) ||
      (g.uploaded_by || '').toLowerCase().includes(q)
    );
  }
  return list;
});

const openAddGalleryModal = () => {
  galleryModalMode.value = 'create';
  editingGalleryId.value = null;
  galleryForm.title = '';
  galleryForm.event_date = getLocalTodayDate();
  galleryForm.region = 'BEKASI';
  galleryForm.location_name = '';
  galleryForm.meetup_id = null;
  galleryForm.image_url = '';
  galleryForm.description = '';
  galleryFormError.value = '';
  galleryUploadMode.value = 'url';
  galleryCompressionStats.value = null;
  galleryUploadError.value = '';
  galleryModalOpen.value = true;
};

const openEditGalleryModal = (item: GalleryPhoto) => {
  galleryModalMode.value = 'edit';
  editingGalleryId.value = item.id;
  galleryForm.title = item.title || '';
  galleryForm.event_date = item.event_date ? String(item.event_date).split('T')[0] : getLocalTodayDate();
  galleryForm.region = item.region || 'BEKASI';
  galleryForm.location_name = item.location_name || '';
  galleryForm.meetup_id = item.meetup_id || null;
  galleryForm.image_url = item.image_url || '';
  galleryForm.description = item.description || '';
  galleryFormError.value = '';
  galleryUploadMode.value = item.image_url && item.image_url.startsWith('/uploads') ? 'upload' : 'url';
  galleryCompressionStats.value = null;
  galleryUploadError.value = '';
  galleryModalOpen.value = true;
};

const processAndUploadGalleryPhoto = async (file: File) => {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    galleryUploadError.value = 'File harus berupa gambar (JPG, PNG, WebP).';
    return;
  }

  isUploadingGalleryPhoto.value = true;
  galleryUploadError.value = '';

  try {
    const originalSize = file.size;
    const compressedResult = await compressBannerImage(file, {
      maxWidth: 1920,
      maxHeight: 1080,
      quality: 0.85,
      targetAspect: 16 / 9,
    });
    const compressedSize = compressedResult.compressedSize;
    const reduction = compressedResult.reductionPercentage;

    galleryCompressionStats.value = {
      original: formatFileSize(originalSize),
      compressed: formatFileSize(compressedSize),
      reduction: Math.max(0, reduction),
    };

    const formData = new FormData();
    formData.append('photo', compressedResult.file);

    const res = await adminApi.post('/api/v1/gallery/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    if (res.data?.success && res.data?.url) {
      galleryForm.image_url = res.data.url;
      toast.success('Foto dokumentasi berhasil dikompresi & diunggah.', 'Upload Berhasil');
    } else {
      galleryUploadError.value = res.data?.message || 'Gagal mengunggah foto.';
    }
  } catch (err: any) {
    console.error('Error compress & upload gallery photo:', err);
    galleryUploadError.value = err.response?.data?.message || err.message || 'Gagal memproses gambar.';
  } finally {
    isUploadingGalleryPhoto.value = false;
  }
};

const handleGalleryFileSelect = (e: Event) => {
  const target = e.target as HTMLInputElement;
  if (target.files && target.files[0]) {
    processAndUploadGalleryPhoto(target.files[0]);
  }
};

const handleGalleryDrop = (e: DragEvent) => {
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
    processAndUploadGalleryPhoto(e.dataTransfer.files[0]);
  }
};

const resetGalleryPhoto = () => {
  galleryForm.image_url = '';
  galleryCompressionStats.value = null;
  galleryUploadError.value = '';
};

const handleSaveGallery = async () => {
  if (!galleryForm.title.trim()) {
    galleryFormError.value = 'Judul foto dokumentasi wajib diisi.';
    return;
  }
  if (!galleryForm.event_date) {
    galleryFormError.value = 'Tanggal acara wajib dipilih.';
    return;
  }
  if (!galleryForm.image_url.trim()) {
    galleryFormError.value = 'Foto dokumentasi (URL atau Upload) wajib diisi.';
    return;
  }

  isSavingGallery.value = true;
  galleryFormError.value = '';

  const payload = {
    title: galleryForm.title.trim(),
    event_date: galleryForm.event_date,
    region: galleryForm.region,
    location_name: galleryForm.location_name.trim() || null,
    meetup_id: galleryForm.meetup_id || null,
    image_url: galleryForm.image_url.trim(),
    description: galleryForm.description.trim() || null,
  };

  const res = await saveGalleryPhoto(galleryModalMode.value, editingGalleryId.value, payload);
  if (res.success) {
    toast.success(
      galleryModalMode.value === 'create' ? 'Foto galeri berhasil ditambahkan.' : 'Foto galeri berhasil diperbarui.',
      'Berhasil'
    );
    galleryModalOpen.value = false;
  } else {
    galleryFormError.value = res.message || 'Gagal menyimpan foto galeri.';
  }
  isSavingGallery.value = false;
};

const handleDeleteGallery = async (item: GalleryPhoto) => {
  const confirmed = await confirmModal({
    title: 'HAPUS FOTO DOKUMENTASI',
    message: `Apakah Anda yakin ingin menghapus foto "${item.title}" (${item.region})?\nTindakan ini tidak dapat dibatalkan.`,
    confirmText: 'Ya, Hapus Foto',
    cancelText: 'Batal',
    type: 'danger',
  });

  if (!confirmed) return;

  const res = await deleteGalleryPhoto(item.id);
  if (res.success) {
    toast.success('Foto galeri berhasil dihapus.', 'Terhapus');
  } else {
    toast.error(res.message || 'Gagal menghapus foto galeri.', 'Gagal');
  }
};
</script>

<template>
  <div class="space-y-4">
    <!-- Top Bar: Header & Actions -->
    <div class="gh-card p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
      <div>
        <div class="flex items-center gap-2">
          <Camera class="w-4 h-4 text-[#58a6ff]" />
          <h2 class="text-sm font-semibold text-[#e6edf3]">Gallery Meet Up &amp; Dokumentasi</h2>
          <span class="gh-counter">{{ galleryList.length }}</span>
        </div>
        <p class="text-xs text-[#8b949e] mt-1">
          Kelola foto kegiatan dan dokumentasi meetup regional komunitas XFIVE.
        </p>
      </div>
      <button
        type="button"
        @click="openAddGalleryModal"
        class="gh-btn-primary h-8 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer w-full md:w-auto whitespace-nowrap shrink-0"
      >
        <Plus class="w-3.5 h-3.5" />
        <span>Tambah Foto Dokumentasi</span>
      </button>
    </div>

    <!-- Summary Metric Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="gh-card p-4">
        <span class="text-xs text-[#8b949e]">Total Dokumentasi</span>
        <div class="text-2xl font-semibold text-[#e6edf3] mt-1 tabular-nums">{{ galleryList.length }}</div>
        <span class="text-[11px] text-[#8b949e]">Seluruh wilayah</span>
      </div>
      <div class="gh-card p-4">
        <span class="text-xs text-[#8b949e]">Bekasi</span>
        <div class="text-2xl font-semibold text-[#3fb950] mt-1 tabular-nums">
          {{ galleryList.filter(g => (g.region || '').toUpperCase() === 'BEKASI').length }}
        </div>
        <span class="text-[11px] text-[#8b949e]">Foto regional Bekasi</span>
      </div>
      <div class="gh-card p-4">
        <span class="text-xs text-[#8b949e]">Tangerang</span>
        <div class="text-2xl font-semibold text-[#d2a8ff] mt-1 tabular-nums">
          {{ galleryList.filter(g => (g.region || '').toUpperCase() === 'TANGERANG').length }}
        </div>
        <span class="text-[11px] text-[#8b949e]">Foto regional Tangerang</span>
      </div>
      <div class="gh-card p-4">
        <span class="text-xs text-[#8b949e]">Jakarta &amp; Lainnya</span>
        <div class="text-2xl font-semibold text-[#e3b341] mt-1 tabular-nums">
          {{ galleryList.filter(g => !['BEKASI', 'TANGERANG'].includes((g.region || '').toUpperCase())).length }}
        </div>
        <span class="text-[11px] text-[#8b949e]">Jakarta, Bogor &amp; Gathering</span>
      </div>
    </div>

    <!-- Filters & Search -->
    <div class="gh-card p-3.5 flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
      <div class="flex flex-col sm:flex-row gap-2 flex-1 min-w-0">
        <div class="relative flex-1 min-w-[200px]">
          <Search class="w-4 h-4 text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="gallerySearch"
            type="text"
            placeholder="Cari judul dokumentasi, tempat, uploader..."
            class="gh-input w-full h-8 pl-9 pr-3 text-xs"
          />
        </div>

        <select
          v-model="galleryRegionFilter"
          class="gh-input h-8 px-2.5 text-xs"
        >
          <option value="all">Semua Wilayah</option>
          <option value="BEKASI">Bekasi</option>
          <option value="TANGERANG">Tangerang</option>
          <option value="JAKARTA">Jakarta</option>
          <option value="BOGOR-DEPOK">Bogor-Depok</option>
          <option value="NASIONAL">Nasional</option>
          <option value="LAINNYA">Lainnya</option>
        </select>
      </div>

      <button
        type="button"
        @click="fetchGallery"
        class="gh-btn h-8 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <RefreshCw class="w-3.5 h-3.5 text-[#8b949e]" :class="loadingGallery ? 'animate-spin text-[#58a6ff]' : ''" />
        <span>Refresh</span>
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loadingGallery" class="gh-box p-12 text-center">
      <RefreshCw class="w-6 h-6 text-[#58a6ff] animate-spin mx-auto mb-2.5" />
      <p class="text-xs text-[#8b949e]">Memuat data galeri meetup...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredGallery.length === 0" class="gh-box p-12 text-center">
      <Camera class="w-10 h-10 text-[#6e7681] mx-auto mb-2.5" />
      <p class="text-sm font-semibold text-[#e6edf3]">Belum Ada Foto Dokumentasi</p>
      <p class="text-xs text-[#8b949e] mt-1 max-w-md mx-auto">
        {{ gallerySearch || galleryRegionFilter !== 'all' ? 'Tidak ada foto yang cocok dengan pencarian / filter Anda.' : 'Belum ada foto dokumentasi yang ditambahkan ke galeri meetup.' }}
      </p>
      <button
        v-if="!gallerySearch && galleryRegionFilter === 'all'"
        type="button"
        @click="openAddGalleryModal"
        class="gh-btn-primary mt-4 h-8 px-3.5 text-xs cursor-pointer"
      >
        + Tambah Foto Sekarang
      </button>
    </div>

    <!-- Gallery Cards Grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="photo in filteredGallery"
        :key="photo.id"
        class="group gh-card overflow-hidden flex flex-col hover:border-[#58a6ff]/50 transition-colors"
      >
        <div class="relative aspect-video w-full bg-[#010409] overflow-hidden border-b border-[#30363d]">
          <img
            :src="photo.image_url"
            :alt="photo.title"
            class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

          <div class="absolute top-2.5 left-2.5 flex flex-wrap gap-1 items-center">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#1f6feb] text-white">
              {{ photo.region }}
            </span>
            <span v-if="photo.meetup_title" class="px-2 py-0.5 rounded-full text-[10px] bg-[#0d1117]/85 border border-[#30363d] text-[#e6edf3]">
              {{ photo.meetup_title }}
            </span>
          </div>

          <div class="absolute top-2.5 right-2.5">
            <a
              :href="photo.image_url"
              target="_blank"
              rel="noopener noreferrer"
              title="Buka foto ukuran penuh"
              class="p-1.5 rounded-md bg-[#0d1117]/80 hover:bg-[#161b22] text-[#e6edf3] transition border border-[#30363d] inline-flex items-center"
            >
              <ExternalLink class="w-3.5 h-3.5" />
            </a>
          </div>

          <div class="absolute bottom-2 left-2.5 text-[11px] font-mono text-[#e6edf3] flex items-center gap-1.5">
            <Calendar class="w-3 h-3 text-[#58a6ff]" />
            <span>{{ formatDate(photo.event_date) }}</span>
          </div>
        </div>

        <div class="p-3.5 flex-1 flex flex-col justify-between space-y-3">
          <div class="space-y-1">
            <h3 class="text-sm font-semibold text-[#e6edf3] line-clamp-1">
              {{ photo.title }}
            </h3>
            <div v-if="photo.location_name" class="flex items-center gap-1.5 text-xs text-[#8b949e]">
              <MapPin class="w-3.5 h-3.5 text-[#58a6ff] shrink-0" />
              <span class="truncate">{{ photo.location_name }}</span>
            </div>
            <p v-if="photo.description" class="text-xs text-[#8b949e] line-clamp-2 leading-relaxed">
              {{ photo.description }}
            </p>
          </div>

          <div class="pt-2.5 border-t border-[#30363d] flex items-center justify-between text-xs">
            <span class="text-[11px] text-[#8b949e]">
              Oleh: <span class="text-[#e6edf3]">@{{ photo.uploaded_by || 'staff' }}</span>
            </span>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                @click="openEditGalleryModal(photo)"
                title="Edit Foto Dokumentasi"
                class="gh-btn h-7 px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Edit class="w-3 h-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                @click="handleDeleteGallery(photo)"
                title="Hapus Foto Dokumentasi"
                class="gh-btn-danger h-7 w-7 inline-flex items-center justify-center cursor-pointer"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: Add / Edit Gallery Photo -->
    <Teleport to="body">
      <div
        v-if="galleryModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
        <div class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-xl shadow-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117]">
            <div class="flex items-center gap-2 text-[#e6edf3] font-semibold text-sm">
              <Camera class="w-4 h-4 text-[#58a6ff]" />
              <span>{{ galleryModalMode === 'create' ? 'Tambah Foto Dokumentasi' : 'Edit Foto Dokumentasi' }}</span>
            </div>
            <button type="button" @click="galleryModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">✕</button>
          </div>

          <form @submit.prevent="handleSaveGallery" class="p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117] overflow-y-auto">
            <div v-if="galleryFormError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs flex items-center gap-2">
              <AlertTriangle class="w-4 h-4 shrink-0" />
              <span>{{ galleryFormError }}</span>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Judul Foto Dokumentasi *</label>
              <input
                v-model="galleryForm.title"
                type="text"
                required
                placeholder="Contoh: Keseruan Meetup Akbar Jabodetabek di Shinkai Cafe"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="font-medium text-[#e6edf3] mb-1 flex items-center justify-between">
                  <span>Tanggal Acara *</span>
                  <span class="text-[11px] text-[#58a6ff] font-normal">Date Picker</span>
                </label>
                <input
                  ref="galleryDateInputRef"
                  v-model="galleryForm.event_date"
                  type="date"
                  required
                  style="color-scheme: dark"
                  class="gh-input w-full h-9 px-3 text-xs cursor-pointer [color-scheme:dark]"
                  @click="openGalleryDatePicker"
                />
                <div class="flex items-center gap-1 mt-1.5 flex-wrap">
                  <span class="text-[11px] text-[#8b949e]">Cepat:</span>
                  <button
                    type="button"
                    @click="setQuickGalleryDate(0)"
                    class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    @click="setQuickGalleryDate(-1)"
                    class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer"
                  >
                    Kemarin
                  </button>
                  <button
                    type="button"
                    @click="setQuickGalleryDate('last-sat')"
                    class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer"
                  >
                    Sabtu Lalu
                  </button>
                  <button
                    type="button"
                    @click="setQuickGalleryDate('last-sun')"
                    class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer"
                  >
                    Minggu Lalu
                  </button>
                </div>
              </div>

              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Wilayah Domisili *</label>
                <select
                  v-model="galleryForm.region"
                  required
                  class="gh-input w-full h-9 px-3 text-xs"
                >
                  <option value="BEKASI">Bekasi</option>
                  <option value="TANGERANG">Tangerang</option>
                  <option value="JAKARTA">Jakarta</option>
                  <option value="BOGOR-DEPOK">Bogor-Depok</option>
                  <option value="NASIONAL">Nasional</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Nama Tempat / Venue</label>
                <input
                  v-model="galleryForm.location_name"
                  type="text"
                  placeholder="Contoh: Shinkai Pool & Cafe"
                  class="gh-input w-full h-9 px-3 text-xs"
                />
              </div>

              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Terhubung ke Agenda Meetup</label>
                <select
                  v-model="galleryForm.meetup_id"
                  class="gh-input w-full h-9 px-3 text-xs"
                >
                  <option :value="null">-- Dokumentasi Bebas (Tanpa Agenda) --</option>
                  <option v-for="m in props.meetupsList" :key="m.id" :value="m.id">
                    {{ m.title }} ({{ formatDate(m.meetup_date) }})
                  </option>
                </select>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="block font-medium text-[#e6edf3]">Foto Dokumentasi *</label>
                <div class="inline-flex rounded-md bg-[#161b22] border border-[#30363d] p-0.5">
                  <button
                    type="button"
                    @click="galleryUploadMode = 'url'"
                    :class="galleryUploadMode === 'url' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                    class="px-2 py-0.5 rounded text-[11px] transition cursor-pointer"
                  >
                    URL Link
                  </button>
                  <button
                    type="button"
                    @click="galleryUploadMode = 'upload'"
                    :class="galleryUploadMode === 'upload' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                    class="px-2 py-0.5 rounded text-[11px] transition cursor-pointer inline-flex items-center gap-1"
                  >
                    <Sparkles class="w-3 h-3 text-[#58a6ff]" />
                    <span>Upload WebP</span>
                  </button>
                </div>
              </div>

              <div v-if="galleryUploadMode === 'url'" class="space-y-1.5">
                <input
                  v-model="galleryForm.image_url"
                  type="url"
                  placeholder="https://images.unsplash.com/... atau URL gambar"
                  class="gh-input w-full h-9 px-3 font-mono text-xs"
                />
                <p class="text-[11px] text-[#8b949e]">
                  Tempel link foto langsung dari hosting gambar, Cloudinary, atau Unsplash.
                </p>
              </div>

              <div v-else class="space-y-2">
                <div
                  v-if="!galleryForm.image_url"
                  @dragover.prevent
                  @drop.prevent="handleGalleryDrop"
                  class="border border-dashed border-[#30363d] hover:border-[#58a6ff] rounded-md p-5 text-center bg-[#161b22] transition cursor-pointer relative"
                >
                  <input
                    type="file"
                    accept="image/*"
                    @change="handleGalleryFileSelect"
                    class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <div v-if="isUploadingGalleryPhoto" class="space-y-2 py-2">
                    <RefreshCw class="w-5 h-5 text-[#58a6ff] animate-spin mx-auto" />
                    <p class="text-xs text-[#58a6ff]">Mengompresi ke WebP 16:9 &amp; mengunggah...</p>
                  </div>
                  <div v-else class="space-y-1 py-1">
                    <Upload class="w-5 h-5 text-[#58a6ff] mx-auto mb-1" />
                    <p class="text-xs font-medium text-[#e6edf3]">Tarik &amp; lepas foto atau <span class="text-[#58a6ff] underline">Pilih File</span></p>
                    <p class="text-[11px] text-[#8b949e]">
                      Otomatis dikompresi ke WebP 16:9 (~70KB).
                    </p>
                  </div>
                </div>

                <div v-if="galleryUploadError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs flex items-center gap-2">
                  <AlertTriangle class="w-3.5 h-3.5 shrink-0" />
                  <span>{{ galleryUploadError }}</span>
                </div>

                <div
                  v-if="galleryCompressionStats"
                  class="p-2.5 rounded-md bg-[#161b22] border border-[#30363d] flex items-center justify-between text-xs"
                >
                  <div class="flex items-center gap-2 text-[#8b949e]">
                    <Sparkles class="w-3.5 h-3.5 text-[#58a6ff]" />
                    <span>Kompresi: {{ galleryCompressionStats.original }} &rarr; <strong class="text-[#e6edf3]">{{ galleryCompressionStats.compressed }}</strong></span>
                  </div>
                  <span class="px-2 py-0.5 rounded-full bg-[#238636]/15 text-[#3fb950] text-[11px] font-medium">
                    Hemat {{ galleryCompressionStats.reduction }}%
                  </span>
                </div>
              </div>

              <div v-if="galleryForm.image_url" class="relative mt-2 rounded-md overflow-hidden border border-[#30363d] bg-[#010409] aspect-video group">
                <img
                  :src="galleryForm.image_url"
                  alt="Preview Dokumentasi"
                  class="w-full h-full object-cover"
                  @error="galleryUploadError = 'Gambar tidak dapat dimuat, periksa URL atau coba file lain.'"
                />
                <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    type="button"
                    @click="resetGalleryPhoto"
                    class="h-8 px-3 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                    <span>Ganti Foto</span>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Keterangan / Caption Momen</label>
              <textarea
                v-model="galleryForm.description"
                rows="3"
                placeholder="Ceritakan momen seru saat kumpul, dresscode, games, atau cerita menarik di balik meetup ini..."
                class="gh-input w-full p-2.5 text-xs resize-none"
              ></textarea>
            </div>

            <div class="flex flex-col-reverse sm:flex-row items-center justify-end gap-2 pt-3 border-t border-[#30363d]">
              <button
                type="button"
                @click="galleryModalOpen = false"
                class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isSavingGallery || isUploadingGalleryPhoto"
                class="gh-btn-primary w-full sm:w-auto h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw v-if="isSavingGallery" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSavingGallery ? 'Menyimpan...' : (galleryModalMode === 'create' ? 'Simpan Dokumentasi' : 'Perbarui Dokumentasi') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>
