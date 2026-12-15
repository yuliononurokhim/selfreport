import React from 'react';
import { motion, type Transition } from 'motion/react';

export const SNAPPY_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SPRING_TACTILE: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 32,
  mass: 0.8,
};

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
}

interface AnimatedSegmentedTabsProps<T extends string> {
  items: SegmentedTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  layoutId: string;
  variant?: 'light' | 'navy' | 'emerald';
  className?: string;
}

export function AnimatedSegmentedTabs<T extends string>({
  items,
  activeId,
  onChange,
  layoutId,
  variant = 'light',
  className = '',
}: AnimatedSegmentedTabsProps<T>) {
  const containerClass =
    variant === 'navy'
      ? 'bg-[#eef2fb] border border-slate-200/80'
      : 'bg-slate-100/90 border border-slate-200/70';

  const pillClass =
    variant === 'navy'
      ? 'bg-gradient-to-r from-[#1d4ed8] to-[#4338ca] shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45)]'
      : variant === 'emerald'
      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-[0_4px_12px_-2px_rgba(16,185,129,0.4)]'
      : 'bg-white shadow-sm border border-slate-200/60';

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl ${containerClass} ${className}`}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        const activeText =
          variant === 'light' ? 'text-slate-900' : 'text-white';
        const inactiveText = 'text-slate-600 hover:text-slate-900';

        return (
          <motion.button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            whileTap={{ scale: 0.96 }}
            className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              isActive ? activeText : inactiveText
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_TACTILE}
                className={`absolute inset-0 rounded-lg ${pillClass}`}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive && variant !== 'light'
                      ? 'text-white/85'
                      : 'text-slate-400'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

export type KpiTone = 'blue' | 'emerald' | 'indigo' | 'orange' | 'cyan';

const KPI_GRADIENTS: Record<KpiTone, string> = {
  blue: 'bg-gradient-to-br from-[#1d63f5] via-[#1552db] to-[#0d3bb5] shadow-[0_10px_22px_-8px_rgba(21,82,219,0.55)]',
  emerald:
    'bg-gradient-to-br from-[#16b864] via-[#109e54] to-[#0a7b40] shadow-[0_10px_22px_-8px_rgba(16,158,84,0.5)]',
  indigo:
    'bg-gradient-to-br from-[#7232f7] via-[#5d21de] to-[#4613b8] shadow-[0_10px_22px_-8px_rgba(93,33,222,0.5)]',
  orange:
    'bg-gradient-to-br from-[#ff8800] via-[#f2640c] to-[#d9480f] shadow-[0_10px_22px_-8px_rgba(242,100,12,0.5)]',
  cyan: 'bg-gradient-to-br from-[#0ea5e9] via-[#0284c7] to-[#0369a1] shadow-[0_10px_22px_-8px_rgba(2,132,199,0.5)]',
};

interface GradientKpiCardProps {
  label: string;
  value: React.ReactNode;
  sublabel: string;
  icon: React.ReactNode;
  tone: KpiTone;
  onClick?: () => void;
  delay?: number;
}

export const GradientKpiCard: React.FC<GradientKpiCardProps> = ({
  label,
  value,
  sublabel,
  icon,
  tone,
  onClick,
  delay = 0,
}) => {
  const interactive = Boolean(onClick);
  const Component = interactive ? motion.button : motion.div;

  return (
    <Component
      {...(interactive ? { type: 'button' as const, onClick } : {})}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: SNAPPY_EASE }}
      whileHover={{ y: -3, transition: { duration: 0.16, ease: SNAPPY_EASE } }}
      whileTap={interactive ? { scale: 0.98 } : undefined}
      className={`btn-sheen min-h-[6.5rem] rounded-2xl p-3.5 sm:p-4 text-left text-white relative overflow-hidden ${
        KPI_GRADIENTS[tone]
      } ${interactive ? 'cursor-pointer w-full' : ''}`}
    >
      {/* Subtle geometric ambient glow */}
      <div
        aria-hidden="true"
        className="absolute -right-5 -top-5 w-24 h-24 rounded-full bg-white/10 pointer-events-none"
      />
      <div className="relative z-10 flex items-center gap-2.5">
        <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/25 backdrop-blur-sm flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-white/85 line-clamp-2 break-words">
            {label}
          </div>
          <div className="mt-0.5 text-xl sm:text-2xl font-display font-extrabold text-white tabular-nums truncate">
            {value}
          </div>
          <div className="mt-0.5 text-[10px] sm:text-[11px] font-medium leading-tight text-white/85 line-clamp-2 break-words">
            {sublabel}
          </div>
        </div>
      </div>
    </Component>
  );
};

interface InteractiveButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export const MotionButton: React.FC<InteractiveButtonProps> = ({
  children,
  className = '',
  disabled,
  ...rest
}) => {
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -1.5 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={SPRING_TACTILE}
      disabled={disabled}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
};
