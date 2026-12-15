<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue';
import {
  Camera,
  FolderOpen,
  FileSpreadsheet,
  RefreshCw,
  ArrowRight,
  Upload,
  CheckCircle2,
} from 'lucide-vue-next';
import { adminApi } from '@/utils/admin/adminApi';
import { useToast } from '@/composables/useToast';
import { compressBannerImage } from '@/utils/imageCompressor';
import {
  autoDetectImportMapping,
  parseMemberExcelWithColors,
} from '@/utils/admin/memberExcelUtils';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'uploaded'): void;
}>();

const toast = useToast();

interface LocalBioFile {
  fileIndex: number;
  file: File;
  filename: string;
  previewUrl: string;
}

const step = ref<1 | 2 | 3>(1);
const selectedFiles = ref<LocalBioFile[]>([]);
const excelBridgeMap = ref<Record<string, { name?: string; nickname?: string; dob?: string; isRed?: boolean }>>({});
const excelFileName = ref('');
const excelRedCount = ref(0);
const isParsingExcel = ref(false);
const autoSkipRed = ref(true);
const skipExisting = ref(false); // default false sesuai konfirmasi user ("rata2 kebanyakan null gpp timpa aja")

const isMatching = ref(false);
const matchSummary = ref<any>(null);
const matchItems = ref<any[]>([]);
const memberOptions = ref<Array<{ id: number; member_code: string; name: string; nickname: string; face_image_path: string }>>([]);
const previewFilter = ref<'all' | 'READY' | 'SKIP' | 'UNMATCHED'>('all');
const manualOverrides = ref<Record<number, { memberId: number | null; skip: boolean }>>({});

const isUploading = ref(false);
const uploadDone = ref(false);
const uploadProgress = ref({ current: 0, total: 0, success: 0, failed: 0 });
const uploadErrors = ref<Array<{ filename: string; message: string }>>([]);
const errorMsg = ref('');

const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

const revokePreviewUrls = () => {
  for (const f of selectedFiles.value) {
    try {
      URL.revokeObjectURL(f.previewUrl);
    } catch {}
  }
};

onBeforeUnmount(revokePreviewUrls);

const resetAll = () => {
  revokePreviewUrls();
  step.value = 1;
  selectedFiles.value = [];
  excelBridgeMap.value = {};
  excelFileName.value = '';
  excelRedCount.value = 0;
  autoSkipRed.value = true;
  skipExisting.value = false;
  matchSummary.value = null;
  matchItems.value = [];
  memberOptions.value = [];
  previewFilter.value = 'all';
  manualOverrides.value = {};
  isUploading.value = false;
  uploadDone.value = false;
  uploadProgress.value = { current: 0, total: 0, success: 0, failed: 0 };
  uploadErrors.value = [];
  errorMsg.value = '';
};

const closeAndReset = () => {
  if (isUploading.value) return;
  resetAll();
  emit('close');
};

const handleFilesPicked = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const filesList = Array.from(input.files || []).filter((f) => ALLOWED_IMAGE_EXT.test(f.name));
  if (filesList.length === 0) {
    errorMsg.value = 'Tidak ada file gambar (.jpg, .jpeg, .png, .webp) yang valid di folder/pilihan tersebut.';
    return;
  }

  revokePreviewUrls();
  errorMsg.value = '';
  selectedFiles.value = filesList.map((file, idx) => ({
    fileIndex: idx,
    file,
    filename: file.name,
    previewUrl: URL.createObjectURL(file),
  }));
  input.value = '';
};

