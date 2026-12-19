import { useState } from 'react';
import { Moon } from 'lucide-react';
import { Card, Segmented } from '@/ui';
import { THEMES, savedTheme, setTheme } from '@/app/theme';
import { SectionTitle } from '../SectionTitle';

/** Light or dark screen, or as the phone is set. Saved on this device only. */
export function AppearanceSection() {
  const [theme, setChoice] = useState(savedTheme);
  return (
    <Card>
      <SectionTitle icon={Moon}>תצוגה</SectionTitle>
      <Segmented
        name="תצוגה"
        value={theme}
        onChange={(t) => {
          setChoice(t);
          setTheme(t);
        }}
        options={THEMES}
      />
    </Card>
  );
}
