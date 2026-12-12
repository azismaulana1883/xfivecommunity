<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import {
  HelpCircle,
  Plus,
  RefreshCw,
  Edit,
  Trash2
} from 'lucide-vue-next';
import { useAdminFaq, type FaqItem } from '@/composables/admin/useAdminFaq';

const { faqsList, loadingFaqs, fetchFaqs, saveFaq, deleteFaq } = useAdminFaq();

const faqSearch = ref('');
const faqModalOpen = ref(false);
const deleteFaqModalOpen = ref(false);
const isSavingFaq = ref(false);
const isDeletingFaq = ref(false);
const faqFormError = ref('');
const faqToDelete = ref<FaqItem | null>(null);

const faqForm = reactive({
  id: null as number | null,
  question: '',
  answer: '',
  order_index: 0,
});

onMounted(() => {
  if (faqsList.value.length === 0) {
    fetchFaqs();
  }
});

const filteredFaqs = computed(() => {
  if (!faqSearch.value.trim()) return faqsList.value;
  const q = faqSearch.value.toLowerCase().trim();
  return faqsList.value.filter(
    (f) =>
      (f.question && f.question.toLowerCase().includes(q)) ||
      (f.answer && f.answer.toLowerCase().includes(q))
  );
});

const openAddFaqModal = () => {
  faqForm.id = null;
  faqForm.question = '';
  faqForm.answer = '';
  faqForm.order_index = faqsList.value.length + 1;
  faqFormError.value = '';
  faqModalOpen.value = true;
};

const openEditFaqModal = (faq: FaqItem) => {
  faqForm.id = faq.id;
  faqForm.question = faq.question;
  faqForm.answer = faq.answer;
  faqForm.order_index = faq.order_index || 0;
  faqFormError.value = '';
  faqModalOpen.value = true;
};

const handleSaveFaq = async () => {
  faqFormError.value = '';
  if (!faqForm.question.trim() || !faqForm.answer.trim()) {
    faqFormError.value = 'Pertanyaan dan jawaban FAQ wajib diisi.';
    return;
  }

  isSavingFaq.value = true;
  const result = await saveFaq({
    id: faqForm.id,
    question: faqForm.question,
    answer: faqForm.answer,
    order_index: faqForm.order_index,
  });

  if (result.success) {
    faqModalOpen.value = false;
  } else {
    faqFormError.value = result.message || 'Gagal menyimpan FAQ.';
  }
  isSavingFaq.value = false;
};

const promptDeleteFaq = (faq: FaqItem) => {
  faqToDelete.value = faq;
  deleteFaqModalOpen.value = true;
};

const confirmDeleteFaq = async () => {
  if (!faqToDelete.value) return;
  isDeletingFaq.value = true;
  const result = await deleteFaq(faqToDelete.value.id);
  if (result.success) {
    deleteFaqModalOpen.value = false;
    faqToDelete.value = null;
  }
  isDeletingFaq.value = false;
};
</script>

