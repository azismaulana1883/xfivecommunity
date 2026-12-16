import { ref } from 'vue';
import { adminApi } from '@/utils/admin/adminApi';
import { normalizeTesterToCode } from '@/data/testers';
import { notifyDataChanged } from '@/composables/useDataSync';

export interface Member {
  id: number;
  member_code: string;
  unique_code_edit: string;
  name: string;
  nickname: string;
  slug: string;
  title: string;
  category: string;
  domisili: string;
  provinsi?: string;
  kabupaten_kota?: string;
  kecamatan?: string;
  kelurahan_desa?: string;
  dob: string;
  email?: string;
  whatsapp?: string;
  gender: string;
  avatar: string;
  bgImage?: string;
  face_image_path?: string;
  tester?: string;
  verified: boolean;
  can_edit_full?: boolean;
  is_blacklisted?: boolean;
  description?: string;
  quote?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
  certificates?: string[];
  created_at?: string;
}

export interface AdminUpdateMemberPayload {
  name?: string;
  nickname?: string;
  title?: string;
  category?: string;
  tester?: string;
  domisili?: string;
  provinsi?: string;
  kabupaten_kota?: string;
  kecamatan?: string;
  kelurahan_desa?: string;
  dob?: string;
  email?: string;
  whatsapp?: string;
  gender?: string;
  avatar?: string;
  bgImage?: string;
  face_image_path?: string;
  description?: string;
  quote?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
  verified?: boolean;
  can_edit_full?: boolean;
  send_card_email?: boolean;
}

export interface AdminCreateMemberPayload extends AdminUpdateMemberPayload {
  member_code?: string;
  unique_code_edit?: string;
  face_image_path?: string;
}

export interface HistoricalRecord {
  id: number;
  member_code: string;
  old_nickname: string;
  new_nickname: string;
  created_at: string;
}

