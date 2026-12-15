<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import {
  Scale,
  Plus,
  Search,
  Edit,
  Trash2,
  RefreshCw,
  Save,
  X,
  ExternalLink,
  AlertTriangle,
  BookOpen
} from 'lucide-vue-next';
import { useAdminRules, type RuleItem } from '@/composables/admin/useAdminRules';
import { useToast } from '@/composables/useToast';

const toast = useToast();
const { rulesList, loadingRules, fetchRules, createRule, updateRule, deleteRule } = useAdminRules();

const searchQuery = ref('');
const modalOpen = ref(false);
const modalMode = ref<'create' | 'edit'>('create');
const isSaving = ref(false);
const formError = ref('');

const deleteModalOpen = ref(false);
const ruleToDelete = ref<RuleItem | null>(null);
const isDeleting = ref(false);

const chapterMode = ref<'existing' | 'custom'>('existing');
const form = reactive({
  id: 0,
  chapter_title: '',
  chapter_order: 1,
  subtitle: '',
  content: '',
  item_order: 1,
});

onMounted(() => {
  fetchRules('community');
});

const existingChapters = computed(() => {
  const map = new Map<string, number>();
  for (const r of rulesList.value) {
    if (!map.has(r.chapter_title)) {
      map.set(r.chapter_title, r.chapter_order);
    }
  }
  return Array.from(map.entries())
    .map(([title, order]) => ({ title, order }))
    .sort((a, b) => a.order - b.order);
});

const filteredChapters = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const grouped = new Map<string, { title: string; chapter_order: number; items: RuleItem[] }>();

  for (const item of rulesList.value) {
    if (
      q &&
      !item.chapter_title.toLowerCase().includes(q) &&
      !item.subtitle.toLowerCase().includes(q) &&
      !item.content.toLowerCase().includes(q)
    ) {
      continue;
    }
    if (!grouped.has(item.chapter_title)) {
      grouped.set(item.chapter_title, {
        title: item.chapter_title,
        chapter_order: item.chapter_order,
        items: [],
      });
    }
    grouped.get(item.chapter_title)!.items.push(item);
  }

  return Array.from(grouped.values()).sort((a, b) => a.chapter_order - b.chapter_order);
});

const openCreateModal = () => {
  modalMode.value = 'create';
  form.id = 0;
  const firstChap = existingChapters.value[0];
  if (firstChap) {
    chapterMode.value = 'existing';
    form.chapter_title = firstChap.title;
    form.chapter_order = firstChap.order;
  } else {
    chapterMode.value = 'custom';
    form.chapter_title = 'BAB I – KETENTUAN UMUM';
    form.chapter_order = 1;
  }
  form.subtitle = '';
  form.content = '';
  form.item_order = rulesList.value.length + 1;
  formError.value = '';
  modalOpen.value = true;
};

const openEditModal = (item: RuleItem) => {
  modalMode.value = 'edit';
  form.id = item.id;
  form.chapter_title = item.chapter_title;
  form.chapter_order = item.chapter_order;
  form.subtitle = item.subtitle;
  form.content = item.content;
  form.item_order = item.item_order;
  chapterMode.value = existingChapters.value.some((c) => c.title === item.chapter_title) ? 'existing' : 'custom';
  formError.value = '';
  modalOpen.value = true;
};

const onSelectExistingChapter = (title: string) => {
  form.chapter_title = title;
  const found = existingChapters.value.find((c) => c.title === title);
  if (found) {
    form.chapter_order = found.order;
  }
};

const handleSubmit = async () => {
  formError.value = '';
  if (!form.chapter_title.trim() || !form.subtitle.trim() || !form.content.trim()) {
    formError.value = 'Nama BAB, judul pasal, dan isi pasal wajib diisi.';
    return;
  }

  isSaving.value = true;
  const payload = {
    id: modalMode.value === 'edit' ? form.id : undefined,
    tab_key: 'community',
    chapter_title: form.chapter_title.trim(),
    chapter_order: Number(form.chapter_order) || 1,
    subtitle: form.subtitle.trim(),
    content: form.content.trim(),
    item_order: Number(form.item_order) || 1,
  };

  const res = modalMode.value === 'create' ? await createRule(payload) : await updateRule(payload);
  isSaving.value = false;

  if (res.success) {
    modalOpen.value = false;
    toast.success(res.message, modalMode.value === 'create' ? 'Pasal Ditambahkan' : 'Pasal Diperbarui');
  } else {
    formError.value = res.message || 'Gagal menyimpan perubahan pasal.';
  }
};

const promptDelete = (item: RuleItem) => {
  ruleToDelete.value = item;
  deleteModalOpen.value = true;
};