<template>
  <div class="space-y-4">
    <div class="gh-card p-3.5 sm:p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
      <div>
        <h3 class="text-sm font-semibold text-[#e6edf3] flex items-center gap-2">
          <HelpCircle class="w-4 h-4 text-[#58a6ff]" /> FAQ Database Management
        </h3>
        <p class="text-xs text-[#8b949e] mt-0.5">Pertanyaan FAQ disimpan langsung di tabel <code>faqs</code>.</p>
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
        <input
          v-model="faqSearch"
          type="text"
          placeholder="Cari FAQ..."
          class="gh-input h-8 px-3 text-xs sm:w-56"
        />
        <button
          type="button"
          @click="openAddFaqModal"
          class="gh-btn-primary h-8 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Plus class="w-3.5 h-3.5" />
          <span>Tambah FAQ</span>
        </button>
      </div>
    </div>

    <div class="gh-box overflow-hidden">
      <div v-if="loadingFaqs" class="text-center py-12 text-[#8b949e] text-xs">
        <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
        Memuat data FAQ dari database...
      </div>
      <div v-else-if="filteredFaqs.length === 0" class="text-center py-12 text-[#8b949e] text-xs">
        Tidak ada data FAQ yang cocok.
      </div>
      <div v-else class="divide-y divide-[#21262d]">
        <div
          v-for="faq in filteredFaqs"
          :key="faq.id"
          class="p-4 hover:bg-[#161b22]/70 transition-colors flex flex-col sm:flex-row justify-between items-start gap-3"
        >
          <div class="space-y-1.5 flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#58a6ff] font-mono text-[11px]">
                #{{ faq.id }}
              </span>
              <span v-if="faq.order_index" class="text-xs text-[#8b949e] font-mono">
                Order: {{ faq.order_index }}
              </span>
            </div>
            <h4 class="font-semibold text-[#e6edf3] text-sm">
              {{ faq.question }}
            </h4>
            <p class="text-xs text-[#8b949e] leading-relaxed whitespace-pre-line">
              {{ faq.answer }}
            </p>
          </div>

          <div class="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
            <button
              type="button"
              @click="openEditFaqModal(faq)"
              class="gh-btn h-7 px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Edit class="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              @click="promptDeleteFaq(faq)"
              class="gh-btn-danger h-7 px-2.5 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 class="w-3 h-3" />
              <span>Hapus</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: Add / Edit FAQ -->
    <Teleport to="body">
      <div
        v-if="faqModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
        <div class="rounded-md border border-[#30363d] bg-[#161b22] w-full max-w-lg shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117]">
            <div class="flex items-center gap-2 text-[#e6edf3] font-semibold text-sm">
              <HelpCircle class="w-4 h-4 text-[#58a6ff]" />
              <span>{{ faqForm.id ? 'Edit FAQ' : 'Tambah FAQ Baru' }}</span>
            </div>
            <button type="button" @click="faqModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">✕</button>
          </div>

          <form @submit.prevent="handleSaveFaq" class="p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117] overflow-y-auto">
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Pertanyaan (Question)
              </label>
              <input
                v-model="faqForm.question"
                type="text"
                required
                placeholder="Contoh: Apa itu XFIVE?"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Jawaban (Answer)
              </label>
              <textarea
                v-model="faqForm.answer"
                rows="4"
                required
                placeholder="Tuliskan jawaban lengkap di sini..."
                class="gh-input w-full p-2.5 text-xs leading-relaxed"
              ></textarea>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">
                Urutan Tampilan (Order Index)
              </label>
              <input
                v-model.number="faqForm.order_index"
                type="number"
                min="0"
                class="gh-input w-32 h-9 px-3 text-[#58a6ff] font-mono text-xs"
              />
              <p class="text-[11px] text-[#8b949e] mt-1">Angka terkecil akan tampil paling atas.</p>
            </div>

            <div v-if="faqFormError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs">
              {{ faqFormError }}
            </div>

            <div class="pt-3 flex flex-col-reverse sm:flex-row justify-end gap-2 border-t border-[#30363d]">
              <button
                type="button"
                @click="faqModalOpen = false"
                class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                :disabled="isSavingFaq"
                class="gh-btn-primary w-full sm:w-auto h-8 px-4 text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw v-if="isSavingFaq" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isSavingFaq ? 'Menyimpan...' : 'Simpan FAQ' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal: Delete FAQ Confirmation -->
    <Teleport to="body">
      <div
        v-if="deleteFaqModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
        <div class="rounded-md border border-[#30363d] bg-[#161b22] p-5 w-full max-w-md shadow-2xl">
          <h3 class="font-semibold text-sm text-[#e6edf3] mb-2">Hapus FAQ Dari Database?</h3>
          <p class="text-xs text-[#8b949e] mb-3">
            Apakah kamu yakin ingin menghapus FAQ berikut dari database?
          </p>
          <div v-if="faqToDelete" class="p-3 rounded-md bg-[#0d1117] border border-[#30363d] mb-4 text-xs">
            <div class="text-[#58a6ff] font-mono mb-1">ID: {{ faqToDelete.id }}</div>
            <div class="text-[#e6edf3]">{{ faqToDelete.question }}</div>
          </div>

          <div class="flex flex-col-reverse sm:flex-row justify-end gap-2">
            <button
              type="button"
              @click="deleteFaqModalOpen = false"
              class="gh-btn w-full sm:w-auto h-8 px-4 text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              @click="confirmDeleteFaq"
              :disabled="isDeletingFaq"
              class="w-full sm:w-auto h-8 px-4 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw v-if="isDeletingFaq" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ isDeletingFaq ? 'Menghapus...' : 'Ya, Hapus FAQ' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
