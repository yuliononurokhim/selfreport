import React from 'react';
import {
  Award,
  BookHeart,
  CheckCircle2,
  Compass,
  Lightbulb,
  Lock,
  Sparkles,
  Target,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppState } from '../../../context/AppStateContext';
import {
  MASTER_ASPECTS,
  SD_SUBJECT_SUGGESTIONS,
  STUDENT_ASPECT_REFLECTIONS,
} from '../../../data/seedData';
import { RatingLevel } from '../../../types/slc';
import { filterAspectsByAssignment, getEffectiveAssignmentForStudent } from '../../../utils/assignmentUtils';
import { formatScaleScore } from '../../../utils/scoreDisplay';
import { SNAPPY_EASE, SPRING_TACTILE } from '../../MotionPrimitives';
import { StudentAvatar } from '../../StudentAvatar';
import { TeacherProgressSummary } from '../../TeacherProgressSummary';

interface ExpressionOption {
  level: RatingLevel;
  score: 1 | 2 | 3 | 4 | 5;
  label: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}

const EXPRESSION_OPTIONS: ExpressionOption[] = [
  {
    level: 'Defisit',
    score: 1,
    label: 'Perlu Dibantu',
    activeBg: 'bg-rose-100',
    activeBorder: 'border-rose-400',
    activeText: 'text-rose-900',
  },
  {
    level: 'C',
    score: 2,
    label: 'Mulai Bisa',
    activeBg: 'bg-orange-100',
    activeBorder: 'border-orange-400',
    activeText: 'text-orange-900',
  },
  {
    level: 'B',
    score: 3,
    label: 'Cukup Baik',
    activeBg: 'bg-amber-100',
    activeBorder: 'border-amber-400',
    activeText: 'text-amber-900',
  },
  {
    level: 'A',
    score: 4,
    label: 'Hebat!',
    activeBg: 'bg-sky-100',
    activeBorder: 'border-sky-400',
    activeText: 'text-sky-900',
  },
  {
    level: 'Exceptional',
    score: 5,
    label: 'Luar Biasa!',
    activeBg: 'bg-emerald-100',
    activeBorder: 'border-emerald-400',
    activeText: 'text-emerald-900',
  },
];

