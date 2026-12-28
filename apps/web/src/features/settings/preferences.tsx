'use client';

import { useTheme } from 'next-themes';
import { SelectField } from '@/components/select-field';
import { SettingsSection } from './settings-section';

const THEMES = [
  ['system', 'Use system setting'],
  ['light', 'Light'],
  ['dark', 'Dark'],
] as const;

export function Preferences() {
  const { theme = 'system', setTheme } = useTheme();
  return (
    <SettingsSection title="Appearance">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground">How Nova looks on this device.</p>
        <SelectField
          label="Appearance"
          value={theme as (typeof THEMES)[number][0]}
          options={THEMES}
          onValueChange={setTheme}
        />
      </div>
    </SettingsSection>
  );
}