const confirmDelete = async () => {
  if (!ruleToDelete.value) return;
  isDeleting.value = true;
  const res = await deleteRule(ruleToDelete.value.id);
  isDeleting.value = false;

  if (res.success) {
    deleteModalOpen.value = false;
    ruleToDelete.value = null;
    toast.success(res.message, 'Pasal Dihapus');
  } else {
    toast.error(res.message || 'Gagal menghapus pasal.', 'Error');
  }
};
</script>

<template>
  <div class="space-y-4">
    <!-- Header Toolbar -->
    <div class="gh-card p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 min-w-0">
        <div class="relative flex-1 max-w-md">
          <Search class="w-4 h-4 text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Cari BAB, pasal, atau isi aturan..."
            class="gh-input w-full h-8 pl-9 pr-3 text-xs"
          />
        </div>
        <span class="text-xs text-[#8b949e] px-1">
          Total: <strong class="text-[#e6edf3]">{{ rulesList.length }}</strong> pasal
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <a
          href="/rules?tab=community"
          target="_blank"
          class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5"
        >
          <ExternalLink class="w-3.5 h-3.5 text-[#58a6ff]" />
          <span>Lihat Halaman Publik</span>
        </a>
        <button
          type="button"
          @click="fetchRules('community')"
          :disabled="loadingRules"
          class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loadingRules }" />
          <span>Refresh</span>
        </button>
        <button
          type="button"
          @click="openCreateModal"
          class="gh-btn-primary h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Tambah Pasal</span>
        </button>
      </div>
    </div>

    <!-- Loading / Empty -->
    <div v-if="loadingRules && rulesList.length === 0" class="gh-card p-12 text-center text-xs text-[#8b949e]">
      <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
      Memuat daftar pasal peraturan...
    </div>

    <div v-else-if="filteredChapters.length === 0" class="gh-card p-10 text-center text-xs text-[#8b949e]">
      Tidak ada pasal yang cocok dengan pencarian Anda.
    </div>

    <!-- Grouped Chapters -->
    <div v-else class="space-y-4">
      <div
        v-for="chapter in filteredChapters"
        :key="chapter.title"
        class="gh-card overflow-hidden"
      >
        <div class="px-4 py-3 bg-[#161b22] border-b border-[#30363d] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <BookOpen class="w-4 h-4 text-[#58a6ff] shrink-0" />
            <h3 class="text-xs sm:text-sm font-semibold text-[#e6edf3] truncate">
              {{ chapter.title }}
            </h3>
            <span class="px-1.5 py-0.5 rounded bg-[#21262d] border border-[#30363d] text-[10px] font-mono text-[#8b949e]">
              BAB #{{ chapter.chapter_order }}
            </span>
          </div>
          <span class="text-[11px] text-[#8b949e] shrink-0">{{ chapter.items.length }} pasal</span>
        </div>

        <div class="divide-y divide-[#21262d]">
          <div
            v-for="item in chapter.items"
            :key="item.id"
            class="p-4 bg-[#0d1117] hover:bg-[#161b22]/50 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3"
          >
            <div class="space-y-1.5 min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-1.5 py-0.5 rounded bg-[#21262d] border border-[#30363d] text-[10px] font-mono text-[#d2a8ff]">
                  Urutan #{{ item.item_order }}
                </span>
                <h4 class="text-xs sm:text-sm font-semibold text-[#58a6ff]">
                  {{ item.subtitle }}
                </h4>
              </div>
              <p class="text-xs text-[#c9d1d9] whitespace-pre-line leading-relaxed pl-3 border-l-2 border-[#30363d]">
                {{ item.content }}
              </p>
              <p v-if="item.updated_by" class="text-[10px] text-[#6e7681]">
                Diperbarui oleh <span class="text-[#8b949e]">@{{ item.updated_by }}</span>
              </p>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                @click="openEditModal(item)"
                class="gh-btn h-7 px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer hover:text-[#e3b341]"
              >
                <Edit class="w-3 h-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                @click="promptDelete(item)"
                class="gh-btn-danger h-7 px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 class="w-3 h-3" />
                <span>Hapus</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Add / Edit Pasal -->
    <Teleport to="body">
      <div
        v-if="modalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
        @click.self="!isSaving && (modalOpen = false)"
      >
        <div class="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-md border border-[#30363d] bg-[#161b22] shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#30363d] bg-[#0d1117]">
            <div class="flex items-center gap-2">
              <Scale class="w-4 h-4 text-[#58a6ff]" />
              <h3 class="text-sm font-semibold text-[#e6edf3]">
                {{ modalMode === 'create' ? 'Tambah Pasal Baru' : 'Edit Pasal Aturan' }}
              </h3>
            </div>
            <button
              type="button"
              @click="modalOpen = false"
              :disabled="isSaving"
              class="text-[#8b949e] hover:text-[#e6edf3] cursor-pointer"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <div class="p-4 sm:p-5 space-y-4 overflow-y-auto bg-[#0d1117]">
            <!-- BAB Selector -->
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <label class="text-xs font-medium text-[#e6edf3]">BAB / Kategori *</label>
                <div class="inline-flex rounded-md bg-[#161b22] border border-[#30363d] p-0.5 text-[11px]">
                  <button
                    type="button"
                    @click="chapterMode = 'existing'"
                    class="px-2 py-0.5 rounded cursor-pointer"
                    :class="chapterMode === 'existing' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e]'"
                  >
                    Pilih BAB Ada
                  </button>
                  <button
                    type="button"
                    @click="chapterMode = 'custom'"
                    class="px-2 py-0.5 rounded cursor-pointer"
                    :class="chapterMode === 'custom' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e]'"
                  >
                    Buat BAB Baru
                  </button>
                </div>
              </div>

              <select
                v-if="chapterMode === 'existing' && existingChapters.length > 0"
                :value="form.chapter_title"
                @change="onSelectExistingChapter(($event.target as HTMLSelectElement).value)"
                class="gh-input w-full h-9 px-3 text-xs cursor-pointer"
              >
                <option v-for="c in existingChapters" :key="c.title" :value="c.title">
                  {{ c.title }} (BAB #{{ c.order }})
                </option>
              </select>
              <input
                v-else
                v-model="form.chapter_title"
                type="text"
                maxlength="200"
                placeholder="Contoh: BAB III – TATA TERTIB & ETIKA"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div class="sm:col-span-2">
                <label class="block text-xs font-medium text-[#e6edf3] mb-1">Judul Pasal *</label>
                <input
                  v-model="form.subtitle"
                  type="text"
                  maxlength="200"
                  placeholder="Contoh: Pasal 5A – Kerahasiaan Informasi"
                  class="gh-input w-full h-9 px-3 text-xs"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-[#e6edf3] mb-1">Urutan BAB</label>
                <input
                  v-model.number="form.chapter_order"
                  type="number"
                  min="0"
                  class="gh-input w-full h-9 px-3 text-xs font-mono"
                />
              </div>
              <div>
                <label class="block text-xs font-medium text-[#e6edf3] mb-1">Urutan Pasal</label>
                <input
                  v-model.number="form.item_order"
                  type="number"
                  min="0"
                  class="gh-input w-full h-9 px-3 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label class="block text-xs font-medium text-[#e6edf3] mb-1">
                Isi Pasal *
                <span class="text-[11px] font-normal text-[#8b949e] ml-1">
                  (Awali baris dengan `1.`, `2.`, `3.` agar otomatis terformat rapi di halaman publik)
                </span>
              </label>
              <textarea
                v-model="form.content"
                rows="8"
                placeholder="1. Poin pertama...&#10;2. Poin kedua..."
                class="gh-input w-full p-3 text-xs leading-relaxed resize-y"
              ></textarea>
            </div>

            <div
              v-if="formError"
              class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs"
            >
              {{ formError }}
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 px-4 py-3 border-t border-[#30363d] bg-[#161b22]">
            <button
              type="button"
              @click="modalOpen = false"
              :disabled="isSaving"
              class="gh-btn h-8 px-3.5 text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              @click="handleSubmit"
              :disabled="isSaving"
              class="gh-btn-primary h-8 px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw v-if="isSaving" class="w-3.5 h-3.5 animate-spin" />
              <Save v-else class="w-3.5 h-3.5" />
              <span>{{ isSaving ? 'Menyimpan...' : 'Simpan Pasal' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Delete Confirm -->
    <Teleport to="body">
      <div
        v-if="deleteModalOpen && ruleToDelete"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
        @click.self="!isDeleting && (deleteModalOpen = false)"
      >
        <div class="w-full max-w-md rounded-md border border-[#30363d] bg-[#161b22] shadow-2xl overflow-hidden">
          <div class="p-4 flex items-start gap-3">
            <div class="w-9 h-9 rounded-md bg-[#f85149]/15 border border-[#f85149]/30 flex items-center justify-center text-[#f85149] shrink-0">
              <AlertTriangle class="w-5 h-5" />
            </div>
            <div>
              <h3 class="text-sm font-semibold text-[#e6edf3]">Hapus Pasal Ini?</h3>
              <p class="text-xs text-[#8b949e] mt-1">
                Pasal <strong class="text-[#e6edf3]">{{ ruleToDelete.subtitle }}</strong> akan dihapus permanen dari halaman peraturan publik.
              </p>
            </div>
          </div>
          <div class="flex items-center justify-end gap-2 px-4 py-3 border-t border-[#30363d] bg-[#0d1117]">
            <button
              type="button"
              @click="deleteModalOpen = false"
              :disabled="isDeleting"
              class="gh-btn h-8 px-3 text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              @click="confirmDelete"
              :disabled="isDeleting"
              class="gh-btn-danger h-8 px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw v-if="isDeleting" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isDeleting ? 'Menghapus...' : 'Ya, Hapus' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
