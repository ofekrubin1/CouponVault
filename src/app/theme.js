// Light / dark appearance. The choice is per device (localStorage): "auto" follows the phone's setting.
// index.html applies it before the first paint (no white flash); this module keeps it up to date.

export const THEME_KEY = 'cv-theme';
export const THEMES = [
  { key: 'auto', label: 'לפי המכשיר' },
  { key: 'light', label: 'בהיר' },
  { key: 'dark', label: 'כהה' },
];
const BAR = { light: '#F3F3F4', dark: '#0F131C' }; // the phone's status bar / browser bar colour

const media = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null);

export function savedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return THEMES.some((o) => o.key === t) ? t : 'auto';
  } catch {
    return 'auto';
  }
}

/** True when the screen should be dark for this choice. */
export const isDark = (choice) => choice === 'dark' || (choice === 'auto' && !!media()?.matches);

/** Puts the choice on the page: the `dark` class on <html> and the colour of the phone's bar. */
export function applyTheme(choice = savedTheme()) {
  const dark = isDark(choice);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? BAR.dark : BAR.light);
}

/** Saves the choice on this device and shows it right away. */
export function setTheme(choice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* private mode: just for now */
  }
  applyTheme(choice);
}

/** On "auto", follow the phone when it switches between light and dark (e.g. at sunset). */
export function followDeviceTheme() {
  media()?.addEventListener?.('change', () => savedTheme() === 'auto' && applyTheme('auto'));
  applyTheme();
}
