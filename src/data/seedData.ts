import {
  AdultEvaluatorRole,
  AppState,
  Aspect,
  EvaluatorWeightMap,
  EvaluatorRole,
  RatingLevel,
  RatingScaleItem,
  Student,
  StudentAssessmentRecord,
  StudentMood,
  TrimesterPeriod,
  UserAccount,
  ProgressAssessmentItem,
  PaiProgressItem,
  PaiProgressPackage,
} from '../types/slc';
import { assetUrl } from '../utils/assetUrl';

export const STUDENT_MOOD_OPTIONS: {
  id: StudentMood;
  label: string;
  description: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}[] = [
  {
    id: 'senang',
    label: 'Senang & Ceria',
    description: 'Siap bercerita tentang pengalamanku!',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-300',
    textClass: 'text-amber-900',
  },
  {
    id: 'semangat',
    label: 'Sangat Bersemangat',
    description: 'Aku ingin menunjukkan karya terbaikku.',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-300',
    textClass: 'text-emerald-900',
  },
  {
    id: 'bangga',
    label: 'Bangga dengan Prosesku',
    description: 'Aku sudah berusaha keras triwulan ini.',
    bgClass: 'bg-sky-50',
    borderClass: 'border-sky-300',
    textClass: 'text-sky-900',
  },
  {
    id: 'tenang',
    label: 'Tenang & Percaya Diri',
    description: 'Siap berdiskusi santai bersama Ayah & Ibu.',
    bgClass: 'bg-teal-50',
    borderClass: 'border-teal-300',
    textClass: 'text-teal-900',
  },
  {
    id: 'gugup',
    label: 'Sedikit Gugup, Tapi Siap',
    description: 'Masih latihan berani tampil, mohon doanya ya!',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-300',
    textClass: 'text-orange-900',
  },
];

export const SD_SUBJECT_SUGGESTIONS: string[] = [
  'Matematika',
  'Bahasa Indonesia',
  'IPAS (Sains & Sosial)',
  'Bahasa Inggris',
  'Pendidikan Agama Islam',
  "Al-Qur'an / Mengaji",
  'PJOK',
  'Seni Budaya & Prakarya',
  'Pendidikan Pancasila',
];

export const ADULT_EVALUATORS: {
  role: AdultEvaluatorRole;
  label: string;
  shortLabel: string;
}[] = [
  { role: 'guru_kelas', label: 'Guru Kelas', shortLabel: 'G. Kelas' },
  { role: 'guru_pai', label: 'Guru PAI', shortLabel: 'G. PAI' },
  { role: 'guru_mengaji', label: 'Guru Mengaji', shortLabel: 'G. Ngaji' },
  { role: 'guru_pjok', label: 'Guru PJOK', shortLabel: 'G. PJOK' },
  { role: 'guru_bk', label: 'Guru BK', shortLabel: 'G. BK' },
  { role: 'orang_tua', label: 'Orang Tua', shortLabel: 'Ortu' },
];

export const SCORING_EVALUATORS: {
  role: EvaluatorRole;
  label: string;
  shortLabel: string;
}[] = [
  ...ADULT_EVALUATORS,
  { role: 'siswa', label: 'Murid', shortLabel: 'Murid' },
];

export const RATING_SCALE: RatingScaleItem[] = [
  {
    level: 'Exceptional',
    score: 5,
    shortLabel: 'EXC',
    predicate: 'Melampaui Harapan',
    description:
      'Menunjukkan penguasaan dan inisiatif mandiri secara konsisten melampaui target perkembangan usia SD serta menjadi teladan bagi teman sebaya.',
    surfaceClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
  },
  {
    level: 'A',
    score: 4,
    shortLabel: 'A',
    predicate: 'Sangat Baik',
    description:
      'Mampu memenuhi indikator keberhasilan secara konsisten dan mandiri dalam berbagai situasi belajar maupun kegiatan harian sekolah.',
    surfaceClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
  },
  {
    level: 'B',
    score: 3,
    shortLabel: 'B',
    predicate: 'Berkembang Sesuai Harapan',
    description:
      'Menunjukkan capaian yang baik sesuai tahap perkembangan, sesekali masih membutuhkan arahan ringan dari guru atau pendamping.',
    surfaceClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
  },
  {
    level: 'C',
    score: 2,
    shortLabel: 'C',
    predicate: 'Mulai Berkembang',
    description:
      'Memahami dasar indikator namun masih memerlukan bimbingan terstruktur, pengulangan, dan pendampingan berkala.',
    surfaceClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200',
  },
  {
    level: 'Defisit',
    score: 1,
    shortLabel: 'DEF',
    predicate: 'Perlu Pendampingan Khusus',
    description:
      'Belum menunjukkan indikator secara konsisten dan membutuhkan program intervensi, pendekatan personal BK, atau kolaborasi intensif orang tua.',
    surfaceClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
  },
];

export const RATING_SCORE_MAP: Record<RatingLevel, number> = {
  Exceptional: 5,
  A: 4,
  B: 3,
  C: 2,
  Defisit: 1,
};

