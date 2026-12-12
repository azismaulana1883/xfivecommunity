<script setup lang="ts">
import { ref } from 'vue';
import {
  UserCheck,
  CheckCircle,
  XCircle,
  AlertTriangle
} from 'lucide-vue-next';

interface VerifyResult {
  raw: string;
  normalized: string;
  status: 'VALID' | 'BLACKLIST' | 'NOT_FOUND';
  info: string;
}

const props = defineProps<{
  members: any[];
  blacklistList: any[];
}>();

const verifyRawInput = ref('');
const verifyParsedResults = ref<VerifyResult[]>([]);

const parseAndVerify = () => {
  const text = verifyRawInput.value;
  if (!text.trim()) {
    verifyParsedResults.value = [];
    return;
  }

  const tokens = text
    .split(/[\n,/|]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  const results: VerifyResult[] = tokens.map((token) => {
    const cleanNick = token.replace(/^[-\s]+|[-\s]+$/g, '');
    const low = token.toLowerCase();
    const isBl = props.blacklistList.some((b) => (b.nickname || '').toLowerCase().includes(low));
    if (isBl) {
      return { raw: token, normalized: cleanNick, status: 'BLACKLIST', info: 'Masuk daftar sanksi/blacklist' };
    }
    const isMem = props.members.some((m) => (m.nickname || '').toLowerCase() === low);
    if (isMem) {
      return { raw: token, normalized: cleanNick, status: 'VALID', info: 'Terdaftar resmi di database member' };
    }

    return { raw: token, normalized: cleanNick, status: 'NOT_FOUND', info: 'Belum terdaftar' };
  });

  verifyParsedResults.value = results;
};

const resetVerify = () => {
  verifyRawInput.value = '';
  verifyParsedResults.value = [];
};
</script>

<template>
  <div class="space-y-4">
    <div class="gh-card p-4 sm:p-5">
      <h3 class="text-sm font-semibold text-[#e6edf3] flex items-center gap-2 mb-1">
        <UserCheck class="w-4 h-4 text-[#58a6ff]" /> Verifikasi Batch Nickname Dari Lapangan
      </h3>
      <p class="text-xs text-[#8b949e] mb-3.5">
        Paste daftar nama mentah dari game/gath (bisa dipisah baris baru, tanda koma, garis miring, atau pipa).
      </p>

      <textarea
        v-model="verifyRawInput"
        rows="6"
        placeholder="Contoh:&#10;-RamsX5- / -FaskyX5-&#10;ImnotKingX5-666, flowX5-1Fc"
        class="gh-input w-full p-3 font-mono text-xs"
      ></textarea>

      <div class="flex flex-col sm:flex-row gap-2 mt-3.5">
        <button
          type="button"
          @click="parseAndVerify"
          class="gh-btn-primary h-9 px-4 text-xs cursor-pointer"
        >
          Parse &amp; Cocokkan Database
        </button>
        <button
          type="button"
          @click="resetVerify"
          class="gh-btn h-9 px-4 text-xs cursor-pointer"
        >
          Reset
        </button>
      </div>

      <div v-if="verifyParsedResults.length > 0" class="mt-5 border-t border-[#30363d] pt-5">
        <h4 class="text-xs font-semibold text-[#8b949e] mb-3">
          Hasil Pencocokan (<span class="text-[#e6edf3] tabular-nums">{{ verifyParsedResults.length }}</span> nama)
        </h4>

        <div class="gh-box divide-y divide-[#21262d] overflow-hidden">
          <div
            v-for="(res, idx) in verifyParsedResults"
            :key="idx"
            class="p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            :class="
              res.status === 'VALID' ? 'bg-[#238636]/[0.06]' :
              res.status === 'BLACKLIST' ? 'bg-[#f85149]/[0.06]' :
              'bg-[#0d1117]'
            "
          >
            <div class="flex items-start sm:items-center gap-2.5 min-w-0">
              <CheckCircle v-if="res.status === 'VALID'" class="w-4 h-4 text-[#3fb950] shrink-0 mt-0.5 sm:mt-0" />
              <XCircle v-else-if="res.status === 'BLACKLIST'" class="w-4 h-4 text-[#f85149] shrink-0 mt-0.5 sm:mt-0" />
              <AlertTriangle v-else class="w-4 h-4 text-[#8b949e] shrink-0 mt-0.5 sm:mt-0" />

              <div class="min-w-0">
                <span class="font-semibold text-[#e6edf3] mr-2">{{ res.raw }}</span>
                <span class="text-xs text-[#8b949e]">({{ res.info }})</span>
              </div>
            </div>

            <span
              class="self-start sm:self-center shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
              :class="
                res.status === 'VALID' ? 'bg-[#238636]/15 text-[#3fb950] border-[#3fb950]/30' :
                res.status === 'BLACKLIST' ? 'bg-[#f85149]/10 text-[#ff7b72] border-[#f85149]/30' :
                'bg-[#21262d] text-[#8b949e] border-[#30363d]'
              "
            >
              {{ res.status }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
