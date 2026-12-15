<script setup lang="ts">
import { ref, computed } from 'vue';
import { Download, RefreshCw, CheckSquare, Square, FileSpreadsheet } from 'lucide-vue-next';
import type { Member } from '@/composables/admin/useAdminMembers';
import {
  EXPORTABLE_MEMBER_FIELDS,
  exportMembersToExcel,
  type ExportColumnSelection,
} from '@/utils/admin/memberExcelUtils';
import { useToast } from '@/composables/useToast';

const props = defineProps<{
  isOpen: boolean;
  allMembers: Member[];
  filteredMembers: Member[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const toast = useToast();

const exportScope = ref<'filtered' | 'all'>('all');
const isExporting = ref(false);

const columnConfigs = ref(
  EXPORTABLE_MEMBER_FIELDS.map((f) => ({
    key: f.key,
    label: f.label,
    headerLabel: f.label.replace(/\s*\([^)]*\)$/, ''),
    selected: Boolean(f.defaultExport),
  }))
);

const selectedCount = computed(() => columnConfigs.value.filter((c) => c.selected).length);

const targetMembersCount = computed(() =>
  exportScope.value === 'all' ? props.allMembers.length : props.filteredMembers.length
);

const applyPreset = (preset: 'default' | 'all' | 'pendataan') => {
  if (preset === 'all') {
    columnConfigs.value.forEach((c) => {
      c.selected = true;
    });
  } else if (preset === 'pendataan') {
    const pendataanKeys = new Set([
      'member_code',
      'unique_code_edit',
      'name',
      'nickname',
      'dob',
      'domisili',
      'tester',
      'instagram',
      'facebook',
      'quote',
    ]);
    columnConfigs.value.forEach((c) => {
      c.selected = pendataanKeys.has(c.key);
    });
  } else {
    const defMap = new Map(EXPORTABLE_MEMBER_FIELDS.map((f) => [f.key, Boolean(f.defaultExport)]));
    columnConfigs.value.forEach((c) => {
      c.selected = defMap.get(c.key) || false;
    });
  }
};

const handleExport = async () => {
  const chosen: ExportColumnSelection[] = columnConfigs.value
    .filter((c) => c.selected)
    .map((c) => ({
      key: c.key,
      headerLabel: c.headerLabel.trim() || c.label,
    }));

  if (chosen.length === 0) {
    toast.warning('Pilih minimal 1 kolom untuk di-export.', 'Kolom Kosong');
    return;
  }

  const list = exportScope.value === 'all' ? props.allMembers : props.filteredMembers;
  if (list.length === 0) {
    toast.warning('Tidak ada data member yang tersedia untuk di-export.', 'Data Kosong');
    return;
  }

  isExporting.value = true;
  try {
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `XFIVE_Members_${exportScope.value}_${dateStr}.xlsx`;
    await exportMembersToExcel(list, chosen, filename);
    toast.success(`Berhasil meng-export ${list.length} data member (${chosen.length} kolom).`, 'Export Sukses');
    emit('close');
  } catch (err: any) {
    console.error('Export Excel error:', err);
    toast.error(err?.message || 'Gagal membuat file Excel.', 'Export Gagal');
  } finally {
    isExporting.value = false;
  }
};
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="admin-primer fixed inset-0 z-[9999] flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      @click.self="emit('close')"
    >
      <div
        class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-2xl shadow-2xl my-auto flex flex-col overflow-hidden"
        style="max-height: min(90vh, 720px);"
      >
        <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117] shrink-0">
          <div class="flex items-center gap-2 text-[#e6edf3] font-semibold text-sm">
            <FileSpreadsheet class="w-4 h-4 text-[#3fb950]" />
            <span>Export Database Members ke Excel (.xlsx)</span>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div class="p-4 sm:p-5 space-y-4 text-xs bg-[#0d1117] overflow-y-auto flex-1">
          <!-- Scope Data -->
          <div class="gh-card p-3 space-y-2">
            <div class="font-medium text-[#e6edf3]">Cakupan Data Member</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                @click="exportScope = 'all'"
                class="p-2.5 rounded-md border text-left transition cursor-pointer"
                :class="
                  exportScope === 'all'
                    ? 'bg-[#2f81f7]/10 border-[#58a6ff] text-[#e6edf3]'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                "
              >
                <div class="font-semibold">Seluruh Database ({{ allMembers.length }} member)</div>
                <div class="text-[11px] text-[#8b949e] mt-0.5">Ekspor seluruh data tanpa filter aktif.</div>
              </button>
              <button
                type="button"
                @click="exportScope = 'filtered'"
                class="p-2.5 rounded-md border text-left transition cursor-pointer"
                :class="
                  exportScope === 'filtered'
                    ? 'bg-[#2f81f7]/10 border-[#58a6ff] text-[#e6edf3]'
                    : 'bg-[#161b22] border-[#30363d] text-[#8b949e]'
                "
              >
                <div class="font-semibold">Hasil Filter Saat Ini ({{ filteredMembers.length }} member)</div>
                <div class="text-[11px] text-[#8b949e] mt-0.5">Hanya data yang tampil di pencarian/filter.</div>
              </button>
            </div>
          </div>

          <!-- Column Mapping Selector -->
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-medium text-[#e6edf3]">
                Mapping Kolom Export ({{ selectedCount }} dipilih)
              </span>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" @click="applyPreset('default')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">
                  Preset Standar DB
                </button>
                <button type="button" @click="applyPreset('pendataan')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">
                  Preset Pendataan
                </button>
                <button type="button" @click="applyPreset('all')" class="gh-btn px-2 py-0.5 text-[11px] cursor-pointer">
                  Pilih Semua
                </button>
              </div>
            </div>

            <div class="gh-box divide-y divide-[#21262d] max-h-72 overflow-y-auto">
              <div
                v-for="col in columnConfigs"
                :key="col.key"
                class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 hover:bg-[#161b22]"
              >
                <button
                  type="button"
                  @click="col.selected = !col.selected"
                  class="flex items-center gap-2 text-left cursor-pointer flex-1 min-w-0"
                >
                  <CheckSquare v-if="col.selected" class="w-4 h-4 text-[#3fb950] shrink-0" />
                  <Square v-else class="w-4 h-4 text-[#6e7681] shrink-0" />
                  <span class="text-[#e6edf3] truncate" :class="!col.selected && 'text-[#8b949e]'">{{ col.label }}</span>
                </button>

                <div class="flex items-center gap-1.5 sm:w-52 shrink-0">
                  <span class="text-[10px] text-[#8b949e]">Header:</span>
                  <input
                    v-model="col.headerLabel"
                    type="text"
                    :disabled="!col.selected"
                    class="gh-input h-7 px-2 text-xs flex-1 disabled:opacity-40"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22] flex flex-col-reverse sm:flex-row items-center justify-between gap-2 shrink-0">
          <span class="text-[11px] text-[#8b949e]">
            Total akan diunduh: <strong class="text-[#e6edf3]">{{ targetMembersCount }}</strong> baris · <strong class="text-[#58a6ff]">{{ selectedCount }}</strong> kolom
          </span>
          <div class="flex items-center gap-2 w-full sm:w-auto">
            <button type="button" @click="emit('close')" class="gh-btn flex-1 sm:flex-none h-8 px-4 text-xs cursor-pointer">
              Batal
            </button>
            <button
              type="button"
              @click="handleExport"
              :disabled="isExporting || selectedCount === 0 || targetMembersCount === 0"
              class="gh-btn-primary flex-1 sm:flex-none h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw v-if="isExporting" class="w-3.5 h-3.5 animate-spin" />
              <Download v-else class="w-3.5 h-3.5" />
              <span>{{ isExporting ? 'Membuat Excel...' : 'Download .xlsx' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
