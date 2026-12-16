<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  Search,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Users,
  MapPin,
  Calendar
} from 'lucide-vue-next';
import { monthNames, formatBirthDate } from '@/utils/admin/adminFormatters';

const props = defineProps<{
  members: any[];
  blacklistList: any[];
}>();

const checkNickQuery = ref('');
const checkNickResult = ref<{ status: 'valid' | 'blacklisted' | 'not_found'; message: string } | null>(null);

const checkNickname = () => {
  const nick = checkNickQuery.value.trim().toLowerCase();
  if (!nick) {
    checkNickResult.value = null;
    return;
  }

  const bl = props.blacklistList.find((b) => (b.nickname || '').toLowerCase().includes(nick));
  if (bl) {
    checkNickResult.value = {
      status: 'blacklisted',
      message: `TERDETEKSI BLACKLIST: ${bl.nickname} (${bl.nama}) - Alasan: ${bl.pelanggaran}`,
    };
    return;
  }

  const mem = props.members.find((m) => (m.nickname || '').toLowerCase().includes(nick));
  if (mem) {
    checkNickResult.value = {
      status: 'valid',
      message: `TERDAFTAR RESMI: ${mem.nickname} (${mem.name}) - Domisili: ${mem.domisili}`,
    };
    return;
  }

  checkNickResult.value = {
    status: 'not_found',
    message: `TIDAK DITEMUKAN: Nickname "${checkNickQuery.value}" belum terdaftar atau bukan anggota resmi XFIVE.`,
  };
};

const totalCount = computed(() => props.members.length);
const femaleCount = computed(() => props.members.filter((m) => (m.gender || '').toLowerCase() === 'female').length);
const maleCount = computed(() => props.members.filter((m) => (m.gender || '').toLowerCase() === 'male').length);

const topRegion = computed(() => {
  const countMap: Record<string, number> = {};
  props.members.forEach((m) => {
    if (m.domisili && m.domisili !== '-') {
      countMap[m.domisili] = (countMap[m.domisili] || 0) + 1;
    }
  });
  let top = '-';
  let max = 0;
  Object.entries(countMap).forEach(([dom, cnt]) => {
    if (cnt > max) {
      max = cnt;
      top = dom;
    }
  });
  return top;
});

const selectedMonth = ref(new Date().getMonth());

const getMemberBirthMonth = (dob: string | undefined): number | null => {
  if (!dob || dob === '-') return null;
  const str = dob.toLowerCase().trim();

  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const m = parseInt(isoMatch[2], 10) - 1;
    if (m >= 0 && m <= 11) return m;
  }

  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyMatch) {
    const m = parseInt(dmyMatch[2], 10) - 1;
    if (m >= 0 && m <= 11) return m;
  }

  const monthMap: Record<string, number> = {
    januari: 0, january: 0, jan: 0,
    februari: 1, february: 1, feb: 1,
    maret: 2, march: 2, mar: 2,
    april: 3, apr: 3,
    mei: 4, may: 4,
    juni: 5, june: 5, jun: 5,
    juli: 6, july: 6, jul: 6,
    agustus: 7, august: 7, agt: 7, ags: 7, aug: 7,
    september: 8, sep: 8,
    oktober: 9, october: 9, okt: 9, oct: 9,
    november: 10, nov: 10,
    desember: 11, december: 11, des: 11, dec: 11,
  };

  for (const [key, val] of Object.entries(monthMap)) {
    const rx = new RegExp(`\\b${key}\\b`, 'i');
    if (rx.test(str)) {
      return val;
    }
  }

  return null;
};

const getMemberBirthDay = (dob: string | undefined): number => {
  if (!dob || dob === '-') return 99;
  const str = dob.trim();
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) return parseInt(isoMatch[3], 10) || 99;
  const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyMatch) return parseInt(dmyMatch[1], 10) || 99;
  const textDayMatch = str.match(/^(\d{1,2})\s+/);
  if (textDayMatch) return parseInt(textDayMatch[1], 10) || 99;
  return 99;
};

const birthdaysInSelectedMonth = computed(() => {
  return props.members
    .filter((m) => getMemberBirthMonth(m.dob) === selectedMonth.value)
    .sort((a, b) => getMemberBirthDay(a.dob) - getMemberBirthDay(b.dob));
});
</script>

