<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  Upload,
  RefreshCw,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle2,
  Sparkles,
} from 'lucide-vue-next';
import { adminApi } from '@/utils/admin/adminApi';
import { useToast } from '@/composables/useToast';
import {
  IMPORTABLE_MEMBER_FIELDS,
  autoDetectImportMapping,
  parseMemberExcelWithColors,
  type ParsedMemberExcelResult,
} from '@/utils/admin/memberExcelUtils';

const props = defineProps<{
  isOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'synced'): void;
}>();

const toast = useToast();

const step = ref<1 | 2 | 3>(1);
const isParsing = ref(false);
const isLoadingPreview = ref(false);
const isExecutingSync = ref(false);
const dragOver = ref(false);
const parseError = ref('');
const fileName = ref('');
const parsedExcel = ref<ParsedMemberExcelResult | null>(null);
const headerMapping = ref<Record<string, string>>({});
const checkedUpdateColumns = ref<Record<string, boolean>>({});
const autoSkipRed = ref(true);
const preserveExistingNonEmpty = ref(true);
const onlyUpdateExisting = ref(false);

const previewFilter = ref<'all' | 'INSERT' | 'UPDATE' | 'CANDIDATE_MATCH' | 'SKIP'>('all');
const previewSummary = ref<any>(null);
const previewItems = ref<any[]>([]);
const candidateResolutions = ref<Record<number, 'update' | 'insert' | 'skip'>>({});
const manualSkippedRows = ref<Set<number>>(new Set());

const resetAll = () => {
  step.value = 1;
  parseError.value = '';
  fileName.value = '';
  parsedExcel.value = null;
  headerMapping.value = {};
  checkedUpdateColumns.value = {};
  autoSkipRed.value = true;
  preserveExistingNonEmpty.value = true;
  onlyUpdateExisting.value = false;
  previewFilter.value = 'all';
  previewSummary.value = null;
  previewItems.value = [];
  candidateResolutions.value = {};
  manualSkippedRows.value = new Set();
};

const closeAndReset = () => {
  resetAll();
  emit('close');
};

const processExcelFile = async (file: File) => {
  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    parseError.value = 'Gunakan file Excel berformat .xlsx agar pembacaan warna cell baris merah akurat.';
    return;
  }

  parseError.value = '';
  isParsing.value = true;
  try {
    const res = await parseMemberExcelWithColors(file);
    parsedExcel.value = res;
    fileName.value = file.name;
    headerMapping.value = autoDetectImportMapping(res.headers);
    const initialChecked: Record<string, boolean> = {};
    for (const dbKey of Object.values(headerMapping.value)) {
      if (dbKey && dbKey !== 'member_code') {
        initialChecked[dbKey] = true;
      }
    }
    checkedUpdateColumns.value = initialChecked;
    step.value = 2;
  } catch (err: any) {
    console.error('Parse Excel error:', err);
    parseError.value = err?.message || 'Gagal membaca file Excel.';
  } finally {
    isParsing.value = false;
  }
};

const handleFileInput = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) await processExcelFile(file);
};

const handleDrop = async (e: DragEvent) => {
  dragOver.value = false;
  const file = e.dataTransfer?.files?.[0];
  if (file) await processExcelFile(file);
};

const mappedTargetsCount = computed(
  () => Object.values(headerMapping.value).filter((v) => Boolean(v)).length
);

const selectedUpdateColumns = computed(() => {
  const unique = new Set<string>();
  for (const dbKey of Object.values(headerMapping.value)) {
    if (dbKey && dbKey !== 'member_code' && checkedUpdateColumns.value[dbKey]) {
      unique.add(dbKey);
    }
  }
  return Array.from(unique);
});

const onMappingChange = (hdr: string) => {
  const target = headerMapping.value[hdr];
  if (target && target !== 'member_code' && checkedUpdateColumns.value[target] === undefined) {
    checkedUpdateColumns.value = { ...checkedUpdateColumns.value, [target]: true };
  }
};

const applyUpdatePreset = (preset: 'email_wa' | 'all' | 'none') => {
  const next: Record<string, boolean> = {};
  const mappedKeys = Object.values(headerMapping.value).filter((k) => Boolean(k) && k !== 'member_code');
  for (const k of mappedKeys) {
    if (preset === 'all') next[k] = true;
    else if (preset === 'email_wa') next[k] = k === 'email' || k === 'whatsapp';
    else next[k] = false;
  }
  checkedUpdateColumns.value = next;
  if (preset === 'email_wa') {
    onlyUpdateExisting.value = true;
    preserveExistingNonEmpty.value = true;
  }
};

