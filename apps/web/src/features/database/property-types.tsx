import type { PropertyType } from '@nova/shared';
import {
  AlignLeft,
  AtSign,
  Calendar,
  CircleChevronDown,
  Clock,
  Hash,
  Link,
  List,
  LoaderCircle,
  type LucideIcon,
  Paperclip,
  Phone,
  SquareCheck,
  UserRound,
  UsersRound,
} from 'lucide-react';

/** Tanlash ro'yxatidagi tartibi ham shu. */
export const PROPERTY_TYPE_LIST: [type: PropertyType, label: string, icon: LucideIcon][] = [
  ['text', 'Text', AlignLeft],
  ['number', 'Number', Hash],
  ['select', 'Select', CircleChevronDown],
  ['multi_select', 'Multi-select', List],
  ['status', 'Status', LoaderCircle],
  ['date', 'Date', Calendar],
  ['person', 'Person', UsersRound],
  ['files', 'Files & media', Paperclip],
  ['checkbox', 'Checkbox', SquareCheck],
  ['url', 'URL', Link],
  ['phone', 'Phone', Phone],
  ['email', 'Email', AtSign],
  ['created_time', 'Created time', Clock],
  ['last_edited_time', 'Last edited time', Clock],
  ['created_by', 'Created by', UserRound],
  ['last_edited_by', 'Last edited by', UserRound],
];

export function PropertyIcon({ type }: { type: PropertyType }) {
  const [, , Icon] = PROPERTY_TYPE_LIST.find(([t]) => t === type)!;
  return <Icon aria-hidden className="size-4 shrink-0 opacity-60" />;
}
