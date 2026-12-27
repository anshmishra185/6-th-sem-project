import React, { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import {
  formatDateDDMMYYYY,
  formatTimeHHMM,
  getIstParts,
} from '../../utils/datetime';

/**
 * Live Asia/Kolkata (IST) clock for the application Topbar.
 * Displays strictly DD-MM-YYYY HH:MM (24-hour) with proper interval cleanup on unmount.
 */
export const LiveIstClock: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  const dateText = formatDateDDMMYYYY(now);
  const timeText = formatTimeHHMM(now, false);
  const { weekday } = getIstParts(now);

  return (
    <div
      className="hidden items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 xl:flex dark:border-slate-800 dark:bg-[#0B1D36] dark:text-slate-300"
      title={`Current system time in Asia/Kolkata (${weekday}, ${dateText} ${formatTimeHHMM(now, true)} IST)`}
      aria-label={`Current IST date and time: ${dateText} ${timeText}`}
    >
      <Calendar className="h-3.5 w-3.5 shrink-0 text-rail-blue dark:text-rail-cyan" />
      <span className="font-mono tabular-nums">
        {dateText} {timeText}
      </span>
      <span className="text-[10px] font-semibold text-rail-blue dark:text-rail-cyan">IST</span>
    </div>
  );
};