export const MASTER_ASPECTS: Aspect[] = [
  {
    id: 'kognitif',
    order: 1,
    name: 'KOGNITIF',
    childFriendlyName: 'Berpikir & Belajar Hebat',
    description:
      'Kemampuan fokus, memahami instruksi, daya ingat, pemecahan masalah, berpikir kritis, dan kreativitas siswa dalam pembelajaran.',
    defaultWeight: 15,
    ownerRoles: ['guru_kelas', 'guru_bk'],
    indicators: [
      {
        code: 'RP',
        name: 'Rentang Perhatian',
        aspectId: 'kognitif',
        description: 'Kemampuan mempertahankan fokus dan konsentrasi selama aktivitas belajar berlangsung.',
      },
      {
        code: 'PI',
        name: 'Pemahaman Instruksi',
        aspectId: 'kognitif',
        description: 'Ketepatan menangkap dan menjalankan arahan lisan maupun tertulis secara berurutan.',
      },
      {
        code: 'RM',
        name: 'Rentang Memori',
        aspectId: 'kognitif',
        description: 'Kemampuan mengingat konsep, fakta, dan langkah kerja yang telah dipelajari.',
      },
      {
        code: 'PM',
        name: 'Pemecahan Masalah',
        aspectId: 'kognitif',
        description: 'Keterampilan mencari solusi logis saat menghadapi tantangan tugas atau proyek.',
      },
      {
        code: 'KR',
        name: 'Berpikir Kritis',
        aspectId: 'kognitif',
        description: 'Kebiasaan bertanya mengapa/bagaimana, membandingkan informasi, dan menarik kesimpulan.',
      },
      {
        code: 'KI',
        name: 'Kreativitas/Inovasi',
        aspectId: 'kognitif',
        description: 'Keberanian menghasilkan ide orisinal, karya baru, atau cara alternatif dalam berkarya.',
      },
    ],
  },
  {
    id: 'afektif',
    order: 2,
    name: 'AFEKTIF',
    childFriendlyName: 'Hati yang Hangat & Tangguh',
    description:
      'Kematangan emosi, empati, pengelolaan suasana hati, dorongan belajar, kesabaran, dan daya lenting menghadapi kesulitan.',
    defaultWeight: 12,
    ownerRoles: ['guru_kelas', 'guru_bk', 'guru_pai'],
    indicators: [
      {
        code: 'EM',
        name: 'Empati',
        aspectId: 'afektif',
        description: 'Kepekaan memahami perasaan teman dan merespons dengan sikap peduli.',
      },
      {
        code: 'SH',
        name: 'Suasana Hati',
        aspectId: 'afektif',
        description: 'Kestabilan emosi dan kemampuan mengekspresikan perasaan secara sehat dan positif.',
      },
      {
        code: 'MO',
        name: 'Motivasi',
        aspectId: 'afektif',
        description: 'Antusiasme internal dan kemauan mencoba dalam kegiatan kelas maupun tugas mandiri.',
      },
      {
        code: 'KS',
        name: 'Kesabaran',
        aspectId: 'afektif',
        description: 'Kemampuan menunggu giliran, menahan dorongan sesaat, dan menuntaskan proses.',
      },
      {
        code: 'KT',
        name: 'Ketangguhan',
        aspectId: 'afektif',
        description: 'Sikap pantang menyerah saat menemui kegagalan atau soal yang menantang.',
      },
    ],
  },
  {
    id: 'psikomotor',
    order: 3,
    name: 'PSIKOMOTOR',
    childFriendlyName: 'Gerak Terampil & Sehat',
    description:
      'Koordinasi gerak tubuh kasar dan halus, regulasi perilaku motorik, serta keluwesan keterampilan fisik.',
    defaultWeight: 10,
    ownerRoles: ['guru_pjok', 'guru_kelas', 'guru_bk'],
    indicators: [
      {
        code: 'MK',
        name: 'Motorik Kasar',
        aspectId: 'psikomotor',
        description: 'Keseimbangan, kelincahan, koordinasi lari, lompat, dan aktivitas olahraga dasar.',
      },
      {
        code: 'MH',
        name: 'Motorik Halus',
        aspectId: 'psikomotor',
        description: 'Kerapian menulis, menggunting, melipat, dan ketelitian koordinasi jari-mata.',
      },
      {
        code: 'PM_RE',
        name: 'Perilaku Repetitif',
        aspectId: 'psikomotor',
        description: 'Kemampuan meregulasi gerakan berulang yang tidak relevan sehingga tetap kondusif saat belajar.',
      },
      {
        code: 'KK',
        name: 'Keterampilan/Keluwesan',
        aspectId: 'psikomotor',
        description: 'Keluwesan gerak terarah dalam permainan tim, praktik seni, maupun aktivitas fisik.',
      },
    ],
  },
  {
    id: 'sosial',
    order: 4,
    name: 'SOSIAL',
    childFriendlyName: 'Sahabat & Pemimpin Baik',
    description:
      'Sikap terhadap otoritas/guru, kepemimpinan positif, sikap menolong tanpa pamrih, dan komunikasi efektif.',
    defaultWeight: 12,
    ownerRoles: ['guru_kelas', 'guru_bk', 'guru_pjok'],
    indicators: [
      {
        code: 'OT',
        name: 'Otoritas',
        aspectId: 'sosial',
        description: 'Sikap hormat kepada guru, kesadaran aturan kelas, dan kepatuhan pada kesepakatan bersama.',
      },
      {
        code: 'LD',
        name: 'Kepemimpinan',
        aspectId: 'sosial',
        description: 'Inisiatif menggerakkan kelompok kecil, membagi peran, dan memberi contoh baik.',
      },
      {
        code: 'AT',
        name: 'Altruisme',
        aspectId: 'sosial',
        description: 'Ketulusan membantu teman yang kesulitan tanpa mengharapkan imbalan.',
      },
      {
        code: 'KO',
        name: 'Komunikasi',
        aspectId: 'sosial',
        description: 'Kejelasan menyampaikan gagasan, mendengarkan lawan bicara, dan berdiskusi santun.',
      },
    ],
  },
  {
    id: 'islamic_literacy',
    order: 5,
    name: 'ISLAMIC LITERACY',
    childFriendlyName: 'Cinta Qur’an & Akhlak Mulia',
    description:
      'Kecintaan berinteraksi dengan Al-Qur’an, pembiasaan akhlak terpuji, dan semangat menjalankan ibadah harian.',
    defaultWeight: 15,
    ownerRoles: ['guru_pai', 'guru_mengaji'],
    indicators: [
      {
        code: 'AQ',
        name: "Kecintaan Al-Qur'an",
        aspectId: 'islamic_literacy',
        description: 'Antusiasme membaca, menyimak, dan menjaga adab terhadap mushaf serta hafalan Al-Qur’an.',
      },
      {
        code: 'AK',
        name: 'Akhlak Terpuji',
        aspectId: 'islamic_literacy',
        description: 'Pembiasaan jujur, santun bertutur kata, amanah, dan hormat kepada orang tua serta guru.',
      },
      {
        code: 'IB',
        name: 'Semangat Beribadah',
        aspectId: 'islamic_literacy',
        description: 'Kesadaran melaksanakan shalat, doa harian, dan praktik ibadah dengan tertib dan khusyuk.',
      },
    ],
  },
  {
    id: 'bilingual',
    order: 6,
    name: 'BILINGUAL',
    childFriendlyName: 'Berani Berbahasa Dunia',
    description:
      'Kepercayaan diri berkomunikasi menggunakan bahasa kedua dan semangat memperkaya kosakata bilingual.',
    defaultWeight: 10,
    ownerRoles: ['guru_kelas'],
    indicators: [
      {
        code: 'KD',
        name: 'Kepercayaan Diri',
        aspectId: 'bilingual',
        description: 'Keberanian berbicara dan mempresentasikan ide sederhana dalam bahasa Inggris/Indonesia.',
      },
      {
        code: 'SB',
        name: 'Semangat Belajar',
        aspectId: 'bilingual',
        description: 'Ketekunan mencoba kosakata baru, membaca buku bilingual, dan menyimak percakapan.',
      },
    ],
  },
  {
    id: 'talents',
    order: 7,
    name: 'TALENTS',
    childFriendlyName: 'Bakat & Minat Unikku',
    description:
      'Pengenalan keunikan potensi diri serta pengembangan ketertarikan/hobi yang konstruktif.',
    defaultWeight: 8,
    ownerRoles: ['guru_kelas', 'guru_bk'],
    indicators: [
      {
        code: 'UQ',
        name: 'Keunikan',
        aspectId: 'talents',
        description: 'Kesadaran akan kekuatan khas diri dan cara siswa mengekspresikan potensinya.',
      },
      {
        code: 'IN',
        name: 'Ketertarikan/Hobi',
        aspectId: 'talents',
        description: 'Konsistensi menekuni minat khusus di bidang sains, seni, literasi, maupun olahraga.',
      },
    ],
  },
  {
    id: 'experience',
    order: 8,
    name: 'EXPERIENCE',
    childFriendlyName: 'Penjelajah & Reflektif',
    description:
      'Keaktifan mengeksplorasi hal baru, kejelian mengamati lingkungan, dan kemampuan merefleksikan pengalaman.',
    defaultWeight: 9,
    ownerRoles: ['guru_kelas', 'guru_pjok', 'guru_bk'],
    indicators: [
      {
        code: 'EX',
        name: 'Eksplorasi',
        aspectId: 'experience',
        description: 'Rasa ingin tahu tinggi untuk mencoba pengalaman belajar kontekstual di dalam dan luar kelas.',
      },
      {
        code: 'OB',
        name: 'Observatif',
        aspectId: 'experience',
        description: 'Ketelitian mengamati detail fenomena, objek, maupun peristiwa di sekitar.',
      },
      {
        code: 'EX_RE',
        name: 'Refleksi',
        aspectId: 'experience',
        description: 'Kemampuan menceritakan kembali pelajaran yang dipetik dan rencana perbaikan diri.',
      },
    ],
  },
  {
    id: 'inklusivitas',
    order: 9,
    name: 'INKLUSIVITAS',
    childFriendlyName: 'Bersama dalam Keberagaman',
    description:
      'Solidaritas tanpa membeda-bedakan, sikap adil dalam berteman, dan penghormatan terhadap keragaman.',
    defaultWeight: 9,
    ownerRoles: ['guru_kelas', 'guru_bk', 'guru_pai', 'guru_pjok'],
    indicators: [
      {
        code: 'SO',
        name: 'Solidaritas',
        aspectId: 'inklusivitas',
        description: 'Kesediaan merangkul semua teman dalam kelompok belajar maupun bermain tanpa mengucilkan.',
      },
      {
        code: 'FA',
        name: 'Keadilan',
        aspectId: 'inklusivitas',
        description: 'Sikap objektif, sportif, dan berbagi hak serta tanggung jawab secara adil.',
      },
      {
        code: 'PH',
        name: 'Penghormatan',
        aspectId: 'inklusivitas',
        description: 'Menghargai perbedaan latar belakang, kemampuan, dan pendapat orang lain.',
      },
    ],
  },
];

export const PARENT_FRIENDLY_PROMPTS: Record<
  string,
  { title: string; question: string }
