<script setup lang="ts">
import { computed, type Component } from 'vue';
import {
  X,
  User,
  Activity,
  Users,
  UserX,
  HelpCircle,
  MapPin,
  Camera,
  UserCheck,
  BookOpen,
  Crown,
  ShieldCheck,
  Gift,
  History,
  ExternalLink,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Scale
} from 'lucide-vue-next';
import { useAdminAuth, type AdminTab } from '@/composables/admin/useAdminAuth';
import { getTesterDisplayName } from '@/data/testers';

interface CountsProp {
  members?: number;
  blacklist?: number;
  faqs?: number;
  meetups?: number;
  gallery?: number;
  articles?: number;
  staff?: number;
  registrations?: number;
}

interface NavItem {
  key: AdminTab;
  label: string;
  fullLabel: string;
  icon: Component;
  countKey?: keyof CountsProp;
  badgeText?: string;
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

const props = withDefaults(
  defineProps<{
    activeTab: AdminTab;
    isOpen: boolean;
    isCollapsed?: boolean;
    counts?: CountsProp;
  }>(),
  {
    isCollapsed: false,
    counts: () => ({})
  }
);

const emit = defineEmits<{
  (e: 'update:isOpen', val: boolean): void;
  (e: 'update:isCollapsed', val: boolean): void;
  (e: 'switchTab', tab: AdminTab): void;
  (e: 'openHistory'): void;
  (e: 'logout'): void;
}>();

const { currentUser, allowedTabs } = useAdminAuth();

const navGroups: NavGroup[] = [
  {
    section: 'Main',
    items: [
      { key: 'dashboard', label: 'Overview', fullLabel: 'Overview & Statistics', icon: Activity },
      { key: 'members', label: 'Members', fullLabel: 'Database Members', icon: Users, countKey: 'members' },
      { key: 'registrations', label: 'Registrasi', fullLabel: 'Audit Registrasi', icon: ShieldCheck, countKey: 'registrations' },
      { key: 'verify', label: 'Verifikasi', fullLabel: 'Verifikasi Member', icon: UserCheck },
      { key: 'blacklist', label: 'Blacklist / Out', fullLabel: 'Blacklist & Outlist', icon: UserX, countKey: 'blacklist' }
    ]
  },
  {
    section: 'Community',
    items: [
      { key: 'meetup', label: 'Meetup', fullLabel: 'Meet Up Management', icon: MapPin, countKey: 'meetups' },
      { key: 'gacha', label: 'Gacha Meetup', fullLabel: 'Gacha Reward & Point', icon: Gift, badgeText: 'POINT' },
      { key: 'gallery', label: 'Gallery', fullLabel: 'Gallery Meet Up', icon: Camera, countKey: 'gallery' },
      { key: 'articles', label: 'Articles', fullLabel: 'XFIVE Articles', icon: BookOpen, countKey: 'articles' },
      { key: 'faq', label: 'FAQ', fullLabel: 'FAQ Management', icon: HelpCircle, countKey: 'faqs' },
      { key: 'rules', label: 'Rules & Pasal', fullLabel: 'Rules & Pasal Komunitas', icon: Scale }
    ]
  },
  {
    section: 'System',
    items: [
      { key: 'staff', label: 'Dewan Staff', fullLabel: 'Dewan Staff & RBAC', icon: Crown, countKey: 'staff' }
    ]
  }
];

const visibleGroups = computed(() =>
  navGroups
    .map((group) => ({
      section: group.section,
      items: group.items.filter((item) => allowedTabs.value.includes(item.key))
    }))
    .filter((group) => group.items.length > 0)
);

const canOpenHistory = computed(() =>
  ['superadmin', 'owner', 'admin', 'leader', 'vice_leader'].includes((currentUser.role || '').toLowerCase())
);

const roleBadgeClass = computed(() => {
  const r = (currentUser.role || '').toLowerCase();
  if (r === 'superadmin' || r === 'owner' || r === 'admin') {
    return 'bg-[#f85149]/10 text-[#ff7b72] border-[#f85149]/30';
  }
  if (r === 'leader' || r === 'vice_leader') {
    return 'bg-[#d29922]/10 text-[#e3b341] border-[#d29922]/30';
  }
  if (r === 'staff_tester') {
    return 'bg-[#2f81f7]/10 text-[#58a6ff] border-[#2f81f7]/30';
  }
  return 'bg-[#8957e5]/10 text-[#d2a8ff] border-[#8957e5]/30';
});

const handleTabClick = (tab: AdminTab) => {
  emit('switchTab', tab);
  emit('update:isOpen', false);
};

const handleOpenHistory = () => {
  emit('openHistory');
  emit('update:isOpen', false);
};
</script>

<template>
  <div>
    <!-- Mobile & Tablet Backdrop -->
    <div
      v-if="isOpen"
      @click="emit('update:isOpen', false)"
      class="lg:hidden fixed inset-0 z-40 bg-black/70 transition-opacity"
    ></div>

