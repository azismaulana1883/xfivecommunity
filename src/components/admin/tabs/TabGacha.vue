<template>
  <div class="space-y-4">
    <!-- Sub-tab Underline Navigation (GitHub UnderlineNav) -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#30363d]">
      <div class="flex items-center gap-1 overflow-x-auto pb-px -mb-px">
        <button
          type="button"
          @click="activeSubTab = 'rewards'"
          class="px-3 py-2.5 text-xs border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          :class="activeSubTab === 'rewards'
            ? 'border-[#f78166] text-[#e6edf3] font-semibold'
            : 'border-transparent text-[#8b949e] hover:text-[#e6edf3] hover:border-[#30363d] font-medium'"
        >
          <i class="fas fa-gift text-xs"></i>
          <span>Hadiah &amp; Drop Rate</span>
        </button>

        <button
          type="button"
          @click="activeSubTab = 'vouchers'"
          class="px-3 py-2.5 text-xs border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          :class="activeSubTab === 'vouchers'
            ? 'border-[#f78166] text-[#e6edf3] font-semibold'
            : 'border-transparent text-[#8b949e] hover:text-[#e6edf3] hover:border-[#30363d] font-medium'"
        >
          <i class="fas fa-ticket text-xs"></i>
          <span>Stok Voucher Mi-Cash</span>
        </button>

        <button
          type="button"
          @click="activeSubTab = 'history'"
          class="px-3 py-2.5 text-xs border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          :class="activeSubTab === 'history'
            ? 'border-[#f78166] text-[#e6edf3] font-semibold'
            : 'border-transparent text-[#8b949e] hover:text-[#e6edf3] hover:border-[#30363d] font-medium'"
        >
          <i class="fas fa-trophy text-[#e3b341] text-xs"></i>
          <span>Riwayat Pemenang &amp; Klaim</span>
        </button>

        <button
          type="button"
          @click="activeSubTab = 'settings'"
          class="px-3 py-2.5 text-xs border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          :class="activeSubTab === 'settings'
            ? 'border-[#f78166] text-[#e6edf3] font-semibold'
            : 'border-transparent text-[#8b949e] hover:text-[#e6edf3] hover:border-[#30363d] font-medium'"
        >
          <i class="fas fa-gear text-xs"></i>
          <span>Pengaturan Event</span>
        </button>
      </div>

      <div class="pb-2 sm:pb-0 flex justify-end shrink-0">
        <button
          type="button"
          @click="refreshCurrentTab"
          class="gh-btn h-7 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          title="Refresh Data"
        >
          <i class="fas fa-rotate text-[11px]" :class="isRefreshing ? 'animate-spin text-[#58a6ff]' : 'text-[#8b949e]'"></i>
          <span>Refresh</span>
        </button>
      </div>
    </div>

    <!-- ============================================================== -->
    <!-- SUB-TAB 1: HADIAH & DROP RATE                                  -->
    <!-- ============================================================== -->
    <div v-if="activeSubTab === 'rewards'" class="space-y-4">
      <!-- Tier Filter Tabs -->
      <div class="gh-card p-3.5 space-y-2.5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
          <span class="text-[#e6edf3] font-semibold flex items-center gap-1.5">
            <i class="fas fa-layer-group text-[#58a6ff]"></i>
            <span>Pilih Tingkatan Tier / Mesin Gacha</span>
          </span>
          <span class="text-xs text-[#8b949e]">
            Kalkulasi peluang &amp; ZONK dihitung spesifik per level
          </span>
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            @click="selectedTierFilter = 'ALL'"
            class="px-3 py-1.5 rounded-md border text-xs whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 shrink-0"
            :class="selectedTierFilter === 'ALL'
              ? 'bg-[#1f6feb] border-[#388bfd] text-white font-semibold'
              : 'bg-[#0d1117] text-[#8b949e] border-[#30363d] hover:text-[#e6edf3]'"
          >
            <i class="fas fa-cubes text-[11px]"></i>
            <span>Semua Tier</span>
            <span class="gh-counter !text-[10px]">{{ rewardsList.length }}</span>
          </button>

          <button
            v-for="t in TIERS"
            :key="t.level"
            type="button"
            @click="selectedTierFilter = t.level"
            class="px-3 py-1.5 rounded-md border text-xs whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 shrink-0"
            :class="selectedTierFilter === t.level
              ? 'bg-[#21262d] border-[#58a6ff] text-[#e6edf3] font-semibold'
              : 'bg-[#0d1117] text-[#8b949e] border-[#30363d] hover:text-[#e6edf3]'"
          >
            <span>{{ t.badge }}</span>
            <span class="gh-counter !text-[10px]">
              {{ rewardsList.filter((r) => (r.tier_level || 1) === t.level).length }}
            </span>
            <span
              v-if="getTierStats(t.level).count > 0"
              class="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-[#238636]/15 text-[#3fb950]"
            >
              {{ getTierStats(t.level).winRate }}%
            </span>
            <span
              v-else
              class="text-[10px] px-1.5 py-0.5 rounded-full font-mono text-[#6e7681] bg-[#161b22]"
            >
              0%
            </span>
          </button>
        </div>
      </div>

      <!-- Summary Rate & ZONK Meter Per Tier -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        <div class="gh-card p-4 flex items-center gap-3.5">
          <div class="w-10 h-10 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#58a6ff] shrink-0">
            <i class="fas fa-box-open"></i>
          </div>
          <div class="min-w-0">
            <div class="text-xs text-[#8b949e] truncate">Total Hadiah ({{ selectedTierLabel }})</div>
            <div class="text-xl font-semibold text-[#e6edf3] mt-0.5 tabular-nums">
              {{ filteredRewardsList.length }} <span class="text-xs text-[#8b949e] font-normal">item</span>
            </div>
          </div>
        </div>

        <div class="gh-card p-4 flex items-center gap-3.5">
          <div class="w-10 h-10 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#3fb950] shrink-0">
            <i class="fas fa-percent"></i>
          </div>
          <div class="min-w-0">
            <div class="text-xs text-[#8b949e] truncate">Peluang Menang ({{ selectedTierLabel }})</div>
            <div class="text-xl font-semibold text-[#3fb950] mt-0.5 tabular-nums">
              {{ totalRewardRate.toFixed(2) }}%
            </div>
          </div>
        </div>

        <div class="gh-card p-4 flex items-center gap-3.5">
          <div class="w-10 h-10 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#f85149] shrink-0">
            <i class="fas fa-bomb"></i>
          </div>
          <div class="min-w-0">
            <div class="text-xs text-[#8b949e] truncate">Peluang ZONK ({{ selectedTierLabel }})</div>
            <div class="text-xl font-semibold text-[#ff7b72] mt-0.5 tabular-nums">
              {{ zonkRate.toFixed(2) }}%
            </div>
          </div>
        </div>
      </div>

      <!-- Banner Sisa Waktu Event (Time Left) & Shortcut Pengaturan -->
      <div class="gh-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#58a6ff] shrink-0">
            <i class="fas fa-stopwatch-20"></i>
          </div>
          <div class="min-w-0">
            <div class="text-xs text-[#8b949e] flex items-center gap-2 flex-wrap">
              <span>Sisa Waktu Event (Time Left)</span>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                :class="settings.is_active ? 'bg-[#238636]/15 text-[#3fb950] border-[#3fb950]/30' : 'bg-[#f85149]/10 text-[#ff7b72] border-[#f85149]/30'"
              >
                {{ settings.is_active ? 'Event Aktif' : 'Event Nonaktif' }}
              </span>
            </div>
            <div class="text-base sm:text-lg font-semibold text-[#e6edf3] mt-0.5 font-mono tabular-nums">
              {{ previewAdminCountdown }}
            </div>
            <div class="text-[11px] font-mono text-[#8b949e] mt-0.5">
              Mulai: <span class="text-[#e6edf3]">{{ formatDate(settings.start_date) }}</span> · Berakhir: <span class="text-[#e6edf3]">{{ formatDate(settings.end_date) }}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          @click="activeSubTab = 'settings'"
          class="gh-btn h-8 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0"
        >
          <i class="fas fa-pen-to-square text-[#58a6ff]"></i>
          <span>Ubah Time Left Event</span>
        </button>
      </div>

      <!-- Probability Gauge Bar Per Tier -->
      <div class="gh-card p-3.5 space-y-2">
        <div class="flex items-center justify-between text-xs">
          <span class="text-[#e6edf3] font-medium">
            Distribusi Probabilitas ({{ selectedTierLabel }})
          </span>
          <span class="text-[#8b949e] font-mono tabular-nums">Total: <strong class="text-[#e6edf3]">100.00%</strong></span>
        </div>
        <div class="w-full h-2.5 bg-[#0d1117] border border-[#30363d] rounded-full overflow-hidden flex">
          <div
            class="h-full bg-[#3fb950] transition-all duration-300"
            :style="{ width: `${Math.min(100, totalRewardRate)}%` }"
            :title="`Hadiah: ${totalRewardRate}%`"
          ></div>
          <div
            class="h-full bg-[#f85149] transition-all duration-300"
            :style="{ width: `${zonkRate}%` }"
            :title="`Zonk Otomatis: ${zonkRate}%`"
          ></div>
        </div>
        <div class="flex items-center justify-between text-xs text-[#8b949e] tabular-nums">
          <span class="text-[#3fb950] flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#3fb950]"></span>
            Hadiah ({{ totalRewardRate.toFixed(2) }}%)
          </span>
          <span class="text-[#ff7b72] flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#f85149]"></span>
            ZONK Otomatis ({{ zonkRate.toFixed(2) }}%)
          </span>
        </div>
      </div>

      <!-- Table Header & Action Button -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div class="flex items-center gap-2">
          <h3 class="font-semibold text-sm text-[#e6edf3]">
            Daftar Hadiah: {{ selectedTierLabel }}
          </h3>
          <span class="gh-counter">{{ filteredRewardsList.length }}</span>
        </div>

        <button
          type="button"
          @click="openAddRewardModal"
          class="gh-btn-primary h-8 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <i class="fas fa-plus text-[11px]"></i>
          <span>Tambah Hadiah</span>
        </button>
      </div>

      <div class="gh-box overflow-hidden">
        <!-- Desktop Table -->
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left text-[13px] border-collapse">
            <thead class="bg-[#161b22] text-[#8b949e] text-xs font-semibold border-b border-[#30363d]">
              <tr>
                <th class="py-2.5 px-3 whitespace-nowrap">Tier Level</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Kategori</th>
                <th class="py-2.5 px-3">Nama Hadiah</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Drop Rate</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Biaya Poin</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Stok / Voucher</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Status</th>
                <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#21262d]">
              <tr v-for="reward in filteredRewardsList" :key="reward.id" class="hover:bg-[#161b22]/70 transition-colors">
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <span
                    class="px-2 py-0.5 rounded-md text-xs font-mono border whitespace-nowrap"
                    :style="{ color: getTierColor(reward.tier_level), borderColor: `${getTierColor(reward.tier_level)}50`, backgroundColor: `${getTierColor(reward.tier_level)}15` }"
                  >
                    {{ getTierBadge(reward.tier_level) }}
                  </span>
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <span
                    class="px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
                    :class="[
                      reward.category === 'VIP' ? 'bg-[#d29922]/10 border-[#d29922]/30 text-[#e3b341]' :
                      reward.category === 'MI-CASH' ? 'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]' :
                      'bg-[#8957e5]/10 border-[#8957e5]/30 text-[#d2a8ff]'
                    ]"
                  >
                    {{ reward.category }}
                    <span v-if="reward.vip_type" class="ml-1 text-[10px]">({{ reward.vip_type }})</span>
                  </span>
                </td>
                <td class="py-2.5 px-3 font-medium text-[#e6edf3]">
                  {{ reward.name }}
                  <div v-if="reward.description" class="text-xs text-[#8b949e] font-normal truncate max-w-xs">
                    {{ reward.description }}
                  </div>
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap tabular-nums">
                  <span class="px-2 py-0.5 rounded-md bg-[#238636]/15 border border-[#3fb950]/30 text-[#3fb950] font-mono text-xs">
                    {{ reward.drop_rate.toFixed(2) }}%
                  </span>
                </td>
                <td class="py-2.5 px-3 text-[#58a6ff] font-mono text-xs whitespace-nowrap tabular-nums">
                  {{ reward.point_cost }} Poin
                </td>
                <td class="py-2.5 px-3 text-xs whitespace-nowrap tabular-nums">
                  <span v-if="reward.category === 'MI-CASH'" class="font-medium">
                    <span :class="(reward.available_vouchers || 0) > 0 ? 'text-[#3fb950]' : 'text-[#ff7b72]'">
                      {{ reward.available_vouchers || 0 }} tersedia
                    </span>
                    <span class="text-[#8b949e] text-[11px] ml-1">({{ reward.claimed_vouchers || 0 }} terpakai)</span>
                  </span>
                  <span v-else class="text-[#8b949e]">
                    {{ reward.stock > 0 ? `${reward.stock} kuota` : 'Unlimited' }}
                  </span>
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <span
                    class="px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
                    :class="reward.is_active ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' : 'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]'"
                  >
                    {{ reward.is_active ? 'Aktif' : 'Nonaktif' }}
                  </span>
                </td>
                <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                  <div class="inline-flex items-center gap-1">
                    <button
                      type="button"
                      @click="openEditRewardModal(reward)"
                      class="gh-btn h-7 w-7 inline-flex items-center justify-center cursor-pointer"
                      title="Edit Hadiah"
                    >
                      <i class="fas fa-pencil text-xs"></i>
                    </button>
                    <button
                      type="button"
                      @click="handleDeleteReward(reward)"
                      class="gh-btn-danger h-7 w-7 inline-flex items-center justify-center cursor-pointer"
                      title="Hapus Hadiah"
                    >
                      <i class="fas fa-trash text-xs"></i>
                    </button>
                  </div>
                </td>
              </tr>

              <tr v-if="filteredRewardsList.length === 0">
                <td colspan="8" class="text-center py-12 text-[#8b949e] text-xs">
                  Belum ada hadiah gacha pada filter ini.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile Card List (< md) -->
        <div class="md:hidden divide-y divide-[#21262d]">
          <div v-if="filteredRewardsList.length === 0" class="text-center py-10 text-[#8b949e] text-xs">
            Belum ada hadiah gacha pada filter ini.
          </div>
          <div v-for="reward in filteredRewardsList" :key="`mob-rw-${reward.id}`" class="p-3.5 space-y-2.5 bg-[#0d1117]">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="font-semibold text-sm text-[#e6edf3]">{{ reward.name }}</div>
                <div class="flex items-center gap-1.5 mt-1 flex-wrap">
                  <span class="px-2 py-0.5 rounded-full text-[10px] border border-[#30363d] text-[#8b949e]">{{ getTierBadge(reward.tier_level) }}</span>
                  <span class="px-2 py-0.5 rounded-full text-[10px] bg-[#2f81f7]/10 text-[#58a6ff]">{{ reward.category }}</span>
                </div>
              </div>
              <span
                class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border"
                :class="reward.is_active ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' : 'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]'"
              >
                {{ reward.is_active ? 'Aktif' : 'Nonaktif' }}
              </span>
            </div>
            <div class="grid grid-cols-3 gap-2 p-2 rounded-md bg-[#161b22] border border-[#30363d] text-xs tabular-nums">
              <div><div class="text-[10px] text-[#8b949e]">Rate</div><div class="text-[#3fb950] font-mono">{{ reward.drop_rate.toFixed(2) }}%</div></div>
              <div><div class="text-[10px] text-[#8b949e]">Biaya</div><div class="text-[#58a6ff] font-mono">{{ reward.point_cost }} pt</div></div>
              <div>
                <div class="text-[10px] text-[#8b949e]">Stok</div>
                <div class="text-[#e6edf3]">{{ reward.category === 'MI-CASH' ? `${reward.available_vouchers || 0} vcr` : (reward.stock > 0 ? reward.stock : '∞') }}</div>
              </div>
            </div>
            <div class="flex justify-end gap-1.5">
              <button type="button" @click="openEditRewardModal(reward)" class="gh-btn h-8 px-3 text-xs">Edit</button>
              <button type="button" @click="handleDeleteReward(reward)" class="gh-btn-danger h-8 px-3 text-xs">Hapus</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================== -->
    <!-- SUB-TAB 2: STOK VOUCHER MI-CASH                                -->
    <!-- ============================================================== -->
    <div v-else-if="activeSubTab === 'vouchers'" class="space-y-4">
      <div class="gh-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 class="font-semibold text-sm text-[#e6edf3]">Inventori Voucher Mi-Cash</h3>
          <p class="text-xs text-[#8b949e] mt-0.5">Input kode voucher 12 digit (3 kotak @ 4 digit) + password untuk pemberian kode otomatis.</p>
        </div>
        <button
          type="button"
          @click="openAddVoucherModal"
          class="gh-btn-primary h-8 px-3.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <i class="fas fa-plus text-[11px]"></i>
          <span>Tambah Voucher Baru</span>
        </button>
      </div>

      <!-- Filter Controls -->
      <div class="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div class="w-full sm:w-60">
          <SelectSearch
            v-model="voucherFilterRewardId"
            :options="miCashRewardOptionsWithAll"
            placeholder="Filter Hadiah Mi-Cash"
            @change="fetchVouchersFiltered"
          />
        </div>

        <div class="w-full sm:w-48">
          <SelectSearch
            v-model="voucherFilterStatus"
            :options="voucherStatusOptions"
            placeholder="Filter Status"
            @change="fetchVouchersFiltered"
          />
        </div>
      </div>

      <!-- Vouchers Box -->
      <div class="gh-box overflow-hidden">
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left text-[13px] border-collapse">
            <thead class="bg-[#161b22] text-[#8b949e] text-xs font-semibold border-b border-[#30363d]">
              <tr>
                <th class="py-2.5 px-3.5 whitespace-nowrap">Hadiah</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Kode Voucher</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Password</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Status</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Pengklaim</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Waktu Klaim</th>
                <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#21262d]">
              <tr v-for="v in vouchersList" :key="v.id" class="hover:bg-[#161b22]/70 transition-colors">
                <td class="py-2.5 px-3.5 font-medium text-[#58a6ff] whitespace-nowrap">{{ v.reward_name }}</td>
                <td class="py-2.5 px-3 font-mono font-semibold text-[#e6edf3] whitespace-nowrap">{{ v.full_code }}</td>
                <td class="py-2.5 px-3 font-mono text-[#e6edf3] whitespace-nowrap">
                  <span v-if="revealedVoucherIds.includes(v.id)">{{ v.password }}</span>
                  <span v-else class="text-[#6e7681]">••••••••</span>
                  <button
                    type="button"
                    @click="toggleRevealPassword(v.id)"
                    class="ml-2 text-[#8b949e] hover:text-[#58a6ff] transition-colors cursor-pointer"
                    title="Toggle Password"
                  >
                    <i :class="revealedVoucherIds.includes(v.id) ? 'fas fa-eye-slash' : 'fas fa-eye'"></i>
                  </button>
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <span
                    class="px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
                    :class="[
                      v.status === 'AVAILABLE' ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' :
                      v.status === 'CLAIMED' ? 'bg-[#8957e5]/10 border-[#8957e5]/30 text-[#d2a8ff]' :
                      'bg-[#21262d] border-[#30363d] text-[#8b949e]'
                    ]"
                  >
                    {{ v.status === 'AVAILABLE' ? 'Tersedia' : v.status === 'CLAIMED' ? 'Terklaim' : 'Expired' }}
                  </span>
                </td>
                <td class="py-2.5 px-3 font-mono text-xs whitespace-nowrap">
                  <span v-if="v.claimed_by_member_code" class="text-[#58a6ff]">{{ v.claimed_by_member_code }}</span>
                  <span v-else class="text-[#6e7681]">-</span>
                </td>
                <td class="py-2.5 px-3 text-[#8b949e] font-mono text-xs whitespace-nowrap">
                  {{ v.claimed_at ? formatDate(v.claimed_at) : '-' }}
                </td>
                <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                  <button
                    v-if="v.status === 'AVAILABLE'"
                    type="button"
                    @click="handleDeleteVoucher(v)"
                    class="gh-btn-danger h-7 w-7 inline-flex items-center justify-center cursor-pointer"
                    title="Hapus Voucher"
                  >
                    <i class="fas fa-trash text-xs"></i>
                  </button>
                  <span v-else class="text-[#6e7681] text-xs italic">Terkunci</span>
                </td>
              </tr>

              <tr v-if="vouchersList.length === 0">
                <td colspan="7" class="text-center py-12 text-[#8b949e] text-xs">
                  Belum ada voucher Mi-Cash yang sesuai filter.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile Vouchers -->
        <div class="md:hidden divide-y divide-[#21262d]">
          <div v-if="vouchersList.length === 0" class="text-center py-10 text-[#8b949e] text-xs">
            Belum ada voucher Mi-Cash yang sesuai filter.
          </div>
          <div v-for="v in vouchersList" :key="`mob-vc-${v.id}`" class="p-3.5 space-y-2 bg-[#0d1117]">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="font-semibold text-sm text-[#58a6ff] truncate">{{ v.reward_name }}</div>
                <div class="font-mono text-xs text-[#e6edf3] mt-0.5">{{ v.full_code }}</div>
              </div>
              <span
                class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border"
                :class="v.status === 'AVAILABLE' ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' : 'bg-[#21262d] border-[#30363d] text-[#8b949e]'"
              >
                {{ v.status === 'AVAILABLE' ? 'Tersedia' : v.status === 'CLAIMED' ? 'Terklaim' : 'Expired' }}
              </span>
            </div>
            <div class="flex items-center justify-between text-xs text-[#8b949e]">
              <button type="button" @click="toggleRevealPassword(v.id)" class="gh-btn px-2 py-1 text-xs font-mono">
                Pass: {{ revealedVoucherIds.includes(v.id) ? v.password : '••••••••' }}
              </button>
              <button
                v-if="v.status === 'AVAILABLE'"
                type="button"
                @click="handleDeleteVoucher(v)"
                class="gh-btn-danger h-7 px-2.5 text-xs"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================== -->
    <!-- SUB-TAB 3: RIWAYAT PEMENANG & KLAIM (HISTORY)                  -->
    <!-- ============================================================== -->
    <div v-else-if="activeSubTab === 'history'" class="space-y-4">
      <div class="gh-card p-4">
        <h3 class="font-semibold text-sm text-[#e6edf3]">Log Penarikan &amp; Pemenang Gacha</h3>
        <p class="text-xs text-[#8b949e] mt-0.5">
          Pantau seluruh member yang memutar gacha. Detail voucher Mi-Cash ditampilkan di sini untuk verifikasi.
        </p>
      </div>

      <!-- Filter Controls -->
      <div class="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div class="sm:col-span-2 relative">
          <input
            type="text"
            v-model="historySearch"
            placeholder="Cari member code, nama, nickname, atau tiket..."
            class="gh-input w-full h-9 pl-9 pr-3 text-xs"
            @input="debounceHistorySearch"
          />
          <i class="fas fa-search text-[#6e7681] absolute left-3 top-1/2 -translate-y-1/2 text-xs pointer-events-none"></i>
        </div>

        <div>
          <SelectSearch
            v-model="historyFilterCategory"
            :options="historyCategoryOptions"
            placeholder="Filter Kategori"
            @change="fetchRollsFiltered"
          />
        </div>

        <div>
          <SelectSearch
            v-model="historyFilterStatus"
            :options="historyStatusOptions"
            placeholder="Filter Status Klaim"
            @change="fetchRollsFiltered"
          />
        </div>
      </div>

      <!-- Winner Only Toggle -->
      <div class="flex items-center gap-2 text-xs text-[#e6edf3]">
        <input
          type="checkbox"
          id="winnerOnlyCheck"
          v-model="historyWinnerOnly"
          @change="fetchRollsFiltered"
          class="accent-[#2f81f7] w-4 h-4 cursor-pointer rounded"
        />
        <label for="winnerOnlyCheck" class="cursor-pointer select-none">
          Hanya tampilkan pemenang hadiah (sembunyikan ZONK)
        </label>
      </div>

      <!-- History Box -->
      <div class="gh-box overflow-hidden">
        <div class="hidden md:block overflow-x-auto">
          <table class="w-full text-left text-[13px] border-collapse">
            <thead class="bg-[#161b22] text-[#8b949e] text-xs font-semibold border-b border-[#30363d]">
              <tr>
                <th class="py-2.5 px-3.5 whitespace-nowrap">Waktu Roll</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Member</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Hadiah Didapatkan</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Voucher / Tiket</th>
                <th class="py-2.5 px-3 whitespace-nowrap">Status</th>
                <th class="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#21262d]">
              <tr v-for="roll in rollsHistory" :key="roll.id" class="hover:bg-[#161b22]/70 transition-colors">
                <td class="py-2.5 px-3.5 text-[#8b949e] font-mono text-xs whitespace-nowrap">
                  {{ formatDate(roll.rolled_at) }}
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <div class="font-semibold text-[#e6edf3]">{{ roll.member_nickname }}</div>
                  <div class="text-xs text-[#8b949e]">
                    {{ roll.member_name }} · <code class="text-[#58a6ff]">{{ roll.member_code }}</code>
                  </div>
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <div v-if="roll.is_zonk" class="text-[#ff7b72] font-medium inline-flex items-center gap-1.5">
                    <i class="fas fa-times-circle"></i>
                    <span>ZONK</span>
                  </div>
                  <div v-else class="font-semibold text-[#3fb950] inline-flex items-center gap-1.5">
                    <i class="fas fa-gift"></i>
                    <span>{{ roll.reward_name }}</span>
                    <span class="text-[10px] px-1.5 py-0.5 rounded bg-[#21262d] border border-[#30363d] text-[#8b949e] font-normal">
                      {{ roll.reward_category }}
                    </span>
                  </div>
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <div v-if="roll.reward_category === 'MI-CASH' && roll.voucher_code">
                    <div class="font-mono text-[#58a6ff] font-medium">{{ roll.voucher_code }}</div>
                    <div class="text-xs text-[#8b949e]">Pass: <code class="text-[#e6edf3]">{{ roll.voucher_password || '-' }}</code></div>
                  </div>
                  <div v-else>
                    <code class="text-xs text-[#8b949e]">{{ roll.claim_ticket_code }}</code>
                  </div>
                </td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                  <span
                    class="px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap"
                    :class="[
                      roll.claim_status === 'AUTO_CLAIMED' ? 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]' :
                      roll.claim_status === 'FULFILLED' ? 'bg-[#2f81f7]/10 border-[#2f81f7]/30 text-[#58a6ff]' :
                      roll.claim_status === 'PENDING_STAFF' ? 'bg-[#d29922]/10 border-[#d29922]/30 text-[#e3b341]' :
                      'bg-[#21262d] border-[#30363d] text-[#8b949e]'
                    ]"
                  >
                    {{
                      roll.claim_status === 'AUTO_CLAIMED' ? 'Otomatis' :
                      roll.claim_status === 'FULFILLED' ? 'Selesai' :
                      roll.claim_status === 'PENDING_STAFF' ? 'Menunggu Staff' :
                      'ZONK'
                    }}
                  </span>
                </td>
                <td class="py-2.5 px-3.5 text-right whitespace-nowrap">
                  <button
                    v-if="roll.claim_status === 'PENDING_STAFF'"
                    type="button"
                    @click="handleMarkFulfilled(roll)"
                    class="gh-btn-primary h-7 px-2.5 text-xs cursor-pointer"
                    title="Tandai Hadiah Sudah Diberikan"
                  >
                    Tandai Selesai
                  </button>
                  <span v-else-if="roll.claim_status === 'FULFILLED'" class="text-[#58a6ff] text-xs inline-flex items-center gap-1">
                    <i class="fas fa-check-circle"></i> Selesai
                  </span>
                  <span v-else class="text-[#6e7681] text-xs">-</span>
                </td>
              </tr>

              <tr v-if="rollsHistory.length === 0">
                <td colspan="6" class="text-center py-12 text-[#8b949e] text-xs">
                  Belum ada log penarikan yang sesuai filter.
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile History -->
        <div class="md:hidden divide-y divide-[#21262d]">
          <div v-if="rollsHistory.length === 0" class="text-center py-10 text-[#8b949e] text-xs">
            Belum ada log penarikan yang sesuai filter.
          </div>
          <div v-for="roll in rollsHistory" :key="`mob-rl-${roll.id}`" class="p-3.5 space-y-2 bg-[#0d1117]">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="font-semibold text-sm text-[#e6edf3]">{{ roll.member_nickname }}</div>
                <div class="text-xs font-mono text-[#58a6ff]">{{ roll.member_code }} · {{ formatDate(roll.rolled_at) }}</div>
              </div>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                :class="roll.is_zonk ? 'bg-[#f85149]/10 border-[#f85149]/30 text-[#ff7b72]' : 'bg-[#238636]/15 border-[#3fb950]/30 text-[#3fb950]'"
              >
                {{ roll.is_zonk ? 'ZONK' : roll.reward_name }}
              </span>
            </div>
            <div v-if="roll.claim_status === 'PENDING_STAFF'" class="flex justify-end">
              <button type="button" @click="handleMarkFulfilled(roll)" class="gh-btn-primary h-7 px-3 text-xs">
                Tandai Selesai
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================== -->
    <!-- SUB-TAB 4: PENGATURAN EVENT GACHA                              -->
    <!-- ============================================================== -->
    <div v-else-if="activeSubTab === 'settings'" class="space-y-4 max-w-4xl">
      <div class="gh-card p-4 sm:p-5 space-y-4">
        <h3 class="font-semibold text-sm text-[#e6edf3] border-b border-[#30363d] pb-3">
          Konfigurasi Global Event Gacha
        </h3>

        <!-- Status Event Active Toggle -->
        <div class="flex items-center justify-between gap-3 p-3.5 rounded-md bg-[#0d1117] border border-[#30363d]">
          <div>
            <div class="text-xs font-semibold text-[#e6edf3]">Status Event Gacha</div>
            <div class="text-xs text-[#8b949e]">Aktifkan atau nonaktifkan fitur gacha di sisi pengguna.</div>
          </div>
          <button
            type="button"
            @click="formSettings.is_active = !formSettings.is_active"
            class="h-8 px-3.5 rounded-md text-xs font-semibold transition-colors cursor-pointer border shrink-0"
            :class="formSettings.is_active ? 'bg-[#238636]/15 border-[#3fb950]/40 text-[#3fb950]' : 'bg-[#f85149]/10 border-[#f85149]/40 text-[#ff7b72]'"
          >
            {{ formSettings.is_active ? 'AKTIF' : 'NONAKTIF' }}
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label class="block text-xs font-medium text-[#e6edf3] mb-1">Judul Event</label>
            <input type="text" v-model="formSettings.event_title" class="gh-input w-full h-9 px-3 text-xs" />
          </div>

          <div>
            <label class="block text-xs font-medium text-[#e6edf3] mb-1">Biaya Poin per Roll</label>
            <input type="number" min="1" v-model="formSettings.points_per_roll" class="gh-input w-full h-9 px-3 text-xs font-mono" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-medium text-[#e6edf3] mb-1">Subjudul / Deskripsi Event</label>
          <input type="text" v-model="formSettings.event_subtitle" class="gh-input w-full h-9 px-3 text-xs" />
        </div>

        <!-- Banner Event Gacha -->
        <div class="space-y-3 p-3.5 rounded-md bg-[#0d1117] border border-[#30363d]">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label class="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
                <i class="fas fa-image text-[#58a6ff] text-xs"></i>
                <span>Banner Event Gacha (Opsional)</span>
              </label>
              <div class="text-xs text-[#8b949e] mt-0.5">
                Tampil di halaman member <strong class="text-[#e6edf3]">/gacha</strong> tepat di bawah deskripsi.
              </div>
            </div>

            <div class="inline-flex rounded-md bg-[#161b22] border border-[#30363d] p-0.5 self-start sm:self-center">
              <button
                type="button"
                @click="gachaBannerInputMode = 'url'"
                :class="gachaBannerInputMode === 'url' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                class="px-2.5 py-1 rounded text-[11px] transition cursor-pointer"
              >
                URL Link
              </button>
              <button
                type="button"
                @click="gachaBannerInputMode = 'upload'"
                :class="gachaBannerInputMode === 'upload' ? 'bg-[#21262d] text-[#e6edf3] font-medium' : 'text-[#8b949e] hover:text-[#e6edf3]'"
                class="px-2.5 py-1 rounded text-[11px] transition cursor-pointer inline-flex items-center gap-1"
              >
                <i class="fas fa-wand-magic-sparkles text-[10px] text-[#58a6ff]"></i>
                <span>Upload WebP</span>
              </button>
            </div>
          </div>

          <div v-if="gachaBannerInputMode === 'url'" class="space-y-1.5">
            <input
              v-model="formSettings.banner_url"
              type="url"
              placeholder="https://images.unsplash.com/... atau URL banner langsung"
              class="gh-input w-full h-9 px-3 text-xs font-mono"
            />
          </div>

          <div v-else class="space-y-2">
            <div
              v-if="!formSettings.banner_url"
              @dragover.prevent="gachaBannerDragOver = true"
              @dragleave.prevent="gachaBannerDragOver = false"
              @drop.prevent="handleGachaBannerDrop"
              :class="gachaBannerDragOver ? 'border-[#58a6ff] bg-[#1c2128]' : 'border-[#30363d] bg-[#161b22]'"
              class="border border-dashed hover:border-[#58a6ff] rounded-md p-5 text-center transition cursor-pointer relative"
            >
              <input
                type="file"
                accept="image/*"
                @change="handleGachaBannerFileSelect"
                class="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <div v-if="isUploadingGachaBanner" class="space-y-2 py-2">
                <i class="fas fa-rotate animate-spin text-[#58a6ff] text-xl mx-auto block"></i>
                <p class="text-xs text-[#58a6ff]">Mengompresi ke WebP 16:9 &amp; mengunggah...</p>
              </div>
              <div v-else class="space-y-1 py-1">
                <i class="fas fa-cloud-arrow-up text-[#58a6ff] text-lg mb-1"></i>
                <p class="text-xs font-medium text-[#e6edf3]">Tarik &amp; lepas banner gacha atau <span class="text-[#58a6ff] underline">Pilih File</span></p>
                <p class="text-[11px] text-[#8b949e]">Otomatis dikonversi ke WebP 16:9 (~70KB).</p>
              </div>
            </div>

            <div
              v-if="gachaBannerCompressionStats"
              class="p-2.5 rounded-md bg-[#161b22] border border-[#30363d] flex items-center justify-between text-xs"
            >
              <div class="flex items-center gap-2 text-[#8b949e]">
                <i class="fas fa-wand-magic-sparkles text-[#58a6ff] text-xs"></i>
                <span>Kompresi: {{ gachaBannerCompressionStats.original }} &rarr; <strong class="text-[#e6edf3]">{{ gachaBannerCompressionStats.compressed }}</strong></span>
              </div>
              <span class="px-2 py-0.5 rounded-full bg-[#238636]/15 text-[#3fb950] text-[11px] font-medium">
                Hemat {{ gachaBannerCompressionStats.reduction }}%
              </span>
            </div>

            <div v-if="gachaBannerError" class="p-2.5 rounded-md bg-[#f85149]/10 border border-[#f85149]/40 text-[#ff7b72] text-xs flex items-center gap-2">
              <i class="fas fa-triangle-exclamation shrink-0"></i>
              <span>{{ gachaBannerError }}</span>
            </div>
          </div>

          <div v-if="formSettings.banner_url" class="relative mt-2 rounded-md overflow-hidden border border-[#30363d] bg-[#010409] aspect-[21/9] sm:aspect-[16/7] max-h-52 group">
            <img :src="formSettings.banner_url" alt="Banner Preview" class="w-full h-full object-cover" />
            <div class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <button
                type="button"
                @click="resetGachaBanner"
                class="h-8 px-3 rounded-md bg-[#da3633] hover:bg-[#f85149] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <i class="fas fa-trash-can text-xs"></i>
                <span>Hapus / Ganti Banner</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Pengaturan Periode & Time Left -->
        <div class="p-3.5 rounded-md bg-[#0d1117] border border-[#30363d] space-y-3.5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#30363d] pb-2.5">
            <div>
              <div class="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
                <i class="fas fa-stopwatch text-[#58a6ff]"></i>
                <span>Periode Event &amp; Sisa Waktu (Time Left)</span>
              </div>
              <div class="text-xs text-[#8b949e] mt-0.5">
                Tanggal berakhir di bawah mengontrol hitung mundur di halaman member.
              </div>
            </div>

            <div class="px-2.5 py-1.5 rounded-md bg-[#161b22] border border-[#30363d] text-left sm:text-right shrink-0">
              <div class="text-[10px] text-[#8b949e]">Preview Time Left:</div>
              <div class="text-xs font-mono font-semibold text-[#58a6ff]">{{ previewAdminCountdown }}</div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label class="text-xs font-medium text-[#e6edf3] mb-1 flex items-center gap-1.5">
                <i class="fas fa-calendar-plus text-[#3fb950] text-xs"></i>
                <span>Tanggal &amp; Jam Mulai</span>
              </label>
              <input type="datetime-local" v-model="formSettings.start_date" class="gh-input w-full h-9 px-3 text-xs font-mono [color-scheme:dark]" />
            </div>

            <div>
              <label class="text-xs font-medium text-[#e6edf3] mb-1 flex items-center gap-1.5">
                <i class="fas fa-calendar-xmark text-[#e3b341] text-xs"></i>
                <span>Tanggal &amp; Jam Berakhir (Time Left)</span>
              </label>
              <input type="datetime-local" v-model="formSettings.end_date" class="gh-input w-full h-9 px-3 text-xs font-mono [color-scheme:dark]" />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            <span class="text-xs text-[#8b949e] mr-1 inline-flex items-center gap-1">
              <i class="fas fa-bolt text-[#e3b341] text-xs"></i>
              <span>Durasi cepat:</span>
            </span>
            <button type="button" @click="setEndDatePreset(7)" class="gh-btn px-2.5 py-1 text-xs cursor-pointer">+7 Hari</button>
            <button type="button" @click="setEndDatePreset(14)" class="gh-btn px-2.5 py-1 text-xs cursor-pointer">+14 Hari</button>
            <button type="button" @click="setEndDatePreset(30)" class="gh-btn px-2.5 py-1 text-xs cursor-pointer">+30 Hari</button>
            <button type="button" @click="setEndDateEndOfMonth" class="gh-btn px-2.5 py-1 text-xs cursor-pointer">Akhir Bulan Ini</button>
          </div>
        </div>

        <div>
          <label class="block text-xs font-medium text-[#e6edf3] mb-1">Panduan / Rules Bermain (How to Play)</label>
          <textarea
            v-model="formSettings.how_to_play"
            rows="6"
            class="gh-input w-full p-3 text-xs font-mono leading-relaxed"
            placeholder="Tuliskan panduan cara bermain dan aturan klaim..."
          ></textarea>
        </div>

        <div class="pt-2 flex justify-end">
          <button
            type="button"
            @click="handleSaveSettings"
            :disabled="isSavingSettings"
            class="gh-btn-primary h-9 px-5 text-xs cursor-pointer disabled:opacity-50"
          >
            {{ isSavingSettings ? 'Menyimpan...' : 'Simpan Pengaturan' }}
          </button>
        </div>
      </div>
    </div>

    <!-- ============================================================== -->
    <!-- MODAL: TAMBAH / EDIT HADIAH                                    -->
    <!-- ============================================================== -->
    <Teleport to="body">
      <div
        v-if="rewardModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
        <div class="w-full max-w-lg rounded-md bg-[#161b22] border border-[#30363d] shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117]">
            <h4 class="font-semibold text-sm text-[#e6edf3] flex items-center gap-2">
              <i class="fas fa-gift text-[#58a6ff]"></i>
              <span>{{ editingRewardId ? 'Edit Hadiah Gacha' : 'Tambah Hadiah Gacha' }}</span>
            </h4>
            <button type="button" @click="rewardModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <div class="p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117] overflow-y-auto">
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Kategori Hadiah</label>
              <SelectSearch
                v-model="formReward.category"
                :options="categoryOptions"
                placeholder="Pilih Kategori (VIP, MI-CASH, OTHERS)"
              />
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Tingkat Tier Hadiah Gacha</label>
              <select v-model="formReward.tier_level" class="gh-input w-full h-9 px-3 text-xs">
                <option :value="1">Level 1 - Bronze (Min 10 EXP)</option>
                <option :value="2">Level 2 - Silver (Min 21 EXP)</option>
                <option :value="3">Level 3 - Gold (Min 50 EXP)</option>
                <option :value="4">Level 4 - Platinum (Min 115 EXP)</option>
                <option :value="5">Level 5 - Diamond (Min 200 EXP)</option>
                <option :value="6">Level 6 - XFIVE Legend (Min 3000 EXP)</option>
              </select>
              <div class="text-[11px] text-[#8b949e] mt-1">
                Hadiah hanya tampil pada mesin gacha level yang dipilih.
              </div>
            </div>

            <div v-if="formReward.category === 'VIP'">
              <label class="block font-medium text-[#e6edf3] mb-1">Subkategori VIP</label>
              <SelectSearch
                v-model="formReward.vip_type"
                :options="vipTypeOptions"
                placeholder="Pilih Durasi/Nominal VIP"
                @change="handleVipTypeChange"
              />
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Nama Hadiah</label>
              <input
                type="text"
                v-model="formReward.name"
                placeholder="Contoh: VIP 120k (30 Hari) atau Mi-Cash 100.000"
                class="gh-input w-full h-9 px-3 text-xs"
              />
            </div>

            <div v-if="formReward.category === 'MI-CASH'" class="gh-card p-3.5 space-y-3">
              <div class="flex items-center justify-between border-b border-[#30363d] pb-2">
                <span class="text-xs font-semibold text-[#e6edf3] flex items-center gap-1.5">
                  <i class="fas fa-ticket text-[#58a6ff]"></i>
                  <span>{{ editingRewardId ? 'Tambah Stok Voucher (Opsional)' : 'Input Voucher & Password Mi-Cash' }}</span>
                </span>
                <span class="text-[11px] font-mono text-[#58a6ff] bg-[#161b22] px-2 py-0.5 rounded border border-[#30363d]">
                  12 Digit + Pass
                </span>
              </div>

              <VoucherCodeInput v-model="formRewardVoucher" ref="rewardVoucherInputRef" />

              <div class="p-2 rounded-md bg-[#0d1117] border border-[#30363d] text-[11px] text-[#8b949e] flex items-start gap-2">
                <i class="fas fa-info-circle text-[#58a6ff] mt-0.5 shrink-0"></i>
                <div class="leading-relaxed">
                  {{ editingRewardId
                    ? 'Isi kode & password di atas jika ingin langsung menambah 1 stok voucher baru.'
                    : 'Kode voucher 12 digit dan password langsung disimpan sebagai stok awal.'
                  }}
                </div>
              </div>
            </div>

            <div>
              <label class="font-medium text-[#e6edf3] mb-1 flex items-center justify-between">
                <span>Drop Rate (%)</span>
                <span class="text-[11px] text-[#3fb950]">Persentase Menang</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                v-model="formReward.drop_rate"
                placeholder="Contoh: 5.00"
                class="gh-input w-full h-9 px-3 text-xs font-mono"
              />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">Biaya Poin</label>
                <input type="number" min="1" v-model="formReward.point_cost" class="gh-input w-full h-9 px-3 text-xs font-mono" />
              </div>
              <div>
                <label class="block font-medium text-[#e6edf3] mb-1">
                  {{ formReward.category === 'MI-CASH' ? 'Stok (Dari Voucher)' : 'Kuota Stok Fisik' }}
                </label>
                <input
                  type="number"
                  min="0"
                  :disabled="formReward.category === 'MI-CASH'"
                  v-model="formReward.stock"
                  class="gh-input w-full h-9 px-3 text-xs font-mono disabled:opacity-40"
                />
              </div>
            </div>

            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Keterangan / Deskripsi</label>
              <textarea
                v-model="formReward.description"
                rows="2"
                placeholder="Keterangan tambahan untuk hadiah ini..."
                class="gh-input w-full p-2.5 text-xs"
              ></textarea>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22]">
            <button type="button" @click="rewardModalOpen = false" class="gh-btn h-8 px-4 text-xs cursor-pointer">Batal</button>
            <button
              type="button"
              @click="handleSaveReward"
              :disabled="isSavingReward"
              class="gh-btn-primary h-8 px-4 text-xs cursor-pointer disabled:opacity-50"
            >
              {{ isSavingReward ? 'Menyimpan...' : 'Simpan Hadiah' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ============================================================== -->
    <!-- MODAL: TAMBAH VOUCHER MI-CASH                                  -->
    <!-- ============================================================== -->
    <Teleport to="body">
      <div
        v-if="voucherModalOpen"
        class="admin-primer fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
        <div class="w-full max-w-lg rounded-md bg-[#161b22] border border-[#30363d] shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[#30363d] bg-[#0d1117]">
            <h4 class="font-semibold text-sm text-[#e6edf3] flex items-center gap-2">
              <i class="fas fa-ticket text-[#58a6ff]"></i>
              <span>Tambah Kode Voucher Mi-Cash</span>
            </h4>
            <button type="button" @click="voucherModalOpen = false" class="gh-btn w-7 h-7 flex items-center justify-center text-xs cursor-pointer">
              <i class="fas fa-times"></i>
            </button>
          </div>

          <div class="p-4 sm:p-5 space-y-3.5 text-xs bg-[#0d1117]">
            <div>
              <label class="block font-medium text-[#e6edf3] mb-1">Target Hadiah Mi-Cash</label>
              <SelectSearch
                v-model="formVoucher.reward_id"
                :options="miCashRewardOptions"
                placeholder="Pilih Hadiah Mi-Cash Tujuan..."
              />
            </div>

            <VoucherCodeInput ref="voucherInputComponentRef" v-model="voucherCodeParts" />
          </div>

          <div class="flex items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-[#30363d] bg-[#161b22]">
            <button type="button" @click="voucherModalOpen = false" class="gh-btn h-8 px-4 text-xs cursor-pointer">Batal</button>
            <button
              type="button"
              @click="handleSaveVoucher"
              :disabled="isSavingVoucher"
              class="gh-btn-primary h-8 px-4 text-xs cursor-pointer disabled:opacity-50"
            >
              {{ isSavingVoucher ? 'Menyimpan...' : 'Simpan Voucher' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, watch } from 'vue';
import { useAdminGacha } from '@/composables/admin/useAdminGacha';
import SelectSearch from '@/components/common/SelectSearch.vue';
import VoucherCodeInput from '@/components/common/VoucherCodeInput.vue';
import { compressBannerImage } from '@/utils/imageCompressor';
import { adminApi } from '@/utils/admin/adminApi';
import { useToast } from '@/composables/useToast';
import { useConfirm } from '@/composables/useConfirm';
import { TIERS, getTierByLevel } from '@/utils/tiers';

const toast = useToast();
const { confirm: confirmModal } = useConfirm();

const {
  rewardsList,
  filteredRewardsList,
  selectedTierFilter,
  vouchersList,
  rollsHistory,
  settings,
  totalRewardRate,
  zonkRate,
  getTierStats,
  fetchRewards,
  saveReward,
  deleteReward,
  fetchVouchers,
  saveVoucher,
  deleteVoucher,
  fetchRollsHistory,
  updateClaimStatus,
  fetchSettings,
  saveSettings,
} = useAdminGacha();

const selectedTierLabel = computed(() => {
  if (selectedTierFilter.value === 'ALL') return 'Semua Level';
  const t = getTierByLevel(selectedTierFilter.value);
  return t ? t.badge : `Tier ${selectedTierFilter.value}`;
});

const getTierColor = (lvl) => {
  const t = getTierByLevel(lvl || 1);
  return t ? t.color : '#a855f7';
};

const getTierBadge = (lvl) => {
  const t = getTierByLevel(lvl || 1);
  return t ? t.badge : `Tier ${lvl}`;
};

const activeSubTab = ref('rewards');
const isRefreshing = ref(false);

// Options for SelectSearch
const categoryOptions = [
  { label: 'VIP (AyoDance)', value: 'VIP', sublabel: 'Pilihan 72k, 120k, dll' },
  { label: 'MI-CASH (Megaxus)', value: 'MI-CASH', sublabel: 'Voucher 12 digit + pass' },
  { label: 'OTHERS (Custom)', value: 'OTHERS', sublabel: 'Merchandise / Jersey / Hadiah fisik' },
];

const vipTypeOptions = [
  { label: 'VIP 72k (30 Hari)', value: 'vip 72k' },
  { label: 'VIP 120k (30 Hari)', value: 'vip 120k' },
  { label: 'VIP 144k (30 Hari)', value: 'vip 144k' },
  { label: 'VIP 168k (30 Hari)', value: 'vip 168k' },
  { label: 'VIP 282k (30 Hari)', value: 'vip 282k' },
];

const voucherStatusOptions = [
  { label: 'Semua Status Voucher', value: '' },
  { label: 'Tersedia (AVAILABLE)', value: 'AVAILABLE' },
  { label: 'Terklaim (CLAIMED)', value: 'CLAIMED' },
];

const historyCategoryOptions = [
  { label: 'Semua Kategori', value: '' },
  { label: 'VIP', value: 'VIP' },
  { label: 'MI-CASH', value: 'MI-CASH' },
  { label: 'OTHERS', value: 'OTHERS' },
  { label: 'ZONK', value: 'ZONK' },
];

const historyStatusOptions = [
  { label: 'Semua Status Klaim', value: '' },
  { label: 'Otomatis (AUTO_CLAIMED)', value: 'AUTO_CLAIMED' },
  { label: 'Menunggu Staff (PENDING_STAFF)', value: 'PENDING_STAFF' },
  { label: 'Selesai (FULFILLED)', value: 'FULFILLED' },
];

const miCashRewardOptions = computed(() => {
  return rewardsList.value
    .filter((r) => r.category === 'MI-CASH')
    .map((r) => ({
      label: r.name,
      value: r.id,
      sublabel: `${r.available_vouchers || 0} stok`,
    }));
});

const miCashRewardOptionsWithAll = computed(() => {
  return [
    { label: 'Semua Hadiah Mi-Cash', value: '' },
    ...miCashRewardOptions.value,
  ];
});

// Reward Modal & Form
const rewardModalOpen = ref(false);
const editingRewardId = ref(null);
const isSavingReward = ref(false);
const rewardVoucherInputRef = ref(null);

const formReward = reactive({
  category: 'VIP',
  vip_type: 'vip 72k',
  tier_level: 1,
  name: '',
  description: '',
  drop_rate: 5,
  point_cost: 1,
  stock: 0,
  is_active: true,
});

const formRewardVoucher = reactive({
  code_part1: '',
  code_part2: '',
  code_part3: '',
  password: '',
});

const handleVipTypeChange = (opt) => {
  if (formReward.category === 'VIP' && opt?.label) {
    formReward.name = opt.label;
  }
};

const openAddRewardModal = () => {
  editingRewardId.value = null;
  formReward.category = 'VIP';
  formReward.vip_type = 'vip 72k';
  formReward.tier_level = selectedTierFilter.value !== 'ALL' ? Number(selectedTierFilter.value) : 1;
  formReward.name = 'VIP 72k (30 Hari)';
  formReward.description = '';
  formReward.drop_rate = 5;
  formReward.point_cost = 1;
  formReward.stock = 0;
  formReward.is_active = true;

  formRewardVoucher.code_part1 = '';
  formRewardVoucher.code_part2 = '';
  formRewardVoucher.code_part3 = '';
  formRewardVoucher.password = '';
  rewardVoucherInputRef.value?.reset();

  rewardModalOpen.value = true;
};

const openEditRewardModal = (reward) => {
  editingRewardId.value = reward.id;
  formReward.category = reward.category;
  formReward.vip_type = reward.vip_type || 'vip 72k';
  formReward.tier_level = Number(reward.tier_level) || 1;
  formReward.name = reward.name;
  formReward.description = reward.description || '';
  formReward.drop_rate = reward.drop_rate;
  formReward.point_cost = reward.point_cost;
  formReward.stock = reward.stock;
  formReward.is_active = reward.is_active;

  formRewardVoucher.code_part1 = '';
  formRewardVoucher.code_part2 = '';
  formRewardVoucher.code_part3 = '';
  formRewardVoucher.password = '';
  rewardVoucherInputRef.value?.reset();

  rewardModalOpen.value = true;
};

const handleSaveReward = async () => {
  if (!formReward.name) {
    toast.warning('Nama hadiah wajib diisi.', 'Form Belum Lengkap');
    return;
  }

  let voucherPayload = null;
  if (formReward.category === 'MI-CASH') {
    const p1 = (formRewardVoucher.code_part1 || '').trim().toUpperCase();
    const p2 = (formRewardVoucher.code_part2 || '').trim().toUpperCase();
    const p3 = (formRewardVoucher.code_part3 || '').trim().toUpperCase();
    const pass = (formRewardVoucher.password || '').trim();
    const hasVoucherInput = Boolean(p1 || p2 || p3 || pass);

    if (hasVoucherInput) {
      if (p1.length !== 4 || p2.length !== 4 || p3.length !== 4) {
        toast.warning('Format Kode Voucher Mi-Cash belum lengkap! Harap isi 3 kotak masing-masing 4 digit (total 12 digit).', 'Format Voucher');
        return;
      }
      if (!pass) {
        toast.warning('Password voucher Mi-Cash wajib diisi.', 'Password Kosong');
        return;
      }
      voucherPayload = {
        code_part1: p1,
        code_part2: p2,
        code_part3: p3,
        password: pass,
      };
    }
  }

  isSavingReward.value = true;
  try {
    const payload = {
      ...formReward,
      tier_level: Number(formReward.tier_level) || 1,
      voucher: voucherPayload,
    };
    await saveReward(payload, editingRewardId.value);
    await fetchVouchers();
    rewardModalOpen.value = false;
    toast.success('Data hadiah gacha berhasil disimpan!', 'Hadiah Tersimpan');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan hadiah.', 'Gagal Menyimpan');
  } finally {
    isSavingReward.value = false;
  }
};

const handleDeleteReward = async (reward) => {
  const ok = await confirmModal({
    title: 'Hapus Hadiah Gacha?',
    message: `Hapus hadiah "${reward.name}"? Seluruh voucher dan data terkait akan ikut terhapus secara permanen.`,
    confirmText: 'Ya, Hapus Hadiah',
    cancelText: 'Batal',
    variant: 'danger',
  });
  if (!ok) return;

  try {
    await deleteReward(reward.id);
    toast.success(`Hadiah "${reward.name}" berhasil dihapus.`, 'Hadiah Dihapus');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menghapus hadiah.', 'Gagal Menghapus');
  }
};

// Voucher Modal & Form
const voucherModalOpen = ref(false);
const isSavingVoucher = ref(false);
const voucherInputComponentRef = ref(null);
const formVoucher = reactive({
  reward_id: '',
});
const voucherCodeParts = reactive({
  code_part1: '',
  code_part2: '',
  code_part3: '',
  password: '',
});

const voucherFilterRewardId = ref('');
const voucherFilterStatus = ref('');
const revealedVoucherIds = ref([]);

const toggleRevealPassword = (id) => {
  const idx = revealedVoucherIds.value.indexOf(id);
  if (idx >= 0) {
    revealedVoucherIds.value.splice(idx, 1);
  } else {
    revealedVoucherIds.value.push(id);
  }
};

const openAddVoucherModal = () => {
  if (miCashRewardOptions.value.length === 0) {
    toast.warning('Belum ada hadiah kategori MI-CASH. Tambahkan hadiah MI-CASH terlebih dahulu di tab Hadiah.', 'Belum Ada Hadiah');
    return;
  }
  formVoucher.reward_id = miCashRewardOptions.value[0]?.value || '';
  voucherCodeParts.code_part1 = '';
  voucherCodeParts.code_part2 = '';
  voucherCodeParts.code_part3 = '';
  voucherCodeParts.password = '';
  voucherModalOpen.value = true;
};

const handleSaveVoucher = async () => {
  if (!formVoucher.reward_id) {
    toast.warning('Pilih hadiah Mi-Cash tujuan terlebih dahulu.', 'Hadiah Belum Dipilih');
    return;
  }
  if (!voucherCodeParts.code_part1 || !voucherCodeParts.code_part2 || !voucherCodeParts.code_part3) {
    toast.warning('Isi lengkap 3 kotak kode voucher (masing-masing 4 digit).', 'Format Voucher');
    return;
  }
  if (!voucherCodeParts.password) {
    toast.warning('Password voucher wajib diisi.', 'Password Kosong');
    return;
  }

  isSavingVoucher.value = true;
  try {
    await saveVoucher({
      reward_id: Number(formVoucher.reward_id),
      code_part1: voucherCodeParts.code_part1,
      code_part2: voucherCodeParts.code_part2,
      code_part3: voucherCodeParts.code_part3,
      password: voucherCodeParts.password,
    });
    voucherModalOpen.value = false;
    toast.success('Stok voucher Mi-Cash baru berhasil ditambahkan!', 'Voucher Tersimpan');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan voucher.', 'Gagal Menyimpan');
  } finally {
    isSavingVoucher.value = false;
  }
};

const handleDeleteVoucher = async (v) => {
  const ok = await confirmModal({
    title: 'Hapus Voucher Mi-Cash?',
    message: `Hapus voucher "${v.full_code}" dari stok sistem? Tindakan ini tidak dapat dibatalkan.`,
    confirmText: 'Ya, Hapus Voucher',
    cancelText: 'Batal',
    variant: 'danger',
  });
  if (!ok) return;

  try {
    await deleteVoucher(v.id);
    toast.success(`Voucher "${v.full_code}" berhasil dihapus.`, 'Voucher Dihapus');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menghapus voucher.', 'Gagal Menghapus');
  }
};

const fetchVouchersFiltered = () => {
  fetchVouchers(
    voucherFilterRewardId.value ? Number(voucherFilterRewardId.value) : undefined,
    voucherFilterStatus.value || undefined
  );
};

// History Filter & Actions
const historySearch = ref('');
const historyFilterCategory = ref('');
const historyFilterStatus = ref('');
const historyWinnerOnly = ref(false);
let searchDebounceTimeout = null;

const debounceHistorySearch = () => {
  clearTimeout(searchDebounceTimeout);
  searchDebounceTimeout = setTimeout(() => {
    fetchRollsFiltered();
  }, 350);
};

const fetchRollsFiltered = () => {
  fetchRollsHistory({
    search: historySearch.value,
    category: historyFilterCategory.value,
    status: historyFilterStatus.value,
    winners_only: historyWinnerOnly.value,
  });
};

const handleMarkFulfilled = async (roll) => {
  const ok = await confirmModal({
    title: 'Selesaikan Klaim Hadiah?',
    message: `Tandai klaim "${roll.reward_name}" untuk ${roll.member_nickname} (${roll.member_code}) sebagai Selesai / FULFILLED?`,
    confirmText: 'Ya, Tandai Selesai',
    cancelText: 'Batal',
    variant: 'info',
  });
  if (!ok) return;

  try {
    await updateClaimStatus(roll.id, 'FULFILLED');
    await fetchRollsFiltered();
    toast.success(`Status klaim ${roll.reward_name} (${roll.member_nickname}) diselesaikan.`, 'Klaim Selesai');
  } catch (err) {
    toast.error('Gagal memperbarui status klaim.', 'Gagal Update');
  }
};

// Settings Form & Date Formatting
const toLocalISOString = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

// Banner Upload State & Handlers
const gachaBannerInputMode = ref('upload');
const isUploadingGachaBanner = ref(false);
const gachaBannerDragOver = ref(false);
const gachaBannerError = ref('');
const gachaBannerCompressionStats = ref(null);

const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const handleGachaBannerFileSelect = async (e) => {
  const input = e.target;
  if (input.files && input.files[0]) {
    await processAndUploadGachaBanner(input.files[0]);
  }
};

const handleGachaBannerDrop = async (e) => {
  gachaBannerDragOver.value = false;
  if (e.dataTransfer?.files && e.dataTransfer.files[0]) {
    const file = e.dataTransfer.files[0];
    await processAndUploadGachaBanner(file);
  }
};

const processAndUploadGachaBanner = async (file) => {
  if (!file.type || !file.type.startsWith('image/')) {
    gachaBannerError.value = 'Berkas yang dipilih harus berupa gambar (JPG, PNG, WebP).';
    return;
  }

  isUploadingGachaBanner.value = true;
  gachaBannerError.value = '';

  try {
    const compressed = await compressBannerImage(file, 1280, 560, 0.82);
    gachaBannerCompressionStats.value = {
      original: formatFileSize(compressed.originalSize),
      compressed: formatFileSize(compressed.compressedSize),
      reduction: compressed.reductionPercentage,
    };

    const formData = new FormData();
    formData.append('banner', compressed.file);

    const res = await adminApi.post('/api/v1/admin/gacha/upload-banner', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    if (res.data?.success && res.data?.url) {
      formSettings.banner_url = res.data.url;
      toast.success('Banner event gacha berhasil dikompresi ke WebP & diunggah!', 'Upload Berhasil');
    } else {
      gachaBannerError.value = res.data?.message || 'Gagal mengunggah banner event gacha.';
      toast.error(gachaBannerError.value, 'Upload Gagal');
    }
  } catch (err) {
    console.error('Error compress & upload gacha banner:', err);
    gachaBannerError.value =
      err.response?.data?.message || err.message || 'Terjadi kesalahan saat memproses banner gacha.';
    toast.error(gachaBannerError.value, 'Gagal Memproses');
  } finally {
    isUploadingGachaBanner.value = false;
  }
};

const resetGachaBanner = () => {
  formSettings.banner_url = '';
  gachaBannerCompressionStats.value = null;
  gachaBannerError.value = '';
};

const formSettings = reactive({
  is_active: true,
  event_title: '',
  event_subtitle: '',
  banner_url: '',
  points_per_roll: 1,
  start_date: '',
  end_date: '',
  how_to_play: '',
});
const isSavingSettings = ref(false);

const previewAdminCountdown = computed(() => {
  const targetDate = formSettings.end_date || settings.value?.end_date;
  if (!targetDate) return 'Tidak Terbatas';
  const diff = new Date(targetDate).getTime() - Date.now();
  if (diff <= 0) return 'Event Telah Berakhir';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / 1000 / 60) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  const pad = (n) => String(n).padStart(2, '0');
  return `${days} Hari ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
});

const setEndDatePreset = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(23, 59, 0, 0);
  formSettings.end_date = toLocalISOString(d);
};

const setEndDateEndOfMonth = () => {
  const d = new Date();
  const nextMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 0, 0);
  formSettings.end_date = toLocalISOString(nextMonth);
};

watch(
  settings,
  (val) => {
    if (val) {
      formSettings.is_active = Boolean(val.is_active);
      formSettings.event_title = val.event_title || '';
      formSettings.event_subtitle = val.event_subtitle || '';
      formSettings.banner_url = val.banner_url || '';
      formSettings.points_per_roll = val.points_per_roll || 1;
      formSettings.start_date = toLocalISOString(val.start_date);
      formSettings.end_date = toLocalISOString(val.end_date);
      formSettings.how_to_play = val.how_to_play || '';
    }
  },
  { immediate: true, deep: true }
);

const handleSaveSettings = async () => {
  isSavingSettings.value = true;
  try {
    await saveSettings(formSettings);
    toast.success('Pengaturan event gacha berhasil disimpan!', 'Pengaturan Disimpan');
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal menyimpan pengaturan.', 'Gagal Menyimpan');
  } finally {
    isSavingSettings.value = false;
  }
};

const refreshCurrentTab = async () => {
  isRefreshing.value = true;
  try {
    if (activeSubTab.value === 'rewards') await fetchRewards();
    else if (activeSubTab.value === 'vouchers') await fetchVouchersFiltered();
    else if (activeSubTab.value === 'history') await fetchRollsFiltered();
    else if (activeSubTab.value === 'settings') await fetchSettings();
  } finally {
    isRefreshing.value = false;
  }
};

const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

onMounted(async () => {
  await fetchRewards();
  await fetchVouchers();
  await fetchRollsFiltered();
  await fetchSettings();
});
</script>
