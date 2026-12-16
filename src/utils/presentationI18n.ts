import { AdultEvaluatorRole, StudentMood } from '../types/slc';

export type PresentationLanguage = 'id' | 'en';

export const PRESENTATION_LANGUAGE_KEY = 'slc-presentation-language';

export const readPresentationLanguage = (): PresentationLanguage => {
  try {
    return window.localStorage.getItem(PRESENTATION_LANGUAGE_KEY) === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
};

export const savePresentationLanguage = (language: PresentationLanguage): void => {
  try {
    window.localStorage.setItem(PRESENTATION_LANGUAGE_KEY, language);
  } catch {
    /* localStorage tidak tersedia — abaikan */
  }
};

const COPY_ID = {
  slideOpening: '1. Pembuka',
  slideChart: '2. Peta 9 Pilar',
  slideDetails: '3. Detail 9 Aspek',
  slideReflection: '5. Refleksi & Pengesahan',
  slideProgress: '4. Progress Hafalan & Mengaji',
  conferenceLabel: 'Student-Led Conference (SLC)',
  selectStudent: 'Pilih siswa presentasi',
  printPdf: 'Cetak / PDF',
  exit: 'Keluar',
  presentationBadge: 'Presentasi Student-Led Conference',
  greeting: 'Halo Ayah & Ibu, Aku {name}!',
  studentClass: 'Siswa Kelas {className}',
  hobbyLabel: 'Hobi',
  moodTitle: 'Suasana Hatiku Saat Memulai Presentasi:',
  chartTitle: 'Peta Pertumbuhan 9 Aspek Utama {nickname}',
  chartSubtitle:
    'Bandingkan penilaian refleksi diri siswa dengan hasil gabungan seluruh guru dan orang tua',
  officialIndex: 'Indeks Gabungan Resmi',
  aspectSelectTitle: 'Klik Salah Satu Aspek untuk Melihat Rincian Indikator & Catatan Positif',
  aspectTag: 'ASPEK 0{order}',
  scoreLabel: 'Skor:',
  selfScoreLabel: 'Penilaian Diri Siswa:',
  positiveNotesTitle: 'Catatan Positif Guru & Orang Tua',
  positiveNotesEmpty: 'Belum ada catatan positif yang dituliskan untuk periode ini.',
  reflectionTitle: 'Refleksi {nickname} di {period}',
  proudTitle: 'Hal yang paling aku banggakan triwulan ini',
  goalTitle: 'Targetku di triwulan depan',
  reflectionEmpty: 'Belum dituliskan pada refleksi diri siswa.',
  favoriteSubjectTitle: 'Subjek Mata Pelajaran Kesukaanku',
  notFilled: 'Belum diisi oleh siswa',
  tipsTitle: 'Tips & Kiat-Kiat Memahaminya:',
  tipsEmpty: 'Belum menuliskan kiat belajar untuk subjek kesukaan.',
  challengingSubjectTitle: 'Subjek yang Masih Menjadi Kendala',
  challengePlanTitle: 'Rencanaku Mengatasi Kendala:',
  challengePlanEmpty: 'Belum menuliskan rencana mengatasi kendala belajar.',
  signOffTitle: 'Apresiasi, Komitmen Bersama & Pengesahan Orang Tua',
  signOffSubtitle: 'Diisi bersama oleh Orang Tua setelah mendengarkan presentasi ananda',
  signedBadge: 'Telah Disahkan & Ditandatangani',
  signSuccess:
    'Rapor berhasil disahkan dan ditandatangani oleh {name}. Anda dapat mencetak atau menyimpan PDF sekarang.',
  appreciationLabel: 'Apresiasi Orang Tua',
  appreciationPlaceholder:
    'Contoh: Ayah dan Ibu sangat bangga atas keberanianmu mempresentasikan proyek dan kemajuan hafalanmu...',
  commitmentLabel: 'Komitmen Bersama Triwulan Depan',
  commitmentPlaceholder:
    'Contoh: Kita sepakat membaca buku bilingual 15 menit setiap malam bersama sebelum tidur...',
  signerLabel: 'Nama Penanda Tangan (Orang Tua / Wali)',
  signerNameDefault: 'Orang Tua / Wali Siswa',
  signSubmitUpdate: 'Perbarui Pengesahan Rapor',
  signSubmitNew: 'Sahkan & Tanda Tangani Rapor',
  printReport: 'Cetak / Simpan PDF Rapor',
  digitalSignature: 'Bukti Tanda Tangan Digital:',
  signedBy: 'Disahkan oleh',
  prevSlide: 'Slide Sebelumnya',
  nextSlide: 'Slide Berikutnya',
  slideCount: 'Slide {slide} / {total}',
  languageLabel: 'Bahasa presentasi',
  languageNote: 'Teks yang ditulis pengguna ditampilkan apa adanya.',
  bkPositiveAuthor: 'Guru BK (Catatan Positif)',
  notYet: 'Belum',
  chartComparisonTitle: 'Perbandingan 9 Pilar Perkembangan (Skala 0–100)',
  legendAdult: 'Skor Akhir Gabungan Semua Penilai',
  legendStudent: 'Penilaian Diri Murid (termasuk dalam gabungan)',
  viewBar: 'Grafik Batang',
  viewRadar: 'Grafik Radar',
  barAria:
    'Grafik batang perbandingan skor akhir gabungan semua penilai dan penilaian diri murid',
  radarAria: 'Grafik radar 9 pilar perkembangan',
  radarAdultShort: 'Guru/Ortu:',
  radarStudentShort: 'Siswa:',
  progressSlideTitle: 'Progress Hafalan & Mengaji',
  progressSlideSubtitle:
    'Perkembangan hafalan surat, doa harian, serta tahsin, tajwid, dan tahfidz siswa.',
  progressEmpty:
    'Belum ada item penilaian progress yang disiapkan Admin Sekolah.',
  progressHafalanLabel: 'Hafalan Surat',
  progressDoaLabel: 'Doa Harian',
  progressMengajiLabel: 'Progress Mengaji',
  progressNotAssessed: 'Belum dinilai',
  progressItemsAssessed: 'Item dinilai',
  progressItemsCount: '{count} dari {total} item dinilai',
  pillarLabel: 'PILAR {order}',
  pillarScoreLabel: 'Nilai Pilar',
  pillarOutOf: 'dari skala 100',
  pillarFocusHint:
    'Satu pilar tampil di setiap langkah supaya mudah dipresentasikan oleh murid.',
  pillarAdultShort: 'Guru & Orang Tua',
  pillarStudentShort: 'Penilaian Diriku',
  pillarIndicatorsTitle: 'Indikator yang dinilai',
  pillarPrev: 'Pilar Sebelumnya',
  pillarNext: 'Pilar Berikutnya',
  pillarStepHint:
    'Tips: gunakan tombol panah kanan/kiri untuk berpindah pilar saat presentasi.',
  viewAllPillars: 'Lihat Semua Pilar',
  viewFocusPillar: 'Presentasi Per Pilar',
  pillarPraiseOutstanding:
    'Luar biasa, {nickname}! Pilar ini sudah sangat kuat. Terus pertahankan ya!',
  pillarPraiseGreat:
    'Hebat, {nickname}! Pilar ini sudah baik. Sedikit latihan lagi pasti makin mantap!',
  pillarPraiseGood:
    'Bagus, {nickname}! Terus berlatih supaya pilar ini makin berkembang.',
  pillarPraiseGrowing:
    'Ayo semangat, {nickname}! Kita tumbuhkan pilar ini bersama-sama, sedikit demi sedikit.',
  pillarPraiseNoScore:
    'Nilai pilar ini belum tersedia. Ayo tanyakan kepada guru dan orang tua.',
  pillarSlideCount: 'Pilar {current} dari {total}',
  pillarSpeakTitle: 'Ayo ceritakan di depan kelas',
  pillarSpeakPrompt:
    'Di pilar {pillar}, nilaiku {score} dari 100. Aku bangga karena ... dan aku ingin terus belajar ...',
  pillarSelfNotFilled: 'Belum diisi',
} as const;

export type PresentationCopyKey = keyof typeof COPY_ID;

const COPY_EN: Record<PresentationCopyKey, string> = {
  slideOpening: '1. Opening',
  slideChart: '2. 9-Pillar Map',
  slideDetails: '3. 9 Aspects in Detail',
  slideReflection: '5. Reflection & Sign-off',
  slideProgress: '4. Memorization & Recitation Progress',
  conferenceLabel: 'Student-Led Conference (SLC)',
  selectStudent: 'Choose presenting student',
  printPdf: 'Print / PDF',
  exit: 'Exit',
  presentationBadge: 'Student-Led Conference Presentation',
  greeting: "Hello Mom & Dad, I'm {name}!",
  studentClass: 'Grade {className} Student',
  hobbyLabel: 'Hobby',
  moodTitle: 'How I Feel at the Start of My Presentation:',
  chartTitle: "{nickname}'s 9-Key-Aspect Growth Map",
  chartSubtitle:
    'Compare the student’s self-reflection with the combined assessment from all teachers and parents',
  officialIndex: 'Official Combined Index',
  aspectSelectTitle: 'Select an aspect to see indicator details and positive notes',
  aspectTag: 'ASPECT 0{order}',
  scoreLabel: 'Score:',
  selfScoreLabel: 'Student Self-Assessment:',
  positiveNotesTitle: 'Positive Notes from Teachers & Parents',
  positiveNotesEmpty: 'No positive notes have been written for this term.',
  reflectionTitle: "{nickname}'s Reflection — {period}",
  proudTitle: 'What I am proudest of this term',
  goalTitle: 'My goal for next term',
  reflectionEmpty: 'Not yet written in the student self-reflection.',
  favoriteSubjectTitle: 'My Favorite Subject',
  notFilled: 'Not filled in by the student',
  tipsTitle: 'My Study Tips & Tricks:',
  tipsEmpty: 'No study tips written yet for the favorite subject.',
  challengingSubjectTitle: 'Subject That Is Still Challenging',
  challengePlanTitle: 'My Plan to Overcome the Challenge:',
  challengePlanEmpty: 'No plan written yet for overcoming the learning challenge.',
  signOffTitle: 'Appreciation, Shared Commitment & Parent Sign-off',
  signOffSubtitle: 'Completed by parents after listening to their child’s presentation',
  signedBadge: 'Approved & Signed',
  signSuccess:
    'The report has been approved and signed by {name}. You can now print or save it as a PDF.',
  appreciationLabel: 'Parent Appreciation',
  appreciationPlaceholder:
    'Example: We are very proud of your courage in presenting your project and your progress in memorization...',
  commitmentLabel: 'Shared Commitment for Next Term',
  commitmentPlaceholder:
    'Example: We agree to read a bilingual book together for 15 minutes every night before bed...',
  signerLabel: 'Signer Name (Parent / Guardian)',
  signerNameDefault: 'Parent / Guardian',
  signSubmitUpdate: 'Update Report Approval',
  signSubmitNew: 'Approve & Sign Report',
  printReport: 'Print / Save Report PDF',
  digitalSignature: 'Digital Signature Record:',
  signedBy: 'Approved by',
  prevSlide: 'Previous Slide',
  nextSlide: 'Next Slide',
  slideCount: 'Slide {slide} / {total}',
  languageLabel: 'Presentation language',
  languageNote: 'Free-text notes are displayed exactly as originally written.',
  bkPositiveAuthor: 'Guidance Teacher (Positive Note)',
  notYet: 'Not yet',
  chartComparisonTitle: 'Comparison of 9 Development Pillars (Scale 0–100)',
  legendAdult: 'Final Combined Score from All Evaluators',
  legendStudent: 'Student Self-Assessment (included in combined score)',
  viewBar: 'Bar Chart',
  viewRadar: 'Radar Chart',
  barAria:
    'Bar chart comparing 9 pillars of final combined scores and student self-assessment',
  radarAria: 'Radar chart of 9 development pillars',
  radarAdultShort: 'Teacher/Parent:',
  radarStudentShort: 'Student:',
  progressSlideTitle: 'Memorization & Recitation Progress',
  progressSlideSubtitle:
    'Progress in memorizing surahs, daily prayers, and recitation, tajweed, and tahfidz.',
  progressEmpty:
    'No progress assessment items have been set up by the School Admin yet.',
  progressHafalanLabel: 'Surah Memorization',
  progressDoaLabel: 'Daily Prayers',
  progressMengajiLabel: 'Recitation Progress',
  progressNotAssessed: 'Not assessed',
  progressItemsAssessed: 'Items assessed',
  progressItemsCount: '{count} of {total} items assessed',
  pillarLabel: 'PILLAR {order}',
  pillarScoreLabel: 'Pillar Score',
  pillarOutOf: 'out of 100',
  pillarFocusHint:
    'One pillar per step keeps the presentation clear and easy for students.',
  pillarAdultShort: 'Teachers & Parents',
  pillarStudentShort: 'My Self-Assessment',
  pillarIndicatorsTitle: 'Assessed indicators',
  pillarPrev: 'Previous Pillar',
  pillarNext: 'Next Pillar',
  pillarStepHint:
    'Tip: use the left/right arrow keys to move between pillars during the presentation.',
  viewAllPillars: 'View All Pillars',
  viewFocusPillar: 'Pillar-by-Pillar Presentation',
  pillarPraiseOutstanding:
    'Outstanding, {nickname}! This pillar is very strong. Keep it up!',
  pillarPraiseGreat:
    'Great job, {nickname}! This pillar is already good. A little more practice will make it even better!',
  pillarPraiseGood:
    'Well done, {nickname}! Keep practising so this pillar grows even more.',
  pillarPraiseGrowing:
    'Keep going, {nickname}! We will grow this pillar together, step by step.',
  pillarPraiseNoScore:
    'This pillar score is not available yet. Ask your teachers and parents.',
  pillarSlideCount: 'Pillar {current} of {total}',
  pillarSpeakTitle: 'Let’s tell the class',
  pillarSpeakPrompt:
    'In the {pillar} pillar, my score is {score} out of 100. I am proud because ... and I want to keep learning ...',
  pillarSelfNotFilled: 'Not filled in',
};

export const tp = (
  language: PresentationLanguage,
  key: PresentationCopyKey,
  params?: Record<string, string | number>
): string => {
  const template = language === 'en' ? COPY_EN[key] : COPY_ID[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  );
};

const ASPECT_EN: Record<
  string,
  { name: string; childFriendlyName: string; description: string }
> = {
  kognitif: {
    name: 'COGNITIVE',
    childFriendlyName: 'Great Thinking & Learning',
    description:
      'Focus, understanding instructions, memory, problem solving, critical thinking, and creativity in learning.',
  },
  afektif: {
    name: 'AFFECTIVE',
    childFriendlyName: 'A Warm & Resilient Heart',
    description:
      'Emotional maturity, empathy, mood management, learning motivation, patience, and resilience when facing difficulties.',
  },
  psikomotor: {
    name: 'PSYCHOMOTOR',
    childFriendlyName: 'Skilled & Healthy Movement',
    description:
      'Gross and fine motor coordination, motor behaviour regulation, and flexibility of physical skills.',
  },
  sosial: {
    name: 'SOCIAL',
    childFriendlyName: 'A Good Friend & Leader',
    description:
      'Respect for authority, positive leadership, selfless helping, and effective communication.',
  },
  islamic_literacy: {
    name: 'ISLAMIC LITERACY',
    childFriendlyName: 'Loving the Qur’an & Noble Character',
    description:
      'Love for interacting with the Qur’an, noble character habits, and enthusiasm for daily worship.',
  },
  bilingual: {
    name: 'BILINGUAL',
    childFriendlyName: 'Confident in Two Languages',
    description:
      'Confidence communicating in a second language and enthusiasm for enriching bilingual vocabulary.',
  },
  talents: {
    name: 'TALENTS',
    childFriendlyName: 'My Unique Talents & Interests',
    description:
      'Recognising personal strengths and developing constructive interests and hobbies.',
  },
  experience: {
    name: 'EXPERIENCE',
    childFriendlyName: 'Curious Explorer & Reflector',
    description:
      'Actively exploring new things, observing the environment closely, and reflecting on experiences.',
  },
  inklusivitas: {
    name: 'INCLUSIVITY',
    childFriendlyName: 'Together in Diversity',
    description:
      'Solidarity without discrimination, fairness in friendship, and respect for diversity.',
  },
};

const INDICATOR_EN: Record<string, string> = {
  RP: 'Attention Span',
  PI: 'Following Instructions',
  RM: 'Memory Span',
  PM: 'Problem Solving',
  KR: 'Critical Thinking',
  KI: 'Creativity / Innovation',
  EM: 'Empathy',
  SH: 'Mood',
  MO: 'Motivation',
  KS: 'Patience',
  KT: 'Resilience',
  MK: 'Gross Motor Skills',
  MH: 'Fine Motor Skills',
  PM_RE: 'Repetitive Behaviour',
  KK: 'Motor Skills / Flexibility',
  OT: 'Respect for Authority',
  LD: 'Leadership',
  AT: 'Altruism',
  KO: 'Communication',
  AQ: 'Love for the Qur’an',
  AK: 'Noble Character',
  IB: 'Enthusiasm for Worship',
  KD: 'Self-Confidence',
  SB: 'Enthusiasm for Learning',
  UQ: 'Uniqueness',
  IN: 'Interests / Hobbies',
  EX: 'Exploration',
  OB: 'Observation',
  EX_RE: 'Reflection',
  SO: 'Solidarity',
  FA: 'Fairness',
  PH: 'Respect',
};

const MOOD_EN: Record<StudentMood, { label: string; description: string }> = {
  senang: {
    label: 'Happy & Cheerful',
    description: 'Ready to share my experiences!',
  },
  semangat: {
    label: 'Very Excited',
    description: 'I want to show my best work.',
  },
  bangga: {
    label: 'Proud of My Progress',
    description: 'I have worked hard this term.',
  },
  tenang: {
    label: 'Calm & Confident',
    description: 'Ready for a relaxed talk with Mom and Dad.',
  },
  gugup: {
    label: 'A Bit Nervous, But Ready',
    description: 'Still practising being brave on stage — please cheer me on!',
  },
};

const EVALUATOR_EN: Record<AdultEvaluatorRole, string> = {
  guru_kelas: 'Homeroom Teacher',
  guru_pai: 'Islamic Studies Teacher',
  guru_mengaji: 'Qur’an Teacher',
  guru_pjok: 'Physical Education Teacher',
  guru_bk: 'Guidance Teacher',
  orang_tua: 'Parent',
};

/** Terjemahan untuk teks demo bawaan; teks yang diedit pengguna otomatis memakai teks aslinya. */
const FREE_TEXT_EN: Record<string, string> = {
  'Merakit robot & bermain futsal': 'Building robots & playing futsal',
  'Membaca kisah nabi & kaligrafi': 'Reading stories of the prophets & calligraphy',
  'Eksperimen sains & ensiklopedia alam':
    'Science experiments & nature encyclopedias',
  'Menggambar komik & bercerita bilingual': 'Drawing comics & bilingual storytelling',
  'Menanam bunga & menyanyi lagu anak': 'Growing flowers & singing children’s songs',
  'Lari estafet & berhitung cepat': 'Relay running & quick mental maths',
  'Aku senang belajar hal baru bersama teman-teman Kelas 4A!':
    'I love learning new things with my Grade 4A friends!',
  'Setiap hari adalah kesempatan untuk berbuat baik dan belajar.':
    'Every day is a chance to do good and learn something new.',
  'Bertanya membuat kita menemukan jawaban-jawaban seru!':
    'Asking questions helps us find exciting answers!',
  'Aku suka membuat buku cerita bergambar penuh warna.':
    'I love making colourful picture storybooks.',
  'Aku adik Rafiq, dan aku suka merawat taman kelas!':
    'I am Rafiq’s younger sister, and I love taking care of our class garden!',
  'Olahraga pagi bikin semangat belajar seharian!':
    'Morning exercise keeps me energised for learning all day!',
  'Aku berhasil merakit proyek robot sederhana bersama kelompokku dan berani memimpin tim futsal.':
    'I managed to build a simple robot project with my group and bravely led the futsal team.',
  'Aku ingin lebih sabar saat diskusi dan lebih percaya diri berbicara bahasa Inggris.':
    'I want to be more patient in discussions and more confident speaking English.',
  'Membuat sketsa langkah percobaan di buku catatan lalu mempraktikkannya langsung agar mudah ingat.':
    'Sketching the experiment steps in my notebook and then practising them right away helps me remember.',
  'Menghafal 5 kosakata baru setiap malam dan berani bercerita singkat dalam bahasa Inggris bersama Ayah dan Ibu.':
    'Memorising five new words every night and bravely telling a short story in English with Mom and Dad.',
  'Rafiq menunjukkan inisiatif tinggi dalam proyek STEM dan sangat kooperatif memimpin teman kelompok.':
    'Rafiq shows great initiative in STEM projects and cooperates well when leading his group.',
  'Koordinasi gerak dan sportivitas futsal sangat menonjol.':
    'His movement coordination and sportsmanship in futsal stand out.',
  'Di rumah Rafiq rajin murajaah setelah Maghrib dan antusias bercerita tentang eksperimen kelas.':
    'At home, Rafiq diligently reviews his memorisation after Maghrib and eagerly shares about class experiments.',
  'Memiliki daya kepemimpinan alami yang hangat dan mampu merangkul teman yang pendiam.':
    'Has warm, natural leadership and knows how to include quieter friends.',
  'Aku senang bisa menyelesaikan target hafalan surat pilihan dengan lancar.':
    'I am happy that I could complete my memorisation target for the selected chapters smoothly.',
  'Aku ingin lebih berani memimpin presentasi kelompok di depan kelas.':
    'I want to be braver at leading a group presentation in front of the class.',
  'Menyimak bacaan murottal setiap pagi dan mengulang ayat 3 kali setelah shalat Maghrib.':
    'Listening to Qur’an recitation every morning and repeating the verses three times after Maghrib prayer.',
  'Mengerjakan 3 soal cerita pecahan setiap sore dan bertanya ke Pak Budi jika ada langkah yang membingungkan.':
    'Solving three fraction word problems every afternoon and asking Pak Budi when a step is unclear.',
  'Aisyah sangat tekun, teliti, dan menjadi teladan empati di Kelas 4A.':
    'Aisyah is diligent, careful, and an empathy role model in Grade 4A.',
  'Bacaan makhraj dan adab terhadap Al-Qur’an sangat baik dan konsisten.':
    'Her recitation pronunciation and respect for the Qur’an are excellent and consistent.',
  'Kepekaan sosial dan ketenangan emosi Aisyah sangat membantu menciptakan suasana kelas yang nyaman.':
    'Aisyah’s social sensitivity and calm emotions help create a comfortable classroom atmosphere.',
  'Bima sangat analitis pada pelajaran sains, perlu pengingat lembut agar fokus tidak mudah terpecah.':
    'Bima is very analytical in science; a gentle reminder helps keep his focus steady.',
  'Rasa ingin tahu Bima sangat tinggi dan memicu diskusi kelas yang bermakna.':
    'Bima’s curiosity is very high and sparks meaningful class discussions.',
  'Buku komik dwibahasa karyaku dipajang di mading sekolah!':
    'My bilingual comic book was displayed on the school notice board!',
  'Aku ingin berlatih menghafal tabel perkalian lebih cepat.':
    'I want to practise memorising the multiplication table faster.',
  'Mengamati warna dan bentuk di sekitar lalu mencoba menggambar ulang sambil mendengarkan cerita.':
    'Observing colours and shapes around me, then trying to redraw them while listening to a story.',
  'Bermain kartu perkalian 10 menit setiap hari sepulang sekolah agar lebih cepat dan teliti.':
    'Playing multiplication cards for ten minutes every day after school to become faster and more accurate.',
  'Nadia sangat ekspresif dan percaya diri dalam presentasi bilingual.':
    'Nadia is expressive and confident in bilingual presentations.',
  'Kreativitas visual dan keterampilan komunikasi Nadia menonjol dalam kerja tim.':
    'Nadia’s visual creativity and communication skills stand out in teamwork.',
  'Tanaman bungaku di kebun kelas berbunga mekar dan aku rajin menyiramnya.':
    'The flowers I planted in the class garden are blooming and I water them regularly.',
  'Aku mau belajar membaca cerita bahasa Inggris yang lebih panjang.':
    'I want to learn to read longer English stories.',
  'Membaca buku cerita bergambar dengan suara nyaring agar lancar memahami isi ceritanya.':
    'Reading picture storybooks aloud so I can understand the story smoothly.',
  'Menonton lagu anak berbahasa Inggris dan menuliskan kata-kata baru di buku tempelku.':
    'Watching English children’s songs and writing new words in my scrapbook.',
  'Kaila sangat penyayang dan rajin membantu menyiram tanaman setiap pagi.':
    'Kaila is caring and diligently helps water the plants every morning.',
  'Keceriaan dan empati Kaila membawa energi positif bagi teman-teman Kelas 2B.':
    'Kaila’s cheerfulness and empathy bring positive energy to her Grade 2B friends.',
  'IPAS (Sains & Sosial)': 'Science & Social Studies (IPAS)',
  "Al-Qur'an / Mengaji": 'Qur’an / Recitation',
  Matematika: 'Mathematics',
  'Bahasa Inggris': 'English',
  'Bahasa Indonesia': 'Indonesian',
  'Seni Budaya & Prakarya': 'Arts & Crafts',
};

export const tf = (text: string | null | undefined, language: PresentationLanguage): string => {
  if (!text) return '';
  if (language === 'id') return text;
  return FREE_TEXT_EN[text] ?? text;
};

export const translateAspect = <
  T extends { id: string; name: string; childFriendlyName: string; description: string }
>(
  aspect: T,
  language: PresentationLanguage
): T => {
  if (language === 'id') return aspect;
  const translated = ASPECT_EN[aspect.id];
  if (!translated) return aspect;
  return { ...aspect, ...translated };
};

export const translateIndicatorName = (
  code: string,
  name: string,
  language: PresentationLanguage
): string => (language === 'en' ? INDICATOR_EN[code] ?? name : name);

export const translateMood = (
  mood: { id: StudentMood; label: string; description: string },
  language: PresentationLanguage
): { label: string; description: string } => {
  if (language === 'id') return { label: mood.label, description: mood.description };
  return MOOD_EN[mood.id] ?? { label: mood.label, description: mood.description };
};

export const translateEvaluator = (
  role: AdultEvaluatorRole,
  label: string,
  language: PresentationLanguage
): string => (language === 'en' ? EVALUATOR_EN[role] ?? label : label);

export const translatePredicate = (
  predicate: string | null,
  language: PresentationLanguage
): string | null => {
  if (!predicate) return null;
  if (language === 'id') return predicate;
  const map: Record<string, string> = {
    Defisit: 'Needs Support',
    'Perlu Pendampingan': 'Needs Support',
    Belum: 'Not yet',
  };
  return map[predicate] ?? predicate;
};

export const translatePeriodLabel = (
  label: string,
  language: PresentationLanguage
): string => (language === 'en' ? label.replace(/^Triwulan\s+(\d)/, 'Term $1') : label);

export const presentationLocale = (language: PresentationLanguage): string =>
  language === 'en' ? 'en-US' : 'id-ID';
