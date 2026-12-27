import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarClock, Loader2, Sparkles, TrainFront } from 'lucide-react';
import { SAMPLE_STATIONS } from '../../services/sampleData';
import type { ClassificationRequest } from '../../types';
import { DatePicker } from '../common/DatePicker';
import { TimePicker } from '../common/TimePicker';
import {
  computeJourneyTimeline,
  deriveCalendarInfoFromIso,
  getTodayIstIso,
  isValidIsoDate,
} from '../../utils/datetime';

const predictionSchema = z.object({
  departure_date: z
    .string()
    .min(1, 'Departure date is required')
    .refine((val) => isValidIsoDate(val), 'Enter a valid calendar date (DD-MM-YYYY)'),
  train_number: z
    .string()
    .trim()
    .min(4, 'Enter a valid train number (4–6 digits)')
    .max(6, 'Train number cannot exceed 6 characters')
    .regex(/^\d+$/, 'Train number must contain digits only'),
  origin_station: z.string().min(2, 'Select or enter an origin station'),
  destination_station: z.string().min(2, 'Select or enter a destination station'),
  departure_hour: z.coerce.number().int().min(0).max(23),
  distance_km: z.coerce.number().min(10, 'Minimum 10 km').max(5000, 'Maximum 5000 km'),
  scheduled_stops: z.coerce.number().int().min(1).max(120),
  day_of_week: z.enum([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ]),
  month: z.coerce.number().int().min(1).max(12),
  zone: z.string().min(1),
  incoming_rake_status: z.enum([
    'On Time',
    'Delayed (<30m)',
    'Delayed (30-60m)',
    'Delayed (>60m)',
    'Unknown',
  ]),
  incoming_rake_delay_min: z.coerce.number().int().min(0).max(720),
  season: z.enum(['Winter', 'Summer', 'Monsoon', 'Post-Monsoon']),
});

export type PredictionFormValues = z.infer<typeof predictionSchema>;

interface PredictionFormProps {
  onSubmit: (values: ClassificationRequest) => void;
  loading: boolean;
  submitLabel: string;
  showRakeEmphasis?: boolean;
}

