import { useState } from 'react';
import { LockSimpleIcon, CaretDownIcon, CheckIcon } from '@phosphor-icons/react';
import {
  useClassificationStore,
  CLASSIFICATION_CONFIG,
  CLASSIFICATION_LEVELS,
  type ClassificationLevel,
} from '@/shared/stores/useClassificationStore';

export function ClassificationBanner() {
  const { level, setLevel } = useClassificationStore();
  const [isOpen, setIsOpen] = useState(false);
  const config = CLASSIFICATION_CONFIG[level];

  return (
    <div className="relative z-40 flex-shrink-0">
      {/* Banner bar */}
      <div
        className="flex items-center justify-center py-1 px-4 text-[10px] font-extrabold tracking-[0.25em] uppercase select-none cursor-pointer"
        style={{ backgroundColor: config.bgColor, color: config.textColor }}
        onClick={() => setIsOpen((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setIsOpen((v) => !v);
        }}
        aria-label={`Classification: ${config.label}. Click to change.`}
        title="Click to change classification level"
      >
        <LockSimpleIcon className="h-3 w-3 mr-2 opacity-80" weight="fill" />
        <span>{config.label}</span>
        <CaretDownIcon
          className="h-3 w-3 ml-2 opacity-70 transition-transform duration-150"
          weight="bold"
          style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
        />
      </div>

      {/* Dropdown overlay */}
      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />

          {/* Dropdown menu */}
          <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 z-50 min-w-[220px] rounded-md shadow-xl overflow-hidden border border-border">
            <div className="bg-primary px-3 py-2 border-b border-border">
              <p className="text-[10px] font-semibold text-low uppercase tracking-widest">
                Session Classification
              </p>
            </div>
            {CLASSIFICATION_LEVELS.map((lvl: ClassificationLevel) => {
              const c = CLASSIFICATION_CONFIG[lvl];
              const isSelected = lvl === level;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setLevel(lvl);
                    setIsOpen(false);
                  }}
                  className="flex items-center w-full px-4 py-2.5 text-[11px] font-bold tracking-[0.2em] uppercase transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: c.bgColor, color: c.textColor }}
                >
                  <span className="w-5 mr-2 flex items-center justify-center">
                    {isSelected && <CheckIcon className="h-3 w-3" weight="bold" />}
                  </span>
                  {c.label}
                </button>
              );
            })}
            <div className="bg-primary px-3 py-2 border-t border-border">
              <p className="text-[9px] text-low leading-tight">
                Sets session classification. Level is injected into all agent prompts.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
