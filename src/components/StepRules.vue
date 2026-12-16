<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useAutoSync } from '@/composables/useDataSync';
import {
  DEFAULT_COMMUNITY_RULES,
  splitPasalHeader,
  isSanctionPasal,
  parseRulePoints,
  type RuleChapter,
} from '@/utils/communityRules';

defineEmits(['next']);

const accepted = ref(false);
const rules = ref<RuleChapter[]>(DEFAULT_COMMUNITY_RULES);
const loadingRules = ref(false);
const ruleSearch = ref('');

const loadRules = async () => {
  loadingRules.value = true;
  try {
    const res = await fetch('/api/v1/rules?tab=community');
    const data = await res.json();
    if (data?.success && Array.isArray(data.chapters) && data.chapters.length > 0) {
      rules.value = data.chapters;
    }
  } catch (err) {
    console.warn('Fallback ke default community rules pada StepRules:', err);
  } finally {
    loadingRules.value = false;
  }
};

const totalPasalCount = computed(() =>
  rules.value.reduce((acc, ch) => acc + ch.items.length, 0)
);

const filteredRules = computed(() => {
  const q = ruleSearch.value.trim().toLowerCase();
  if (!q) return rules.value;
  return rules.value
    .map((ch) => {
      const chMatch = ch.title.toLowerCase().includes(q);
      const items = chMatch
        ? ch.items
        : ch.items.filter(
            (it) =>
              it.subtitle.toLowerCase().includes(q) ||
              it.content.toLowerCase().includes(q)
          );
      return { ...ch, items };
    })
    .filter((ch) => ch.items.length > 0);
});

onMounted(() => {
  loadRules();
});

useAutoSync('rules', () => {
  loadRules();
});
</script>

