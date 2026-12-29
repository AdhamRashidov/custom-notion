import { type DateValue, isComplete, type Property, type PropertyValue } from '@nova/shared';
import { cn } from '@/lib/utils';
import { CheckMark } from './check-mark';
import { DateText } from './date-text';
import { FileThumbs } from './files/file-thumbs';
import { OptionPill } from './option-pill';
import { PeopleList } from './person-pill';
import { displayText, isPeople } from './rows';

type Props = { property: Property; value: PropertyValue | undefined; wrap: boolean };

export function ValueDisplay({ property, value, wrap }: Props) {
  if (value === undefined) return null;
  if (property.type === 'status' && property.showAs === 'checkbox') {
    return <CheckMark checked={isComplete(property, value)} />;
  }
  if (isPeople(property)) {
    return (
      <span className={cn('flex gap-x-2 gap-y-1 overflow-hidden', wrap && 'flex-wrap')}>
        <PeopleList ids={value as string[]} />
      </span>
    );
  }
  if (property.type === 'files') return <FileThumbs ids={[value].flat().map(String)} wrap={wrap} />;
  const chosen = property.options.filter((o) => [value].flat().includes(o.id));
  if (chosen.length > 0) {
    return (
      <span className={cn('flex gap-1.5 overflow-hidden', wrap && 'flex-wrap')}>
        {chosen.map((option) => (
          <OptionPill key={option.id} option={option} />
        ))}
      </span>
    );
  }
  const text = wrap ? 'break-words whitespace-pre-wrap' : 'truncate';
  if (typeof value === 'object' && !Array.isArray(value)) {
    return <DateText property={property} date={value as DateValue} className={text} />;
  }
  return (
    <span
      className={cn(
        text,
        ['url', 'email', 'phone'].includes(property.type) &&
          'decoration-muted-foreground/50 underline underline-offset-2',
      )}
    >
      {displayText(property, value)}
    </span>
  );
}

const PREFIXES = { url: 'https://', email: 'mailto:', phone: 'tel:' } as const;

/** Havola manzili. `javascript:` kabi sxemalar ochilmaydi. */
export function linkOf({ type }: Property, value: PropertyValue | undefined): string | null {
  if (!(type in PREFIXES) || typeof value !== 'string') return null;
  const text = value.trim();
  if (type === 'url' && /^https?:\/\//i.test(text)) return URL.canParse(text) ? text : null;
  const href = PREFIXES[type as keyof typeof PREFIXES] + text;
  return URL.canParse(href) ? href : null;
}