> = {
  RP: {
    title: 'Fokus Saat Belajar di Rumah',
    question: 'Apakah ananda dapat menjaga fokus ketika membaca buku atau mengerjakan tugas di rumah tanpa mudah teralihkan?',
  },
  PI: {
    title: 'Mengikuti Arahan Orang Tua',
    question: 'Apakah ananda mampu memahami dan menjalankan 2–3 langkah arahan harian di rumah dengan tepat?',
  },
  RM: {
    title: 'Daya Ingat Kebiasaan & Pelajaran',
    question: 'Seberapa baik ananda mengingat jadwal rutin, pesan, atau materi cerita yang pernah dibahas bersama?',
  },
  PM: {
    title: 'Mencari Solusi Mandiri',
    question: 'Saat menghadapi kendala kecil di rumah (misalnya mainan rusak atau tugas sulit), apakah ananda berusaha mencari solusi dulu?',
  },
  KR: {
    title: 'Rasa Ingin Tahu & Bertanya Kritis',
    question: 'Apakah ananda sering mengajukan pertanyaan "mengapa" dan "bagaimana" terhadap hal-hal yang ditemuinya?',
  },
  KI: {
    title: 'Ide Kreatif & Karya Baru',
    question: 'Apakah ananda suka membuat karya, gambar, cerita, atau cara-cara kreatif saat waktu luang di rumah?',
  },
  EM: {
    title: 'Kepedulian pada Anggota Keluarga',
    question: 'Apakah ananda peka saat adik, kakak, atau orang tua sedang lelah atau membutuhkan bantuan?',
  },
  SH: {
    title: 'Pengelolaan Emosi & Suasana Hati',
    question: 'Bagaimana kestabilan suasana hati ananda serta caranya menyampaikan rasa kesal atau senang secara santun?',
  },
  MO: {
    title: 'Semangat Belajar & Mencoba Hal Baru',
    question: 'Apakah ananda menunjukkan antusiasme dari dalam dirinya untuk belajar atau menyelesaikan tanggung jawab?',
  },
  KS: {
    title: 'Kesabaran & Menunggu Giliran',
    question: 'Apakah ananda mampu bersabar saat menunggu giliran atau saat keinginannya belum dapat dipenuhi seketika?',
  },
  KT: {
    title: 'Tidak Mudah Menyerah (Tangguh)',
    question: 'Ketika gagal atau melakukan kesalahan, apakah ananda mau bangkit dan mencoba memperbaikinya kembali?',
  },
  MK: {
    title: 'Aktivitas Fisik & Gerak Aktif',
    question: 'Apakah ananda lincah, bersemangat berolahraga, dan memiliki keseimbangan tubuh yang baik saat bermain aktif?',
  },
  MH: {
    title: 'Kerapian Tangan & Kemandirian Fisik',
    question: 'Bagaimana kerapian tulisan, keterampilan melipat baju, mengikat tali, atau aktivitas jari tangan ananda di rumah?',
  },
  PM_RE: {
    title: 'Ketenangan Gerak Saat Duduk Belajar',
    question: 'Apakah ananda dapat menjaga gerakan tubuhnya tetap tenang dan terkendali saat sedang makan, berdoa, atau belajar?',
  },
  KK: {
    title: 'Keluwesan Keterampilan Praktis',
    question: 'Apakah ananda luwes dalam aktivitas fisik terarah seperti bersepeda, berenang, atau membantu pekerjaan rumah ringan?',
  },
  OT: {
    title: 'Menghormati Orang Tua & Aturan Rumah',
    question: 'Bagaimana kepatuhan dan sikap hormat ananda terhadap kesepakatan aturan keluarga yang telah dibuat bersama?',
  },
  LD: {
    title: 'Inisiatif Memimpin & Memberi Contoh',
    question: 'Apakah ananda berani mengambil peran memimpin doa, merapikan jadwal, atau menjadi contoh baik bagi saudara/teman?',
  },
  AT: {
    title: 'Suka Menolong Tanpa Pamrih',
    question: 'Apakah ananda ringan tangan membantu pekerjaan rumah atau menolong teman tanpa diminta imbalan?',
  },
  KO: {
    title: 'Komunikasi Santun & Terbuka',
    question: 'Apakah ananda mau menceritakan pengalamannya di sekolah dengan jelas dan mendengarkan saat orang tua berbicara?',
  },
  AQ: {
    title: 'Kedekatan dengan Al-Qur’an di Rumah',
    question: 'Bagaimana semangat ananda saat murajaah, mengaji harian, dan menjaga adab terhadap mushaf di rumah?',
  },
  AK: {
    title: 'Pembiasaan Akhlak Terpuji',
    question: 'Apakah ananda membiasakan berkata jujur, mengucap salam, meminta izin, dan bertutur kata lembut di rumah?',
  },
  IB: {
    title: 'Kebiasaan Shalat & Doa Harian',
    question: 'Bagaimana kesadaran ananda menjalankan shalat 5 waktu, wudhu, dan membaca doa sehari-hari di rumah?',
  },
  KD: {
    title: 'Keberanian Berbicara Dua Bahasa',
    question: 'Apakah ananda percaya diri menggunakan kosakata Bahasa Inggris atau Bahasa Indonesia baku saat bercerita di rumah?',
  },
  SB: {
    title: 'Minat Membaca & Kosakata Bilingual',
    question: 'Apakah ananda senang menonton tayangan edukatif atau membaca buku cerita berbahasa Inggris/Indonesia?',
  },
  UQ: {
    title: 'Mengenali Potensi Khas Diri',
    question: 'Apakah ananda mulai memahami kelebihan unik yang dimilikinya dan merasa bangga dengan hal tersebut?',
  },
  IN: {
    title: 'Ketekunan Mengembangkan Hobi',
    question: 'Apakah ananda tekun melatih minat atau hobi positifnya secara konsisten di akhir pekan atau waktu luang?',
  },
  EX: {
    title: 'Semangat Menjelajah Pengalaman Baru',
    question: 'Apakah ananda antusias saat diajak mengamati alam, mengunjungi tempat edukatif, atau mencoba eksperimen sederhana?',
  },
  OB: {
    title: 'Kepekaan Mengamati Lingkungan',
    question: 'Apakah ananda teliti memperhatikan detail kecil di sekitarnya saat berkegiatan bersama keluarga?',
  },
  EX_RE: {
    title: 'Menceritakan Pelajaran yang Dipetik',
    question: 'Setelah mengalami suatu peristiwa, apakah ananda mampu merefleksikan apa yang sudah baik dan apa yang perlu diperbaiki?',
  },
  SO: {
    title: 'Berteman Tanpa Memilih-Milih',
    question: 'Apakah ananda bersikap ramah dan mau berteman dengan siapa saja di lingkungan rumah maupun sekolah?',
  },
  FA: {
    title: 'Sikap Adil & Sportif',
    question: 'Saat bermain bersama saudara atau teman, apakah ananda mau berbagi mainan dan menerima aturan main secara adil?',
  },
  PH: {
    title: 'Menghargai Perbedaan Pendapat & Latar Belakang',
    question: 'Apakah ananda mampu menghormati perbedaan kebiasaan, pendapat, maupun kemampuan teman di sekitarnya?',
  },
};

export const STUDENT_ASPECT_REFLECTIONS: Record<
  string,
  {
    title: string;
    question: string;
    cardBg: string;
    cardBorder: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  kognitif: {
    title: '1. Berpikir & Belajar Hebat',
    question: 'Seberapa fokus dan bersemangat aku memahami pelajaran serta mencari solusi saat belajar?',
    cardBg: 'bg-sky-50/70',
    cardBorder: 'border-sky-200',
    badgeBg: 'bg-sky-600',
    badgeText: 'text-white',
  },
  afektif: {
    title: '2. Hati yang Hangat & Tangguh',
    question: 'Bagaimana caraku menjaga perasaan, bersabar, dan tetap semangat meski tugas terasa sulit?',
    cardBg: 'bg-rose-50/60',
    cardBorder: 'border-rose-200',
    badgeBg: 'bg-rose-600',
    badgeText: 'text-white',
  },
  psikomotor: {
    title: '3. Gerak Terampil & Sehat',
    question: 'Seberapa terampil aku bergerak saat olahraga, berkarya, dan menjaga kerapian tulisan?',
    cardBg: 'bg-emerald-50/60',
    cardBorder: 'border-emerald-200',
    badgeBg: 'bg-emerald-600',
    badgeText: 'text-white',
  },
  sosial: {
    title: '4. Sahabat & Pemimpin Baik',
    question: 'Apakah aku sudah menghormati guru, mendengarkan teman, dan suka menolong di kelas?',
    cardBg: 'bg-amber-50/60',
    cardBorder: 'border-amber-200',
    badgeBg: 'bg-amber-600',
    badgeText: 'text-white',
  },
  islamic_literacy: {
    title: '5. Cinta Qur’an & Akhlak Mulia',
    question: 'Seberapa rajin aku mengaji, menjaga shalat, dan berkata jujur serta santun setiap hari?',
    cardBg: 'bg-teal-50/60',
    cardBorder: 'border-teal-200',
    badgeBg: 'bg-teal-600',
    badgeText: 'text-white',
  },
  bilingual: {
    title: '6. Berani Berbahasa Dunia',
    question: 'Apakah aku berani berbicara dan belajar kosakata baru dalam Bahasa Indonesia & Inggris?',
    cardBg: 'bg-indigo-50/60',
    cardBorder: 'border-indigo-200',
    badgeBg: 'bg-indigo-600',
    badgeText: 'text-white',
  },
  talents: {
    title: '7. Bakat & Minat Unikku',
    question: 'Apakah aku sudah mengenali keunikan diriku dan melatih hobi yang paling aku sukai?',
    cardBg: 'bg-orange-50/60',
    cardBorder: 'border-orange-200',
    badgeBg: 'bg-orange-600',
    badgeText: 'text-white',
  },
  experience: {
    title: '8. Penjelajah & Reflektif',
    question: 'Apakah aku suka mencoba pengalaman baru, mengamati sekitar, dan menceritakan hal yang kupelajari?',
    cardBg: 'bg-cyan-50/60',
    cardBorder: 'border-cyan-200',
    badgeBg: 'bg-cyan-600',
    badgeText: 'text-white',
  },
  inklusivitas: {
    title: '9. Bersama dalam Keberagaman',
    question: 'Apakah aku berteman dengan semua anak secara adil dan menghargai perbedaan teman-temanku?',
    cardBg: 'bg-lime-50/60',
    cardBorder: 'border-lime-200',
    badgeBg: 'bg-lime-700',
    badgeText: 'text-white',
  },
};

