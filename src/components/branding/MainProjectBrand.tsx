import React, { useState } from 'react';
import { ExternalLink, ShieldAlert } from 'lucide-react';
import { RailAILogo } from '../logos';
import type { LogoTheme } from '../logos/types';
import { cn } from '../../utils/format';

interface MainProjectBrandProps {
  theme?: LogoTheme;
  compact?: boolean;
  showDisclaimer?: boolean;
  className?: string;
}

const OFFICIAL_LOGO_PATH = '/assets/branding/indian-railways-official-logo.svg';

/**
 * Main RailAI 2.0 Project Branding Block.
 * Keeps the independent RailAI 2.0 identity visually SEPARATE from the optional
 * authorized Indian Railways official logo asset (never redrawn or modified).
 */
export const MainProjectBrand: React.FC<MainProjectBrandProps> = ({
  theme = 'dark',
  compact = false,
  showDisclaimer = true,
  className,
}) => {
  const [officialLoaded, setOfficialLoaded] = useState(true);

  return (
    <div
      className={cn(
        'flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5',
        theme === 'dark'
          ? 'border-white/10 bg-[#071B35]/85 text-white'
          : 'border-slate-200 bg-white text-slate-900',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-4">
        {/* Independent RailAI 2.0 Brand Logo */}
        <RailAILogo
          variant={compact ? 'compact' : 'horizontal'}
          theme={theme}
          size={compact ? 44 : 58}
          autoPlay={false}
        />

        {/* Visual Divider */}
        <span
          className={cn(
            'hidden h-10 w-px sm:block',
            theme === 'dark' ? 'bg-white/15' : 'bg-slate-200'
          )}
          aria-hidden="true"
        />

        {/* Separate Official Indian Railways Logo Slot (unmodified original asset only) */}
        <div className="flex items-center gap-3">
          {officialLoaded ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white px-2.5 py-1.5">
              <img
                src={OFFICIAL_LOGO_PATH}
                alt="Official Indian Railways logo (reference asset)"
                onError={() => setOfficialLoaded(false)}
                className="h-9 w-auto object-contain"
              />
              <span className="text-[10px] font-medium leading-tight text-slate-600">
                Reference Only
                <br />
                Independent Project
              </span>
            </div>
          ) : (
            <div
              className={cn(
                'flex items-start gap-2 rounded-xl border border-dashed px-3 py-2 text-[10px] leading-snug',
                theme === 'dark'
                  ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                  : 'border-amber-300 bg-amber-50 text-amber-800'
              )}
            >
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div>
                <p className="font-semibold">Official IR Logo Slot (Not Bundled)</p>
                <p className="opacity-85">
                  Place an authorized asset at{' '}
                  <code className="font-mono">public/assets/branding/indian-railways-official-logo.svg</code>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {showDisclaimer && (
        <div className="flex flex-col items-start gap-1 text-[10px] leading-relaxed text-slate-400 sm:max-w-xs sm:items-end sm:text-right">
          <p>
            RailAI 2.0 is an independent academic project — <strong>not</strong> an official Indian
            Railways or CRIS product.
          </p>
          <a
            href="https://indianrailways.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#00D4FF] hover:underline"
          >
            Official IR Portal
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      )}
    </div>
  );
};