export const PredictionForm: React.FC<PredictionFormProps> = ({
  onSubmit,
  loading,
  submitLabel,
  showRakeEmphasis = false,
}) => {
  const initialDate = useMemo(() => getTodayIstIso(), []);
  const initialInfo = useMemo(() => deriveCalendarInfoFromIso(initialDate), [initialDate]);
  const [departureTime, setDepartureTime] = useState('16:00');

  const {
    control,
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PredictionFormValues>({
    resolver: zodResolver(predictionSchema),
    defaultValues: {
      departure_date: initialDate,
      train_number: '12952',
      origin_station: 'NDLS',
      destination_station: 'MMCT',
      departure_hour: 16,
      distance_km: 1384,
      scheduled_stops: 7,
      day_of_week: initialInfo?.dayOfWeek ?? 'Friday',
      month: initialInfo?.month ?? 12,
      zone: 'WR',
      incoming_rake_status: showRakeEmphasis ? 'Delayed (30-60m)' : 'On Time',
      incoming_rake_delay_min: showRakeEmphasis ? 35 : 0,
      season: initialInfo?.season ?? 'Winter',
    },
  });

  const origin = watch('origin_station');
  const destination = watch('destination_station');
  const departureDate = watch('departure_date');
  const incomingDelayMin = watch('incoming_rake_delay_min') || 0;
  const distanceKm = watch('distance_km') || 0;
  const sameStation = origin && destination && origin === destination;

  const journeyPreview = useMemo(() => {
    const estTravelMin = distanceKm > 0 ? Math.round((distanceKm / 62) * 60) : undefined;
    return computeJourneyTimeline({
      departureDate,
      departureTime,
      delayMinutes: Number(incomingDelayMin) || 0,
      estimatedTravelMinutes: estTravelMin,
    });
  }, [departureDate, departureTime, incomingDelayMin, distanceKm]);

  const presets = [
    {
      label: '12952 Rajdhani',
      values: {
        train_number: '12952',
        origin_station: 'NDLS',
        destination_station: 'MMCT',
        departure_hour: 16,
        distance_km: 1384,
        scheduled_stops: 7,
        zone: 'WR',
        incoming_rake_status: 'On Time' as const,
        incoming_rake_delay_min: 0,
      },
    },
    {
      label: '12394 Delayed Rake',
      values: {
        train_number: '12394',
        origin_station: 'NDLS',
        destination_station: 'PNBE',
        departure_hour: 17,
        distance_km: 1004,
        scheduled_stops: 9,
        zone: 'ECR',
        incoming_rake_status: 'Delayed (30-60m)' as const,
        incoming_rake_delay_min: 45,
      },
    },
    {
      label: '22436 Vande Bharat',
      values: {
        train_number: '22436',
        origin_station: 'NDLS',
        destination_station: 'CNB',
        departure_hour: 6,
        distance_km: 440,
        scheduled_stops: 2,
        zone: 'NR',
        incoming_rake_status: 'On Time' as const,
        incoming_rake_delay_min: 0,
      },
    },
  ];

  const applyPreset = (values: Partial<PredictionFormValues>) => {
    Object.entries(values).forEach(([k, v]) => {
      setValue(k as keyof PredictionFormValues, v as never, { shouldValidate: true });
    });
    if (typeof values.departure_hour === 'number') {
      setDepartureTime(`${String(values.departure_hour).padStart(2, '0')}:00`);
    }
  };

  return (
    <form
      onSubmit={handleSubmit((vals) => {
        if (vals.origin_station === vals.destination_station) return;
        onSubmit(vals);
      })}
      className="rail-card p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rail-blue/10 text-rail-blue dark:bg-rail-cyan/15 dark:text-rail-cyan">
            <TrainFront className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Journey Feature Input
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Schema-aligned parameters forwarded to FastAPI ML endpoints
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.values)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-rail-cyan hover:text-rail-blue dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:text-rail-cyan"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Departure Date <span className="font-normal text-slate-400">(DD-MM-YYYY)</span>
          </label>
          <Controller
            name="departure_date"
            control={control}
            render={({ field }) => (
              <DatePicker
                value={field.value}
                minDate="2018-01-01"
                maxDate="2035-12-31"
                clearable={false}
                ariaLabel="Departure date (DD-MM-YYYY)"
                error={errors.departure_date?.message}
                onChange={(iso) => {
                  field.onChange(iso);
                  const info = deriveCalendarInfoFromIso(iso);
                  if (info) {
                    setValue('day_of_week', info.dayOfWeek, { shouldValidate: true });
                    setValue('month', info.month, { shouldValidate: true });
                    setValue('season', info.season, { shouldValidate: true });
                  }
                }}
              />
            )}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Train Number
          </label>
          <input
            type="text"
            placeholder="e.g. 12952"
            {...register('train_number')}
            className="rail-input"
          />
          {errors.train_number && (
            <p className="mt-1 text-[11px] text-rose-600">{errors.train_number.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Origin Station
          </label>
          <select {...register('origin_station')} className="rail-input">
            {SAMPLE_STATIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Destination Station
          </label>
          <select {...register('destination_station')} className="rail-input">
            {SAMPLE_STATIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
          {sameStation && (
            <p className="mt-1 text-[11px] text-rose-600">
              Origin and destination stations must be different.
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Scheduled Departure Time <span className="font-normal text-slate-400">(24h)</span>
          </label>
          <TimePicker
            value={departureTime}
            ariaLabel="Scheduled departure time (HH:MM)"
            error={errors.departure_hour?.message}
            onChange={(hhmm) => {
              setDepartureTime(hhmm);
              const hh = Number(hhmm.split(':')[0]);
              if (Number.isInteger(hh) && hh >= 0 && hh <= 23) {
                setValue('departure_hour', hh, { shouldValidate: true });
              }
            }}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Railway Zone
          </label>
          <select {...register('zone')} className="rail-input">
            <option value="NR">NR — Northern Railway</option>
            <option value="WR">WR — Western Railway</option>
            <option value="CR">CR — Central Railway</option>
            <option value="ER">ER — Eastern Railway</option>
            <option value="SR">SR — Southern Railway</option>
            <option value="SCR">SCR — South Central Railway</option>
            <option value="ECR">ECR — East Central Railway</option>
            <option value="ECoR">ECoR — East Coast Railway</option>
            <option value="NFR">NFR — Northeast Frontier Railway</option>
            <option value="SWR">SWR — South Western Railway</option>
            <option value="WCR">WCR — West Central Railway</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Journey Distance (km)
          </label>
          <input type="number" {...register('distance_km')} className="rail-input" />
          {errors.distance_km && (
            <p className="mt-1 text-[11px] text-rose-600">{errors.distance_km.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Scheduled Intermediate Stops
          </label>
          <input type="number" {...register('scheduled_stops')} className="rail-input" />
          {errors.scheduled_stops && (
            <p className="mt-1 text-[11px] text-rose-600">{errors.scheduled_stops.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Day of Week
          </label>
          <select {...register('day_of_week')} className="rail-input">
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
              (day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              )
            )}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Season / Weather Regime
          </label>
          <select {...register('season')} className="rail-input">
            <option value="Winter">Winter (Fog Risk)</option>
            <option value="Summer">Summer</option>
            <option value="Monsoon">Monsoon</option>
            <option value="Post-Monsoon">Post-Monsoon</option>
          </select>
        </div>

        <div className={showRakeEmphasis ? 'rounded-xl border border-rail-cyan/40 bg-rail-cyan/5 p-3 sm:col-span-2' : 'sm:col-span-2'}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Incoming Rake Status
              </label>
              <select {...register('incoming_rake_status')} className="rail-input">
                <option value="On Time">On Time</option>
                <option value="Delayed (<30m)">Delayed (&lt;30 min)</option>
                <option value="Delayed (30-60m)">Delayed (30–60 min)</option>
                <option value="Delayed (>60m)">Delayed (&gt;60 min)</option>
                <option value="Unknown">Unknown</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Incoming Rake Delay (minutes)
              </label>
              <input
                type="number"
                min={0}
                max={720}
                {...register('incoming_rake_delay_min')}
                className="rail-input"
              />
            </div>
          </div>
        </div>

        {journeyPreview && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-[11px] text-slate-600 dark:border-slate-700/80 dark:bg-slate-900/40 dark:text-slate-300 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <CalendarClock className="h-3.5 w-3.5 text-rail-blue dark:text-rail-cyan" />
                Scheduled Journey Timeline
              </span>
              {journeyPreview.crossesMidnight && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  Crosses midnight (+{journeyPreview.arrivalDayOffset} day{journeyPreview.arrivalDayOffset > 1 ? 's' : ''})
                </span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1.5 font-mono sm:grid-cols-2">
              <span>
                Sched. Dep: <strong>{journeyPreview.scheduledDeparture}</strong>
              </span>
              <span>
                Expected Dep (incl. rake delay): <strong>{journeyPreview.expectedDeparture}</strong>
              </span>
              {journeyPreview.scheduledArrival && (
                <span>
                  Est. Sched. Arr (~62 km/h): <strong>{journeyPreview.scheduledArrival}</strong>
                </span>
              )}
              {journeyPreview.expectedArrival && (
                <span>
                  Est. Arr (incl. rake delay): <strong>{journeyPreview.expectedArrival}</strong>
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Fields are validated with Zod before invoking the FastAPI inference API.
        </p>
        <button
          type="submit"
          disabled={loading || Boolean(sameStation)}
          className="rail-btn-primary px-6"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Running Inference...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              {submitLabel}
            </>
          )}
        </button>
      </div>
    </form>
  );
};
