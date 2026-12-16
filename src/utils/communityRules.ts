export interface RuleClauseItem {
  id?: number;
  subtitle: string;
  content: string;
}

export interface RuleChapter {
  title: string;
  items: RuleClauseItem[];
}

export const DEFAULT_COMMUNITY_RULES: RuleChapter[] = [
  {
    title: 'BAB I – KETENTUAN UMUM',
    items: [
      {
        subtitle: 'Pasal 1 – Tujuan Komunitas',
        content:
          '1. Komunitas XFIVE dibentuk sebagai wadah kebersamaan, bermain, dan bersosialisasi antar pemain AyoDance se-Indonesia.\n2. Tujuan utama adalah menciptakan lingkungan bermain yang nyaman, aman, suportif, dan solid.\n3. Komunitas XFIVE juga berperan sebagai wadah gathering (gath) berskala nasional dan regional.\n4. Semua anggota wajib membaca, memahami, dan mematuhi aturan sebelum beraktivitas di komunitas.',
      },
      {
        subtitle: 'Pasal 2 – Keanggotaan',
        content:
          '1. Anggota adalah setiap pemain AyoDance yang resmi terverifikasi bergabung dengan XFIVE.\n2. Anggota wajib menjaga nama baik komunitas serta berpartisipasi aktif dalam kegiatan.\n3. Khusus anggota divisi club, dilarang berpindah club tanpa izin tertulis dari pengurus.\n4. Batas maksimal nickname community adalah 3 (X5 | Luar | Luar).',
      },
    ],
  },
  {
    title: 'BAB II – IDENTITAS KOMUNITAS & NICKNAME',
    items: [
      {
        subtitle: 'Pasal 3 – Nama & Format Nick',
        content:
          '1. Nama resmi komunitas adalah XFIVE (X5).\n2. Anggota dianjurkan menggunakan title/nickname dengan identitas nickX5 sesuai ketentuan.\n3. Dilarang melepas identitas "X5" tanpa persetujuan Leader / Dewan Staff.',
      },
      {
        subtitle: 'Pasal 3A – Kewajiban Nickname di Semua Akun',
        content:
          '1. Setiap anggota WAJIB menggunakan nickname/identitas XFIVE pada:\n   • Akun utama (yang sering dipakai)\n   ATAU\n   • Akun second (yang sering dipakai)\n\n2. Apabila akun utama sedang GB/TOUR/EVENT, anggota WAJIB menginformasikan ke Staff terkait.\n\n3. SANKSI PELANGGARAN:\n   1) Peringatan Ringan 1x\n   2) Blacklist member selama 6 bulan (tidak dapat bergabung kembali selama masa sanksi berjalan).',
      },
    ],
  },
  {
    title: 'BAB III – TATA TERTIB & ETIKA',
    items: [
      {
        subtitle: 'Pasal 4 – Etika, Adab & Perilaku',
        content:
          '1. Anggota wajib menjunjung tinggi etika, adab, dan sopan santun dalam berkomunikasi.\n2. Dilarang keras melakukan diskriminasi atau berdiskusi mengenai SARA maupun politik.\n3. Dilarang menggunakan bahasa kasar, menghina, atau memprovokasi sesama anggota di grup komunitas.\n4. Dilarang membawa masalah personal ke ruang publik komunitas.\n5. Wajib menyapa sesama anggota dengan sapaan khas “X5!”.',
      },
      {
        subtitle: 'Pasal 5A – Kerahasiaan Informasi Internal Komunitas',
        content:
          '1. Setiap anggota dilarang menyebarkan informasi internal XFIVE ke forum, grup, atau komunitas lain tanpa persetujuan pengurus.\n2. Informasi internal yang dimaksud meliputi daftar peserta Meetup, data kehadiran, daftar konsumsi atau makanan per anggota, data pribadi, serta informasi kegiatan internal lainnya.\n3. Anggota wajib menjaga dan menghormati informasi yang dibagikan untuk kepentingan internal komunitas.\n4. Pengecualian berlaku apabila informasi tersebut memang ditujukan untuk publikasi atau telah mendapatkan persetujuan pengurus.',
      },
      {
        subtitle: 'Pasal 5B – Larangan Provokasi Antar Komunitas',
        content:
          '1. Anggota dilarang melakukan tindakan yang bertujuan memancing, memperkeruh, atau menciptakan konflik antara XFIVE dengan komunitas lain.\n2. Dilarang menggunakan informasi, agenda kegiatan, atau aktivitas internal XFIVE sebagai bahan provokasi maupun candaan yang berpotensi merugikan komunitas.\n3. Dilarang dengan sengaja mengatur, mengarahkan, atau mengupayakan benturan kegiatan Meetup dengan komunitas lain apabila bertujuan memancing perselisihan atau konflik.\n4. Setiap permasalahan dengan komunitas lain wajib disampaikan kepada pengurus XFIVE dan tidak diselesaikan melalui tindakan provokatif secara pribadi.\n5. Anggota yang mengetahui adanya tindakan provokasi wajib melaporkannya kepada pengurus untuk ditindaklanjuti.',
      },
      {
        subtitle: 'Pasal 6 – Kewajiban Gathering & Meetup Regional',
        content:
          '1. Setiap anggota yang berdomisili di Jakarta, Tangerang, Bekasi, dan Bogor-Depok WAJIB menghadiri acara Meetup/Gathering di wilayah domisili masing-masing.\n2. Setiap kehadiran dihitung sebagai 1 poin kehadiran. Periode evaluasi dilakukan berkala 1 tahun.\n3. Ketidakhadiran tanpa konfirmasi di wilayah domisili sendiri akan mengurangi 1 poin (-1).\n4. Akumulasi -2 poin berakibat pada pemberian 1x Teguran Resmi oleh Vice Leader.',
      },
      {
        subtitle: 'Pasal 7 – Fair Play & Anti-Cheat',
        content:
          '1. DILARANG KERAS menggunakan program ilegal/cheat dalam bentuk apa pun (Taskey, ACV, Auto, dsb).\n2. Setiap anggota diwajibkan menjunjung tinggi kejujuran dan sportivitas.\n3. Pelanggaran terhadap aturan ini dikenakan sanksi mutlak berupa Blacklist Permanen.',
      },
    ],
  },
  {
    title: 'BAB IV – SANKSI & KETENTUAN PENUTUP',
    items: [
      {
        subtitle: 'Pasal 8 – Penanganan Pelanggaran',
        content:
          '1. Teguran lisan/tertulis untuk pelanggaran ringan.\n2. Surat Peringatan (SP) resmi maksimal 3 kali.\n3. Skorsing / Non-aktif sementara (1 minggu hingga 1 bulan).\n4. Blacklist Permanen untuk pelanggaran berat (cheat, penipuan, pencemaran nama baik komunitas).',
      },
    ],
  },
];