const handleExcelBridgePicked = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    errorMsg.value = 'File Excel jembatan harus berformat .xlsx.';
    return;
  }

  errorMsg.value = '';
  isParsingExcel.value = true;
  try {
    const parsed = await parseMemberExcelWithColors(file);
    const mapping = autoDetectImportMapping(parsed.headers);

    const codeHeader = Object.keys(mapping).find((h) => mapping[h] === 'member_code');
    const nameHeader = Object.keys(mapping).find((h) => mapping[h] === 'name');
    const nickHeader = Object.keys(mapping).find((h) => mapping[h] === 'nickname');
    const dobHeader = Object.keys(mapping).find((h) => mapping[h] === 'dob');

    if (!codeHeader) {
      throw new Error('Kolom "Kode Member" tidak terdeteksi di file Excel tersebut.');
    }

    const bridge: Record<string, { name?: string; nickname?: string; dob?: string; isRed?: boolean }> = {};
    let redCount = 0;

    for (const row of parsed.rows) {
      const code = String(row.values[codeHeader] || '').trim().toUpperCase();
      if (!code) continue;
      const isRed = row.hasRedFill || row.hasOrangeMarker;
      if (isRed) redCount++;
      bridge[code] = {
        name: nameHeader ? String(row.values[nameHeader] || '').trim() : '',
        nickname: nickHeader ? String(row.values[nickHeader] || '').trim() : '',
        dob: dobHeader ? String(row.values[dobHeader] || '').trim() : '',
        isRed,
      };
    }

    excelBridgeMap.value = bridge;
    excelFileName.value = file.name;
    excelRedCount.value = redCount;
  } catch (err: any) {
    errorMsg.value = err?.message || 'Gagal membaca file Excel jembatan.';
  } finally {
    isParsingExcel.value = false;
    input.value = '';
  }
};

const runMatchPreview = async () => {
  if (selectedFiles.value.length === 0) {
    errorMsg.value = 'Pilih folder atau minimal 1 file foto biometrik terlebih dahulu.';
    return;
  }

  errorMsg.value = '';
  isMatching.value = true;
  try {
    const res = await adminApi.post('/api/v1/admin/members/biometric-bulk-match', {
      autoSkipRed: autoSkipRed.value,
      skipExisting: skipExisting.value,
      excelBridge: excelBridgeMap.value,
      files: selectedFiles.value.map((f) => ({
        fileIndex: f.fileIndex,
        filename: f.filename,
      })),
    });

    if (res.data?.success) {
      matchSummary.value = res.data.summary;
      matchItems.value = res.data.items || [];
      memberOptions.value = res.data.memberOptions || [];
      manualOverrides.value = {};
      for (const it of matchItems.value) {
        manualOverrides.value[it.fileIndex] = {
          memberId: it.status === 'READY' && it.member ? it.member.id : null,
          skip: it.status !== 'READY',
        };
      }
      previewFilter.value = 'all';
      step.value = 2;
    } else {
      errorMsg.value = res.data?.message || 'Gagal mencocokkan daftar foto biometrik.';
    }
  } catch (err: any) {
    errorMsg.value = err.response?.data?.message || 'Gagal menghubungi server saat matching foto.';
  } finally {
    isMatching.value = false;
  }
};

const readyUploadQueue = computed(() => {
  return matchItems.value
    .map((it) => {
      const ov = manualOverrides.value[it.fileIndex];
      const targetMemberId = ov?.memberId ?? (it.member?.id || null);
      const isSkipped = ov ? ov.skip : it.status !== 'READY';
      return {
        ...it,
        targetMemberId,
        isSkipped,
      };
    })
    .filter((it) => !it.isSkipped && Boolean(it.targetMemberId));
});

const filteredPreviewItems = computed(() => {
  if (previewFilter.value === 'all') return matchItems.value;
  if (previewFilter.value === 'SKIP') {
    return matchItems.value.filter((it) => it.status === 'SKIP_RED' || it.status === 'SKIP_EXISTING');
  }
  return matchItems.value.filter((it) => it.status === previewFilter.value);
});

const onManualMemberChange = (fileIndex: number, memberIdStr: string) => {
  const id = parseInt(memberIdStr, 10) || null;
  manualOverrides.value[fileIndex] = {
    memberId: id,
    skip: !id,
  };
};

const toggleRowSkip = (it: any) => {
  const cur = manualOverrides.value[it.fileIndex] || {
    memberId: it.member?.id || null,
    skip: it.status !== 'READY',
  };
  const nextSkip = !cur.skip;
  manualOverrides.value[it.fileIndex] = {
    memberId: cur.memberId ?? (it.member?.id || null),
    skip: nextSkip,
  };
};