<template>
  <div class="space-y-5">
    <!-- Header Banner -->
    <div class="rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-[#0e172a] via-[#0b111e] to-[#080d16] p-4 sm:p-5 shadow-xl relative overflow-hidden">
      <div class="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-cyan-500/10 blur-2xl pointer-events-none"></div>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.18)] shrink-0">
            <i class="fas fa-book-bookmark text-base"></i>
          </div>
          <div>
            <h2 class="text-base sm:text-xl font-black font-orbitron text-white tracking-wide">
              RULES COMMUNITY XFIVE
            </h2>
            <p class="text-[11px] text-cyan-400 font-mono uppercase tracking-wider">
              Baca &amp; pahami tata tertib sebelum mendaftar
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 text-[11px] font-mono shrink-0">
          <span class="px-2.5 py-1 rounded-lg bg-black/50 border border-white/10 text-gray-300">
            <strong class="text-cyan-400">{{ rules.length }}</strong> BAB
          </span>
          <span class="px-2.5 py-1 rounded-lg bg-black/50 border border-white/10 text-gray-300">
            <strong class="text-fuchsia-400">{{ totalPasalCount }}</strong> Pasal
          </span>
        </div>
      </div>

      <!-- Quick Search -->
      <div class="relative mt-3.5">
        <i class="fas fa-magnifying-glass text-gray-500 text-xs absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"></i>
        <input
          v-model="ruleSearch"
          type="text"
          placeholder="Cari pasal, meetup, nickname, sanksi..."
          class="w-full h-9 pl-9 pr-8 rounded-xl bg-black/60 border border-white/10 focus:border-cyan-400/60 focus:outline-none text-xs text-gray-200 placeholder:text-gray-500 transition"
        />
        <button
          v-if="ruleSearch"
          type="button"
          @click="ruleSearch = ''"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs cursor-pointer"
        >
          <i class="fas fa-times"></i>
        </button>
      </div>
    </div>

    <!-- Scrollable Dimensional Rules Area -->
    <div class="max-h-[440px] sm:max-h-[500px] overflow-y-auto pr-1 sm:pr-2 space-y-4 custom-scrollbar text-left">
      <div v-if="loadingRules" class="space-y-3">
        <div v-for="n in 2" :key="n" class="rounded-2xl border border-white/10 bg-[#0b111e]/90 p-5 animate-pulse space-y-3">
          <div class="h-4 w-48 bg-white/10 rounded"></div>
          <div class="h-20 w-full bg-white/5 rounded-xl"></div>
        </div>
      </div>

      <div
        v-else-if="filteredRules.length === 0"
        class="rounded-2xl border border-white/10 bg-[#0b111e]/90 p-8 text-center text-xs text-gray-400"
      >
        Tidak ada pasal yang cocok dengan "{{ ruleSearch }}".
      </div>

      <section
        v-else
        v-for="(chapter, cIdx) in filteredRules"
        :key="chapter.title"
        class="rounded-2xl border border-cyan-500/20 bg-[#0b111e]/95 shadow-lg overflow-hidden"
      >
        <!-- Chapter Header -->
        <div class="px-4 py-3 bg-gradient-to-r from-cyan-500/10 via-[#0f172a] to-transparent border-b border-white/10 border-l-4 border-l-cyan-400 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-orbitron font-bold text-[11px] flex items-center justify-center shrink-0">
              {{ String(cIdx + 1).padStart(2, '0') }}
            </span>
            <h3 class="text-xs sm:text-sm font-bold font-orbitron text-white tracking-wide truncate">
              {{ chapter.title }}
            </h3>
          </div>
          <span class="px-2 py-0.5 rounded-full bg-black/50 border border-white/10 text-[10px] font-mono text-gray-400 shrink-0">
            {{ chapter.items.length }} Pasal
          </span>
        </div>

        <!-- Pasal Cards -->
        <div class="p-3.5 sm:p-4 space-y-3">
          <article
            v-for="(item, iIdx) in chapter.items"
            :key="item.id || iIdx"
            class="rounded-xl border border-white/10 bg-[#070b14]/90 hover:border-cyan-400/35 transition-all p-3.5 sm:p-4 space-y-2.5"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5">
              <div class="flex flex-wrap items-center gap-2">
                <span class="px-2 py-0.5 rounded-md bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-300 font-orbitron font-bold text-[10px] tracking-wider uppercase">
                  {{ splitPasalHeader(item.subtitle).badge }}
                </span>
                <h4 class="text-xs sm:text-sm font-bold text-white">
                  {{ splitPasalHeader(item.subtitle).title }}
                </h4>
              </div>

              <span
                v-if="isSanctionPasal(item)"
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] font-mono uppercase"
              >
                <i class="fas fa-triangle-exclamation"></i>
                <span>Wajib / Sanksi</span>
              </span>
            </div>

            <div class="space-y-2">
              <div
                v-for="(point, pIdx) in parseRulePoints(item.content)"
                :key="pIdx"
                class="flex items-start gap-2.5 text-xs text-gray-300 leading-relaxed"
              >
                <span
                  v-if="point.num"
                  class="w-5 h-5 rounded-md bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                >
                  {{ point.num }}
                </span>
                <div class="flex-1 whitespace-pre-line">{{ point.text }}</div>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- Warning Box -->
      <div class="p-4 rounded-xl bg-gradient-to-r from-red-950/60 to-red-950/25 border border-red-500/40 text-red-200 text-xs font-mono flex items-center gap-3">
        <i class="fas fa-exclamation-triangle text-lg text-red-400 shrink-0"></i>
        <div>
          <strong class="font-orbitron uppercase text-red-300">Peringatan:</strong>
          Pelanggaran terhadap aturan komunitas dapat menyebabkan pencabutan keanggotaan dan sanksi Blacklist Permanen.
        </div>
      </div>
    </div>

    <!-- Agreement Box -->
    <label
      for="agree"
      class="flex items-center gap-3 p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer select-none"
      :class="accepted
        ? 'bg-emerald-950/30 border-emerald-400/50 shadow-[0_0_20px_rgba(16,185,129,0.12)]'
        : 'bg-[#0b111e]/90 border-white/10 hover:border-cyan-500/30'"
    >
      <input
        type="checkbox"
        id="agree"
        v-model="accepted"
        class="w-5 h-5 accent-cyan-400 bg-gray-900 border-gray-600 rounded cursor-pointer shrink-0"
      />
      <span class="text-xs sm:text-sm text-gray-200 leading-snug">
        Saya telah membaca, memahami, dan menyetujui seluruh peraturan komunitas XFIVE di atas.
      </span>
    </label>

    <!-- Action Button -->
    <div class="flex justify-center pt-1">
      <button
        type="button"
        @click="$emit('next')"
        :disabled="!accepted"
        class="w-full sm:w-auto min-w-[230px] px-7 py-3 rounded-xl font-orbitron font-bold text-xs sm:text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 transition-all"
        :class="accepted
          ? 'bg-gradient-to-r from-cyan-400 to-sky-500 hover:brightness-110 text-black shadow-[0_0_25px_rgba(34,211,238,0.4)] cursor-pointer active:scale-[0.99]'
          : 'bg-slate-800/80 border border-slate-700 text-slate-500 cursor-not-allowed'"
      >
        <span>LANJUTKAN</span>
        <i class="fas fa-arrow-right text-xs"></i>
      </button>
    </div>
  </div>
</template>