export function createDefaultIndicatorWeights(): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const aspect of MASTER_ASPECTS) {
    const count = aspect.indicators.length;
    const base = Math.floor(100 / count);
    const remainder = 100 - base * count;
    aspect.indicators.forEach((ind, idx) => {
      weights[ind.code] = base + (idx < remainder ? 1 : 0);
    });
  }
  return weights;
}

function addDefaultStudentWeight(
  adultWeights: Partial<Record<AdultEvaluatorRole, number>>,
  studentWeight = 10
): EvaluatorWeightMap {
  const adultTotal = ADULT_EVALUATORS.reduce(
    (total, evaluator) => total + (Number(adultWeights[evaluator.role]) || 0),
    0
  );
  const adultTarget = 100 - studentWeight;
  const shares = ADULT_EVALUATORS.map((evaluator) => {
    const raw =
      adultTotal > 0
        ? ((Number(adultWeights[evaluator.role]) || 0) / adultTotal) *
          adultTarget
        : 0;
    return {
      role: evaluator.role,
      weight: Math.floor(raw),
      remainder: raw - Math.floor(raw),
    };
  });
  let remainder =
    adultTarget - shares.reduce((total, share) => total + share.weight, 0);
  shares
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, remainder)
    .forEach((share) => {
      share.weight += 1;
      remainder -= 1;
    });

  return {
    ...Object.fromEntries(shares.map(({ role, weight }) => [role, weight])),
    siswa: studentWeight,
  } as EvaluatorWeightMap;
}

export function createDefaultEvaluatorWeights(): Record<string, EvaluatorWeightMap> {
  const adultWeightsByIndicator: Record<
    string,
    Partial<Record<AdultEvaluatorRole, number>>
  > = {
    RP: { guru_kelas: 60, guru_pai: 0, guru_mengaji: 10, guru_pjok: 0, guru_bk: 15, orang_tua: 15 },
    PI: { guru_kelas: 65, guru_pai: 0, guru_mengaji: 0, guru_pjok: 10, guru_bk: 10, orang_tua: 15 },
    RM: { guru_kelas: 55, guru_pai: 10, guru_mengaji: 15, guru_pjok: 0, guru_bk: 10, orang_tua: 10 },
    PM: { guru_kelas: 65, guru_pai: 0, guru_mengaji: 0, guru_pjok: 0, guru_bk: 20, orang_tua: 15 },
    KR: { guru_kelas: 70, guru_pai: 10, guru_mengaji: 0, guru_pjok: 0, guru_bk: 10, orang_tua: 10 },
    KI: { guru_kelas: 65, guru_pai: 0, guru_mengaji: 0, guru_pjok: 0, guru_bk: 15, orang_tua: 20 },

    EM: { guru_kelas: 40, guru_pai: 15, guru_mengaji: 0, guru_pjok: 0, guru_bk: 25, orang_tua: 20 },
    SH: { guru_kelas: 40, guru_pai: 0, guru_mengaji: 0, guru_pjok: 10, guru_bk: 30, orang_tua: 20 },
    MO: { guru_kelas: 45, guru_pai: 10, guru_mengaji: 10, guru_pjok: 0, guru_bk: 15, orang_tua: 20 },
    KS: { guru_kelas: 35, guru_pai: 10, guru_mengaji: 15, guru_pjok: 0, guru_bk: 20, orang_tua: 20 },
    KT: { guru_kelas: 40, guru_pai: 0, guru_mengaji: 0, guru_pjok: 15, guru_bk: 25, orang_tua: 20 },

    MK: { guru_kelas: 15, guru_pai: 0, guru_mengaji: 0, guru_pjok: 70, guru_bk: 0, orang_tua: 15 },
    MH: { guru_kelas: 70, guru_pai: 0, guru_mengaji: 0, guru_pjok: 10, guru_bk: 0, orang_tua: 20 },
    PM_RE: { guru_kelas: 40, guru_pai: 0, guru_mengaji: 0, guru_pjok: 15, guru_bk: 30, orang_tua: 15 },
    KK: { guru_kelas: 20, guru_pai: 0, guru_mengaji: 0, guru_pjok: 65, guru_bk: 0, orang_tua: 15 },

    OT: { guru_kelas: 40, guru_pai: 15, guru_mengaji: 10, guru_pjok: 0, guru_bk: 15, orang_tua: 20 },
    LD: { guru_kelas: 45, guru_pai: 0, guru_mengaji: 0, guru_pjok: 20, guru_bk: 20, orang_tua: 15 },
    AT: { guru_kelas: 35, guru_pai: 15, guru_mengaji: 0, guru_pjok: 10, guru_bk: 20, orang_tua: 20 },
    KO: { guru_kelas: 50, guru_pai: 0, guru_mengaji: 0, guru_pjok: 0, guru_bk: 25, orang_tua: 25 },

    AQ: { guru_kelas: 0, guru_pai: 25, guru_mengaji: 60, guru_pjok: 0, guru_bk: 0, orang_tua: 15 },
    AK: { guru_kelas: 20, guru_pai: 35, guru_mengaji: 25, guru_pjok: 0, guru_bk: 0, orang_tua: 20 },
    IB: { guru_kelas: 10, guru_pai: 40, guru_mengaji: 25, guru_pjok: 0, guru_bk: 0, orang_tua: 25 },

    KD: { guru_kelas: 75, guru_pai: 0, guru_mengaji: 0, guru_pjok: 0, guru_bk: 0, orang_tua: 25 },
    SB: { guru_kelas: 70, guru_pai: 0, guru_mengaji: 0, guru_pjok: 0, guru_bk: 0, orang_tua: 30 },

    UQ: { guru_kelas: 40, guru_pai: 0, guru_mengaji: 0, guru_pjok: 0, guru_bk: 30, orang_tua: 30 },
    IN: { guru_kelas: 35, guru_pai: 0, guru_mengaji: 0, guru_pjok: 15, guru_bk: 20, orang_tua: 30 },

    EX: { guru_kelas: 55, guru_pai: 0, guru_mengaji: 0, guru_pjok: 20, guru_bk: 10, orang_tua: 15 },
    OB: { guru_kelas: 65, guru_pai: 0, guru_mengaji: 0, guru_pjok: 0, guru_bk: 15, orang_tua: 20 },
    EX_RE: { guru_kelas: 50, guru_pai: 10, guru_mengaji: 0, guru_pjok: 0, guru_bk: 25, orang_tua: 15 },

    SO: { guru_kelas: 35, guru_pai: 15, guru_mengaji: 0, guru_pjok: 15, guru_bk: 20, orang_tua: 15 },
    FA: { guru_kelas: 35, guru_pai: 15, guru_mengaji: 0, guru_pjok: 20, guru_bk: 15, orang_tua: 15 },
    PH: { guru_kelas: 35, guru_pai: 15, guru_mengaji: 0, guru_pjok: 0, guru_bk: 30, orang_tua: 20 },
  };
  return Object.fromEntries(
    Object.entries(adultWeightsByIndicator).map(([code, weights]) => [
      code,
      addDefaultStudentWeight(weights),
    ])
  );
}

export const INITIAL_PERIODS: TrimesterPeriod[] = [
  {
    id: 'tw-1',
    label: 'Triwulan 1',
    academicYear: '2026/2027',
    dateRange: 'Juli – September 2026',
    slcSchedule: '26 September 2026',
  },
  {
    id: 'tw-2',
    label: 'Triwulan 2',
    academicYear: '2026/2027',
    dateRange: 'Oktober – Desember 2026',
    slcSchedule: '19 Desember 2026',
  },
  {
    id: 'tw-3',
    label: 'Triwulan 3',
    academicYear: '2026/2027',
    dateRange: 'Januari – Maret 2027',
    slcSchedule: '27 Maret 2027',
  },
  {
    id: 'tw-4',
    label: 'Triwulan 4',
    academicYear: '2026/2027',
    dateRange: 'April – Juni 2027',
    slcSchedule: '19 Juni 2027',
  },
];