<template>
  <div class="space-y-5">
    <!-- Nickname Checker -->
    <div class="gh-card p-4 sm:p-5">
      <h3 class="text-sm font-semibold text-[#e6edf3] flex items-center gap-2 mb-1">
        <Search class="w-4 h-4 text-[#58a6ff]" /> Validasi &amp; Cek Nickname Member
      </h3>
      <p class="text-xs text-[#8b949e] mb-3.5">
        Cek instan apakah nickname terdaftar aktif atau berada dalam daftar blacklist komunitas.
      </p>

      <div class="flex flex-col sm:flex-row gap-2">
        <input
          v-model="checkNickQuery"
          @keyup.enter="checkNickname"
          type="text"
          placeholder="Ketik nickname AyoDance..."
          class="gh-input flex-1 h-9 px-3 text-xs font-mono"
        />
        <button
          type="button"
          @click="checkNickname"
          class="gh-btn-primary h-9 px-4 text-xs whitespace-nowrap cursor-pointer"
        >
          Cek Validitas
        </button>
      </div>

      <!-- Result Box -->
      <div
        v-if="checkNickResult"
        class="mt-3 p-3 rounded-md border text-xs flex items-center gap-2.5"
        :class="
          checkNickResult.status === 'valid' ? 'bg-[#238636]/10 border-[#3fb950]/40 text-[#3fb950]' :
          checkNickResult.status === 'blacklisted' ? 'bg-[#f85149]/10 border-[#f85149]/40 text-[#ff7b72]' :
          'bg-[#0d1117] border-[#30363d] text-[#8b949e]'
        "
      >
        <CheckCircle v-if="checkNickResult.status === 'valid'" class="w-4 h-4 shrink-0" />
        <XCircle v-else-if="checkNickResult.status === 'blacklisted'" class="w-4 h-4 shrink-0" />
        <AlertTriangle v-else class="w-4 h-4 text-[#d29922] shrink-0" />
        <span class="font-medium">{{ checkNickResult.message }}</span>
      </div>
    </div>

    <!-- Stats Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Total Members</span>
          <Users class="w-4 h-4 text-[#58a6ff]" />
        </div>
        <div class="text-2xl sm:text-3xl font-semibold text-[#e6edf3] mt-2 tabular-nums">{{ totalCount }}</div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Female Members</span>
          <Users class="w-4 h-4 text-[#d2a8ff]" />
        </div>
        <div class="text-2xl sm:text-3xl font-semibold text-[#e6edf3] mt-2 tabular-nums">{{ femaleCount }}</div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Male Members</span>
          <Users class="w-4 h-4 text-[#3fb950]" />
        </div>
        <div class="text-2xl sm:text-3xl font-semibold text-[#e6edf3] mt-2 tabular-nums">{{ maleCount }}</div>
      </div>

      <div class="gh-card p-4">
        <div class="flex items-center justify-between text-xs text-[#8b949e]">
          <span>Top Region</span>
          <MapPin class="w-4 h-4 text-[#e3b341]" />
        </div>
        <div class="text-base sm:text-lg font-semibold text-[#e6edf3] mt-2.5 truncate">{{ topRegion }}</div>
      </div>
    </div>

    <!-- Birthday Section -->
    <div class="gh-card p-4 sm:p-5">
      <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-3">
        <h3 class="text-sm font-semibold text-[#e6edf3] flex items-center gap-2">
          <Calendar class="w-4 h-4 text-[#d2a8ff]" /> Ulang Tahun Bulan: {{ monthNames[selectedMonth] }}
        </h3>

        <!-- Month Tabs -->
        <div class="flex flex-wrap gap-1">
          <button
            v-for="(mName, idx) in monthNames"
            :key="idx"
            type="button"
            @click="selectedMonth = idx"
            class="px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border"
            :class="selectedMonth === idx
              ? 'bg-[#1f6feb] border-[#388bfd] text-white'
              : 'bg-[#0d1117] border-[#30363d] text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#21262d]'"
          >
            {{ mName.slice(0, 3) }}
          </button>
        </div>
      </div>

      <!-- Birthday List -->
      <div v-if="birthdaysInSelectedMonth.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div
          v-for="m in birthdaysInSelectedMonth"
          :key="m.id"
          class="p-2.5 rounded-md bg-[#0d1117] border border-[#30363d] flex items-center gap-2.5"
        >
          <img
            :src="m.avatar || '/img/default-avatar.webp'"
            @error="(e) => ((e.target as HTMLImageElement).src = '/img/default-avatar.webp')"
            class="w-9 h-9 rounded-full object-cover border border-[#30363d] shrink-0"
          />
          <div class="min-w-0">
            <div class="font-semibold text-xs text-[#e6edf3] truncate">{{ m.nickname }}</div>
            <div class="text-[11px] text-[#d2a8ff] font-mono mt-0.5">🎂 {{ formatBirthDate(m.dob) }}</div>
          </div>
        </div>
      </div>
      <div v-else class="text-center py-8 text-[#8b949e] text-xs border border-dashed border-[#30363d] rounded-md bg-[#0d1117]">
        Tidak ada data ulang tahun di bulan {{ monthNames[selectedMonth] }}.
      </div>
    </div>
  </div>
</template>
