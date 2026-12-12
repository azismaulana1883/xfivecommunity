<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { History, Search, RefreshCw, X } from 'lucide-vue-next';
import { useAdminMembers, type HistoricalRecord } from '@/composables/admin/useAdminMembers';

const props = withDefaults(
  defineProps<{
    initialMemberCode?: string;
  }>(),
  {
    initialMemberCode: ''
  }
);

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { fetchHistory } = useAdminMembers();

const historySearch = ref(props.initialMemberCode || '');
const loadingHistory = ref(false);
const historyList = ref<HistoricalRecord[]>([]);

const loadHistory = async () => {
  loadingHistory.value = true;
  const q = historySearch.value.trim();
  historyList.value = await fetchHistory(q || undefined);
  loadingHistory.value = false;
};

const filteredHistory = computed(() => {
  if (!historySearch.value.trim()) return historyList.value;
  const q = historySearch.value.toLowerCase().trim();
  return historyList.value.filter(
    (h) =>
      (h.member_code && h.member_code.toLowerCase().includes(q)) ||
      (h.old_nickname && h.old_nickname.toLowerCase().includes(q)) ||
      (h.new_nickname && h.new_nickname.toLowerCase().includes(q))
  );
});

onMounted(() => {
  loadHistory();
});
</script>

<template>
  <Teleport to="body">
    <div
      class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm"
      @click.self="emit('close')"
    >
      <div class="relative w-full max-w-4xl rounded-md border border-[#30363d] bg-[#161b22] shadow-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117] shrink-0">
          <div class="flex items-start gap-2.5 min-w-0 flex-1">
            <div class="w-8 h-8 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#58a6ff] shrink-0 mt-0.5">
              <History class="w-4 h-4" />
            </div>
            <div class="min-w-0 flex-1">
              <h2 class="text-sm sm:text-base font-semibold text-[#e6edf3] leading-tight">
                Log Riwayat Perubahan Nickname
              </h2>
              <p class="text-xs text-[#8b949e] mt-0.5 break-words">
                Tercatat otomatis ke <code class="text-[#58a6ff]">historical_data</code> saat member mengganti nickname.
              </p>
            </div>
          </div>
          <button
            type="button"
            @click="emit('close')"
            class="gh-btn w-7 h-7 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X class="w-3.5 h-3.5" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-4 sm:p-5 flex-1 flex flex-col min-h-0 overflow-hidden bg-[#0d1117] space-y-3">
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <div class="relative flex-1">
              <Search class="w-4 h-4 text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                v-model="historySearch"
                @keyup.enter="loadHistory"
                type="text"
                placeholder="Cari member code, nickname lama, atau nickname baru..."
                class="gh-input w-full h-8 pl-9 pr-3 text-xs"
              />
            </div>
            <button
              type="button"
              @click="loadHistory"
              class="gh-btn h-8 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw :class="loadingHistory ? 'animate-spin text-[#58a6ff]' : 'text-[#8b949e]'" class="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div class="flex-1 overflow-x-auto overflow-y-auto gh-box">
            <table class="w-full text-left text-[13px] border-collapse min-w-[600px]">
              <thead class="bg-[#161b22] text-[#8b949e] border-b border-[#30363d] text-xs font-semibold sticky top-0 z-10">
                <tr>
                  <th class="py-2.5 px-3 whitespace-nowrap">ID</th>
                  <th class="py-2.5 px-3 whitespace-nowrap">Member Code</th>
                  <th class="py-2.5 px-3 whitespace-nowrap">Nickname Lama</th>
                  <th class="py-2.5 px-3 whitespace-nowrap">Nickname Baru</th>
                  <th class="py-2.5 px-3 whitespace-nowrap">Waktu Perubahan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#21262d]">
                <tr v-if="loadingHistory">
                  <td colspan="5" class="text-center py-10 text-[#8b949e] text-xs">
                    <RefreshCw class="w-5 h-5 animate-spin mx-auto text-[#58a6ff] mb-2" />
                    Memuat log riwayat perubahan...
                  </td>
                </tr>
                <tr v-else-if="filteredHistory.length === 0">
                  <td colspan="5" class="text-center py-10 text-[#8b949e] text-xs">
                    Belum ada log riwayat perubahan nickname yang tercatat.
                  </td>
                </tr>
                <tr
                  v-for="h in filteredHistory"
                  :key="h.id"
                  class="hover:bg-[#161b22]/70 transition-colors"
                >
                  <td class="py-2.5 px-3 font-mono text-[#8b949e] text-xs whitespace-nowrap">#{{ h.id }}</td>
                  <td class="py-2.5 px-3 whitespace-nowrap">
                    <span class="inline-block px-2 py-0.5 rounded-md bg-[#161b22] border border-[#30363d] text-[#58a6ff] font-mono text-xs">
                      {{ h.member_code }}
                    </span>
                  </td>
                  <td class="py-2.5 px-3 font-mono text-[#f85149] line-through text-xs whitespace-nowrap">
                    {{ h.old_nickname }}
                  </td>
                  <td class="py-2.5 px-3 font-mono text-[#3fb950] font-semibold text-xs whitespace-nowrap">
                    {{ h.new_nickname }}
                  </td>
                  <td class="py-2.5 px-3 text-[#8b949e] font-mono text-xs whitespace-nowrap">
                    {{ h.created_at ? new Date(h.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#8b949e] shrink-0">
          <span class="tabular-nums">Total tercatat: <strong class="text-[#e6edf3]">{{ filteredHistory.length }}</strong> log</span>
          <button
            type="button"
            @click="emit('close')"
            class="gh-btn w-full sm:w-auto px-4 py-1.5 text-xs cursor-pointer text-center"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