export function useAdminMembers() {
  const members = ref<Member[]>([]);
  const loadingMembers = ref(false);

  const fetchMembers = async () => {
    loadingMembers.value = true;
    try {
      const res = await adminApi.get('/api/v1/members?limit=1000&include_blacklist=1');
      if (res.data?.success && Array.isArray(res.data.data)) {
        members.value = res.data.data;
      }
    } catch (err) {
      console.error('Error loading members:', err);
    } finally {
      loadingMembers.value = false;
    }
  };

  const deleteMember = async (memberCode: string) => {
    try {
      const res = await adminApi.delete(`/api/v1/members?member_code=${encodeURIComponent(memberCode)}`);
      if (res.data?.success) {
        await fetchMembers();
        notifyDataChanged('members');
        return { success: true, message: res.data?.message };
      }
      return { success: false, message: res.data?.message || 'Gagal menghapus member.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Terjadi kesalahan saat menghapus member.'
      };
    }
  };

  const toggleEditPermission = async (m: Member) => {
    if (!m.member_code) return { success: false, message: 'Kode member tidak valid.' };
    const nextState = !m.can_edit_full;
    try {
      const res = await adminApi.patch('/api/v1/members', {
        member_code: m.member_code,
        can_edit_full: nextState,
      });
      if (res.data?.success) {
        m.can_edit_full = nextState;
        notifyDataChanged('members');
        return {
          success: true,
          message:
            res.data?.message ||
            (nextState
              ? `Izin Full Edit untuk ${m.nickname} AKTIF.`
              : `Izin Full Edit untuk ${m.nickname} DINONAKTIFKAN (Nick Only).`),
        };
      }
      return { success: false, message: res.data?.message || 'Gagal memperbarui izin edit.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Gagal memperbarui izin edit member.'
      };
    }
  };

  const createMember = async (payload: AdminCreateMemberPayload) => {
    try {
      const res = await adminApi.post('/api/v1/admin/members', payload);
      if (res.data?.success) {
        await fetchMembers();
        notifyDataChanged('members');
        return { success: true, message: res.data?.message, data: res.data?.data as Member | undefined };
      }
      return { success: false, message: res.data?.message || 'Gagal menambahkan data member.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Terjadi kesalahan saat menambahkan data member.'
      };
    }
  };

  const updateMember = async (memberId: number, payload: AdminUpdateMemberPayload) => {
    try {
      const res = await adminApi.patch(`/api/v1/admin/members/${memberId}`, payload);
      if (res.data?.success) {
        await fetchMembers();
        notifyDataChanged('members');
        return { success: true, message: res.data?.message, data: res.data?.data as Member | undefined };
      }
      return { success: false, message: res.data?.message || 'Gagal memperbarui data member.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Terjadi kesalahan saat memperbarui data member.'
      };
    }
  };

  const sendMemberCardEmail = async (memberId: number, emailOverride?: string) => {
    try {
      const res = await adminApi.post(`/api/v1/admin/members/${memberId}/send-card-email`, {
        ...(emailOverride ? { email: emailOverride, saveEmail: true } : {}),
      });
      if (res.data?.success) {
        if (emailOverride) {
          const target = members.value.find((item) => item.id === memberId);
          if (target && !target.email) {
            target.email = res.data?.to || emailOverride;
          }
        }
        return {
          success: true,
          to: res.data?.to as string | undefined,
          message: res.data?.message || 'Kartu E-KTP Digital berhasil dikirim ke email member.',
        };
      }
      return { success: false, message: res.data?.message || 'Gagal mengirim kartu E-KTP ke email.' };
    } catch (err: any) {
      return {
        success: false,
        message: err.response?.data?.message || 'Terjadi kesalahan saat mengirim email kartu member.',
      };
    }
  };

  const fetchHistory = async (memberCode?: string): Promise<HistoricalRecord[]> => {
    try {
      const url = memberCode
        ? `/api/v1/historical?member_code=${encodeURIComponent(memberCode)}`
        : '/api/v1/historical';
      const res = await adminApi.get(url);
      if (res.data?.success && Array.isArray(res.data.data)) {
        return res.data.data;
      }
    } catch (err) {
      console.error('Gagal memuat historical data:', err);
    }
    return [];
  };

  const canCreateMember = (user?: { role?: string } | null): boolean => {
    if (!user || !user.role) return false;
    const role = (user.role || '').toLowerCase();
    return ['superadmin', 'owner', 'admin', 'leader', 'vice_leader', 'staff_tester'].includes(role);
  };

  const canManageMember = (m: Member, user?: { role?: string; tester_name?: string | null } | null): boolean => {
    if (!m || !user || !user.role) return false;
    const role = (user.role || '').toLowerCase();
    if (role === 'superadmin' || role === 'owner' || role === 'admin') return true;
    if (role === 'leader' || role === 'vice_leader') {
      return (m.category || '').toLowerCase() !== 'owner' && (m.title || '').toLowerCase() !== 'owner';
    }
    if (role === 'staff_tester') {
      const isNormalMember = (m.category || 'member').toLowerCase() === 'member';
      if (!isNormalMember) return false;
      if (!user.tester_name || !m.tester) return false;
      const memberTesterCode = normalizeTesterToCode(m.tester);
      const myTesterCode = normalizeTesterToCode(user.tester_name);
      return Boolean(
        (memberTesterCode && myTesterCode && memberTesterCode.toUpperCase() === myTesterCode.toUpperCase()) ||
        m.tester.toLowerCase() === user.tester_name.toLowerCase()
      );
    }
    return false;
  };

  const canImportSyncMembers = (user?: { role?: string } | null): boolean => {
    if (!user || !user.role) return false;
    const role = (user.role || '').toLowerCase().trim();
    return role === 'superadmin';
  };

  const canUseSuperadminMemberTools = (user?: { role?: string } | null): boolean => {
    if (!user || !user.role) return false;
    return (user.role || '').toLowerCase().trim() === 'superadmin';
  };

  return {
    members,
    loadingMembers,
    fetchMembers,
    deleteMember,
    toggleEditPermission,
    createMember,
    updateMember,
    sendMemberCardEmail,
    fetchHistory,
    canCreateMember,
    canManageMember,
    canImportSyncMembers,
    canUseSuperadminMemberTools
  };
}