export const INITIAL_STUDENTS: Student[] = [
  {
    id: 's-4a-1',
    nis: '20230401',
    name: 'Rafiq Pratama',
    nickname: 'Rafiq',
    className: '4A',
    gender: 'L',
    avatarUrl: assetUrl('/src/assets/images/avatar_student_1_1795411821471.jpg'),
    pin: '1234',
    parentId: 'u-parent-1',
    hobby: 'Merakit robot & bermain futsal',
    quote: 'Aku senang belajar hal baru bersama teman-teman Kelas 4A!',
  },
  {
    id: 's-4a-2',
    nis: '20230402',
    name: 'Aisyah Zahra',
    nickname: 'Aisyah',
    className: '4A',
    gender: 'P',
    avatarUrl: assetUrl('/src/assets/images/avatar_student_2_1795411821585.jpg'),
    pin: '2222',
    hobby: 'Membaca kisah nabi & kaligrafi',
    quote: 'Setiap hari adalah kesempatan untuk berbuat baik dan belajar.',
  },
  {
    id: 's-4a-3',
    nis: '20230403',
    name: 'Bima Aditya',
    nickname: 'Bima',
    className: '4A',
    gender: 'L',
    avatarUrl: assetUrl('/src/assets/images/avatar_student_3_1795411822037.jpg'),
    pin: '3333',
    hobby: 'Eksperimen sains & ensiklopedia alam',
    quote: 'Bertanya membuat kita menemukan jawaban-jawaban seru!',
  },
  {
    id: 's-4a-4',
    nis: '20230404',
    name: 'Nadia Putri',
    nickname: 'Nadia',
    className: '4A',
    gender: 'P',
    avatarUrl: assetUrl('/src/assets/images/avatar_student_4_1795411821553.jpg'),
    pin: '4444',
    hobby: 'Menggambar komik & bercerita bilingual',
    quote: 'Aku suka membuat buku cerita bergambar penuh warna.',
  },
  {
    id: 's-2b-1',
    nis: '20250201',
    name: 'Kaila Pratama',
    nickname: 'Kaila',
    className: '2B',
    gender: 'P',
    avatarUrl: assetUrl('/src/assets/images/avatar_student_5_1795411821679.jpg'),
    pin: '1111',
    parentId: 'u-parent-1',
    hobby: 'Menanam bunga & menyanyi lagu anak',
    quote: 'Aku adik Rafiq, dan aku suka merawat taman kelas!',
  },
  {
    id: 's-2b-2',
    nis: '20250202',
    name: 'Daffa Mahendra',
    nickname: 'Daffa',
    className: '2B',
    gender: 'L',
    avatarUrl: assetUrl('/src/assets/images/avatar_student_6_1795411821848.jpg'),
    pin: '5555',
    hobby: 'Lari estafet & berhitung cepat',
    quote: 'Olahraga pagi bikin semangat belajar seharian!',
  },
];

export const DEMO_USERS: UserAccount[] = [
  {
    id: 'u-admin',
    name: 'Ibu Ratna Sari, M.Pd',
    email: 'admin@sekolah.sch.id',
    password: 'demo1234',
    role: 'admin',
    roleLabel: 'Admin Sekolah',
    scopeSummary: 'Seluruh Sekolah · Pengatur Bobot Dinamis',
    description:
      'Mengatur bobot penilai per 32 indikator, bobot sub-kriteria dalam 9 aspek, serta periode triwulan aktif.',
  },
  {
    id: 'u-guru-4a',
    name: 'Pak Budi Santoso, S.Pd',
    email: 'guru4a@sekolah.sch.id',
    password: 'demo1234',
    role: 'guru_kelas',
    roleLabel: 'Guru Kelas 4A',
    scopeSummary: 'Wali Kelas 4A · 4 Siswa',
    description:
      'Mengampu Kelas 4A, menilai siswa secara batch, memantau progres semua penilai, serta menerbitkan rapor triwulan.',
    assignedClass: '4A',
  },
  {
    id: 'u-pai',
    name: 'Ust. Ahmad Fauzi, S.Pd.I',
    email: 'gurupai@sekolah.sch.id',
    password: 'demo1234',
    role: 'guru_pai',
    roleLabel: 'Guru PAI',
    scopeSummary: 'Semua Kelas (4A & 2B)',
    description:
      'Mengajar Pendidikan Agama Islam di seluruh kelas pada indikator dengan bobot > 0% untuk Guru PAI.',
  },
  {
    id: 'u-mengaji',
    name: 'Ustzh. Siti Aminah',
    email: 'gurumengaji@sekolah.sch.id',
    password: 'demo1234',
    role: 'guru_mengaji',
    roleLabel: 'Guru Mengaji',
    scopeSummary: 'Semua Kelas (4A & 2B)',
    description:
      'Membimbing tahsin, hafalan, dan adab Al-Qur’an di semua kelas sesuai bobot indikator dari Admin.',
  },
  {
    id: 'u-pjok',
    name: 'Pak Hendra Wijaya, S.Or',
    email: 'gurupjok@sekolah.sch.id',
    password: 'demo1234',
    role: 'guru_pjok',
    roleLabel: 'Guru PJOK',
    scopeSummary: 'Semua Kelas (4A & 2B)',
    description:
      'Mengajar kebugaran, motorik kasar, keluwesan gerak, dan sportivitas semua kelas sesuai bobot aktif.',
  },
  {
    id: 'u-bk',
    name: 'Ibu Maya Kusuma, S.Psi',
    email: 'gurubk@sekolah.sch.id',
    password: 'demo1234',
    role: 'guru_bk',
    roleLabel: 'Guru BK',
    scopeSummary: 'Pembina Semua Kelas',
    description:
      'Mendampingi perkembangan afektif, sosial, bakat minat, dan inklusivitas dengan catatan positif & rahasia.',
  },
  {
    id: 'u-parent-1',
    name: 'Bapak & Ibu Pratama',
    email: 'orangtua@sekolah.sch.id',
    password: 'demo1234',
    role: 'orang_tua',
    roleLabel: 'Orang Tua',
    scopeSummary: '2 Anak: Rafiq (4A) & Kaila (2B)',
    description:
      'Terhubung dengan dua anak kakak-adik sekaligus dengan fitur Switch Child dan pengisian observasi rumah.',
    linkedStudentIds: ['s-4a-1', 's-2b-1'],
    linkedStudentNis: ['20230401', '20250201'],
  },
];

function buildSeedScores(
  baseMap: Record<string, RatingLevel>,
  overrides: Partial<Record<AdultEvaluatorRole, Record<string, RatingLevel>>> = {}
): Partial<Record<AdultEvaluatorRole, Record<string, RatingLevel>>> {
  const weights = createDefaultEvaluatorWeights();
  const result: Partial<Record<AdultEvaluatorRole, Record<string, RatingLevel>>> = {};

  for (const { role } of ADULT_EVALUATORS) {
    const roleMap: Record<string, RatingLevel> = {};
    for (const [code, wMap] of Object.entries(weights)) {
      if ((wMap[role] ?? 0) > 0 && baseMap[code]) {
        roleMap[code] = baseMap[code];
      }
    }
    if (overrides[role]) {
      Object.assign(roleMap, overrides[role]);
    }
    result[role] = roleMap;
  }
  return result;
}