const getFilePreviewUrl = (fileIndex: number) => {
  return selectedFiles.value[fileIndex]?.previewUrl || '';
};

const startBatchUpload = async () => {
  const queue = readyUploadQueue.value;
  if (queue.length === 0) {
    toast.warning('Tidak ada foto berstatus siap upload.', 'Antrean Kosong');
    return;
  }

  step.value = 3;
  isUploading.value = true;
  uploadDone.value = false;
  uploadErrors.value = [];
  uploadProgress.value = { current: 0, total: queue.length, success: 0, failed: 0 };

  const BATCH_SIZE = 10;
  for (let start = 0; start < queue.length; start += BATCH_SIZE) {
    const chunk = queue.slice(start, start + BATCH_SIZE);
    const formData = new FormData();

    for (const item of chunk) {
      const localEntry = selectedFiles.value[item.fileIndex];
      if (!localEntry) continue;
      let fileToSend: File = localEntry.file;

      if (fileToSend.size > 1.5 * 1024 * 1024) {
        try {
          const compressed = await compressBannerImage(fileToSend, {
            targetWidth: 720,
            targetHeight: 900,
            quality: 0.85,
            targetAspect: 4 / 5,
          });
          fileToSend = compressed.file;
        } catch {}
      }

      formData.append('files', fileToSend);
      formData.append('memberIds', String(item.targetMemberId));
    }

    try {
      const res = await adminApi.post('/api/v1/admin/members/biometric-bulk-upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const results = Array.isArray(res.data?.results) ? res.data.results : [];
      for (const r of results) {
        if (r.status === 'ok') {
          uploadProgress.value.success++;
        } else {
          uploadProgress.value.failed++;
          uploadErrors.value.push({
            filename: r.filename,
            message: r.message || 'Gagal disimpan.',
          });
        }
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Koneksi batch gagal.';
      for (const item of chunk) {
        uploadProgress.value.failed++;
        uploadErrors.value.push({ filename: item.filename, message: msg });
      }
    }

    uploadProgress.value.current = Math.min(queue.length, start + chunk.length);
  }

  isUploading.value = false;
  uploadDone.value = true;
  if (uploadProgress.value.success > 0) {
    emit('uploaded');
    toast.success(
      `${uploadProgress.value.success} foto biometrik berhasil diunggah & dipetakan ke DB.`,
      'Bulk Upload Selesai'
    );
  }
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.isOpen"
      class="admin-primer fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
      @click.self="closeAndReset"
    >
      <div
        class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-4xl shadow-2xl my-auto flex flex-col overflow-hidden"
        style="max-height: calc(100vh - 2rem); height: min(88vh, 760px);"
      >
        <!-- Header -->
        <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117] shrink-0">
          <div class="flex items-center gap-2.5">
            <Camera class="w-4 h-4 text-[#58a6ff]" />
            <div>
              <h2 class="text-sm font-semibold text-[#e6edf3]">Bulk Upload Foto Biometrik Member</h2>
              <p class="text-[11px] text-[#8b949e]">
                Langkah {{ step }} dari 3 · Mapping kode ujung filename (<code>name-nick-X5-XXXXXXXX.jpg</code>) ke DB <code>members</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="closeAndReset"
            :disabled="isUploading"
            class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        <!-- Step Indicator -->
        <div class="px-4 sm:px-5 py-2 border-b border-[#30363d] bg-[#161b22] flex items-center gap-2 text-[11px] shrink-0 overflow-x-auto">
          <span :class="step === 1 ? 'text-[#58a6ff] font-semibold' : 'text-[#3fb950]'">1. Pilih Folder Foto &amp; Excel</span>
          <ArrowRight class="w-3 h-3 text-[#6e7681]" />
          <span :class="step === 2 ? 'text-[#58a6ff] font-semibold' : step > 2 ? 'text-[#3fb950]' : 'text-[#8b949e]'">
            2. Preview &amp; Mapping
          </span>
          <ArrowRight class="w-3 h-3 text-[#6e7681]" />
          <span :class="step === 3 ? 'text-[#58a6ff] font-semibold' : 'text-[#8b949e]'">
            3. Upload &amp; Progress
          </span>
        </div>

        <!-- Body -->
        <div class="p-4 sm:p-5 text-xs bg-[#0d1117] overflow-y-auto flex-1 space-y-4">
          <!-- STEP 1 -->
          <div v-if="step === 1" class="space-y-4">
            <div class="gh-card p-4 space-y-3">
              <div class="font-semibold text-[#e6edf3]">1. Pilih Folder / File Foto Biometrik</div>
              <p class="text-[11px] text-[#8b949e]">
                Pilih langsung folder <code>G:\Download\biometric-images</code> (atau pilih beberapa file gambar sekaligus).
              </p>

              <div class="flex flex-wrap gap-2">
                <label class="gh-btn-blue h-9 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer relative">
                  <FolderOpen class="w-4 h-4" />
                  <span>Pilih 1 Folder Biometrik</span>
                  <input
                    type="file"
                    webkitdirectory
                    multiple
                    accept="image/*"
                    @change="handleFilesPicked"
                    class="hidden"
                  />
                </label>

                <label class="gh-btn h-9 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload class="w-4 h-4" />
                  <span>Pilih Beberapa File Gambar</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    @change="handleFilesPicked"
                    class="hidden"
                  />
                </label>
              </div>

              <div v-if="selectedFiles.length > 0" class="p-2.5 rounded-md bg-[#238636]/10 border border-[#3fb950]/30 text-[#3fb950] text-xs">
                ✓ Terpilih <strong>{{ selectedFiles.length }}</strong> file gambar siap dipetakan (contoh: <code>{{ selectedFiles[0]?.filename }}</code>).
              </div>
            </div>

            <div class="gh-card p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <div class="font-semibold text-[#e6edf3]">2. File Excel Jembatan (Opsional, Sangat Direkomendasikan)</div>
                  <p class="text-[11px] text-[#8b949e] mt-0.5">
                    Membantu mencocokkan kode ujung Excel (misal <code>X5-F7UZ2D5G</code>) ke <code>member_code</code> DB lama (<code>X5-MEMBER-XXXXX</code>) serta men-skip baris merah Excel.
                  </p>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <label class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer">
                  <FileSpreadsheet class="w-3.5 h-3.5 text-[#3fb950]" />
                  <span>{{ isParsingExcel ? 'Membaca Excel...' : (excelFileName ? 'Ganti Excel Jembatan' : 'Upload File Excel (.xlsx)') }}</span>
                  <input type="file" accept=".xlsx" @change="handleExcelBridgePicked" class="hidden" />
                </label>

                <span v-if="excelFileName" class="text-[11px] text-[#58a6ff] font-mono">
                  {{ excelFileName }} ({{ Object.keys(excelBridgeMap).length }} kode · {{ excelRedCount }} merah)
                </span>
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label class="gh-card p-2.5 flex items-start gap-2 cursor-pointer">
                <input type="checkbox" v-model="autoSkipRed" class="mt-0.5 accent-[#3fb950]" />
                <div>
                  <div class="font-medium text-[#e6edf3]">Auto-Skip Baris Merah Excel</div>
                  <div class="text-[11px] text-[#8b949e]">Foto dengan kode baris merah/oranye di Excel tidak di-upload.</div>
                </div>
              </label>

              <label class="gh-card p-2.5 flex items-start gap-2 cursor-pointer">
                <input type="checkbox" v-model="skipExisting" class="mt-0.5 accent-[#3fb950]" />
                <div>
                  <div class="font-medium text-[#e6edf3]">Lewati Member Yang Sudah Punya Biometrik</div>
                  <div class="text-[11px] text-[#8b949e]">Nonaktif = boleh menimpa <code>face_image_path</code> yang ada.</div>
                </div>
              </label>
            </div>

            <div v-if="errorMsg" class="p-3 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs">
              {{ errorMsg }}
            </div>
          </div>

          <!-- STEP 2: Preview -->
          <div v-else-if="step === 2 && matchSummary" class="space-y-3">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <button
                type="button"
                @click="previewFilter = 'all'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'all' && 'border-[#58a6ff]'"
              >
                <div class="text-base font-bold text-[#e6edf3] tabular-nums">{{ matchSummary.total }}</div>
                <div class="text-[10px] text-[#8b949e]">Total File</div>
              </button>
              <button
                type="button"
                @click="previewFilter = 'READY'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'READY' && 'border-[#3fb950]'"
              >
                <div class="text-base font-bold text-[#3fb950] tabular-nums">{{ readyUploadQueue.length }}</div>
                <div class="text-[10px] text-[#3fb950]">Siap Upload</div>
              </button>
              <button
                type="button"
                @click="previewFilter = 'SKIP'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'SKIP' && 'border-[#f85149]'"
              >
                <div class="text-base font-bold text-[#ff7b72] tabular-nums">
                  {{ (matchSummary.skipRed || 0) + (matchSummary.skipExisting || 0) }}
                </div>
                <div class="text-[10px] text-[#ff7b72]">Skip Merah / Existing</div>
              </button>
              <button
                type="button"
                @click="previewFilter = 'UNMATCHED'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'UNMATCHED' && 'border-[#d29922]'"
              >
                <div class="text-base font-bold text-[#e3b341] tabular-nums">{{ matchSummary.unmatched }}</div>
                <div class="text-[10px] text-[#e3b341]">Belum Cocok</div>
              </button>
            </div>

            <div class="gh-box overflow-x-auto max-h-96 overflow-y-auto">
              <table class="w-full text-left text-xs border-collapse">
                <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d] sticky top-0 z-10">
                  <tr>
                    <th class="py-2 px-3">Foto</th>
                    <th class="py-2 px-3">Nama File &amp; Kode</th>
                    <th class="py-2 px-3">Status</th>
                    <th class="py-2 px-3">Target Member DB</th>
                    <th class="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#21262d]">
                  <tr v-for="it in filteredPreviewItems" :key="it.fileIndex" class="hover:bg-[#161b22]/70">
                    <td class="py-2 px-3">
                      <img
                        :src="getFilePreviewUrl(it.fileIndex)"
                        :alt="it.filename"
                        class="w-10 h-10 rounded object-cover border border-[#30363d] bg-[#010409]"
                      />
                    </td>
                    <td class="py-2 px-3 max-w-[230px]">
                      <div class="font-mono text-[11px] text-[#e6edf3] truncate" :title="it.filename">{{ it.filename }}</div>
                      <div class="text-[10px] text-[#58a6ff] font-mono">Kode Ujung: {{ it.excelCode }}</div>
                    </td>
                    <td class="py-2 px-3 whitespace-nowrap">
                      <span
                        class="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                        :class="
                          !manualOverrides[it.fileIndex]?.skip
                            ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]'
                            : it.status === 'UNMATCHED'
                              ? 'bg-[#d29922]/15 border-[#d29922]/35 text-[#e3b341]'
                              : 'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]'
                        "
                      >
                        {{ manualOverrides[it.fileIndex]?.skip ? (it.status === 'READY' ? 'SKIP_MANUAL' : it.status) : 'SIAP UPLOAD' }}
                      </span>
                    </td>
                    <td class="py-2 px-3 min-w-[220px]">
                      <div v-if="it.member">
                        <div class="font-semibold text-[#e6edf3]">{{ it.member.nickname }} ({{ it.member.name }})</div>
                        <div class="text-[11px] text-[#8b949e] font-mono">{{ it.member.member_code }} · {{ it.matchMethod }}</div>
                      </div>
                      <div v-else-if="it.status === 'UNMATCHED'" class="space-y-1">
                        <select
                          :value="manualOverrides[it.fileIndex]?.memberId || ''"
                          @change="onManualMemberChange(it.fileIndex, ($event.target as HTMLSelectElement).value)"
                          class="gh-input w-full h-7 px-2 text-[11px]"
                        >
                          <option value="">-- Pilih Member Manual (Atau Biarkan Skip) --</option>
                          <option v-for="opt in memberOptions" :key="opt.id" :value="opt.id">
                            {{ opt.nickname }} ({{ opt.name }}) - {{ opt.member_code }}
                          </option>
                        </select>
                      </div>
                      <div v-else class="text-[11px] text-[#8b949e]">{{ it.reason }}</div>
                    </td>
                    <td class="py-2 px-3 text-right whitespace-nowrap">
                      <button
                        v-if="it.member"
                        type="button"
                        @click="toggleRowSkip(it)"
                        class="gh-btn h-7 px-2 text-[11px] cursor-pointer"
                      >
                        {{ manualOverrides[it.fileIndex]?.skip ? 'Aktifkan' : 'Skip' }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- STEP 3: Upload Progress -->
          <div v-else-if="step === 3" class="space-y-4 py-4">
            <div class="gh-card p-5 space-y-3 text-center">
              <RefreshCw v-if="isUploading" class="w-8 h-8 text-[#58a6ff] animate-spin mx-auto" />
              <CheckCircle2 v-else class="w-9 h-9 text-[#3fb950] mx-auto" />

              <div class="text-sm font-semibold text-[#e6edf3]">
                {{ isUploading ? 'Mengunggah Foto Biometrik Secara Bertahap...' : 'Proses Bulk Upload Selesai!' }}
              </div>
              <div class="text-xs text-[#8b949e] font-mono tabular-nums">
                {{ uploadProgress.current }} / {{ uploadProgress.total }} diproses ·
                <span class="text-[#3fb950]">{{ uploadProgress.success }} Berhasil</span> ·
                <span class="text-[#ff7b72]">{{ uploadProgress.failed }} Gagal</span>
              </div>

              <div class="w-full h-2.5 rounded-full bg-[#21262d] overflow-hidden border border-[#30363d]">
                <div
                  class="h-full bg-[#238636] transition-all duration-300"
                  :style="{ width: `${uploadProgress.total ? Math.round((uploadProgress.current / uploadProgress.total) * 100) : 0}%` }"
                ></div>
              </div>
            </div>

            <div v-if="uploadErrors.length > 0" class="gh-box p-3 space-y-1 max-h-48 overflow-y-auto">
              <div class="font-semibold text-[#ff7b72] text-xs mb-1">File Gagal ({{ uploadErrors.length }}):</div>
              <div v-for="(err, idx) in uploadErrors" :key="idx" class="text-[11px] text-[#8b949e] font-mono">
                {{ err.filename }}: {{ err.message }}
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22] flex flex-col-reverse sm:flex-row items-center justify-between gap-2 shrink-0">
          <div class="text-[11px] text-[#8b949e]">
            <span v-if="step === 1">Total dipilih: <strong class="text-[#58a6ff]">{{ selectedFiles.length }}</strong> foto</span>
            <span v-else-if="step === 2">Antrean siap upload: <strong class="text-[#3fb950]">{{ readyUploadQueue.length }}</strong> foto</span>
          </div>

          <div class="flex items-center gap-2 w-full sm:w-auto">
            <button
              v-if="step === 2"
              type="button"
              @click="step = 1"
              class="gh-btn flex-1 sm:flex-none h-8 px-3 text-xs cursor-pointer"
            >
              Kembali
            </button>

            <button
              v-if="step === 1"
              type="button"
              @click="runMatchPreview"
              :disabled="isMatching || selectedFiles.length === 0"
              class="gh-btn-primary flex-1 sm:flex-none h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw v-if="isMatching" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isMatching ? 'Mencocokkan...' : 'Lanjut ke Preview Mapping' }}</span>
            </button>

            <button
              v-if="step === 2"
              type="button"
              @click="startBatchUpload"
              :disabled="readyUploadQueue.length === 0"
              class="gh-btn-primary flex-1 sm:flex-none h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Upload class="w-3.5 h-3.5" />
              <span>Upload {{ readyUploadQueue.length }} Foto Biometrik</span>
            </button>

            <button
              v-if="step === 3"
              type="button"
              @click="closeAndReset"
              :disabled="isUploading"
              class="gh-btn-primary flex-1 sm:flex-none h-8 px-4 text-xs disabled:opacity-50 cursor-pointer"
            >
              Selesai &amp; Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
