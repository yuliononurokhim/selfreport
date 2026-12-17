import React, { useEffect, useState } from 'react';
import {
  BookHeart,
  BookOpenCheck,
  Calendar,
  Camera,
  ClipboardCheck,
  Compass,
  Heart,
  Lightbulb,
  PenLine,
  Presentation,
  Printer,
  Save,
  Sparkles,
  Star,
  Target,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../context/AppStateContext';
import { SD_SUBJECT_SUGGESTIONS } from '../../data/seedData';
import { NavSectionId } from '../../types/slc';
import { AspectCalculationResult, getPredicateBadgeStyle } from '../../utils/calculationEngine';
import { getEffectiveAssignmentForStudent } from '../../utils/assignmentUtils';
import { formatDisplayScore } from '../../utils/scoreDisplay';
import { getStudentTheme } from '../../utils/imageUpload';
import { ModalDialog } from '../ModalDialog';
import { SNAPPY_EASE, SPRING_TACTILE } from '../MotionPrimitives';
import { StudentAvatar } from '../StudentAvatar';
import { TeacherProgressSummary } from '../TeacherProgressSummary';

interface StudentHomeViewProps {
  onNavigate: (section: NavSectionId) => void;
  onStartPresentation: () => void;
  onOpenPrint: () => void;
}

const ASPECT_CARD_GRADIENTS = [
  'from-[#1d63f5] to-[#0d3bb5]',
  'from-[#16b864] to-[#0a7b40]',
  'from-[#7232f7] to-[#4613b8]',
  'from-[#ff8800] to-[#d9480f]',
  'from-[#0ea5e9] to-[#0369a1]',
  'from-[#ec4899] to-[#be185d]',
  'from-[#14b8a6] to-[#0f766e]',
  'from-[#6366f1] to-[#4338ca]',
  'from-[#f59e0b] to-[#b45309]',
];

export const StudentHomeView: React.FC<StudentHomeViewProps> = ({
  onNavigate,
  onStartPresentation,
  onOpenPrint,
}) => {
  const {
    state,
    currentStudentUser,
    activePeriod,
    getStudentCalculation,
    setStudentReflection,
    isReportLocked,
  } = useAppState();
  const [selectedAspectResult, setSelectedAspectResult] =
    useState<AspectCalculationResult | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState<boolean>(false);

  const currentRecord = currentStudentUser
    ? state.assessments.find(
        (a) =>
          a.studentId === currentStudentUser.id &&
          a.periodId === state.activePeriodId
      )
    : undefined;

  const currentReflection = currentRecord?.studentReflection;
  const [draftFavSubject, setDraftFavSubject] = useState<string>(
    currentReflection?.favoriteSubject ?? ''
  );
  const [draftFavTips, setDraftFavTips] = useState<string>(
    currentReflection?.favoriteSubjectTips ?? ''
  );
  const [draftChalSubject, setDraftChalSubject] = useState<string>(
    currentReflection?.challengingSubject ?? ''
  );
  const [draftChalPlan, setDraftChalPlan] = useState<string>(
    currentReflection?.challengePlan ?? ''
  );

  useEffect(() => {
    setDraftFavSubject(currentReflection?.favoriteSubject ?? '');
    setDraftFavTips(currentReflection?.favoriteSubjectTips ?? '');
    setDraftChalSubject(currentReflection?.challengingSubject ?? '');
    setDraftChalPlan(currentReflection?.challengePlan ?? '');
  }, [
    currentStudentUser?.id,
    state.activePeriodId,
    currentReflection?.favoriteSubject,
    currentReflection?.favoriteSubjectTips,
    currentReflection?.challengingSubject,
    currentReflection?.challengePlan,
  ]);

  if (!currentStudentUser) return null;

  const isLocked = isReportLocked(currentStudentUser.className);
  const handleSaveSubjectMap = (e: React.FormEvent) => {
    e.preventDefault();
    setStudentReflection(currentStudentUser.id, {
      proudOf: currentReflection?.proudOf ?? '',
      nextGoal: currentReflection?.nextGoal ?? '',
      favoriteSubject: draftFavSubject.trim(),
      favoriteSubjectTips: draftFavTips.trim(),
      challengingSubject: draftChalSubject.trim(),
      challengePlan: draftChalPlan.trim(),
    });
    setSubjectModalOpen(false);
  };

  const calculation = getStudentCalculation(
    currentStudentUser.id,
    state.activePeriodId,
    'siswa'
  );
  // Ikuti penugasan massal per peran Murid (fallback ke data lama).
  const assignedAspectIds = getEffectiveAssignmentForStudent(
    currentStudentUser,
    state.roleAspectAssignments
  );
  const visibleAspectResults = assignedAspectIds?.length
    ? calculation.aspectResults.filter((ar) =>
        assignedAspectIds.includes(ar.aspect.id)
      )
    : calculation.aspectResults;
  const overallScore = calculation.numericScore;
  const overallBadge = getPredicateBadgeStyle(calculation.predicate);
  const studentTheme = getStudentTheme(currentStudentUser.bannerTheme);

  return (
    <div className="space-y-6">
      {/* Cheerful Hero Welcome Card */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, ease: SNAPPY_EASE }}
        className="surface-card p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('student_profile')}
              title="Ubah Foto & Profilku"
              aria-label="Ubah Foto & Profilku"
              className="relative group shrink-0 cursor-pointer"
            >
              <StudentAvatar
                src={currentStudentUser.avatarUrl}
                name={currentStudentUser.name}
                sizeClass="w-20 h-20 rounded-2xl"
              />
              <span
                className={`absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl bg-gradient-to-br ${studentTheme.gradientClass} text-white flex items-center justify-center shadow-md border-2 border-white group-hover:scale-110 transition-transform`}
              >
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>
            <div>
              <div className={`inline-flex items-center gap-1.5 text-xs font-bold ${studentTheme.badgeTextClass}`}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Kelas {currentStudentUser.className} · {activePeriod.label}</span>
              </div>
              <h2 className="mt-1 text-2xl font-display font-extrabold text-[#0d1636]">
                Halo, {currentStudentUser.nickname}!
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Hobi favoritku: <span className="font-bold text-slate-800">{currentStudentUser.hobby}</span>
              </p>
            </div>
          </div>

          <div
            className={`btn-sheen p-4 rounded-2xl bg-gradient-to-br ${studentTheme.gradientClass} text-white text-center sm:text-right shrink-0 ${studentTheme.shadowClass}`}
          >
            <div className="text-xs font-bold text-white/85">
              Skor Bintang {activePeriod.label}
            </div>
            <div className="mt-1 flex items-center justify-center sm:justify-end gap-1.5">
              <Star className="w-5 h-5 text-amber-300 fill-amber-300" />
              <span className="text-2xl font-mono font-extrabold text-white tabular-nums">
                {formatDisplayScore(overallScore)}
              </span>
              <span className="text-xs text-white/80">/ 100</span>
            </div>
            {calculation.predicate && (
              <div className={`mt-1.5 inline-block px-2.5 py-0.5 rounded-md border text-xs font-bold ${overallBadge.bg} ${overallBadge.text} ${overallBadge.border}`}>
                {calculation.predicate}
              </div>
            )}
          </div>
        </div>

        <div className={`mt-5 p-4 rounded-2xl ${studentTheme.softBgClass} border ${studentTheme.borderClass} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
          <div className="flex items-start gap-3">
            <Heart className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#0d1636]">Motto Belajarku</div>
              <p className="text-sm text-slate-700 mt-0.5">
                &ldquo;{currentStudentUser.quote}&rdquo;
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => onNavigate('student_profile')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-[#0d1636] bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-4 h-4 text-[#1d63f5]" />
              <span>Ganti Foto &amp; Tema</span>
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={onStartPresentation}
              className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl shadow-[0_8px_18px_-6px_rgba(22,184,100,0.55)] cursor-pointer whitespace-nowrap"
            >
              <Presentation className="w-4 h-4" />
              <span>Mulai Presentasi</span>
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={onOpenPrint}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Rapor</span>
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* 9 Aspek Hebatku */}
      <section className="surface-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-display font-bold text-[#0d1636]">
              9 Aspek Hebatku di {activePeriod.label}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Mengenal 9 bidang pertumbuhan diriku sebelum acara Student-Led Conference
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => onNavigate('assessment')}
              className="btn-sheen inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-sm cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Isi Refleksi Diriku</span>
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => onNavigate('rubric')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#1d63f5] bg-[#f4f7fe] hover:bg-sky-100/80 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>Pelajari 32 Indikator</span>
            </motion.button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleAspectResults.map((aspectResult, idx) => {
            const { aspect, numericScore, predicate } = aspectResult;
            const starsCount = numericScore !== null ? Math.round(numericScore) : 0;
            const style = getPredicateBadgeStyle(predicate);
            const grad = ASPECT_CARD_GRADIENTS[idx % ASPECT_CARD_GRADIENTS.length];
            return (
              <motion.button
                key={aspect.id}
                type="button"
                onClick={() => setSelectedAspectResult(aspectResult)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.03, ease: SNAPPY_EASE }}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                className="rounded-2xl bg-[#f8faff] border border-slate-200/85 hover:border-[#1d63f5]/45 hover:shadow-sm overflow-hidden flex flex-col justify-between text-left cursor-pointer"
              >
                <div className={`w-full px-4 py-2.5 bg-gradient-to-r ${grad} text-white flex items-center justify-between`}>
                  <span className="font-mono text-xs font-bold tracking-wide">
                    ASPEK 0{aspect.order} · {aspect.name}
                  </span>
                  <span className="font-mono text-xs font-extrabold tabular-nums">
                    {formatDisplayScore(numericScore)}
                  </span>
                </div>

                <div className="w-full p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-display font-bold text-[#0d1636]">
                      {aspect.childFriendlyName}
                    </h4>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      {aspect.description}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5" aria-label={`Skor ${formatDisplayScore(numericScore)} dari 100`}>
                      {[1, 2, 3, 4, 5].map((starIdx) => (
                        <Star
                          key={starIdx}
                          className={`w-4 h-4 ${
                            starIdx <= starsCount
                              ? 'text-amber-500 fill-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                    {predicate && (
                      <span className={`px-2 py-0.5 rounded-md border text-xs font-bold ${style.bg} ${style.text} ${style.border}`}>
                        {predicate}
                      </span>
                    )}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section className="surface-card p-6">
        <TeacherProgressSummary
          state={state}
          student={currentStudentUser}
          periodId={state.activePeriodId}
        />
      </section>

      {/* Peta Mata Pelajaran Kesukaan & Kendala */}
      <section className="surface-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-display font-bold text-[#0d1636]">
              Peta Mata Pelajaranku ({activePeriod.label})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Pelajaran kesukaan &amp; kiat memahaminya, serta pelajaran kendala &amp; rencanaku untuk tampil di Presentasi SLC
            </p>
          </div>
          {!isLocked && (
            <motion.button
              type="button"
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={() => setSubjectModalOpen(true)}
              className="btn-sheen inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl shadow-sm cursor-pointer"
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Isi / Ubah Peta Belajar</span>
            </motion.button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <BookHeart className="w-4 h-4 text-emerald-600" />
              <span>Mata Pelajaran Kesukaanku</span>
            </div>
            <div className="text-base font-display font-bold text-[#0d1636]">
              {currentReflection?.favoriteSubject || 'Belum diisi — klik tombol Isi di atas'}
            </div>
            <div className="pt-2 border-t border-emerald-200/70 text-xs text-slate-700 leading-relaxed">
              <span className="inline-flex items-center gap-1 font-bold text-emerald-900 mr-1">
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                Kiatku memahami:
              </span>
              {currentReflection?.favoriteSubjectTips ||
                'Tuliskan tips atau cara belajarmu agar mudah memahami pelajaran ini.'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-orange-900">
              <Compass className="w-4 h-4 text-orange-600" />
              <span>Subjek yang Masih Menjadi Kendala</span>
            </div>
            <div className="text-base font-display font-bold text-[#0d1636]">
              {currentReflection?.challengingSubject || 'Belum diisi — klik tombol Isi di atas'}
            </div>
            <div className="pt-2 border-t border-orange-200/70 text-xs text-slate-700 leading-relaxed">
              <span className="inline-flex items-center gap-1 font-bold text-orange-900 mr-1">
                <Target className="w-3.5 h-3.5 text-orange-600" />
                Rencana mengatasinya:
              </span>
              {currentReflection?.challengePlan ||
                'Tuliskan langkah atau rencana belajarmu untuk mengatasi kendala ini.'}
            </div>
          </div>
        </div>
      </section>

      {/* SLC Schedule Info */}
      <section className="surface-card p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-[#0d1636]">
              Jadwal Student-Led Conference (SLC) {activePeriod.label}
            </div>
            <div className="text-xs text-slate-600">
              Tanggal pelaksanaan: {activePeriod.slcSchedule} · Klik &ldquo;Mulai Presentasi&rdquo; untuk berlatih atau tampil bersama Ayah &amp; Ibu.
            </div>
          </div>
        </div>
      </section>

      {/* Modal Isi / Edit Peta Mata Pelajaran */}
      <ModalDialog
        open={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title="Isi Peta Mata Pelajaranku"
        subtitle="Ceritakan pelajaran kesukaanmu dan rencanamu mengatasi tantangan belajar"
        icon={<BookHeart className="w-5 h-5" />}
        tone="blue"
        size="lg"
      >
        <form onSubmit={handleSaveSubjectMap} className="space-y-5">
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
            <label
              htmlFor="home-fav-subject"
              className="block text-xs font-bold text-emerald-950"
            >
              1. Subjek Mata Pelajaran Kesukaanku
            </label>
            <input
              id="home-fav-subject"
              type="text"
              required
              value={draftFavSubject}
              onChange={(e) => setDraftFavSubject(e.target.value)}
              placeholder="Contoh: Matematika / IPAS / Bahasa Inggris"
              className="w-full px-3.5 py-2 text-sm bg-white border border-emerald-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {SD_SUBJECT_SUGGESTIONS.slice(0, 6).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setDraftFavSubject(subj)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    draftFavSubject === subj
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
            <label
              htmlFor="home-fav-tips"
              className="block text-xs font-bold text-emerald-950 pt-1"
            >
              Tips atau Kiat-Kiatku Memahami Subjek Ini
            </label>
            <textarea
              id="home-fav-tips"
              rows={2}
              required
              value={draftFavTips}
              onChange={(e) => setDraftFavTips(e.target.value)}
              placeholder="Contoh: Membuat catatan gambar dan mencoba praktik langsung..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-emerald-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="p-4 rounded-2xl bg-orange-50/70 border border-orange-200 space-y-3">
            <label
              htmlFor="home-chal-subject"
              className="block text-xs font-bold text-orange-950"
            >
              2. Subjek yang Masih Menjadi Kendala
            </label>
            <input
              id="home-chal-subject"
              type="text"
              required
              value={draftChalSubject}
              onChange={(e) => setDraftChalSubject(e.target.value)}
              placeholder="Contoh: Bahasa Inggris / Pecahan Matematika"
              className="w-full px-3.5 py-2 text-sm bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {SD_SUBJECT_SUGGESTIONS.slice(0, 6).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setDraftChalSubject(subj)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    draftChalSubject === subj
                      ? 'bg-orange-600 text-white border-orange-600'
                      : 'bg-white text-orange-900 border-orange-200 hover:bg-orange-100'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
            <label
              htmlFor="home-chal-plan"
              className="block text-xs font-bold text-orange-950 pt-1"
            >
              Rencanaku untuk Mengatasi Kendala Tersebut
            </label>
            <textarea
              id="home-chal-plan"
              rows={2}
              required
              value={draftChalPlan}
              onChange={(e) => setDraftChalPlan(e.target.value)}
              placeholder="Contoh: Berlatih 15 menit setiap sore dan bertanya ke guru jika belum paham..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSubjectModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              className="btn-sheen inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#16b864] to-[#0d9448] rounded-xl cursor-pointer shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Peta Belajar</span>
            </motion.button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Detail Aspek Hebatku */}
      <ModalDialog
        open={Boolean(selectedAspectResult)}
        onClose={() => setSelectedAspectResult(null)}
        title={
          selectedAspectResult
            ? `Aspek 0${selectedAspectResult.aspect.order}: ${selectedAspectResult.aspect.childFriendlyName}`
            : ''
        }
        subtitle={
          selectedAspectResult
            ? `${selectedAspectResult.aspect.name} · ${selectedAspectResult.indicatorResults.length} Indikator Keberhasilan`
            : undefined
        }
        icon={<Star className="w-5 h-5" />}
        tone="blue"
        size="lg"
        footer={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedAspectResult(null);
                onNavigate('assessment');
              }}
              className="px-4 py-2 text-xs font-bold text-[#1d63f5] bg-[#f4f7fe] hover:bg-sky-100 rounded-xl cursor-pointer"
            >
              Isi Refleksi Diri
            </button>
            <button
              type="button"
              onClick={() => setSelectedAspectResult(null)}
              className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#1d63f5] to-[#4f46e5] rounded-xl cursor-pointer"
            >
              Tutup
            </button>
          </div>
        }
      >
        {selectedAspectResult && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#f4f7fe] border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed flex-1">
                {selectedAspectResult.aspect.description}
              </p>
              <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-right shrink-0">
                <div className="text-[11px] font-semibold text-slate-500">
                  Skor Aspek
                </div>
                <div className="font-mono text-lg font-extrabold text-[#1d63f5] tabular-nums">
                  {formatDisplayScore(selectedAspectResult.numericScore) !== '—'
                    ? `${formatDisplayScore(selectedAspectResult.numericScore)} / 100`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {selectedAspectResult.indicatorResults.map((ind) => {
                const badge = getPredicateBadgeStyle(ind.predicate);
                const meta = selectedAspectResult.aspect.indicators.find(
                  (item) => item.code === ind.code
                );
                return (
                  <div
                    key={ind.code}
                    className="p-3.5 rounded-xl bg-[#f8faff] border border-slate-200/80 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                          {ind.code}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {ind.name}
                        </span>
                      </div>
                      {meta?.description && (
                        <p className="mt-1 text-xs text-slate-600">{meta.description}</p>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-xs font-bold shrink-0 ${badge.bg} ${badge.text} ${badge.border}`}
                    >
                      {ind.predicate ?? 'Belum Dinilai'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
