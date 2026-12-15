<script setup lang="ts">
import { computed } from 'vue';
import { Menu, RefreshCw, LogOut } from 'lucide-vue-next';
import { type AdminTab } from '@/composables/admin/useAdminAuth';

const props = withDefaults(
  defineProps<{
    activeTab: AdminTab;
    isMobileSidebarOpen?: boolean;
    isSidebarCollapsed?: boolean;
    isLoading?: boolean;
    username?: string;
  }>(),
  {
    isMobileSidebarOpen: false,
    isSidebarCollapsed: false,
    isLoading: false,
    username: 'Staff'
  }
);

const emit = defineEmits<{
  (e: 'toggleSidebar'): void;
  (e: 'syncData'): void;
  (e: 'logout'): void;
}>();

const activeTabLabel = computed(() => {
  switch (props.activeTab) {
    case 'dashboard': return 'Overview & Statistics';
    case 'members': return 'Database Members';
    case 'blacklist': return 'Blacklist & Outlist';
    case 'faq': return 'FAQ Management';
    case 'rules': return 'Rules & Pasal Komunitas';
    case 'meetup': return 'Meet Up Management';
    case 'gallery': return 'Gallery Meet Up';
    case 'verify': return 'Verifikasi Member';
    case 'articles': return 'XFIVE Articles';
    case 'staff': return 'Dewan Staff & RBAC';
    case 'registrations': return 'Audit Registrasi';
    case 'gacha': return 'Gacha Meetup';
    default: return 'Control Panel';
  }
});
</script>

<template>
  <header class="sticky top-0 z-30 h-14 bg-[#010409]/95 backdrop-blur-sm border-b border-[#30363d] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3 select-none">
    <!-- Left: Hamburger & GitHub Breadcrumb -->
    <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
      <button
        type="button"
        @click="emit('toggleSidebar')"
        class="gh-btn w-8 h-8 flex items-center justify-center shrink-0 cursor-pointer"
        :title="isSidebarCollapsed ? 'Perluas Sidebar' : 'Toggle Sidebar'"
        aria-label="Toggle Sidebar Admin"
      >
        <Menu class="w-4 h-4 text-[#8b949e]" />
      </button>

      <div class="flex items-center gap-2 min-w-0 text-sm">
        <span class="hidden sm:inline text-[#8b949e] font-normal whitespace-nowrap">
          xfive-admin
        </span>
        <span class="hidden sm:inline text-[#6e7681]">/</span>
        <h1 class="text-sm sm:text-[15px] font-semibold text-[#e6edf3] truncate">
          {{ activeTabLabel }}
        </h1>
      </div>
    </div>

    <!-- Right: Account Pill + Sync + Logout -->
    <div class="flex items-center gap-2 shrink-0">
      <span class="hidden md:inline-flex items-center px-2.5 py-1 rounded-full bg-[#161b22] border border-[#30363d] text-xs text-[#8b949e]">
        @{{ username }}
      </span>

      <button
        type="button"
        @click="emit('syncData')"
        class="gh-btn h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        title="Sinkronisasi Database"
        :disabled="isLoading"
      >
        <RefreshCw class="w-3.5 h-3.5 text-[#8b949e]" :class="{ 'animate-spin text-[#58a6ff]': isLoading }" />
        <span class="hidden sm:inline">Sync</span>
      </button>

      <button
        type="button"
        @click="emit('logout')"
        class="gh-btn-danger h-8 px-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
        title="Logout Session Admin"
      >
        <LogOut class="w-3.5 h-3.5" />
        <span class="hidden sm:inline">Logout</span>
      </button>
    </div>
  </header>
</template>