const buildSyncRowsPayload = (includeResolutions = false) => {
  if (!parsedExcel.value) return [];
  return parsedExcel.value.rows.map((r) => {
    const fields: Record<string, any> = {};
    for (const [excelHeader, dbKey] of Object.entries(headerMapping.value)) {
      if (!dbKey) continue;
      fields[dbKey] = r.values[excelHeader] ?? '';
    }

    const isRed = autoSkipRed.value && (r.hasRedFill || r.hasOrangeMarker);
    const isManualSkip = manualSkippedRows.value.has(r.rowNumber);
    const candidateItem = previewItems.value.find((it) => it.rowNumber === r.rowNumber);

    return {
      rowNumber: r.rowNumber,
      skipRed: isRed,
      skipManual: isManualSkip,
      redReason: r.skipReason,
      ...(includeResolutions && candidateItem?.action === 'CANDIDATE_MATCH'
        ? {
            candidateAction: candidateResolutions.value[r.rowNumber] || 'update',
            candidateMemberId: candidateItem.candidate?.id,
          }
        : {}),
      fields,
    };
  });
};

const runDryRunPreview = async () => {
  if (mappedTargetsCount.value === 0) {
    toast.warning('Map minimal 1 kolom Excel ke kolom DB members terlebih dahulu.', 'Mapping Kosong');
    return;
  }
  if (selectedUpdateColumns.value.length === 0) {
    toast.warning('Centang minimal 1 kolom yang ingin di-update (selain member_code sebagai kunci WHERE).', 'Checklist Kosong');
    return;
  }

  isLoadingPreview.value = true;
  try {
    const res = await adminApi.post('/api/v1/admin/members/import-sync', {
      dryRun: true,
      preserveExistingNonEmpty: preserveExistingNonEmpty.value,
      onlyUpdateExisting: onlyUpdateExisting.value,
      allowedColumns: selectedUpdateColumns.value,
      rows: buildSyncRowsPayload(false),
    });

    if (res.data?.success) {
      previewSummary.value = res.data.summary;
      previewItems.value = res.data.items || [];
      candidateResolutions.value = {};
      for (const item of previewItems.value) {
        if (item.action === 'CANDIDATE_MATCH') {
          candidateResolutions.value[item.rowNumber] = 'update';
        }
      }
      previewFilter.value = 'all';
      step.value = 3;
    } else {
      toast.error(res.data?.message || 'Gagal membuat preview import sync.', 'Preview Gagal');
    }
  } catch (err: any) {
    toast.error(err.response?.data?.message || 'Gagal menghubungi server saat preview sync.', 'Error');
  } finally {
    isLoadingPreview.value = false;
  }
};

const filteredPreviewItems = computed(() => {
  if (previewFilter.value === 'all') return previewItems.value;
  if (previewFilter.value === 'SKIP') {
    return previewItems.value.filter((i) =>
      ['SKIP_RED', 'SKIP_MANUAL', 'SKIP_INVALID', 'SKIP_NO_MATCH'].includes(i.action)
    );
  }
  return previewItems.value.filter((i) => i.action === previewFilter.value);
});

const toggleRowManualSkip = (rowNumber: number) => {
  const next = new Set(manualSkippedRows.value);
  if (next.has(rowNumber)) next.delete(rowNumber);
  else next.add(rowNumber);
  manualSkippedRows.value = next;
  runDryRunPreview();
};

