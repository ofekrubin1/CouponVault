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
      <SectionTitle icon={Moon}>מראה</SectionTitle>
      <p className="mb-3 text-xs font-light leading-relaxed text-mute/60">
        מסך בהיר או כהה. "לפי המכשיר" מתחלף לבד יחד עם הטלפון. ההגדרה נשמרת במכשיר הזה.
      </p>
      <Segmented
        name="מראה"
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
