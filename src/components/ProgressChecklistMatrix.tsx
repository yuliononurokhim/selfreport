import React from 'react';
import { Check } from 'lucide-react';

interface ProgressChecklistMatrixProps {
  /** Item yang ditampilkan sebagai baris. */
  items: { id: string; name: string }[];
  /** Kriteria/kolom, urut sesuai tampilan header. */
  criteria: string[];
  /** Kriteria yang berlaku per item bila item dalam satu matriks berbeda. */
  criteriaByItem?: Record<string, string[]>;
  /** Nilai saat ini per itemId. */
  values: Record<string, string | undefined>;
  /** Dipanggil saat pilihan berubah; kirim null untuk mengosongkan. */
  onChange: (itemId: string, value: string | null) => void;
  disabled?: boolean;
  label?: string;
}

/**
 * Matrix checklist pilihan tunggal yang dapat dipakai ulang untuk modul progres.
 * Header dan baris memakai template grid yang sama agar kolom selalu sejajar.
 */
export const ProgressChecklistMatrix: React.FC<ProgressChecklistMatrixProps> = ({
  items,
  criteria,
  criteriaByItem,
  values,
  onChange,
  disabled = false,
  label = 'Item Penilaian',
}) => {
  const savedValues = items
    .map((item) => values[item.id])
    .filter((value): value is string => Boolean(value));
  const visibleCriteria = Array.from(
    new Set([...criteria, ...savedValues])
  );
  const gridStyle: React.CSSProperties = {
    gridTemplateColumns: `minmax(0, 1fr) repeat(${visibleCriteria.length}, 5.25rem)`,
  };

  return (
    <div className="scroll-thin overflow-x-auto">
      <div className="min-w-[420px] space-y-1">
        <div className="grid items-center gap-1.5 px-2 pb-1" style={gridStyle}>
          <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            {label}
          </div>
          {visibleCriteria.map((criterion) => (
            <div
              key={criterion}
              className="text-center text-[9px] font-bold uppercase tracking-wider text-slate-500"
            >
              {criterion}
            </div>
          ))}
        </div>

        {items.map((item) => {
          const current = values[item.id];
          const itemCriteria = new Set([
            ...(criteriaByItem?.[item.id] ?? criteria),
            ...(current ? [current] : []),
          ]);
          return (
            <div
              key={item.id}
              className="grid items-center gap-1.5 rounded-lg border border-slate-200 bg-[#f8faff] px-2 py-1.5"
              style={gridStyle}
              role="radiogroup"
              aria-label={`Penilaian ${item.name}`}
            >
              <div className="min-w-0 truncate text-[11px] font-semibold text-slate-800">
                {item.name}
              </div>
              {visibleCriteria.map((criterion) => {
                if (!itemCriteria.has(criterion)) {
                  return <span key={criterion} aria-hidden="true" />;
                }
                const active = current === criterion;
                return (
                  <button
                    key={criterion}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={disabled}
                    title={
                      active
                        ? `${criterion} — klik lagi untuk mengosongkan nilai`
                        : `${criterion} — pilih untuk mengganti nilai`
                    }
                    aria-label={`${item.name}: ${criterion}${active ? ', klik lagi untuk menghapus nilai' : ''}`}
                    onClick={() => onChange(item.id, active ? null : criterion)}
                    className={`inline-flex h-7 items-center justify-center gap-1 rounded-md border text-[10px] font-bold transition-all disabled:cursor-default ${
                      active
                        ? 'bg-gradient-to-r from-[#16b864] to-[#0d9448] text-white border-transparent shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 shrink-0" />}
                    <span>{criterion}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};