const executeRealSync = async () => {
  isExecutingSync.value = true;
  try {
    const res = await adminApi.post('/api/v1/admin/members/import-sync', {
      dryRun: false,
      preserveExistingNonEmpty: preserveExistingNonEmpty.value,
      onlyUpdateExisting: onlyUpdateExisting.value,
      allowedColumns: selectedUpdateColumns.value,
      rows: buildSyncRowsPayload(true),
    });

    if (res.data?.success) {
      toast.success(res.data.message || 'Import & Sync Excel berhasil!', 'Sync Berhasil');
      emit('synced');
      closeAndReset();
    } else {
      toast.error(res.data?.message || 'Gagal mengeksekusi sync ke database.', 'Sync Gagal');
    }
  } catch (err: any) {
    toast.error(err.response?.data?.message || 'Terjadi kesalahan saat sync database.', 'Sync Error');
  } finally {
    isExecutingSync.value = false;
  }
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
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
            <FileSpreadsheet class="w-4 h-4 text-[#58a6ff]" />
            <div>
              <h2 class="text-sm font-semibold text-[#e6edf3]">Import &amp; Sync Excel ke Database Members</h2>
              <p class="text-[11px] text-[#8b949e]">
                Langkah {{ step }} dari 3 · Smart Matching (`member_code` DB dipertahankan) &amp; Auto-Skip Baris Merah
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="closeAndReset"
            class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>

        <!-- Step Indicator -->
        <div class="px-4 sm:px-5 py-2 border-b border-[#30363d] bg-[#161b22] flex items-center gap-2 text-[11px] shrink-0 overflow-x-auto">
          <span :class="step === 1 ? 'text-[#58a6ff] font-semibold' : 'text-[#3fb950]'">1. Upload .xlsx</span>
          <ArrowRight class="w-3 h-3 text-[#6e7681]" />
          <span :class="step === 2 ? 'text-[#58a6ff] font-semibold' : step > 2 ? 'text-[#3fb950]' : 'text-[#8b949e]'">
            2. Mapping Kolom
          </span>
          <ArrowRight class="w-3 h-3 text-[#6e7681]" />
          <span :class="step === 3 ? 'text-[#58a6ff] font-semibold' : 'text-[#8b949e]'">
            3. Preview &amp; Eksekusi Sync
          </span>
        </div>

        <!-- Body -->
        <div class="p-4 sm:p-5 text-xs bg-[#0d1117] overflow-y-auto flex-1 space-y-4">
          <!-- STEP 1: Upload -->
          <div v-if="step === 1" class="space-y-4">
            <div
              @dragover.prevent="dragOver = true"
              @dragleave.prevent="dragOver = false"
              @drop.prevent="handleDrop"
              :class="dragOver ? 'border-[#58a6ff] bg-[#1c2128]' : 'border-[#30363d] bg-[#161b22]'"
              class="border-2 border-dashed hover:border-[#58a6ff] rounded-md p-8 text-center transition cursor-pointer relative"
            >
              <input
                type="file"
                accept=".xlsx"
                @change="handleFileInput"
                class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <div v-if="isParsing" class="space-y-2 py-4">
                <RefreshCw class="w-7 h-7 text-[#58a6ff] animate-spin mx-auto" />
                <p class="text-xs text-[#58a6ff]">Membaca struktur header &amp; warna cell Excel...</p>
              </div>
              <div v-else class="space-y-2 py-3">
                <Upload class="w-8 h-8 text-[#58a6ff] mx-auto" />
                <p class="text-sm font-medium text-[#e6edf3]">
                  Tarik &amp; lepas file Excel (<code>.xlsx</code>) atau <span class="text-[#58a6ff] underline">Pilih File</span>
                </p>
                <p class="text-[11px] text-[#8b949e] max-w-md mx-auto">
                  Sistem membaca header kolom dan otomatis mendeteksi baris highlight <strong>merah / oranye penanda</strong> untuk di-skip (tidak di-update dan tidak di-insert).
                </p>
              </div>
            </div>

            <div class="gh-card p-3 space-y-1.5 text-[11px] text-[#8b949e]">
              <div class="font-semibold text-[#e6edf3]">Aturan Sync Aman:</div>
              <div>• Data sudah ada di DB $\rightarrow$ <strong>UPDATE</strong> kolom termapping, dan <strong>pertahankan <code>member_code</code> DB</strong> (tidak ditimpa).</div>
              <div>• Data belum ada di DB $\rightarrow$ <strong>INSERT</strong> baru, otomatis generate <code>member_code</code> (jika kosong) &amp; <code>unique_code_edit</code>.</div>
              <div>• Kolom Excel yang tidak ada di DB (<code>Timestamp</code>, <code>Nomor WA</code>, <code>Divisi</code>, <code>Email</code>) otomatis diabaikan.</div>
            </div>

            <div v-if="parseError" class="p-3 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs">
              {{ parseError }}
            </div>
          </div>

          <!-- STEP 2: Column Mapper -->
          <div v-else-if="step === 2 && parsedExcel" class="space-y-4">
            <div class="gh-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div class="font-semibold text-[#e6edf3]">
                  File: <span class="text-[#58a6ff] font-mono">{{ fileName }}</span> ({{ parsedExcel.sheetName }})
                </div>
                <div class="text-[11px] text-[#8b949e] mt-0.5">
                  Terbaca <strong>{{ parsedExcel.rows.length }}</strong> baris data ·
                  <span class="text-[#ff7b72]"><strong>{{ parsedExcel.redSkippedCount }}</strong> baris warna merah/oranye terdeteksi</span>
                </div>
              </div>
              <button type="button" @click="resetAll" class="gh-btn h-7 px-2.5 text-[11px] cursor-pointer">
                Ganti File
              </button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label class="gh-card p-2.5 flex items-start gap-2 cursor-pointer">
                <input type="checkbox" v-model="autoSkipRed" class="mt-0.5 accent-[#3fb950]" />
                <div>
                  <div class="font-medium text-[#e6edf3]">Auto-Skip Baris Warna Merah</div>
                  <div class="text-[11px] text-[#8b949e]">Baris merah / oranye tidak di-update &amp; tidak di-insert.</div>
                </div>
              </label>

              <label class="gh-card p-2.5 flex items-start gap-2 cursor-pointer">
                <input type="checkbox" v-model="preserveExistingNonEmpty" class="mt-0.5 accent-[#3fb950]" />
                <div>
                  <div class="font-medium text-[#e6edf3]">Jangan Timpa Data Terisi</div>
                  <div class="text-[11px] text-[#8b949e]">Hanya isi kolom DB yang masih kosong / <code>-</code>.</div>
                </div>
              </label>

              <label class="gh-card p-2.5 flex items-start gap-2 cursor-pointer">
                <input type="checkbox" v-model="onlyUpdateExisting" class="mt-0.5 accent-[#58a6ff]" />
                <div>
                  <div class="font-medium text-[#e6edf3]">Hanya Update Existing</div>
                  <div class="text-[11px] text-[#8b949e]">Jangan <code>INSERT</code> member baru jika tidak ketemu.</div>
                </div>
              </label>
            </div>

            <div class="gh-card p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div class="text-[11px] text-[#8b949e]">
                Centang kolom yang boleh di-update. <code>member_code</code> selalu dipakai sebagai kunci <code>WHERE</code>.
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  @click="applyUpdatePreset('email_wa')"
                  class="gh-btn h-7 px-2.5 text-[11px] text-[#3fb950] border-[#2ea043]/40 hover:bg-[#238636]/20 cursor-pointer"
                >
                  Hanya Email &amp; WA
                </button>
                <button
                  type="button"
                  @click="applyUpdatePreset('all')"
                  class="gh-btn h-7 px-2.5 text-[11px] cursor-pointer"
                >
                  Centang Semua
                </button>
                <button
                  type="button"
                  @click="applyUpdatePreset('none')"
                  class="gh-btn h-7 px-2.5 text-[11px] cursor-pointer"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div class="gh-box overflow-hidden">
              <table class="w-full text-left text-xs border-collapse">
                <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d]">
                  <tr>
                    <th class="py-2 px-3 text-center whitespace-nowrap w-24">Update?</th>
                    <th class="py-2 px-3">Header Kolom Excel</th>
                    <th class="py-2 px-3">Contoh Data Baris Pertama</th>
                    <th class="py-2 px-3">Target Kolom Database `members`</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#21262d]">
                  <tr v-for="hdr in parsedExcel.headers" :key="hdr" class="hover:bg-[#161b22]/70">
                    <td class="py-2 px-3 text-center whitespace-nowrap">
                      <span
                        v-if="headerMapping[hdr] === 'member_code'"
                        class="inline-flex px-2 py-0.5 rounded bg-[#2f81f7]/10 border border-[#2f81f7]/35 text-[#58a6ff] font-mono text-[10px]"
                        title="Dipakai sebagai kunci pencocokan WHERE, tidak menimpa kode DB"
                      >
                        WHERE
                      </span>
                      <input
                        v-else-if="headerMapping[hdr]"
                        type="checkbox"
                        v-model="checkedUpdateColumns[headerMapping[hdr]]"
                        class="w-4 h-4 accent-[#3fb950] cursor-pointer align-middle"
                        :title="`Izinkan update kolom ${headerMapping[hdr]}`"
                      />
                      <span v-else class="text-[#6e7681]">-</span>
                    </td>
                    <td class="py-2 px-3 font-medium text-[#e6edf3] whitespace-nowrap">{{ hdr }}</td>
                    <td class="py-2 px-3 text-[#8b949e] max-w-[200px] truncate font-mono text-[11px]">
                      {{ parsedExcel.sampleRow[hdr] || '-' }}
                    </td>
                    <td class="py-2 px-3">
                      <select
                        v-model="headerMapping[hdr]"
                        @change="onMappingChange(hdr)"
                        class="gh-input w-full h-8 px-2.5 text-xs"
                      >
                        <option value="">-- Abaikan (Tidak Di-import) --</option>
                        <option
                          v-for="field in IMPORTABLE_MEMBER_FIELDS"
                          :key="field.key"
                          :value="field.key"
                        >
                          {{ field.label }}
                        </option>
                      </select>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- STEP 3: Dry-Run Preview -->
          <div v-else-if="step === 3 && previewSummary" class="space-y-3">
            <div class="gh-card p-2.5 text-[11px] text-[#8b949e] flex flex-wrap items-center gap-2">
              <span class="text-[#e6edf3] font-medium">Filter Update Aktif:</span>
              <span class="px-2 py-0.5 rounded bg-[#2f81f7]/10 border border-[#2f81f7]/30 text-[#58a6ff] font-mono">
                WHERE: member_code
              </span>
              <span class="px-2 py-0.5 rounded bg-[#238636]/15 border border-[#3fb950]/30 text-[#3fb950] font-mono">
                SET: {{ selectedUpdateColumns.join(', ') }}
              </span>
              <span
                v-if="onlyUpdateExisting"
                class="px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/35 text-[#e3b341] font-mono"
              >
                Update-Only (No Insert)
              </span>
              <span
                v-if="preserveExistingNonEmpty"
                class="px-2 py-0.5 rounded bg-[#238636]/15 border border-[#3fb950]/30 text-[#3fb950] font-mono"
              >
                Jangan Timpa DB Terisi
              </span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              <button
                type="button"
                @click="previewFilter = 'all'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'all' && 'border-[#58a6ff]'"
              >
                <div class="text-base font-bold text-[#e6edf3] tabular-nums">{{ previewSummary.total }}</div>
                <div class="text-[10px] text-[#8b949e]">Total Baris</div>
              </button>
              <button
                type="button"
                @click="previewFilter = 'INSERT'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'INSERT' && 'border-[#3fb950]'"
              >
                <div class="text-base font-bold text-[#3fb950] tabular-nums">{{ previewSummary.inserted }}</div>
                <div class="text-[10px] text-[#3fb950]">Insert Baru</div>
              </button>
              <button
                type="button"
                @click="previewFilter = 'UPDATE'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'UPDATE' && 'border-[#58a6ff]'"
              >
                <div class="text-base font-bold text-[#58a6ff] tabular-nums">{{ previewSummary.updated }}</div>
                <div class="text-[10px] text-[#58a6ff]">Update Existing</div>
              </button>
              <button
                type="button"
                @click="previewFilter = 'CANDIDATE_MATCH'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'CANDIDATE_MATCH' && 'border-[#d29922]'"
              >
                <div class="text-base font-bold text-[#e3b341] tabular-nums">{{ previewSummary.candidateMatches }}</div>
                <div class="text-[10px] text-[#e3b341]">Kandidat Nama+DOB</div>
              </button>
              <button
                type="button"
                @click="previewFilter = 'SKIP'"
                class="gh-card p-2 cursor-pointer"
                :class="previewFilter === 'SKIP' && 'border-[#f85149]'"
              >
                <div class="text-base font-bold text-[#ff7b72] tabular-nums">
                  {{ (previewSummary.skippedRed || 0) + (previewSummary.skippedInvalid || 0) + (previewSummary.skippedNoMatch || 0) }}
                </div>
                <div class="text-[10px] text-[#ff7b72]">Skip</div>
              </button>
            </div>

            <div class="gh-box overflow-x-auto max-h-80 overflow-y-auto">
              <table class="w-full text-left text-xs border-collapse">
                <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d] sticky top-0 z-10">
                  <tr>
                    <th class="py-2 px-3 whitespace-nowrap">Row</th>
                    <th class="py-2 px-3 whitespace-nowrap">Aksi</th>
                    <th class="py-2 px-3 whitespace-nowrap">Kode Excel / DB</th>
                    <th class="py-2 px-3 whitespace-nowrap">Nama &amp; Nickname</th>
                    <th class="py-2 px-3">Keterangan Sync</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[#21262d]">
                  <tr v-for="item in filteredPreviewItems" :key="item.rowNumber" class="hover:bg-[#161b22]/70">
                    <td class="py-2 px-3 font-mono text-[#8b949e]">#{{ item.rowNumber }}</td>
                    <td class="py-2 px-3 whitespace-nowrap">
                      <span
                        class="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                        :class="
                          item.action === 'INSERT'
                            ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]'
                            : item.action === 'UPDATE'
                              ? 'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]'
                              : item.action === 'CANDIDATE_MATCH'
                                ? 'bg-[#d29922]/15 border-[#d29922]/35 text-[#e3b341]'
                                : 'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]'
                        "
                      >
                        {{ item.action }}
                      </span>
                    </td>
                    <td class="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                      <div class="text-[#8b949e]">XL: {{ item.excelMemberCode }}</div>
                      <div v-if="item.dbMemberCode" class="text-[#58a6ff]">DB: {{ item.dbMemberCode }}</div>
                    </td>
                    <td class="py-2 px-3">
                      <div class="font-semibold text-[#e6edf3]">{{ item.nickname }}</div>
                      <div class="text-[11px] text-[#8b949e]">{{ item.name }}</div>
                    </td>
                    <td class="py-2 px-3 text-[11px] text-[#8b949e] space-y-1">
                      <div>{{ item.reason }}</div>
                      <div v-if="item.action === 'CANDIDATE_MATCH'" class="flex items-center gap-1.5 pt-1">
                        <select v-model="candidateResolutions[item.rowNumber]" class="gh-input h-7 px-2 text-[11px]">
                          <option value="update">Update ke {{ item.candidate?.nickname }} ({{ item.candidate?.member_code }})</option>
                          <option value="insert">Insert sebagai Member Baru</option>
                          <option value="skip">Skip baris ini</option>
                        </select>
                      </div>
                      <div v-else-if="item.action === 'INSERT' || item.action === 'UPDATE'">
                        <button
                          type="button"
                          @click="toggleRowManualSkip(item.rowNumber)"
                          class="text-[10px] text-[#8b949e] hover:text-[#ff7b72] underline cursor-pointer"
                        >
                          Skip baris ini manual
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22] flex flex-col-reverse sm:flex-row items-center justify-between gap-2 shrink-0">
          <div class="text-[11px] text-[#8b949e]">
            <span v-if="step === 2">
              Termapping: <strong class="text-[#58a6ff]">{{ mappedTargetsCount }}</strong> ·
              Diceklis update: <strong class="text-[#3fb950]">{{ selectedUpdateColumns.length }}</strong>
            </span>
            <span v-else-if="step === 3">
              Siap dijalankan: <strong class="text-[#3fb950]">{{ previewSummary?.inserted || 0 }} Insert</strong> +
              <strong class="text-[#58a6ff]">{{ previewSummary?.updated || 0 }} Update</strong>
            </span>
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
              v-if="step === 3"
              type="button"
              @click="step = 2"
              class="gh-btn flex-1 sm:flex-none h-8 px-3 text-xs cursor-pointer"
            >
              Ubah Mapping
            </button>

            <button
              v-if="step === 2"
              type="button"
              @click="runDryRunPreview"
              :disabled="isLoadingPreview || mappedTargetsCount === 0 || selectedUpdateColumns.length === 0"
              class="gh-btn-primary flex-1 sm:flex-none h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw v-if="isLoadingPreview" class="w-3.5 h-3.5 animate-spin" />
              <Sparkles v-else class="w-3.5 h-3.5" />
              <span>{{ isLoadingPreview ? 'Menganalisis...' : 'Lanjut ke Preview' }}</span>
            </button>

            <button
              v-if="step === 3"
              type="button"
              @click="executeRealSync"
              :disabled="isExecutingSync"
              class="gh-btn-primary flex-1 sm:flex-none h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw v-if="isExecutingSync" class="w-3.5 h-3.5 animate-spin" />
              <CheckCircle2 v-else class="w-3.5 h-3.5" />
              <span>{{ isExecutingSync ? 'Menyinkronkan...' : 'Jalankan Sync ke Database' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