export const INITIAL_ASSESSMENTS: StudentAssessmentRecord[] = [
  {
    studentId: 's-4a-1',
    periodId: 'tw-2',
    progressScores: {
      'pai-haf-1': 'Hafal',
      'pai-haf-2': 'Lancar',
      'pai-haf-3': 'Sedang Hafal',
      'pai-doa-1': 'Hafal',
      'pai-doa-2': 'Lancar',
      'mengaji-1': 'Tuntas',
      'mengaji-2': 'Lancar',
      'mengaji-3': 'Proses',
    },
    updatedAt: '2026-11-18T09:30:00Z',
    evaluatorScores: buildSeedScores(
      {
        RP: 'A', PI: 'Exceptional', RM: 'A', PM: 'Exceptional', KR: 'A', KI: 'Exceptional',
        EM: 'A', SH: 'A', MO: 'Exceptional', KS: 'B', KT: 'A',
        MK: 'Exceptional', MH: 'A', PM_RE: 'A', KK: 'Exceptional',
        OT: 'A', LD: 'Exceptional', AT: 'A', KO: 'A',
        AQ: 'A', AK: 'A', IB: 'A',
        KD: 'B', SB: 'A',
        UQ: 'Exceptional', IN: 'Exceptional',
        EX: 'Exceptional', OB: 'A', EX_RE: 'A',
        SO: 'Exceptional', FA: 'A', PH: 'A',
      },
      {
        orang_tua: { RP: 'Exceptional', KS: 'A', AQ: 'Exceptional', KD: 'A' },
        guru_bk: { PM: 'A', SH: 'Exceptional', LD: 'A' },
      }
    ),
    selfScores: {
      RP: 'A', PI: 'Exceptional', PM: 'Exceptional', KI: 'Exceptional',
      MO: 'Exceptional', MK: 'Exceptional', AQ: 'A', KD: 'B', UQ: 'Exceptional',
      EX: 'Exceptional', SO: 'Exceptional',
    },
    aspectSelfScores: {
      kognitif: 'A',
      afektif: 'A',
      psikomotor: 'Exceptional',
      sosial: 'Exceptional',
      islamic_literacy: 'A',
      bilingual: 'B',
      talents: 'Exceptional',
      experience: 'Exceptional',
      inklusivitas: 'A',
    },
    studentReflection: {
      proudOf: 'Aku berhasil merakit proyek robot sederhana bersama kelompokku dan berani memimpin tim futsal.',
      nextGoal: 'Aku ingin lebih sabar saat diskusi dan lebih percaya diri berbicara bahasa Inggris.',
      favoriteSubject: 'IPAS (Sains & Sosial)',
      favoriteSubjectTips: 'Membuat sketsa langkah percobaan di buku catatan lalu mempraktikkannya langsung agar mudah ingat.',
      challengingSubject: 'Bahasa Inggris',
      challengePlan: 'Menghafal 5 kosakata baru setiap malam dan berani bercerita singkat dalam bahasa Inggris bersama Ayah dan Ibu.',
    },
    teacherNotes: {
      guru_kelas: 'Rafiq menunjukkan inisiatif tinggi dalam proyek STEM dan sangat kooperatif memimpin teman kelompok.',
      guru_pjok: 'Koordinasi gerak dan sportivitas futsal sangat menonjol.',
      orang_tua: 'Di rumah Rafiq rajin murajaah setelah Maghrib dan antusias bercerita tentang eksperimen kelas.',
    },
    bkPositiveNote: 'Memiliki daya kepemimpinan alami yang hangat dan mampu merangkul teman yang pendiam.',
    bkConfidentialNote: 'Perlu dukungan ringan dalam mengelola rasa tidak sabar saat anggota kelompok bekerja lebih lambat.',
  },
  {
    studentId: 's-4a-2',
    periodId: 'tw-2',
    updatedAt: '2026-11-18T10:15:00Z',
    evaluatorScores: buildSeedScores({
      RP: 'Exceptional', PI: 'Exceptional', RM: 'A', PM: 'A', KR: 'A', KI: 'A',
      EM: 'Exceptional', SH: 'Exceptional', MO: 'A', KS: 'Exceptional', KT: 'A',
      MK: 'A', MH: 'Exceptional', PM_RE: 'Exceptional', KK: 'A',
      OT: 'Exceptional', LD: 'A', AT: 'Exceptional', KO: 'A',
      AQ: 'Exceptional', AK: 'Exceptional', IB: 'Exceptional',
      KD: 'A', SB: 'Exceptional',
      UQ: 'A', IN: 'A',
      EX: 'A', OB: 'Exceptional', EX_RE: 'A',
      SO: 'Exceptional', FA: 'Exceptional', PH: 'Exceptional',
    }),
    selfScores: {
      RP: 'A', EM: 'Exceptional', AQ: 'Exceptional', AK: 'Exceptional', SB: 'A',
    },
    aspectSelfScores: {
      kognitif: 'Exceptional',
      afektif: 'Exceptional',
      psikomotor: 'A',
      sosial: 'Exceptional',
      islamic_literacy: 'Exceptional',
      bilingual: 'A',
      talents: 'A',
      experience: 'A',
      inklusivitas: 'Exceptional',
    },
    studentReflection: {
      proudOf: 'Aku senang bisa menyelesaikan target hafalan surat pilihan dengan lancar.',
      nextGoal: 'Aku ingin lebih berani memimpin presentasi kelompok di depan kelas.',
      favoriteSubject: "Al-Qur'an / Mengaji",
      favoriteSubjectTips: 'Menyimak bacaan murottal setiap pagi dan mengulang ayat 3 kali setelah shalat Maghrib.',
      challengingSubject: 'Matematika',
      challengePlan: 'Mengerjakan 3 soal cerita pecahan setiap sore dan bertanya ke Pak Budi jika ada langkah yang membingungkan.',
    },
    teacherNotes: {
      guru_kelas: 'Aisyah sangat tekun, teliti, dan menjadi teladan empati di Kelas 4A.',
      guru_mengaji: 'Bacaan makhraj dan adab terhadap Al-Qur’an sangat baik dan konsisten.',
    },
    bkPositiveNote: 'Kepekaan sosial dan ketenangan emosi Aisyah sangat membantu menciptakan suasana kelas yang nyaman.',
    bkConfidentialNote: 'Dorong agar Aisyah tidak memendam rasa cemas ketika jadwal ujian berdekatan.',
  },
  {
    studentId: 's-4a-3',
    periodId: 'tw-2',
    updatedAt: '2026-11-19T08:40:00Z',
    evaluatorScores: {
      ...buildSeedScores({
        RP: 'B', PI: 'A', RM: 'Exceptional', PM: 'Exceptional', KR: 'Exceptional', KI: 'A',
        EM: 'A', SH: 'B', MO: 'A', KS: 'B', KT: 'A',
        MK: 'B', MH: 'B', PM_RE: 'B', KK: 'B',
        OT: 'A', LD: 'B', AT: 'A', KO: 'B',
        AQ: 'A', AK: 'A', IB: 'B',
        KD: 'A', SB: 'A',
        UQ: 'Exceptional', IN: 'Exceptional',
        EX: 'Exceptional', OB: 'Exceptional', EX_RE: 'A',
        SO: 'A', FA: 'A', PH: 'A',
      }),
      orang_tua: {},
      guru_bk: { PM: 'Exceptional', KR: 'Exceptional', UQ: 'Exceptional' },
    },
    selfScores: {
      PM: 'Exceptional', KR: 'Exceptional', MK: 'B', EX: 'Exceptional',
    },
    aspectSelfScores: {
      kognitif: 'Exceptional',
      experience: 'Exceptional',
    },
    teacherNotes: {
      guru_kelas: 'Bima sangat analitis pada pelajaran sains, perlu pengingat lembut agar fokus tidak mudah terpecah.',
    },
    bkPositiveNote: 'Rasa ingin tahu Bima sangat tinggi dan memicu diskusi kelas yang bermakna.',
    bkConfidentialNote: 'Menunggu observasi Orang Tua terkait pola tidur malam agar fokus pagi hari lebih optimal.',
  },
  {
    studentId: 's-4a-4',
    periodId: 'tw-2',
    updatedAt: '2026-11-19T11:05:00Z',
    evaluatorScores: buildSeedScores({
      RP: 'A', PI: 'A', RM: 'B', PM: 'A', KR: 'A', KI: 'Exceptional',
      EM: 'Exceptional', SH: 'A', MO: 'Exceptional', KS: 'A', KT: 'A',
      MK: 'A', MH: 'Exceptional', PM_RE: 'A', KK: 'A',
      OT: 'A', LD: 'A', AT: 'Exceptional', KO: 'Exceptional',
      AQ: 'A', AK: 'A', IB: 'A',
      KD: 'Exceptional', SB: 'Exceptional',
      UQ: 'Exceptional', IN: 'A',
      EX: 'A', OB: 'A', EX_RE: 'Exceptional',
      SO: 'A', FA: 'A', PH: 'Exceptional',
    }),
    selfScores: {
      KI: 'Exceptional', KD: 'Exceptional', KO: 'A', EX_RE: 'Exceptional',
    },
    aspectSelfScores: {
      kognitif: 'A',
      afektif: 'A',
      psikomotor: 'A',
      sosial: 'Exceptional',
      islamic_literacy: 'A',
      bilingual: 'Exceptional',
      talents: 'Exceptional',
      experience: 'A',
      inklusivitas: 'Exceptional',
    },
    studentReflection: {
      proudOf: 'Buku komik dwibahasa karyaku dipajang di mading sekolah!',
      nextGoal: 'Aku ingin berlatih menghafal tabel perkalian lebih cepat.',
      favoriteSubject: 'Seni Budaya & Prakarya',
      favoriteSubjectTips: 'Mengamati warna dan bentuk di sekitar lalu mencoba menggambar ulang sambil mendengarkan cerita.',
      challengingSubject: 'Matematika',
      challengePlan: 'Bermain kartu perkalian 10 menit setiap hari sepulang sekolah agar lebih cepat dan teliti.',
    },
    teacherNotes: {
      guru_kelas: 'Nadia sangat ekspresif dan percaya diri dalam presentasi bilingual.',
    },
    bkPositiveNote: 'Kreativitas visual dan keterampilan komunikasi Nadia menonjol dalam kerja tim.',
    bkConfidentialNote: 'Tidak ada catatan khusus; terus fasilitasi proyek literasi kreatifnya.',
  },
  {
    studentId: 's-2b-1',
    periodId: 'tw-2',
    progressScores: {
      'pai-haf-1': 'Hafal',
      'pai-haf-2': 'Hafal',
      'pai-haf-3': 'Lancar',
      'pai-doa-1': 'Hafal',
      'pai-doa-4': 'Sedang Hafal',
      'mengaji-1': 'Tuntas',
      'mengaji-2': 'Lancar',
      'mengaji-4': 'Proses',
    },
    updatedAt: '2026-11-20T09:10:00Z',
    evaluatorScores: buildSeedScores(
      {
        RP: 'A', PI: 'A', RM: 'A', PM: 'B', KR: 'B', KI: 'Exceptional',
        EM: 'Exceptional', SH: 'Exceptional', MO: 'Exceptional', KS: 'A', KT: 'A',
        MK: 'A', MH: 'A', PM_RE: 'A', KK: 'A',
        OT: 'Exceptional', LD: 'B', AT: 'Exceptional', KO: 'A',
        AQ: 'Exceptional', AK: 'Exceptional', IB: 'A',
        KD: 'A', SB: 'A',
        UQ: 'A', IN: 'Exceptional',
        EX: 'Exceptional', OB: 'A', EX_RE: 'B',
        SO: 'Exceptional', FA: 'A', PH: 'Exceptional',
      },
      {
        orang_tua: { EM: 'Exceptional', AQ: 'Exceptional', IN: 'Exceptional' },
      }
    ),
    selfScores: {
      KI: 'Exceptional', EM: 'Exceptional', AQ: 'Exceptional', IN: 'Exceptional',
    },
    aspectSelfScores: {
      kognitif: 'A',
      afektif: 'Exceptional',
      psikomotor: 'A',
      sosial: 'A',
      islamic_literacy: 'Exceptional',
      bilingual: 'A',
      talents: 'Exceptional',
      experience: 'A',
      inklusivitas: 'Exceptional',
    },
    studentReflection: {
      proudOf: 'Tanaman bungaku di kebun kelas berbunga mekar dan aku rajin menyiramnya.',
      nextGoal: 'Aku mau belajar membaca cerita bahasa Inggris yang lebih panjang.',
      favoriteSubject: 'Bahasa Indonesia',
      favoriteSubjectTips: 'Membaca buku cerita bergambar dengan suara nyaring agar lancar memahami isi ceritanya.',
      challengingSubject: 'Bahasa Inggris',
      challengePlan: 'Menonton lagu anak berbahasa Inggris dan menuliskan kata-kata baru di buku tempelku.',
    },
    teacherNotes: {
      orang_tua: 'Kaila sangat penyayang dan rajin membantu menyiram tanaman setiap pagi.',
    },
    bkPositiveNote: 'Keceriaan dan empati Kaila membawa energi positif bagi teman-teman Kelas 2B.',
    bkConfidentialNote: 'Perlu penguatan kepercayaan diri saat menjawab pertanyaan matematika lisan.',
  },
  {
    studentId: 's-2b-2',
    periodId: 'tw-2',
    updatedAt: '2026-11-20T10:00:00Z',
    evaluatorScores: {
      ...buildSeedScores({
        RP: 'C', PI: 'C', RM: 'B', PM: 'C', KR: 'C', KI: 'B',
        EM: 'B', SH: 'B', MO: 'A', KS: 'Defisit', KT: 'A',
        MK: 'Exceptional', MH: 'C', PM_RE: 'Defisit', KK: 'Exceptional',
        OT: 'B', LD: 'B', AT: 'B', KO: 'B',
        AQ: 'B', AK: 'B', IB: 'B',
        KD: 'C', SB: 'B',
        UQ: 'A', IN: 'Exceptional',
        EX: 'A', OB: 'B', EX_RE: 'C',
        SO: 'A', FA: 'A', PH: 'B',
      }),
      guru_mengaji: {},
    },
    selfScores: {
      KS: 'C', PM_RE: 'C', MK: 'Exceptional', IN: 'Exceptional',
    },
  },
];