export function splitPasalHeader(subtitle: string): { badge: string; title: string } {
  const parts = String(subtitle || '').split(/\s*[–—-]\s*/);
  if (parts.length >= 2 && /^pasal\b/i.test(parts[0].trim())) {
    return {
      badge: parts[0].trim().toUpperCase(),
      title: parts.slice(1).join(' – ').trim(),
    };
  }
  return { badge: 'PASAL', title: subtitle };
}

export function isSanctionPasal(item: RuleClauseItem): boolean {
  const text = `${item.subtitle} ${item.content}`.toLowerCase();
  return text.includes('sanksi') || text.includes('blacklist') || text.includes('dilarang keras');
}

export function parseRulePoints(content: string): Array<{ num: string; text: string }> {
  const lines = String(content || '').split('\n');
  const points: Array<{ num: string; text: string }> = [];
  let current: { num: string; text: string } | null = null;

  for (const rawLine of lines) {
    const topMatch = rawLine.match(/^(\d+)\.\s+(.*)$/);
    if (topMatch) {
      if (current) points.push(current);
      current = { num: topMatch[1], text: topMatch[2].trim() };
    } else if (current) {
      current.text = current.text ? `${current.text}\n${rawLine}` : rawLine;
    } else if (rawLine.trim()) {
      points.push({ num: '', text: rawLine.trim() });
    }
  }
  if (current) points.push(current);
  return points;
}
