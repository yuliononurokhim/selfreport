import React, { useState } from 'react';
import { BarChart3, Hexagon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PresentationLanguage, tp } from '../../utils/presentationI18n';
import { AnimatedSegmentedTabs, SNAPPY_EASE } from '../MotionPrimitives';

export interface PillarDatum {
  aspectId: string;
  order: number;
  name: string;
  childFriendlyName: string;
  adultScore: number | null;
  studentScore: number | null;
}

interface SlcChartSvgProps {
  data: PillarDatum[];
  language: PresentationLanguage;
}

export const SlcChartSvg: React.FC<SlcChartSvgProps> = ({ data, language }) => {
  const [chartMode, setChartMode] = useState<'bar' | 'radar'>('bar');
  const t = (key: Parameters<typeof tp>[1]) => tp(language, key);

  // Radar SVG geometry
  const size = 460;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 152;
  const levels = [20, 40, 60, 80, 100];
  const angleStep = (Math.PI * 2) / data.length;

  const getPoint = (index: number, value: number, clampToScale = true) => {
    const angle = -Math.PI / 2 + index * angleStep;
    const safeValue = Math.max(
      0,
      clampToScale ? Math.min(100, value) : value
    );
    const r = (safeValue / 100) * maxRadius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const adultPolygonPoints = data
    .map((d, i) => {
      const p = getPoint(i, d.adultScore ?? 0);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const studentPolygonPoints = data
    .map((d, i) => {
      const p = getPoint(i, d.studentScore ?? 0);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="surface-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-display font-bold text-[#0d1636]">
            {t('chartComparisonTitle')}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#1d63f5] inline-block" />
              <span>{t('legendAdult')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#ff8800] inline-block" />
              <span>{t('legendStudent')}</span>
            </span>
          </div>
        </div>

        <AnimatedSegmentedTabs
          layoutId="slc-chart-mode-tabs"
          variant="navy"
          activeId={chartMode}
          onChange={(id) => setChartMode(id as 'bar' | 'radar')}
          items={[
            {
              id: 'bar',
              label: t('viewBar'),
              icon: <BarChart3 className="w-3.5 h-3.5" />,
            },
            {
              id: 'radar',
              label: t('viewRadar'),
              icon: <Hexagon className="w-3.5 h-3.5" />,
            },
          ]}
        />
      </div>

      <AnimatePresence mode="wait">
        {chartMode === 'bar' ? (
          <motion.div
            key="chart-bar"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SNAPPY_EASE }}
            className="w-full overflow-x-auto"
          >
            <svg
              viewBox="0 0 760 400"
              className="w-full min-w-[600px] h-auto"
              role="img"
              aria-label={t('barAria')}
            >
              {[20, 40, 60, 80, 100].map((tick) => {
                const y = 320 - (tick / 100) * 260;
                return (
                  <g key={tick}>
                    <line
                      x1="50"
                      y1={y}
                      x2="735"
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x="38"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 text-[11px] font-mono"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              <line
                x1="50"
                y1="320"
                x2="735"
                y2="320"
                stroke="#94a3b8"
                strokeWidth="1.5"
              />

              {data.map((d, idx) => {
                const groupWidth = 75;
                const startX = 62 + idx * groupWidth;
                const barW = 24;
                const adultVal = d.adultScore ?? 0;
                const studentVal = d.studentScore ?? 0;
                const adultH = (adultVal / 100) * 260;
                const studentH = (studentVal / 100) * 260;
                const adultY = 320 - adultH;
                const studentY = 320 - studentH;

                const shortTitle =
                  d.aspectId === 'islamic_literacy'
                    ? 'ISLAMIC'
                    : d.aspectId === 'inklusivitas'
                    ? language === 'en'
                      ? 'INCLUSIVE'
                      : 'INKLUSIF'
                    : d.name;

                return (
                  <g key={d.aspectId}>
                    <rect
                      x={startX}
                      y={adultY}
                      width={barW}
                      height={Math.max(2, adultH)}
                      rx="5"
                      fill="#1d63f5"
                    />
                    <text
                      x={startX + barW / 2}
                      y={adultY - 6}
                      textAnchor="middle"
                      className="fill-[#0d3bb5] text-[10px] font-mono font-bold"
                    >
                      {d.adultScore !== null ? d.adultScore.toFixed(1) : '—'}
                    </text>

                    <rect
                      x={startX + barW + 4}
                      y={studentY}
                      width={barW}
                      height={Math.max(2, studentH)}
                      rx="5"
                      fill="#ff8800"
                    />
                    <text
                      x={startX + barW + 4 + barW / 2}
                      y={studentY - 6}
                      textAnchor="middle"
                      className="fill-[#d9480f] text-[10px] font-mono font-bold"
                    >
                      {d.studentScore !== null ? d.studentScore.toFixed(1) : '—'}
                    </text>

                    <text
                      x={startX + barW + 2}
                      y="342"
                      textAnchor="middle"
                      className="fill-slate-800 text-[10px] font-bold"
                    >
                      {d.order}. {shortTitle}
                    </text>
                  </g>
                );
              })}
            </svg>
          </motion.div>
        ) : (
          <motion.div
            key="chart-radar"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: SNAPPY_EASE }}
            className="flex flex-col lg:flex-row items-center justify-center gap-8"
          >
            <svg
              viewBox={`0 0 ${size} ${size}`}
              className="w-full max-w-[440px] h-auto"
              role="img"
              aria-label={t('radarAria')}
            >
              {levels.map((lvl) => {
                const pts = data
                  .map((_, i) => {
                    const p = getPoint(i, lvl);
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polygon
                    key={lvl}
                    points={pts}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                );
              })}

              {data.map((d, i) => {
                const outer = getPoint(i, 100);
                const labelPos = getPoint(i, 117, false);
                const shortTitle =
                  d.aspectId === 'islamic_literacy'
                    ? 'ISLAMIC'
                    : d.aspectId === 'inklusivitas'
                    ? language === 'en'
                      ? 'INCLUSIVE'
                      : 'INKLUSIF'
                    : d.name;

                return (
                  <g key={d.aspectId}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="#cbd5e1"
                      strokeWidth="1"
                    />
                    <text
                      x={labelPos.x}
                      y={labelPos.y + 4}
                      textAnchor="middle"
                      className="fill-slate-800 text-[10px] font-bold"
                    >
                      {d.order}. {shortTitle}
                    </text>
                  </g>
                );
              })}

              <polygon
                points={adultPolygonPoints}
                fill="rgba(29, 99, 245, 0.22)"
                stroke="#1d63f5"
                strokeWidth="2.5"
              />

              <polygon
                points={studentPolygonPoints}
                fill="rgba(255, 136, 0, 0.18)"
                stroke="#ff8800"
                strokeWidth="2.5"
                strokeDasharray="5 3"
              />

              {data.map((d, i) => {
                const pa = getPoint(i, d.adultScore ?? 0);
                const ps = getPoint(i, d.studentScore ?? 0);
                return (
                  <g key={`${d.aspectId}-pts`}>
                    {d.adultScore !== null && (
                      <circle cx={pa.x} cy={pa.y} r="4" fill="#1d63f5" />
                    )}
                    {d.studentScore !== null && (
                      <circle cx={ps.x} cy={ps.y} r="4" fill="#ff8800" />
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="w-full max-w-sm space-y-2">
              {data.map((d) => (
                <div
                  key={d.aspectId}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#f8faff] border border-slate-200/80 text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {d.order}. {d.childFriendlyName}
                  </span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-[#1d63f5] font-bold">
                      {t('radarAdultShort')} {d.adultScore !== null ? d.adultScore.toFixed(2) : '—'}
                    </span>
                    <span className="text-[#d9480f] font-bold">
                      {t('radarStudentShort')} {d.studentScore !== null ? d.studentScore.toFixed(1) : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