const PROGRESS_LEVELS_HAFALAN = [
  'Belum Hafal',
  'Sedang Hafal',
  'Lancar',
  'Hafal',
];
const PROGRESS_LEVELS_MENGAJI = [
  'Belum',
  'Proses',
  'Lancar',
  'Tuntas',
];

export const INITIAL_PROGRESS_ITEMS: ProgressAssessmentItem[] = [
  { id: 'pai-haf-1', track: 'pai_hafalan', name: 'Surat Al-Fatihah', levels: PROGRESS_LEVELS_HAFALAN, order: 1 },
  { id: 'pai-haf-2', track: 'pai_hafalan', name: 'Surat Al-Ikhlas', levels: PROGRESS_LEVELS_HAFALAN, order: 2 },
  { id: 'pai-haf-3', track: 'pai_hafalan', name: 'Surat Al-Falaq', levels: PROGRESS_LEVELS_HAFALAN, order: 3 },
  { id: 'pai-haf-4', track: 'pai_hafalan', name: 'Surat An-Nas', levels: PROGRESS_LEVELS_HAFALAN, order: 4 },
  { id: 'pai-haf-5', track: 'pai_hafalan', name: 'Surat Al-Kausar', levels: PROGRESS_LEVELS_HAFALAN, order: 5 },
  { id: 'pai-doa-1', track: 'pai_doa', name: 'Doa Sebelum Makan', levels: PROGRESS_LEVELS_HAFALAN, order: 1 },
  { id: 'pai-doa-2', track: 'pai_doa', name: 'Doa Sesudah Makan', levels: PROGRESS_LEVELS_HAFALAN, order: 2 },
  { id: 'pai-doa-3', track: 'pai_doa', name: 'Doa Sebelum Tidur', levels: PROGRESS_LEVELS_HAFALAN, order: 3 },
  { id: 'pai-doa-4', track: 'pai_doa', name: 'Doa Bangun Tidur', levels: PROGRESS_LEVELS_HAFALAN, order: 4 },
  { id: 'pai-doa-5', track: 'pai_doa', name: 'Doa Masuk Masjid', levels: PROGRESS_LEVELS_HAFALAN, order: 5 },
  { id: 'mengaji-1', track: 'mengaji', name: 'Pengenalan Huruf Hijaiyah', levels: PROGRESS_LEVELS_MENGAJI, order: 1 },
  { id: 'mengaji-2', track: 'mengaji', name: 'Makhraj & Sifat Huruf', levels: PROGRESS_LEVELS_MENGAJI, order: 2 },
  { id: 'mengaji-3', track: 'mengaji', name: 'Tajwid Dasar', levels: PROGRESS_LEVELS_MENGAJI, order: 3 },
  { id: 'mengaji-4', track: 'mengaji', name: 'Kelancaran Membaca Al-Qur’an', levels: PROGRESS_LEVELS_MENGAJI, order: 4 },
  { id: 'mengaji-5', track: 'mengaji', name: 'Tahfidz Juz 30', levels: PROGRESS_LEVELS_MENGAJI, order: 5 },
];

