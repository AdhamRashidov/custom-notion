'use client';

import 'react-day-picker/style.css';
import type { DateValue, PropertyValue } from '@nova/shared';
import type { ReactNode } from 'react';
import { DayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dayOf, hasTime, parseLocal, toLocalDay } from './dates';

const DEFAULT_TIME = '09:00';
const PARTS = [
  ['start', 'Start date'],
  ['end', 'End date'],
] as const;

type Props = {
  value: PropertyValue | undefined;
  onChange: (value: PropertyValue | null) => void;
};

/** Har bir o'zgarish darhol saqlanadi. */
export function DateEditor({ value, onChange }: Props) {
  const date = value as DateValue | undefined;
  const time = date && hasTime(date.start) ? date.start.slice(11) : null;

  const withTime = (day: string, previous: string | null | undefined) =>
    time === null ? day : `${day}T${previous?.slice(11) || time}`;
  /** Tugash boshlanishdan oldin bo'lib qolsa, ikkinchisi birinchisiga tenglashadi. */
  const save = (changes: Partial<DateValue>) => {
    const next = { start: '', end: null, ...date, ...changes };
    if (next.end && next.end < next.start) {
      if (changes.end) next.start = next.end;
      else next.end = next.start;
    }
    onChange(next);
  };
  const setDay = (part: 'start' | 'end', day: string) =>
    day && save({ [part]: withTime(day, date?.[part]) });

  const toggleTime = () => {
    if (!date) return;
    const change = (part: string) => (time === null ? `${part}T${DEFAULT_TIME}` : dayOf(part));
    onChange({ start: change(date.start), end: date.end && change(date.end) });
  };

  const calendar = {
    weekStartsOn: 1 as const,
    showOutsideDays: true,
    defaultMonth: date && parseLocal(date.start),
    className: 'nova-calendar',
  };

  return (
    <div className="space-y-2 p-2">
      {PARTS.map(([part, label]) => {
        const current = date?.[part];
        if (part === 'end' && !current) return null;
        return (
          <div key={part} className="flex gap-1">
            <Input
              type="date"
              aria-label={label}
              value={current ? dayOf(current) : ''}
              onChange={(event) => setDay(part, event.target.value)}
            />
            {current && time !== null && (
              <Input
                type="time"
                aria-label={`${label} time`}
                className="w-28"
                value={current.slice(11)}
                onChange={(event) =>
                  event.target.value && save({ [part]: `${dayOf(current)}T${event.target.value}` })
                }
              />
            )}
          </div>
        );
      })}
      {date?.end ? (
        <DayPicker
          {...calendar}
          mode="range"
          selected={{ from: parseLocal(date.start), to: parseLocal(date.end) }}
          onSelect={(_range, day) =>
            setDay(toLocalDay(day) < dayOf(date.start) ? 'start' : 'end', toLocalDay(day))
          }
        />
      ) : (
        <DayPicker
          {...calendar}
          mode="single"
          required
          selected={date && parseLocal(date.start)}
          onSelect={(day) => setDay('start', toLocalDay(day))}
        />
      )}
      <div className="border-t pt-1">
        <Toggle
          pressed={Boolean(date?.end)}
          disabled={!date}
          onClick={() => date && onChange({ ...date, end: date.end ? null : date.start })}
        >
          End date
        </Toggle>
        <Toggle pressed={time !== null} disabled={!date} onClick={toggleTime}>
          Include time
        </Toggle>
        <Button
          variant="ghost"
          className="w-full justify-start"
          disabled={!date}
          onClick={() => onChange(null)}
        >
          Clear
        </Button>
      </div>
    </div>
  );
}

type ToggleProps = {
  pressed: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
};

function Toggle({ pressed, disabled, onClick, children }: ToggleProps) {
  return (
    <Button
      variant="ghost"
      role="switch"
      aria-checked={pressed}
      className="group w-full justify-between"
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      <span className="bg-input group-aria-checked:bg-primary flex h-4 w-7 rounded-full p-0.5 transition-colors">
        <span className="bg-background size-3 rounded-full transition-transform group-aria-checked:translate-x-3" />
      </span>
    </Button>
  );
}