const ExpressionFaceSvg: React.FC<{ score: 1 | 2 | 3 | 4 | 5; active: boolean }> = ({
  score,
  active,
}) => {
  const strokeColor = active ? '#0f172a' : '#64748b';
  const fillColors: Record<number, string> = {
    1: active ? '#fecdd3' : '#f8fafc',
    2: active ? '#fed7aa' : '#f8fafc',
    3: active ? '#fde68a' : '#f8fafc',
    4: active ? '#bae6fd' : '#f8fafc',
    5: active ? '#a7f3d0' : '#f8fafc',
  };

  return (
    <svg
      viewBox="0 0 40 40"
      className="w-9 h-9 mx-auto"
      aria-hidden="true"
    >
      <circle
        cx="20"
        cy="20"
        r="17"
        fill={fillColors[score]}
        stroke={strokeColor}
        strokeWidth="2.2"
      />
      {score === 5 ? (
        <>
          <path
            d="M12 16 L14 13 L16 16"
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M24 16 L26 13 L28 16"
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle cx="14.5" cy="15.5" r="1.8" fill={strokeColor} />
          <circle cx="25.5" cy="15.5" r="1.8" fill={strokeColor} />
        </>
      )}

      {score === 1 && (
        <path
          d="M14 27 Q20 22 26 27"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      {score === 2 && (
        <line
          x1="14.5"
          y1="25.5"
          x2="25.5"
          y2="25.5"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      {score === 3 && (
        <path
          d="M14.5 24.5 Q20 28 25.5 24.5"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      {score === 4 && (
        <path
          d="M13.5 23.5 Q20 29.5 26.5 23.5"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
      {score === 5 && (
        <path
          d="M13 23 Q20 31 27 23 Z"
          fill="#ffffff"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export const StudentSelfAssessmentView: React.FC = () => {
  const {
    state,
    currentStudentUser,
    activePeriod,
    setStudentAspectSelfScore,
    setStudentReflection,
    isReportLocked,
  } = useAppState();

  if (!currentStudentUser) return null;

  const locked = isReportLocked(currentStudentUser.className);
  const record = state.assessments.find(
    (a) =>
      a.studentId === currentStudentUser.id &&
      a.periodId === state.activePeriodId
  );

  const aspectSelfScores = record?.aspectSelfScores ?? {};
  const reflection = {
    proudOf: record?.studentReflection?.proudOf ?? '',
    nextGoal: record?.studentReflection?.nextGoal ?? '',
    favoriteSubject: record?.studentReflection?.favoriteSubject ?? '',
    favoriteSubjectTips: record?.studentReflection?.favoriteSubjectTips ?? '',
    challengingSubject: record?.studentReflection?.challengingSubject ?? '',
    challengePlan: record?.studentReflection?.challengePlan ?? '',
  };
  // Penugasan massal per peran Murid (fallback ke penugasan siswa lama).
  const assignmentIds = getEffectiveAssignmentForStudent(
    currentStudentUser,
    state.roleAspectAssignments
  );
  const assignedAspects = filterAspectsByAssignment(MASTER_ASPECTS, assignmentIds);
  const answeredCount = assignedAspects.filter((a) =>
    Boolean(aspectSelfScores[a.id])
  ).length;

  return (
    <div className="space-y-6">
      {/* Cheerful Banner */}
      <section className="surface-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <StudentAvatar
              src={currentStudentUser.avatarUrl}
              name={currentStudentUser.name}
              sizeClass="w-16 h-16"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1d63f5]">
                <Sparkles className="w-4 h-4" />
                <span>Refleksi Diri {activePeriod.label} · Kelas {currentStudentUser.className}</span>
              </div>
              <h2 className="mt-1 text-xl sm:text-2xl font-display font-extrabold text-[#0d1636]">
                Ceritakan Perasaanmu, {currentStudentUser.nickname}!
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Pilih gambar wajah yang paling menggambarkan dirimu (skala 100: 20, 40, 60, 80, 100). Jawabanmu tidak masuk nilai angka guru (0%), tapi jadi bahan seru saat acara Student-Led Conference!
              </p>
              {assignedAspects.length < MASTER_ASPECTS.length && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1d63f5] bg-sky-50 border border-sky-200 rounded-lg px-2.5 py-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  {assignedAspects.length} kartu refleksi sesuai tugas dari Admin Sekolah.
                </p>
              )}
            </div>
          </div>

          <div className="btn-sheen px-5 py-3.5 rounded-2xl bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white text-center shrink-0 shadow-md">
            <div className="text-xs font-bold text-white/85">
              Kartu Terjawab
            </div>
            <div className="mt-0.5 font-mono text-2xl font-extrabold tabular-nums">
              {answeredCount} / {assignedAspects.length}
            </div>
          </div>
        </div>
      </section>

      {locked && (
        <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Rapor Triwulan Kelas {currentStudentUser.className} sudah diterbitkan oleh Guru Kelas, jadi refleksimu sudah tersimpan rapi.
          </span>
        </div>
      )}

      <section className="surface-card p-6">
        <TeacherProgressSummary
          state={state}
          student={currentStudentUser}
          periodId={state.activePeriodId}
        />
      </section>

      {/* 9 Simple Child-Friendly Reflection Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {assignedAspects.map((aspect, idx) => {
          const cardTheme = STUDENT_ASPECT_REFLECTIONS[aspect.id];
          const selectedLevel = aspectSelfScores[aspect.id];

          return (
            <motion.div
              key={aspect.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.03, ease: SNAPPY_EASE }}
              className={`rounded-2xl border p-5 space-y-4 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)] ${cardTheme.cardBg} ${cardTheme.cardBorder}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold ${cardTheme.badgeBg} ${cardTheme.badgeText}`}
                  >
                    {cardTheme.title}
                  </span>
                  <p className="mt-2.5 text-sm font-bold text-slate-900 leading-snug">
                    {cardTheme.question}
                  </p>
                </div>
                {selectedLevel && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
              </div>

              <div className="grid grid-cols-5 gap-2">
                {EXPRESSION_OPTIONS.map((opt) => {
                  const isActive = selectedLevel === opt.level;
                  return (
                    <motion.button
                      key={opt.level}
                      type="button"
                      whileHover={locked ? undefined : { y: -2 }}
                      whileTap={locked ? undefined : { scale: 0.9 }}
                      transition={SPRING_TACTILE}
                      disabled={locked}
                      onClick={() =>
                        setStudentAspectSelfScore(
                          currentStudentUser.id,
                          aspect.id,
                          opt.level
                        )
                      }
                      className={`p-2 rounded-xl border-2 text-center transition-colors flex flex-col items-center gap-1.5 ${
                        locked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'
                      } ${
                        isActive
                          ? `${opt.activeBg} ${opt.activeBorder} ${opt.activeText} shadow-sm scale-[1.04]`
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <ExpressionFaceSvg score={opt.score} active={isActive} />
                      <span className="text-[11px] font-bold leading-tight">
                        {opt.label}
                      </span>
                      <span className="font-mono text-[10px] font-extrabold text-current opacity-80">
                        {formatScaleScore(opt.score)}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* 2 Reflection Text Boxes */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-display font-bold text-[#0d1636]">
              Cerita Refleksi Triwulanku
            </h3>
            <p className="text-xs text-slate-500">
              Tulisanmu otomatis tersimpan untuk dipresentasikan kepada Ayah &amp; Ibu
            </p>
          </div>
          <span className="text-xs font-bold text-emerald-700">
            Tersimpan Otomatis
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-amber-950">
              <Award className="w-4 h-4 text-amber-600" />
              <span>Hal yang paling aku banggakan triwulan ini</span>
            </label>
            <textarea
              rows={3}
              disabled={locked}
              value={reflection.proudOf}
              onChange={(e) =>
                setStudentReflection(currentStudentUser.id, {
                  ...reflection,
                  proudOf: e.target.value,
                })
              }
              placeholder="Contoh: Aku berhasil membaca buku cerita sampai tamat dan membantu temanku..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-75"
            />
          </div>

          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-sky-950">
              <Target className="w-4 h-4 text-sky-600" />
              <span>Targetku di triwulan depan</span>
            </label>
            <textarea
              rows={3}
              disabled={locked}
              value={reflection.nextGoal}
              onChange={(e) =>
                setStudentReflection(currentStudentUser.id, {
                  ...reflection,
                  nextGoal: e.target.value,
                })
              }
              placeholder="Contoh: Aku ingin lebih sabar menunggu giliran dan rajin latihan berhitung..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-sky-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-75"
            />
          </div>
        </div>
      </section>

      {/* Favorite Subject + Tips & Challenging Subject + Plan */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-display font-bold text-[#0d1636]">
              Peta Mata Pelajaranku: Kesukaan &amp; Rencana Mengatasi Kendala
            </h3>
            <p className="text-xs text-slate-500">
              Bagikan pelajaran yang paling kamu sukai beserta kiatnya, serta pelajaran yang masih menantang dan rencanamu untuk presentasi SLC
            </p>
          </div>
          <span className="text-xs font-bold text-[#1d63f5]">
            Tampil di Slide Presentasi
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card 1: Favorite Subject & Tips */}
          <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#16b864] to-[#0a7b40] text-white flex items-center justify-center shrink-0">
                <BookHeart className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-display font-bold text-emerald-950">
                  Subjek Mata Pelajaran Kesukaanku
                </h4>
                <p className="text-[11px] text-emerald-800">
                  Pilih atau ketik pelajaran yang paling kamu senangi
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="fav-subject-input"
                className="block text-xs font-bold text-emerald-950 mb-1.5"
              >
                Nama Mata Pelajaran Kesukaan
              </label>
              <input
                id="fav-subject-input"
                type="text"
                disabled={locked}
                value={reflection.favoriteSubject}
                onChange={(e) =>
                  setStudentReflection(currentStudentUser.id, {
                    ...reflection,
                    favoriteSubject: e.target.value,
                  })
                }
                placeholder="Contoh: Matematika / IPAS / Bahasa Inggris"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-emerald-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-75"
              />
              {!locked && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SD_SUBJECT_SUGGESTIONS.slice(0, 6).map((subj) => {
                    const active = reflection.favoriteSubject === subj;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() =>
                          setStudentReflection(currentStudentUser.id, {
                            ...reflection,
                            favoriteSubject: subj,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-100/70'
                        }`}
                      >
                        {subj}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="fav-subject-tips"
                className="flex items-center gap-1.5 text-xs font-bold text-emerald-950 mb-1.5"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                <span>Tips / Kiat-Kiatku Memahami Subjek Ini</span>
              </label>
              <textarea
                id="fav-subject-tips"
                rows={3}
                disabled={locked}
                value={reflection.favoriteSubjectTips}
                onChange={(e) =>
                  setStudentReflection(currentStudentUser.id, {
                    ...reflection,
                    favoriteSubjectTips: e.target.value,
                  })
                }
                placeholder="Contoh: Aku suka membuat catatan warna-warni dan mencoba soal latihan bersama teman..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-emerald-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-75"
              />
            </div>
          </div>

          {/* Card 2: Challenging Subject & Action Plan */}
          <div className="p-5 rounded-2xl bg-orange-50/60 border border-orange-200 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff8800] to-[#d9480f] text-white flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-display font-bold text-orange-950">
                  Subjek yang Masih Menjadi Kendala
                </h4>
                <p className="text-[11px] text-orange-800">
                  Pilih atau ketik pelajaran yang masih terasa menantang
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="challenge-subject-input"
                className="block text-xs font-bold text-orange-950 mb-1.5"
              >
                Nama Mata Pelajaran yang Menjadi Kendala
              </label>
              <input
                id="challenge-subject-input"
                type="text"
                disabled={locked}
                value={reflection.challengingSubject}
                onChange={(e) =>
                  setStudentReflection(currentStudentUser.id, {
                    ...reflection,
                    challengingSubject: e.target.value,
                  })
                }
                placeholder="Contoh: Bahasa Inggris / Pecahan Matematika"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-75"
              />
              {!locked && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SD_SUBJECT_SUGGESTIONS.slice(0, 6).map((subj) => {
                    const active = reflection.challengingSubject === subj;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() =>
                          setStudentReflection(currentStudentUser.id, {
                            ...reflection,
                            challengingSubject: subj,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'bg-white text-orange-900 border-orange-200 hover:bg-orange-100/70'
                        }`}
                      >
                        {subj}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="challenge-plan-input"
                className="flex items-center gap-1.5 text-xs font-bold text-orange-950 mb-1.5"
              >
                <Target className="w-3.5 h-3.5 text-orange-600" />
                <span>Rencanaku untuk Mengatasi Kendala Tersebut</span>
              </label>
              <textarea
                id="challenge-plan-input"
                rows={3}
                disabled={locked}
                value={reflection.challengePlan}
                onChange={(e) =>
                  setStudentReflection(currentStudentUser.id, {
                    ...reflection,
                    challengePlan: e.target.value,
                  })
                }
                placeholder="Contoh: Aku berencana berlatih 15 menit setiap sore dan berani bertanya ke guru saat belum paham..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-orange-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-75"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
