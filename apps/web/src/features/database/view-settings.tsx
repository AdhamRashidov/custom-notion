'use client';

import { LAYOUT_NAMES, type Property, type ViewLayout } from '@nova/shared';
import { ArrowUpDown, Eye, Link, ListFilter, Rows3, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useDraft } from '@/hooks/use-draft';
import { copyLink } from '@/lib/copy-link';
import { useDatabaseContext } from './database-context';
import { GroupSettings } from './group/group-settings';
import { LAYOUTS } from './layouts';
import { PropertyPicker } from './property-picker';
import { shownProperties, TITLE_PROPERTY } from './rows';
import { SettingsRow, SubPanel } from './settings/controls';
import { PropertyVisibility } from './settings/property-visibility';
import { SortEditor } from './sort-editor';
import { viewHref } from './use-active-view';

type Props = { onAddFilter: (property: Property) => void };

export function ViewSettings({ onAddFilter }: Props) {
  const { settings, openSettings } = useDatabaseContext();
  return (
    <Popover open={settings !== null} onOpenChange={(open) => openSettings(open ? 'main' : null)}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="View settings">
          <Settings2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[290px] gap-1 p-2">
        <Panel
          onAddFilter={(property) => {
            openSettings(null);
            onAddFilter(property);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function Panel({ onAddFilter }: Props) {
  const { page, properties, view, settings, openSettings } = useDatabaseContext();
  const back = () => openSettings('main');

  if (settings === 'layout') {
    const { Settings } = LAYOUTS[view.layout];
    return (
      <SubPanel title="Layout" onBack={back}>
        <LayoutPicker />
        {Settings && <Settings />}
      </SubPanel>
    );
  }
  if (settings === 'visibility') {
    return (
      <SubPanel title="Property visibility" onBack={back}>
        <PropertyVisibility />
      </SubPanel>
    );
  }
  if (settings === 'sort') {
    return (
      <SubPanel title="Sort" onBack={back}>
        <SortEditor />
      </SubPanel>
    );
  }
  if (settings === 'group') return <GroupSettings onBack={back} />;
  return (
    <>
      <h2 className="px-2 py-1 text-xs font-medium">
        {settings === 'new' ? 'New view' : 'View settings'}
      </h2>
      <ViewName isNew={settings === 'new'} />
      <SettingsRow
        icon={LAYOUTS[view.layout].icon}
        label="Layout"
        value={LAYOUT_NAMES[view.layout]}
        onClick={() => openSettings('layout')}
      />
      <SettingsRow
        icon={Eye}
        label="Property visibility"
        value={`${shownProperties(properties, view).length} shown`}
        onClick={() => openSettings('visibility')}
      />
      <PropertyPicker
        title="Filter by"
        properties={[TITLE_PROPERTY, ...properties]}
        onPick={onAddFilter}
      >
        <SettingsRow icon={ListFilter} label="Filter" value={String(view.filters.length || '')} />
      </PropertyPicker>
      <SettingsRow
        icon={ArrowUpDown}
        label="Sort"
        value={String(view.sorts.length || '')}
        onClick={() => openSettings('sort')}
      />
      <SettingsRow
        icon={Rows3}
        label="Group"
        value={properties.find(({ id }) => id === view.groupBy)?.name}
        onClick={() => openSettings('group')}
      />
      <Button
        variant="ghost"
        className="w-full justify-start gap-2 text-sm font-normal"
        onClick={() => void copyLink(viewHref(page, view.id))}
      >
        <Link className="size-4! opacity-60" /> Copy link to view
      </Button>
    </>
  );
}

/** Har bir ko'rinishning o'z sozlamalari shu panelning ostiga qo'shiladi. */
function LayoutPicker() {
  const { view, actions } = useDatabaseContext();
  return (
    <div role="radiogroup" aria-label="Layout" className="grid grid-cols-3 gap-1.5 p-1">
      {Object.entries(LAYOUTS).map(([layout, { icon: Icon }]) => (
        <button
          key={layout}
          type="button"
          role="radio"
          aria-checked={view.layout === layout}
          className="text-muted-foreground hover:bg-accent aria-checked:border-primary aria-checked:text-primary flex flex-col items-center gap-1 rounded-md border py-2 text-xs"
          onClick={() => view.layout !== layout && actions.changeLayout(layout as ViewLayout)}
        >
          <Icon className="size-5" /> {LAYOUT_NAMES[layout as ViewLayout]}
        </button>
      ))}
    </div>
  );
}

/** Yangi ko'rinishda maydon bo'sh: nom yozilmasa, turining nomi qoladi. */
function ViewName({ isNew }: { isNew: boolean }) {
  const { view, actions } = useDatabaseContext();
  const { text, setText, save } = useDraft(isNew ? '' : view.name, (name) => {
    if (name.trim()) actions.configureView({ name: name.trim() });
  });
  const { icon: Icon } = LAYOUTS[view.layout];
  return (
    <div className="flex items-center gap-1.5 px-1">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md border">
        <Icon className="size-4 opacity-60" />
      </span>
      <Input
        aria-label="View name"
        placeholder="View name"
        maxLength={80}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && save()}
      />
    </div>
  );
}
