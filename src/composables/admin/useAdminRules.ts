import { ref } from 'vue';
import { adminApi } from '@/utils/admin/adminApi';
import { notifyDataChanged } from '@/composables/useDataSync';

export interface RuleItem {
  id: number;
  tab_key: string;
  chapter_title: string;
  chapter_order: number;
  subtitle: string;
  content: string;
  item_order: number;
  updated_by?: string | null;
  updated_at?: string;
}

export interface RulePayload {
  id?: number;
  tab_key?: string;
  chapter_title: string;
  chapter_order: number;
  subtitle: string;
  content: string;
  item_order: number;
}

export function useAdminRules() {
  const rulesList = ref<RuleItem[]>([]);
  const loadingRules = ref(false);

  const fetchRules = async (tabKey = 'community') => {
    loadingRules.value = true;
    try {
      const res = await adminApi.get(`/api/v1/rules?tab=${encodeURIComponent(tabKey)}`);
      if (res.data?.success && Array.isArray(res.data.items)) {
        rulesList.value = res.data.items;
      }
    } catch (err) {
      console.error('Error loading rules:', err);
    } finally {
      loadingRules.value = false;
    }
  };

  const createRule = async (payload: RulePayload) => {
    try {
      const res = await adminApi.post('/api/v1/rules', {
        ...payload,
        tab_key: payload.tab_key || 'community',
      });
      if (res.data?.success) {
        await fetchRules(payload.tab_key || 'community');
        notifyDataChanged('rules');
        return { success: true, message: res.data?.message || 'Pasal berhasil ditambahkan.' };
      }
      return { success: false, message: res.data?.message || 'Gagal menambahkan pasal.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Gagal menambahkan pasal.',
      };
    }
  };

  const updateRule = async (payload: RulePayload) => {
    if (!payload.id) return { success: false, message: 'ID pasal tidak valid.' };
    try {
      const res = await adminApi.patch('/api/v1/rules', {
        ...payload,
        tab_key: payload.tab_key || 'community',
      });
      if (res.data?.success) {
        await fetchRules(payload.tab_key || 'community');
        notifyDataChanged('rules');
        return { success: true, message: res.data?.message || 'Pasal berhasil diperbarui.' };
      }
      return { success: false, message: res.data?.message || 'Gagal memperbarui pasal.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Gagal memperbarui pasal.',
      };
    }
  };

  const deleteRule = async (id: number) => {
    try {
      const res = await adminApi.delete(`/api/v1/rules?id=${id}`);
      if (res.data?.success) {
        await fetchRules();
        notifyDataChanged('rules');
        return { success: true, message: res.data?.message || 'Pasal berhasil dihapus.' };
      }
      return { success: false, message: res.data?.message || 'Gagal menghapus pasal.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Gagal menghapus pasal.',
      };
    }
  };

  return {
    rulesList,
    loadingRules,
    fetchRules,
    createRule,
    updateRule,
    deleteRule,
  };
}