    <!-- GitHub Primer Inset Sidebar -->
    <aside
      class="bg-[#010409] border-r border-[#30363d] flex flex-col fixed inset-y-0 left-0 z-50 transition-all duration-200 ease-in-out select-none"
      :class="[
        isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0',
        isCollapsed ? 'w-16' : 'w-[260px]'
      ]"
    >
      <!-- Top Brand Bar -->
      <div
        class="h-14 border-b border-[#21262d] flex items-center shrink-0"
        :class="isCollapsed ? 'justify-center px-2' : 'justify-between px-4'"
      >
        <div v-if="!isCollapsed" class="flex items-center gap-2 min-w-0">
          <div class="w-7 h-7 rounded-md bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#e6edf3] font-bold text-xs shrink-0">
            X5
          </div>
          <div class="min-w-0">
            <div class="text-sm font-semibold text-[#e6edf3] leading-none truncate">
              XFIVE Admin
            </div>
            <div class="text-[11px] text-[#8b949e] mt-1 leading-none">
              Control Panel
            </div>
          </div>
        </div>

        <button
          v-if="isCollapsed"
          type="button"
          @click="emit('update:isCollapsed', false)"
          class="hidden lg:flex w-8 h-8 rounded-md bg-[#21262d] hover:bg-[#30363d] border border-[#30363d] items-center justify-center text-[#8b949e] hover:text-[#e6edf3] transition cursor-pointer"
          title="Perluas Sidebar"
        >
          <ChevronRight class="w-4 h-4" />
        </button>

        <div v-else class="flex items-center gap-1.5">
          <button
            type="button"
            @click="emit('update:isCollapsed', true)"
            class="hidden lg:flex w-7 h-7 rounded-md hover:bg-[#21262d] text-[#8b949e] hover:text-[#e6edf3] items-center justify-center transition cursor-pointer"
            title="Ciutkan Sidebar"
          >
            <ChevronLeft class="w-4 h-4" />
          </button>

          <button
            type="button"
            @click="emit('update:isOpen', false)"
            class="lg:hidden w-7 h-7 rounded-md hover:bg-[#21262d] text-[#8b949e] hover:text-[#e6edf3] flex items-center justify-center cursor-pointer"
            title="Tutup Menu"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Signed-in Account Box -->
      <div
        class="border-b border-[#21262d] shrink-0"
        :class="isCollapsed ? 'py-2.5 flex justify-center' : 'px-3.5 py-2.5'"
      >
        <div class="flex items-center gap-2.5" :class="isCollapsed ? 'justify-center' : ''">
          <div
            class="w-7 h-7 rounded-full bg-[#161b22] border border-[#30363d] flex items-center justify-center text-[#8b949e] shrink-0"
            :title="`@${currentUser.username || 'Admin'} (${currentUser.role || 'Staff'})`"
          >
            <User class="w-3.5 h-3.5" />
          </div>

          <div v-if="!isCollapsed" class="min-w-0 flex-1">
            <div class="text-xs font-semibold text-[#e6edf3] truncate leading-tight">
              @{{ currentUser.username || 'Admin' }}
            </div>
            <div class="flex items-center gap-1.5 mt-1 flex-wrap">
              <span
                class="text-[10px] uppercase font-medium px-1.5 py-0.5 rounded-full border leading-none"
                :class="roleBadgeClass"
              >
                {{ (currentUser.role || 'Staff').replace('_', ' ') }}
              </span>
              <span
                v-if="currentUser.tester_name"
                class="text-[11px] text-[#8b949e] truncate"
                :title="'Tester: ' + getTesterDisplayName(currentUser.tester_name)"
              >
                {{ getTesterDisplayName(currentUser.tester_name) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Navigation ActionList -->
      <nav class="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
        <div v-for="group in visibleGroups" :key="group.section" class="space-y-0.5">
          <div
            v-if="!isCollapsed"
            class="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#6e7681]"
          >
            {{ group.section }}
          </div>
          <div v-else class="border-t border-[#21262d] mx-1.5 my-1.5 first:hidden"></div>

          <button
            v-for="item in group.items"
            :key="item.key"
            type="button"
            @click="handleTabClick(item.key)"
            class="w-full relative flex items-center rounded-md text-[13px] transition-colors cursor-pointer group"
            :class="[
              activeTab === item.key
                ? 'bg-[#b1bac4]/[0.12] text-[#e6edf3] font-semibold'
                : 'text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#b1bac4]/[0.07] font-medium',
              isCollapsed ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 py-1.5 text-left'
            ]"
            :title="isCollapsed ? item.fullLabel : undefined"
          >
            <!-- GitHub Primer Active Left Rail -->
            <span
              v-if="activeTab === item.key && !isCollapsed"
              class="absolute -left-2.5 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#2f81f7]"
            ></span>

            <component
              :is="item.icon"
              class="w-4 h-4 shrink-0"
              :class="activeTab === item.key ? 'text-[#e6edf3]' : 'text-[#8b949e] group-hover:text-[#e6edf3]'"
            />

            <span v-if="!isCollapsed" class="flex-1 leading-5 whitespace-nowrap">
              {{ item.label }}
            </span>

            <span
              v-if="!isCollapsed && item.countKey && counts[item.countKey] !== undefined"
              class="gh-counter"
            >
              {{ counts[item.countKey] }}
            </span>
            <span
              v-else-if="!isCollapsed && item.badgeText"
              class="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#d29922]/15 text-[#e3b341] border border-[#d29922]/30 leading-none"
            >
              {{ item.badgeText }}
            </span>
          </button>
        </div>

        <!-- Secondary Utility Action -->
        <div v-if="canOpenHistory" class="pt-2 border-t border-[#21262d] space-y-0.5">
          <div
            v-if="!isCollapsed"
            class="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#6e7681]"
          >
            Tools
          </div>
          <button
            type="button"
            @click="handleOpenHistory"
            class="w-full flex items-center rounded-md text-[13px] font-medium text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#b1bac4]/[0.07] transition-colors cursor-pointer"
            :class="isCollapsed ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 py-1.5 text-left'"
            :title="isCollapsed ? 'Riwayat Nickname Member' : undefined"
          >
            <History class="w-4 h-4 shrink-0" />
            <span v-if="!isCollapsed" class="whitespace-nowrap">Riwayat Nickname</span>
          </button>
        </div>
      </nav>

      <!-- Footer Links -->
      <div class="p-2.5 border-t border-[#21262d] space-y-1 shrink-0 bg-[#010409]">
        <router-link
          to="/"
          class="w-full flex items-center rounded-md text-[13px] font-medium text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#b1bac4]/[0.07] transition-colors cursor-pointer"
          :class="isCollapsed ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 py-1.5 text-left'"
          :title="isCollapsed ? 'Lihat Website Publik' : undefined"
        >
          <ExternalLink class="w-4 h-4 shrink-0" />
          <span v-if="!isCollapsed" class="whitespace-nowrap">Lihat Website</span>
        </router-link>

        <button
          type="button"
          @click="emit('logout')"
          class="w-full flex items-center rounded-md text-[13px] font-medium text-[#f85149] hover:bg-[#f85149]/10 transition-colors cursor-pointer"
          :class="isCollapsed ? 'justify-center h-9 px-0' : 'gap-2.5 px-2.5 py-1.5 text-left'"
          :title="isCollapsed ? 'Sign Out' : undefined"
        >
          <LogOut class="w-4 h-4 shrink-0" />
          <span v-if="!isCollapsed" class="whitespace-nowrap">Sign out</span>
        </button>
      </div>
    </aside>
  </div>
</template>
