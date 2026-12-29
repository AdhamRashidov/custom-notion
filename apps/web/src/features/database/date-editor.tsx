'use client';

import 'react-day-picker/style.css';
import type { DateValue, Property, PropertyValue, Reminder } from '@nova/shared';
import { useState } from 'react';
import { DayPicker } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from './database-context';
import { DateInput } from './date-input';
import { ChoiceRow, SwitchRow } from './settings/controls';
import {
  DATE_FORMAT_NAMES,
  dayOf,
  hasTime,
  parseLocal,
  TIME_FORMAT_NAMES,
  toLocalDay,
  toLocalMinute,
} from './dates';
import { keepReminder, reminderChoices, withReminder } from './reminders';

const DEFAULT_TIME = '09:00';
const HALF = 'rounded-none border-0 bg-transparent text-sm dark:bg-transparent';
const PARTS = [
  ['start', 'Start date'],
  ['end', 'End date'],
] as const;

type Props = {
  property: Property;
  value: PropertyValue | undefined;
  onChange: (value: PropertyValue | null) => void;
};

/** Har bir o'zgarish darhol saqlanadi, eslatma vaqti sana bilan birga qayta hisoblanadi. */
export function DateEditor({ property, value, onChange }: Props) {
  const { actions, canEdit } = useDatabaseContext();
  const date = value as DateValue | undefined;
  const time = date && hasTime(date.start) ? date.start.slice(11) : null;
  const [month, setMonth] = useState(() => (date ? parseLocal(date.start) : new Date()));

  const change = (next: DateValue) => onChange(keepReminder(next));
  const withTime = (day: string, previous: string | null | undefined) =>
    time === null ? day : `${day}T${previous?.slice(11) || time}`;
  /** Tugash boshlanishdan oldin bo'lib qolsa, ikkinchisi birinchisiga tenglashadi. */
  const save = (changes: Partial<DateValue>) => {
    const next = { start: '', end: null, ...date, ...changes };
    if (next.end && next.end < next.start) {
      if (changes.end) next.start = next.end;
      else next.end = next.start;
    }
    change(next);
  };
  const setDay = (part: 'start' | 'end', day: string) =>
    save({ [part]: withTime(day, date?.[part]) });

  const toggleTime = () => {
    if (!date) return;
    const turn = (part: string) => (time === null ? `${part}T${DEFAULT_TIME}` : dayOf(part));
    change({ ...date, start: turn(date.start), end: date.end && turn(date.end) });
  };
  const pickNow = () => {
    const now = new Date();
    save({ start: time === null ? toLocalDay(now) : toLocalMinute(now) });
    setMonth(now);
  };

  const calendar = {
    weekStartsOn: 1 as const,
    showOutsideDays: true,
    month,
    onMonthChange: setMonth,
    className: 'nova-calendar',
  };

  return (
    <div>
      <div className="space-y-2 p-2">
        {PARTS.map(([part, label]) => {
          const current = date?.[part];
          if (part === 'end' && !current) return null;
          return (
            <div
              key={part}
              className="bg-input/20 focus-within:ring-ring/60 dark:bg-input/30 flex overflow-hidden rounded-md border focus-within:ring-2"
            >
              <DateInput
                label={label}
                className={HALF}
                value={current ? dayOf(current) : ''}
                onCommit={(day) => {
                  setDay(part, day);
                  setMonth(parseLocal(day));
                }}
              />
              {current && time !== null && (
                <DateInput
                  type="time"
                  label={`${label} time`}
                  className={cn(HALF, 'border-l')}
                  value={current.slice(11)}
                  onCommit={(clock) => save({ [part]: `${dayOf(current)}T${clock}` })}
                />
              )}
            </div>
          );
        })}
        <div className="relative">
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground absolute top-0.5 right-16 z-10"
            onClick={pickNow}
          >
            {time === null ? 'Today' : 'Now'}
          </Button>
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
        </div>
      </div>
      <div className="border-t p-1">
        <SwitchRow
          label="End date"
          checked={Boolean(date?.end)}
          disabled={!date}
          onChange={() => date && change({ ...date, end: date.end ? null : date.start })}
        />
        {canEdit && (
          <ChoiceRow
            label="Date format"
            value={property.dateFormat ?? 'full'}
            options={DATE_FORMAT_NAMES}
            onChange={(dateFormat) => actions.configureProperty(property.id, { dateFormat })}
          />
        )}
        <SwitchRow
          label="Include time"
          checked={time !== null}
          disabled={!date}
          onChange={toggleTime}
        />
        {canEdit && time !== null && (
          <ChoiceRow
            label="Time format"
            value={property.timeFormat ?? '12_hour'}
            options={TIME_FORMAT_NAMES}
            onChange={(timeFormat) => actions.configureProperty(property.id, { timeFormat })}
          />
        )}
        <ChoiceRow<Reminder['before'] | 'none'>
          label="Remind"
          disabled={!date}
          value={date?.reminder?.before ?? 'none'}
          options={[['none', 'None'], ...(date ? reminderChoices(date) : [])]}
          onChange={(before) =>
            date && onChange(withReminder(date, before === 'none' ? null : before))
          }
        />
      </div>
      <div className="border-t p-1">
        <Button
          variant="ghost"
          className="w-full justify-start text-sm font-normal"
          disabled={!date}
          onClick={() => onChange(null)}
        >
          Clear
        </Button>
      </div>
    </div>
  );
}