export const INITIAL_PAI_ITEMS: PaiProgressItem[] = [
  { id: 'juz30-078', category: 'hafalan_surat', name: "An-Naba' (78)", order: 1 },
  { id: 'juz30-079', category: 'hafalan_surat', name: "An-Nazi'at (79)", order: 2 },
  { id: 'juz30-080', category: 'hafalan_surat', name: "'Abasa (80)", order: 3 },
  { id: 'juz30-081', category: 'hafalan_surat', name: 'At-Takwir (81)', order: 4 },
  { id: 'juz30-082', category: 'hafalan_surat', name: 'Al-Infitar (82)', order: 5 },
  { id: 'juz30-083', category: 'hafalan_surat', name: 'Al-Mutaffifin (83)', order: 6 },
  { id: 'juz30-084', category: 'hafalan_surat', name: 'Al-Insyiqaq (84)', order: 7 },
  { id: 'juz30-085', category: 'hafalan_surat', name: 'Al-Buruj (85)', order: 8 },
  { id: 'juz30-086', category: 'hafalan_surat', name: 'At-Tariq (86)', order: 9 },
  { id: 'juz30-087', category: 'hafalan_surat', name: "Al-A'la (87)", order: 10 },
  { id: 'juz30-088', category: 'hafalan_surat', name: 'Al-Ghasyiyah (88)', order: 11 },
  { id: 'juz30-089', category: 'hafalan_surat', name: 'Al-Fajr (89)', order: 12 },
  { id: 'juz30-090', category: 'hafalan_surat', name: 'Al-Balad (90)', order: 13 },
  { id: 'juz30-091', category: 'hafalan_surat', name: 'Asy-Syams (91)', order: 14 },
  { id: 'juz30-092', category: 'hafalan_surat', name: 'Al-Lail (92)', order: 15 },
  { id: 'juz30-093', category: 'hafalan_surat', name: 'Ad-Duha (93)', order: 16 },
  { id: 'juz30-094', category: 'hafalan_surat', name: 'Asy-Syarh / Al-Insyirah (94)', order: 17 },
  { id: 'juz30-095', category: 'hafalan_surat', name: 'At-Tin (95)', order: 18 },
  { id: 'juz30-096', category: 'hafalan_surat', name: "Al-'Alaq (96)", order: 19 },
  { id: 'juz30-097', category: 'hafalan_surat', name: 'Al-Qadr (97)', order: 20 },
  { id: 'juz30-098', category: 'hafalan_surat', name: 'Al-Bayyinah (98)', order: 21 },
  { id: 'juz30-099', category: 'hafalan_surat', name: 'Az-Zalzalah (99)', order: 22 },
  { id: 'juz30-100', category: 'hafalan_surat', name: "Al-'Adiyat (100)", order: 23 },
  { id: 'juz30-101', category: 'hafalan_surat', name: "Al-Qari'ah (101)", order: 24 },
  { id: 'juz30-102', category: 'hafalan_surat', name: 'At-Takasur (102)', order: 25 },
  { id: 'juz30-103', category: 'hafalan_surat', name: "Al-'Asr (103)", order: 26 },
  { id: 'juz30-104', category: 'hafalan_surat', name: 'Al-Humazah (104)', order: 27 },
  { id: 'juz30-105', category: 'hafalan_surat', name: 'Al-Fil (105)', order: 28 },
  { id: 'juz30-106', category: 'hafalan_surat', name: 'Quraisy (106)', order: 29 },
  { id: 'juz30-107', category: 'hafalan_surat', name: "Al-Ma'un (107)", order: 30 },
  { id: 'juz30-108', category: 'hafalan_surat', name: 'Al-Kausar (108)', order: 31 },
  { id: 'juz30-109', category: 'hafalan_surat', name: 'Al-Kafirun (109)', order: 32 },
  { id: 'juz30-110', category: 'hafalan_surat', name: 'An-Nasr (110)', order: 33 },
  { id: 'juz30-111', category: 'hafalan_surat', name: 'Al-Lahab / Al-Masad (111)', order: 34 },
  { id: 'juz30-112', category: 'hafalan_surat', name: 'Al-Ikhlas (112)', order: 35 },
  { id: 'juz30-113', category: 'hafalan_surat', name: 'Al-Falaq (113)', order: 36 },
  { id: 'juz30-114', category: 'hafalan_surat', name: 'An-Nas (114)', order: 37 },
  { id: 'doa-harian-01', category: 'doa_harian', name: 'Sebelum belajar', order: 1 },
  { id: 'doa-harian-02', category: 'doa_harian', name: 'Sesudah belajar', order: 2 },
  { id: 'doa-harian-03', category: 'doa_harian', name: 'Sebelum tidur', order: 3 },
  { id: 'doa-harian-04', category: 'doa_harian', name: 'Bangun tidur', order: 4 },
  { id: 'doa-harian-05', category: 'doa_harian', name: 'Mimpi buruk', order: 5 },
  { id: 'doa-harian-06', category: 'doa_harian', name: 'Sebelum makan', order: 6 },
  { id: 'doa-harian-07', category: 'doa_harian', name: 'Setelah makan', order: 7 },
  { id: 'doa-harian-08', category: 'doa_harian', name: 'Lupa berdoa makan', order: 8 },
  { id: 'doa-harian-09', category: 'doa_harian', name: 'Masuk kamar mandi', order: 9 },
  { id: 'doa-harian-10', category: 'doa_harian', name: 'Keluar kamar mandi', order: 10 },
  { id: 'doa-harian-11', category: 'doa_harian', name: 'Menyambut pagi', order: 11 },
  { id: 'doa-harian-12', category: 'doa_harian', name: 'Menyambut sore', order: 12 },
  { id: 'doa-harian-13', category: 'doa_harian', name: 'Berpakaian', order: 13 },
  { id: 'doa-harian-14', category: 'doa_harian', name: 'Melepas pakaian', order: 14 },
  { id: 'doa-harian-15', category: 'doa_harian', name: 'Bercermin', order: 15 },
  { id: 'doa-harian-16', category: 'doa_harian', name: 'Masuk rumah', order: 16 },
  { id: 'doa-harian-17', category: 'doa_harian', name: 'Keluar rumah', order: 17 },
  { id: 'doa-harian-18', category: 'doa_harian', name: 'Masuk masjid', order: 18 },
  { id: 'doa-harian-19', category: 'doa_harian', name: 'Keluar masjid', order: 19 },
  { id: 'doa-harian-20', category: 'doa_harian', name: 'Naik kendaraan', order: 20 },
  { id: 'doa-harian-21', category: 'doa_harian', name: 'Ketika bersin', order: 21 },
  { id: 'doa-harian-22', category: 'doa_harian', name: 'Turun hujan', order: 22 },
  { id: 'doa-harian-23', category: 'doa_harian', name: 'Hujan reda', order: 23 },
  { id: 'doa-harian-24', category: 'doa_harian', name: 'Mendengar petir', order: 24 },
  { id: 'doa-harian-25', category: 'doa_harian', name: 'Menjenguk orang sakit', order: 25 },
  { id: 'doa-harian-26', category: 'doa_harian', name: 'Kepada orang tua', order: 26 },
  { id: 'doa-harian-27', category: 'doa_harian', name: 'Kebaikan dunia akhirat', order: 27 },
  { id: 'doa-harian-28', category: 'doa_harian', name: 'Setelah adzan', order: 28 },
  { id: 'doa-harian-29', category: 'doa_harian', name: 'Mensyukuri nikmat', order: 29 },
  { id: 'doa-harian-30', category: 'doa_harian', name: 'Berinfaq', order: 30 },
];

export const INITIAL_PAI_PACKAGES: PaiProgressPackage[] = [
  {
    id: 'pai-package-default',
    name: 'Paket Standar Seluruh Kelas',
    className: 'all',
    periodId: 'all',
    itemIds: INITIAL_PAI_ITEMS.map((item) => item.id),
    order: 1,
  },
];

export function createInitialAppState(): AppState {
  const aspectWeights: Record<string, number> = {};
  for (const aspect of MASTER_ASPECTS) {
    aspectWeights[aspect.id] = aspect.defaultWeight;
  }

  return {
    version: 3,
    activePeriodId: 'tw-2',
    periods: INITIAL_PERIODS,
    aspectWeights,
    indicatorWeights: createDefaultIndicatorWeights(),
    evaluatorWeights: createDefaultEvaluatorWeights(),
    classNames: ['2B', '4A'],
    accounts: DEMO_USERS.map((account) => ({ ...account })),
    schoolProfile: { name: '', logoUrl: '' },
    students: INITIAL_STUDENTS,
    assessments: INITIAL_ASSESSMENTS,
    progressItems: INITIAL_PROGRESS_ITEMS.map((item) => ({ ...item })),
    paiItems: INITIAL_PAI_ITEMS.map((item) => ({ ...item })),
    paiPackages: INITIAL_PAI_PACKAGES.map((item) => ({
      ...item,
      itemIds: [...item.itemIds],
    })),
    paiStudentOverrides: [],
    paiAssessments: [],
    loginActivities: [],
    publishedReports: {},
    session: null,
  };
}

export const TOTAL_INDICATORS_COUNT = MASTER_ASPECTS.reduce(
  (acc, item) => acc + item.indicators.length,
  0
);
